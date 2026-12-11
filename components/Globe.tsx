"use client";

import { useEffect, useRef } from "react";
import createGlobe from "cobe";

/** A slowly turning globe with a dot wherever someone recently opened a story. Drag to spin it. */
export default function Globe({ points }: { points: [number, number][] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const globe = useRef<ReturnType<typeof createGlobe> | null>(null);

  useEffect(() => {
    const cv = canvas.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let phi = 4.2, theta = 0.25, velocity = 0, raf = 0;
    let drag: { x: number; y: number } | null = null;
    const side = () => cv.offsetWidth;

    const g = (globe.current = createGlobe(cv, {
      devicePixelRatio: Math.min(2, devicePixelRatio || 1),
      width: side(), height: side(),
      phi, theta,
      dark: 1, diffuse: 1.25,
      mapSamples: 18000, mapBrightness: 5.5,
      baseColor: [0.22, 0.22, 0.3],
      markerColor: [0.78, 1, 0.24],
      glowColor: [0.2, 0.14, 0.75],
      markerElevation: 0.02,
      markers: [],
    }));

    const frame = () => {
      if (!drag) {
        phi += (calm ? 0 : 0.0028) + velocity;
        velocity *= 0.94;
      }
      g.update({ phi, theta, width: side(), height: side() });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      velocity = (e.clientX - drag.x) / 260;
      phi += velocity;
      theta = Math.max(-0.7, Math.min(0.7, theta + (e.clientY - drag.y) / 400));
      drag = { x: e.clientX, y: e.clientY };
    };
    const up = () => { drag = null; cv.style.cursor = "grab"; };
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);

    return () => {
      cancelAnimationFrame(raf);
      cv.removeEventListener("pointerdown", down);
      cv.removeEventListener("pointermove", move);
      cv.removeEventListener("pointerup", up);
      cv.removeEventListener("pointercancel", up);
      g.destroy();
      globe.current = null;
    };
  }, []);

  useEffect(() => {
    // Newer dots are bigger.
    globe.current?.update({ markers: points.map((location, i) => ({ location, size: Math.max(0.03, 0.06 - i * 0.001) })) });
  }, [points]);

  return <canvas ref={canvas} className="globe" aria-label="Globe showing where stories were opened recently" />;
}
