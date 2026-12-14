"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useSpring, type Variants } from "motion/react";
import Field, { type FieldHandle } from "./Field";
import Sections from "./Sections";
import { BACKERS, BackerLogo } from "@/lib/logos";
import { REPO_URL } from "@/lib/site";
import { nf } from "@/lib/format";
import { usePulse } from "@/lib/usePulse";
import { RaceTicker } from "./Race";
import { standings } from "@/lib/race";

const EASE = [0.2, 0.8, 0.2, 1] as const;

const page: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.09, delayChildren: 0.15 } } };
const rise: Variants = {
  hidden: { opacity: 0, y: 28, filter: "blur(10px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { type: "spring", bounce: 0.3, duration: 1 } },
};
const title: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.04 } } };
const letter: Variants = {
  hidden: { opacity: 0, y: 90, rotate: 14, filter: "blur(12px)" },
  show: { opacity: 1, y: 0, rotate: 0, filter: "blur(0px)", transition: { type: "spring", bounce: 0.42, duration: 1.1 } },
};

const SAMPLES = ["torvalds", "sindresorhus"];
const LOADING = ["Finding the profile", "Counting stars", "Reading the clock on every push", "Digging through old repos", "Almost there"];
const TICKER = [
  ["User", "#1,024,025"], ["", "271 floppy disks"], ["Peak hour", "1 AM"], ["", "104 day streak"], ["", "49 quiet repos"],
  ["Speaks", "8 languages"], ["", "17 one day wonders"], ["Favourite word", "“backend”"], ["Here before", "99.7% of GitHub"],
];

/** The strip under the hero: countries by stories opened, or sample facts until there are numbers. */
function Ticker() {
  const data = usePulse();
  if (standings(data).length >= 3) return <RaceTicker />;
  return (
    <motion.div className="ticker-track" aria-hidden="true" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 46, ease: "linear", repeat: Infinity }}>
      {[...TICKER, ...TICKER].map(([label, val], i) => (
        <span key={i}>{label} <b>{val}</b> ✦</span>
      ))}
    </motion.div>
  );
}

function Letters({ text }: { text: string }) {
  return (
    <>
      {[...text].map((ch, i) => (
        <motion.span key={i} className="ch" variants={letter} whileHover={{ y: -16, rotate: i % 2 ? 7 : -7, transition: { type: "spring", stiffness: 500, damping: 12 } }}>
          {ch}
        </motion.span>
      ))}
    </>
  );
}

/*
 * Who backs the project, on narrow screens: one light bar with a turning rim of colour, every logo in it at once.
 * Wide screens hide this bar and show every name as a row of small pills above the headline (.backed).
 * One name at a time flips beside the logos, so the bar stays small as the list grows.
 * Pointing at a logo shows its name and holds it there.
 */
function Backers() {
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (BACKERS.length < 2 || held) return;
    const t = setInterval(() => setI((n) => (n + 1) % BACKERS.length), 2800);
    return () => clearInterval(t);
  }, [held]);
  const on = BACKERS[i];
  if (!on) return <span />;
  return (
    <div className="backer" style={{ "--brand": on.color } as React.CSSProperties} aria-label="Who backs this project" onPointerLeave={() => setHeld(false)} onBlur={() => setHeld(false)}>
      <div className="backer-face">
        {BACKERS.map((b, k) => (
          <a key={b.name} className={k === i ? "on" : ""} href={b.href} target="_blank" rel="noreferrer" aria-label={`${b.role} ${b.name}`} style={{ "--brand": b.color } as React.CSSProperties} onPointerEnter={(e) => { if (e.pointerType === "mouse") { setI(k); setHeld(true); } }} onFocus={() => { setI(k); setHeld(true); }}>
            <BackerLogo b={b} />
          </a>
        ))}
        <a className="backer-now" href={on.href} target="_blank" rel="noreferrer" tabIndex={-1} aria-hidden="true">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={on.name}
              initial={{ rotateX: -90, opacity: 0 }}
              animate={{ rotateX: 0, opacity: 1 }}
              exit={{ rotateX: 90, opacity: 0 }}
              transition={{ duration: 0.28, ease: EASE }}
            >
              <em>{on.role}</em><b>{on.name}</b>
            </motion.span>
          </AnimatePresence>
        </a>
      </div>
    </div>
  );
}

/* How many stories have been opened, right at the top. Tapping it goes to the globe. */
function LiveNow() {
  const data = usePulse();
  if (!data || data.count < 10) return <p className="now" aria-hidden="true" />;
  return (
    <motion.a className="now" href="#live" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} onPointerDown={(e) => e.stopPropagation()}>
      <i className="live" />
      <b>{nf(data.count)}</b> stories unwrapped
      <span> in {data.countries.length} countries</span>
    </motion.a>
  );
}

