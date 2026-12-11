/* GitHub Unwrapped. Public data only, no login, no build step. */

const API = 'https://api.github.com';
const CONTRIB = 'https://github-contributions-api.jogruber.de/v4/';
const DAY = 864e5;
const SLIDE_MS = 9000;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const LANG_COLORS = ['#c6ff3d', '#ff7ad9', '#7df9ff', '#ffd84d', '#ff8a5c'];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = n => Math.round(n).toLocaleString('en-US');
const plural = (n, one, many = one + 's') => (n === 1 ? one : many);
const fmtDate = (d, opt = { month: 'short', day: 'numeric', year: 'numeric' }) => new Date(d).toLocaleDateString('en-US', opt);
const hourLabel = h => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
const compact = n => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : nf(n));
// Font size (in card units) that keeps a one-line string inside the card.
const fit = (text, max = 24, avail = 84, ratio = 0.6) => `font-size:calc(${Math.min(max, avail / (String(text).length * ratio)).toFixed(2)} * var(--u))`;

/* ---------- Data ---------- */

class WrapError extends Error {}

async function gh(path) {
  let r;
  try {
    r = await fetch(API + path, { headers: { Accept: 'application/vnd.github+json' } });
  } catch {
    throw new WrapError('Could not reach GitHub. Check your connection.');
  }
  if (r.status === 404) throw new WrapError('No one on GitHub has that username.');
  if (r.status === 403 || r.status === 429) {
    const reset = Number(r.headers.get('x-ratelimit-reset'));
    const at = reset ? new Date(reset * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'in a little while';
    throw new WrapError(`GitHub only allows a few free lookups an hour. Try again at ${at}.`);
  }
  if (!r.ok) throw new WrapError('GitHub had a problem. Try again.');
  return r.json();
}

const soft = (p, ms = 7000) => Promise.race([p.catch(() => null), new Promise(res => setTimeout(() => res(null), ms))]);

async function latestUserId() {
  try {
    const c = JSON.parse(localStorage.getItem('uw:latest') || 'null');
    if (c && Date.now() - c.t < DAY) return c.id;
  } catch {}
  const since = new Date(Date.now() - 2 * DAY).toISOString().slice(0, 10);
  const r = await fetch(`${API}/search/users?q=created:%3E=${since}&sort=joined&order=desc&per_page=1`);
  if (!r.ok) return null;
  const id = (await r.json()).items?.[0]?.id || null;
  if (id) try { localStorage.setItem('uw:latest', JSON.stringify({ id, t: Date.now() })); } catch {}
  return id;
}

async function load(login) {
  const key = 'uw:' + login.toLowerCase();
  try {
    const c = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (c) return c;
  } catch {}

  const u = await gh('/users/' + encodeURIComponent(login));
  const pages = Math.min(3, Math.max(1, Math.ceil(u.public_repos / 100)));

  const reposP = Promise.all(
    Array.from({ length: pages }, (_, i) => gh(`/users/${u.login}/repos?per_page=100&type=owner&sort=pushed&page=${i + 1}`))
  ).then(a => a.flat());

  const eventsP = (async () => {
    let all = [];
    for (let p = 1; p <= 3; p++) {
      const e = await gh(`/users/${u.login}/events/public?per_page=100&page=${p}`).catch(() => []);
      all = all.concat(e);
      if (e.length < 100) break;
    }
    return all;
  })();

  const contribP = soft(fetch(CONTRIB + encodeURIComponent(u.login) + '?y=last').then(r => (r.ok ? r.json() : null)));
  const latestP = soft(latestUserId(), 5000);

  const [repos, events, contrib, latestId] = await Promise.all([reposP, eventsP, contribP, latestP]);

  const data = {
    user: {
      login: u.login, name: u.name, id: u.id, avatar: u.avatar_url, created: u.created_at,
      followers: u.followers, following: u.following, publicRepos: u.public_repos, type: u.type,
    },
    repos: repos.map(r => ({
      name: r.name, fork: r.fork, stars: r.stargazers_count, forks: r.forks_count, lang: r.language,
      size: r.size, created: r.created_at, pushed: r.pushed_at || r.created_at, desc: !!r.description, archived: r.archived,
    })),
    events: events.map(e => ({ type: e.type, at: e.created_at, repo: e.repo?.name })),
    days: contrib?.contributions?.map(d => [d.date, d.count, d.level]) || null,
    latestId,
    partial: u.public_repos > 300,
  };
  try { sessionStorage.setItem(key, JSON.stringify(data)); } catch {}
  return data;
}

/* ---------- Stats ---------- */

function topOf(map) {
  let best = null;
  for (const [k, v] of map) if (!best || v > best[1]) best = [k, v];
  return best;
}
const tally = (list, fn) => {
  const m = new Map();
  for (const x of list) { const k = fn(x); if (k != null) m.set(k, (m.get(k) || 0) + 1); }
  return m;
};
const localDay = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

function compute(d) {
  const now = Date.now();
  const u = d.user;
  const s = { login: u.login, name: u.name || u.login, avatar: u.avatar, id: u.id, followers: u.followers, partial: d.partial };

  // Arrival
  s.joined = u.created;
  s.daysOn = Math.floor((now - new Date(u.created)) / DAY);
  s.yearsOn = s.daysOn / 365.25;
  s.latestId = d.latestId && d.latestId > u.id ? d.latestId : null;
  s.earlierThan = s.latestId ? (1 - u.id / s.latestId) * 100 : null;

  // Repos
  const own = d.repos.filter(r => !r.fork);
  s.repoCount = d.repos.length;
  s.ownCount = own.length;
  s.forkedCount = d.repos.length - own.length;
  s.stars = own.reduce((a, r) => a + r.stars, 0);
  s.forksOfYours = own.reduce((a, r) => a + r.forks, 0);
  s.sizeMB = own.reduce((a, r) => a + r.size, 0) / 1024;

  // Languages
  const langs = [...tally(own, r => r.lang)].sort((a, b) => b[1] - a[1]);
  const langTotal = langs.reduce((a, l) => a + l[1], 0);
  s.langCount = langs.length;
  s.langs = langs.slice(0, 5).map(([name, n]) => ({ name, n, pct: (n / langTotal) * 100 }));

  // Best and oldest
  s.topRepo = own.filter(r => r.stars > 0).sort((a, b) => b.stars - a.stars)[0] || null;
  s.oldest = [...own].sort((a, b) => new Date(a.created) - new Date(b.created))[0] || null;

  // Graveyard
  const dead = own.filter(r => now - new Date(r.pushed) > 2 * 365 * DAY).sort((a, b) => new Date(a.pushed) - new Date(b.pushed));
  s.dead = dead.length;
  s.deadPct = own.length ? (dead.length / own.length) * 100 : 0;
  s.silences = dead.slice(0, 5).map(r => ({ name: r.name, days: Math.floor((now - new Date(r.pushed)) / DAY) }));
  s.topRepos = own.filter(r => r.stars > 0).sort((a, b) => b.stars - a.stars).slice(0, 5);
  s.wall = [...own].sort((a, b) => new Date(a.created) - new Date(b.created)).map(r => {
    const age = (now - new Date(r.pushed)) / DAY;
    return age < 90 ? 4 : age < 365 ? 3 : age < 730 ? 2 : age < 1460 ? 1 : 0;
  });
  s.quietest = dead[0] ? { name: dead[0].name, days: Math.floor((now - new Date(dead[0].pushed)) / DAY) } : null;
  s.oneDay = own.filter(r => new Date(r.pushed) - new Date(r.created) < DAY && now - new Date(r.created) > 60 * DAY).length;

  // Oddities
  s.longestName = own.reduce((a, r) => (r.name.length > (a?.length || 0) ? r.name : a), null);
  const stop = new Set(['the', 'and', 'for', 'com', 'www', 'github', 'git', 'with', u.login.toLowerCase()]);
  const words = new Map();
  for (const r of own) {
    const parts = new Set(r.name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !stop.has(w) && !/^\d+$/.test(w)));
    for (const w of parts) words.set(w, (words.get(w) || 0) + 1);
  }
  const w = topOf(words);
  s.favWord = w && w[1] >= (own.length >= 20 ? 3 : 2) ? { word: w[0], n: w[1] } : null;
  const burst = topOf(tally(own, r => localDay(r.created)));
  s.burst = burst && burst[1] >= 2 ? { day: burst[0], n: burst[1] } : null;
  const yr = topOf(tally(own, r => new Date(r.created).getFullYear()));
  s.bestYear = yr && yr[1] >= 3 ? { year: yr[0], n: yr[1] } : null;
  const wd = topOf(tally(own, r => new Date(r.created).getDay()));
  s.startDay = wd && own.length >= 8 && wd[1] / own.length >= 0.22 ? { day: WEEKDAYS[wd[0]], pct: (wd[1] / own.length) * 100 } : null;
  s.noDesc = own.filter(r => !r.desc).length;

  // Clock
  let stamps = d.events.map(e => e.at);
  s.clockSource = 'events';
  if (stamps.length < 8) {
    stamps = own.flatMap(r => [r.created, r.pushed]);
    s.clockSource = 'repos';
  }
  if (stamps.length >= 6) {
    const hours = Array(24).fill(0);
    let weekend = 0;
    for (const t of stamps) {
      const dt = new Date(t);
      hours[dt.getHours()]++;
      if (dt.getDay() === 0 || dt.getDay() === 6) weekend++;
    }
    const peak = hours.indexOf(Math.max(...hours));
    const late = hours.reduce((a, n, h) => a + (h >= 22 || h < 5 ? n : 0), 0);
    s.clock = {
      hours, peak, n: stamps.length,
      latePct: (late / stamps.length) * 100,
      weekendPct: (weekend / stamps.length) * 100,
      label: peak >= 21 || peak < 5 ? 'Night owl' : peak < 9 ? 'Early bird' : peak < 12 ? 'Morning machine' : peak < 17 ? 'Daylight coder' : 'Evening shipper',
    };
  }
  s.pushes = d.events.filter(e => e.type === 'PushEvent').length;
  s.eventCount = d.events.length;
  const hot = topOf(tally(d.events, e => e.repo));
  s.hotRepo = hot ? { name: hot[0].split('/').pop(), n: hot[1] } : null;

  // Contribution year
  if (d.days?.length) {
    const days = d.days.filter(x => parseDay(x[0]) <= now);
    let total = 0, best = days[0], run = 0, longest = 0, off = 0, weekend = 0;
    const byWd = Array(7).fill(0);
    for (const x of days) {
      const [date, count] = x;
      total += count;
      if (count > best[1]) best = x;
      if (count > 0) { run++; longest = Math.max(longest, run); } else { run = 0; off++; }
      const g = parseDay(date).getDay();
      byWd[g] += count;
      if (g === 0 || g === 6) weekend += count;
    }
    let current = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i][1] > 0) current++;
      else if (i === days.length - 1) continue; // today may still be empty
      else break;
    }
    if (total > 0) {
      s.year = {
        days, total, longest, current, off,
        best: { date: best[0], n: best[1] },
        weekday: WEEKDAYS[byWd.indexOf(Math.max(...byWd))],
        weekendPct: (weekend / total) * 100,
      };
    }
  }

  s.type = archetype(s);
  return s;
}

