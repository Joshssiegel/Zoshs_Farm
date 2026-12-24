# Holiday Fishing: build plan

> The fishing build below is done, and the "bigger game" at the end has since been started: see `README.md` and `NOTES.md`.

## Goal
A cozy pixel-art fishing game for two people (Josh and his girlfriend), playable on phones and installable to the home screen. This build covers **fishing only**.

`prototype.html`, next to this file, is a working prototype. Treat it as the reference for feel, colors, sprites and mechanic tuning. Port it; don't redesign it.

## Constraints
- Free only: no paid services, APIs or assets.
- No backend and no accounts. Save to `localStorage`.
- Vite, TypeScript (strict) and Phaser. Vitest for tests.
- Phone first, portrait, one-thumb controls. Mouse and Space also work on desktop.
- All art is drawn in code or made by you. Pixel style, crisp scaling, 90x160 base grid.

## Architecture
- `src/state/`: plain serializable data (XP, catches, settings) with a versioned save format.
- `src/logic/`: pure functions for the state machine, fish selection, mechanics and XP. No Phaser or DOM imports. Randomness and time are passed in.
- `src/scenes/`: Phaser rendering and input only.

Flow: idle, casting, waiting, bite, mini-game, then caught or escaped.

## Fish
| Fish | Rarity | XP | Mechanic |
|---|---|---|---|
| Humbug Puffer | Common | 10 | Timing: tap while the sweeping marker is in the green; 3 hits lands it, 3 misses loses it |
| Jolly Claus Cod | Uncommon | 20 | Bar: hold to push right, release to drift left; stay in the moving green zone |
| Antlerfin | Rare | 50 | Rhythm: tap each bell on the line; 5 of 8 lands it |

Define fish as data, with mechanic as a field, so new fish and mechanics are easy to add.

Restore random rarity. The prototype rotates the three fish in turn, for testing only. Day odds: 58% common, 30% uncommon, 12% rare. Night: 35% rare, 30% uncommon, 35% common.

## Milestones (commit after each)
1. Project setup: Vite, TypeScript, Phaser, Vitest, git, `.gitignore`.
2. Logic layer with unit tests, including odds, all three mechanics, XP, level (every 60 XP) and save/load.
3. Pond scene at parity with the prototype, including day/night.
4. The three mini-games with touch input and sound.
5. Catch card and a fish collection screen (caught counts, silhouettes for uncaught).
6. Nicer characters. Josh dislikes the faces in the early mockup; keep them seen from behind with hats, with more detail and a small idle animation.
7. PWA: manifest, icons, offline support, add to home screen.
8. README: how to run, test on a phone over wifi (`npm run dev -- --host`), and deploy free to GitHub Pages or Cloudflare Pages. Note that offline and install need the HTTPS deployment.

## Done means
`npm test` and `npm run build` pass, and all three fish can be caught in a production preview.

## While working unattended
- Don't deploy, push to a remote, or touch Josh's existing website.
- Don't stop to ask about small choices. Pick the simplest option and log it in `NOTES.md`.
- If blocked, log it in `NOTES.md` and carry on with the next milestone.
- End with a summary in `NOTES.md`: what works, what doesn't, what to try first.

## The bigger game (context only, don't build yet)
Fishing is one part of a larger cozy game. Keep state and logic modular so these can plug in: a shared inventory of items and resources, and fishing as one self-contained activity. Don't add empty screens or placeholder code for them.

- **Home building:** build and then improve a home, spending resources.
- **Quests and challenges:** go and fetch resources needed for home upgrades. Fishing can be one source.
- **Town:** a cute town with NPCs, some of whom could give quests.
- **Story:** a light one, to be worked out later.
- **Real-world data:** for example, iPhone step counts turning into bait or energy. A web app can't read Apple Health directly. A possible free route is an iPhone Shortcut that reads the day's steps and passes them to the game, by copy and paste or through a small free-tier service (the latter would change the no-backend rule). Other data sources are open to ideas. Health data should be opt-in, and the game should be fully playable without it.
- **More fishing:** more fish and mechanics, including a snow fish.
- **Co-op:** playing together, probably after the single-player game works.
