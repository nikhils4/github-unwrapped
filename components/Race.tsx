"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { nf } from "@/lib/format";
import { flag, standings } from "@/lib/race";
import { usePulse } from "@/lib/usePulse";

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

/** The strip along the bottom of the home page: countries by stories opened. Null until there are numbers. */
export function RaceTicker() {
  const top = standings(usePulse()).slice(0, 12);
  if (top.length < 3) return null;
  const items = top.map((c) => <span key={c.code}>{c.rank} {flag(c.code)} {c.name} <b>{nf(c.n)}</b> ✦</span>);
  return (
    <a href="#live" className="ticker-link" aria-label="See every country">
      <motion.div className="ticker-track" aria-hidden="true" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 52, ease: "linear", repeat: Infinity }}>
        <div>{items}</div><div>{items}</div>
      </motion.div>
    </a>
  );
}

/** One line on the last card: where the visitor's country stands and who is next to catch. */
export function RaceLine() {
  const data = usePulse();
  const mine = useMyCountry();
  if (!data || !mine) return null;
  const table = standings(data);
  const at = table.findIndex((c) => c.code === mine.code);
  if (at < 0) return null;
  const me = table[at], ahead = at > 0 ? table[at - 1] : null;
  return (
    <a href="/#live" className="race-line">
      <span>
        {flag(me.code)} <b>{me.name}</b> is #{me.rank}.{" "}
        {!ahead ? "Out in front." : ahead.n === me.n ? `Level with ${ahead.name}.` : `${nf(ahead.n - me.n)} behind ${ahead.name}.`}
      </span>
      <i aria-hidden="true">→</i>
    </a>
  );
}
