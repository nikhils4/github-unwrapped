import { record, snapshot } from "../../lib/server/pulse";

/*
 * The numbers behind the globe, as a plain Netlify function. It takes over
 * /api/pulse on Netlify, where storage and the visitor's rough location are
 * available directly. app/api/pulse is the same thing for local runs.
 */
export default async (req: Request, context: { geo?: { country?: { code?: string; name?: string }; latitude?: number; longitude?: number } }) => {
  if (req.method === "POST") {
    const login = String((await req.json().catch(() => ({}))).login || "");
    const token = process.env.GITHUB_TOKEN;
    const here = { code: context.geo?.country?.code || "", name: context.geo?.country?.name || "" };
    if (token && /^[a-z\d][a-z\d-]{0,38}$/i.test(login)) {
      try {
        const r = await fetch(`https://api.github.com/users/${login}`, { headers: { Authorization: `Bearer ${token}`, "User-Agent": "github-unwrapped" } });
        const g = context.geo;
        if (r.ok) await record(login, { code: g?.country?.code || "", name: g?.country?.name || "", lat: g?.latitude ?? null, lng: g?.longitude ?? null });
      } catch (e) {
        console.error("pulse failed", e instanceof Error ? e.message : e);
      }
    }
    // Tell the page which country this story scored for, so the last card can show the race.
    return Response.json(here, { headers: { "Cache-Control": "no-store" } });
  }
  return Response.json(await snapshot(), {
    headers: { "Cache-Control": "public, max-age=15", "Netlify-CDN-Cache-Control": "public, s-maxage=20, stale-while-revalidate=120" },
  });
};

export const config = { path: "/api/pulse" };
