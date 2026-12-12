import * as Sentry from "@sentry/nextjs";
import type { Raw, Repo } from "@/lib/github";

/*
 * Server-side loading with the site's own GitHub token (5,000 requests an hour,
 * shared by every visitor). The token never leaves the server.
 */

const DAY = 864e5;
const LEVEL: Record<string, number> = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

const QUERY = `
query ($login: String!, $after: String, $first: Boolean!) {
  user(login: $login) {
    login
    name @include(if: $first)
    databaseId @include(if: $first)
    avatarUrl @include(if: $first)
    createdAt @include(if: $first)
    followers @include(if: $first) { totalCount }
    following @include(if: $first) { totalCount }
    contributionsCollection @include(if: $first) {
      contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } }
    }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, orderBy: { field: PUSHED_AT, direction: DESC }) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes { name isFork stargazerCount forkCount diskUsage createdAt pushedAt description primaryLanguage { name } }
    }
  }
}`;

export class NotFound extends Error {}
/** GitHub has this name but it is not a person (an organisation). The browser path can still handle it. */
export class NotAUser extends Error {}

const headers = (token: string) => ({
  Authorization: `Bearer ${token}`,
  Accept: "application/vnd.github+json",
  "User-Agent": "github-unwrapped",
});

async function graphql(token: string, variables: Record<string, unknown>) {
  const r = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { ...headers(token), "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables }),
  });
  if (!r.ok) throw new Error(`graphql ${r.status}`);
  const body = await r.json();
  if (body.errors?.some((e: { type?: string }) => e.type === "NOT_FOUND")) return null;
  if (body.errors?.length) throw new Error(`graphql ${body.errors[0].message}`);
  return body.data.user;
}

const BEYOND = `
query ($login: String!) {
  user(login: $login) {
    organizations(first: 50) { nodes { login } }
    repositoriesContributedTo(first: 100, includeUserRepositories: false, privacy: PUBLIC, contributionTypes: [COMMIT, PULL_REQUEST, REPOSITORY]) {
      totalCount
      nodes { name isFork stargazerCount owner { login } }
    }
    built: repositories(first: 8, ownerAffiliations: [ORGANIZATION_MEMBER], privacy: PUBLIC, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
      nodes { name owner { login } stargazerCount forkCount diskUsage createdAt pushedAt description primaryLanguage { name } }
    }
  }
}`;

/**
 * True when this person is one of the three people who wrote the most of a repo. Bots do not count.
 * This is what separates "a repo you build under your organisation" from "a repo your employer happens to own".
 */
