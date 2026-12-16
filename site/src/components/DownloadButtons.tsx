"use client";

import { useEffect, useState } from "react";
import { AppleIcon, WindowsIcon } from "./Brand";
import { MAC_DOWNLOAD_URL, WIN_DOWNLOAD_URL } from "@/lib/config";

import {language} from "./Picker";
type OS = "mac" | "win";

export function DownloadButtons({
  code="en",
  whiteClass,
  darkClass,
  wrapClass,
}: {
  code?:string;
  whiteClass: string;
  darkClass: string;
  wrapClass: string;
}) {
  const l=language(code);
  const [os, setOs] = useState<OS>("mac");

  useEffect(() => {
    if (typeof navigator !== "undefined" && /win/i.test(navigator.userAgent)) {
      setOs("win");
    }
  }, []);

  if (os === "win") {
    return (
      <div className={wrapClass} id="download">
        <a href={WIN_DOWNLOAD_URL} download className={whiteClass}>
          <WindowsIcon /> {code==="en"?"Download for Windows":l.download+" · Windows"}
        </a>
        <a href={MAC_DOWNLOAD_URL} className={darkClass}>
          <AppleIcon /> macOS
        </a>
      </div>
    );
  }

  return (
    <div className={wrapClass} id="download">
      <a href={MAC_DOWNLOAD_URL} className={whiteClass}>
        <AppleIcon /> {l.mac}
      </a>
      <a href={WIN_DOWNLOAD_URL} download className={darkClass}>
        <WindowsIcon /> Windows
      </a>
    </div>
  );
}
