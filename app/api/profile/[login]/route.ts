import { NotAUser, NotFound, loadProfile } from "@/lib/server/profile";

/*
 * GET /api/profile/:login
 * Everything the story needs for one person, fetched with the site's GitHub token
 * and cached at the edge for an hour. When there is no token, or GitHub pushes back,
 * it answers with { fallback: true } and the browser fetches the data itself.
 */

const fallback = (reason: string, status = 503) => Response.json({ fallback: true, reason }, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(_req: Request, { params }: { params: Promise<{ login: string }> }) {
  const login = (await params).login.toLowerCase();
  if (!/^[a-z\d][a-z\d-]{0,38}$/.test(login)) return Response.json({ error: "not-found" }, { status: 404 });

  const token = process.env.GITHUB_TOKEN;
  if (!token) return fallback("no-token");

  try {
    const data = await loadProfile(token, login);
    return Response.json(data, {
      headers: {
        "Cache-Control": "public, max-age=300",
        "Netlify-CDN-Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400, durable",
      },
    });
  } catch (e) {
    if (e instanceof NotFound) {
      return Response.json({ error: "not-found" }, { status: 404, headers: { "Netlify-CDN-Cache-Control": "public, s-maxage=600" } });
    }
    if (e instanceof NotAUser) return fallback("not-a-user", 422);
    console.error("profile failed", login, e instanceof Error ? e.message : e);
    return fallback("upstream", 502);
  }
}
