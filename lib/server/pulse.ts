import { getStore } from "@netlify/blobs";
import { neon } from "@neondatabase/serverless";

/*
 * The pulse: how many stories have been opened, who was unwrapped most recently,
 * and roughly where in the world visitors were.
 *
 * Where it is kept: Postgres when DATABASE_URL is set (Neon works well and has a
 * free plan), otherwise Netlify Blobs, otherwise memory. Postgres counts each
 * story with one atomic update, so two stories at the same moment are both kept.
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
  /** Stories per country per week, for the race. Outer key is the week number, inner key the country code. */
  weeks?: Record<string, Record<string, number>>;
}

const TICK = 6e5;
const WEEK = 6048e5;
/** Race weeks run Monday to Monday, UTC. The first moment of time was a Thursday, hence the three days. */
const weekOf = (t = Date.now()) => Math.floor((t + 3 * 864e5) / WEEK);
const weekEnds = (week: number) => (week + 1) * WEEK - 3 * 864e5;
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

async function recordBlob(login: string, geo: Geo) {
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
    const week = weekOf(now);
    const weeks: Record<string, Record<string, number>> = { ...p.weeks, [week]: { ...p.weeks?.[week], [geo.code]: (p.weeks?.[week]?.[geo.code] || 0) + 1 } };
    for (const k of Object.keys(weeks)) if (Number(k) < week - 1) delete weeks[k];
    p.weeks = weeks;
  }
  await write(p);
}

