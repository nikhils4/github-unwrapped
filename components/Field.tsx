"use client";

import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export interface FieldHandle {
  /** Send a ring of light out from a point (canvas pixels). */
  ripple(x: number, y: number, power?: number): void;
  /** Tell the field where the pointer is. */
  point(x: number, y: number): void;
}

const LEVELS = [0.05, 0.16, 0.34, 0.58, 0.82, 1];

/**
 * A living contribution graph: a full-bleed grid of squares that light up in
 * slow waves, glow under the pointer and ripple when asked.
 * Without `tint` it runs in colour (landing page). With `tint` it is one quiet colour (story).
 */
export default function Field({ ref, tint, strength = 1, speed = 1, calm: quiet = false, half = false, className }: { ref?: Ref<FieldHandle>; tint?: string; strength?: number; speed?: number; /** No squares flaring up on their own. */ calm?: boolean; /** Draw every other frame, to leave a phone room for the cards. */ half?: boolean; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ px: -9999, py: -9999, ripples: [] as { x: number; y: number; t: number; power: number }[], t: 0, clock: 0, tint, strength, speed, quiet });
  live.current.speed = speed;
  live.current.quiet = quiet;
  live.current.tint = tint;
  live.current.strength = strength;

  useImperativeHandle(ref, () => ({
    ripple(x, y, power = 1) {
      const s = live.current;
      s.ripples.push({ x, y, t: s.clock, power });
      if (s.ripples.length > 6) s.ripples.shift();
    },
    point(x, y) {
      live.current.px = x;
      live.current.py = y;
    },
  }));

  useEffect(() => {
    const cv = canvas.current!;
    const ctx = cv.getContext("2d")!;
    const s = live.current;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, step = 24, cols = 0, rows = 0, seeds = new Float32Array(0);
    let raf = 0, last = performance.now(), tick = 0;

    const size = () => {
      const r = cv.getBoundingClientRect();
      if (!r.width) return;
      const dpr = Math.min(1.5, devicePixelRatio || 1);
      w = r.width; h = r.height;
      cv.width = w * dpr; cv.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      step = w < 700 ? 20 : 26;
      cols = Math.ceil(w / step) + 1;
      rows = Math.ceil(h / step) + 1;
      seeds = new Float32Array(cols * rows);
      for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const t = s.t, cell = step * 0.76;
      let rgb = "";
      if (s.tint) {
        const n = parseInt(s.tint.replace("#", ""), 16);
        rgb = `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
      }
      const now = s.clock;
      s.ripples = s.ripples.filter((r) => now - r.t < 2.6);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const cx = x * step + step / 2, cy = y * step + step / 2, seed = seeds[y * cols + x];
          // Three slow waves crossing each other.
          let v = Math.sin(x * 0.21 + t * 0.7) * Math.cos(y * 0.27 - t * 0.5) + Math.sin((x + y) * 0.11 + t * 0.35) + Math.sin(x * 0.05 - y * 0.09 + t * 0.2);
          v = Math.pow((v + 3) / 6, 2.4);
          // A few squares flare up on their own, like a busy day.
          if (!s.quiet) v += Math.max(0, Math.sin(t * (0.5 + seed) + seed * 50) - 0.92) * 6;
          const near = Math.max(0, 1 - Math.hypot(cx - s.px, cy - s.py) / 230);
          v += near * near * 0.9;
          for (const r of s.ripples) {
            const age = now - r.t, band = Math.abs(Math.hypot(cx - r.x, cy - r.y) - age * 560);
            if (band < 90) v += (1 - band / 90) * Math.max(0, 1 - age / 2.6) * r.power;
          }
          const level = Math.min(5, Math.floor(v * 6));
          const a = LEVELS[level] * s.strength;
          const side = cell * (0.84 + level * 0.03 + near * 0.22);
          ctx.fillStyle = s.tint
            ? `rgba(${rgb},${a})`
            : `hsla(${78 + (y / rows) * 170 + Math.sin(x * 0.06 + t * 0.25) * 38},95%,${56 + level * 3}%,${a})`;
          ctx.beginPath();
          ctx.roundRect(cx - side / 2, cy - side / 2, side, side, side * 0.22);
          ctx.fill();
        }
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      s.t += dt * s.speed; // the slow waves
      s.clock += dt;       // ripples always travel at full speed
      last = now;
      if (!half || (tick++ & 1) === 0) draw();
      if (!calm) raf = requestAnimationFrame(frame);
    };

    size();
    const ro = new ResizeObserver(() => { size(); if (calm) draw(); });
    ro.observe(cv);
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);

  return <canvas ref={canvas} className={className} aria-hidden="true" />;
}
