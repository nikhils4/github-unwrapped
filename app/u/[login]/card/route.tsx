import { ImageResponse } from "next/og";
import { loadStory } from "@/lib/server/story";
import { summaryTiles } from "@/lib/stats";

/*
 * The preview picture shown when someone pastes their link on X, LinkedIn,
 * Slack and so on. Kept at the edge for a day, because those sites give up
 * on a picture that takes more than a few seconds.
 */
export async function GET(_: Request, { params }: { params: Promise<{ login: string }> }) {
  const { login } = await params;
  const r = await loadStory(login);
  const s = r.state === "ok" ? r.stats : null;
  const hue = s?.hue ?? 250, hue2 = (hue + 140) % 360;
  const mine = `hsl(${hue},95%,72%)`;
  const tiles = s ? summaryTiles(s).filter(([, l]) => l !== "Home language").slice(1, 4) : [];
  const title = s?.type.title ?? "GitHub, unwrapped.";

  const image = new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: 60, color: "#f5f2ea",
          backgroundImage: `linear-gradient(135deg, hsl(${hue},60%,22%) 0%, #0d0d12 55%, hsl(${hue2},55%,18%) 100%)`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, letterSpacing: 4 }}>
          <span style={{ opacity: 0.7 }}>GITHUB UNWRAPPED</span>
          <span style={{ color: mine }}>{s?.edition.toUpperCase() ?? ""}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 44 }}>
          {s && <img src={`https://avatars.githubusercontent.com/u/${s.id}?s=220&v=4`} width={210} height={210} style={{ borderRadius: 52, border: `5px solid ${mine}` }} />}
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 32, opacity: 0.8 }}>{s ? `@${s.login} is` : "Type a username."}</span>
            <span style={{ fontSize: title.length > 22 ? 82 : 100, fontWeight: 800, letterSpacing: -4, lineHeight: 1, color: mine, marginTop: 8 }}>{title}</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 18 }}>
            {tiles.map(([v, l]) => (
              <div key={l} style={{ display: "flex", flexDirection: "column", padding: "16px 26px", borderRadius: 26, border: "2px solid rgba(245,242,234,.25)", backgroundColor: "rgba(245,242,234,.07)" }}>
                <span style={{ fontSize: 44, fontWeight: 800 }}>{v}</span>
                <span style={{ fontSize: 17, letterSpacing: 3, opacity: 0.7 }}>{l.toUpperCase()}</span>
              </div>
            ))}
          </div>
          <span style={{ fontSize: 30, color: mine }}>What are you?</span>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
  if (s) {
    image.headers.set("Cache-Control", "public, max-age=3600");
    image.headers.set("Netlify-CDN-Cache-Control", "public, s-maxage=86400, stale-while-revalidate=604800, durable");
  } else {
    image.headers.set("Cache-Control", "no-store");
  }
  return image;
}
