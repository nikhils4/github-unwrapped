# GitHub Unwrapped

**Type any GitHub username. Get the story of their code.**

Ten animated cards about a public GitHub profile, in the style of a year-end recap. No login, public data only.

### [Try it live → github-unwrapped.netlify.app](https://github-unwrapped.netlify.app)

Jump straight to a profile with `?u=`, for example [`?u=torvalds`](https://github-unwrapped.netlify.app/?u=torvalds).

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
- **Facts:** everything on the cards is worked out in the browser from that one response. Clock times use the viewer's time zone.
- **Background:** the moving grid is a canvas drawing of a contribution graph that reacts to the pointer.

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

## Deploy

Any host that runs Next.js works. On Netlify:

```bash
netlify env:set GITHUB_TOKEN your_token_here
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
[![My GitHub Unwrapped](https://github-unwrapped.netlify.app/u/YOUR_USERNAME/badge)](https://github-unwrapped.netlify.app/u/YOUR_USERNAME)
```

[![My GitHub Unwrapped](https://github-unwrapped.netlify.app/u/nikhils4/badge)](https://github-unwrapped.netlify.app/u/nikhils4)

The last card of every story has a button that copies this line for you.

## Optional services

Off unless the variable is set on the host.

| Variable | What it turns on |
| --- | --- |
| `NEXT_PUBLIC_POSTHOG_KEY` | Visitor counts with PostHog (`NEXT_PUBLIC_POSTHOG_HOST` if not US cloud) |
| `NEXT_PUBLIC_SENTRY_DSN` | Error reports, tracing and session replay with Sentry |
| `SENTRY_AUTH_TOKEN` | Build only: uploads source maps so production stack traces are readable. Keep it secret |

## Backed by

This site is powered by [Netlify](https://www.netlify.com).

Error monitoring is supported by [Sentry](https://sentry.io), through their sponsored plan for open source.

The domain is sponsored by [ChainPatrol](https://chainpatrol.com).

## Contributing

Issues and pull requests are welcome. Please read the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

[MIT](LICENSE)

## Credits

Made by [@nikhils4](https://github.com/nikhils4).

Not affiliated with GitHub.