async function snapshotBlob() {
  const p = await read();
  const tick = Math.floor(Date.now() / TICK);
  const at = (back: number) => p.ticks?.[tick - back] || 0;
  let hour = 0, day = 0;
  for (let i = 0; i < 144; i++) { if (i < 6) hour += at(i); day += at(i); }
  const week = weekOf();
  const ranked = (w: number) => Object.entries(p.weeks?.[w] || {}).map(([code, n]) => ({ code, n })).sort((a, b) => b.n - a.n || (a.code < b.code ? -1 : 1));
  return {
    /** This week's race: stories per country since Monday, most first. */
    week: ranked(week),
    /** When this week's race ends, in milliseconds. */
    weekEnds: weekEnds(week),
    /** The country that won last week, if there was a race. */
    champ: ranked(week - 1)[0]?.code ?? null,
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

/* ---------- Postgres ---------- */

const DB_URL = process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL || "";
const sql = DB_URL ? neon(DB_URL) : null;

let ready: Promise<void> | null = null;
/** Make the tables once per server start. The first time ever, bring over what Netlify Blobs had. */
function prepare() {
  return (ready ??= (async () => {
    const q = sql!;
    await q.transaction([
      q`CREATE TABLE IF NOT EXISTS pulse_total (id int PRIMARY KEY, n bigint NOT NULL)`,
      q`CREATE TABLE IF NOT EXISTS pulse_country (code text PRIMARY KEY, name text NOT NULL, n int NOT NULL)`,
      q`CREATE TABLE IF NOT EXISTS pulse_cell (lat smallint NOT NULL, lng smallint NOT NULL, n int NOT NULL, PRIMARY KEY (lat, lng))`,
      q`CREATE TABLE IF NOT EXISTS pulse_tick (tick bigint PRIMARY KEY, n int NOT NULL)`,
      q`CREATE TABLE IF NOT EXISTS pulse_recent (login text PRIMARY KEY, at timestamptz NOT NULL)`,
      q`CREATE TABLE IF NOT EXISTS pulse_country_week (week int NOT NULL, code text NOT NULL, n int NOT NULL, PRIMARY KEY (week, code))`,
    ]);
    if ((await q`SELECT 1 FROM pulse_total`).length) return;
    const old = await read();
    // Only the server that claims the total row copies the rest, so nothing is brought over twice.
    const claimed = await q`INSERT INTO pulse_total (id, n) VALUES (1, ${old.count}) ON CONFLICT DO NOTHING RETURNING id`;
    if (!claimed.length || !old.count) return;
    const countries = Object.entries(old.countries);
    const cells = Object.entries(old.cells || {}).map(([k, n]) => [...k.split(",").map(Number), n]);
    const ticks = Object.entries(old.ticks || {});
    await q.transaction([
      q`INSERT INTO pulse_country (code, name, n) SELECT * FROM unnest(${countries.map(([c]) => c)}::text[], ${countries.map(([, v]) => v.name)}::text[], ${countries.map(([, v]) => v.n)}::int[]) ON CONFLICT DO NOTHING`,
      q`INSERT INTO pulse_cell (lat, lng, n) SELECT * FROM unnest(${cells.map((c) => c[0])}::smallint[], ${cells.map((c) => c[1])}::smallint[], ${cells.map((c) => c[2])}::int[]) ON CONFLICT DO NOTHING`,
      q`INSERT INTO pulse_tick (tick, n) SELECT * FROM unnest(${ticks.map(([t]) => Number(t))}::bigint[], ${ticks.map(([, n]) => n)}::int[]) ON CONFLICT DO NOTHING`,
    ]);
  })().catch((e) => { ready = null; throw e; }));
}

async function recordPg(login: string, geo: Geo) {
  const q = sql!;
  await prepare();
  // The same profile opened again within two minutes is one story, not two. One statement, so two servers cannot both count it.
  const fresh = await q`
    INSERT INTO pulse_recent (login, at) VALUES (${login.toLowerCase()}, now())
    ON CONFLICT (login) DO UPDATE SET at = now() WHERE pulse_recent.at < now() - interval '2 minutes'
    RETURNING login`;
  if (!fresh.length) return;
  const tick = Math.floor(Date.now() / TICK);
  const steps = [
    q`UPDATE pulse_total SET n = n + 1 WHERE id = 1`,
    q`INSERT INTO pulse_tick (tick, n) VALUES (${tick}, 1) ON CONFLICT (tick) DO UPDATE SET n = pulse_tick.n + 1`,
    q`DELETE FROM pulse_tick WHERE tick <= ${tick - 144}`,
    q`DELETE FROM pulse_recent WHERE at < now() - interval '1 hour'`,
  ];
  if (geo.code) steps.push(q`
    INSERT INTO pulse_country_week (week, code, n) VALUES (${weekOf()}, ${geo.code}, 1)
    ON CONFLICT (week, code) DO UPDATE SET n = pulse_country_week.n + 1`);
  if (geo.code) steps.push(q`
    INSERT INTO pulse_country (code, name, n) VALUES (${geo.code}, ${geo.name || geo.code}, 1)
    ON CONFLICT (code) DO UPDATE SET n = pulse_country.n + 1, name = CASE WHEN ${geo.name} <> '' THEN ${geo.name} ELSE pulse_country.name END`);
  if (geo.lat != null && geo.lng != null) steps.push(q`
    INSERT INTO pulse_cell (lat, lng, n) VALUES (${Math.round(geo.lat)}, ${Math.round(geo.lng)}, 1)
    ON CONFLICT (lat, lng) DO UPDATE SET n = pulse_cell.n + 1`);
  await q.transaction(steps);
}

async function snapshotPg() {
  const q = sql!;
  await prepare();
  const tick = Math.floor(Date.now() / TICK);
  const week = weekOf();
  const [total, countries, cells, ticks, race, last] = await q.transaction([
    q`SELECT n FROM pulse_total WHERE id = 1`,
    q`SELECT code, name, n FROM pulse_country ORDER BY n DESC, code`,
    q`SELECT lat, lng, n FROM pulse_cell ORDER BY n DESC LIMIT ${MAX_CELLS}`,
    q`SELECT tick, n FROM pulse_tick WHERE tick > ${tick - 144}`,
    q`SELECT code, n FROM pulse_country_week WHERE week = ${week} ORDER BY n DESC, code`,
    q`SELECT code FROM pulse_country_week WHERE week = ${week - 1} ORDER BY n DESC, code LIMIT 1`,
  ]);
  const per = new Map(ticks.map((t) => [Number(t.tick), Number(t.n)]));
  const at = (back: number) => per.get(tick - back) || 0;
  let hour = 0, day = 0;
  for (let i = 0; i < 144; i++) { if (i < 6) hour += at(i); day += at(i); }
  return {
    week: race.map((c) => ({ code: String(c.code), n: Number(c.n) })),
    weekEnds: weekEnds(week),
    champ: last[0] ? String(last[0].code) : null,
    count: Number(total[0]?.n || 0),
    points: [] as [number, number][],
    cells: cells.map((c) => [Number(c.lat), Number(c.lng), Number(c.n)] as [number, number, number]),
    countries: countries.map((c) => ({ code: String(c.code), name: String(c.name), n: Number(c.n) })),
    hour,
    day,
    hours: Array.from({ length: 24 }, (_, h) => { let n = 0; for (let i = 0; i < 6; i++) n += at((23 - h) * 6 + i); return n; }),
  };
}

/** Note that a story was opened. */
export const record = (login: string, geo: Geo) => (sql ? recordPg(login, geo) : recordBlob(login, geo));
/** The numbers the page shows. */
export const snapshot = () => (sql ? snapshotPg() : snapshotBlob());