/* A stack of sample story cards that keeps dealing itself. */
const DEPTH = [
  { x: 0, y: 0, rotate: -4, scale: 1, opacity: 1 },
  { x: 36, y: 16, rotate: 6, scale: 0.93, opacity: 1 },
  { x: -32, y: 30, rotate: -10, scale: 0.86, opacity: 1 },
  { x: 14, y: 42, rotate: 3, scale: 0.8, opacity: 0.9 },
  { x: 0, y: 48, rotate: 0, scale: 0.76, opacity: 0 },
];
const CARDS = [
  { theme: "blue", k: "The beginning", big: "#1,024,025", size: 44, p: "Here before 99.7% of GitHub." },
  { theme: "tomato", k: "The output", big: "271", size: 120, p: "floppy disks of code." },
  { theme: "night", k: "The clock", big: "Night owl", size: 60, p: "Peak hour: 1 AM." },
  { theme: "forest", k: "The last 12 months", big: "104", size: 120, p: "days in a row." },
  { theme: "sun", k: "You are", big: "The Marathoner", size: 46, p: "You do not miss." },
];

function Deck() {
  const [order, setOrder] = useState(CARDS.map((_, i) => i));
  const [flying, setFlying] = useState<number | null>(null);

  const top = useRef(order[0]);
  top.current = order[0];

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let land = 0;
    // Throw the top card off to the side, then tuck it in at the back.
    const deal = setInterval(() => {
      setFlying(top.current);
      land = window.setTimeout(() => {
        setOrder((o) => [...o.slice(1), o[0]]);
        setFlying(null);
      }, 420);
    }, 2600);
    return () => { clearInterval(deal); clearTimeout(land); };
  }, []);

  return (
    <motion.div className="deck" aria-hidden="true" variants={rise}>
      {CARDS.map((c, i) => {
        const depth = order.indexOf(i);
        return (
          <motion.div
            key={c.theme}
            className="dcard"
            data-theme={c.theme}
            style={{ zIndex: 10 - depth }}
            initial={{ opacity: 0, y: 120, rotate: 0, scale: 0.7 }}
            animate={flying === i ? { x: 400, y: -30, rotate: 22, opacity: 0, scale: 1 } : DEPTH[depth]}
            transition={flying === i ? { duration: 0.42, ease: "easeIn" } : { type: "spring", bounce: 0.3, duration: 0.95, delay: depth === 4 ? 0 : 0.03 * depth }}
          >
            <p className="dk">{c.k}</p>
            <p className="db" style={{ fontSize: c.size }}>{c.big}</p>
            <p className="dp">{c.p}</p>
          </motion.div>
        );
      })}
    </motion.div>
  );
}

