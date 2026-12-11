import { ImageResponse } from "next/og";
import { loadStory } from "@/lib/server/story";
import { summaryTiles } from "@/lib/stats";

export const alt = "GitHub Unwrapped card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 3600;

/** The preview card shown when someone shares their link. */
export default async function ProfileImage({ params }: { params: Promise<{ login: string }> }) {
  const { login } = await params;
  const r = await loadStory(login);
  const s = r.state === "ok" ? r.stats : null;
  const hue = s?.hue ?? 250;
  const tiles = s ? summaryTiles(s).filter(([, l]) => l !== "Home language").slice(1, 4) : [];
  const title = s?.type.title ?? "GitHub, unwrapped.";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: 64, color: "#f5f2ea", backgroundColor: "#0b0b0f",
          backgroundImage: `radial-gradient(circle at 8% 0%, hsla(${hue},90%,55%,.75) 0%, hsla(${hue},90%,55%,0) 55%), radial-gradient(circle at 100% 100%, hsla(${(hue + 140) % 360},90%,55%,.55) 0%, hsla(${(hue + 140) % 360},90%,55%,0) 50%)`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, letterSpacing: 4, opacity: 0.8 }}>
          <span>GITHUB UNWRAPPED</span>
          <span>{s?.edition.toUpperCase() ?? ""}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          {s && <img src={s.avatar + (s.avatar.includes("?") ? "&" : "?") + "s=400"} width={210} height={210} style={{ borderRadius: 48, border: "5px solid #c6ff3d" }} />}
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: 34, opacity: 0.85 }}>{s ? `@${s.login} is` : "Type a username."}</span>
            <span style={{ fontSize: title.length > 24 ? 78 : 96, fontWeight: 800, letterSpacing: -4, lineHeight: 1, color: "#c6ff3d", marginTop: 8 }}>{title}</span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: 20 }}>
            {tiles.map(([v, l]) => (
              <div key={l} style={{ display: "flex", flexDirection: "column", padding: "18px 26px", borderRadius: 26, border: "2px solid rgba(245,242,234,.3)", backgroundColor: "rgba(245,242,234,.08)" }}>
                <span style={{ fontSize: 44, fontWeight: 800 }}>{v}</span>
                <span style={{ fontSize: 18, letterSpacing: 3, opacity: 0.7 }}>{l.toUpperCase()}</span>
              </div>
            ))}
          </div>
          <span style={{ fontSize: 28, opacity: 0.8 }}>What are you?</span>
        </div>
      </div>
    ),
    size,
  );
}
