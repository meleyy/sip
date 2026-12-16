"use client";
import { useEffect, useRef, useState } from "react";
import strings from "./strings.json";
import "./picker.css";
const english = new Intl.DisplayNames(["en"], { type: "language" });
export const locales: Record<string, typeof strings.en> = strings;
export function englishName(code: string) {
  return code === "zh" ? "Chinese (Simplified)" : english.of(code) ?? code;
}
export const orderedLanguages = Object.values(locales).sort((a, b) =>
  englishName(a.code).localeCompare(englishName(b.code), "en"),
);
export function language(code?: string) {
  return (
    locales[code || ""] ||
    locales[
      typeof navigator === "undefined" ? "en" : navigator.language.split("-")[0]
    ] ||
    strings.en
  );
}
export function Picker({
  value,
  label,
  items,
  onChange,
  bilingual = false,
  light = false,
}: {
  value: string;
  label: string;
  items: [string, string][];
  onChange: (key: string) => void;
  bilingual?: boolean;
  light?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    anchor = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0, width: 0, maxHeight: 0 });
  useEffect(() => {
    const resize = () => { if(ref.current?.open) position(); };
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [bilingual, items.length]);
  function position() {
    const r = anchor.current!.getBoundingClientRect(),
      width = Math.min(innerWidth - 24, bilingual ? 168 : Math.max(156, r.width));
    const h = Math.min(
      bilingual ? 228 : items.length * 39 + 12,
      Math.max(r.top, innerHeight - r.bottom) - 16,
    );
    const up = innerHeight - r.bottom < h + 10;
    setPos({
      top: up ? r.top - h - 7 : r.bottom + 7,
      left: Math.min(innerWidth - width - 12, Math.max(12, r.right - width)),
      width,
      maxHeight: h,
    });
  }
  function open() {
    position();
    ref.current!.showModal();
    requestAnimationFrame(() => {
      const d = ref.current!;
      d.querySelector<HTMLElement>("[aria-selected=true]")?.focus({
        preventScroll: true,
      });
      d.querySelector("[aria-selected=true]")?.scrollIntoView({
        block: "nearest",
      });
    });
  }
  return (
    <>
      <button
        type="button"
        ref={anchor}
        className={"sip-pick" + (light ? " light" : "") + (bilingual ? " sip-language-trigger" : "")}
        aria-label={label + " · " + items.find((a) => a[0] === value)?.[1]}
        aria-haspopup="dialog"
        onClick={open}
      >
        {items.find((a) => a[0] === value)?.[1]}
        <svg
          width="13"
          height="13"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
        >
          <path d="m3 6 5 5 5-5" />
        </svg>
      </button>
      <dialog
        aria-label={label}
        ref={ref}
        style={pos}
        className={"sip-menu" + (light ? " light" : "") + (bilingual ? " sip-languages" : "")}
        onClick={(e) => {
          if (e.target === ref.current) ref.current.close();
        }}
        onKeyDown={(e) => {
          e.stopPropagation();
          const all = Array.from(
            ref.current!.querySelectorAll<HTMLButtonElement>("button"),
          );
          const i = all.indexOf(document.activeElement as HTMLButtonElement);
          if (e.key === "Enter" && i < 0) {
            e.preventDefault();
            all[0]?.click();
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            all[
              (i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length
            ]?.focus();
          }
        }}
      >
        <div role="listbox" dir={bilingual?"ltr":undefined} aria-label={label}>
          {items.map(([k, v]) => (
            <button
              key={k}
              type="button"
              role="option"
              aria-selected={value === k}
              onClick={() => {
                ref.current!.close();
                onChange(k);
              }}
            >
              {bilingual ? (
                <span className="sip-names" lang={k} dir="auto">
                  {v}
                  <small lang="en" dir="ltr">{englishName(k)}</small>
                </span>
              ) : v}
              {!bilingual && value === k && <span aria-hidden="true" className="sip-tick">✓</span>}
            </button>
          ))}
        </div>
      </dialog>
    </>
  );
}
export function Languages({
  code,
  change,
  light,
}: {
  code: string;
  change: (key: string) => void;
  light?: boolean;
}) {
  const l = language(code);
  return (
    <Picker
      label={l.language}
      value={l.code}
      items={orderedLanguages.map((x) => [x.code, x.name])}
      bilingual
      onChange={change}
      light={light}
    />
  );
}

type Copy = typeof strings.en;
export function duration(l:Copy,n:number){
  return n<=0 ? l.now : n+(/^(ja|ko|zh)$/.test(l.code)?"":" ")+l.minute;
}
export function glasses(l:Copy,n:number){
  const form=new Intl.PluralRules(l.code).select(n);
  if(l.code==="ar") return n===1?"كوب واحد":n===2?"كوبان":n+" "+(form==="few"?"أكواب":"كوبًا");
  if(l.code==="ru") return n+" "+(form==="one"?"стакан":form==="few"?"стакана":"стаканов");
  if(l.code==="pl") return n+" "+(form==="one"?"szklanka":form==="few"?"szklanki":"szklanek");
  const one:Record<string,string>={en:"glass",fr:"verre",es:"vaso",de:"Glas",it:"bicchiere",pt:"copo",nl:"glas"};
  return n+(/^(ja|ko|zh)$/.test(l.code)?"":" ")+(n===1?one[l.code]??l.glasses:l.glasses);
}
export function streakText(l:Copy,n:number){
  if(l.code==="ru") {
    const f=new Intl.PluralRules("ru").select(n);
    return n+" "+(f==="one"?"день":f==="few"?"дня":"дней")+" подряд";
  }
  if(l.code==="ar")return n===2?"يومان متتاليان":n+(n%100>=3&&n%100<=10?" أيام متتالية":" يومًا متتاليًا");
  if(l.code==="zh")return "连续达标 "+n+" 天";
  if(l.code==="en")return n+"-day streak";
  return n+(/^(ja|ko)$/.test(l.code)?"":" ")+l.streak;
}
