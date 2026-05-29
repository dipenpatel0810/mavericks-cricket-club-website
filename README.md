# NJ Mavericks Cricket Club — Website

Official website for the NJ Mavericks Cricket Club, hosted on GitHub Pages.

## Repository Structure

```
mavericks-cricket-club-website/
├── website/                    # GitHub Pages root (set this as Pages source)
│   ├── index.html              # Single-page site (About + Players roster)
│   ├── data/
│   │   └── players.json        # Player roster with stats (25 players)
│   └── assets/
│       └── logo.png            # Team logo
├── scripts/                    # Data extraction utilities (Node.js)
│   ├── extract_cricclubs_player.js   # Fetch stats for a list of player IDs
│   └── extract_team_player_ids.js    # Extract all player IDs from a team URL
├── package.json
└── README.md
```

## Deploying to GitHub Pages

1. Push this repository to GitHub.
2. Go to **Settings → Pages**.
3. Set the source branch (e.g. `main`) and folder to **`/website`**.
4. Your site will be live at `https://<your-username>.github.io/<repo-name>/`.

## Keeping Player Data Up to Date

Player stats live in `website/data/players.json`. To refresh them:

```bash
# Requires Node.js 18+
node scripts/extract_cricclubs_player.js
cp data/cricclubs-players.json website/data/players.json
```

Then commit and push `website/data/players.json`.

To pull a fresh roster from CricClubs:

```bash
node scripts/extract_team_player_ids.js --url "https://cricclubs.com/MillenniumTwenty20/viewTeam.do?teamId=377&clubId=21827"
```

## Local Preview

Open `website/index.html` in a browser for a quick look. Player photos load from the CricClubs CDN. Stats are also embedded inline as a fallback, so the page works without a server.

For full fetch behavior, serve the `website/` folder locally:

```bash
npx serve website
# or
python3 -m http.server 8080 --directory website
```

## Links

- YouTube: https://www.youtube.com/@NjMavericks
- CricClubs: https://cricclubs.com/MillenniumTwenty20/viewTeam.do?teamId=377&clubId=21827
