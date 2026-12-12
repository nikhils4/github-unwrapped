"use client";

import { cloneElement, isValidElement, useEffect, useState, type ReactElement, type ReactNode } from "react";
import { DAY, compact, fit, fmtDate, hourLabel, nf, parseDay, plural, u } from "@/lib/format";
import { makeImage } from "@/lib/shareImage";
import { REPO_URL, SITE_URL } from "@/lib/site";
import { track } from "@/lib/track";
import { RaceLine } from "./Race";
import { summaryTiles, type Stats } from "@/lib/stats";

export interface SlideDef {
  theme: string;
  /** Words. */
  a: ReactNode;
  /** The visual beside the words. */
  b?: ReactNode;
  /** A full-width band under both, on wide screens. */
  c?: ReactNode;
  /** Show the visual before the words on phones. */
  lead?: boolean;
  final?: boolean;
  cls?: string;
}

const LANG_COLORS = ["#c6ff3d", "#ff7ad9", "#7df9ff", "#ffd84d", "#ff8a5c"];

/** A number that counts up when its card appears. */
function Count({ n, pre = "", dec = 0 }: { n: number; pre?: string; dec?: number }) {
  return (
    <span data-count={n} data-pre={pre} data-dec={dec}>
      {pre}{dec ? n.toFixed(dec) : nf(n)}
    </span>
  );
}

/** Wrap every word in a span so headlines can arrive one word at a time. */
function words(node: ReactNode, key = "w"): ReactNode {
  if (typeof node === "string" || typeof node === "number") {
    return String(node).split(/(\s+)/).map((part, i) => (!part ? null : /^\s+$/.test(part) ? " " : <span className="w" key={key + i}>{part}</span>));
  }
  if (Array.isArray(node)) return node.map((n, i) => words(n, `${key}${i}-`));
  if (isValidElement(node)) {
    const el = node as ReactElement<{ children?: ReactNode }>;
    return cloneElement(el, { key }, words(el.props.children, key + "c"));
  }
  return node;
}
function H({ sm, children }: { sm?: boolean; children: ReactNode }) {
  return <h2 className={sm ? "h sm" : "h"} data-a="">{words(children)}</h2>;
}

function weight(mb: number): ReactNode {
  if (mb < 1.44) return "It would fit on one floppy disk.";
  if (mb < 700) return <>That is <b>{nf(mb / 1.44)}</b> floppy disks.</>;
  if (mb < 4700 * 3) return <>That is <b>{nf(mb / 700)}</b> CDs of code.</>;
  return <>That is <b>{nf(mb / 4700)}</b> DVDs of code.</>;
}

/* The card as a picture. Drawn once per person and shared by every button that needs it. */
const pictures = new WeakMap<Stats, Promise<Blob>>();
function pictureOf(s: Stats) {
  let p = pictures.get(s);
  if (!p) {
    p = makeImage(s, weekBars(s));
    pictures.set(s, p);
    p.catch(() => pictures.delete(s));
  }
  return p;
}

