# GitHub Unwrapped

Type any GitHub username. Get the story of their public code as ten animated cards, in the style of a year-end recap.

No login. No server. No build step. Three static files.

## Run it

```
python3 -m http.server 4788
```

Open http://localhost:4788, or link straight to a profile with `?u=username`.

## What it shows

- Which numbered GitHub user they were, and how many accounts they beat to it
- Repos built, stars, and the weight of the code in floppy disks
- Languages, with the one they call home
- A 24 hour clock of when they actually work
- The last 12 months of contributions, with streaks and days off
- The graveyard: repos untouched for two years, and one day wonders
- Their most loved repo
- Odd facts: favourite word in repo names, most repos started in one day
- A coder type and a card to save as an image

## Where the data comes from

- `api.github.com` for the profile, repos, and recent public activity
- `github-contributions-api.jogruber.de` for the contribution calendar

GitHub allows 60 anonymous requests an hour per network. One profile uses about six, so that is roughly eight to ten lookups an hour. Results are cached for the browser session.

Clock times use the time zone of the device viewing the page.
