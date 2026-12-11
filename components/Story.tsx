"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion, stagger, useIsPresent } from "motion/react";
import Field, { type FieldHandle } from "./Field";
import { buildSlides, type SlideDef } from "./slides";
import { nf } from "@/lib/format";
import type { Stats } from "@/lib/stats";

const SLIDE_MS = 9000;
const EASE = [0.2, 0.8, 0.2, 1] as const;
const SPRING = { type: "spring", bounce: 0.3, duration: 0.95 } as const;
type Point = { x: number; y: number };
/** Phones and tablets: skip blur and clipping, which their browsers cannot animate smoothly. */
const touch = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/**
 * Bring one card on stage. Every [data-a] element arrives in order, then the
 * pieces inside it (dots, squares, bars) follow with their own stagger.
 * Returns a function that stops everything still running.
 */
function enter(root: HTMLElement) {
  const all = <T extends Element>(sel: string, el: Element = root) => [...el.querySelectorAll<T>(sel)];
  const setCount = (el: HTMLElement, v: number) => {
    const dec = Number(el.dataset.dec);
    el.textContent = (el.dataset.pre || "") + (dec ? v.toFixed(dec) : nf(v));
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};

  // Blur is the costly part on a phone. Leave it out there.
  const lite = touch();
  const soft = (from: string) => (lite ? {} : { filter: [from, "blur(0px)"] });
  const running: { stop: () => void }[] = [];
  const run = (target: Element | Element[], keyframes: Record<string, unknown>, options: Record<string, unknown>) => {
    if (Array.isArray(target) && !target.length) return;
    running.push(animate(target as Element, keyframes as never, options as never));
  };

  all<HTMLElement>("[data-a]").forEach((el, k) => {
    const d = lite ? 0.08 + k * 0.07 : 0.2 + k * 0.1;
    const kind = el.dataset.a;

    if (el.classList.contains("h")) {
      run(all(".w", el), { opacity: [0, 1], y: [30, 0], rotate: [6, 0], ...soft("blur(10px)") }, { ...SPRING, delay: stagger(0.05, { startDelay: d }) });
    } else if (kind === "pop") {
      run(el, { opacity: [0, 1], scale: [0.4, 1], rotate: [-10, 0] }, { type: "spring", bounce: 0.5, duration: 1, delay: d });
    } else if (kind === "wipe") {
      run(el, { opacity: [0, 1], x: [-28, 0], ...(lite ? {} : { clipPath: ["inset(-20% 100% -20% -5%)", "inset(-20% -5% -20% -5%)"] }) }, { duration: lite ? 0.6 : 0.95, ease: EASE, delay: d });
    } else {
      run(el, { opacity: [0, 1], y: [36, 0], ...soft("blur(10px)") }, { ...SPRING, delay: d });
    }

    for (const c of all<HTMLElement>("[data-count]", el)) {
      const end = Number(c.dataset.count);
      if (!end) continue;
      setCount(c, 0);
      running.push(animate(0, end, { duration: 1.6, ease: "circOut", delay: d + 0.1, onUpdate: (v) => setCount(c, v) }));
    }

    if (el.classList.contains("crowd")) {
      run(all("i", el), { scale: [0, 1] }, { type: "spring", bounce: 0.45, duration: 0.7, delay: stagger(0.014, { startDelay: d + 0.2, from: Number(el.dataset.you) || 0 }) });
    } else if (el.classList.contains("wall")) {
      run(all("i", el), { scale: [0, 1] }, { type: "spring", bounce: 0.4, duration: 0.6, delay: stagger(0.012, { startDelay: d + 0.2 }) });
    } else if (el.classList.contains("heat")) {
      // Sweep left to right, one week at a time.
      run(all("i", el), { scale: [0, 1] }, { duration: 0.45, ease: EASE, delay: (i: number) => d + 0.2 + Math.floor(i / 7) * 0.022 + (i % 7) * 0.012 });
    } else if (el.classList.contains("clock")) {
      run(all("line.bar", el), { strokeDashoffset: [1, 0] }, { duration: 0.9, ease: EASE, delay: stagger(0.04, { startDelay: d + 0.2 }) });
    } else if (el.classList.contains("lang-row")) {
      run(all(".lang-bar i", el), { scaleX: [0, 1] }, { type: "spring", bounce: 0.22, duration: 1.2, delay: d + 0.25 });
    }
  });

  return () => running.forEach((r) => r.stop());
}

