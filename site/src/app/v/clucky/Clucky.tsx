"use client";

import { motion, useAnimationControls } from "motion/react";
import { useState } from "react";
import { AppleIcon, Logo, WindowsIcon } from "@/components/Brand";
import { DropDefs, IslandDemo } from "@/components/IslandDemo";
import { Ocean } from "@/components/Ocean";
import { Sound } from "@/components/Sound";
import s from "./clucky.module.css";

const PRICE = "$5";
const pad = (n: number) => String(n).padStart(2, "0");

/** Big faded ring on the page edge with a column of numbers, current one bold. */
function Wheel({ side, values, current, label }: { side: "l" | "r"; values: number[]; current: number; label: string }) {
  const i = Math.max(0, values.indexOf(current));
  return (
    <div className={`${s.wheel} ${side === "l" ? s.left : s.right}`} aria-hidden="true">
      <motion.div className={s.digits} animate={{ y: (2 - i) * 76 }} transition={{ type: "spring", stiffness: 160, damping: 20 }}>
        {values.map((v, k) => (
          <span key={v} style={{ opacity: k === i ? 1 : Math.max(0.12, 0.5 - Math.abs(k - i) * 0.16), rotate: `${(k - i) * (side === "l" ? -8 : 8)}deg` }}>
            {pad(v)}
          </span>
        ))}
      </motion.div>
      <small>{label}</small>
    </div>
  );
}

const waits = [
  { t: "Games", d: "M7 9h10a4 4 0 0 1 4 4v2a3 3 0 0 1-5.4 1.8L14 15h-4l-1.6 1.8A3 3 0 0 1 3 15v-2a4 4 0 0 1 4-4Zm1 2v1.5H6.5V13H8v1.5h1.5V13H11v-1.5H9.5V11Zm8 1a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z" },
  { t: "Calls", d: "M6.6 3.5 9 3l1.8 4.3-2 1.5a11 11 0 0 0 6.4 6.4l1.5-2L21 15l-.5 2.4A2.4 2.4 0 0 1 18 19.5 15.5 15.5 0 0 1 4.5 6 2.4 2.4 0 0 1 6.6 3.5Z" },
  { t: "Movies", d: "M8 5.5v13l11-6.5Z" },
  { t: "Slides", d: "M3 4h18v2h-1v9H4V6H3Zm8 12h2v2.2l2.5 1.8h-7l2.5-1.8Z" },
];

export function Clucky() {
  const [glasses, setGlasses] = useState(0);
  const [today, setToday] = useState(3);
  const glass = useAnimationControls();

  function sip() {
    setGlasses((g) => g + 1);
    setToday((t) => (t >= 8 ? 1 : t + 1));
  }
  function poke() {
    sip();
    glass.start({ rotate: [0, -14, 10, -6, 0], y: [0, -14, 0], transition: { duration: 0.6 } });
  }

  return (
    <div className={s.page}>
      <DropDefs />
      <Wheel side="l" values={[1, 2, 3, 4, 5, 6, 7, 8]} current={today} label="glasses" />
      <Wheel side="r" values={[15, 30, 45, 60, 75, 90]} current={45} label="minutes" />

      <nav className={s.nav}>
        <a href="#top"><Logo /></a>
        <p className={s.counter}>
          <motion.b key={glasses} initial={{ y: -8, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>{glasses}</motion.b>{" "}
          {glasses === 1 ? "glass" : "glasses"} drunk on this page
        </p>
        <a href="#download" className={s.navBtn}>Download the app <AppleIcon /></a>
      </nav>

      <header className={s.hero} id="top">
        <button className={s.mascot} onClick={poke} aria-label="Drink a glass">
          <motion.img src="/glass.svg" alt="" width={124} height={132} animate={glass} />
        </button>
        <span className={s.click}>↗ hey! click me</span>
        <h1>The tiny glass that won&apos;t let you dry out!</h1>
        <div className={s.btns} id="download">
          <a href="#download" className={s.black}>Download for Mac <AppleIcon /></a>
          <a href="#download" className={s.light}>Windows <WindowsIcon /></a>
        </div>
      </header>

      <section className={s.center}>
        <h2>Sip o&apos;clock.</h2>
        <p>Every 45 minutes it drops from your notch. Click Drink and it&apos;s gone.</p>
        <div className={s.demo}><IslandDemo onDrink={sip} /></div>
      </section>

      <section className={s.split}>
        <div>
          <h2>Never<br />mid-game.</h2>
          <p>Something fullscreen? Sip waits, then shows up once you&apos;re back.</p>
        </div>
        <div className={s.tiles}>
          {waits.map((w, i) => (
            <motion.div key={w.t} className={s.tile} whileHover={{ rotate: i % 2 ? 3 : -3, scale: 1.04 }}>
              <span>{w.t}</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={w.d} /></svg>
            </motion.div>
          ))}
        </div>
      </section>

      <section className={s.center}>
        <h2>Pay once.<br />Keep it.</h2>
        <p>{PRICE} one time. Mac and Windows. Try it free for 7 days.</p>
        <a href="#download" className={s.black} style={{ marginTop: 28 }}>Get Sip for {PRICE}</a>
      </section>

      <footer className={s.footer}>
        <div className={s.footBar}>
          <span>© 2026 Sip</span>
          <Sound />
          <a href="#top">Back to top ↑</a>
        </div>
        <div className={s.ocean}><Ocean /></div>
      </footer>
    </div>
  );
}
