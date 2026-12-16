"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import {language} from "./Picker";
import { DROP } from "./Brand";

type Phase = "notch" | "pill" | "open" | "done";
const GOAL = 8;
const LINES = ["Time for a sip", "Water break?", "Sip o'clock", "Stay hydrated"];
// At rest the island is the screen's camera notch; it grows out of it.
const SIZE: Record<Phase, { w: number; h: number; r: number }> = {
  notch: { w: 124, h: 26, r: 10 },
  pill: { w: 200, h: 30, r: 15 },
  open: { w: 380, h: 146, r: 28 },
  done: { w: 380, h: 146, r: 28 },
};
const spring = { type: "spring", stiffness: 420, damping: 34, mass: 0.9 } as const;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Drop({ filled, current, tone = "dark", size = 22 }: {
  filled: boolean; current?: boolean; tone?: "dark" | "light"; size?: number;
}) {
  return (
    <motion.svg
      width={size}
      height={size * 1.08}
      viewBox="0 0 24 26"
      className="drop"
      animate={current && !filled ? { y: [0, -2, 0] } : { y: 0 }}
      transition={current && !filled ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.2 }}
    >
      <path d={DROP} fill={tone === "dark" ? "#26262b" : "#dcebf9"} />
      <motion.path
        d={DROP}
        fill="#2f8cff"
        initial={false}
        animate={{ clipPath: filled ? "inset(0% 0 0 0)" : "inset(100% 0 0 0)" }}
        transition={{ type: "spring", stiffness: 120, damping: 16 }}
      />
      {current && !filled && <path d={DROP} fill="none" stroke="#5aa2ff" strokeWidth="1.4" />}
    </motion.svg>
  );
}

/** Shared gradient for every drop on the page. */
export function DropDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd0ff" />
          <stop offset="1" stopColor="#0b72f0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/** The real Sip reminder, growing out of a laptop notch. */
export function IslandDemo({ bare = false, onDrink,code="en" }: { code?:string; bare?: boolean; onDrink?: () => void } = {}) {
  const l=language(code);
  const [phase, setPhase] = useState<Phase>("notch");
  const [count, setCount] = useState(3);
  const [round, setRound] = useState(0);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const screen = useRef<HTMLDivElement>(null);
  const [maxW, setMaxW] = useState(380);

  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setMaxW(el.clientWidth - 16));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  function open() {
    setRound((r) => r + 1);
    setPhase("open");
  }
  function rest(next: number) {
    setPhase("notch");
    busy.current = false;
    timer.current = setTimeout(open, next);
  }
  async function drink() {
    if (busy.current || phase !== "open") return;
    busy.current = true;
    setCount((c) => (c >= GOAL ? 1 : c + 1));
    onDrink?.();
    setPhase("done");
    await wait(1500);
    setPhase("pill");
    await wait(1500);
    rest(3500);
  }
  function later() {
    if (busy.current) return;
    busy.current = true;
    rest(4500);
  }

  useEffect(() => {
    timer.current = setTimeout(open, 1200);
    return () => clearTimeout(timer.current);
  }, []);

  const s = SIZE[phase];
  const expanded = phase === "open" || phase === "done";

  return (
    <div className={bare ? "island-bare" : "laptop"}>
      <div ref={screen} className={bare ? "island-stage" : "screen"} aria-label={l.preview}>
        {!bare && (
          <>
        <div className="menubar">
          <div className="menubar-left"><b>Sip</b><span>{l.today}</span><span>{l.settings}</span></div>
          <div className="menubar-right">
            <span className="tray"><Drop filled size={12} />{count}/{GOAL}</span>
            <span>9:41</span>
          </div>
        </div>
        <div className="window"><i /><i /><i /><div style={{ width: "40%" }} /><div /><div style={{ width: "86%" }} /><div style={{ width: "64%" }} /></div>
          </>
        )}
        <motion.div
          className="island"
          initial={false}
          animate={{ width: Math.min(s.w, maxW), height: s.h, borderBottomLeftRadius: s.r, borderBottomRightRadius: s.r }}
          transition={spring}
        >
          <span className="ear ear-l" />
          <span className="ear ear-r" />
          <AnimatePresence mode="popLayout" initial={false}>
            {expanded ? (
              <motion.div
                key="open"
                className="island-open"
                initial={{ opacity: 0, scale: 0.92, filter: "blur(6px)" }}
                animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: { delay: 0.1, duration: 0.3 } }}
                exit={{ opacity: 0, scale: 0.94, filter: "blur(6px)", transition: { duration: 0.14 } }}
              >
                <div className="island-top">
                  <motion.img
                    src="/glass.svg"
                    alt=""
                    width={40}
                    height={42}
                    animate={phase === "done" ? { rotate: [0, -12, 8, 0], y: [0, -6, 0] } : { rotate: 0, y: 0 }}
                    transition={{ duration: 0.6 }}
                  />
                  <div className="island-text">
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.div key={phase} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                        <b>{code!=="en"?(phase==="done"?l.nice:l.break):phase === "done" ? (count >= GOAL ? "Goal reached!" : "Nice one.") : LINES[round % LINES.length]}</b>
                        <span>{count}/{GOAL} · {l.today}</span>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                  {phase === "open" && (
                    <div className="island-actions">
                      <button className="i-later" onClick={later}>{l.later}</button>
                      <button className="i-drink" onClick={drink}>{l.drink}</button>
                    </div>
                  )}
                </div>
                <div className="island-drops">
                  {Array.from({ length: GOAL }, (_, i) => (
                    <Drop key={i} filled={i < count} current={phase === "open" && i === count} />
                  ))}
                </div>
              </motion.div>
            ) : phase === "pill" ? (
              <motion.div
                key="pill"
                className="island-pill"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { delay: 0.1 } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
              >
                <Drop filled size={15} />
                <span>{count}/{GOAL}</span>
              </motion.div>
            ) : (
              <motion.span key="cam" className="camera" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            )}
          </AnimatePresence>
        </motion.div>

        <AnimatePresence>
          {!bare && phase === "open" && round === 1 && (
            <motion.span
              className="hint"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0, transition: { delay: 0.9 } }}
              exit={{ opacity: 0 }}
            >
              <svg width="34" height="30" viewBox="0 0 34 30" fill="none" aria-hidden="true">
                <path d="M3 27C12 25 22 18 27 5m0 0-5 4m5-4 2 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              {l.click}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