function archetype(s) {
  const c = [
    ['The Quiet Builder', 'No noise. Just work that keeps showing up.', 0.3],
    ['The Night Owl', 'Your best ideas arrive after everyone logs off.', s.clock?.label === 'Night owl' && s.clockSource === 'events' ? 0.55 + s.clock.latePct / 200 : 0],
    ['The Early Bird', 'Shipping before the world has had coffee.', s.clock?.label === 'Early bird' && s.clockSource === 'events' ? 0.7 : 0],
    ['The Polyglot', `${s.langCount} languages and counting. Syntax is just a detail.`, s.langCount >= 6 ? 0.4 + s.langCount / 20 : 0],
    ['The Specialist', `${s.langs[0]?.name} is home. You know every corner of it.`, s.ownCount >= 6 && s.langs[0]?.pct >= 70 ? 0.45 + s.langs[0].pct / 250 : 0],
    ['The Marathoner', `${s.year?.longest} days in a row. You do not miss.`, s.year?.longest >= 21 ? 0.5 + s.year.longest / 120 : 0],
    ['The Star Maker', `${compact(s.stars)} stars. People keep what you make.`, s.stars >= 300 ? 0.6 + Math.log10(s.stars) / 10 : 0],
    ['The Idea Machine', 'You start more things than most people finish thinking about.', s.ownCount >= 12 && s.oneDay / s.ownCount >= 0.3 ? 0.45 + s.oneDay / s.ownCount / 2 : 0],
    ['The Archaeologist', 'Your profile is a museum of earlier versions of you.', s.ownCount >= 8 && s.deadPct >= 55 ? 0.4 + s.deadPct / 250 : 0],
    ['The Weekend Warrior', 'The real work starts when the work week ends.', s.year?.weekendPct >= 38 ? 0.5 + s.year.weekendPct / 200 : 0],
    ['The Machine', `${nf(s.year?.total || 0)} contributions in a year. That is not a hobby.`, s.year?.total >= 2500 ? 0.75 + s.year.total / 20000 : 0],
    ['The Newcomer', 'Day one energy. The story is just starting.', s.daysOn < 200 ? 0.9 : 0],
  ];
  const [title, line] = c.sort((a, b) => b[2] - a[2])[0];
  return { title, line };
}

