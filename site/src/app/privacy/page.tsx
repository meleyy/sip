import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Brand";
import { SUPPORT_EMAIL } from "@/lib/config";
import s from "../wf.module.css";

export const metadata: Metadata = {
  title: "Privacy Policy · Sip",
  description: "Sip stores your hydration data locally on your computer. No accounts, no tracking.",
};

export default function PrivacyPage() {
  return (
    <div className={s.page}>
      <nav className={s.nav}>
        <Link href="/" className={s.brand}><Logo /></Link>
        <div className={s.links}>
          <Link href="/" className={s.white}>Back to Sip</Link>
        </div>
      </nav>

      <main className={s.legal}>
        <h1>Privacy Policy</h1>
        <p className={s.legalDate}>Last updated: December 2026</p>

        <h2>1. Local-first by design</h2>
        <p>
          Sip stores your hydration count, daily history, and preferences in a local file (<code>sip.json</code>) on
          your computer. We do not collect, transmit, or sell your hydration data, and Sip requires no account.
        </p>

        <h2>2. Payments &amp; license activation</h2>
        <p>
          Sip Pro purchases are processed by <strong>Dodo Payments</strong>, our Merchant of Record. Payment details,
          billing address, and tax information are handled directly by Dodo Payments under their privacy policy.
        </p>
        <p>
          When you enter a Sip Pro license key inside the app, Sip sends a single request to Dodo Payments to activate
          your key (including your operating system name, e.g. macOS or Windows, to manage device slots). After
          activation, Sip works completely offline.
        </p>

        <h2>3. Website</h2>
        <p>
          This website does not use invasive advertising trackers or sell personal data.
        </p>

        <h2>4. Contact</h2>
        <p>
          Questions about privacy? Email us at{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </p>
      </main>
    </div>
  );
}
