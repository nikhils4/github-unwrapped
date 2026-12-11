"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { animate, motion, useInView } from "motion/react";
import Globe from "./Globe";
import { CARDS, FAQ, FEATURED } from "@/lib/faq";
import { nf } from "@/lib/format";
import { BACKERS } from "@/lib/logos";
import { AUTHOR, AUTHOR_URL, REPO_URL } from "@/lib/site";

interface PulseData { count: number; points: [number, number][]; countries: { code: string; name: string; n: number }[] }

const reveal = {
  initial: { opacity: 0, y: 40 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { type: "spring", bounce: 0.25, duration: 0.9 },
} as const;

const flag = (code: string) => (/^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 127397 + c.charCodeAt(0))) : "🌍");
const face = (login: string, size = 96) => `https://github.com/${login}.png?size=${size}`;

type Pick = (login: string, at: { x: number; y: number }) => void;

/** A real link to the person's page, for search engines and new tabs. A plain click opens the story in place. */
function Person({ login, onPick, children, ...rest }: { login: string; onPick: Pick; children: React.ReactNode; className?: string; title?: string }) {
  return (
    <Link
      href={`/u/${login}`}
      prefetch={false}
      {...rest}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        onPick(login, { x: e.clientX, y: e.clientY });
      }}
    >
      {children}
    </Link>
  );
}

/** The live part: a globe of where stories were opened, a running count, and the top countries. No names. */
function Pulse() {
  const [data, setData] = useState<PulseData | null>(null);
  const number = useRef<HTMLSpanElement>(null);
  const seen = useInView(number, { once: true });

  useEffect(() => {
    let alive = true;
    const pull = () => fetch("/api/pulse").then((r) => (r.ok ? r.json() : null)).then((d) => alive && d && setData(d)).catch(() => {});
    pull();
    const t = setInterval(pull, 30000);
    return () => { alive = false; clearInterval(t); };
  }, []);

  useEffect(() => {
    if (!seen || !data || !number.current) return;
    const el = number.current;
    const run = animate(Number(el.dataset.shown || 0), data.count, { duration: 1.4, ease: "circOut", onUpdate: (v) => { el.textContent = nf(v); el.dataset.shown = String(Math.round(v)); } });
    return () => run.stop();
  }, [seen, data]);

  return (
    <section className="band pulse" aria-labelledby="pulse-h">
      <motion.div className="pulse-text" {...reveal}>
        <p className="kicker"><i className="live" /> Live</p>
        <h2 id="pulse-h">Unwrapped around the world.</h2>
        <p className="count" hidden={!data?.count}><span ref={number}>0</span> {data?.count === 1 ? "story" : "stories"} opened so far</p>
        {data && !data.count && <p className="count">Just launched. Be the first dot on the globe.</p>}

        {!!data?.countries.length && (
          <>
            <h3>Where from</h3>
            <ul className="places">
              {data.countries.map((c) => <li key={c.code}><span>{flag(c.code)} {c.name}</span><b>{nf(c.n)}</b></li>)}
            </ul>
          </>
        )}
      </motion.div>
      <motion.div className="globe-wrap" initial={{ opacity: 0, scale: 0.85 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}>
        <Globe points={data?.points ?? []} />
        <p className="quiet">Each dot is a story opened nearby. Drag to spin.</p>
      </motion.div>
    </section>
  );
}

export default function Sections({ onPick, busy }: { onPick: Pick; busy: boolean }) {
  return (
    <div className="below" data-busy={busy || undefined}>
      <Pulse />

      <section className="band" aria-labelledby="ex-h">
        <motion.div {...reveal}>
          <p className="kicker">Examples</p>
          <h2 id="ex-h">Start with someone famous.</h2>
        </motion.div>
        <div className="people">
          {FEATURED.map(([login, what], i) => (
            <motion.div key={login} {...reveal} transition={{ ...reveal.transition, delay: i * 0.06 }} whileHover={{ y: -6 }}>
              <Person login={login} onPick={onPick} className="person">
                <img src={face(login, 160)} alt="" loading="lazy" />
                <span><b>@{login}</b><em>{what}</em></span>
                <i aria-hidden="true">→</i>
              </Person>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="band" aria-labelledby="cards-h">
        <motion.div {...reveal}>
          <p className="kicker">What is inside</p>
          <h2 id="cards-h">Your GitHub Wrapped, in nine cards.</h2>
        </motion.div>
        <ol className="inside">
          {CARDS.map(([name, text], i) => (
            <motion.li key={name} {...reveal} transition={{ ...reveal.transition, delay: (i % 3) * 0.07 }}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <h3>{name}</h3>
              <p>{text}</p>
            </motion.li>
          ))}
        </ol>
      </section>

      <section className="band" aria-labelledby="faq-h">
        <motion.div {...reveal}>
          <p className="kicker">Questions</p>
          <h2 id="faq-h">Good to know.</h2>
        </motion.div>
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <motion.details key={q} {...reveal}>
              <summary>{q}</summary>
              <p>{a}</p>
            </motion.details>
          ))}
        </div>
      </section>

      <footer className="foot">
        <button type="button" className="again" onClick={() => scrollTo({ top: 0, behavior: "smooth" })}>Unwrap a profile ↑</button>
        <p><a href={REPO_URL} target="_blank" rel="noreferrer">★ Star on GitHub</a></p>
        {BACKERS.length > 0 && (
          <div className="thanks" aria-label="Who backs this project">
            <motion.div className="thanks-track" animate={{ x: ["0%", "-50%"] }} transition={{ duration: 26, ease: "linear", repeat: Infinity }}>
              {[0, 1].map((half) => (
                <div key={half} aria-hidden={half === 1}>
                  {Array.from({ length: 4 }, () => BACKERS).flat().map((b, k) => (
                    <a key={k} href={b.href} target="_blank" rel="noreferrer" tabIndex={half || k >= BACKERS.length ? -1 : 0} style={{ "--brand": b.color } as React.CSSProperties}>
                      <svg viewBox={b.box || "0 0 24 24"} aria-hidden="true"><path d={b.path} /></svg>
                      <span><em>{b.role}</em>{b.name}</span>
                    </a>
                  ))}
                </div>
              ))}
            </motion.div>
          </div>
        )}
        <p className="quiet">Open source. Not affiliated with GitHub. By <a href={AUTHOR_URL} target="_blank" rel="noreferrer">{AUTHOR}</a>.</p>
      </footer>
    </div>
  );
}
