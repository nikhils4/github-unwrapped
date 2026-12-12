"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, MotionConfig } from "motion/react";
import Home from "./Home";
import Story from "./Story";
import { WrapError, load, type Raw } from "@/lib/github";
import { compute, type Stats } from "@/lib/stats";
import { track } from "@/lib/track";

type Point = { x: number; y: number };
const TITLE = "GitHub Unwrapped: Your GitHub Wrapped as an Animated Story";

/** Count a story once per visit, for the globe on the home page. */
function note(login: string) {
  try {
    const key = "uw:seen:" + login.toLowerCase();
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {}
  // Draw their link preview now, so it is ready by the time they share.
  fetch(`/u/${login.toLowerCase()}/card`, { priority: "low" } as RequestInit).catch(() => {});
  fetch("/api/pulse", { method: "POST", body: JSON.stringify({ login }), headers: { "Content-Type": "application/json" }, keepalive: true })
    .then((r) => (r.ok && r.status !== 204 ? r.json() : null))
    // Which country this visitor scores for in the race. Kept in their own browser only.
    .then((c) => { if (c?.code) { localStorage.setItem("uw:country", JSON.stringify({ code: c.code, name: c.name || c.code })); dispatchEvent(new Event("uw:country")); } })
    .catch(() => {});
}

/**
 * The whole app. On the home page it starts at the form. On /u/name it opens
 * that person's story: straight away when the server sent their data (`initial`),
 * otherwise by loading it in the browser. `children` is what shows until then.
 */
export default function Unwrapped({ preset = "", initial, missing, children }: { preset?: string; initial?: Raw; missing?: boolean; children?: ReactNode }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(!!preset && !initial && !missing);
  const [error, setError] = useState(missing ? "No one on GitHub has that username." : "");
  const [origin, setOrigin] = useState<Point>({ x: 0, y: 0 });
  const [waiting, setWaiting] = useState(!!initial);
  const working = useRef(false);

  const open = useCallback((result: Stats, from: Point) => {
    history.replaceState(null, "", "/u/" + encodeURIComponent(result.login));
    document.title = `@${result.login} is ${result.type.title} · GitHub Unwrapped`;
    setOrigin(from);
    setStats(result);
    note(result.login);
    track("story_opened");
  }, []);

  const unwrap = useCallback(async (raw: string, from: Point) => {
    if (working.current) return;
    const login = raw.trim().replace(/^@/, "").replace(/^https?:\/\/github\.com\//i, "").split("/")[0];
    if (!/^[a-z\d][a-z\d-]{0,38}$/i.test(login)) {
      setError(login ? "That does not look like a GitHub username." : "Type a GitHub username first.");
      return;
    }
    working.current = true;
    setBusy(true);
    setError("");
    try {
      open(compute(await load(login)), from);
    } catch (e) {
      if (!(e instanceof WrapError)) console.error(e);
      setError(e instanceof WrapError ? e.message : "Something broke while reading that profile. Try again.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, [open]);

  const close = useCallback(() => {
    history.replaceState(null, "", "/");
    document.title = TITLE;
    setStats(null);
  }, []);

  useEffect(() => {
    const centre = { x: innerWidth / 2, y: innerHeight / 2 };
    // Old share links looked like /?u=name.
    const old = new URLSearchParams(location.search).get("u");
    if (initial) {
      // Worked out here, not on the server, so the clock card is in the visitor's own time.
      open(compute(initial), centre);
      setWaiting(false);
    } else if ((preset && !missing) || old) {
      unwrap(preset || old!, centre);
    }
  }, [initial, preset, missing, open, unwrap]);

  useEffect(() => {
    document.documentElement.classList.toggle("in-story", !!stats);
  }, [stats]);

  return (
    <MotionConfig reducedMotion="user">
      {waiting && children}
      <AnimatePresence>
        {!stats && !waiting && <Home key="home" onSubmit={unwrap} busy={busy} error={error} initial={preset} />}
        {stats && <Story key={stats.login} stats={stats} origin={origin} onClose={close} />}
      </AnimatePresence>
    </MotionConfig>
  );
}