function SlideView({ def }: { def: SlideDef }) {
  const ref = useRef<HTMLElement>(null);
  const present = useIsPresent();
  useEffect(() => enter(ref.current!), []);

  return (
    <motion.section
      ref={ref}
      className={["slide", def.cls, def.c ? "wide" : "", def.b ? "" : "solo", present ? "" : "leaving"].filter(Boolean).join(" ")}
      exit={{ opacity: 0, scale: 0.96, ...(touch() ? {} : { filter: "blur(12px)" }), transition: { duration: touch() ? 0.2 : 0.3, ease: "easeOut" } }}
    >
      <div className="col-a">{def.a}</div>
      {def.c && <div className="col-c">{def.c}</div>}
      {def.b && <div className={def.lead ? "col-b lead" : "col-b"}>{def.b}</div>}
    </motion.section>
  );
}

function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = ref.current!, box = cv.getBoundingClientRect();
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = (cv.width = box.width * dpr), H = (cv.height = box.height * dpr);
    const ctx = cv.getContext("2d")!;
    const colors = ["#c6ff3d", "#ff7ad9", "#ffd84d", "#7df9ff", "#ff4f2e", "#ffffff"];
    const parts = Array.from({ length: 160 }, () => ({
      x: W / 2, y: H * 0.35,
      vx: (Math.random() - 0.5) * W * 0.035, vy: -Math.random() * H * 0.024 - H * 0.004,
      s: (4 + Math.random() * 7) * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
      c: colors[(Math.random() * colors.length) | 0],
    }));
    let frame = 0, raf = 0;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      if (frame++ > 220) return;
      for (const p of parts) {
        p.vy += H * 0.00035; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - frame / 220);
        ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="fx" aria-hidden="true" />;
}

