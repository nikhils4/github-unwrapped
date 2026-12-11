import type { Raw } from "@/lib/github";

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

async function loadProfile(token: string, login: string): Promise<Raw> {
  const first = await graphql(token, { login, after: null, first: true });
  if (!first) {
    // Not a user. Tell apart "nobody" from "an organisation".
    const r = await fetch(`https://api.github.com/users/${login}`, { headers: headers(token) });
    throw r.status === 404 ? new NotFound() : new NotAUser();
  }

  const [recent, latestId, more] = await Promise.all([
    events(token, first.login),
    latestUserId(token),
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

  const days: [string, number, number][] = first.contributionsCollection.contributionCalendar.weeks.flatMap(
    (w: { contributionDays: { date: string; contributionCount: number; contributionLevel: string }[] }) =>
      w.contributionDays.map((d) => [d.date, d.contributionCount, LEVEL[d.contributionLevel] ?? 0] as [string, number, number]),
  );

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
    repos: [...first.repositories.nodes, ...more].map((r) => ({
      name: r.name,
      fork: r.isFork,
      stars: r.stargazerCount,
      forks: r.forkCount,
      lang: r.primaryLanguage?.name ?? null,
      size: r.diskUsage ?? 0,
      created: r.createdAt,
      pushed: r.pushedAt || r.createdAt,
      desc: !!r.description,
    })),
    events: recent,
    days,
    latestId,
    partial: first.repositories.totalCount > 300,
  };
}
