/** Shown on the home page and given to search engines as structured data. */
export const FAQ: [string, string][] = [
  ["What is GitHub Unwrapped?", "GitHub Unwrapped is a free GitHub Wrapped for any public profile. Type a username and it plays their year in code as an animated story: contributions, streaks, stars, languages, forgotten repos and a coder name of their own."],
  ["How do I get my GitHub Wrapped?", "Type your GitHub username at the top of this page and press Unwrap. Your story opens in a few seconds. At the end you get a card to save or share."],
  ["Is it free? Do I need to log in?", "It is free and there is no login. It only reads what is already public on your GitHub profile."],
  ["Are private contributions counted?", "Only if you have turned on private contributions on your GitHub profile. Otherwise the story uses public activity only."],
  ["How do I share my GitHub Wrapped?", "The last card has buttons to save it as an image, copy your link, or post it to X and LinkedIn. Your link looks like gh-unwrapped.com/u/yourname and shows a preview card wherever you paste it."],
  ["What is the country race?", "Every story opened scores one point for the country it was opened from. The race page ranks countries for the current week and for all time. A new race starts every Monday."],
  ["Can I compare two GitHub profiles?", "Yes. Type two usernames in the head to head box, or open gh-unwrapped.com/vs/name/other, and it shows who is ahead on stars, contributions, streaks and more."],
  ["Is this made by GitHub?", "No. GitHub Unwrapped is an independent open source project and is not affiliated with GitHub."],
];

export const FEATURED: [string, string][] = [
  ["torvalds", "Linux and Git"],
  ["yyx990803", "Vue and Vite"],
  ["sindresorhus", "A thousand npm packages"],
  ["gaearon", "Redux and React"],
  ["antirez", "Redis"],
  ["mitchellh", "Terraform and Ghostty"],
];

export const CARDS: [string, string][] = [
  ["The beginning", "Which numbered GitHub user you were, and how many accounts you beat to it."],
  ["The output", "Repos built, stars earned, and the weight of your code in floppy disks."],
  ["The languages", "How many you write in, and the one you call home."],
  ["The clock", "A 24 hour dial of when you actually work."],
  ["The last 12 months", "Contributions, longest streak, best day and days off."],
  ["The graveyard", "Repos untouched for two years, and the ones that got a single day."],
  ["The crown jewel", "Your most loved repo and your top five."],
  ["The odd bits", "Your favourite word in repo names, and other things nobody told you."],
  ["Your name", "A coder name of your own and a numbered card to share."],
];