/* ---------- Slides ---------- */

const count = (n, { pre = '', suf = '', dec = 0 } = {}) =>
  `<span data-count="${n}" data-pre="${pre}" data-suf="${suf}" data-dec="${dec}">${pre}${dec ? Number(n).toFixed(dec) : nf(n)}${suf}</span>`;

function weight(mb) {
  if (mb < 1.44) return 'It would fit on one floppy disk.';
  if (mb < 700) return `That is <b>${nf(mb / 1.44)}</b> floppy disks.`;
  if (mb < 4700 * 3) return `That is <b>${nf(mb / 700)}</b> CDs of code.`;
  return `That is <b>${nf(mb / 4700)}</b> DVDs of code.`;
}

function buildSlides(s) {
  const S = [];
  // a = words, b = the visual beside them, c = a full-width band under both (wide screens).
  const add = (theme, a, b = '', x = {}) => S.push({
    theme, final: x.final,
    cls: [x.cls, x.c ? 'wide' : '', b ? '' : 'solo'].filter(Boolean).join(' '),
    html: `<div class="col-a">${a}</div>${x.c ? `<div class="col-c">${x.c}</div>` : ''}${b ? `<div class="col-b${x.lead ? ' lead' : ''}">${b}</div>` : ''}`,
  });
  const avatar = esc(s.avatar) + (s.avatar.includes('?') ? '&' : '?') + 's=400';
  const years = Math.floor(s.yearsOn);

  // 1. Intro
  add('ink', `
    <p class="handle" data-a>@${esc(s.login)}</p>
    <h2 class="h" data-a>${esc(s.name.split(' ')[0])}, this is your GitHub. <b>Unwrapped.</b></h2>
    <p class="p" data-a>${years >= 1 ? `${years} ${plural(years, 'year')}` : `${nf(s.daysOn)} days`}. ${nf(s.repoCount)} public ${plural(s.repoCount, 'repo')}. A few things you probably never noticed.</p>`,
    `<div class="avatar-wrap" data-a="pop"><img src="${avatar}" alt=""></div>`, { lead: true });

  // 2. Arrival
  const idText = '#' + nf(s.id);
  let arrival = '', crowd;
  if (s.earlierThan != null) {
    arrival = s.earlierThan >= 50
      ? `You got here before <b>${s.earlierThan >= 99 ? s.earlierThan.toFixed(1) : Math.floor(s.earlierThan)}%</b> of everyone on GitHub today.`
      : `${compact(s.latestId - s.id)} more people have joined since you did.`;
    const you = Math.min(99, Math.floor(100 - s.earlierThan));
    crowd = `<div class="crowd" data-a>${Array.from({ length: 100 }, (_, i) => `<i class="${i < you ? 'old' : i === you ? 'you' : ''}" style="--n:${i}"></i>`).join('')}</div>
      <p class="note" data-a>Every dot is 1% of GitHub, in order of arrival. The bright one is you.</p>`;
  } else {
    crowd = `<div class="big" data-a="pop" style="font-size:calc(38 * var(--u))">${new Date(s.joined).getFullYear()}</div><p class="note" data-a>The year you arrived.</p>`;
  }
  add('blue', `
    <p class="k" data-a>The beginning</p>
    <h2 class="h sm" data-a>You were GitHub user</h2>
    <div class="big" data-a="wipe" style="${fit(idText, 25)}">${count(s.id, { pre: '#' })}</div>
    <p class="p" data-a>You signed up on ${fmtDate(s.joined)}. That was <b>${nf(s.daysOn)}</b> days ago.</p>
    ${arrival ? `<p class="p" data-a>${arrival}</p>` : ''}`, crowd);

  // 3. Volume
  if (s.ownCount > 0) {
    const t = s.wall.length <= 60 ? 4.6 : s.wall.length <= 150 ? 3.1 : 2.1;
    add('tomato', `
      <p class="k" data-a>The output</p>
      <h2 class="h sm" data-a>You have built</h2>
      <div class="big" data-a="pop" style="${fit(nf(s.ownCount), 44, 60)}">${count(s.ownCount)}</div>
      <h2 class="h sm" data-a>public ${plural(s.ownCount, 'repo')} of your own.</h2>
      <p class="p" data-a>Together they weigh ${s.sizeMB >= 10 ? nf(s.sizeMB) : s.sizeMB.toFixed(1)} MB. ${weight(s.sizeMB)}</p>`, `
      <div class="chips">
        <div class="chip" data-a><b>${count(s.stars)}</b><span>Stars earned</span></div>
        <div class="chip" data-a><b>${count(s.forksOfYours)}</b><span>Times forked</span></div>
        ${s.forkedCount ? `<div class="chip" data-a><b>${count(s.forkedCount)}</b><span>You forked</span></div>` : ''}
      </div>
      <div class="wall" data-a style="--t:${t}">${s.wall.map((l, i) => `<i data-l="${l}" style="--n:${i}"></i>`).join('')}</div>
      <p class="note" data-a>One square per repo, oldest first. Solid means touched lately. Faded means left alone.${s.partial ? ' Counting your 300 most recent.' : ''}</p>`);
  }

  // 4. Languages
  if (s.langs.length) {
    const top = s.langs[0];
    add('ink', `
      <p class="k" data-a>The languages</p>
      <h2 class="h" data-a>${s.langCount === 1 ? `One language. <b>${esc(top.name)}</b>.` : `You write in <b>${s.langCount}</b> languages.`}</h2>
      <p class="p" data-a>${s.langCount === 1 ? 'Loyal to the end.' : `But <b>${esc(top.name)}</b> is home. It leads ${Math.round(top.pct)}% of your repos.`}</p>`, `
      <div class="langs">
        ${s.langs.map((l, i) => `
          <div class="lang-row" data-a>
            <span>${esc(l.name)}</span><em>${Math.round(l.pct)}%</em>
            <div class="lang-bar"><i style="--w:${Math.max(3, l.pct / top.pct * 100)}%;background:${LANG_COLORS[i]}"></i></div>
          </div>`).join('')}
      </div>`);
  }

  // 5. Clock
  if (s.clock) {
    const c = s.clock;
    const max = Math.max(...c.hours);
    const bars = c.hours.map((n, h) => {
      const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
      const r1 = 47, r2 = r1 + 3 + (n / max) * 40;
      const p = r => `${(100 + Math.cos(a) * r).toFixed(1)}`, q = r => `${(100 + Math.sin(a) * r).toFixed(1)}`;
      return `<line class="bar${n < max * 0.5 ? ' dim' : ''}" pathLength="1" style="--n:${h}" x1="${p(r1)}" y1="${q(r1)}" x2="${p(r2)}" y2="${q(r2)}"/>`;
    }).join('');
    const extra = c.label === 'Night owl' && c.latePct >= 15
      ? `<b>${Math.round(c.latePct)}%</b> of it happens between 10 PM and 5 AM.`
      : c.weekendPct >= 25 ? `<b>${Math.round(c.weekendPct)}%</b> of it happens on weekends.` : `Only ${Math.round(c.weekendPct)}% of it happens on weekends.`;
    add('night', `
      <p class="k" data-a>The clock</p>
      <h2 class="h" data-a>You are ${/^[aeiou]/i.test(c.label) ? 'an' : 'a'} <b>${c.label.toLowerCase()}</b>.</h2>
      <p class="p late" data-a>Most of your work lands around <b>${hourLabel(c.peak)}</b>. ${extra}</p>
      <p class="note late" data-a>${s.clockSource === 'repos' ? `From ${nf(c.n)} repo timestamps` : `From your last ${nf(c.n)} public actions`}, in this device's time zone.</p>`, `
      <svg class="clock" viewBox="-12 -12 224 224" data-a>
        <circle cx="100" cy="100" r="42"/>
        ${bars}
        <text x="100" y="-3">12 AM</text><text x="203" y="100">6 AM</text><text x="100" y="204">12 PM</text><text x="-3" y="100">6 PM</text>
        <text class="mid" x="100" y="97">${hourLabel(c.peak)}</text>
        <text class="mid2" x="100" y="114">PEAK HOUR</text>
      </svg>`);
  }

  // 6. The year
  if (s.year) {
    const y = s.year;
    const pad = parseDay(y.days[0][0]).getDay();
    const cells = Array.from({ length: pad }, () => '<i class="x"></i>')
      .concat(y.days.map(([, , level], i) => `<i data-l="${level}" style="--w:${Math.floor((i + pad) / 7)}"></i>`)).join('');
    add('forest', `
      <p class="k" data-a>The last 12 months</p>
      <div class="big" data-a="wipe" style="${fit(nf(y.total), 30, 84)}">${count(y.total)}</div>
      <h2 class="h sm" data-a>contributions. About ${(y.total / y.days.length).toFixed(1)} every single day.</h2>`, `
      <div class="chips">
        <div class="chip" data-a><b>${count(y.longest)}</b><span>Day streak</span></div>
        <div class="chip" data-a><b>${count(y.best.n)}</b><span>On ${fmtDate(parseDay(y.best.date), { month: 'short', day: 'numeric' })}</span></div>
        <div class="chip" data-a><b>${y.weekday.slice(0, 3)}</b><span>Best weekday</span></div>
        <div class="chip" data-a><b>${count(y.off)}</b><span>Days off</span></div>
      </div>`, { c: `<div class="heat" data-a>${cells}</div>` });
  }

  // 7. Graveyard
  if (s.ownCount >= 3) {
    if (s.dead > 0) {
      add('ash', `
        <p class="k" data-a>The graveyard</p>
        <div class="big" data-a="pop" style="${fit(nf(s.dead), 44, 60)}">${count(s.dead)}</div>
        <h2 class="h sm" data-a>${plural(s.dead, 'repo has', 'repos have')} not been touched in over two years.</h2>
        <p class="p" data-a>That is <b>${Math.round(s.deadPct)}%</b> of everything you made.</p>`, `
        <p class="k" data-a>The longest silences</p>
        <div class="rows" style="margin-top:0">
          ${s.silences.map(r => `<div class="row" data-a><span>${esc(r.name)}</span><em>${nf(r.days)} days</em></div>`).join('')}
        </div>
        ${s.oneDay >= 2 ? `<div class="cards"><div class="card" data-a><b>${nf(s.oneDay)} one day wonders</b><span>Started, pushed the same day, never opened again.</span></div></div>` : ''}`);
    } else {
      add('teal', `
        <p class="k" data-a>The graveyard</p>
        <div class="big" data-a="pop" style="font-size:calc(44 * var(--u))">0</div>
        <h2 class="h sm" data-a>abandoned repos. Everything you own was touched in the last two years.</h2>
        <p class="p" data-a>Almost nobody can say that.</p>`);
    }
  }

  // 8. Crown jewel
  if (s.topRepo) {
    const r = s.topRepo;
    const share = s.stars ? (r.stars / s.stars) * 100 : 0;
    const side = s.topRepos.length >= 2 ? `
      <p class="k" data-a>Your top ${s.topRepos.length}</p>
      <div class="langs rank" style="margin-top:0">
        ${s.topRepos.map(t => `
          <div class="lang-row" data-a>
            <span>${esc(t.name)}</span><em>${compact(t.stars)} ★</em>
            <div class="lang-bar"><i style="--w:${Math.max(4, Math.sqrt(t.stars / r.stars) * 100)}%"></i></div>
          </div>`).join('')}
      </div>` : `<div class="big" data-a="pop" style="${fit(compact(r.stars) + ' ★', 40, 80)}">${compact(r.stars)} ★</div>`;
    add('sun', `
      <p class="k" data-a>The crown jewel</p>
      <h2 class="h sm" data-a>People love this one most.</h2>
      <div class="big wrap" data-a="wipe" style="${fit(r.name, 17, 84, 0.58)}">${esc(r.name)}</div>
      <p class="p" data-a><b>${nf(r.stars)}</b> ${plural(r.stars, 'star')}. ${s.ownCount > 1 && share >= 20 ? `That is ${Math.round(share)}% of all the stars you have.` : `Forked ${nf(r.forks)} ${plural(r.forks, 'time')}.`}</p>
      <p class="p" data-a>You started it on ${fmtDate(r.created)}${r.lang ? `, in ${esc(r.lang)}` : ''}.</p>`, side);
  } else if (s.oldest) {
    const r = s.oldest;
    const age = (Date.now() - new Date(r.created)) / DAY;
    add('sun', `
      <p class="k" data-a>Where it started</p>
      <h2 class="h sm" data-a>Your oldest public repo is</h2>
      <div class="big wrap" data-a="wipe" style="${fit(r.name, 17, 84, 0.58)}">${esc(r.name)}</div>
      <p class="p" data-a>Created on ${fmtDate(r.created)}. It is <b>${age >= 365 ? (age / 365.25).toFixed(1) + ' years' : nf(age) + ' days'}</b> old.</p>`,
      `<div class="big" data-a="pop" style="font-size:calc(38 * var(--u))">${new Date(r.created).getFullYear()}</div>`);
  }

  // 9. Oddities
  const odd = [];
  if (s.favWord) odd.push([`“${esc(s.favWord.word)}”`, `Your favourite word. It is in ${s.favWord.n} of your repo names.`]);
  if (s.burst) odd.push([`${s.burst.n} repos in one day`, `All created on ${fmtDate(parseDay(s.burst.day))}. Busy day.`]);
  if (s.longestName && s.longestName.length >= 14) odd.push([`${s.longestName.length} characters`, `Your longest repo name: ${esc(s.longestName)}`]);
  if (s.startDay) odd.push([`${s.startDay.day}s`, `When you start new things. ${Math.round(s.startDay.pct)}% of your repos were born on one.`]);
  if (s.bestYear) odd.push([String(s.bestYear.year), `Your most prolific year. ${s.bestYear.n} new repos.`]);
  if (s.noDesc >= 3) odd.push([`${nf(s.noDesc)} mysteries`, 'Repos with no description at all.']);
  if (s.hotRepo && s.eventCount >= 20) odd.push([esc(s.hotRepo.name), `Your current obsession. ${nf(s.hotRepo.n)} of your last ${nf(s.eventCount)} actions.`]);
  if (odd.length >= 2) {
    const n = odd.length >= 4 ? 4 : 2;
    add('pink', `
      <p class="k" data-a>The odd bits</p>
      <h2 class="h" data-a>Things nobody told you.</h2>`, '', {
      c: `<div class="cards two">
        ${odd.slice(0, n).map(([b, t]) => `<div class="card tilt" data-a="pop"><b style="${fit(b.replace(/&[^;]+;/g, 'x'), 7.4, 72, 0.55)}">${b}</b><span>${t}</span></div>`).join('')}
      </div>` });
  }

  // 10. Final
  const tiles = summaryTiles(s);
  add('ink', `
    <img class="avatar-sm" data-a="pop" src="${avatar}" alt="">
    <p class="k" data-a>@${esc(s.login)} is</p>
    <div class="big wrap" data-a="wipe" style="font-size:calc(${s.type.title.length > 16 ? 13 : 15.5} * var(--u));margin-top:0">${esc(s.type.title)}</div>
    <p class="p" data-a style="margin-top:0">${esc(s.type.line)}</p>
    <div class="actions late" data-a>
      <button type="button" class="primary" data-act="save">Save image</button>
      <button type="button" data-act="link">Copy link</button>
      <button type="button" data-act="again">Try another</button>
    </div>`, `
    <div class="grid">
      ${tiles.map(([v, l]) => `<div class="chip" data-a><b style="${fit(v, 5.6, 30, 0.58)}">${esc(v)}</b><span>${esc(l)}</span></div>`).join('')}
    </div>`, { final: true, cls: 'final' });

  return S;
}

