import { summaryTiles, type Stats } from "./stats";

/** Draw the last card as a 1080 x 1920 PNG, ready for a phone story. */
export async function makeImage(s: Stats): Promise<Blob> {
  const W = 1080, H = 1920, cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d")!;
  await document.fonts.ready;
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display").trim() || "system-ui", mono = css.getPropertyValue("--font-mono").trim() || "monospace";
  const F = (w: number, px: number) => `${w} ${px}px ${display}, system-ui, sans-serif`;
  const M = (px: number) => `600 ${px}px ${mono}, monospace`;

  c.fillStyle = "#0b0b0f"; c.fillRect(0, 0, W, H);
  const blob = (x: number, y: number, r: number, col: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, "rgba(11,11,15,0)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  };
  blob(80, 160, 820, "rgba(59,28,255,.75)");
  blob(1040, 1760, 760, "rgba(198,255,61,.28)");
  blob(1000, 520, 520, "rgba(255,79,46,.3)");

  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = s.avatar + (s.avatar.includes("?") ? "&" : "?") + "s=400";
    await img.decode();
    c.save(); c.beginPath(); c.arc(190, 290, 110, 0, Math.PI * 2); c.clip();
    c.drawImage(img, 80, 180, 220, 220); c.restore();
    c.strokeStyle = "#c6ff3d"; c.lineWidth = 6; c.beginPath(); c.arc(190, 290, 128, 0, Math.PI * 2); c.stroke();
  } catch {}

  const wrap = (text: string, x: number, y: number, lineHeight: number) => {
    let line = "";
    for (const word of text.split(" ")) {
      const next = line ? line + " " + word : word;
      if (c.measureText(next).width > W - 160 && line) { c.fillText(line, x, y); y += lineHeight; line = word; } else line = next;
    }
    c.fillText(line, x, y);
    return y;
  };

  c.textBaseline = "alphabetic";
  c.fillStyle = "rgba(245,242,234,.75)"; c.font = M(38); c.fillText("@" + s.login, 80, 520);
  c.fillStyle = "#c6ff3d";
  let size = 170; c.font = F(800, size);
  while (size > 90 && s.type.title.split(" ").some((w) => c.measureText(w).width > W - 160)) { size -= 8; c.font = F(800, size); }
  let y = wrap(s.type.title, 76, 520 + size * 1.05, size * 0.95);
  c.fillStyle = "rgba(245,242,234,.9)"; c.font = F(400, 46);
  y = wrap(s.type.line, 80, y + 90, 60);

  const tiles = summaryTiles(s);
  const gw = (W - 160 - 28) / 2, gh = 190, top = Math.max(y + 90, H - 150 - Math.ceil(tiles.length / 2) * (gh + 28));
  tiles.forEach(([v, l], i) => {
    const x = 80 + (i % 2) * (gw + 28), ty = top + Math.floor(i / 2) * (gh + 28);
    c.fillStyle = "rgba(245,242,234,.08)"; c.strokeStyle = "rgba(245,242,234,.3)"; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(x, ty, gw, gh, 40); c.fill(); c.stroke();
    c.fillStyle = "#f5f2ea";
    let fs = 84; c.font = F(800, fs);
    while (fs > 40 && c.measureText(v).width > gw - 70) { fs -= 4; c.font = F(800, fs); }
    c.fillText(v, x + 36, ty + 104);
    c.fillStyle = "rgba(245,242,234,.65)"; c.font = M(26); c.fillText(l.toUpperCase(), x + 36, ty + 152);
  });

  c.fillStyle = "rgba(245,242,234,.55)"; c.font = M(28);
  c.fillText("GITHUB UNWRAPPED", 80, H - 70);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"));
}
