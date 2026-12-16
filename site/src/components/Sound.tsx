"use client";

import { useEffect, useRef, useState } from "react";

export function Sound({label="Sound"}:{label?:string}={}) {
  const audio = useRef<AudioContext | null>(null);
  const [on, setOn] = useState(false);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );

  // A filtered wash of noise with a slow swell, generated only on request.
  async function toggle() {
    if (!audio.current) {
      const ctx = (audio.current = new AudioContext());
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 9, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.frequency.value = 620;
      const gain = ctx.createGain();
      gain.gain.value = 0.12;
      const swell = ctx.createOscillator();
      swell.frequency.value = 0.13;
      const depth = ctx.createGain();
      depth.gain.value = 0.075;
      swell.connect(depth).connect(gain.gain);
      source.connect(filter).connect(gain).connect(ctx.destination);
      swell.start();
      source.start();
    }
    const ctx = audio.current;
    if (on) await ctx.suspend();
    else await ctx.resume();
    setOn(ctx.state === "running");
  }
  return (
    <button
      className="sound"
      onClick={toggle}
      aria-label={label}
      aria-pressed={on}
    >
      <span aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>{" "}
      {label} {on ? "✓" : ""}
    </button>
  );
}