function summaryTiles(s) {
  const t = [
    [s.yearsOn >= 1 ? s.yearsOn.toFixed(1) + ' yrs' : nf(s.daysOn) + ' days', 'On GitHub'],
    [nf(s.ownCount), plural(s.ownCount, 'Repo') + ' built'],
    [compact(s.stars), 'Stars'],
  ];
  if (s.langs[0]) t.push([s.langs[0].name, 'Home language']);
  if (s.year) t.push([compact(s.year.total), 'Contributions'], [s.year.longest + ' days', 'Best streak']);
  else if (s.clock) t.push([hourLabel(s.clock.peak), 'Peak hour']);
  return t.slice(0, 6);
}

/* ---------- Story player ---------- */

const story = { slides: [], i: 0, elapsed: 0, paused: false, raf: 0, last: 0, stats: null };

function openStory(stats) {
  story.stats = stats;
  story.slides = buildSlides(stats);
  $('#slides').innerHTML = story.slides.map((sl, i) => `<section class="slide ${sl.cls || ''}" data-i="${i}">${sl.html}</section>`).join('');
  $$('#slides .slide').forEach(el => $$('[data-a]', el).forEach((n, k) => n.style.setProperty('--i', k)));
  $('#bars').innerHTML = story.slides.map(() => '<span><b></b></span>').join('');
  $('#home').hidden = true;
  $('#story').hidden = false;
  document.title = `${stats.login} · GitHub Unwrapped`;
  go(0);
  cancelAnimationFrame(story.raf);
  story.last = performance.now();
  story.raf = requestAnimationFrame(tick);
}

