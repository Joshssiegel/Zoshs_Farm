# Zosh's Farm

A cozy pixel-art game for phones and browsers. Pitch a tent in a snowy little valley, build it up into a farmhouse, help the people of Mistletoe Hollow, cheer up grumps, catch fish, and use the fish to befriend birds big enough to ride. It can be added to the home screen and, once deployed over HTTPS, played offline. There is no server and no account.

## How to play

| | Phone | Keyboard |
|---|---|---|
| Walk | Drag anywhere | WASD or arrows |
| Do the thing in front of you | Tap, or the big button (hold to keep going) | Space or E |
| Ride your bird | Bird button | R |
| Journal, map | Buttons at the top | J, M |
| Decorate, at home | Hammer button | B |

- **People** with a **!** have a quest. **✓** means you can finish it.
- **Home:** gather wood and stone, then use the workbench by the tent: cabin, cottage, farmhouse. Furniture goes wherever you tap, indoors or in the yard.
- **Fishing:** face any water. The pond, the river and shore, and the frost lake have different fish, and the odds change at night.
- **Birds:** walk up to one and offer a fish. Hold to reach out, and let go when it looks at you. Every bird loves one kind of fish, likes a few and dislikes one, which changes the chance it stays. A bird that eats a fish it does not dislike and leaves is 8% more likely to stay next time. Rarer birds are faster to ride.
- **Grumps** wobble before they pounce, so step aside. If you run out of hearts you wake up at home with everything you had.
- A day lasts 12 minutes. Sleep in your bed to skip to morning, or nap until evening.

## Requirements

Node.js 22.12 or newer (22.18 or newer to redraw the icons) and npm.

## Run, test and build

```sh
npm ci              # install
npm run dev         # play at the URL it prints, usually http://localhost:5173
npm test            # unit tests
npm run typecheck
npm run build       # type-check, then build into dist/
npm run preview     # serve dist/, usually at http://localhost:4173
npm run icons       # redraw the icons in public/ from the game's fish sprite
```

## Test on a phone over wifi

1. Put the computer and phone on the same wifi.
2. Run `npm run dev -- --host`.
3. On the phone, open the `Network:` address it prints (something like `http://192.168.1.20:5173`). If macOS asks, allow Node to accept incoming connections.

This is good for trying the controls, but **offline play and installing as an app don't work this way**. Browsers only run service workers on HTTPS (or `localhost` on the same device), and the wifi address is plain HTTP. The dev server has no service worker at all. For those, deploy it.

## Deploy for free

The build uses relative paths, so it works at a domain root or in a subfolder with no changes. There is no git remote yet, so either route starts by creating an empty repository on github.com and pushing:

```sh
git remote add origin https://github.com/YOUR-NAME/zoshs-farm.git
git push -u origin main
```

A public repository shows everything in it, including `PLAN.md` and `NOTES.md`.

### GitHub Pages

