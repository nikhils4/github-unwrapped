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
  if (!token || !/^[a-z\d][a-z\d-]{0,38}$/i.test(login)) return new Response(null, { status: 204 });
  try {
    if (await exists(token, login)) await record(login, geoFrom(req.headers));
  } catch (e) {
    console.error("pulse failed", e instanceof Error ? e.message : e);
  }
  return new Response(null, { status: 204 });
}
