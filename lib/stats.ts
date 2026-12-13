import type { Raw, Repo } from "./github";
import { DAY, WEEKDAYS, compact, hourLabel, localDay, nf, parseDay, plural } from "./format";

export interface Stats {
  login: string;
  name: string;
  avatar: string;
  id: number;
  partial: boolean;
  joined: string;
  daysOn: number;
  yearsOn: number;
  latestId: number | null;
  /** Percent of all accounts created after this one. */
  earlierThan: number | null;
  repoCount: number;
  ownCount: number;
  forkedCount: number;
  stars: number;
  forksOfYours: number;
  sizeMB: number;
  langCount: number;
  langs: { name: string; n: number; pct: number }[];
  topRepo: Repo | null;
  topRepos: Repo[];
  oldest: Repo | null;
  /** One entry per own repo, oldest first: 0 (long dead) to 4 (touched in the last 90 days). */
  wall: number[];
  dead: number;
  deadPct: number;
  silences: { name: string; days: number }[];
  oneDay: number;
  longestName: string | null;
  favWord: { word: string; n: number } | null;
  burst: { day: string; n: number } | null;
  bestYear: { year: number; n: number } | null;
  startDay: { day: string; pct: number } | null;
  noDesc: number;
  /** `zone` is the guessed UTC offset in hours, or null when the hours are in the viewer's own time zone. */
  clock: { hours: number[]; peak: number; n: number; latePct: number; weekendPct: number; label: string; fromRepos: boolean; zone: number | null } | null;
  /** Organisation repos they lead, already counted with their own. */
  led: { n: number; stars: number; orgs: string[] } | null;
  eventCount: number;
  hotRepo: { name: string; n: number } | null;
  year: {
    days: [string, number, number][];
    total: number;
    longest: number;
    off: number;
    best: { date: string; n: number };
    weekday: string;
    weekendPct: number;
  } | null;
  /**
   * Work outside their own profile in the last year. `org` is the organisation they belong to
   * and built the most in. `top` lists those repos first, then everything else by stars.
   */
  beyond: {
    total: number;
    org: { login: string; n: number; stars: number } | null;
    others: number;
    top: { owner: string; name: string; stars: number }[];
  } | null;
  type: { title: string; line: string };
  /** Their account number, used as the card's edition number. */
  edition: string;
  /** Two colours of their own, each 0 to 360. No other account has the same pair. */
  hue: number;
  hue2: number;
}

function tally<T, K>(list: T[], fn: (x: T) => K | null | undefined) {
  const m = new Map<K, number>();
  for (const x of list) {
    const k = fn(x);
    if (k != null) m.set(k, (m.get(k) || 0) + 1);
  }
  return m;
}
function topOf<K>(map: Map<K, number>): [K, number] | null {
  let best: [K, number] | null = null;
  for (const e of map) if (!best || e[1] > best[1]) best = e;
  return best;
}

/**
 * Guess the hours between their time zone and UTC from when they go quiet.
 * Finds the seven hours in a row with the least activity and calls that midnight to 7 AM.
 * Makes no claim about working hours. Null when there is too little to go on or no clear quiet spell.
 */
export function guessZone(stamps: string[]): number | null {
  if (stamps.length < 40) return null;
  const utc = Array<number>(24).fill(0);
  for (const t of stamps) utc[new Date(t).getUTCHours()]++;
  const sums = utc.map((_, h) => { let n = 0; for (let i = 0; i < 7; i++) n += utc[(h + i) % 24]; return n; });
  const min = Math.min(...sums);
  if (min / stamps.length > 0.08) return null;
  // Several start hours can tie. Take the middle of the longest run of them.
  let best = { start: 0, len: 0 };
  for (let h = 0; h < 24; h++) {
    if (sums[h] !== min || sums[(h + 23) % 24] === min) continue;
    let len = 1;
    while (len < 24 && sums[(h + len) % 24] === min) len++;
    if (len > best.len) best = { start: h, len };
  }
  if (!best.len) return null; // every hour ties: no shape at all
  const quietFrom = (best.start + Math.floor((best.len - 1) / 2)) % 24;
  const off = (24 - quietFrom) % 24;
  return off > 12 ? off - 24 : off;
}

