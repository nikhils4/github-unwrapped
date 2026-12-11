"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig } from "motion/react";
import Home from "./Home";
import Story from "./Story";
import { WrapError, load } from "@/lib/github";
import { compute, type Stats } from "@/lib/stats";

export default function Unwrapped() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [preset, setPreset] = useState<string | null>(null);
  const working = useRef(false);

  const unwrap = useCallback(async (raw: string, from: { x: number; y: number }) => {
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
      const result = compute(await load(login));
      history.replaceState(null, "", "?u=" + encodeURIComponent(result.login));
      document.title = `${result.login} · GitHub Unwrapped`;
      setOrigin(from);
      setStats(result);
    } catch (e) {
      if (!(e instanceof WrapError)) console.error(e);
      setError(e instanceof WrapError ? e.message : "Something broke while reading that profile. Try again.");
    } finally {
      working.current = false;
      setBusy(false);
    }
  }, []);

  const close = useCallback(() => {
    history.replaceState(null, "", location.pathname);
    document.title = "GitHub Unwrapped";
    setStats(null);
  }, []);

  // A shared link opens straight into that person's story.
  useEffect(() => {
    const name = new URLSearchParams(location.search).get("u") || "";
    setPreset(name);
    if (name) unwrap(name, { x: innerWidth / 2, y: innerHeight / 2 });
  }, [unwrap]);

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {!stats && preset !== null && <Home key="home" onSubmit={unwrap} busy={busy} error={error} initial={preset} />}
        {stats && <Story key={stats.login} stats={stats} origin={origin} onClose={close} />}
      </AnimatePresence>
    </MotionConfig>
  );
}
