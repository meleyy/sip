"use client";
import { useEffect, useState, useRef } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  MotionConfig,
} from "motion/react";
import { Glass } from "./Glass";
import { Logo, DROP } from "@/components/Brand";
import { Drop } from "@/components/IslandDemo";
import s from "./setup.module.css";

const spring = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.9,
} as const;
const ease = [0.23, 1, 0.32, 1] as const;
function Sky() {
  const cloud =
    "M0 30a18 18 0 0 1 18-18 24 24 0 0 1 44-4 16 16 0 0 1 22 14 12 12 0 0 1 0 24H12A12 12 0 0 1 0 30Z";
  return (
    <div className={s.sky} aria-hidden>
      {[
        [6, 26, 132],
        [80, 14, 92],
        [87, 53, 164],
        [15, 56, 84],
      ].map(([x, y, w], i) => (
        <svg
          key={x}
          viewBox="-4 -10 110 58"
          style={{
            left: x + "%",
            top: y + "%",
            width: w,
            animationDelay: -i * 4 + "s",
          }}
        >
          <path fill="white" d={cloud} />
        </svg>
      ))}
      {["#8cc8ff", "#58a6ff", "#2e7cf0"].map((fill, i) => (
        <svg
          key={fill}
          className={s.wave}
          style={{
            bottom: -i * 9 + "%",
            animationDuration: 24 + i * 6 + "s",
            animationDirection: i === 1 ? "reverse" : "normal",
          }}
          viewBox="0 0 1440 300"
          preserveAspectRatio="none"
        >
          <path
            fill={fill}
            d={"M0 28 q90 -27 180 0" + " t180 0".repeat(7) + " V300 H0Z"}
          />
        </svg>
      ))}
    </div>
  );
}
function Toggle({
  label,
  on,
  change,
}: {
  label: string;
  on: boolean;
  change: () => void;
}) {
  return (
    <button className={s.row} role="switch" aria-checked={on} onClick={change}>
      {label}
      <span className={s.switch}>
        <motion.i
          initial={false}
          animate={{ x: on ? 18 : 0 }}
          transition={spring}
        />
      </span>
    </button>
  );
}
import { Picker, glasses, duration, orderedLanguages, englishName, language } from "@/components/Picker";
type Native = {
  remove: boolean;
  folder: string;
  settings?: { language?: string; intervalMin?: number; goal?: number };
  invoke: <T = void>(key: string, args?: Record<string, unknown>) => Promise<T>;
  close: () => void;
};
function title(text: string) {
  const [a, b] = text.split("~");
  return (
    <h1>
      {a}
      <em>{b}</em>
    </h1>
  );
}
const LANG = -1;
const CLOSE = -2;
const prompts: Record<string, string> = {
  en: "Choose your ~language",
  ar: "اختر ~لغتك",
  hi: "अपनी ~भाषा चुनें",
  vi: "Chọn ~ngôn ngữ",
  id: "Pilih ~bahasa",
  fr: "Choisis ta ~langue",
  es: "Elige tu ~idioma",
  de: "Wähle deine ~Sprache",
  it: "Scegli la tua ~lingua",
  pt: "Escolha seu ~idioma",
  nl: "Kies je ~taal",
  pl: "Wybierz ~język",
  tr: "Dilini ~seç",
  ru: "Выбери ~язык",
  ja: "言語を~選択",
  zh: "选择~语言",
  ko: "언어 ~선택",
};