async function leads(token: string, login: string, owner: string, name: string): Promise<boolean> {
  try {
    const r = await fetch(`https://api.github.com/repos/${owner}/${name}/contributors?per_page=8`, {
      headers: headers(token),
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return false;
    const people: { login: string; type: string }[] = await r.json();
    return people.filter((p) => p.type !== "Bot" && !p.login.endsWith("[bot]")).slice(0, 3).some((p) => p.login.toLowerCase() === login.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Repos outside their own profile: the ones they worked on in the last year, and the organisation
 * repos they lead (`built`), which join their own repos in every count. Never holds the story up.
 */
async function beyond(token: string, login: string): Promise<{ seen: Raw["beyond"]; built: Repo[] }> {
  const none = { seen: null, built: [] };
  try {
    const r = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: { ...headers(token), "Content-Type": "application/json" },
      body: JSON.stringify({ query: BEYOND, variables: { login } }),
      signal: AbortSignal.timeout(5000),
    });
    const user = r.ok ? (await r.json()).data?.user : null;
    const to = user?.repositoriesContributedTo;
    if (!to) return none;
    type Node = { name: string; owner: { login: string }; stargazerCount: number; forkCount: number; diskUsage: number | null; createdAt: string; pushedAt: string | null; description: string | null; primaryLanguage: { name: string } | null };
    const candidates: Node[] = (user.built?.nodes || []).filter(Boolean);
    const checks = await Promise.all(candidates.map((n) => leads(token, login, n.owner.login, n.name)));
    const built: Repo[] = candidates.filter((_, i) => checks[i]).map((r) => ({
      name: r.name,
      org: r.owner.login,
      fork: false,
      stars: r.stargazerCount,
      forks: r.forkCount,
      lang: r.primaryLanguage?.name ?? null,
      size: r.diskUsage ?? 0,
      created: r.createdAt,
      pushed: r.pushedAt || r.createdAt,
      desc: !!r.description,
    }));
    const orgs = new Set<string>((user.organizations?.nodes || []).map((o: { login: string }) => o.login.toLowerCase()));
    return { built, seen: {
      total: to.totalCount,
      repos: to.nodes
        .filter((n: { isFork: boolean } | null) => n && !n.isFork)
        .map((n: { name: string; stargazerCount: number; owner: { login: string } }) => ({
          owner: n.owner.login,
          name: n.name,
          stars: n.stargazerCount,
          member: orgs.has(n.owner.login.toLowerCase()),
        })),
    } };
  } catch {
    return none;
  }
}

async function rest(token: string, path: string) {
  const r = await fetch("https://api.github.com" + path, { headers: headers(token) });
  if (!r.ok) throw new Error(`rest ${r.status} ${path}`);
  return r.json();
}

// The newest account id changes slowly; one lookup a day is plenty.
let newest: { id: number; at: number } | null = null;
async function latestUserId(token: string): Promise<number | null> {
  if (newest && Date.now() - newest.at < DAY) return newest.id;
  try {
    const since = new Date(Date.now() - 2 * DAY).toISOString().slice(0, 10);
    const id = (await rest(token, `/search/users?q=created:%3E=${since}&sort=joined&order=desc&per_page=1`)).items?.[0]?.id;
    if (id) newest = { id, at: Date.now() };
    return id || newest?.id || null;
  } catch {
    return newest?.id ?? null;
  }
}

async function events(token: string, login: string) {
  let all: { type: string; created_at: string; repo?: { name: string } }[] = [];
  for (let page = 1; page <= 3; page++) {
    const batch = await rest(token, `/users/${login}/events/public?per_page=100&page=${page}`).catch(() => []);
    all = all.concat(batch);
    // GitHub hides some events, so a page can come back short and still have more behind it.
    if (!batch.length) break;
  }
  return all.map((e) => ({ type: e.type, at: e.created_at, repo: e.repo?.name }));
}

// Each server instance remembers profiles for an hour, so pages, preview images and the API share one fetch.
const memo = new Map<string, { at: number; data: Promise<Raw> }>();

export function getProfile(token: string, login: string): Promise<Raw> {
  const key = login.toLowerCase();
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < 36e5) return hit.data;
  const data = loadProfile(token, key);
  memo.set(key, { at: Date.now(), data });
  data.catch(() => memo.delete(key));
  if (memo.size > 500) memo.delete(memo.keys().next().value as string);
  return data;
}

/** True if this is a real GitHub account. Cheap when the profile is already remembered. */
export async function exists(token: string, login: string): Promise<boolean> {
  if (memo.has(login.toLowerCase())) return true;
  const r = await fetch(`https://api.github.com/users/${login}`, { headers: headers(token) });
  return r.ok;
}

let warnedAt = 0;
/** Tell Sentry the profile calendar could not be read, at most once every ten minutes per server. */
function warnCalendar(why: string) {
  if (Date.now() - warnedAt < 6e5) return;
  warnedAt = Date.now();
  Sentry.captureMessage(`Public contribution calendar unreadable: ${why}`, { level: "warning", fingerprint: ["public-calendar", why] });
}

/**
 * The contribution calendar exactly as the public profile shows it, read from GitHub's own calendar page.
 * This is the one that includes private contributions when the person has turned them on.
 * The API calendar can come back lower for the same person. Null if the page cannot be read,
 * and Sentry is told, because a change to that page would otherwise lower numbers without anyone noticing.
 */
async function publicCalendar(login: string): Promise<[string, number, number][] | null> {
  try {
    const r = await fetch(`https://github.com/users/${login}/contributions`, {
      headers: { "User-Agent": "github-unwrapped", Accept: "text/html" },
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) { warnCalendar(`HTTP ${r.status}`); return null; }
    const html = await r.text();
    const cells = new Map<string, { date: string; level: number }>();
    for (const [tag] of html.matchAll(/<td[^>]*data-date="[^"]+"[^>]*>/g)) {
      const date = tag.match(/data-date="(\d{4}-\d{2}-\d{2})"/)?.[1];
      const id = tag.match(/\sid="([^"]+)"/)?.[1];
      if (date && id) cells.set(id, { date, level: Number(tag.match(/data-level="(\d)"/)?.[1] || 0) });
    }
    const days: [string, number, number][] = [];
    for (const [, id, text] of html.matchAll(/<tool-tip[^>]*\sfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
      const cell = cells.get(id);
      if (!cell) continue;
      const n = text.match(/^\s*([\d,]+) contribution/);
      days.push([cell.date, n ? Number(n[1].replace(/,/g, "")) : 0, cell.level]);
    }
    // A year of days, each matched to its count, or it is not trusted.
    if (days.length < 360 || days.length !== cells.size) { warnCalendar("page layout changed"); return null; }
    return days.sort((x, y) => (x[0] < y[0] ? -1 : 1));
  } catch (e) {
    warnCalendar(e instanceof Error && e.name === "TimeoutError" ? "timed out" : "request failed");
    return null;
  }
}

async function loadProfile(token: string, login: string): Promise<Raw> {
  const first = await graphql(token, { login, after: null, first: true });
  if (!first) {
    // Not a user. Tell apart "nobody" from "an organisation".
    const r = await fetch(`https://api.github.com/users/${login}`, { headers: headers(token) });
    throw r.status === 404 ? new NotFound() : new NotAUser();
  }

  const [recent, latestId, shown, elsewhere, more] = await Promise.all([
    events(token, first.login),
    latestUserId(token),
    publicCalendar(first.login),
    beyond(token, first.login),
    (async () => {
      const nodes = [];
      let page = first.repositories.pageInfo;
      for (let n = 1; n < 3 && page.hasNextPage; n++) {
        const next = await graphql(token, { login, after: page.endCursor, first: false });
        if (!next) break;
        nodes.push(...next.repositories.nodes);
        page = next.repositories.pageInfo;
      }
      return nodes;
    })(),
  ]);

  const fromApi: [string, number, number][] = first.contributionsCollection.contributionCalendar.weeks.flatMap(
    (w: { contributionDays: { date: string; contributionCount: number; contributionLevel: string }[] }) =>
      w.contributionDays.map((d) => [d.date, d.contributionCount, LEVEL[d.contributionLevel] ?? 0] as [string, number, number]),
  );
  // Prefer what the profile page shows. Fall back to the API calendar when that page cannot be read.
  const days = shown ?? fromApi;

  return {
    user: {
      login: first.login,
      name: first.name,
      id: first.databaseId,
      avatar: first.avatarUrl,
      created: first.createdAt,
      followers: first.followers.totalCount,
      following: first.following.totalCount,
      publicRepos: first.repositories.totalCount,
    },
    repos: [...first.repositories.nodes, ...more].map((r): Repo => ({
      name: r.name,
      fork: r.isFork,
      stars: r.stargazerCount,
      forks: r.forkCount,
      lang: r.primaryLanguage?.name ?? null,
      size: r.diskUsage ?? 0,
      created: r.createdAt,
      pushed: r.pushedAt || r.createdAt,
      desc: !!r.description,
    })).concat(elsewhere.built),
    events: recent,
    days,
    latestId,
    partial: first.repositories.totalCount > 300,
    beyond: elsewhere.seen,
  };
}
