"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { nf } from "@/lib/format";
import { flag, raceBoard, standings, timeLeft, type Board } from "@/lib/race";
import { seedPulse, usePulse, type PulseData } from "@/lib/usePulse";

type Mine = { code: string; name: string } | null;

/** The country this visitor's stories score for. Known once they have opened one. */
export function useMyCountry(): Mine {
  const [mine, setMine] = useState<Mine>(null);
  useEffect(() => {
    const read = () => { try { setMine(JSON.parse(localStorage.getItem("uw:country") || "null")); } catch {} };
    read();
    addEventListener("uw:country", read);
    return () => removeEventListener("uw:country", read);
  }, []);
  return mine;
}

/** The strip along the bottom of the home page: the race as it stands. Null until there are numbers. */
export function RaceTicker() {
  const data = usePulse();
  const board = raceBoard(data);
  const top = standings(data, board).slice(0, 12);
  if (top.length < 3) return null;
  const items = (
    <>
      <span><b>{board === "week" ? "This week's country race" : "The country race"}</b> ✦</span>
      {top.map((c) => <span key={c.code}>{c.rank} {flag(c.code)} {c.name} <b>{nf(c.n)}</b> ✦</span>)}
    </>
  );
  return (
    <Link href="/countries" className="ticker-link" aria-label="See the country race">
      <motion.div className="ticker-track" aria-hidden="true" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 52, ease: "linear", repeat: Infinity }}>
        <div>{items}</div><div>{items}</div>
      </motion.div>
    </Link>
  );
}

/** One line on the last card: where the visitor's country stands and who is next to catch. */
export function RaceLine() {
  const data = usePulse();
  const mine = useMyCountry();
  if (!data || !mine) return null;
  const board = raceBoard(data);
  const table = standings(data, board);
  const at = table.findIndex((c) => c.code === mine.code);
  if (at < 0) return null;
  const me = table[at], ahead = at > 0 ? table[at - 1] : null;
  const when = board === "week" ? " this week" : "";
  return (
    <Link href="/countries" className="race-line">
      <span>
        {flag(me.code)} <b>{me.name}</b> is #{me.rank}{when}.{" "}
        {!ahead ? "Leading the race." : ahead.n === me.n ? `Level with ${ahead.name}.` : `${nf(ahead.n - me.n)} behind ${ahead.name}.`}
      </span>
      <i aria-hidden="true">→</i>
    </Link>
  );
}

/** The race page: this week and all time, podium first. */
export default function RaceBoard({ initial }: { initial: Partial<PulseData> & { count: number } | null }) {
  if (initial) seedPulse(initial);
  const data = usePulse() ?? (initial as PulseData | null);
  const mine = useMyCountry();
  const [board, setBoard] = useState<Board | null>(null);
  const [left, setLeft] = useState("");
  const [copied, setCopied] = useState(false);
  const shown: Board = board ?? raceBoard(data);
  const table = standings(data, shown);
  const me = mine ? table.find((c) => c.code === mine.code) : null;

  useEffect(() => {
    if (!data?.weekEnds) return;
    const tick = () => setLeft(timeLeft(data.weekEnds));
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, [data?.weekEnds]);

  const names = new Map((data?.countries || []).map((c) => [c.code, c.name]));
  const share = () => {
    const lead = table[0];
    const text = me
      ? `${flag(me.code)} ${me.name} is #${me.rank} in the GitHub Unwrapped country race${shown === "week" ? " this week" : ""}. Open your story and push it up.`
      : lead ? `${flag(lead.code)} ${lead.name} is leading the GitHub Unwrapped country race. Open your story and score for yours.` : "The GitHub Unwrapped country race.";
    const url = location.origin + "/countries";
    if (navigator.share && matchMedia("(pointer: coarse)").matches) { navigator.share({ text, url }).catch(() => {}); return; }
    navigator.clipboard.writeText(`${text} ${url}`).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); }, () => {});
  };

  return (
    <main className="page race">
      <Link href="/" className="back">← GitHub Unwrapped</Link>
      <p className="kicker"><i className="live" /> Live</p>
      <h1>The country race.</h1>
      <p className="lede">Every story opened scores one for the country it was opened from. A new race starts every Monday.</p>

      <div className="race-bar">
        <div className="views" role="group" aria-label="Which table">
          <button type="button" aria-pressed={shown === "week"} onClick={() => setBoard("week")}>This week</button>
          <button type="button" aria-pressed={shown === "all"} onClick={() => setBoard("all")}>All time</button>
        </div>
        {shown === "week" && left && <p className="quiet">Ends in {left}</p>}
      </div>

      {me && (
        <p className="race-you">{flag(me.code)} <b>{me.name}</b> is #{me.rank} with {nf(me.n)} {me.n === 1 ? "story" : "stories"}.</p>
      )}

      {table.length === 0 ? (
        <p className="race-empty">{shown === "week" ? "Nobody has scored yet this week. Open a story and put your country first." : "No stories yet."}</p>
      ) : (
        <>
          <ol className="podium">
            {table.slice(0, 3).map((c) => (
              <li key={c.code} data-rank={c.rank} data-me={c.code === mine?.code || undefined}>
                <span className="podium-rank">#{c.rank}</span>
                <span className="podium-flag" aria-hidden="true">{flag(c.code)}</span>
                <b>{c.name}</b>
                <em>{nf(c.n)}</em>
              </li>
            ))}
          </ol>
          {table.length > 3 && (
            <ol className="ranks" start={4}>
              {table.slice(3).map((c) => (
                <li key={c.code} data-me={c.code === mine?.code || undefined}>
                  <span className="rank-n">{c.rank}</span>
                  <span className="rank-name">{flag(c.code)} {c.name}</span>
                  <b>{nf(c.n)}</b>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      {shown === "week" && data?.champ && <p className="quiet race-champ">Last week's winner: {flag(data.champ)} {names.get(data.champ) || data.champ}</p>}

      <div className="race-cta">
        <Link href="/" className="again">Score for your country</Link>
        <button type="button" className="more" onClick={share}>{copied ? "Copied" : "Share the race"}</button>
      </div>
      <p className="quiet">Counted by where a story is opened from, not where the developer lives. One story per profile every two minutes.</p>
    </main>
  );
}