function LanguageStep({
  code,
  change,
}: {
  code: string;
  change: (code: string) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>(
      '[aria-checked="true"]',
    );
    if (row && list.current && row.offsetTop + row.offsetHeight > list.current.clientHeight)
      list.current.scrollTop = Math.max(
        0,
        row.offsetTop - list.current.clientHeight / 2 + row.offsetHeight / 2,
      );
  }, []);
  return (
    <div className={s.languageStep}>
      {title(prompts[code])}
      <div
        dir="ltr" className={s.languageList}
        ref={list}
        role="radiogroup"
        aria-label={language(code).language}
        onKeyDown={(e) => {
          const rows = Array.from(list.current!.querySelectorAll("button"));
          const i = rows.indexOf(document.activeElement as HTMLButtonElement);
          const index = (
            {
              ArrowUp: (i + rows.length - 1) % rows.length,
              ArrowDown: (i + 1) % rows.length,
              Home: 0,
              End: rows.length - 1,
            } as Record<string, number>
          )[e.key];
          if (typeof index === "number") {
            e.preventDefault();
            rows[index].focus();
            rows[index].click();
          }
        }}
      >
        {orderedLanguages.map((x) => (
          <button
            key={x.code}
            role="radio"
            aria-checked={code === x.code}
            tabIndex={code === x.code ? 0 : -1}
            onClick={() => change(x.code)}
          >
            <span lang={x.code} dir="auto">
              {x.name}
              <small lang="en" dir="ltr">
                {englishName(x.code)}
              </small>
            </span>
            {code === x.code && (
              <motion.svg
                width="19"
                height="19"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden
              >
                <motion.path
                  d="M3 10.5 8 15 17 5.5"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.18 }}
                />
              </motion.svg>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
export default function Setup({ native }: { native?: Native }) {
  const [error, setError] = useState("");
  const [code, setCode] = useState(
    native ? language(native.settings?.language).code : "fr",
  );
  const l = language(code);
  useEffect(()=>{document.documentElement.lang=code;document.title=native?.remove?l.remove:l.install},[code,l,native]);
  useEffect(() => {
    if (!native)
      setCode(language(localStorage.getItem("sip.locale") || undefined).code);
  }, [native]);
  const [folderMenu, setFolderMenu] = useState(false);
  const finish = useRef(!native);
  const [remove, setRemove] = useState(!!native?.remove),
    [step, setStep] = useState(native?.remove ? 0 : LANG),
    [dir, setDir] = useState(1);
  const [agree, setAgree] = useState(false),
    [startup, setStartup] = useState(true),
    [shortcut, setShortcut] = useState(false),
    [erase, setErase] = useState(false);
  const [delay, setDelay] = useState(native?.settings?.intervalMin ?? 45),
    [goal, setGoal] = useState(native?.settings?.goal ?? 8),
    [folder, setFolder] = useState(
      native?.folder ?? "C:\\Users\\Alex\\AppData\\Local\\Programs\\Sip",
    );
  const [progress, setProgress] = useState(0),
    [tap, setTap] = useState(0),
    [run, setRun] = useState(0),
    [drank, setDrank] = useState(false);
  const reduced = useReducedMotion();

  const end = remove ? 2 : 4,
    busy = step === end - 1,
    done = step === end,
    closed = step === CLOSE,
    launch = step === 5;
  function go(n: number) {
    if (native && n === CLOSE) {
      native.close();
      return;
    }
    setError("");
    setFolderMenu(false);
    setDir(n < step ? -1 : 1);
    setStep(n);
  }
  function reset(mode = remove) {
    setRemove(mode);
    setRun((v) => v + 1);
    setDir(1);
    setStep(mode ? 0 : LANG);
    setProgress(0);
    setAgree(false);
    setErase(false);
    setStartup(true);
    setShortcut(false);
    setDelay(45);
    setGoal(8);
    setFolder("C:\\Users\\Alex\\AppData\\Local\\Programs\\Sip");
    setDrank(false);
    setTap(0);
  }
  useEffect(() => {
    if (!busy) return;
    const start = performance.now();
    let ceiling = native ? 8 : 100,
      reading = false;
    const timer = setInterval(() => {
      const elapsed = performance.now() - start;
      if (native && !finish.current && !reading) {
        reading = true;
        native
          .invoke<number>("stage")
          .then((v) => (ceiling = Math.max(ceiling, v)))
          .catch(() => {})
          .finally(() => (reading = false));
      }
      setProgress(
        Math.min(
          finish.current ? 100 : ceiling,
          Math.floor(elapsed / (remove ? 36 : 48)),
        ),
      );
      if (elapsed > (remove ? 4000 : 5200) && finish.current) {
        clearInterval(timer);
        setStep(end);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [busy, end, remove, run, native]);
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        !busy &&
        !document.querySelector("dialog[open]")
      ) {
        setDir(-1);
        go(CLOSE);
      }
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [busy]);
  const primary = remove
    ? [l.remove, "", l.close]
    : [l.start, l.next, l.install, "", l.open];
  const level = busy
    ? remove
      ? 0.88 * (1 - progress / 100)
      : progress / 100
    : done
      ? remove
        ? 0
        : 1
      : remove
        ? 0.88
        : 0.61;
  const action = (n: number) => {
    if (native && n === 5) {
      native
        .invoke("launch")
        .then(native.close)
        .catch(() => setError(l.failed));
      return;
    }
    if (native && n === end - 1) {
      finish.current = false;
      native
        .invoke("apply", {
          options: { delay, goal, language: code, startup, shortcut, erase },
        })
        .then(() => (finish.current = true))
        .catch((e) => {
          go(remove ? 0 : 2);
          setError(
            String(e) === "running"
              ? l.exitFirst
              : String(e) === "installed"
                ? l.remove + " → " + l.install
                : l.failed,
          );
        });
    }
    setProgress(0);
    go(n);
  };
  const icon = (d: string) => (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
  const replay = l.again;
  return (
    <MotionConfig reducedMotion="user">
      <main className={s.page} data-native={!!native} lang={code}>
        {" "}
        {!native && (
          <>
            <Sky />
            <nav
              className={s.nav}
              style={{ visibility: launch ? "hidden" : "visible" }}
            >
              {[l.installing, l.removing].map((name, i) => (
                <button
                  key={i}
                  aria-pressed={remove === !!i}
                  onClick={() => {
                    if (remove !== !!i || closed || launch) reset(!!i);
                  }}
                >
                  {remove === !!i && (
                    <motion.span layoutId="mode" transition={spring} />
                  )}
                  <b>{name}</b>
                </button>
              ))}
              <button
                title={replay}
                aria-label={replay}
                onClick={() => reset()}
              >
                {icon("M3 11a9 9 0 1 1 2.5 7M3 4v7h7")}
              </button>
            </nav>
          </>
        )}
        <AnimatePresence mode="wait">
          {launch || closed ? (
            <motion.div
              key="outside"
              className={s.outside}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {launch && (
                <motion.div
                  className={s.notch}
                  initial={{ y: "-100%" }}
                  animate={{ y: 0 }}
                  transition={spring}
                >
                  <Glass size={40} level={drank ? 1 : 0.52} happy={drank} />
                  <div>
                    {drank ? l.nice : l.break}
                    <small>
                      {drank ? 1 : 0} / {goal} {l.today}
                    </small>
                  </div>
                  <button onClick={() => (drank ? reset() : setDrank(true))}>
                    {drank ? replay : l.drink}
                  </button>
                </motion.div>
              )}
              <button className={s.primary} onClick={() => reset()}>
                {replay}
              </button>
            </motion.div>
          ) : (
            <motion.section
              key={String(remove) + run}
              className={s.window}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{
                opacity: 0,
                scale: 0.96,
                y: launch ? -45 : 6,
                transition: { duration: 0.16 },
              }}
              transition={spring}
            >
              <header data-tauri-drag-region="">
                {step >= 0 && !remove && !busy && !done ? (
                  <button onClick={() => go(step - 1)} aria-label={l.back}>
                    {icon("M14.5 5 7.5 12l7 7")}
                  </button>
                ) : (
                  <Logo />
                )}
                <div
                  className={s.drops}
                  aria-label={
                    "#" +
                    (step + (remove ? 1 : 2)) +
                    "/" +
                    (end + (remove ? 1 : 2))
                  }
                >
                  {Array.from({ length: end + (remove ? 1 : 2) }, (_, i) => (
                    <Drop
                      size={16}
                      key={i}
                      filled={remove ? i < end - step : i <= step + 1}
                    />
                  ))}
                </div>
                <button
                  aria-label={l.close}
                  disabled={busy}
                  onClick={() => go(CLOSE)}
                >
                  {icon("M6 6l12 12M18 6 6 18")}
                </button>
              </header>
              <div className={s.body}>
                <AnimatePresence initial={false} custom={dir} mode="popLayout">
                  <motion.div
                    key={step}
                    dir={code==="ar"?"rtl":"ltr"} className={s.screen}
                    custom={dir}
                    variants={{
                      enter: (d) => ({ opacity: 0, x: reduced ? 0 : 26 * d }),
                      exit: (d) => ({
                        opacity: 0,
                        x: reduced ? 0 : -20 * d,
                        transition: { duration: 0.14 },
                      }),
                    }}
                    initial="enter"
                    animate={{ opacity: 1, x: 0 }}
                    exit="exit"
                    transition={{ duration: 0.32, ease }}
                  >
                    {step === LANG && (
                      <LanguageStep code={code} change={setCode} />
                    )}
                    {(step === 0 || busy || done) && (
                      <motion.button
                        aria-label="Sip"
                        className={s.glass}
                        onClick={() => setTap((v) => v + 1)}
                        whileTap={{ scale: 0.93, rotate: 6 }}
                        whileHover={{ scale: 1.04 }}
                        transition={spring}
                      >
                        <motion.div
                          initial={{ y: reduced ? 0 : -16, scale: 0.94 }}
                          animate={{ y: 0, scale: 1 }}
                          transition={spring}
                        >
                          <Glass
                            level={level}
                            size={remove && !step ? 100 : 122}
                            happy={done && !remove}
                            slosh={busy ? Math.floor(progress / 21) : tap}
                          />
                          {!busy && !remove && (
                            <svg
                              className={s.rays}
                              viewBox="0 0 220 140"
                              aria-hidden
                            >
                              <path
                                d="M37 39l-15-9m14 23-19 1m27-27-6-12M181 40l16-10m-14 23 19 1m-28-27 6-12"
                                fill="none"
                                stroke="#64aaff"
                                strokeWidth="4"
                                strokeLinecap="round"
                              />
                            </svg>
                          )}
                          {busy && !remove && (
                            <svg className={s.rain} viewBox="0 0 24 26">
                              <path d={DROP} fill="#359aff" />
                            </svg>
                          )}
                        </motion.div>
                      </motion.button>
                    )}
                    {step === 0 &&
                      (remove ? (
                        <>
                          <h1>
                            {code==="es"?"¿":""}{l.remove}
                            <em>{code==="ar"?"؟":code==="fr"?" ?":code==="ja"||code==="zh"?"？":"?"}</em>
                          </h1>
                          <p>{l.removed}</p>
                          <div className={s.group}>
                            <Toggle
                              label={l.erase}
                              on={erase}
                              change={() => setErase(!erase)}
                            />
                          </div>
                        </>
                      ) : (
                        <>
                          {title(l.greeting)}
                          <h2>{l.tag}</h2>
                          <p>{l.lead}</p>
                        </>
                      ))}
                    {!remove && step === 1 && (
                      <>
                        {title(l.before)}
                        <div className={s.group}>
                          <article>
                            <strong>{l.account}</strong>
                            <p>{l.info}</p>
                            <strong>{l.local}</strong>
                            <p>{l.privacy}</p>
                          </article>
                          <Toggle
                            label={l.confirm}
                            on={agree}
                            change={() => setAgree(!agree)}
                          />
                        </div>
                      </>
                    )}
                    {!remove && step === 2 && (
                      <>
                        {title(l.rhythm)}
                        <div className={s.group}>
                          <Toggle
                            label={l.startup}
                            on={startup}
                            change={() => setStartup(!startup)}
                          />
                          <Toggle
                            label={l.shortcut}
                            on={shortcut}
                            change={() => setShortcut(!shortcut)}
                          />
                          <div className={s.row}>
                            {l.interval}
                            <Picker
                              value={String(delay)}
                              label={l.interval}
                              items={Array.from(
                                new Set([30, 45, 60, 90, delay]),
                              )
                                .sort((a, b) => a - b)
                                .map((n) => [String(n), duration(l,n)])}
                              onChange={(v) => setDelay(+v)}
                            />
                          </div>
                          <div className={s.row}>
                            {l.goal}
                            <Picker
                              value={String(goal)}
                              label={l.goal}
                              items={Array.from(
                                new Set([4, 6, 8, 10, 12, goal]),
                              )
                                .sort((a, b) => a - b)
                                .map((n) => [String(n), glasses(l,n)])}
                              onChange={(v) => setGoal(+v)}
                            />
                          </div>
                          <div className={s.row}>
                            <div className={s.folder}>
                              <span>{l.folder}</span>
                              <small title={folder}>{folder}</small>
                            </div>
                            <button
                              className={s.browse}
                              onClick={async () => {
                                if (!native) {
                                  setFolderMenu(!folderMenu);
                                  return;
                                }
                                try {
                                  const dir = await native.invoke<
                                    string | null
                                  >("browse");
                                  if (dir) setFolder(dir);
                                } catch {
                                  setError(l.failed);
                                }
                              }}
                            >
                              {icon(
                                "M2 7V5a1 1 0 0 1 1-1h6l3 3h9a1 1 0 0 1 1 1v11H2V7Z",
                              )}
                              {l.browse}
                            </button>
                          </div>
                          {folderMenu && (
                            <div className={s.folders}>
                              {[
                                "C:\\Users\\Alex\\AppData\\Local\\Programs\\Sip",
                                "D:\\Apps\\Sip",
                              ].map((f) => (
                                <button
                                  key={f}
                                  onClick={() => {
                                    setFolder(f);
                                    setFolderMenu(false);
                                  }}
                                >
                                  {f}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                    {busy && (
                      <>
                        <h1>
                          {remove ? l.removing : l.installing}{" "}
                          <em>{progress} %</em>
                        </h1>
                        <p role="status">
                          {
                            (remove
                              ? [l.check, l.clean, erase ? l.clean : l.check]
                              : [l.busy, l.copy, l.save])[
                              Math.min(2, Math.floor(progress / 34))
                            ]
                          }
                        </p>
                      </>
                    )}
                    {done &&
                      (remove ? (
                        <>
                          {title(l.bye)}
                          <p>{erase ? l.deleted : l.kept}</p>
                        </>
                      ) : (
                        <>
                          {title(l.ready)}
                          <p>
                            {l.first} · {duration(l,delay)}
                          </p>
                        </>
                      ))}
                  </motion.div>
                </AnimatePresence>
              </div>
              {error && (
                <div className={s.error} role="alert">
                  {error}
                  <button aria-label={l.close} onClick={() => setError("")}>×</button>
                </div>
              )}
              <footer>
                {!busy && (
                  <>
                    <button
                      className={s.primary}
                      disabled={
                        !remove &&
                        ((step === 1 && !agree) ||
                          (step === 2 && !folder.trim()))
                      }
                      onClick={() => action(done && remove ? CLOSE : step + 1)}
                    >
                      {step === LANG ? l.next : primary[step]}
                      {!done &&
                        !remove &&
                        step !== LANG &&
                        icon("M4 12h16m-7-7 7 7-7 7")}
                    </button>
                    {!(done && remove) && (
                      <button className={s.cancel} onClick={() => go(CLOSE)}>
                        {done ? l.later : l.cancel}
                      </button>
                    )}
                  </>
                )}
              </footer>
              {remove && step === 0 && (
                <button className={s.lang} onClick={() => go(LANG)}>
                  {l.name}
                </button>
              )}
            </motion.section>
          )}
        </AnimatePresence>
        {!native && <small className={s.note}>{l.simulation}</small>}
      </main>
    </MotionConfig>
  );
}
