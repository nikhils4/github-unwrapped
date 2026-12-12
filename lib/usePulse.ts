"use client";

import { useSyncExternalStore } from "react";

export interface PulseData {
  count: number;
  points: [number, number][];
  cells: [number, number, number][];
  countries: { code: string; name: string; n: number }[];
  hour: number;
  day: number;
  hours: number[];
  /** This week's race: stories per country since Monday 00:00 UTC, most first. */
  week: { code: string; n: number }[];
  weekEnds: number;
  /** Last week's winner. */
  champ: string | null;
}

/* One copy of the live numbers for the whole page, refreshed every 30 seconds while anything is showing them. */
let data: PulseData | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

function pull() {
  if (document.hidden) return;
  fetch("/api/pulse")
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => { if (d && typeof d.count === "number") { data = { cells: [], hour: 0, day: 0, hours: [], week: [], weekEnds: 0, champ: null, ...d }; listeners.forEach((l) => l()); } })
    .catch(() => {});
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (!timer) { pull(); timer = setInterval(pull, 30000); }
  return () => {
    listeners.delete(l);
    if (!listeners.size && timer) { clearInterval(timer); timer = null; }
  };
}

export const usePulse = () => useSyncExternalStore(subscribe, () => data, () => null);

/** Start from numbers the server already had, so a page can show them before the first refresh. */
export function seedPulse(d: Partial<PulseData> & { count: number }) {
  if (!data) data = { points: [], cells: [], countries: [], hour: 0, day: 0, hours: [], week: [], weekEnds: 0, champ: null, ...d };
}
