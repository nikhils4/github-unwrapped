"use client";

import { useEffect, useRef } from "react";
import createGlobe from "cobe";

export interface Dot { location: [number, number]; size: number; color?: [number, number, number] }

/**
 * A slowly turning globe with a dot wherever stories were opened. Drag to spin it.
 * `focus` turns it to face a place. `flat` unrolls it into a map.
 */
export default function Globe({ dots, focus, flat }: { dots: Dot[]; focus?: [number, number] | null; flat?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const globe = useRef<ReturnType<typeof createGlobe> | null>(null);
  const aim = useRef<{ phi: number; theta: number; until: number } | null>(null);
  const flatTo = useRef(0);
  const spin = useRef({ phi: 4.2, theta: 0.25 });

  useEffect(() => {
    const cv = canvas.current!;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let velocity = 0, raf = 0, flatten = 0;
    let drag: { x: number; y: number } | null = null;
    const side = () => cv.offsetWidth;
    const s = spin.current;

    const g = (globe.current = createGlobe(cv, {
      devicePixelRatio: Math.min(2, devicePixelRatio || 1),
      width: side(), height: side(),
      phi: s.phi, theta: s.theta,
      dark: 1, diffuse: 1.25,
      mapSamples: 18000, mapBrightness: 5.5,
      baseColor: [0.22, 0.22, 0.3],
      markerColor: [0.78, 1, 0.24],
      glowColor: [0.2, 0.14, 0.75],
      markerElevation: 0.02,
      markers: [],
    }));

    const frame = () => {
      const a = aim.current;
      if (a && !drag && performance.now() < a.until) {
        // Turn the short way round to face the chosen place, then hold there a moment.
        const gap = ((a.phi - s.phi) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
        s.phi += gap * 0.08;
        s.theta += (a.theta - s.theta) * 0.08;
        velocity = 0;
      } else if (!drag) {
        s.phi += (calm ? 0 : 0.0028) + velocity;
        velocity *= 0.94;
      }
      flatten += (flatTo.current - flatten) * 0.07;
      if (Math.abs(flatTo.current - flatten) < 0.001) flatten = flatTo.current;
      g.update({ phi: s.phi, theta: s.theta, width: side(), height: side(), flatten });
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const down = (e: PointerEvent) => { drag = { x: e.clientX, y: e.clientY }; aim.current = null; cv.setPointerCapture(e.pointerId); cv.style.cursor = "grabbing"; };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      velocity = (e.clientX - drag.x) / 260;
      s.phi += velocity;
      s.theta = Math.max(-0.7, Math.min(0.7, s.theta + (e.clientY - drag.y) / 400));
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

  useEffect(() => { globe.current?.update({ markers: dots }); }, [dots]);
  useEffect(() => { flatTo.current = flat ? 1 : 0; }, [flat]);
  useEffect(() => {
    if (!focus) return;
    const [lat, lng] = focus;
    aim.current = {
      phi: Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2),
      theta: Math.max(-0.7, Math.min(0.7, (lat * Math.PI) / 180)),
      until: performance.now() + 8000,
    };
  }, [focus]);

  return <canvas ref={canvas} className="globe" data-flat={flat || undefined} aria-label="Globe showing where stories were opened" />;
}
