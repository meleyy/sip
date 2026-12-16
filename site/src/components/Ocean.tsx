"use client";

import { useEffect, useRef } from "react";
import { Logo } from "./Brand";

// A projected grid keeps the same sampling density across the screen.
// z increases away from the viewer. The near edge extends below the frame.
const vertex = `#version 300 es
precision highp float;
uniform float time, aspect;
uniform vec2 grid;
uniform vec3 ripple;
out vec3 position;
out vec2 slope;

void wave(inout vec3 field, vec2 p, vec2 k, float amplitude, float speed) {
  float phase = dot(k,p) + speed*time;
  field += amplitude * vec3(sin(phase), k*cos(phase));
}
void main() {
  int width = int(grid.x)+1;
  vec2 uv = vec2(gl_VertexID%width, gl_VertexID/width) / grid;
  float z = 1.0/mix(1.25, 0.145, uv.y);
  float x = (uv.x-.5)*aspect*z;
  vec2 p = vec2(x,z);

  vec3 f = vec3(0.);
  wave(f,p,vec2(1.25,2.2),.19,1.04);
  wave(f,p,vec2(-1.85,3.8),.12,1.35);
  wave(f,p,vec2(3.1,5.6),.054,1.72);
  wave(f,p,vec2(-4.3,8.2),.031,2.04);
  wave(f,p,vec2(6.6,13.4),.016,2.44);
  vec2 delta = vec2(x,z)-ripple.xy;
  float r = length(delta);
  float d = r-ripple.z*.95;
  float envelope = .045*exp(-5.*d*d-1.6*ripple.z)*smoothstep(0.,.16,ripple.z);
  f.x += envelope*sin(15.*d);
  f.yz += delta/max(r,.001)*envelope*(15.*cos(15.*d)-10.*d*sin(15.*d));
  slope = f.yz;
  position = vec3(x,f.x,z);
  gl_Position = vec4(2.*x/aspect, .24*z-1.32+.67*f.x, .2*z-1., z);

}`;

const fragment = `#version 300 es
precision highp float;
in vec3 position;
in vec2 slope;
uniform float time;
out vec4 color;

void main(){
  vec2 p = position.xz;

  float depth = 1./position.z;
  // Short cross-waves only perturb the surface normal.
  vec2 fine = vec2(sin(17.*p.x+32.*p.y+time*3.1),
                   sin(56.*p.y-9.*p.x+time*4.2));
  fine += vec2(sin(31.*p.x-63.*p.y-time*3.4),sin(85.*p.y+23.*p.x+time*3.6));
  vec3 n = normalize(vec3(-slope.x,1.,-slope.y)+vec3(fine.x*.062,0.,fine.y*.085));
  vec3 eye = normalize(vec3(-p.x,1.97-position.y,-position.z));
  float facing = clamp(dot(n,eye),0.,1.);
  float light = smoothstep(-.6,.65,position.y*.84+n.z*.55-n.x*.15);
  vec3 sea = mix(vec3(.015,.39,.87), vec3(.08,.86,.92),light);
  sea = mix(sea, vec3(.59,.94,1.), pow(1.-facing,3.)*.8);
  sea = mix(sea,vec3(.69,.92,1.),1.-smoothstep(.13,.5,depth));
  // A broad sky reflection broken up by small bright sun glints.
  vec3 reflected = reflect(-eye,n);
  float sun = max(dot(reflected,normalize(vec3(.22,.62,1.))),0.);
  float gleam = pow(sun,24.)*.25+smoothstep(.989,.999,sun)*.94;
  float rim = smoothstep(.83,1.,1.-facing)*.64;
  vec3 surface = mix(sea,vec3(1.),min(gleam+rim,1.));
  color=vec4(surface,1.);
}`;

