import type { CSSProperties } from "react";

export const DAY = 864e5;
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export const nf = (n: number) => Math.round(n).toLocaleString("en-US");
export const plural = (n: number, one: string, many = one + "s") => (n === 1 ? one : many);
export const fmtDate = (d: string | Date, opt: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", year: "numeric" }) =>
  new Date(d).toLocaleDateString("en-US", opt);
export const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
export const compact = (n: number) =>
  n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : nf(n);

/** A length in card units. One unit is 1% of a phone card's width. */
export const u = (n: number) => `calc(${n} * var(--u))`;

/** Font size that keeps a one-line string inside a column 84 units wide. */
export const fit = (text: string | number, max = 24, avail = 84, ratio = 0.6): CSSProperties => ({
  fontSize: u(Number(Math.min(max, avail / (String(text).length * ratio)).toFixed(2))),
});

export const localDay = (t: string) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export const parseDay = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
