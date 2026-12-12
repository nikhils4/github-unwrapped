/* Public data only, no login. Tries the site's server first (see lib/server/profile.ts), then falls back to calling GitHub from the visitor's browser. */

const API = "https://api.github.com";
const CONTRIB = "https://github-contributions-api.jogruber.de/v4/";
const DAY = 864e5;

export interface Repo {
  name: string;
  /** Set when the repo sits under an organisation they belong to and they are one of its three main authors. */
  org?: string;
  fork: boolean;
  stars: number;
  forks: number;
  lang: string | null;
  size: number;
  created: string;
  pushed: string;
  desc: boolean;
}

export interface Raw {
  user: { login: string; name: string | null; id: number; avatar: string; created: string; followers: number; following: number; publicRepos: number };
  repos: Repo[];
  events: { type: string; at: string; repo?: string }[];
  /** [date, count, level 0 to 4] for the last year, or null when the calendar service is down. */
  days: [string, number, number][] | null;
  latestId: number | null;
  partial: boolean;
  /**
   * Public repos they do not own but put work into over the last year, most of it under organisations.
   * `member` marks an organisation they publicly belong to. Missing when only the browser fallback ran.
   */
  beyond?: { total: number; repos: { owner: string; name: string; stars: number; member: boolean }[] } | null;
}

/** An error whose message is safe to show to the visitor. */
export class WrapError extends Error {}

async function gh(path: string) {
  let r: Response;
  try {
    r = await fetch(API + path, { headers: { Accept: "application/vnd.github+json" } });
  } catch {
    throw new WrapError("Could not reach GitHub. Check your connection.");
  }
  if (r.status === 404) throw new WrapError("No one on GitHub has that username.");
  if (r.status === 403 || r.status === 429) {
    const reset = Number(r.headers.get("x-ratelimit-reset"));
    const at = reset ? new Date(reset * 1000).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : "in a little while";
    throw new WrapError(`GitHub only allows a few free lookups an hour. Try again at ${at}.`);
  }
  if (!r.ok) throw new WrapError("GitHub had a problem. Try again.");
  return r.json();
}

const soft = <T,>(p: Promise<T>, ms = 7000): Promise<T | null> =>
  Promise.race([p.catch(() => null), new Promise<null>((res) => setTimeout(() => res(null), ms))]);

/** The newest account id, so we can say how early someone joined. Uses the search quota, not the main one. */
async function latestUserId(): Promise<number | null> {
  try {
    const c = JSON.parse(localStorage.getItem("uw:latest") || "null");
    if (c && Date.now() - c.t < DAY) return c.id;
  } catch {}
  const since = new Date(Date.now() - 2 * DAY).toISOString().slice(0, 10);
  const r = await fetch(`${API}/search/users?q=created:%3E=${since}&sort=joined&order=desc&per_page=1`);
  if (!r.ok) return null;
  const id: number | null = (await r.json()).items?.[0]?.id || null;
  if (id) try { localStorage.setItem("uw:latest", JSON.stringify({ id, t: Date.now() })); } catch {}
  return id;
}

export async function load(login: string): Promise<Raw> {
  const key = "uw:" + login.toLowerCase();
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || "null");
    if (c) return c;
  } catch {}

  // First choice: the site's own server, which has a far bigger allowance and a shared cache.
  // If it has no token or GitHub pushes back, carry on and fetch from this browser instead.
  try {
    const r = await fetch("/api/profile/" + encodeURIComponent(login.toLowerCase()));
    if (r.ok) {
      const data: Raw = await r.json();
      try { sessionStorage.setItem(key, JSON.stringify(data)); } catch {}
      return data;
    }
    if (r.status === 404 && (await r.json()).error === "not-found") throw new WrapError("No one on GitHub has that username.");
  } catch (e) {
    if (e instanceof WrapError) throw e;
  }

  const usr = await gh("/users/" + encodeURIComponent(login));
  const pages = Math.min(3, Math.max(1, Math.ceil(usr.public_repos / 100)));

  const reposP = Promise.all(
    Array.from({ length: pages }, (_, i) => gh(`/users/${usr.login}/repos?per_page=100&type=owner&sort=pushed&page=${i + 1}`)),
  ).then((a) => a.flat());

  const eventsP = (async () => {
    let all: any[] = [];
    for (let p = 1; p <= 3; p++) {
      const e = await gh(`/users/${usr.login}/events/public?per_page=100&page=${p}`).catch(() => []);
      all = all.concat(e);
      if (!e.length) break;
    }
    return all;
  })();

  const contribP = soft(fetch(CONTRIB + encodeURIComponent(usr.login) + "?y=last").then((r) => (r.ok ? r.json() : null)));
  const latestP = soft(latestUserId(), 5000);

  const [repos, events, contrib, latestId] = await Promise.all([reposP, eventsP, contribP, latestP]);

  const data: Raw = {
    user: {
      login: usr.login, name: usr.name, id: usr.id, avatar: usr.avatar_url, created: usr.created_at,
      followers: usr.followers, following: usr.following, publicRepos: usr.public_repos,
    },
    repos: repos.map((r: any) => ({
      name: r.name, fork: r.fork, stars: r.stargazers_count, forks: r.forks_count, lang: r.language,
      size: r.size, created: r.created_at, pushed: r.pushed_at || r.created_at, desc: !!r.description,
    })),
    events: events.map((e: any) => ({ type: e.type, at: e.created_at, repo: e.repo?.name })),
    days: contrib?.contributions?.map((d: any) => [d.date, d.count, d.level]) || null,
    latestId,
    partial: usr.public_repos > 300,
  };
  try { sessionStorage.setItem(key, JSON.stringify(data)); } catch {}
  return data;
}
