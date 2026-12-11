import { SITE_URL } from "./site";
import { summaryTiles, type Stats } from "./stats";

/** Draw the person's card as a 1080 x 1920 PNG, ready for a phone story. */
export async function makeImage(s: Stats, bars: number[] = []): Promise<Blob> {
  const W = 1080, H = 1920, cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  const c = cv.getContext("2d")!;
  await document.fonts.ready;
  const css = getComputedStyle(document.documentElement);
  const display = css.getPropertyValue("--font-display").trim() || "system-ui", mono = css.getPropertyValue("--font-mono").trim() || "monospace";
  const F = (w: number, px: number) => `${w} ${px}px ${display}, system-ui, sans-serif`;
  const M = (px: number) => `600 ${px}px ${mono}, monospace`;
  const h = s.hue, h2 = (h + 140) % 360;
  const mine = `hsl(${h},95%,72%)`, paper = "#f5f2ea", soft = "rgba(245,242,234,.65)";

  // Backdrop: dark, lit by the person's own colour.
  c.fillStyle = "#07070a"; c.fillRect(0, 0, W, H);
  const glow = (x: number, y: number, r: number, col: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, "rgba(7,7,10,0)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  };
  glow(100, 200, 1000, `hsla(${h},90%,50%,.55)`);
  glow(1040, 1800, 900, `hsla(${h2},90%,55%,.4)`);

  // The card.
  const X = 60, Y = 130, CW = W - 120, CH = H - 300, P = 64;
  c.save();
  c.beginPath(); c.roundRect(X, Y, CW, CH, 64); c.clip();
  const bg = c.createLinearGradient(X, Y, X + CW, Y + CH);
  bg.addColorStop(0, `hsl(${h},60%,20%)`); bg.addColorStop(0.55, "#0d0d12"); bg.addColorStop(1, `hsl(${h2},55%,16%)`);
  c.fillStyle = bg; c.fillRect(X, Y, CW, CH);
  glow(X + 80, Y + 60, 700, `hsla(${h},95%,60%,.4)`);
  c.restore();
  c.strokeStyle = `hsla(${h},95%,72%,.7)`; c.lineWidth = 4;
  c.beginPath(); c.roundRect(X, Y, CW, CH, 64); c.stroke();

  const L = X + P, R = X + CW - P, IW = CW - P * 2;
  c.textBaseline = "alphabetic";
  c.fillStyle = soft; c.font = M(26);
  c.fillText("GITHUB UNWRAPPED", L, Y + 96);
  c.textAlign = "right"; c.fillStyle = mine; c.fillText(s.edition.toUpperCase(), R, Y + 96); c.textAlign = "left";

  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = s.avatar + (s.avatar.includes("?") ? "&" : "?") + "s=400";
    await img.decode();
    c.save(); c.beginPath(); c.roundRect(L, Y + 150, 240, 240, 56); c.clip();
    c.drawImage(img, L, Y + 150, 240, 240); c.restore();
    c.strokeStyle = mine; c.lineWidth = 6; c.beginPath(); c.roundRect(L, Y + 150, 240, 240, 56); c.stroke();
  } catch {}

  const lines = (text: string, width = IW) => {
    const out: string[] = [];
    let line = "";
    for (const word of text.split(" ")) {
      const next = line ? line + " " + word : word;
      if (c.measureText(next).width > width && line) { out.push(line); line = word; } else line = next;
    }
    return [...out, line];
  };

  c.fillStyle = soft; c.font = M(34); c.fillText(`@${s.login} is`, L + 284, Y + 284);

  // Tiles sit at the bottom. The name takes the biggest size that still leaves room for the rest.
  const tiles = summaryTiles(s);
  const gap = 22, gw = (IW - gap) / 2, gh = 140, rows = Math.ceil(tiles.length / 2);
  const top = Y + CH - 130 - rows * (gh + gap) + gap;
  const start = Y + 440, room = top - start - 40;
  c.font = F(400, 42);
  const blurb = lines(s.type.line);
  const blurbH = 60 + blurb.length * 56;
  let size = 150, name: string[] = [];
  for (; size >= 70; size -= 6) {
    c.font = F(800, size);
    name = lines(s.type.title);
    if (name.every((l) => c.measureText(l).width <= IW) && name.length * size * 0.94 + blurbH + 130 <= room) break;
  }
  c.fillStyle = mine; c.font = F(800, size);
  let y = start + size * 0.8;
  name.forEach((l, i) => c.fillText(l, L - 4, y + i * size * 0.94));
  y += (name.length - 1) * size * 0.94 + 76;
  c.fillStyle = "rgba(245,242,234,.9)"; c.font = F(400, 42);
  blurb.forEach((l, i) => c.fillText(l, L, y + i * 56));
  y += (blurb.length - 1) * 56;

  if (bars.length) {
    const by = y + 50, bh = Math.min(170, top - by - 46);
    if (bh > 40) {
      const bw = IW / bars.length;
      bars.forEach((v, i) => {
        const hh = Math.max(8, v * bh);
        c.fillStyle = `hsla(${h},95%,72%,${0.3 + v * 0.7})`;
        c.beginPath(); c.roundRect(L + i * bw, by + bh - hh, bw * 0.68, hh, 4); c.fill();
      });
    }
  }
  tiles.forEach(([v, l], i) => {
    const x = L + (i % 2) * (gw + gap), ty = top + Math.floor(i / 2) * (gh + gap);
    c.fillStyle = "rgba(245,242,234,.07)"; c.strokeStyle = "rgba(245,242,234,.22)"; c.lineWidth = 2;
    c.beginPath(); c.roundRect(x, ty, gw, gh, 34); c.fill(); c.stroke();
    c.fillStyle = paper;
    let fs = 62; c.font = F(800, fs);
    while (fs > 34 && c.measureText(v).width > gw - 64) { fs -= 4; c.font = F(800, fs); }
    c.fillText(v, x + 32, ty + 76);
    c.fillStyle = soft; c.font = M(22); c.fillText(l.toUpperCase(), x + 32, ty + 114);
  });

  c.fillStyle = soft; c.font = M(24);
  c.fillText(SITE_URL.replace(/^https?:\/\//, ""), L, Y + CH - 56);
  c.textAlign = "right"; c.fillStyle = mine; c.fillText("WHAT ARE YOU?", R, Y + CH - 56); c.textAlign = "left";

  c.fillStyle = "rgba(245,242,234,.5)"; c.font = M(26); c.textAlign = "center";
  c.fillText("Get yours. Free, no login.", W / 2, H - 76);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error("no image"))), "image/png"));
}
