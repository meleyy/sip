"use client";
import {useEffect,useState} from "react";
import {Languages,language} from "@/components/Picker";
import product from "@/lib/product-copy.json";
import Link from "next/link";
import { Logo } from "@/components/Brand";
import { DownloadButtons } from "@/components/DownloadButtons";
import { Drop, DropDefs, IslandDemo } from "@/components/IslandDemo";
import { Ocean } from "@/components/Ocean";
import { Scene } from "@/components/Scene";
import { Sound } from "@/components/Sound";
import {
  DODO_CHECKOUT_URL,
  PRO_PRICE,
  PRO_REGULAR_PRICE,
  SUPPORT_EMAIL,
} from "@/lib/config";
import s from "./wf.module.css";

const cards = [
  { t: "Your rhythm.", g: "Your hours.", p: "Every 45 min out of the box — or customize interval, hours, and glass size with Pro.", pill: "in 45 min", seed: 4 },
  { t: "Never mid-game.", g: "Promise.", p: "Something fullscreen? Sip waits and shows up once you're back.", pill: "waiting…", seed: 8, night: true },
  { t: "Eight drops.", g: "One day.", p: "Each glass fills a drop. Undo a mistake, build a streak, set your own goal.", pill: "drops", seed: 13 },
  { t: "Lives up top.", g: "Out of the way.", p: "Log a glass from the menu bar or tray without opening anything.", pill: "3/8", seed: 21 },
];

const faq = [
  [
    "What's free vs Sip Pro?",
    `Sip Free includes the full notch island, gentle water sound, fullscreen pause, tray quick-log, and 7-day history (every 45 min, 9:00–20:00, 8 glasses). Sip Pro (${PRO_PRICE} once) unlocks custom intervals & hours, custom daily goal & glass size, stop-at-goal, and multi-monitor cursor tracking.`,
  ],
  [
    "Will it interrupt a game or a presentation?",
    "No. Sip checks if you're in fullscreen or presentation mode, quietly waits, and shows up once you're back.",
  ],
  [
    "How does the Pro license work?",
    "After checkout via Dodo Payments, you immediately receive a license key by email. Paste it into Settings → Unlock Sip Pro. One key covers up to 3 Mac & Windows devices and works offline after activation.",
  ],
  [
    "Where is my data stored?",
    "In a tiny sip.json file on your own computer. No account, no cloud sync, no tracking.",
  ],
  [
    "Is it a subscription?",
    `Never. Pay ${PRO_PRICE} once during launch (regular ${PRO_REGULAR_PRICE}), get lifetime updates, and a 14-day no-questions-asked refund guarantee.`,
  ],
];