function Actions({ stats, onClose }: { stats: Stats; onClose: () => void }) {
  const [save, setSave] = useState("Save image");
  const [link, setLink] = useState("Copy link");
  const [x, setX] = useState("Post on X");
  const [li, setLi] = useState("LinkedIn");
  const [badge, setBadge] = useState("README badge");
  const flash = (set: (s: string) => void, now: string, back: string, ms = 1800) => { set(now); setTimeout(() => set(back), ms); };

  // The card is drawn as soon as this screen shows, so sharing never has to wait for it.
  const picture = () => pictureOf(stats);
  useEffect(() => {
    const t = setTimeout(() => picture().catch(() => {}), 600);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const name = `${stats.login}-github-unwrapped.png`;
  const url = `${SITE_URL}/u/${stats.login}`;
  const text = `GitHub says I am ${stats.type.title}. What are you?`;
  const phone = () => matchMedia("(pointer: coarse)").matches;

  const saveImage = async () => {
    setSave("Making it");
    try {
      const blob = await picture();
      const file = new File([blob], name, { type: "image/png" });
      if (phone() && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "GitHub Unwrapped" }).catch(() => {});
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      }
      flash(setSave, "Saved", "Save image");
      track("card_saved");
    } catch {
      flash(setSave, "Could not save", "Save image");
    }
  };

  /*
   * X and LinkedIn do not let a link attach a picture to a post. So: on a phone,
   * hand the card, the words and the link to the share sheet. On a computer, put
   * the card on the clipboard and open the post box, ready for a paste.
   */
  const post = (e: React.MouseEvent, set: (s: string) => void, back: string) => {
    track("share_clicked", { to: back });
    if (phone() && navigator.share) {
      e.preventDefault();
      picture().then((blob) => {
        const file = new File([blob], name, { type: "image/png" });
        const withCard = navigator.canShare?.({ files: [file] });
        return navigator.share(withCard ? { files: [file], text: `${text} ${url}` } : { text, url });
      }).catch(() => {});
      return;
    }
    // Copy first, while this page still has focus, then open the post box.
    e.preventDefault();
    const href = (e.currentTarget as HTMLAnchorElement).href;
    const open = () => {
      const w = window.open(href, "_blank");
      if (w) w.opener = null; else location.href = href;
    };
    picture()
      .then((blob) => navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]))
      .then(() => flash(set, "Paste the card", back, 8000), () => {})
      .then(open);
  };

  const copy = () => navigator.clipboard.writeText(url).then(() => { track("link_copied"); flash(setLink, "Copied", "Copy link"); }, () => flash(setLink, "Copy failed", "Copy link"));

  /* A line of markdown for a GitHub profile README. It shows their name and links back to their story. */
  const copyBadge = () => {
    const page = `${SITE_URL}/u/${stats.login.toLowerCase()}`;
    navigator.clipboard.writeText(`[![My GitHub Unwrapped](${page}/badge)](${page})`).then(
      () => { track("badge_copied"); flash(setBadge, "Copied", "README badge", 2500); },
      () => flash(setBadge, "Copy failed", "README badge"),
    );
  };

  const xUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  const liUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;

  // Two things matter here: keep the card, and show it off. Everything else is a quiet link.
  return (
    <>
      <div className="actions late" data-a="">
        <button type="button" className="primary" onClick={saveImage}>{save}</button>
        <a href={xUrl} target="_blank" rel="noreferrer" onClick={(e) => post(e, setX, "Post on X")}>{x}</a>
      </div>
      <div className="mini late" data-a="">
        <button type="button" onClick={copy}>{link}</button>
        <a href={liUrl} target="_blank" rel="noreferrer" onClick={(e) => post(e, setLi, "LinkedIn")}>{li}</a>
        <button type="button" onClick={copyBadge}>{badge}</button>
        <a href={`/vs?a=${stats.login.toLowerCase()}`}>Compare</a>
        <button type="button" onClick={onClose}>Try another</button>
      </div>
    </>
  );
}

/** The year as 52 bars, one per week. Falls back to the repo wall when there is no calendar. */
/** "Here before X%": cut, never rounded up, so nobody is told 100%. Very early accounts get a second decimal. */
const before = (pct: number) =>
  pct >= 99.9 ? (Math.min(9999, Math.floor(pct * 100)) / 100).toFixed(2) : pct >= 99 ? (Math.floor(pct * 10) / 10).toFixed(1) : String(Math.floor(pct));

export function weekBars(s: Stats): number[] {
  if (s.year) {
    const weeks: number[] = [];
    s.year.days.forEach(([, n], i) => { weeks[Math.floor(i / 7)] = (weeks[Math.floor(i / 7)] || 0) + n; });
    const top = Math.max(1, ...weeks);
    return weeks.slice(-52).map((n) => Math.sqrt(n / top));
  }
  return s.wall.slice(-52).map((n) => n / 4);
}