function closeStory() {
  cancelAnimationFrame(story.raf);
  $('#story').hidden = true;
  $('#home').hidden = false;
  $('#slides').innerHTML = '';
  document.title = 'GitHub Unwrapped';
  history.replaceState(null, '', location.pathname);
  $('#u').focus();
}

function go(i) {
  if (i < 0 || i >= story.slides.length) return;
  story.i = i;
  story.elapsed = 0;
  $('#stage').dataset.theme = story.slides[i].theme;
  $('#stage').dataset.pos = i === 0 ? 'first' : i === story.slides.length - 1 ? 'last' : '';
  $$('#slides .slide').forEach((el, k) => el.classList.toggle('active', k === i));
  $$('#bars b').forEach((b, k) => (b.style.width = k < i ? '100%' : '0%'));
  runCounters($(`#slides .slide[data-i="${i}"]`));
  if (story.slides[i].final) confetti();
}

function tick(now) {
  const dt = Math.min(100, now - story.last);
  story.last = now;
  const sl = story.slides[story.i];
  if (!story.paused && !document.hidden && !sl.final) {
    story.elapsed += dt;
    if (story.elapsed >= SLIDE_MS) go(story.i + 1);
  }
  const bar = $$('#bars b')[story.i];
  if (bar) bar.style.width = (sl.final ? 100 : Math.min(100, (story.elapsed / SLIDE_MS) * 100)) + '%';
  story.raf = requestAnimationFrame(tick);
}