export default function Home() {
 const [code,setCode]=useState("en");
 useEffect(()=>{setCode(language(localStorage.getItem("sip.locale")||undefined).code)},[]);
 const l=language(code);
 useEffect(()=>{document.documentElement.lang=l.code;document.title="Sip · "+l.hero},[l]);
 const fr=code==="fr";
 const copy=(product as Record<string,typeof product.en>)[code]??product.en;
 const unit=code==="ar"?"د":code==="hi"?"मिनट":code==="vi"?"phút":code==="id"?"menit":"min";
 const freeSchedule="45 "+unit+" · 9:00–20:00 · 8 "+l.glasses;
 const questions=copy===product.en?faq:[
 [copy.freeQ,"Sip Free · "+freeSchedule+". "+copy.history+". Sip Pro · "+PRO_PRICE+" · "+copy.custom+". "+copy.size+". "+copy.stop+". "+copy.follow+"."],
 [copy.gameQ,l.detail2],
 [copy.keyQ,copy.keyA],
 [copy.dataQ,copy.dataA],
 [copy.subQ,copy.subA+" "+l.deal+" · "+PRO_PRICE+" ("+PRO_REGULAR_PRICE+")."]
 ];

 const shown=code==="en"?cards:cards.map((c,i)=>{
 const [t,g]=[l.feature1,l.feature2,l.feature3,l.feature4][i].split("~");
 return {...c,t,g,p:[fr?"Un rappel toutes les 45 min. Avec Pro, adapte les horaires, la fréquence et la taille du verre.":l.detail1,l.detail2,l.detail3,l.detail4][i],pill:["45 "+unit,"…","drops","3/8"][i]}
 });
 
  return (
    <div className={s.page} lang={code} dir={code==="ar"?"rtl":"ltr"}>
      <DropDefs />
      <a href="#pricing" className={s.banner}>
        <span className={s.lime}>{l.deal}</span>
        Sip Pro {l.lifetime} · {PRO_PRICE} <s>{PRO_REGULAR_PRICE}</s> <u>{l.pricing}</u>
      </a>

      <nav className={s.nav}>
        <a href="#top" dir="ltr" className={s.brand}><Logo /></a>
        <div className={s.links}>
          <a href="#features">{l.features}</a>
          <a href="#pricing">{l.pricing}</a>
          <a href="#faq">FAQ</a>
          <Languages code={code} change={c=>{setCode(c);localStorage.setItem("sip.locale",c)}}/>
          <a href="#download" className={s.white}>{code==="en"?"Download Free":l.download}</a>
        </div>
      </nav>

      <header className={s.hero} id="top">
        <span className={s.badge}><i /> Mac &amp; Windows</span>
        <h1>{l.hero}</h1>
        <p className={s.sub}>{l.tag}</p>
        <p className={s.lead}>{l.intro}</p>
        <DownloadButtons code={code} whiteClass={s.white} darkClass={s.dark} wrapClass={s.btns} />
        <small className={s.small}>{copy.free} · {copy.optional} {PRO_PRICE} · {copy.account}</small>
      </header>

      <div className={s.stageWrap}>
        <div className={s.perch}>
          <img src="/glass.svg" alt="" width={44} height={47} />
          <img src="/glass.svg" alt="" width={44} height={47} className={s.flip} />
        </div>
        <div className={s.stage}>
          <Scene />
          <IslandDemo code={code} />
        </div>
      </div>

      <p className={s.statement} id="features">
        {code==="en"?"Sip adds a tiny glass to your screen. Every sip fills a drop":l.lead}
        <span className={s.chip}><Drop filled size={16} /> 4/8</span>
        {code==="en"?"keeps your day on track":l.interval}
        <span className={s.chip}><b className={s.dot} /> 45 {unit}</span>
        {code==="en"?"and gets out of your way.":""}
      </p>

      <section className={s.grid}>
        {shown.map((c) => (
          <article key={c.t} className={s.card}>
            <h3>{c.t} <span>{c.g}</span></h3>
            <p>{c.p}</p>
            <div className={s.thumb}>
              <Scene night={c.night} shift={c.seed * 9} />
              <div className={s.mini}>
                {c.pill === "drops" ? (
                  Array.from({ length: 8 }, (_, i) => <Drop key={i} filled={i < 5} size={14} />)
                ) : (
                  <>
                    <Drop filled size={13} /> <span>{c.pill}</span>
                  </>
                )}
              </div>
            </div>
          </article>
        ))}
      </section>

      <section className={s.pricing} id="pricing">
        <div className={s.priceGrid}>
          <div className={s.priceCard}>
            <div className={s.priceBody}>
              <span className={s.tierTag}>{copy.free}</span>
              <h2>Sip Free</h2>
              <p className={s.price}>$0</p>
              <p className={s.muted}>{copy.habit}</p>
              <ul className={s.perks}>
                <li>{copy.notch}</li>
                <li>{freeSchedule}</li>
                <li>{copy.full}</li>
                <li>{copy.history}</li>
              </ul>
              <a href="#download" className={`${s.dark} ${s.full}`}>{code==="en"?"Download Free":l.download}</a>
              <small className={s.small}>Mac &amp; Windows · {copy.account}</small>
            </div>
          </div>

          <div className={`${s.priceCard} ${s.priceCardPro}`}>
            <div className={s.priceTop}>
              <Scene shift={40} />
              <img src="/glass.svg" alt="" width={62} height={66} />
            </div>
            <div className={s.priceBody}>
              <span className={s.lime}>{l.deal}</span>
              <h2>Sip Pro</h2>
              <p className={s.price}>{PRO_PRICE} <s>{PRO_REGULAR_PRICE}</s></p>
              <p className={s.muted}>{l.once}</p>
              <ul className={s.perks}>
                <li>{copy.custom}</li>
                <li>{copy.size}</li>
                <li>{copy.stop}</li>
                <li>{copy.follow}</li>
              </ul>
              <a
                href={DODO_CHECKOUT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`${s.white} ${s.full}`}
              >
                {copy.buy} · {PRO_PRICE}
              </a>
              <small className={s.small}>{copy.refund}</small>
            </div>
          </div>
        </div>
      </section>

      <section className={s.faq} id="faq">
        <h2>{copy.faq}</h2>
        <div className={s.faqList}>
          {questions.map(([q, a]) => (
            <details key={q} className={s.faqItem}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>

      <footer className={s.footer}>
        <div className={s.footBar}>
          <div className={s.footLinks}>
            <span>© 2026 Sip</span>
            <Link href="/privacy">{copy.privacy}</Link>
            <Link href="/terms">{copy.terms}</Link>
            <a href={`mailto:${SUPPORT_EMAIL}`}>{copy.support}</a>
          </div>
          <Sound label={l.sound} />
          <a href="#top">{l.top} ↑</a>
        </div>
        <div className={s.ocean}><Ocean /></div>
      </footer>
    </div>
  );
}