export function compute(d: Raw): Stats {
  const now = Date.now();
  const usr = d.user;
  const age = (t: string) => (now - new Date(t).getTime()) / DAY;

  const daysOn = Math.floor(age(usr.created));
  const latestId = d.latestId && d.latestId > usr.id ? d.latestId : null;

  const own = d.repos.filter((r) => !r.fork);
  const stars = own.reduce((a, r) => a + r.stars, 0);

  const langs = [...tally(own, (r) => r.lang)].sort((a, b) => b[1] - a[1]);
  const langTotal = langs.reduce((a, l) => a + l[1], 0);

  const starred = own.filter((r) => r.stars > 0).sort((a, b) => b.stars - a.stars);
  const byBirth = [...own].sort((a, b) => +new Date(a.created) - +new Date(b.created));
  const dead = own.filter((r) => age(r.pushed) > 730).sort((a, b) => +new Date(a.pushed) - +new Date(b.pushed));

  // Words people reuse in repo names.
  const stop = new Set(["the", "and", "for", "com", "www", "github", "git", "with", usr.login.toLowerCase()]);
  const words = new Map<string, number>();
  for (const r of own) {
    const parts = new Set(
      r.name.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !stop.has(w) && !/^\d+$/.test(w)),
    );
    for (const w of parts) words.set(w, (words.get(w) || 0) + 1);
  }
  const w = topOf(words);
  const burst = topOf(tally(own, (r) => localDay(r.created)));
  const yr = topOf(tally(own, (r) => new Date(r.created).getFullYear()));
  const wd = topOf(tally(own, (r) => new Date(r.created).getDay()));

  // When they work. Recent public activity if there is enough, else repo timestamps.
  let stamps = d.events.map((e) => e.at);
  const fromRepos = stamps.length < 8;
  if (fromRepos) stamps = own.flatMap((r) => [r.created, r.pushed]);
  let clock: Stats["clock"] = null;
  if (stamps.length >= 6) {
    const hours = Array<number>(24).fill(0);
    const zone = guessZone(stamps);
    let weekend = 0;
    for (const t of stamps) {
      // With a guessed zone the card reads the same for every viewer. Without one it falls back to the viewer's clock.
      const dt = new Date(t);
      const at = zone === null ? dt : new Date(+dt + zone * 36e5);
      const hour = zone === null ? at.getHours() : at.getUTCHours();
      const day = zone === null ? at.getDay() : at.getUTCDay();
      hours[hour]++;
      if (day === 0 || day === 6) weekend++;
    }
    const peak = hours.indexOf(Math.max(...hours));
    const late = hours.reduce((a, n, h) => a + (h >= 22 || h < 5 ? n : 0), 0);
    clock = {
      hours, peak, n: stamps.length, fromRepos, zone,
      latePct: (late / stamps.length) * 100,
      weekendPct: (weekend / stamps.length) * 100,
      label: peak >= 21 || peak < 5 ? "Night owl" : peak < 9 ? "Early bird" : peak < 12 ? "Morning machine" : peak < 17 ? "Daylight coder" : "Evening shipper",
    };
  }
  const hot = topOf(tally(d.events, (e) => e.repo));

  // The contribution year.
  let year: Stats["year"] = null;
  if (d.days?.length) {
    // Cut off at the UTC date, so the server and every visitor count the same days.
    const today = new Date(now).toISOString().slice(0, 10);
    const days = d.days.filter((x) => x[0] <= today);
    let total = 0, best = days[0], run = 0, longest = 0, off = 0, weekend = 0;
    const byWd = Array<number>(7).fill(0);
    for (const x of days) {
      const [date, count] = x;
      total += count;
      if (count > best[1]) best = x;
      if (count > 0) { run++; longest = Math.max(longest, run); } else { run = 0; off++; }
      const g = parseDay(date).getDay();
      byWd[g] += count;
      if (g === 0 || g === 6) weekend += count;
    }
    if (total > 0) {
      year = {
        days, total, longest, off,
        best: { date: best[0], n: best[1] },
        weekday: WEEKDAYS[byWd.indexOf(Math.max(...byWd))],
        weekendPct: (weekend / total) * 100,
      };
    }
  }

  // Work under organisations and other people's repos.
  let beyond: Stats["beyond"] = null;
  if (d.beyond && d.beyond.repos.length) {
    const theirs = d.beyond.repos.filter((r) => r.member);
    const byOrg = new Map<string, { login: string; n: number; stars: number }>();
    for (const r of theirs) {
      const o = byOrg.get(r.owner) || { login: r.owner, n: 0, stars: 0 };
      byOrg.set(r.owner, { login: r.owner, n: o.n + 1, stars: o.stars + r.stars });
    }
    const org = [...byOrg.values()].sort((a, b) => b.n - a.n || b.stars - a.stars)[0] || null;
    const rank = (r: { owner: string; stars: number }) => (org && r.owner === org.login ? 1e12 : 0) + r.stars;
    beyond = {
      total: Math.max(d.beyond.total, d.beyond.repos.length),
      org,
      others: Math.max(d.beyond.total, d.beyond.repos.length) - (org?.n || 0),
      top: [...d.beyond.repos].sort((a, b) => rank(b) - rank(a)).slice(0, 5).map(({ owner, name, stars }) => ({ owner, name, stars })),
    };
  }

  const ledRepos = own.filter((r) => r.org);

  const s: Omit<Stats, "type" | "edition" | "hue" | "hue2"> = {
    login: usr.login,
    name: usr.name || usr.login,
    avatar: usr.avatar,
    id: usr.id,
    partial: d.partial,
    joined: usr.created,
    daysOn,
    yearsOn: daysOn / 365.25,
    latestId,
    earlierThan: latestId ? (1 - usr.id / latestId) * 100 : null,
    repoCount: d.repos.length,
    ownCount: own.length,
    forkedCount: d.repos.length - own.length,
    stars,
    forksOfYours: own.reduce((a, r) => a + r.forks, 0),
    sizeMB: own.reduce((a, r) => a + r.size, 0) / 1024,
    langCount: langs.length,
    langs: langs.slice(0, 5).map(([name, n]) => ({ name: name as string, n, pct: (n / langTotal) * 100 })),
    topRepo: starred[0] || null,
    topRepos: starred.slice(0, 5),
    oldest: byBirth[0] || null,
    wall: byBirth.map((r) => { const a = age(r.pushed); return a < 90 ? 4 : a < 365 ? 3 : a < 730 ? 2 : a < 1460 ? 1 : 0; }),
    dead: dead.length,
    deadPct: own.length ? (dead.length / own.length) * 100 : 0,
    silences: dead.slice(0, 5).map((r) => ({ name: r.name, days: Math.floor(age(r.pushed)) })),
    oneDay: own.filter((r) => +new Date(r.pushed) - +new Date(r.created) < DAY && age(r.created) > 60).length,
    longestName: own.reduce<string | null>((a, r) => (r.name.length > (a?.length || 0) ? r.name : a), null),
    favWord: w && w[1] >= (own.length >= 20 ? 3 : 2) ? { word: w[0], n: w[1] } : null,
    burst: burst && burst[1] >= 2 ? { day: burst[0], n: burst[1] } : null,
    bestYear: yr && yr[1] >= 3 ? { year: yr[0], n: yr[1] } : null,
    startDay: wd && own.length >= 8 && wd[1] / own.length >= 0.22 ? { day: WEEKDAYS[wd[0]], pct: (wd[1] / own.length) * 100 } : null,
    noDesc: own.filter((r) => !r.desc).length,
    clock,
    eventCount: d.events.length,
    hotRepo: hot ? { name: hot[0].split("/").pop() as string, n: hot[1] } : null,
    year,
    beyond,
    led: ledRepos.length ? { n: ledRepos.length, stars: ledRepos.reduce((a, r) => a + r.stars, 0), orgs: [...new Set(ledRepos.map((r) => r.org as string))] } : null,
  };
  const [hue, hue2] = coloursOf(usr.id);
  return { ...s, type: archetype(s), edition: "No. " + nf(usr.id), hue, hue2 };
}

