import type { Metadata } from "next";
import "@fontsource-variable/instrument-sans";
import "@fontsource-variable/geist";
// Only used by the ocean wordmark in the footer.
import "@fontsource-variable/nunito";

import { PRO_PRICE, SITE_URL } from "@/lib/config";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Sip · The tiny glass that reminds you to drink",
  description:
    `Sip drops down from the top of your Mac or Windows screen when it's time to drink water. Free forever, optional Pro ${PRO_PRICE} once.`,
  icons: { icon: "/glass.svg" },
  openGraph: {
    title: "Sip · A tiny glass at the top of your screen",
    description:
      `Drink more. Think less. Free forever for Mac & Windows, optional Pro ${PRO_PRICE} once.`,
    url: SITE_URL,
    siteName: "Sip",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Sip · A tiny glass at the top of your screen",
    description:
      `Drink more. Think less. Free forever for Mac & Windows, optional Pro ${PRO_PRICE} once.`,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
