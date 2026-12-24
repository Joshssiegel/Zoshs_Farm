# Holiday Fishing

A cozy pixel-art fishing game for phones, the first activity of Zosh's Farm. Cast, wait for a bite, win a short mini-game, and fill the collection with three fish. It can be added to the home screen and, once deployed over HTTPS, played offline. There is no server and no account.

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

Controls: tap, click or Space. Hold for the Claus Cod.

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

**Updates:** push a change and redeploy. The game downloads the new version in the background and switches to it when you next open it, or while it is in the background between rounds. It never reloads in the middle of a round.

## Where the save lives

In the browser's `localStorage`, under the key `zoshsFarm.save` (XP, catches, night and mute settings).

- It belongs to one browser on one device. Two phones have two separate saves, and nothing syncs.
- On iPhone the home screen app and Safari keep **separate** saves.
- A different address (for example moving from GitHub to Cloudflare) starts a fresh save.
- Clearing website data deletes it. Safari may also delete it after about a week of Safari use without visiting the game; a home screen app is counted separately ([WebKit](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/)).
- Updates keep it.

## Add a fish or a mechanic

### A new fish, using an existing mechanic

1. `src/logic/fish.ts`: add the id to `FishId` and an entry to `FISH` (name, rarity, XP, `mechanic`, `how` text and `odds`). The odds are relative weights, so lower the others to keep each of `day` and `night` adding up to 100. Keep the entries in rarity order.
2. `src/scenes/fishSprites.ts`: add its colour to `BODY` and its drawing to `SPRITES` (32x22 pixels). The type-check fails until both exist.
3. Update the expected odds in `tests/fish.test.ts` and the list of fish in `tests/collection.test.ts`. Some tests in `tests/fishing.test.ts` also pick a fish by its random roll (for example, 0.9 by day and 0.7 by night give the Antlerfin), so changing the odds means updating those rolls or expected fish too.

The catch card, collection screen and save pick it up by themselves. Old saves stay valid.

### A new mechanic

1. `src/logic/mechanics/yourname.ts`: export a `Mechanic<YourState>` with `create(level, random)`, `press(state)`, `update(state, dt, holding)` and `outcome(state)` (see `types.ts`). Keep it pure, with no DOM or Phaser.
2. `src/logic/mechanics/index.ts`: add it to `MechanicStates` and `MECHANICS`.
3. `src/scenes/minigames/yourname.ts`: export a `MinigameRenderer<YourState>` with `draw(paint, state)` and `tally(state)` (the status line after a press, or `null`). The lower part of the 90x160 grid, around y 126 to 150, is where the others draw.
4. `src/scenes/minigames/index.ts`: add it to `RENDERERS`.
5. Give a fish that `mechanic`, and add tests in `tests/`.

Input is limited to presses and whether the player is holding. Sounds come from the events `press` returns: a new kind of event goes in `MechanicEvent` in `types.ts` and needs a tone in `src/scenes/sound.ts`.