Plan limits: on GitHub Free, Pages works from **public** repositories only. A private repository needs a paid plan (Pro or Team). Either way the published site itself is public. ([GitHub's plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans))

1. In the repository, open **Settings > Pages**. Under **Build and deployment**, set **Source** to **GitHub Actions**.
2. Add the file below as `.github/workflows/deploy.yml`, commit and push.
3. Watch the run in the **Actions** tab. The game appears at `https://YOUR-NAME.github.io/zoshs-farm/`.

Every later push to `main` redeploys. ([Publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site), [Vite's guide](https://vite.dev/guide/static-deploy))

```yaml
name: Deploy to GitHub Pages
on:
  push:
    branches: [main]
  workflow_dispatch:
permissions:
  contents: read
  pages: write
  id-token: write
concurrency:
  group: pages
  cancel-in-progress: true
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: lts/*
          cache: npm
      - run: npm ci
      - run: npm test
      - run: npm run build
      - uses: actions/configure-pages@v6
      - uses: actions/upload-pages-artifact@v5
        with:
          path: ./dist
      - id: deployment
        uses: actions/deploy-pages@v5
```

### Cloudflare Pages

Works with private repositories too. The free plan allows 500 builds a month ([limits](https://developers.cloudflare.com/pages/platform/limits/)). Cloudflare now suggests Workers for new projects, but Pages is still supported and is enough for this. ([Official steps](https://developers.cloudflare.com/pages/get-started/git-integration/))

1. Sign up or log in at dash.cloudflare.com and go to **Workers & Pages**.
2. Select **Create application**, then at the bottom **Get started** (or **Continue to Pages**), then **Import an existing Git repository**.
3. Choose **GitHub**, authorise it, pick the repository and select **Begin setup**.
4. Set **Production branch** to `main`, **Build command** to `npm run build` and **Build output directory** to `dist`.
5. Select **Save and Deploy**. The game appears at `https://PROJECT-NAME.pages.dev`.

Every later push to `main` redeploys.

## Add to the home screen

Do this **before** you start collecting fish (see the next section).

**iPhone (Safari):** open the game's HTTPS address, tap the Share button (in some layouts it is behind the page menu button), choose **Add to Home Screen** (under **Edit Actions** if it is missing), leave **Open as Web App** on, and tap **Add**. ([Apple's guide](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios))

**Android (Chrome):** open the address, tap the **More** menu (three dots), choose the option to install or add to the home screen, then **Install**. ([Google's guide](https://support.google.com/chrome/answer/9658361?co=GENIE.Platform%3DAndroid))

Open it once from the new icon while online, then it works without a connection.

**Updates:** push a change and redeploy. The game downloads the new version in the background and switches to it when you next open it, or while it is in the background. It never reloads in the middle of a mini-game or with a window open.

## Where the save lives

In the browser's `localStorage`, under the key `zoshsFarm.save`, a moment after anything happens.

- It belongs to one browser on one device. Two phones have two separate saves, and nothing syncs.
- On iPhone the home screen app and Safari keep **separate** saves.
- A different address (for example moving from GitHub to Cloudflare) starts a fresh save.
- Clearing website data deletes it. Safari may also delete it after about a week of Safari use without visiting the game; a home screen app is counted separately ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)).
- One tab plays at a time. Opening the farm in a second tab pauses the first.
- A save from the fishing-only game is carried over: XP, collection, and every fish caught goes in the bag. The original is kept under `zoshsFarm.save.v1`.

## How it is put together

| Folder | What is in it |
|---|---|
| `src/logic/` | Rules and data as pure functions: fish, birds, items, recipes, quests, people, the mini-games |
| `src/world/` | The living world: the map, players, grumps and wild birds, and the one function that moves it on (`step` in `sim.ts`) |
| `src/session/` | The only doorway between the screen and the world |
| `src/state/` | Saving and loading |
| `src/art/` | Every sprite, drawn in code |
| `src/scenes/` | What is on the canvas, input and sound |
| `src/ui/` | Windows, buttons and the talk box |
| `src/app.ts` | Ties them together |

`logic` and `world` never touch the DOM or Phaser, which is what the tests rely on.

### Ready for more players

Nothing networked is built, but the world already holds any number of players, and the rules treat them all alike.

- The screen never changes the world. It sends **commands** (`src/world/commands.ts`), small JSON messages such as `{ type: 'steer', x, y }` or `{ type: 'feedBird', ... }`, and reads the world and its **events** back.
- `step(world, orders, dt)` runs all the rules, chance included, with no screen or storage. It can run on a phone or in a server.
- Playing together means writing a second `Session` (see `src/session/session.ts`) that sends commands to a host and takes the world from its replies. Each person has their own bag, birds and quests; the house, yard and trees are shared.
- Still to decide then: where the host runs, smoothing over network delay, and who may move the clock by sleeping.

## Adding things

**A fish** (existing mini-game): add it to `FishId` and `FISH` in `src/logic/fish.ts`, with `odds` for each water it lives in (each water adds up to 100 by day and by night, in rarity order), and its colour and drawing to `src/scenes/fishSprites.ts`. Give some bird a taste for it: a test expects every fish to be some bird's favourite.

**A bird:** add it to `BirdId` and `BIRDS` in `src/logic/birds.ts` (rarity, speed, where, when, tastes) and to `BUILDS` and `SEAT` in `src/art/birds.ts`.

**Furniture:** `FURNITURE` in `src/logic/items.ts` and its drawing in `src/art/things.ts`, then a recipe in `src/logic/crafting.ts` or a shop's `stock` in `src/logic/townsfolk.ts`.

**A quest:** `QUESTS` in `src/logic/quests.ts`. **A person:** `NPCS` in `src/logic/townsfolk.ts`, a look in `src/art/people.ts` and a place in `src/world/map.ts`.

**A fishing mini-game:**

1. `src/logic/mechanics/yourname.ts`: export a `Mechanic<YourState>` (see `types.ts`). Keep it pure.
2. `src/logic/mechanics/index.ts`: add it to `MechanicStates` and `MECHANICS`, and its instructions to `HOW` in `src/logic/fish.ts`.
3. `src/scenes/minigames/yourname.ts`: export a `MinigameRenderer<YourState>`. The lower part of the 90x160 grid, around y 126 to 150, is where the others draw. Register it in `src/scenes/minigames/index.ts`.
4. Give a fish that `mechanic`, and add tests.

The type-check points at most of what is missing.
