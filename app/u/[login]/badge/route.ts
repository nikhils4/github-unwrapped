import { loadStory } from "@/lib/server/story";

/*
 * A small badge for a GitHub profile README:
 *   [![My GitHub Unwrapped](https://<site>/u/<login>/badge)](https://<site>/u/<login>)
 * Left half says what it is, right half is the person's name in their own colour.
 */
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
// Rough width of bold 11px Verdana, the font badges are drawn in.
const width = (s: string) => Math.ceil([...s].reduce((w, c) => w + (/[A-Z]/.test(c) ? 8.2 : /[ilj.,' ]/.test(c) ? 4 : /[mw]/.test(c) ? 10.4 : 7), 0));

export async function GET(_: Request, { params }: { params: Promise<{ login: string }> }) {
  const { login } = await params;
  const r = await loadStory(login);
  const left = "GitHub Unwrapped";
  const right = r.state === "ok" ? r.stats.type.title : "Get yours";
  const hue = r.state === "ok" ? r.stats.hue : 78;
  const lw = width(left) + 40, rw = width(right) + 22, w = lw + rw, h = 28;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(left)}: ${esc(right)}">
<title>${esc(left)}: ${esc(right)}</title>
<clipPath id="r"><rect width="${w}" height="${h}" rx="6"/></clipPath>
<g clip-path="url(#r)">
<rect width="${lw}" height="${h}" fill="#0b0b0f"/>
<rect x="${lw}" width="${rw}" height="${h}" fill="hsl(${hue},95%,72%)"/>
</g>
<g font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" font-weight="bold">
<text x="12" y="18" fill="hsl(${hue},95%,72%)">★</text>
<text x="27" y="18" fill="#f5f2ea">${esc(left)}</text>
<text x="${lw + 11}" y="18" fill="#0b0b0f">${esc(right)}</text>
</g>
</svg>`;

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": r.state === "ok" ? "public, max-age=3600" : "no-store",
      ...(r.state === "ok" ? { "Netlify-CDN-Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800, durable" } : {}),
    },
  });
}
