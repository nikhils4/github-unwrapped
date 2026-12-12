"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { track } from "@/lib/track";
import { LOGIN, cleanLogin, type Duel } from "@/lib/versus";

/** Two usernames in, one head to head page out. */
export function VsForm({ a = "", b = "" }: { a?: string; b?: string }) {
  const router = useRouter();
  const [one, setOne] = useState(a);
  const [two, setTwo] = useState(b);
  const [error, setError] = useState("");
  const [going, setGoing] = useState(false);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const x = cleanLogin(one), y = cleanLogin(two);
    if (!x || !y) return setError("Type two GitHub usernames.");
    if (!LOGIN.test(x) || !LOGIN.test(y)) return setError("One of those does not look like a GitHub username.");
    if (x.toLowerCase() === y.toLowerCase()) return setError("Pick two different people.");
    setError("");
    setGoing(true);
    track("versus_started");
    router.push(`/vs/${x.toLowerCase()}/${y.toLowerCase()}`);
  };
  const field = (value: string, set: (v: string) => void, label: string, hint: string) => (
    <label className="field-box">
      <span aria-hidden="true">@</span>
      <input value={value} onChange={(e) => set(e.target.value)} aria-label={label} placeholder={hint} maxLength={39} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
    </label>
  );
  return (
    <form className="vs-form" noValidate onSubmit={go}>
      {field(one, setOne, "First GitHub username", "you")}
      <i aria-hidden="true">vs</i>
      {field(two, setTwo, "Second GitHub username", "a friend")}
      <button type="submit" className="again" disabled={going}>{going ? "Comparing" : "Compare"}</button>
      <p className={`msg ${error ? "err" : ""}`} role="status" aria-live="polite">{error}</p>
    </form>
  );
}

/** The head to head itself. */
export default function Versus({ d }: { d: Duel }) {
  const [copied, setCopied] = useState(false);
  const [sa, sb] = d.score;
  const lead = sa === sb ? null : sa > sb ? d.a : d.b;
  const verdict = lead ? `@${lead.login} takes it, ${Math.max(sa, sb)} to ${Math.min(sa, sb)}.` : `Dead even, ${sa} all.`;
  const path = `/vs/${d.a.login.toLowerCase()}/${d.b.login.toLowerCase()}`;
  const text = `@${d.a.login} vs @${d.b.login} on GitHub: ${sa} to ${sb}. Who would you put up?`;

  const copy = () => navigator.clipboard.writeText(location.origin + path).then(() => { track("versus_copied"); setCopied(true); setTimeout(() => setCopied(false), 2500); }, () => {});
  const post = () => window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(location.origin + path)}`, "_blank", "noopener");

  const who = (s: Duel["a"], won: boolean) => (
    <Link href={`/u/${s.login.toLowerCase()}`} className="vs-who" data-won={won || undefined} prefetch={false}>
      <img src={s.avatar + (s.avatar.includes("?") ? "&" : "?") + "s=240"} alt="" width={96} height={96} />
      <b>@{s.login}</b>
      <em>{s.title}</em>
    </Link>
  );

  return (
    <main className="page vs">
      <Link href="/" className="back">← GitHub Unwrapped</Link>
      <p className="kicker">Head to head</p>
      <div className="vs-top">
        {who(d.a, sa > sb)}
        <div className="vs-score" aria-label={`${sa} to ${sb}`}><b data-won={sa > sb || undefined}>{sa}</b><i>vs</i><b data-won={sb > sa || undefined}>{sb}</b></div>
        {who(d.b, sb > sa)}
      </div>
      <h1>{verdict}</h1>

      <ul className="vs-rows">
        {d.rows.map((r, i) => (
          <motion.li key={r.label} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.07, duration: 0.45 }}>
            <b data-won={r.win === "a" || undefined}>{r.a}</b>
            <span>{r.label}</span>
            <b data-won={r.win === "b" || undefined}>{r.b}</b>
          </motion.li>
        ))}
      </ul>

      <div className="race-cta">
        <button type="button" className="again" onClick={post}>Post on X</button>
        <button type="button" className="more" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
      </div>
      <p className="quiet">Tap a face to open their full story. Public data only.</p>

      <h2>Try another pair.</h2>
      <VsForm />
    </main>
  );
}