export default function Story({ stats, origin, onClose }: { stats: Stats; origin: Point; onClose: () => void }) {
  const slides = useMemo(() => buildSlides(stats, onClose), [stats, onClose]);
  const [i, setI] = useState(0);
  const [wipe, setWipe] = useState<(Point & { r: number }) | null>(null);
  const [tint, setTint] = useState("#c6ff3d");

  const stage = useRef<HTMLDivElement>(null);
  const field = useRef<FieldHandle>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const at = useRef(0);
  const elapsed = useRef(0);
  const paused = useRef(false);
  const down = useRef(0);
  const hold = useRef(0);

  const go = useCallback((next: number, from?: Point) => {
    if (next < 0 || next >= slides.length || next === at.current) return;
    const box = stage.current!.getBoundingClientRect();
    const p = from ?? { x: box.width * (next > at.current ? 0.88 : 0.12), y: box.height * 0.5 };
    setWipe({ ...p, r: Math.hypot(box.width, box.height) });
    field.current?.ripple(p.x, p.y, 0.9);
    at.current = next;
    elapsed.current = 0;
    setI(next);
  }, [slides.length]);

  // The story clock: fills the bar for this card, then moves on.
  useEffect(() => {
    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      const final = slides[at.current].final;
      if (!paused.current && !document.hidden && !final) {
        elapsed.current += dt;
        if (elapsed.current >= SLIDE_MS) go(at.current + 1);
      }
      bars.current.forEach((b, k) => {
        if (b) b.style.width = k < at.current || (k === at.current && final) ? "100%" : k === at.current ? `${Math.min(100, (elapsed.current / SLIDE_MS) * 100)}%` : "0%";
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [slides, go]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " ") { e.preventDefault(); go(at.current + 1); }
      else if (e.key === "ArrowLeft") go(at.current - 1);
      else if (e.key === "Escape") onClose();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [go, onClose]);

  // The background grid takes the accent colour of the current card.
  useEffect(() => {
    setTint(getComputedStyle(stage.current!).getPropertyValue("--ac").trim() || "#c6ff3d");
  }, [i]);

  // Tap right to go on, left to go back, hold to pause.
  const release = (e: React.PointerEvent, tap: boolean) => {
    clearTimeout(hold.current);
    if (!down.current) return;
    const held = performance.now() - down.current;
    down.current = 0;
    const wasPaused = paused.current;
    paused.current = false;
    if (!tap || (wasPaused && held > 220)) return;
    const box = stage.current!.getBoundingClientRect();
    const p = { x: e.clientX - box.left, y: e.clientY - box.top };
    go(at.current + (p.x / box.width < 0.3 ? -1 : 1), p);
  };

  const reveal = (r: number) => `circle(${r}px at ${origin.x}px ${origin.y}px)`;
  const theme = slides[i].theme;
  const lite = touch();

  return (
    <motion.div
      className="story"
      initial={lite ? { opacity: 0, scale: 0.94 } : { clipPath: reveal(0) }}
      animate={lite ? { opacity: 1, scale: 1 } : { clipPath: reveal(Math.hypot(innerWidth, innerHeight)), transitionEnd: { clipPath: "none" } }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.35 } }}
      transition={lite ? { duration: 0.4, ease: EASE } : { duration: 0.9, ease: [0.5, 0, 0.2, 1] }}
    >
      <div
        ref={stage}
        className="stage"
        data-theme={theme}
        data-pos={i === 0 ? "first" : i === slides.length - 1 ? "last" : ""}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button, a, [role=button]")) return;
          down.current = performance.now();
          hold.current = window.setTimeout(() => (paused.current = true), 220);
        }}
        onPointerUp={(e) => release(e, true)}
        onPointerCancel={(e) => release(e, false)}
        onPointerLeave={(e) => release(e, false)}
        onContextMenu={(e) => e.preventDefault()}
        onPointerMove={(e) => {
          const box = stage.current!.getBoundingClientRect();
          field.current?.point(e.clientX - box.left, e.clientY - box.top);
          if (e.pointerType !== "mouse") return;
          stage.current!.style.setProperty("--mx", (((e.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
          stage.current!.style.setProperty("--my", (((e.clientY - box.top) / box.height) * 2 - 1).toFixed(3));
        }}
      >
        {wipe && (
          <motion.div
            key={i}
            className="wipe"
            data-theme={theme}
            // A round sheet that grows from the tap. Only its size changes, which every phone animates smoothly.
            style={{ left: wipe.x - wipe.r, top: wipe.y - wipe.r, width: wipe.r * 2, height: wipe.r * 2 }}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ duration: lite ? 0.55 : 0.8, ease: [0.3, 0.7, 0.2, 1] }}
          />
        )}
        <div className="deco" aria-hidden="true"><i /><i /><i /></div>
        <Field ref={field} className="field2" tint={tint} strength={0.2} half={lite} />

        <div className="bars">
          {slides.map((_, k) => <span key={k}><b ref={(el) => { bars.current[k] = el; }} /></span>)}
        </div>
        <button className="close" type="button" aria-label="Close" onClick={onClose}>×</button>

        <AnimatePresence>
          <SlideView key={i} def={slides[i]} />
        </AnimatePresence>

        <button className="nav prev" type="button" aria-label="Previous" onClick={() => go(at.current - 1)}>←</button>
        <button className="nav next" type="button" aria-label="Next" onClick={() => go(at.current + 1)}>→</button>
        {slides[i].final && <Confetti />}
      </div>
      <p className="hint">Click or use arrow keys · Hold to pause</p>
    </motion.div>
  );
}
