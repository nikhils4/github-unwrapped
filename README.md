# GitHub Unwrapped

**Type any GitHub username. Get the story of their code.**

Up to eleven animated cards about a public GitHub profile, in the style of a year-end recap. No login, public data only.

### [Try it live → gh-unwrapped.com](https://gh-unwrapped.com)

Jump straight to a profile with `?u=`, for example [`?u=torvalds`](https://gh-unwrapped.com/?u=torvalds).

![Landing page](docs/landing.jpg)

| | |
| --- | --- |
| ![Which GitHub user you were](docs/beginning.jpg) | ![The last 12 months](docs/year.jpg) |
| ![The graveyard](docs/graveyard.jpg) | ![Your coder type](docs/final.jpg) |

If you like it, a ⭐ on the repo helps a lot.

## What you find out

| Card | What it tells you |
| --- | --- |
| The beginning | Which numbered GitHub user you were, and how many accounts you beat to it |
| The output | Repos built, stars earned, and the weight of your code in floppy disks |
| The languages | How many you write in, and the one you call home |
| The clock | A 24 hour dial of when you actually work |
| The last 12 months | Contributions, longest streak, best day, days off |
| The graveyard | Repos untouched for two years, and the ones that got a single day |
| The crown jewel | Your most loved repo and your top five |
| The odd bits | Favourite word in repo names, most repos started in one day, and more |
| Who you are | A coder type, and a card you can save as an image |

Tap or click to move, hold to pause, or use the arrow keys.

## How it works

- **Stack:** Next.js (App Router), React, TypeScript and [Motion](https://motion.dev) for every animation.
- **Data:** one server route, `/api/profile/:login`, asks GitHub's API for the profile, repos, contribution calendar and recent public activity. Each profile is cached for an hour.
- **Fallback:** if the server has no token or GitHub pushes back, the page fetches the same data straight from the visitor's browser.
- **Facts:** everything on the cards is worked out in the browser from that one response. Clock times use a time zone guessed from the hours the person goes quiet, and fall back to the viewer's time zone when there is too little activity to guess.
- **Organisation repos:** public repos under an organisation the person publicly belongs to are counted as their own when they are one of the three main authors. The eight most starred are checked.
- **Background:** the moving grid is a canvas drawing of a contribution graph that reacts to the pointer.
- **Live counter:** the globe and the story count live in Postgres. gh-unwrapped.com uses [Neon](https://neon.com). Only totals are kept: per country and per area about 100 km across, never who looked at what.
- **Countries:** every story scores one for the country it was opened from. The strip under the hero ranks countries, and the last card of a story shows where the visitor's country stands.
- **Head to head:** `/vs/name/other` puts two profiles side by side on seven numbers and names a winner.

## Run it yourself

```bash
git clone https://github.com/nikhils4/github-unwrapped.git
cd github-unwrapped
npm install
npm run dev
```

Open http://localhost:3000.

It works with no setup, using the browser fallback (about eight to ten profiles an hour per network). For the full allowance, add a GitHub token in `.env.local`:

```bash
GITHUB_TOKEN=your_token_here
```

The token needs no permissions at all. Create a fine-grained token with "Public repositories (read-only)" and nothing ticked.

### The live counter needs a database

The globe and the "stories unwrapped" count need somewhere to live. We recommend [Neon](https://neon.com): serverless Postgres with a free plan that is plenty for this, and it is what gh-unwrapped.com runs on.

1. Create a free project at [neon.com](https://neon.com).
2. Copy the **pooled** connection string from the project dashboard.
3. Add it to `.env.local`:

```bash
DATABASE_URL=postgresql://...
```

The tables are created on the first request. Nothing else to set up.

Without `DATABASE_URL` the counter still works, but less well: on Netlify it falls back to Netlify Blobs, and anywhere else it is kept in memory and resets on every restart.

## Deploy

Any host that runs Next.js works. On Netlify:

```bash
netlify env:set GITHUB_TOKEN your_token_here
netlify env:set DATABASE_URL your_neon_connection_string
netlify deploy --build --prod
```

## Where things live

| Path | What it holds |
| --- | --- |
| `app/` | The Next.js shell, fonts, stylesheet and link preview image |
| `app/api/profile/[login]/` | The server route |
| `components/Home.tsx` | The landing page |
| `components/Field.tsx` | The moving grid background |
| `components/Story.tsx` | The story player: timing, controls, transitions |
| `components/slides.tsx` | The ten cards |
| `lib/stats.ts` | Every fact and the coder type |
| `lib/server/profile.ts` | Loading from GitHub with the token |
| `lib/github.ts` | Browser loading and fallback |
| `lib/shareImage.ts` | The saved image |

## README badge

Put your coder name on your GitHub profile. Swap in your username:

```md
[![My GitHub Unwrapped](https://gh-unwrapped.com/u/YOUR_USERNAME/badge)](https://gh-unwrapped.com/u/YOUR_USERNAME)
```

[![My GitHub Unwrapped](https://gh-unwrapped.com/u/nikhils4/badge)](https://gh-unwrapped.com/u/nikhils4)

The last card of every story has a button that copies this line for you.

## Optional services

Off unless the variable is set on the host.

| Variable | What it turns on |
| --- | --- |
| `DATABASE_URL` | Keeps the live counter and globe in Postgres. [Neon](https://neon.com) recommended. Keep it secret |
| `NEXT_PUBLIC_POSTHOG_KEY` | Visitor counts with PostHog (`NEXT_PUBLIC_POSTHOG_HOST` if not US cloud) |
| `NEXT_PUBLIC_SENTRY_DSN` | Error reports, tracing and session replay with Sentry |
| `SENTRY_AUTH_TOKEN` | Build only: uploads source maps so production stack traces are readable. Keep it secret |

## Backed by

This site is powered by [Netlify](https://www.netlify.com).

Error monitoring is sponsored by [Sentry](https://sentry.io), through their sponsored plan for open source.

The domain is sponsored by [ChainPatrol](https://chainpatrol.com).

Code review is sponsored by [Greptile](https://www.greptile.com), through their open source program.

[![Greptile: The War on Bugs](https://www.greptile.com/badge.svg)](https://www.greptile.com/?utm_source=oss_badge&utm_medium=readme&utm_campaign=greptile_for_open_source)

## Contributing

Issues and pull requests are welcome. Please read the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)

## Credits

Made by [@nikhils4](https://github.com/nikhils4).

Not affiliated with GitHub.
