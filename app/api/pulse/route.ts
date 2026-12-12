import { exists } from "@/lib/server/profile";
import { geoFrom, record, snapshot } from "@/lib/server/pulse";

/* GET: the numbers behind the globe. POST { login }: note that a story was opened. */

export async function GET() {
  return Response.json(await snapshot(), {
    headers: { "Cache-Control": "public, max-age=15", "Netlify-CDN-Cache-Control": "public, s-maxage=20, stale-while-revalidate=120" },
  });
}

export async function POST(req: Request) {
  const login = String((await req.json().catch(() => ({}))).login || "");
  const token = process.env.GITHUB_TOKEN;
  const geo = geoFrom(req.headers);
  const here = Response.json({ code: geo.code, name: geo.name }, { headers: { "Cache-Control": "no-store" } });
  if (!token || !/^[a-z\d][a-z\d-]{0,38}$/i.test(login)) return here;
  try {
    if (await exists(token, login)) await record(login, geo);
  } catch (e) {
    console.error("pulse failed", e instanceof Error ? e.message : e);
  }
  return here;
}
