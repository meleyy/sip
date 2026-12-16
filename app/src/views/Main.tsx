import {language,Languages} from "../lib/Picker";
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
  relativeMinutes,
  Settings,
  Snapshot,
  useNow,
  useSnapshot,
} from "../lib/sip";

const ease = [0.32, 0.72, 0, 1] as const;

const proText:Record<string,string[]> = {
 en:["Sip Pro active","Lifetime license","Deactivate","Unlock Sip Pro","Custom schedule, bottle size & multi-screen. $2.99 once.","Get Pro","Paste your license key…","Activate","Glass size","Stop at goal","No more reminders once reached","Follow cursor","Show island on active monitor","day streak"],
 fr:["Sip Pro actif","Licence à vie","Désactiver","Débloquer Sip Pro","Horaires, volumes et écrans multiples. 2,99 $ à vie.","Obtenir Pro","Colle ta clé de licence…","Activer","Volume du verre","Arrêt à l’objectif","Arrêter les rappels une fois le but atteint","Suivre le curseur","Afficher sur l’écran actif","jours de suite"],
 id:["Sip Pro aktif","Lisensi seumur hidup","Nonaktifkan","Buka Sip Pro","Atur jadwal, ukuran botol, dan layar. Sekali bayar $2.99.","Beli Pro","Tempel kunci lisensi…","Aktifkan","Ukuran gelas","Berhenti saat target tercapai","Hentikan pengingat setelah mencapai target","Ikuti kursor","Tampilkan di monitor aktif","hari berturut-turut"],
 hi:["Sip Pro सक्रिय है","आजीवन लाइसेंस","निष्क्रिय करें","Sip Pro अनलॉक करें","समय, बोतल का आकार और कई स्क्रीन। एक बार $2.99।","Pro लें","लाइसेंस कुंजी पेस्ट करें…","सक्रिय करें","गिलास का आकार","लक्ष्य पर रुकें","लक्ष्य पूरा होने पर रिमाइंडर रोकें","कर्सर का अनुसरण करें","सक्रिय स्क्रीन पर दिखाएँ","दिन लगातार"],
 vi:["Sip Pro đã kích hoạt","Giấy phép trọn đời","Hủy kích hoạt","Mở khóa Sip Pro","Tùy chỉnh lịch, dung tích và nhiều màn hình. Trả $2.99 một lần.","Mua Pro","Dán mã bản quyền…","Kích hoạt","Dung tích ly","Dừng khi đạt mục tiêu","Không nhắc thêm khi đã đạt mục tiêu","Theo con trỏ","Hiện trên màn hình đang dùng","ngày liên tiếp"],
 ar:["‏Sip Pro مفعّل","ترخيص دائم","إلغاء التفعيل","تفعيل Sip Pro","تخصيص الأوقات والحجم ودعم عدة شاشات. $2.99 مرة واحدة.","شراء Pro","ألصق مفتاح الترخيص…","تفعيل","حجم الكوب","التوقف عند الهدف","إيقاف التذكيرات بعد بلوغ الهدف","تتبّع المؤشر","العرض على الشاشة النشطة","أيام متتالية"]
};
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
        <button className="icon-btn" aria-label="Minimize" onClick={() => win?.minimize()}>
          <svg width="12" height="12" viewBox="0 0 12 12"><path d="M2 6h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
        <button className="icon-btn" aria-label={l.close} onClick={() => win?.hide()}>
          <svg width="12" height="12" viewBox="0 0 12 12"><path d="M3 3l6 6M9 3l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </header>

      <nav className="tabs">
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
  const pro=proText[l.code]??proText.en;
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
          {l.code!=="en" ? (done?l.nice:`${liters || 0} L · ${l.today}`) : done ? "Goal reached. Well done." : `${liters || 0} L today · ${settings.goal - today} to go`}
        </div>
        {streak >= 2 && <div className="streak-pill">{streak} {pro[13]}</div>}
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
              <span>{relativeMinutes(snap.nextDue, now) === "now" ? "0 min" : `${relativeMinutes(snap.nextDue, now)}`}</span>
              <button className="pause-mini" onClick={() => api.pause(60)} title="Pause reminders for 1 hour">
                Pause 1h
              </button>
            </div>
          )}
        </div>
        <div className="week">
          {week.map((d, i) => {
            const ratio = Math.min(1, d.count / settings.goal);
            const day = new Date(d.date + "T12:00:00").getDay();
            return (
              <div className="day" key={d.date} title={`${d.count} ${l.glasses}`}>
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

function Stepper({ value, onChange, min, max, step, format, disabled }: {
  value: number; onChange: (v: number) => void; min: number; max: number; step: number; format: (v: number) => string; disabled?: boolean;
}) {
  return (
    <div className="stepper">
      <button disabled={disabled} onClick={() => onChange(Math.max(min, value - step))} aria-label="Decrease">−</button>
      <output>{format(value)}</output>
      <button disabled={disabled} onClick={() => onChange(Math.min(max, value + step))} aria-label="Increase">+</button>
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
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (isTauri) isEnabled().then(setAutostart).catch(() => {});
  }, []);

  const l=language(settings.language);
  const pro=proText[l.code]??proText.en;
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
      setErr(typeof e === "string" ? e : (e as Error)?.message || "Activation failed.");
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
              <div className="pro-title"><i className="pro-dot" /> {pro[0]}</div>
              <small className="pro-sub">{licenseKeyMasked ?? pro[1]}</small>
            </div>
            <button className="footer-link" disabled={busy} onClick={handleDeactivate}>{pro[2]}</button>
          </div>
        ) : (
          <>
            <div className="pro-head">
              <div>
                <div className="pro-title">{pro[3]}</div>
                <small className="pro-sub">{pro[4]}</small>
              </div>
              <button className="btn-pro" onClick={() => openExternal(PRO_CHECKOUT_URL)}>{pro[5]}</button>
            </div>
            <form className="pro-form" onSubmit={handleActivate}>
              <input
                className="pro-input"
                type="text"
                placeholder={pro[6]}
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                disabled={busy}
              />
              <button className="pro-submit" type="submit" disabled={busy || !keyInput.trim()}>
                {busy ? "…" : pro[7]}
              </button>
            </form>
            {err && <div className="pro-error">{err}</div>}
          </>
        )}
      </div>

      <div className="card group">
<div className="setting"><div>{l.language}</div><Languages light code={l.code} change={language=>set({language})}/></div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>{l.interval} {!isPro && <ProTag />}</div>
          <Stepper
            disabled={!isPro}
            value={settings.intervalMin}
            min={15}
            max={180}
            step={15}
            onChange={(v) => set({ intervalMin: v })}
            format={(v) => relativeMinutes(v * 60, 0)}
          />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>
            {l.goal} {!isPro && <ProTag />}
            <small>{((settings.goal * settings.glassMl) / 1000).toFixed(2).replace(/\.?0+$/, "")} L</small>
          </div>
          <Stepper
            disabled={!isPro}
            value={settings.goal}
            min={3}
            max={16}
            step={1}
            onChange={(v) => set({ goal: v })}
            format={(v) => `${v} ${l.glasses}`}
          />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>{pro[8]} {!isPro && <ProTag />}</div>
          <div className="stepper">
            <button disabled={!isPro} onClick={() => nextGlassSize(-1)} aria-label="Decrease">−</button>
            <output>{settings.glassMl} ml</output>
            <button disabled={!isPro} onClick={() => nextGlassSize(1)} aria-label="Increase">+</button>
          </div>
        </div>
      </div>

      <div className="card group">
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>{l.from} {!isPro && <ProTag />}</div>
          <Stepper disabled={!isPro} value={settings.startHour} min={0} max={23} step={1} onChange={(v) => set({ startHour: v })} format={hour} />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>{l.until} {!isPro && <ProTag />}</div>
          <Stepper disabled={!isPro} value={settings.endHour} min={1} max={24} step={1} onChange={(v) => set({ endHour: v })} format={hour} />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>
            {pro[9]} {!isPro && <ProTag />}
            <small>{pro[10]}</small>
          </div>
          <Switch disabled={!isPro} on={settings.stopWhenGoalReached} onChange={(v) => set({ stopWhenGoalReached: v })} />
        </div>
        <div className={`setting ${!isPro ? "setting-locked" : ""}`}>
          <div>
            {pro[11]} {!isPro && <ProTag />}
            <small>{pro[12]}</small>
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
          <div>{l.sound}{l.code==="en"&&<small>A soft drop, never an alarm</small>}</div>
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
