# Zosh's Farm

A cozy pixel-art game for phones and browsers. Pitch a tent in a snowy little valley, build it up into a farmhouse, help the people of Mistletoe Hollow, cheer up grumps, catch fish, and use the fish to befriend birds big enough to ride. It can be added to the home screen and, once deployed over HTTPS, played offline. There are no accounts. Play alone on your own device, or open the farm to friends with a link.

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
- **Birds:** walk up to one and offer a fish. Hold to reach out, and let go when it looks at you. Every bird loves one kind of fish, likes a few and dislikes one, which changes the chance it stays. A bird that eats a fish it does not dislike and leaves is 8% more likely to stay next time. Rarer birds are faster to ride. You can name a bird when you befriend it. One comes along with you and the rest live in your yard: walk up to one there to swap or rename it, or use Birds in the journal. At dusk they waddle over to the house and sleep there in a heap till morning, all but the owl and the swan.
- **Grumps** wobble before they pounce, so step aside. If you run out of hearts you wake up at home with everything you had.
- **Lantern Festival:** Mayor Maple's last quest. Evening comes and lanterns rise over the town square for about two minutes. On any night after that, stand at the big tree and press **Lantern** to let a wish lantern go, as often as you like.
- **Sit** on a town bench, a sofa or a chair. Benches and sofas have room for two. Walking gets you up.
- A day lasts 12 minutes. Sleep in your bed to skip to morning, or nap until evening.

### Together

Tap the **friends** button (F) and choose **Open my farm to friends**. That puts a copy of your farm online and gives you a link to send. Whoever opens it picks a name and a look, and can come back whenever they like, whether you are there or not.

- **Shared:** the house, yard, trees, grumps, clock and festival. **Your own:** bag, coins, birds, quests and level.
- Walk up to a friend and press **Hi!** to hug or give them something. The speech button (T) is for waving and talking. It is there while you fish too, except in the middle of landing one. It also keeps the last 100 things said, including while you were away, and shows a number when you have missed some.
- The mailbox by the front door is for notes: one line and, if you like, one thing from your bag, for anyone who lives on the farm, even while they are away. When its flag is up, there is one for you.
- Everyone who bops a grump gets its thanks. The night skips once everyone there is in bed.
- **My link** (in the friends window) opens the farm as you on your other devices. On an iPhone the home screen app counts as another device: choose *Join a friend's farm* there and paste it.
- Anyone with the invite link can come in, build and move furniture, so only send it to people you trust. Up to eight can be there at once.
- The farm on your device stays as it was, as a separate solo farm.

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

### Cloudflare Workers

This is where the game lives now, and the only one of these that can run shared farms. `wrangler.jsonc` describes it: the game's files, plus one Durable Object class for the farms. With the repository connected in the dashboard, every push to `main` builds (`npm run build`) and deploys (`npx wrangler deploy`).

It fits the [free plan](https://developers.cloudflare.com/durable-objects/platform/pricing/): 13,000 GB-s a day is about 28 hours of farms being open, and two people walking non-stop use about 3,600 of the 100,000 daily requests an hour. Past a limit, shared farms stop until midnight UTC. Solo play does not depend on any of it.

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

- This is the solo farm. It belongs to one browser on one device, and nothing syncs. Shared farms are stored by Cloudflare instead, and the device keeps only the keys to them, under `zoshsFarm.farms`.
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
| `src/session/` | The only doorway between the screen and the world, on this device or over the network |
| `src/server/` | The host of shared farms |
| `src/state/` | Saving and loading |
| `src/art/` | Every sprite, drawn in code |
| `src/scenes/` | What is on the canvas, input and sound |
| `src/ui/` | Windows, buttons and the talk box |
| `src/app.ts` | Ties them together |

`logic` and `world` never touch the DOM or Phaser, which is what the tests rely on.

### Playing together

- The screen never changes the world. It sends **commands** (`src/world/commands.ts`) and reads the world and its **events** back, through a `Session`. `session.ts` runs the world on the device; `online.ts` talks to a host.
- The host is a `Room` (`src/server/room.ts`) running the same `step` as the solo game. `src/server/worker.ts` puts one Room in a Cloudflare Durable Object for each farm, stores it, and stops its clock when everyone has gone.
- Each phone walks its own player and reports where it is, so walking never lags. The host checks that it was possible and decides everything else. It sends out only what changed, at most ten times a second (`src/session/wire.ts`).
- The host does take a phone's word for which fish it landed. That is fine among friends, and would have to change for a farm open to strangers.
- Raise `PROTOCOL` in `wire.ts` when an older version of the game could no longer follow.

To try it locally: `npm run build`, then `npm run dev:farms`, and open http://localhost:8787 in two different browsers. `npm run dev` passes `/farms` on to it too.

## Adding things

**A fish** (existing mini-game): add it to `FishId` and `FISH` in `src/logic/fish.ts`, with `odds` for each water it lives in (each water adds up to 100 by day and by night, in rarity order), and its colour and drawing to `src/scenes/fishSprites.ts`. Give some bird a taste for it: a test expects every fish to be some bird's favourite.

**A bird:** add it to `BirdId` and `BIRDS` in `src/logic/birds.ts` (rarity, speed, where, when, tastes) and to `BUILDS` and `SEAT` in `src/art/birds.ts`, and give it a place in `BED_ORDER` in `src/scenes/yardBirds.ts`.

**Furniture:** `FURNITURE` in `src/logic/items.ts` and its drawing in `src/art/things.ts`, then a recipe in `src/logic/crafting.ts` or a shop's `stock` in `src/logic/townsfolk.ts`.

**A quest:** `QUESTS` in `src/logic/quests.ts`. **A person:** `NPCS` in `src/logic/townsfolk.ts`, a look in `src/art/people.ts` and a place in `src/world/map.ts`.

**A fishing mini-game:**

1. `src/logic/mechanics/yourname.ts`: export a `Mechanic<YourState>` (see `types.ts`). Keep it pure.
2. `src/logic/mechanics/index.ts`: add it to `MechanicStates` and `MECHANICS`, and its instructions to `HOW` in `src/logic/fish.ts`.
3. `src/scenes/minigames/yourname.ts`: export a `MinigameRenderer<YourState>`. The lower part of the 90x160 grid, around y 126 to 150, is where the others draw. Register it in `src/scenes/minigames/index.ts`.
4. Give a fish that `mechanic`, and add tests.

The type-check points at most of what is missing.
