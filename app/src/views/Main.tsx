import {language,Languages,glasses,duration,streakText} from "../lib/Picker";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Drop } from "../components/Drop";
import { Glass } from "../components/Glass";
import {
  api,
  isTauri,
  openExternal,
  playSound,
  PRO_CHECKOUT_URL,

  Settings,
  Snapshot,
  useNow,
  useSnapshot,
} from "../lib/sip";

const ease = [0.32, 0.72, 0, 1] as const;

const GLASS_SIZES = [200, 250, 330, 500];

export function Main() {
  const snap = useSnapshot();
  const [tab, setTab] = useState<"today" | "settings">("today");
  const l=language(snap?.settings.language);
  const win = isTauri ? getCurrentWindow() : null;

  return (
    <div className="app" lang={l.code}>
      <header className="titlebar" data-tauri-drag-region>
        <div className="logo">
          <i /> Sip {snap?.isPro && <span className="pro-pill-sm">PRO</span>}
        </div>
        <div className="spacer" data-tauri-drag-region />
        <button className="icon-btn" aria-label={l.minimize} onClick={() => win?.minimize()}>
          <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 6h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
        <button className="icon-btn" aria-label={l.close} onClick={() => win?.hide()}>
          <svg width="12" height="12" viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </header>

      <nav className="tabs" dir={l.code==="ar"?"rtl":"ltr"}>
        {(["today", "settings"] as const).map((t) => (
          <button key={t} className="tab" data-active={tab === t} onClick={() => setTab(t)}>
            {tab === t && <motion.span layoutId="pill" className="tab-pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
            <span className="tab-label">{l[t]}</span>
          </button>
        ))}
      </nav>

      <div className="content" dir={l.code==="ar"?"rtl":"ltr"}>
        <AnimatePresence initial={false} mode="popLayout">
          {snap && (
            <motion.div
              key={tab}
              className="view"
              initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
              transition={{ duration: 0.3, ease }}
            >
              {tab === "today" ? <Today snap={snap} /> : <SettingsView snap={snap} />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function Today({ snap }: { snap: Snapshot }) {
  const now = useNow();
  const [slosh, setSlosh] = useState(0);
  const { today, settings, week, streak } = snap;
  const l=language(settings.language);

  const done = today >= settings.goal;
  const paused = snap.pausedUntil * 1000 > now;
  const liters = ((today * settings.glassMl) / 1000).toFixed(2).replace(/\.?0+$/, "");

  return (
    <>
      <div className="card today-card">
        <Glass level={today / settings.goal} size={92} slosh={slosh} happy={done} />
        <div className="big">
          <motion.span key={today} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} style={{ display: "inline-block" }}>
            {today}
          </motion.span>
          <small>/{settings.goal}</small>
        </div>
        <div className={`today-sub ${done ? "done" : ""}`}>
          {done ? l.reached : <>{new Intl.NumberFormat(l.code).format(Number(liters)||0)} L · {l.today}</>}
        </div>
        {streak >= 2 && <div className="streak-pill">{streakText(l,streak)}</div>}
        <div className="drops-row">
          {Array.from({ length: settings.goal }, (_, i) => (
            <Drop key={i} tone="light" size={18} filled={i < today} current={i === today} />
          ))}
        </div>
        <div className="today-actions">
          <button
            className="btn btn-dark"
            onClick={() => {
              setSlosh((s) => s + 1);
              if (settings.sound) playSound("gulp");
              api.drink();
            }}
          >
            + {l.log}
          </button>
          {today > 0 && <button className="undo" onClick={() => api.undo()}>{l.undo}</button>}
        </div>
      </div>

      <div className="card">
        <div className="row">
          <span className="muted">{paused ? "⏸ "+l.due : l.due}</span>
          {paused ? (
            <button className="link" onClick={() => api.pause(0)}>{l.resume}</button>
          ) : (
            <div className="next-right">
              <span>{duration(l,Math.round((snap.nextDue*1000-now)/60000))}</span>
              <button className="pause-mini" onClick={() => api.pause(60)} title={l.pause} aria-label={l.pause}>
                ⏸ {duration(l,60)}
              </button>
            </div>
          )}
        </div>
        <div className="week">
          {week.map((d, i) => {
            const ratio = Math.min(1, d.count / settings.goal);
            const day = new Date(d.date + "T12:00:00").getDay();
            return (
              <div className="day" key={d.date} title={glasses(l,d.count)}>
                <div className="day-bar">
                  <motion.div
                    className={`day-fill ${ratio >= 1 ? "full" : ""}`}
                    initial={{ height: 0 }}
                    animate={{ height: `${ratio * 100}%` }}
                    transition={{ duration: 0.6, ease, delay: i * 0.03 }}
                  />
                </div>
                <span className={`day-label ${i === 6 ? "today" : ""}`}>{new Intl.DateTimeFormat(l.code,{weekday:"narrow"}).format(new Date(2023,0,1+day))}</span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}

function Stepper({ l,value, onChange, min, max, step, format, disabled }: {
  l: ReturnType<typeof language>; value: number; onChange: (v: number) => void; min: number; max: number; step: number; format: (v: number) => string; disabled?: boolean;
}) {
  return (
    <div className="stepper">
      <button disabled={disabled} onClick={() => onChange(Math.max(min, value - step))} aria-label={l.less}>−</button>
      <output>{format(value)}</output>
      <button disabled={disabled} onClick={() => onChange(Math.min(max, value + step))} aria-label={l.more}>+</button>
    </div>
  );
}

function Switch({ on, onChange, disabled }: { on: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      className="switch"
      data-on={on}
      disabled={disabled}
      role="switch"
      aria-checked={on}
      onClick={() => !disabled && onChange(!on)}
    >
      <motion.span layout className="switch-knob" transition={{ type: "spring", stiffness: 500, damping: 32 }} />
    </button>
  );
}

function ProTag() {
  return <span className="pro-tag">Pro</span>;
}

function SettingsView({ snap }: { snap: Snapshot }) {
  const { settings, isPro, licenseKeyMasked } = snap;
  const [autostart, setAutostart] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<"network"|"invalid"|"wrong"|"activation"|null>(null);

  useEffect(() => {
    if (isTauri) isEnabled().then(setAutostart).catch(() => {});
  }, []);

  const l=language(settings.language);

  const set = (patch: Partial<Settings>) => api.updateSettings({ ...settings, ...patch });
  const hour = (h: number) => `${String(h).padStart(2, "0")}:00`;

  const nextGlassSize = (dir: -1 | 1) => {
    const idx = GLASS_SIZES.indexOf(settings.glassMl);
    const cur = idx === -1 ? 1 : idx;
    const next = Math.min(GLASS_SIZES.length - 1, Math.max(0, cur + dir));
    set({ glassMl: GLASS_SIZES[next] });
  };

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    if (!keyInput.trim() || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await api.activateLicense(keyInput.trim());
      setKeyInput("");
    } catch (e) {
      setErr(e==="network"||e==="invalid"||e==="wrong"?e:"activation");
    } finally {
      setBusy(false);
    }
  }

  async function handleDeactivate() {
    if (busy) return;
    setBusy(true);
    setErr(null);
    try {
      await api.deactivateLicense();
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className={`card pro-card ${isPro ? "pro-active" : ""}`}>
        {isPro ? (
          <div className="pro-row">
            <div>
              <div className="pro-title"><i className="pro-dot" /> {l.active}</div>
              <small className="pro-sub">{licenseKeyMasked ?? l.license}</small>
            </div>
            <button className="footer-link" disabled={busy} onClick={handleDeactivate}>{l.deactivate}</button>
          </div>
        ) : (
          <>
            <div className="pro-head">
              <div>
                <div className="pro-title">{l.unlock}</div>
                <small className="pro-sub">{l.offer}</small>
              </div>
              <button className="btn-pro" onClick={() => openExternal(PRO_CHECKOUT_URL)}>{l.buy}</button>
            </div>
            <form className="pro-form" onSubmit={handleActivate}>
              <input
                className="pro-input"
                type="text"
                aria-label={l.key} placeholder={l.key}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                disabled={busy}
              />
              <button className="pro-submit" type="submit" disabled={busy || !keyInput.trim()}>
                {busy ? "…" : l.activate}
              </button>
            </form>
            {err && <div className="pro-error" role="alert">{l[err]}</div>}
          </>
        )}
      </div>

      <div className="card group">
<div className="setting"><div>{l.language}</div><Languages light code={l.code} change={language=>set({language})}/></div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>{l.interval} {!isPro && <ProTag />}</div>
          <Stepper l={l}
            disabled={!isPro}
            value={settings.intervalMin}
            min={15}
            max={180}
            step={15}
            onChange={(v) => set({ intervalMin: v })}
            format={(v) => duration(l,v)}
          />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>
            {l.goal} {!isPro && <ProTag />}
            <small>{new Intl.NumberFormat(l.code).format(settings.goal*settings.glassMl/1000)} L</small>
          </div>
          <Stepper l={l}
            disabled={!isPro}
            value={settings.goal}
            min={3}
            max={16}
            step={1}
            onChange={(v) => set({ goal: v })}
            format={(v) => glasses(l,v)}
          />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>{l.volume} {!isPro && <ProTag />}</div>
          <div className="stepper">
            <button disabled={!isPro} onClick={() => nextGlassSize(-1)} aria-label={l.less}>−</button>
            <output>{settings.glassMl} {l.ml}</output>
            <button disabled={!isPro} onClick={() => nextGlassSize(1)} aria-label={l.more}>+</button>
          </div>
        </div>
      </div>

      <div className="card group">
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>{l.from} {!isPro && <ProTag />}</div>
          <Stepper l={l} disabled={!isPro} value={settings.startHour} min={0} max={23} step={1} onChange={(v) => set({ startHour: v })} format={hour} />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>{l.until} {!isPro && <ProTag />}</div>
          <Stepper l={l} disabled={!isPro} value={settings.endHour} min={1} max={24} step={1} onChange={(v) => set({ endHour: v })} format={hour} />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>
            {l.stop} {!isPro && <ProTag />}
            <small>{l.stopDesc}</small>
          </div>
          <Switch disabled={!isPro} on={settings.stopWhenGoalReached} onChange={(v) => set({ stopWhenGoalReached: v })} />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>
            {l.follow} {!isPro && <ProTag />}
            <small>{l.followDesc}</small>
          </div>
          <Switch
            disabled={!isPro}
            on={settings.monitorMode === "cursor"}
            onChange={(v) => set({ monitorMode: v ? "cursor" : "primary" })}
          />
        </div>
      </div>

      <div className="card group">
        <div className="setting">
          <div>{l.sound}{<small>{l.soft}</small>}</div>
          <Switch on={settings.sound} onChange={(v) => set({ sound: v })} />
        </div>
        <div className="setting">
          <div>{l.startup}</div>
          <Switch
            on={autostart}
            onChange={async (v) => {
              setAutostart(v);
              try { await (v ? enable() : disable()); } catch { setAutostart(!v); }
            }}
          />
        </div>
      </div>

      <div className="settings-footer">
        <button className="footer-link" onClick={() => api.previewReminder()}>{l.preview}</button>
        <button className="footer-link" onClick={() => api.quit()}>{l.quit}</button>
      </div>
    </>
  );
}
