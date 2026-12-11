# GitHub Unwrapped

Type any GitHub username. Get the story of their public code as ten animated cards, in the style of a year-end recap.

No login. Public data only. Everything is fetched in the visitor's browser.

Built with Next.js, React and [Motion](https://motion.dev).

## Run it

```
npm install
npm run dev
```

Open http://localhost:3000, or link straight to a profile with `?u=username`.

## What it shows

- Which numbered GitHub user they were, and how many accounts they beat to it
- Repos built, stars, and the weight of the code in floppy disks
- Languages, with the one they call home
- A 24 hour clock of when they actually work
- The last 12 months of contributions, with streaks and days off
- The graveyard: repos untouched for two years, and one day wonders
- Their most loved repo and their top five
- Odd facts: favourite word in repo names, most repos started in one day
- A coder type and a card to save as an image

## Where things live

- `app/` the Next.js shell, fonts and the stylesheet
- `components/Home.tsx` the landing page
- `components/Field.tsx` the moving grid background
- `components/Story.tsx` the story player: timing, controls, transitions
- `components/slides.tsx` the ten cards
- `lib/github.ts` data loading
- `lib/stats.ts` every fact and the coder type
- `lib/shareImage.ts` the saved image

## Where the data comes from

- `api.github.com` for the profile, repos, and recent public activity
- `github-contributions-api.jogruber.de` for the contribution calendar

GitHub allows 60 anonymous requests an hour per network. One profile uses about six, so that is roughly eight to ten lookups an hour. Results are cached for the browser session.

Clock times use the time zone of the device viewing the page.
