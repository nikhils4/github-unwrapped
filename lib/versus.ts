import type { Raw } from "./github";
import { compact, nf } from "./format";
import type { Stats } from "./stats";

export interface Side { login: string; name: string; avatar: string; title: string }
export interface Row { label: string; a: string; b: string; /** "a", "b", or null for a tie or when one side has no number. */ win: "a" | "b" | null }
export interface Duel { a: Side; b: Side; rows: Row[]; score: [number, number] }

/** Two profiles, one line per thing worth comparing. Bigger wins every line. */
export function duel(a: { raw: Raw; stats: Stats }, b: { raw: Raw; stats: Stats }): Duel {
  const side = (x: { stats: Stats }): Side => ({ login: x.stats.login, name: x.stats.name, avatar: x.stats.avatar, title: x.stats.type.title });
  const line = (label: string, get: (x: { raw: Raw; stats: Stats }) => number | null, show: (n: number) => string = nf): Row => {
    const va = get(a), vb = get(b);
    return { label, a: va == null ? "–" : show(va), b: vb == null ? "–" : show(vb), win: va == null || vb == null || va === vb ? null : va > vb ? "a" : "b" };
  };
  const rows = [
    line("Years on GitHub", (x) => Math.round(x.stats.yearsOn * 10) / 10, (n) => n.toFixed(1)),
    line("Repos built", (x) => x.stats.ownCount),
    line("Stars earned", (x) => x.stats.stars, compact),
    line("Followers", (x) => x.raw.user.followers, compact),
    line("Contributions, last year", (x) => x.stats.year?.total ?? null),
    line("Best streak, days", (x) => x.stats.year?.longest ?? null),
    line("Languages", (x) => x.stats.langCount),
  ];
  return { a: side(a), b: side(b), rows, score: [rows.filter((r) => r.win === "a").length, rows.filter((r) => r.win === "b").length] };
}

export const LOGIN = /^[a-z\d][a-z\d-]{0,38}$/i;
/** Tidy what someone typed or pasted into a plain username. */
export const cleanLogin = (raw: string) => raw.trim().replace(/^@/, "").replace(/^https?:\/\/github\.com\//i, "").split("/")[0];
