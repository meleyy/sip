"use client";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useSpring,
} from "motion/react";
import { useEffect, useId, useRef, useState } from "react";

type Props = {
  /** Fill level, 0 → 1. */
  level: number;
  size?: number;
  /** Change this number to make the water slosh. */
  slosh?: number;
  happy?: boolean;
};

const W = 140;
const H = 170;
const TOP = 24; // highest water line
const BOTTOM = 157; // glass floor
const OUTER =
  "M12,10 L24,152 Q25,162 35,162 L105,162 Q115,162 116,152 L128,10 Z";
const INNER =
  "M17,14 L28.5,150 Q29.5,157 37,157 L103,157 Q110.5,157 111.5,150 L123,14 Z";

function wave(y: number, amp: number, phase: number, freq: number) {
  let d = `M0,${H}`;
  for (let x = 0; x <= W; x += 4) {
    d += ` L${x},${(y + Math.sin(x * freq + phase) * amp).toFixed(2)}`;
  }
  return `${d} L${W},${H} Z`;
}

export function Glass({ level, size = 140, slosh = 0, happy = false }: Props) {
  const id = useId().replace(/:/g, "");
  const reduceMotion = useReducedMotion();
  const back = useRef<SVGPathElement>(null);
  const front = useRef<SVGPathElement>(null);
  const fill = useSpring(Math.min(1, Math.max(0, level)), {
    stiffness: 55,
    damping: 13,
  });
  const energy = useRef(0);
  const [blink, setBlink] = useState(false);
  const [bubbles, setBubbles] = useState<number[]>([]);

  useEffect(() => fill.set(Math.min(1, Math.max(0, level))), [level, fill]);

  useEffect(() => {
    if (!slosh || reduceMotion) return;
    energy.current = 7;
    const ids = Array.from({ length: 5 }, (_, i) => Date.now() + i);
    setBubbles(ids);
    const t = setTimeout(
      () => setBubbles((b) => b.filter((x) => !ids.includes(x))),
      1600,
    );
    return () => clearTimeout(t);
  }, [slosh, reduceMotion]);

  // Water surface: two sine layers drawn every frame.
  useEffect(() => {
    if (reduceMotion) {
      const y = BOTTOM - Math.min(1, level) * (BOTTOM - TOP);
      back.current?.setAttribute("d", wave(y - 1, 1, 1, 0.055));
      front.current?.setAttribute("d", wave(y, 1, 0, 0.045));
      return;
    }
    let raf = 0;
    const start = 0;
    const loop = (t: number) => {
      const s = (t - start) / 1000;
      energy.current *= 0.975;
      const lv = fill.get();
      const y = BOTTOM - lv * (BOTTOM - TOP);
      const amp = lv <= 0.01 ? 0 : 1.6 + energy.current;
      back.current?.setAttribute(
        "d",
        wave(y - 1.5, amp * 0.9, s * 2.1 + 1.8, 0.055),
      );
      front.current?.setAttribute("d", wave(y, amp, s * 2.8, 0.045));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [fill, reduceMotion, level]);

  // Eyes blink now and then.
  useEffect(() => {
    if (reduceMotion) return;
    let t: ReturnType<typeof setTimeout>;
    const next = () => {
      t = setTimeout(
        () => {
          setBlink(true);
          setTimeout(() => setBlink(false), 140);
          next();
        },
        2600 + Math.random() * 3200,
      );
    };
    next();
    return () => clearTimeout(t);
  }, [reduceMotion]);

  return (
    <svg
      width={size}
      height={(size * H) / W}
      viewBox={`0 0 ${W} ${H}`}
      style={{ overflow: "visible" }}
    >
      <defs>
        <linearGradient id={`body-${id}`} x1="0" x2="1" y1="0" y2="0">
          <stop stopColor="#f4fbff" />
          <stop offset=".13" stopColor="#9aadbf" />
          <stop offset=".36" stopColor="#526378" />
          <stop offset=".69" stopColor="#344457" />
          <stop offset=".88" stopColor="#8193a6" />
          <stop offset="1" stopColor="#f4fbff" />
        </linearGradient>
        <clipPath id={`in-${id}`}>
          <path d={INNER} />
        </clipPath>
        <linearGradient id={`w-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5AA2FF" />
          <stop offset="1" stopColor="#2F7BF2" />
        </linearGradient>
      </defs>

      {/* glass body */}
      <path
        d={OUTER}
        fill={`url(#body-${id})`}
        stroke="#e9f4ff"
        strokeWidth="2.6"
      />
      <ellipse
        cx="70"
        cy="10"
        rx="58"
        ry="4"
        fill="#556476"
        stroke="#f0f9ff"
        strokeWidth="3"
      />
      <g clipPath={`url(#in-${id})`}>
        <path ref={back} fill="#B9E2FF" />
        <path ref={front} fill={`url(#w-${id})`} />
        <AnimatePresence>
          {bubbles.map((b, i) => (
            <motion.circle
              key={b}
              r={2 + (i % 3)}
              cx={40 + ((b * 37) % 60)}
              fill="#fff"
              initial={{ cy: BOTTOM - 4, opacity: 0.9 }}
              animate={{ cy: TOP + 20 + (i % 4) * 10, opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{
                duration: 1.1 + (i % 3) * 0.2,
                ease: [0.22, 1, 0.36, 1],
                delay: i * 0.08,
              }}
            />
          ))}
        </AnimatePresence>
      </g>
      {/* sheen */}
      <path
        d="M26,26 L34,128"
        stroke="#fff"
        strokeOpacity="0.85"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M33,22 L35,40"
        stroke="#fff"
        strokeOpacity="0.85"
        strokeWidth="5"
        strokeLinecap="round"
      />

      {/* face */}
      <g transform="translate(0,6)">
        {happy ? (
          <g
            stroke={level < 0.38 ? "#fff" : "#131316"}
            strokeWidth="3.4"
            strokeLinecap="round"
            fill="none"
          >
            <path d="M48,96 Q54,88 60,96" />
            <path d="M80,96 Q86,88 92,96" />
          </g>
        ) : (
          <g fill={level < 0.38 ? "#fff" : "#131316"}>
            <motion.ellipse
              cx="54"
              cy="94"
              rx="4.2"
              animate={{ ry: blink ? 0.6 : 5.2 }}
              transition={{ duration: 0.08 }}
            />
            <motion.ellipse
              cx="86"
              cy="94"
              rx="4.2"
              animate={{ ry: blink ? 0.6 : 5.2 }}
              transition={{ duration: 0.08 }}
            />
          </g>
        )}
        <ellipse
          cx="44"
          cy="106"
          rx="6"
          ry="3.4"
          fill="#FF5C9D"
          opacity="0.35"
        />
        <ellipse
          cx="96"
          cy="106"
          rx="6"
          ry="3.4"
          fill="#FF5C9D"
          opacity="0.35"
        />
        <motion.path
          stroke={level < 0.38 ? "#fff" : "#131316"}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
          initial={false}
          animate={{
            d: happy ? "M61,104 Q70,115 79,104" : "M64,106 Q70,110 76,106",
          }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
        />
      </g>

      {/* outline */}
      <path
        d={OUTER}
        fill="none"
        stroke={level < 0.38 ? "#fff" : "#131316"}
        strokeWidth="3.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
