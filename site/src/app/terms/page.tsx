import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Brand";
import { PRO_PRICE, SUPPORT_EMAIL } from "@/lib/config";
import s from "../wf.module.css";

export const metadata: Metadata = {
  title: "Terms of Service · Sip",
  description: "Terms of Service and refund policy for Sip desktop app.",
};

export default function TermsPage() {
  return (
    <div className={s.page}>
      <nav className={s.nav}>
        <Link href="/" className={s.brand}><Logo /></Link>
        <div className={s.links}>
          <Link href="/" className={s.white}>Back to Sip</Link>
        </div>
      </nav>

      <main className={s.legal}>
        <h1>Terms of Service</h1>
        <p className={s.legalDate}>Last updated: December 2026</p>

        <h2>1. License</h2>
        <p>
          The free edition of Sip may be downloaded and used indefinitely for personal use. Purchasing Sip Pro grants
          you a non-transferable, lifetime license to unlock Pro features on your personal Mac and Windows devices
          (up to 3 active devices per key, with the ability to deactivate a device at any time in Settings).
        </p>

        <h2>2. Pricing &amp; refunds</h2>
        <p>
          Sip Pro is a one-time purchase ({PRO_PRICE} launch price) processed by <strong>Dodo Payments</strong> as our
          Merchant of Record. There are no recurring subscription charges. If you are unhappy with Sip Pro for any
          reason within 14 days of purchase, email{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> with your receipt for a full refund.
        </p>

        <h2>3. Health disclaimer</h2>
        <p>
          Sip is a simple reminder utility to help you drink water regularly. It is not a medical device and does not
          provide medical advice.
        </p>

        <h2>4. Contact</h2>
        <p>
          Need help with your license or installation? Reach out at{" "}
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.
        </p>
      </main>
    </div>
  );
}
