import {language} from "../lib/Picker";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Drop } from "../components/Drop";
import { Glass } from "../components/Glass";
import { api, isTauri, mockRemind, onEvent, playSound, useSnapshot } from "../lib/sip";

/**
 * The reminder, as a notch-like island hanging from the top edge of the screen.
 * hidden → pill (slides down) → open (stretches) → done (drop fills) → pill → hidden
 */
type Phase = "hidden" | "pill" | "open" | "done";

const AUTO_HIDE_MS = 30_000;

const SIZE: Record<Phase, { w: number; h: number; r: number }> = {
  hidden: { w: 150, h: 30, r: 15 },
  pill: { w: 168, h: 34, r: 17 },
  open: { w: 356, h: 148, r: 30 },
  done: { w: 356, h: 148, r: 30 },
};
// iOS-like spring: quick, a touch of overshoot.
const spring = { type: "spring", stiffness: 420, damping: 34, mass: 0.9 } as const;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function Island() {
  const snap = useSnapshot();
  const [phase, setPhase] = useState<Phase>("hidden");
  const [round, setRound] = useState(0);
  const [slosh, setSlosh] = useState(0);
  const [hover, setHover] = useState(false);
  const [justLogged, setJustLogged] = useState(false);
  const busy = useRef(false);
  const soundOn = useRef(true);
  soundOn.current = snap?.settings.sound ?? true;

  const l=language(snap?.settings.language);
  const goal = snap?.settings.goal ?? 8;
  const today = snap?.today ?? 0;

  async function open() {
    busy.current = true;
    setJustLogged(false);
    setRound((r) => r + 1);
    setPhase("pill");
    await wait(320);
    setPhase("open");
    if (soundOn.current) playSound("drop");
    await wait(300);
    setSlosh((s) => s + 1);
    busy.current = false;
  }

  async function close(after?: () => unknown) {
    busy.current = true;
    setPhase("pill");
    await wait(380);
    setPhase("hidden");
    await wait(420);
    await after?.();
    await api.hideReminder();
    busy.current = false;
  }

  async function drank() {
    if (busy.current) return;
    setPhase("done");
    setSlosh((s) => s + 1);
    if (soundOn.current) playSound("gulp");
    await api.drink();
    await wait(1700);
    setJustLogged(true);
    await close();
  }

  /** Logged from the tray: just show the drop filling in the small pill. */
  async function logged() {
    busy.current = true;
    setJustLogged(true);
    setPhase("pill");
    if (soundOn.current) playSound("gulp");
    await wait(1600);
    await close();
  }

  useEffect(() => {
    const offA = onEvent("remind", () => void open());
    const offB = onEvent("logged", () => void logged());
    if (isTauri) api.reminderPending().then((p) => { if (p === "remind") open(); else if (p === "logged") logged(); });
    else setTimeout(mockRemind, 500);
    return () => { offA(); offB(); };
  }, []);

  // Ignored: slip away quietly and come back in 10 minutes.
  useEffect(() => {
    if (phase !== "open" || hover) return;
    const t = setTimeout(() => close(() => api.snooze(10)), AUTO_HIDE_MS);
    return () => clearTimeout(t);
  }, [phase, hover, round]);

  const s = SIZE[phase];
  const expanded = phase === "open" || phase === "done";
  const level = Math.min(1, today / goal);

  return (
    <div className="island-stage" lang={l.code} dir={l.code==="ar"?"rtl":"ltr"}>
      <motion.div
        className="island"
        initial={false}
        animate={{
          width: s.w,
          height: s.h,
          borderBottomLeftRadius: s.r,
          borderBottomRightRadius: s.r,
          y: phase === "hidden" ? -s.h - 60 : 0,
        }}
        transition={spring}
        onHoverStart={() => setHover(true)}
        onHoverEnd={() => setHover(false)}
      >
        <span className="ear ear-l" />
        <span className="ear ear-r" />

        <AnimatePresence mode="popLayout" initial={false}>
          {expanded ? (
            <motion.div
              key="open"
              className="island-open"
              initial={{ opacity: 0, scale: 0.92, filter: "blur(6px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)", transition: { delay: 0.08, duration: 0.3 } }}
              exit={{ opacity: 0, scale: 0.94, filter: "blur(6px)", transition: { duration: 0.16 } }}
            >
              <div className="island-top">
                <div className="island-glass">
                  <Glass level={level} size={40} slosh={slosh} happy={phase === "done"} />
                </div>
                <div className="island-text" lang={l.code} dir={l.code==="ar"?"rtl":"ltr"}>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={phase}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                    >
                      <b>{phase === "done" ? l.nice : l.break}</b>
                      <span>{today}/{goal} · {l.today}</span>
                    </motion.div>
                  </AnimatePresence>
                </div>
                {phase === "open" && (
                  <div className="island-actions">
                    <button className="i-later" onClick={() => close(() => api.snooze(10))}>{l.later}</button>
                    <button className="i-drink" onClick={drank}>{l.drink}</button>
                  </div>
                )}
              </div>

              <div className="drops" aria-label={`${today}/${goal} ${l.glasses}`}>
                {Array.from({ length: goal }, (_, i) => (
                  <Drop
                    key={i}
                    size={22}
                    filled={i < today}
                    current={phase === "open" && i === today}
                    delay={phase === "done" && i === today - 1 ? 0.05 : 0}
                  />
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="pill"
              className="island-pill"
              initial={{ opacity: 0, filter: "blur(4px)" }}
              animate={{ opacity: 1, filter: "blur(0px)", transition: { delay: 0.1 } }}
              exit={{ opacity: 0, filter: "blur(4px)", transition: { duration: 0.12 } }}
            >
              <Drop filled={justLogged} size={15} delay={0.15} />
              <span>{today}/{goal}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
