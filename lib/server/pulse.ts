import { getStore } from "@netlify/blobs";

/*
 * The pulse: how many stories have been opened, who was unwrapped most recently,
 * and roughly where in the world visitors were.
 *
 * Privacy: places and names are stored apart. A dot on the globe is rounded to
 * a whole degree (about 100 km) and is never tied to a username or a visitor.
 */

export interface Pulse {
  count: number;
  /** Recently unwrapped usernames, kept only so a repeat within two minutes is not counted twice. Never sent out. */
  recent: { login: string; at: number }[];
  /** Rough [lat, lng] of recent visitors, newest first. */
  points: [number, number][];
  countries: Record<string, { name: string; n: number }>;
  /** Stories per whole-degree square, all time. Key is "lat,lng". */
  cells?: Record<string, number>;
  /** Stories per ten minutes, for the last day. Key is the time divided by ten minutes. */
  ticks?: Record<string, number>;
}

const TICK = 6e5;
const MAX_CELLS = 1500;
const EMPTY: Pulse = { count: 0, recent: [], points: [], countries: {} };
let local: Pulse = EMPTY; // used when there is no blob store, e.g. on a laptop

const store = () => getStore({ name: "pulse", consistency: "eventual" });
/** Never let slow storage hold a page up. */
const within = <T,>(p: Promise<T>, what: string, ms = 2500): Promise<T> =>
  Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error(`pulse ${what} timed out`)), ms))]);

async function read(): Promise<Pulse> {
  try {
    return ((await within(store().get("state", { type: "json" }), "read")) as Pulse | null) ?? EMPTY;
  } catch (e) {
    if (process.env.NETLIFY || process.env.NETLIFY_BLOBS_CONTEXT) console.error(e instanceof Error ? e.message : e);
    return local;
  }
}
async function write(p: Pulse) {
  try {
    await within(store().setJSON("state", p), "write");
  } catch (e) {
    if (process.env.NETLIFY || process.env.NETLIFY_BLOBS_CONTEXT) console.error(e instanceof Error ? e.message : e);
    local = p;
  }
}

export interface Geo { code: string; name: string; lat: number | null; lng: number | null }

/** Where Netlify thinks this request came from. Empty when unknown. */
export function geoFrom(headers: Headers): Geo {
  const raw = headers.get("x-nf-geo");
  if (raw) {
    for (const text of [raw, safeAtob(raw)]) {
      try {
        const g = JSON.parse(text);
        return {
          code: g.country?.code || "",
          name: g.country?.name || "",
          lat: typeof g.latitude === "number" ? g.latitude : null,
          lng: typeof g.longitude === "number" ? g.longitude : null,
        };
      } catch {}
    }
  }
  return { code: headers.get("x-country") || "", name: "", lat: null, lng: null };
}
function safeAtob(s: string) {
  try { return Buffer.from(s, "base64").toString("utf8"); } catch { return ""; }
}

export async function record(login: string, geo: Geo) {
  const p = structuredClone(await read());
  const now = Date.now();
  // The same profile opened again within two minutes is one story, not two.
  if (p.recent.some((r) => r.login.toLowerCase() === login.toLowerCase() && now - r.at < 12e4)) return;
  p.count++;
  p.recent = [{ login, at: now }, ...p.recent.filter((r) => r.login.toLowerCase() !== login.toLowerCase())].slice(0, 24);
  // Older states have no squares yet: start them from the dots that were kept.
  if (!p.cells) { p.cells = {}; for (const [la, ln] of p.points) p.cells[`${la},${ln}`] = (p.cells[`${la},${ln}`] || 0) + 1; }
  if (geo.lat != null && geo.lng != null) {
    const at: [number, number] = [Math.round(geo.lat), Math.round(geo.lng)];
    p.points = [at, ...p.points].slice(0, 80);
    const key = at.join(",");
    if (key in p.cells || Object.keys(p.cells).length < MAX_CELLS) p.cells[key] = (p.cells[key] || 0) + 1;
  }
  const tick = Math.floor(now / TICK);
  const ticks: Record<string, number> = { ...p.ticks, [tick]: (p.ticks?.[tick] || 0) + 1 };
  for (const k of Object.keys(ticks)) if (Number(k) <= tick - 144) delete ticks[k];
  p.ticks = ticks;
  if (geo.code) {
    const c = p.countries[geo.code] || { name: geo.name || geo.code, n: 0 };
    p.countries[geo.code] = { name: geo.name || c.name, n: c.n + 1 };
  }
  await write(p);
}

export async function snapshot() {
  const p = await read();
  const tick = Math.floor(Date.now() / TICK);
  const at = (back: number) => p.ticks?.[tick - back] || 0;
  let hour = 0, day = 0;
  for (let i = 0; i < 144; i++) { if (i < 6) hour += at(i); day += at(i); }
  return {
    count: p.count,
    /** The newest dots, newest first. */
    points: p.points.slice(0, 12),
    /** Every square that has had a story: [lat, lng, how many]. */
    cells: Object.entries(p.cells || {}).map(([k, n]) => [...k.split(",").map(Number), n] as [number, number, number]),
    countries: Object.entries(p.countries).map(([code, c]) => ({ code, ...c })).sort((a, b) => b.n - a.n),
    hour,
    day,
    /** Stories per hour for the last 24 hours, oldest first. */
    hours: Array.from({ length: 24 }, (_, h) => { let n = 0; for (let i = 0; i < 6; i++) n += at((23 - h) * 6 + i); return n; }),
  };
}