/** A short word for a language, as developers say it. Null when the name would not read well in a title. */
const SHORT: Record<string, string> = {
  JavaScript: "JS", TypeScript: "TS", "Jupyter Notebook": "Notebook", "Vim Script": "Vim", "Vim script": "Vim", "Emacs Lisp": "Emacs",
  "Objective-C": "ObjC", "Objective-C++": "ObjC", Dockerfile: "Docker", "Visual Basic .NET": "VB", "Common Lisp": "Lisp",
  "Game Maker Language": "GML", PowerShell: "PowerShell", "C#": "C#", "F#": "F#", "C++": "C++",
};
const langWord = (name?: string) => (!name ? null : SHORT[name] ?? (/^[\w+#.]{1,10}$/.test(name) ? name : null));

/** The same whole number for the same person and salt, every time. Used to choose between names that all fit. */
const pick = (id: number, salt: number, n: number) => (Math.imul(id ^ salt, 0x9e3779b1) >>> 8) % n;

/**
 * Two colours that belong to one account and no other. The account number is scrambled
 * (multiplying by an odd number is reversible, so no two accounts land on the same result),
 * then split in half: fifteen bits for each colour. Holds for the first billion accounts.
 */
export function coloursOf(id: number): [number, number] {
  const x = Math.imul(id, 0x9e3779b1) & 0x3fffffff;
  const turn = (v: number) => Math.round((v / 32768) * 36000) / 100;
  return [turn(x & 32767), turn(x >>> 15)];
}

/**
 * Give this person a name built from their own numbers: a describing word, their home
 * language, and a core type, like "The Daily Rust Marathoner". Every part has to be true
 * of them. Where several parts fit about equally well, the account number chooses, so two
 * similar profiles do not end up with the same name.
 * Nothing here depends on the viewer's time zone, so the name is the same for everyone.
 */
function archetype(s: Omit<Stats, "type" | "edition" | "hue" | "hue2">) {
  const years = Math.floor(s.yearsOn);
  const share = s.ownCount ? s.oneDay / s.ownCount : 0;
  const lang = s.langs[0];
  const y = s.year;
  const top = s.topRepo, topShare = top && s.stars ? top.stars / s.stars : 0;

  // [name, line, score, trait]. A score of 0 means it does not apply.
  const cores: [string, string, number, string][] = [
    ["Quiet Builder", "No noise. Just work that keeps showing up.", 0.3, ""],
    ["Polyglot", `${s.langCount} languages and counting. Syntax is just a detail.`, s.langCount >= 6 ? 0.4 + s.langCount / 20 : 0, "langs"],
    ["Specialist", `${lang?.name} is home. You know every corner of it.`, s.ownCount >= 6 && lang?.pct >= 70 ? 0.45 + lang.pct / 250 : 0, "lang"],
    ["Marathoner", `${y?.longest} days in a row. You do not miss.`, y && y.longest >= 21 && y.longest < 120 ? 0.5 + y.longest / 120 : 0, "streak"],
    ["Long Hauler", `${y?.longest} days in a row. Weekends included.`, y && y.longest >= 120 ? 1.25 : 0, "streak"],
    ["Star Maker", `${compact(s.stars)} stars. People keep what you make.`, s.stars >= 300 && s.stars < 5000 ? 0.6 + Math.log10(s.stars) / 10 : 0, "stars"],
    ["Crowd Pleaser", `${compact(s.stars)} stars. A crowd keeps what you make.`, s.stars >= 5000 && s.stars < 50000 ? 1.05 : 0, "stars"],
    ["Household Name", `${compact(s.stars)} stars. Very few accounts on GitHub have more.`, s.stars >= 50000 ? 1.15 : 0, "stars"],
    ["Hitmaker", `${top?.name} holds ${Math.round(topShare * 100)}% of your stars. One was enough.`, top && s.stars >= 500 && s.ownCount >= 3 && topShare >= 0.7 ? 1.1 : 0, "stars"],
    ["Minimalist", `${nf(s.ownCount)} ${plural(s.ownCount, "repo")}, ${compact(s.stars)} stars. Nothing wasted.`, s.ownCount <= 12 && s.stars >= 1000 ? 1.12 : 0, "few"],
    ["Maintainer", `You lead ${nf(s.led?.n || 0)} ${plural(s.led?.n || 0, "repo")} at ${s.led?.orgs[0]}. One of the top three authors on each.`, s.led && s.led.n >= 3 ? 1.1 : 0, "org"],
    ["Open Sourcerer", `${nf(s.beyond?.total || 0)} repos you do not own got your work this year.`, s.beyond && s.beyond.total >= 15 ? 1.0 + Math.min(0.15, s.beyond.total / 400) : 0, "beyond"],
    ["Idea Machine", "You start more things than most people finish thinking about.", s.ownCount >= 12 && share >= 0.3 ? 0.45 + share / 2 : 0, "restless"],
    ["Repo Factory", `${nf(s.ownCount)} repos of your own. The line never stops.`, s.ownCount >= 150 ? 1.0 : 0, "volume2"],
    ["Archaeologist", "Your profile is a museum of earlier versions of you.", s.ownCount >= 8 && s.deadPct >= 55 ? 0.4 + s.deadPct / 250 : 0, "old"],
    ["Weekend Warrior", "The real work starts when the work week ends.", y && y.weekendPct >= 38 ? 0.5 + y.weekendPct / 200 : 0, "weekend"],
    ["Machine", `${nf(y?.total || 0)} contributions in a year. That is not a hobby.`, y && y.total >= 2500 && y.total < 8000 ? 0.75 + y.total / 20000 : 0, "volume"],
    ["Juggernaut", `${nf(y?.total || 0)} contributions in a year. About ${nf(Math.round((y?.total || 0) / (y?.days.length || 365)))} a day.`, y && y.total >= 8000 ? 1.2 : 0, "volume"],
    ["Collector", `${nf(s.forkedCount)} forks on the shelf. You keep the good stuff close.`, s.forkedCount >= 20 && s.forkedCount > s.ownCount ? 0.6 : 0, "forks"],
    ["Old Guard", `User #${nf(s.id)}. You watched GitHub get built.`, s.id < 50000 ? 1.15 : 0, "years"],
    ["Veteran", `${years} years in. You were here before it was cool.`, years >= 12 && s.id >= 50000 ? 0.5 + years / 60 : 0, "years"],
    ["Sprinter", `${nf(y?.best.n || 0)} contributions in a single day. Then a nap.`, y && y.best.n >= 60 && y.longest < 14 ? 0.62 : 0, "burst"],
    ["Newcomer", "Day one energy. The story is just starting.", s.daysOn < 200 ? 0.9 : 0, "new"],
  ];
  // Everything close to the best fit is a fair name. The account number picks one of them.
  const fits = cores.filter((c) => c[2] > 0).sort((a, b) => b[2] - a[2]);
  const near = fits.filter((c) => c[2] >= fits[0][2] - 0.2);
  const [core, line, , coreTrait] = near[pick(s.id, 1, near.length)];

  // [word, score, trait]
  const words: [string, number, string][] = [
    ["Legendary", s.stars >= 5000 ? 0.8 : 0, "stars"],
    ["Rising", s.stars >= 50 && s.stars < 5000 ? 0.46 : 0, "stars"],
    ["Daily", y && y.off <= 60 ? 0.7 : 0, "streak"],
    ["Relentless", y && y.longest >= 30 ? 0.5 + Math.min(0.3, y.longest / 300) : 0, "streak"],
    ["Steady", y && y.longest >= 10 && y.off <= 180 ? 0.55 : 0, "streak"],
    ["Explosive", y && y.best.n >= 80 ? 0.6 : 0, "burst"],
    ["Weekend", y && y.weekendPct >= 38 ? 0.6 : 0, "weekend"],
    ["Weekday", y && y.total >= 300 && y.weekendPct <= 8 ? 0.55 : 0, "weekend"],
    ["Prolific", s.ownCount >= 40 ? 0.5 + Math.min(0.2, s.ownCount / 1000) : 0, "volume2"],
    ["Focused", s.ownCount >= 3 && s.ownCount <= 15 ? 0.5 : 0, "few"],
    ["Veteran", years >= 10 ? 0.55 : 0, "years"],
    ["Founding", s.id < 500000 ? 0.75 : 0, "years"],
    ["Restless", s.ownCount >= 12 && share >= 0.3 ? 0.5 : 0, "restless"],
    ["Multilingual", s.langCount >= 6 ? 0.5 : 0, "langs"],
    ["Nostalgic", s.ownCount >= 8 && s.deadPct >= 70 ? 0.5 : 0, "old"],
    ["Tidy", s.ownCount >= 10 && s.noDesc === 0 ? 0.55 : 0, "tidy"],
    ["Generous", s.forksOfYours >= 1000 ? 0.6 : 0, "forks2"],
    ["Fresh", s.daysOn < 365 ? 0.6 : 0, "new"],
  ];
  const ok = words.filter((w) => w[1] > 0 && w[2] !== coreTrait).sort((a, b) => b[1] - a[1]);
  const close = ok.filter((w) => w[1] >= ok[0][1] - 0.25);
  const word = close.length ? close[pick(s.id, 2, close.length)][0] : "";

  // Their home language goes in the middle, unless the core already is about languages.
  const tongue = coreTrait === "langs" || coreTrait === "lang" ? (coreTrait === "lang" ? langWord(lang?.name) : null) : langWord(lang?.name);
  return { title: ["The", word, tongue, core].filter(Boolean).join(" "), line };
}

/** The six numbers on the last card and on the saved image. */
export function summaryTiles(s: Stats): [string, string][] {
  // Under 100 stars the star tile gives way to a number that says more about them.
  const active = s.year ? s.year.days.length - s.year.off : 0;
  const third: [string, string] =
    s.stars >= 100 ? [compact(s.stars), "Stars"]
    : active ? [nf(active), plural(active, "Active day")]
    : s.langCount >= 2 ? [nf(s.langCount), "Languages"]
    : [compact(s.stars), "Stars"];
  const t: [string, string][] = [
    [s.yearsOn >= 1 ? s.yearsOn.toFixed(1) + " yrs" : nf(s.daysOn) + " days", "On GitHub"],
    [nf(s.ownCount), plural(s.ownCount, "Repo") + " built"],
    third,
  ];
  if (s.langs[0]) t.push([s.langs[0].name, "Home language"]);
  if (s.year) t.push([compact(s.year.total), "Contributions"], [s.year.longest + " days", "Best streak"]);
  else if (s.clock) t.push([hourLabel(s.clock.peak), "Peak hour"]);
  return t.slice(0, 6);
}