function runCounters(slide) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('[data-count]', slide).forEach(el => {
    const end = Number(el.dataset.count), dec = Number(el.dataset.dec), pre = el.dataset.pre, suf = el.dataset.suf;
    const show = v => (el.textContent = pre + (dec ? v.toFixed(dec) : nf(v)) + suf);
    const host = el.closest('[data-a]');
    const delay = (Number(host?.style.getPropertyValue('--i')) || 0) * 150 + 250;
    if (still || end === 0) return show(end);
    show(0);
    const t0 = performance.now() + delay, dur = 1500;
    const step = now => {
      if (!el.isConnected || !slide.classList.contains('active')) return show(end);
      const p = Math.max(0, Math.min(1, (now - t0) / dur));
      show(end * (1 - Math.pow(2, -10 * p)) / (1 - Math.pow(2, -10)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = $('#fx'), stage = $('#stage');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = (cv.width = stage.clientWidth * dpr), H = (cv.height = stage.clientHeight * dpr);
  const ctx = cv.getContext('2d');
  const colors = ['#c6ff3d', '#ff7ad9', '#ffd84d', '#7df9ff', '#ff4f2e', '#ffffff'];
  const parts = Array.from({ length: 140 }, () => ({
    x: W / 2, y: H * 0.3,
    vx: (Math.random() - 0.5) * W * 0.035, vy: -Math.random() * H * 0.022 - H * 0.004,
    s: (4 + Math.random() * 7) * dpr, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
    c: colors[(Math.random() * colors.length) | 0],
  }));
  const mine = story.i;
  let frame = 0;
  const draw = () => {
    ctx.clearRect(0, 0, W, H);
    if (frame++ > 200 || story.i !== mine || $('#story').hidden) return;
    for (const p of parts) {
      p.vy += H * 0.00035; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - frame / 200);
      ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    }
    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

/* ---------- Share image ---------- */

async function makeImage(s) {
  const W = 1080, H = 1920, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  await document.fonts.ready;
  const F = (w, px) => `${w} ${px}px "Bricolage Grotesque", system-ui, sans-serif`;
  const M = px => `600 ${px}px "JetBrains Mono", ui-monospace, monospace`;

  c.fillStyle = '#0b0b0f'; c.fillRect(0, 0, W, H);
  const blob = (x, y, r, col) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(11,11,15,0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  };
  blob(80, 160, 820, 'rgba(59,28,255,.75)');
  blob(1040, 1760, 760, 'rgba(198,255,61,.28)');
  blob(1000, 520, 520, 'rgba(255,79,46,.3)');

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = s.avatar + (s.avatar.includes('?') ? '&' : '?') + 's=400';
    await img.decode();
    c.save(); c.beginPath(); c.arc(190, 290, 110, 0, Math.PI * 2); c.clip();
    c.drawImage(img, 80, 180, 220, 220); c.restore();
    c.strokeStyle = '#c6ff3d'; c.lineWidth = 6; c.beginPath(); c.arc(190, 290, 128, 0, Math.PI * 2); c.stroke();
  } catch {}

  c.textBaseline = 'alphabetic';
  c.fillStyle = 'rgba(245,242,234,.75)'; c.font = M(38); c.fillText('@' + s.login, 80, 520);
  c.fillStyle = '#c6ff3d';
  let size = 170; c.font = F(800, size);
  const words = s.type.title.split(' ');
  while (size > 90 && words.some(w => c.measureText(w).width > W - 160)) { size -= 8; c.font = F(800, size); }
  let y = 520 + size * 1.05;
  let line = '';
  for (const w of words) {
    const tryLine = line ? line + ' ' + w : w;
    if (c.measureText(tryLine).width > W - 160 && line) { c.fillText(line, 76, y); y += size * 0.95; line = w; } else line = tryLine;
  }
  c.fillText(line, 76, y);

  c.fillStyle = 'rgba(245,242,234,.9)'; c.font = F(400, 46);
  y += 90; line = '';
  for (const w of s.type.line.split(' ')) {
    const tryLine = line ? line + ' ' + w : w;
    if (c.measureText(tryLine).width > W - 160 && line) { c.fillText(line, 80, y); y += 60; line = w; } else line = tryLine;
  }
  c.fillText(line, 80, y);

  const tiles = summaryTiles(s);
  const gw = (W - 160 - 28) / 2, gh2 = 190, top = Math.max(y + 90, H - 150 - Math.ceil(tiles.length / 2) * (gh2 + 28));
  tiles.forEach(([v, l], i) => {
    const x = 80 + (i % 2) * (gw + 28), ty = top + Math.floor(i / 2) * (gh2 + 28);
    c.fillStyle = 'rgba(245,242,234,.08)'; c.strokeStyle = 'rgba(245,242,234,.3)'; c.lineWidth = 2.5;
    c.beginPath(); c.roundRect(x, ty, gw, gh2, 40); c.fill(); c.stroke();
    c.fillStyle = '#f5f2ea';
    let fs = 84; c.font = F(800, fs);
    while (fs > 40 && c.measureText(v).width > gw - 70) { fs -= 4; c.font = F(800, fs); }
    c.fillText(v, x + 36, ty + 104);
    c.fillStyle = 'rgba(245,242,234,.65)'; c.font = M(26); c.fillText(l.toUpperCase(), x + 36, ty + 152);
  });

  c.fillStyle = 'rgba(245,242,234,.55)'; c.font = M(28);
  c.fillText('GITHUB UNWRAPPED', 80, H - 70);
  return new Promise(res => cv.toBlob(res, 'image/png'));
}

async function saveImage(btn) {
  const s = story.stats, label = btn.textContent;
  btn.textContent = 'Making it';
  try {
    const blob = await makeImage(s);
    const file = new File([blob], `${s.login}-github-unwrapped.png`, { type: 'image/png' });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'GitHub Unwrapped' }).catch(() => {});
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    btn.textContent = 'Saved';
  } catch {
    btn.textContent = 'Could not save';
  }
  setTimeout(() => (btn.textContent = label), 1800);
}

/* ---------- Wiring ---------- */

const LOADING = ['Finding the profile', 'Counting stars', 'Reading the clock on every push', 'Digging through old repos', 'Almost there'];
let busy = false;

async function unwrap(raw) {
  const login = raw.trim().replace(/^@/, '').replace(/^https?:\/\/github\.com\//i, '').split('/')[0];
  const msg = $('#msg');
  if (busy) return;
  if (!/^[a-z\d](?:[a-z\d-]{0,38})$/i.test(login)) {
    msg.className = 'msg err';
    msg.textContent = login ? 'That does not look like a GitHub username.' : 'Type a GitHub username first.';
    return;
  }
  busy = true;
  $('#goBtn').disabled = true;
  let n = 0;
  msg.className = 'msg busy';
  msg.textContent = LOADING[0];
  const spin = setInterval(() => (msg.textContent = LOADING[Math.min(++n, LOADING.length - 1)]), 1100);
  try {
    const stats = compute(await load(login));
    msg.textContent = ''; msg.className = 'msg';
    history.replaceState(null, '', '?u=' + encodeURIComponent(stats.login));
    openStory(stats);
  } catch (e) {
    msg.className = 'msg err';
    msg.textContent = e instanceof WrapError ? e.message : 'Something broke while reading that profile. Try again.';
    if (!(e instanceof WrapError)) console.error(e);
  } finally {
    clearInterval(spin);
    busy = false;
    $('#goBtn').disabled = false;
  }
}

$('#form').addEventListener('submit', e => { e.preventDefault(); unwrap($('#u').value); });
$$('.tries button').forEach(b => b.addEventListener('click', () => { $('#u').value = b.dataset.u; unwrap(b.dataset.u); }));
$('#close').addEventListener('click', e => { e.stopPropagation(); closeStory(); });

// Tap right to go on, left to go back, hold to pause.
const stage = $('#stage');
let downAt = 0, holdTimer = 0;
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('button, a')) return;
  downAt = performance.now();
  holdTimer = setTimeout(() => (story.paused = true), 220);
});
const release = e => {
  clearTimeout(holdTimer);
  if (!downAt) return;
  const held = performance.now() - downAt;
  downAt = 0;
  const wasPaused = story.paused;
  story.paused = false;
  if (e.type !== 'pointerup' || (wasPaused && held > 220)) return;
  const box = stage.getBoundingClientRect();
  go(story.i + ((e.clientX - box.left) / box.width < 0.3 ? -1 : 1));
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
stage.addEventListener('pointerleave', release);
stage.addEventListener('contextmenu', e => e.preventDefault());

stage.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const box = stage.getBoundingClientRect();
  stage.style.setProperty('--mx', (((e.clientX - box.left) / box.width) * 2 - 1).toFixed(3));
  stage.style.setProperty('--my', (((e.clientY - box.top) / box.height) * 2 - 1).toFixed(3));
});

stage.addEventListener('click', e => {
  const nav = e.target.closest('[data-nav]');
  if (nav) return go(story.i + Number(nav.dataset.nav));
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act) return;
  const btn = e.target.closest('[data-act]');
  if (act === 'save') saveImage(btn);
  if (act === 'again') closeStory();
  if (act === 'link') {
    const label = btn.textContent;
    navigator.clipboard.writeText(location.href).then(() => (btn.textContent = 'Copied'), () => (btn.textContent = 'Copy failed'));
    setTimeout(() => (btn.textContent = label), 1600);
  }
});

addEventListener('keydown', e => {
  if ($('#story').hidden) return;
  if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(story.i + 1); }
  else if (e.key === 'ArrowLeft') go(story.i - 1);
  else if (e.key === 'Escape') closeStory();
});

const preset = new URLSearchParams(location.search).get('u');
if (preset) { $('#u').value = preset; unwrap(preset); } else $('#u').focus();