/** The card people take away: their name, their number, their colour. */
function TradingCard({ s, avatar }: { s: Stats; avatar: string }) {
  const [note, setNote] = useState("");
  // Tap the card to copy it as a picture, ready to paste into any chat or post.
  const copy = () => {
    const done = (text: string) => { setNote(text); setTimeout(() => setNote(""), 3000); };
    setNote("Copying…");
    try {
      // The picture is handed over as a promise so the copy still counts as part of the tap.
      navigator.clipboard.write([new ClipboardItem({ "image/png": pictureOf(s) })]).then(
        () => { track("card_copied"); done("Copied ✓"); },
        () => done("Use Save image"),
      );
    } catch {
      done("Use Save image");
    }
  };

  return (
    <div className="tc-wrap" data-a="pop">
      <div
        className="tc"
        style={{ "--h": s.hue, "--h2": s.hue2 } as React.CSSProperties}
        role="button"
        tabIndex={0}
        aria-label="Copy your card as an image"
        onClick={copy}
        onKeyDown={(e) => { if (e.key === "Enter") copy(); }}
      >
        <div className="tc-top"><span>GitHub Unwrapped</span><span>{s.edition}</span></div>
        <div className="tc-who">
          <img src={avatar} alt="" />
          <div>
            <p className="tc-k">@{s.login} is</p>
            <p className="tc-name" style={fit(s.type.title, 9.6, 58, 0.36)}>{s.type.title}</p>
          </div>
        </div>
        <p className="tc-line">{s.type.line}</p>
        <div className="tc-year" aria-hidden="true">{weekBars(s).map((v, i) => <i key={i} style={{ height: `${Math.max(8, v * 100)}%` }} />)}</div>
        <div className="tc-grid">
          {summaryTiles(s).map(([v, l]) => <div key={l}><b style={fit(v, 5.4, 18.5, 0.56)}>{v}</b><span>{l}</span></div>)}
        </div>
        <div className="tc-foot"><span>{SITE_URL.replace(/^https?:\/\//, "")}</span><span className="tc-copy">{note || "Tap card to copy"}</span></div>
      </div>
    </div>
  );
}

export function buildSlides(s: Stats, onClose: () => void): SlideDef[] {
  const S: SlideDef[] = [];
  const avatar = s.avatar + (s.avatar.includes("?") ? "&" : "?") + "s=400";
  const years = Math.floor(s.yearsOn);

  // 1. Intro
  S.push({
    theme: "ink",
    lead: true,
    a: <>
      <p className="handle" data-a="">@{s.login}</p>
      <H>{s.name.split(" ")[0]}, this is your GitHub. <b>Unwrapped.</b></H>
      <p className="p" data-a="">{years >= 1 ? `${years} ${plural(years, "year")}` : `${nf(s.daysOn)} days`}. {nf(s.repoCount)} public {plural(s.repoCount, "repo")}. A few things you probably never noticed.</p>
    </>,
    b: <div className="avatar-wrap" data-a="pop"><img src={avatar} alt="" /></div>,
  });

  // 2. Arrival
  const idText = "#" + nf(s.id);
  const you = s.earlierThan == null ? -1 : Math.min(99, Math.floor(100 - s.earlierThan));
  S.push({
    theme: "blue",
    a: <>
      <p className="k" data-a="">The beginning</p>
      <H sm>You were GitHub user</H>
      <div className="big" data-a="wipe" style={fit(idText, 25)}><Count n={s.id} pre="#" /></div>
      <p className="p" data-a="">You signed up on {fmtDate(s.joined)}. That was <b>{nf(s.daysOn)}</b> days ago.</p>
      {s.earlierThan != null && s.latestId != null && (
        <p className="p" data-a="">
          {s.earlierThan >= 50
            ? <>You got here before <b>{before(s.earlierThan)}%</b> of everyone on GitHub today.</>
            : <>{compact(s.latestId - s.id)} more people have joined since you did.</>}
        </p>
      )}
    </>,
    b: you >= 0 ? <>
      <div className="crowd" data-a="" data-you={you}>
        {Array.from({ length: 100 }, (_, i) => <i key={i} className={i < you ? "old" : i === you ? "you" : undefined} />)}
      </div>
      <p className="note" data-a="">Every dot is 1% of GitHub, in order of arrival. The bright one is you.</p>
    </> : <>
      <div className="big" data-a="pop" style={{ fontSize: u(38) }}>{new Date(s.joined).getFullYear()}</div>
      <p className="note" data-a="">The year you arrived.</p>
    </>,
  });

  // 3. Volume
  if (s.ownCount > 0) {
    const tile = s.wall.length <= 60 ? 4.6 : s.wall.length <= 150 ? 3.1 : 2.1;
    S.push({
      theme: "tomato",
      a: <>
        <p className="k" data-a="">The output</p>
        <H sm>You have built</H>
        <div className="big" data-a="pop" style={fit(nf(s.ownCount), 44, 60)}><Count n={s.ownCount} /></div>
        <H sm>public {plural(s.ownCount, "repo")} of your own.</H>
        {s.led && <p className="p" data-a="">That counts <b>{nf(s.led.n)}</b> you lead at {s.led.orgs.slice(0, 2).join(" and ")}{s.led.orgs.length > 2 ? " and more" : ""}.</p>}
        <p className="p" data-a="">Together they weigh {s.sizeMB >= 10 ? nf(s.sizeMB) : s.sizeMB.toFixed(1)} MB. {weight(s.sizeMB)}</p>
      </>,
      b: <>
        <div className="chips">
          <div className="chip" data-a=""><b><Count n={s.stars} /></b><span>Stars earned</span></div>
          <div className="chip" data-a=""><b><Count n={s.forksOfYours} /></b><span>Times forked</span></div>
          {s.forkedCount > 0 && <div className="chip" data-a=""><b><Count n={s.forkedCount} /></b><span>You forked</span></div>}
        </div>
        <div className="wall" data-a="" style={{ "--t": tile } as React.CSSProperties}>
          {s.wall.map((level, i) => <i key={i} data-l={level} />)}
        </div>
        <p className="note" data-a="">One square per repo, oldest first. Solid means touched lately. Faded means left alone.{s.partial ? " Counting your 300 most recent." : ""}</p>
      </>,
    });
  }

  // 4. Languages
  if (s.langs.length) {
    const top = s.langs[0];
    S.push({
      theme: "ink",
      a: <>
        <p className="k" data-a="">The languages</p>
        {s.langCount === 1 ? <H>One language. <b>{top.name}</b>.</H> : <H>You write in <b>{s.langCount}</b> languages.</H>}
        <p className="p" data-a="">{s.langCount === 1 ? "Loyal to the end." : <>But <b>{top.name}</b> is home. It leads {Math.round(top.pct)}% of your repos.</>}</p>
      </>,
      b: <div className="langs">
        {s.langs.map((l, i) => (
          <div className="lang-row" data-a="" key={l.name}>
            <span>{l.name}</span><em>{Math.round(l.pct)}%</em>
            <div className="lang-bar"><i style={{ "--w": `${Math.max(3, (l.pct / top.pct) * 100)}%`, background: LANG_COLORS[i] } as React.CSSProperties} /></div>
          </div>
        ))}
      </div>,
    });
  }

  // 5. Clock
  if (s.clock) {
    const c = s.clock;
    const max = Math.max(...c.hours);
    const at = (h: number, r: number) => {
      const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
      return [Number((100 + Math.cos(a) * r).toFixed(1)), Number((100 + Math.sin(a) * r).toFixed(1))];
    };
    S.push({
      theme: "night",
      a: <>
        <p className="k" data-a="">The clock</p>
        <H>You are {/^[aeiou]/i.test(c.label) ? "an" : "a"} <b>{c.label.toLowerCase()}</b>.</H>
        <p className="p late" data-a="">
          Most of your work lands around <b>{hourLabel(c.peak)}</b>.{" "}
          {c.label === "Night owl" && c.latePct >= 15
            ? <><b>{Math.round(c.latePct)}%</b> of it happens between 10 PM and 5 AM.</>
            : c.weekendPct >= 25 ? <><b>{Math.round(c.weekendPct)}%</b> of it happens on weekends.</> : <>Only {Math.round(c.weekendPct)}% of it happens on weekends.</>}
        </p>
        <p className="note late" data-a="">{c.fromRepos ? `From ${nf(c.n)} repo timestamps` : `From your last ${nf(c.n)} public actions`}, {c.zone === null ? "in this device's time zone" : `in a time zone guessed from your quiet hours (UTC${c.zone < 0 ? "−" : "+"}${Math.abs(c.zone)})`}.</p>
      </>,
      b: <svg className="clock" viewBox="-12 -12 224 224" data-a="">
        <circle cx="100" cy="100" r="42" />
        {c.hours.map((n, h) => {
          const [x1, y1] = at(h, 47), [x2, y2] = at(h, 50 + (n / max) * 40);
          return <line key={h} className={n < max * 0.5 ? "bar dim" : "bar"} pathLength={1} x1={x1} y1={y1} x2={x2} y2={y2} />;
        })}
        <text x="100" y="-3">12 AM</text><text x="203" y="100">6 AM</text><text x="100" y="204">12 PM</text><text x="-3" y="100">6 PM</text>
        <text className="mid" x="100" y="97">{hourLabel(c.peak)}</text>
        <text className="mid2" x="100" y="114">PEAK HOUR</text>
      </svg>,
    });
  }

  // 6. The year
  if (s.year) {
    const y = s.year;
    const pad = parseDay(y.days[0][0]).getDay();
    S.push({
      theme: "forest",
      a: <>
        <p className="k" data-a="">The last 12 months</p>
        <div className="big" data-a="wipe" style={fit(nf(y.total), 30, 84)}><Count n={y.total} /></div>
        <H sm>contributions. About {(y.total / y.days.length).toFixed(1)} every single day.</H>
      </>,
      c: <div className="heat" data-a="">
        {Array.from({ length: pad }, (_, i) => <i key={"p" + i} className="x" />)}
        {y.days.map(([date, , level]) => <i key={date} data-l={level} />)}
      </div>,
      b: <div className="chips">
        <div className="chip" data-a=""><b><Count n={y.longest} /></b><span>Day streak</span></div>
        <div className="chip" data-a=""><b><Count n={y.best.n} /></b><span>On {fmtDate(parseDay(y.best.date), { month: "short", day: "numeric" })}</span></div>
        <div className="chip" data-a=""><b>{y.weekday.slice(0, 3)}</b><span>Best weekday</span></div>
        <div className="chip" data-a=""><b><Count n={y.off} /></b><span>Days off</span></div>
      </div>,
    });
  }

  // 7. Graveyard
  if (s.ownCount >= 3) {
    if (s.dead > 0) {
      S.push({
        theme: "ash",
        a: <>
          <p className="k" data-a="">The graveyard</p>
          <div className="big" data-a="pop" style={fit(nf(s.dead), 44, 60)}><Count n={s.dead} /></div>
          <H sm>{plural(s.dead, "repo has", "repos have")} not been touched in over two years.</H>
          <p className="p" data-a="">That is <b>{Math.round(s.deadPct)}%</b> of everything you made.</p>
        </>,
        b: <>
          <p className="k" data-a="">The longest silences</p>
          <div className="rows">
            {s.silences.map((r) => <div className="row" data-a="" key={r.name}><span>{r.name}</span><em>{nf(r.days)} days</em></div>)}
          </div>
          {s.oneDay >= 2 && (
            <div className="cards"><div className="card" data-a=""><b>{nf(s.oneDay)} one day wonders</b><span>Started, pushed the same day, never opened again.</span></div></div>
          )}
        </>,
      });
    } else {
      S.push({
        theme: "teal",
        a: <>
          <p className="k" data-a="">The graveyard</p>
          <div className="big" data-a="pop" style={{ fontSize: u(44) }}>0</div>
          <H sm>abandoned repos. Everything you own was touched in the last two years.</H>
          <p className="p" data-a="">Almost nobody can say that.</p>
        </>,
      });
    }
  }

  // 8. Crown jewel, or where it all started
  if (s.topRepo) {
    const r = s.topRepo;
    const share = s.stars ? (r.stars / s.stars) * 100 : 0;
    S.push({
      theme: "sun",
      a: <>
        <p className="k" data-a="">The crown jewel</p>
        <H sm>People love this one most.</H>
        <div className="big wrap" data-a="wipe" style={fit(r.name, 17, 84, 0.58)}>{r.name}</div>
        <p className="p" data-a=""><b>{nf(r.stars)}</b> {plural(r.stars, "star")}. {s.ownCount > 1 && share >= 20 ? `That is ${Math.round(share)}% of all the stars you have.` : `Forked ${nf(r.forks)} ${plural(r.forks, "time")}.`}</p>
        <p className="p" data-a="">{r.org ? `It started at ${r.org}` : "You started it"} on {fmtDate(r.created)}{r.lang ? `, in ${r.lang}` : ""}.</p>
      </>,
      b: s.topRepos.length >= 2 ? <>
        <p className="k" data-a="">Your top {s.topRepos.length}</p>
        <div className="langs rank">
          {s.topRepos.map((t) => (
            <div className="lang-row" data-a="" key={(t.org || "") + "/" + t.name}>
              <span>{t.name}</span><em>{compact(t.stars)} ★</em>
              <div className="lang-bar"><i style={{ "--w": `${Math.max(4, Math.sqrt(t.stars / r.stars) * 100)}%` } as React.CSSProperties} /></div>
            </div>
          ))}
        </div>
      </> : <div className="big" data-a="pop" style={fit(compact(r.stars) + " ★", 40, 80)}>{compact(r.stars)} ★</div>,
    });
  } else if (s.oldest) {
    const r = s.oldest;
    const age = (Date.now() - +new Date(r.created)) / DAY;
    S.push({
      theme: "sun",
      a: <>
        <p className="k" data-a="">Where it started</p>
        <H sm>Your oldest public repo is</H>
        <div className="big wrap" data-a="wipe" style={fit(r.name, 17, 84, 0.58)}>{r.name}</div>
        <p className="p" data-a="">Created on {fmtDate(r.created)}. It is <b>{age >= 365 ? (age / 365.25).toFixed(1) + " years" : nf(age) + " days"}</b> old.</p>
      </>,
      b: <div className="big" data-a="pop" style={{ fontSize: u(38) }}>{new Date(r.created).getFullYear()}</div>,
    });
  }

  // 8b. Beyond their own profile: organisations and other people's repos
  if (s.beyond && (s.beyond.org || s.beyond.total >= 2)) {
    const b = s.beyond;
    S.push({
      theme: "teal",
      a: b.org ? <>
        <p className="k" data-a="">Beyond your profile</p>
        <H sm>You also build at</H>
        <div className="big wrap" data-a="wipe" style={fit(b.org.login, 17, 84, 0.58)}>{b.org.login}</div>
        <p className="p" data-a=""><b>{nf(b.org.n)}</b> {plural(b.org.n, "repo")} there in the last year{b.org.stars > 0 ? <>, holding <b>{nf(b.org.stars)}</b> {plural(b.org.stars, "star")}</> : null}.</p>
        {b.others > 0 && <p className="p" data-a="">Plus {nf(b.others)} more {plural(b.others, "repo")} outside your profile.</p>}
      </> : <>
        <p className="k" data-a="">Beyond your profile</p>
        <div className="big" data-a="wipe" style={fit(nf(b.total), 30, 84)}><Count n={b.total} /></div>
        <H sm>repos you do not own got your work in the last year.</H>
      </>,
      b: <>
        <p className="k" data-a="">Where</p>
        <div className="rows">
          {b.top.map((r) => (
            <div className="row" data-a="" key={r.owner + "/" + r.name}>
              <span>{r.owner}/{r.name}</span><em>{compact(r.stars)} ★</em>
            </div>
          ))}
        </div>
      </>,
    });
  }

  // 9. Odd facts
  const odd: [string, string][] = [];
  if (s.favWord) odd.push([`“${s.favWord.word}”`, `Your favourite word. It is in ${s.favWord.n} of your repo names.`]);
  if (s.burst) odd.push([`${s.burst.n} repos in one day`, `All created on ${fmtDate(parseDay(s.burst.day))}. Busy day.`]);
  if (s.longestName && s.longestName.length >= 14) odd.push([`${s.longestName.length} characters`, `Your longest repo name: ${s.longestName}`]);
  if (s.startDay) odd.push([`${s.startDay.day}s`, `When you start new things. ${Math.round(s.startDay.pct)}% of your repos were born on one.`]);
  if (s.bestYear) odd.push([String(s.bestYear.year), `Your most prolific year. ${s.bestYear.n} new repos.`]);
  if (s.noDesc >= 3) odd.push([`${nf(s.noDesc)} mysteries`, "Repos with no description at all."]);
  if (s.hotRepo && s.eventCount >= 20) odd.push([s.hotRepo.name, `Your current obsession. ${nf(s.hotRepo.n)} of your last ${nf(s.eventCount)} actions.`]);
  if (odd.length >= 2) {
    S.push({
      theme: "pink",
      a: <>
        <p className="k" data-a="">The odd bits</p>
        <H>Things nobody told you.</H>
      </>,
      c: <div className="cards two">
        {odd.slice(0, odd.length >= 4 ? 4 : 2).map(([big, text]) => (
          <div className="card tilt" data-a="pop" key={big}><b style={fit(big, 7.4, 72, 0.55)}>{big}</b><span>{text}</span></div>
        ))}
      </div>,
    });
  }

  // 10. Who they are
  S.push({
    theme: "ink",
    final: true,
    lead: true,
    cls: "final",
    a: <>
      <div className="wide-only">
        <p className="k" data-a="">That is a wrap</p>
        <H>{s.name.split(" ")[0]}, this card is <b>yours.</b></H>
        <p className="p" data-a="">The name is built from your own numbers. The number and the two colours are yours alone. Save it. Post it.</p>
      </div>
      <Actions stats={s} onClose={onClose} />
      <RaceLine />
      <a className="star-btn late" data-a="" href={REPO_URL} target="_blank" rel="noreferrer">
        <span aria-hidden="true">★</span> Liked it? Star it on GitHub
      </a>
    </>,
    b: <TradingCard s={s} avatar={avatar} />,
  });

  return S;
}