export default function Home({ onSubmit, busy, error, initial }: {
  onSubmit: (login: string, origin: { x: number; y: number }) => void;
  busy: boolean;
  error: string;
  initial: string;
}) {
  const [value, setValue] = useState(initial);
  const [hint, setHint] = useState("username");
  const [step, setStep] = useState(0);
  const root = useRef<HTMLElement>(null);
  const [far, setFar] = useState(false);
  const field = useRef<FieldHandle>(null);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);

  // The button leans toward the pointer.
  const mx = useMotionValue(0), my = useMotionValue(0);
  const bx = useSpring(mx, { stiffness: 260, damping: 16 }), by = useSpring(my, { stiffness: 260, damping: 16 });

  const centre = () => {
    const r = button.current!.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  /** Screen position to a position inside the hero, which scrolls with the page. */
  const local = (x: number, y: number) => {
    const r = root.current!.getBoundingClientRect();
    return [x - r.left, y - r.top] as const;
  };
  const ripple = (at: { x: number; y: number }, power: number) => field.current?.ripple(...local(at.x, at.y), power);
  const send = (login: string) => {
    const at = centre();
    ripple(at, 1.4);
    setFar(false);
    onSubmit(login, at);
  };
  /** Someone picked a profile further down the page. */
  const pick = (login: string, at: { x: number; y: number }) => {
    setValue(login);
    setFar(true);
    onSubmit(login, at);
  };

  // The placeholder types out names to try.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const names = [...SAMPLES, "your-username"];
    let n = 0, c = 0, dir = 1, timer = 0;
    const tick = () => {
      c += dir;
      setHint(names[n].slice(0, c) || "​");
      let wait = dir > 0 ? 95 : 45;
      if (c === names[n].length) { dir = -1; wait = 1500; }
      else if (c === 0) { dir = 1; n = (n + 1) % names.length; wait = 350; }
      timer = window.setTimeout(tick, wait);
    };
    timer = window.setTimeout(tick, 1800);
    return () => clearTimeout(timer);
  }, []);

  // While loading: step through messages and pulse the background from the button.
  useEffect(() => {
    if (!busy) return setStep(0);
    const t = setInterval(() => {
      setStep((s) => Math.min(s + 1, LOADING.length - 1));
      ripple(centre(), 1);
    }, 1100);
    return () => clearInterval(t);
  }, [busy]);

  useEffect(() => { if (scrollY < 10) input.current?.focus({ preventScroll: true }); }, []);

  return (
    <motion.div className="home" initial="hidden" animate="show" exit={{ opacity: 0, transition: { duration: 0.5, ease: EASE } }} variants={page}>
    <main
      ref={root}
      className="hero"
      onPointerMove={(e) => {
        field.current?.point(...local(e.clientX, e.clientY));
        if (e.pointerType !== "mouse") return;
        root.current!.style.setProperty("--mx", ((e.clientX / innerWidth) * 2 - 1).toFixed(3));
        root.current!.style.setProperty("--my", ((e.clientY / innerHeight) * 2 - 1).toFixed(3));
        const c = centre(), dx = e.clientX - c.x, dy = e.clientY - c.y;
        const pull = Math.hypot(dx, dy) < 160;
        mx.set(pull ? dx * 0.28 : 0);
        my.set(pull ? dy * 0.28 : 0);
      }}
      onPointerLeave={() => { field.current?.point(-9999, -9999); mx.set(0); my.set(0); }}
      onPointerDown={(e) => ripple({ x: e.clientX, y: e.clientY }, 0.6)}
    >
      <div className="home-blobs" aria-hidden="true"><i /><i /><i /></div>
      <Field ref={field} className="field" strength={0.42} speed={0.45} calm />

      <motion.header
        className="top"
        initial={{ opacity: 0, y: -24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.8, duration: 0.7, ease: EASE }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <Backers />
        <motion.a className="star" href={REPO_URL} target="_blank" rel="noreferrer" whileHover={{ scale: 1.06, y: -2 }} whileTap={{ scale: 0.95 }}>
          <motion.span aria-hidden="true" animate={{ rotate: [0, 0, 72, 72], scale: [1, 1.35, 1.35, 1] }} transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 2.6, ease: "easeInOut" }}>★</motion.span>
          Star<i>on GitHub</i>
        </motion.a>
      </motion.header>

      <div className="home-grid">
        <div className="home-inner">
          <motion.div className="backed" variants={rise} aria-label="Who backs this project" onPointerDown={(e) => e.stopPropagation()}>
            <em>Backed by</em>
            <div>
              {BACKERS.map((b) => (
                <a key={b.name} href={b.href} target="_blank" rel="noreferrer" aria-label={`${b.role} ${b.name}`} title={`${b.role} ${b.name}`} style={{ "--brand": b.color } as React.CSSProperties}>
                  <BackerLogo b={b} />
                  {b.name}
                </a>
              ))}
            </div>
          </motion.div>
          <LiveNow />
          <motion.h1 variants={title} aria-label="GitHub, unwrapped.">
            <Letters text="GitHub," />
            <br />
            <em><Letters text="unwrapped." /></em>
          </motion.h1>
          <motion.p className="lede" variants={rise}>Your GitHub Wrapped, as a story. Type a username.</motion.p>

          <motion.form
            variants={rise}
            noValidate
            onSubmit={(e) => { e.preventDefault(); if (!busy) send(value); }}
          >
            <label className="field-box">
              <span aria-hidden="true">@</span>
              <input
                ref={input}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                aria-label="GitHub username"
                placeholder={hint}
                maxLength={39}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>
            <motion.span className="nazar" aria-hidden="true" style={{ x: bx, y: by }}>🧿</motion.span>
            <motion.button ref={button} id="goBtn" type="submit" disabled={busy} style={{ x: bx, y: by }} whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }}>
              Unwrap
            </motion.button>
          </motion.form>

          <motion.div className="msg-row" variants={rise}>
            <motion.p
              key={busy ? "b" + step : "e" + error}
              id="msg"
              className={`msg ${busy ? "busy" : error ? "err" : ""}`}
              role="status"
              aria-live="polite"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE }}
            >
              {busy ? LOADING[step] : error}
            </motion.p>
          </motion.div>

          <motion.p className="tries" variants={rise}>
            Or try
            {SAMPLES.map((name) => (
              <motion.button key={name} type="button" disabled={busy} whileHover={{ y: -3, scale: 1.05 }} whileTap={{ scale: 0.94 }} onClick={() => { setValue(name); send(name); }}>
                {name}
              </motion.button>
            ))}
          </motion.p>
        </div>

        <Deck />
      </div>

      <motion.div className="ticker" onPointerDown={(e) => e.stopPropagation()} initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 1, duration: 0.8, ease: EASE }}>
        <Ticker />
      </motion.div>
    </main>

    <Sections onPick={pick} busy={busy} />

    {far && (busy || error) && (
      <motion.p className={`toast ${error ? "err" : ""}`} role="status" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
        {busy ? `Opening @${value}` : error}
      </motion.p>
    )}
    </motion.div>
  );
}
