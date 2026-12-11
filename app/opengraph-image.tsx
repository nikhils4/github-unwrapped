import { ImageResponse } from "next/og";

export const alt = "GitHub Unwrapped";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The preview image shown when the link is shared. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center",
          padding: 90, color: "#f5f2ea",
          background: "radial-gradient(circle at 12% 10%, #3b1cff 0%, rgba(59,28,255,0) 55%), radial-gradient(circle at 95% 100%, #ff4f2e 0%, rgba(255,79,46,0) 50%), #0b0b0f",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", fontSize: 150, fontWeight: 800, letterSpacing: -7, lineHeight: 0.92 }}>
          <span>GitHub,</span>
          <span style={{ color: "#c6ff3d" }}>unwrapped.</span>
        </div>
        <div style={{ marginTop: 44, fontSize: 38, opacity: 0.85 }}>Type a username. Get the story of their code.</div>
      </div>
    ),
    size,
  );
}
