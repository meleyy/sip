import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { openUrl } from "@tauri-apps/plugin-opener";
import { useEffect, useState } from "react";

/** Live Dodo Payments checkout link for Sip Pro ($2.99 one-time). */
export const PRO_CHECKOUT_URL = "https://checkout.dodopayments.com/buy/pdt_0NuCvZjDeeWUriNJW11kB?quantity=1";

export type MonitorMode = "primary" | "cursor";

export type Settings = {
  language?: string;
  intervalMin: number;
  goal: number;
  glassMl: number;
  startHour: number;
  endHour: number;
  sound: boolean;
  stopWhenGoalReached: boolean;
  monitorMode: MonitorMode;
};

export type Snapshot = {
  settings: Settings;
  today: number;
  week: { date: string; count: number }[];
  streak: number;
  nextDue: number;
  pausedUntil: number;
  now: number;
  isPro: boolean;
  licenseKeyMasked: string | null;
};

/** True inside the desktop app; false in a plain browser (design preview). */
export const isTauri = "__TAURI_INTERNALS__" in window;

export async function openExternal(url: string) {
  if (isTauri) {
    await openUrl(url);
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

// ---------- browser mock, so the UI can be previewed (and reused on the landing page) ----------
const bus = new EventTarget();
const mock: Snapshot = {
  settings: {
    intervalMin: 45,
    goal: 8,
    glassMl: 250,
    startHour: 9,
    endHour: 20,
    sound: true,
    stopWhenGoalReached: false,
    monitorMode: "primary",
  },
  today: 3,
  week: [5, 8, 6, 8, 4, 7, 3].map((count, i) => ({
    date: new Date(Date.now() - (6 - i) * 864e5).toISOString().slice(0, 10),
    count,
  })),
  streak: 2,
  nextDue: Math.floor(Date.now() / 1000) + 24 * 60,
  pausedUntil: 0,
  now: Math.floor(Date.now() / 1000),
  isPro: false,
  licenseKeyMasked: null,
};
function mockEmit() {
  mock.week[6].count = mock.today;
  mock.now = Math.floor(Date.now() / 1000);
  bus.dispatchEvent(new CustomEvent("state", { detail: structuredClone(mock) }));
}
export function mockRemind() {
  bus.dispatchEvent(new Event("remind"));
}
const mockApi = {
  snapshot: async () => structuredClone(mock),
  drink: async () => { mock.today++; mockEmit(); },
  undo: async () => { mock.today = Math.max(0, mock.today - 1); mockEmit(); },
  snooze: async (_m: number) => {},
  pause: async (m: number) => {
    const now = Math.floor(Date.now() / 1000);
    mock.pausedUntil = m <= 0 ? 0 : now + m * 60;
    mockEmit();
  },
  hideReminder: async () => { setTimeout(mockRemind, 2500); },
  reminderPending: async () => null as string | null,
  previewReminder: async () => mockRemind(),
  updateSettings: async (s: Settings) => { mock.settings = s; mockEmit(); },
  activateLicense: async (key: string) => {
    if (!key.trim()) throw new Error("Please enter your license key.");
    mock.isPro = true;
    mock.licenseKeyMasked = "SIP-••••-MOCK";
    mockEmit();
    return structuredClone(mock);
  },
  deactivateLicense: async () => {
    mock.isPro = false;
    mock.licenseKeyMasked = null;
    mockEmit();
    return structuredClone(mock);
  },
  quit: async () => {},
};

export const api = isTauri
  ? {
      snapshot: () => invoke<Snapshot>("get_snapshot"),
      drink: () => invoke("drink"),
      undo: () => invoke("undo"),
      snooze: (minutes: number) => invoke("snooze", { minutes }),
      pause: (minutes: number) => invoke("pause", { minutes }),
      hideReminder: () => invoke("hide_reminder"),
      reminderPending: () => invoke<string | null>("reminder_pending"),
      previewReminder: () => invoke("preview_reminder"),
      updateSettings: (settings: Settings) => invoke("update_settings", { settings }),
      activateLicense: (key: string) => invoke<Snapshot>("activate_license", { key }),
      deactivateLicense: () => invoke<Snapshot>("deactivate_license"),
      quit: () => invoke("quit"),
    }
  : mockApi;

/** Subscribe to "state" or "remind" pushes from the core (or the mock). */
export function onEvent<T>(name: "state" | "remind" | "logged", cb: (payload: T) => void): () => void {
  if (!isTauri) {
    const h = (e: Event) => cb((e as CustomEvent).detail as T);
    bus.addEventListener(name, h);
    return () => bus.removeEventListener(name, h);
  }
  let off: (() => void) | undefined;
  let dead = false;
  listen<T>(`sip://${name}`, (e) => cb(e.payload)).then((u) => (dead ? u() : (off = u)));
  return () => {
    dead = true;
    off?.();
  };
}

/** Live app state, pushed by the Rust core on every change. */
export function useSnapshot() {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  useEffect(() => {
    let alive = true;
    // Retry until the core answers (it may still be starting).
    const load = (delay: number) =>
      api.snapshot().then(
        (s) => alive && setSnap(s),
        () => alive && setTimeout(() => load(Math.min(delay * 2, 2000)), delay),
      );
    load(100);
    const off = onEvent<Snapshot>("state", setSnap);
    return () => { alive = false; off(); };
  }, []);
  return snap;
}

/** Re-render every `ms` so relative times stay fresh. */
export function useNow(ms = 15000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function relativeMinutes(targetSec: number, nowMs: number) {
  const mins = Math.max(0, Math.round((targetSec * 1000 - nowMs) / 60000));
  if (mins < 1) return "now";
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m}` : `${h} h`;
}

// ---------- sound ----------
let ctx: AudioContext | null = null;

/** Tiny synthesized water sounds: no audio files to ship. */
export function playSound(kind: "drop" | "gulp") {
  try {
    ctx ??= new AudioContext();
    const t0 = ctx.currentTime;
    const notes = kind === "drop" ? [[880, 1320, 0]] : [[420, 760, 0], [520, 980, 0.11]];
    for (const [from, to, delay] of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(from, t0 + delay);
      osc.frequency.exponentialRampToValueAtTime(to, t0 + delay + 0.09);
      gain.gain.setValueAtTime(0.0001, t0 + delay);
      gain.gain.exponentialRampToValueAtTime(0.18, t0 + delay + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + delay + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + delay);
      osc.stop(t0 + delay + 0.2);
    }
  } catch {
    /* audio is optional */
  }
}
