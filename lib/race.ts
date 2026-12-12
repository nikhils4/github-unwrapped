import type { PulseData } from "./usePulse";

/** The flag for a two-letter country code, or a globe when there is none. */
export const flag = (code: string) => (/^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0))) : "🌍");

export interface Place { rank: number; code: string; name: string; n: number }
export type Board = "week" | "all";

/** The table for this week's race or for all time, with names filled in. Equal scores share a rank. */
export function standings(d: Pick<PulseData, "countries" | "week"> | null, board: Board): Place[] {
  if (!d) return [];
  const names = new Map(d.countries.map((c) => [c.code, c.name]));
  const rows = board === "week" ? d.week.map((c) => ({ code: c.code, n: c.n, name: names.get(c.code) || c.code })) : d.countries;
  let rank = 0, last = -1;
  return rows.map((c, i) => {
    if (c.n !== last) { rank = i + 1; last = c.n; }
    return { rank, code: c.code, name: c.name, n: c.n };
  });
}

/** A week's race is worth showing once a few countries are in it. Until then the all-time table stands in. */
export const raceBoard = (d: Pick<PulseData, "week"> | null): Board => (d && d.week.length >= 3 ? "week" : "all");

/** "2d 4h", "5h 12m" or "under a minute". */
export function timeLeft(until: number, now = Date.now()) {
  const m = Math.max(0, Math.floor((until - now) / 6e4));
  if (m < 1) return "under a minute";
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}
