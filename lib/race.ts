import type { PulseData } from "./usePulse";

/** The flag for a two-letter country code, or a globe when there is none. */
export const flag = (code: string) => (/^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0))) : "🌍");

export interface Place { rank: number; code: string; name: string; n: number }

/** Countries by stories opened, most first. Equal scores share a rank. */
export function standings(d: Pick<PulseData, "countries"> | null): Place[] {
  let rank = 0, last = -1;
  return (d?.countries || []).map((c, i) => {
    if (c.n !== last) { rank = i + 1; last = c.n; }
    return { rank, code: c.code, name: c.name, n: c.n };
  });
}
