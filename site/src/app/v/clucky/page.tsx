import "@fontsource-variable/caveat";
import type { Metadata } from "next";
import { Clucky } from "./Clucky";

export const metadata: Metadata = { title: "Sip · prototype C (Clucky style)", robots: { index: false } };

export default function CluckyVariant() {
  return <Clucky />;
}