function makeSea(gl: WebGL2RenderingContext, small: boolean) {
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("Sip ocean", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const columns = small ? 120 : 320,
    rows = small ? 88 : 164;
  const indices = new Uint16Array(columns * rows * 6);
  let i = 0;
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < columns; x++) {
      const a = y * (columns + 1) + x,
        b = a + columns + 1;
      indices.set([a, b, a + 1, b, b + 1, a + 1], i);
      i += 6;
    }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  gl.uniform2f(gl.getUniformLocation(program, "grid"), columns, rows);

  const aspect = gl.getUniformLocation(program, "aspect"),
    clock = gl.getUniformLocation(program, "time"),
    touch = gl.getUniformLocation(program, "ripple");
  return {
    draw(t: number, x: number, z: number, age: number) {
      const { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(aspect, w / h);

      gl.uniform1f(clock, t);
      gl.uniform3f(touch, x, z, age);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    },
    dispose() {
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    },
  };
}

export function Ocean() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const small =
      matchMedia("(max-width: 760px)").matches ||
      navigator.hardwareConcurrency <= 4;
    let sea: ReturnType<typeof makeSea>;
    let frame = 0,
      previous = 0,
      time = 1,
      visible = false;
    let x = 0,
      z = 1,
      start = -10;
    function paint(now: number) {
      frame = 0;
      if (!visible || document.hidden || !sea) return;
      if (previous && !motion.matches)
        time += Math.min(0.06, (now - previous) / 1000);
      previous = now;
      sea.draw(time, x, z, time - start);
      if (!canvas.dataset.ready) canvas.dataset.ready = "true";
      if (!motion.matches) frame = requestAnimationFrame(paint);
    }
    function update() {
      cancelAnimationFrame(frame);
      previous = 0;
      if (!visible || document.hidden) return;

      if (!sea) {
        const gl = canvas.getContext("webgl2", {
          alpha: true,
          antialias: !small,
        });
        if (!gl || gl.isContextLost()) return;
        sea = makeSea(gl, small);
      }
      const ratio = Math.min(
        devicePixelRatio,
        small ? 1.25 : 1.5,
        2400 / canvas.clientWidth,
      );
      const w = Math.round(canvas.clientWidth * ratio),
        h = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      frame = requestAnimationFrame(paint);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        update();
      },
      { rootMargin: "80px" },
    );
    const resize = new ResizeObserver(update);
    function disturb(e: PointerEvent) {
      if (
        motion.matches ||
        e.offsetY < canvas.clientHeight * 0.49 ||
        time - start < 1.1
      )
        return;
      const y = e.offsetY / canvas.clientHeight;
      z = 1.32 / (2 * y - 0.76);
      x = ((e.offsetX - canvas.clientWidth * 0.5) * z) / canvas.clientHeight;
      start = time;
    }
    function lost(e: Event) {
      e.preventDefault();
      cancelAnimationFrame(frame);
      sea = undefined;
      delete canvas.dataset.ready;
    }

    observer.observe(canvas);
    resize.observe(canvas);
    motion.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    canvas.addEventListener("pointermove", disturb);
    canvas.addEventListener("pointerdown", disturb);
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", update);
    return () => {
      cancelAnimationFrame(frame);

      observer.disconnect();
      resize.disconnect();
      motion.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
      canvas.removeEventListener("pointermove", disturb);
      canvas.removeEventListener("pointerdown", disturb);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", update);
      sea?.dispose();
    };
  }, []);
  return (
    <div className="ocean" aria-hidden="true">
      <span className="ocean-word"><Logo /></span>
      <canvas ref={ref} />
      <svg viewBox="0 0 1440 140" preserveAspectRatio="none">
        <path fill="#a8e7ff" d="M0 22Q210 -10 450 22T900 22T1440 21V140H0Z" />
        <path fill="#55c9f8" d="M0 56Q120 110 420 55T960 60T1440 56V140H0Z" />
        <path
          fill="#096eee"
          d="M0 108Q170 60 510 106T990 108T1440 103V140H0Z"
        />
      </svg>
    </div>
  );
}
