"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { animate, motion, useInView } from "motion/react";
import Globe, { type Dot } from "./Globe";
import { CENTROIDS } from "@/lib/centroids";
import { usePulse } from "@/lib/usePulse";
import { CARDS, FAQ, FEATURED } from "@/lib/faq";
import { nf } from "@/lib/format";
import { BACKERS, BackerLogo } from "@/lib/logos";
import { AUTHOR, AUTHOR_URL, REPO_URL } from "@/lib/site";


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

/** A number that counts up to its value the first time it is seen, and on from there when it changes. */
function Count({ to }: { to: number }) {
  const el = useRef<HTMLSpanElement>(null);
  const seen = useInView(el, { once: true });
  useEffect(() => {
    const node = el.current;
    if (!seen || !node) return;
    const run = animate(Number(node.dataset.shown || 0), to, { duration: 1.4, ease: "circOut", onUpdate: (v) => { node.textContent = nf(v); node.dataset.shown = String(Math.round(v)); } });
    return () => run.stop();
  }, [seen, to]);
  return <span ref={el}>0</span>;
}

const LIME: [number, number, number] = [0.78, 1, 0.24];
const VIOLET: [number, number, number] = [0.56, 0.44, 1];
const PINK: [number, number, number] = [1, 0.48, 0.85];

/** The live part: a globe of where stories were opened, running counts, and every country. No names. */
function Pulse() {
  const data = usePulse();
  const [all, setAll] = useState(false);
  const [flat, setFlat] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [focus, setFocus] = useState<[number, number] | null>(null);

  // Violet: a country, sized by its total. Lime: a spot about 100 km across. Pink: the newest few.
  const dots = useMemo<Dot[]>(() => {
    if (!data) return [];
    const out: Dot[] = [];
    for (const c of data.countries) {
      const at = CENTROIDS[c.code];
      if (at) out.push({ location: at, size: 0.035 + Math.min(0.09, 0.0045 * Math.sqrt(c.n)), color: VIOLET });
    }
    for (const [lat, lng, n] of data.cells) out.push({ location: [lat, lng], size: 0.02 + Math.min(0.045, 0.009 * Math.sqrt(n)), color: LIME });
    data.points.slice(0, 5).forEach((location, i) => out.push({ location, size: 0.05 - i * 0.004, color: PINK }));
    return out;
  }, [data]);

  const top = data?.countries[0]?.n || 1;
  const shown = all ? data?.countries : data?.countries.slice(0, 6);
  const peak = Math.max(1, ...(data?.hours || []));
  const charted = (data?.hours || []).filter(Boolean).length >= 3;

  return (
    <section className="band pulse" id="live" aria-labelledby="pulse-h">
      <motion.div className="pulse-text" {...reveal}>
        <p className="kicker"><i className="live" /> Live</p>
        <h2 id="pulse-h">Unwrapped around the world.</h2>
        {data && !data.count && <p className="count">Just launched. Be the first dot on the globe.</p>}

        {!!data?.count && (
          <dl className="tally">
            <div><dt>Stories</dt><dd><Count to={data.count} /></dd></div>
            <div><dt>Countries</dt><dd><Count to={data.countries.length} /></dd></div>
            {data.hour > 0 && <div><dt>Last hour</dt><dd><Count to={data.hour} /></dd></div>}
          </dl>
        )}

        {charted && (
          <div className="hours" role="img" aria-label={`Stories per hour over the last day. ${nf(data!.day)} in total.`}>
            {data!.hours.map((n, i) => <i key={i} style={{ height: `${Math.max(4, (n / peak) * 100)}%` }} data-now={i === 23 || undefined} />)}
            <span>Last 24 hours</span>
          </div>
        )}

        {!!shown?.length && (
          <>
            <h3>Where from</h3>
            <ul className="places" data-all={all || undefined}>
              {shown.map((c) => (
                <li key={c.code}>
                  <button type="button" aria-pressed={picked === c.code} disabled={!CENTROIDS[c.code]} onClick={() => { setPicked(c.code); setFocus([...CENTROIDS[c.code]]); }}>
                    <i style={{ width: `${Math.max(1.5, (c.n / top) * 100)}%` }} />
                    <span>{flag(c.code)} {c.name}</span>
                    <b>{nf(c.n)}</b>
                  </button>
                </li>
              ))}
            </ul>
            {data!.countries.length > 6 && (
              <button type="button" className="more" onClick={() => setAll(!all)}>{all ? "Show top 6" : `Show all ${data!.countries.length} countries`}</button>
            )}
          </>
        )}
      </motion.div>
      <motion.div className="globe-wrap" initial={{ opacity: 0, scale: 0.85 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}>
        <div className="views" role="group" aria-label="View">
          <button type="button" aria-pressed={!flat} onClick={() => setFlat(false)}>Globe</button>
          <button type="button" aria-pressed={flat} onClick={() => setFlat(true)}>Map</button>
        </div>
        <Globe dots={dots} focus={focus} flat={flat} />
        <p className="key"><span><i style={{ background: "#8f70ff" }} /> Country</span><span><i style={{ background: "var(--lime)" }} /> Area</span><span><i style={{ background: "#ff7ad9" }} /> Just now</span></p>
        <p className="quiet">Drag to spin. Tap a country to find it.</p>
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
                      <BackerLogo b={b} />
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
