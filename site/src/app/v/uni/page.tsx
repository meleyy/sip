import type { Metadata } from "next";
import { AppleIcon, Logo, WindowsIcon } from "@/components/Brand";
import { DropDefs, IslandDemo } from "@/components/IslandDemo";
import { Ocean } from "@/components/Ocean";
import { Sound } from "@/components/Sound";

// Point these at the real files and checkout once they exist.
const MAC_URL = "#download";
const WIN_URL = "#download";
const BUY_URL = "#download";
const PRICE = "$5";

const faq = [
  ["When does it remind me?", "Every 45 minutes between 9:00 and 20:00. You can change both. Later snoozes it for 10 minutes."],
  ["Will it interrupt a game or a call?", "No. Sip waits while something is fullscreen and shows up once you're back."],
  ["Where is my data?", "In a small file on your computer. No account, no cloud, no tracking."],
  ["Is it a subscription?", `No. Try it free for 7 days, then pay ${PRICE} once. Mac and Windows, one license.`],
];

export const metadata: Metadata = { title: "Sip · prototype A (Uni style)", robots: { index: false } };

export default function UniPrototype() {
  return (
    <main>
      <DropDefs />

      <header className="hero-wrap" id="home">
        <nav>
          <a href="#home" className="nav-logo"><Logo /></a>
          <a href={MAC_URL} className="nav-cta">Download</a>
        </nav>

        <div className="hero">
          <div>
            <h1>A tiny glass of water, right under your notch</h1>
            <p className="lead">Sip drops down from the top of your screen when it&apos;s time to drink. One click and it&apos;s gone.</p>
          </div>
          <div className="cta" id="download">
            <div className="downloads">
              <a className="dl" href={MAC_URL}><AppleIcon /> Download for macOS</a>
              <a className="dl" href={WIN_URL}><WindowsIcon /> Download for Windows</a>
            </div>
            <p className="fine">
              Free trial<i>·</i>No account<i>·</i>{PRICE} one-time purchase <a href={BUY_URL}>Buy now</a>
            </p>
          </div>
        </div>

        <IslandDemo />
      </header>

      <section id="faq">
        <h2>Questions</h2>
        {faq.map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>

      <footer className="foot-wrap">
        <div className="foot">
          <div className="foot-left">
            <a href="#home" className="nav-logo"><Logo /></a>
            <span className="fine">© 2026</span>
          </div>
          <div className="foot-links">
            <a href="#faq">FAQ</a>
            <a href="#home">Privacy</a>
            <a href="#home">Terms</a>
          </div>
          <div className="foot-right">
            <Sound />
            <a href={MAC_URL} className="nav-cta">Download</a>
          </div>
        </div>
        <Ocean />
      </footer>
    </main>
  );
}
