# Notes

## The Lantern Festival (December 2026)

- Finishing the quest moves the clock to 9 pm at once, for everyone, and screens play the evening falling over five seconds. At night the clock is left alone, unless there is hardly any night left.
- Where every lantern is follows from the clock (`src/logic/lanterns.ts`). The world only stores when the festival began and when its last lantern goes up, so whoever comes in late, or was fishing or indoors, sees the same sky.
- Maple asks before lighting anything, as the clock moves for everyone. Farm-mates are told, not asked.
- Everyone who finishes the quest on a shared farm gets the festival. If one is still going, it goes on for longer and the clock is left alone.
- A farm that held the festival before there were lanterns (`festival` without `lanterns`) may light them once, by asking Maple. There is no second reward.
- Friends are told, never moved. Someone fishing gets a line over the pond, and the toast when they come out. Whoever is in bed wakes, rested, if the time they wanted has gone by. The rest may sleep on.
- Just before morning the clock skips that whole day. Birds being met, grumps and half-chopped trees stay as they are, and what was growing back has done so.
- A wish lantern is an event, not part of the world, so letting one go stores nothing. One let go within four seconds of a friend's rises beside it.
- With reduced motion, lanterns lift only a little, without swaying, and fade in and out.

## Playing together (December 2026)

### Decisions
- Each shared farm is one Durable Object. Phone-to-phone was the other free choice, but then the farm only exists while its owner is playing, and some mobile networks block it.
- No accounts. The farm's code lets you in, and each player gets a private key that their device remembers. Losing the key (cleared browser data) means coming back as someone new, unless *My link* was saved somewhere.
- Opening a farm to friends copies the solo farm. The two go their own ways after that.
- People who are away are not in the world. Time stops when the last one leaves.
- A phone in the background leaves after about 20 seconds, and one left untouched dozes off after 15 minutes, so forgotten tabs do not use up the free hours.
- Shared farms are saved within 5 seconds of anything happening, so a deploy or a crash can cost a few seconds.
- The fishing buddy wears whatever nobody present is wearing.
- The mailbox holds notes on a shared farm (`src/world/mail.ts`). The host keeps them in the farm's record, beside the bags, and stores the farm before it says a note was left, so an item is always in exactly one bag or one note.
- A phone makes up an id for each note and asks again after losing the line until it hears back; the host remembers the last few ids, so asking twice leaves it once. A letter counts as read when it is closed, not when it is opened, and only then does its item go into the bag.
- A phone whose host does not send `mail` shows a plain mailbox with nothing to press. A host rolled back to before there was post would drop waiting notes, with what is in them, the next time it stores the farm.

### Checked
- Unit tests over a pretend network with delay: walking, cheating, gifts, sleeping, grumps, birds, dropped lines, second devices, storage and nonsense messages.
- Two headless browsers against Cloudflare's runtime on this computer: inviting, joining, chat, hugs, gifts, sleeping, fishing, a second device, and the host being killed and restarted.

### Not checked
- Two real phones, or the real internet.
- There is no way yet to remove someone or change a farm's code.
- The dock scene still shows the same two anglers, whoever is fishing.
- Anyone who finds the site can open a farm and use some of the day's free allowance.


## The valley (December 2026)

The fishing game became one activity in a whole world. Where the older notes below disagree with this section, this one is right.

### Decisions
- One simulation (`src/world/sim.ts`) owns the world and takes commands. It changes the world in place, unlike the pure fishing logic, because it runs every frame with many things moving.
- Chance that matters (does the bird stay, what drops) is rolled inside the simulation from a seed in the save. The fishing mini-games still use `Math.random` on the device and report the catch.
- Save version 2. Two tabs can no longer be merged now that things are spent as well as earned, so the newest tab plays and the older one pauses. This replaces the merging in the fishing build.
- The day/night switch is gone. There is a clock, and sleeping skips to morning or evening.
- The world never pauses, so it would work with others in it, but anyone in a window or a mini-game is left alone by grumps.
- Running out of hearts costs nothing but the walk back.
- Faces: Josh disliked the faces in an early mockup. Characters seen from the front have two eyes and pink cheeks and no mouth. The dock scene still shows everyone from behind.
- The farmer not chosen at the start waits by the home pond as the fishing buddy. The dock scene always shows both of them, at every water.
- The world view picks a whole number of device pixels per grid pixel, about 190 grid pixels across on a phone and 290 down on a desktop. The mini-games keep their 90x160 grid.
- Grid sizes are always even: Phaser centres its camera, and an odd size left a one-pixel gap.
- Grumps never appear on roads or near the farm, so there is always a peaceful way through.

### Checked
- Unit tests for the rules, including that everyone and everything can be reached on foot with every size of house, and that all twelve quests can be finished in order.
- In headless desktop Chrome at phone, sideways-phone and desktop sizes: starting, walking, talking, quests, shops, tools, fishing, befriending a bird, riding, grumps, fainting, building, decorating and sleeping. With the production build: carrying over an old save, loading offline, and a second tab taking over.

### Not checked
- No real phone or iOS Safari has run it.
- Nobody has heard the sounds or the new background tune. Both can be turned off in the journal under More.
- Prices, difficulty and pace are guesses until someone plays for a few hours.
- `prototype.html` and the app icon are still from the fishing game.


## Decisions
- `prototype.html` was missing from the folder and was restored from Josh's "Holiday Fishing" artifact.
- Phaser is pinned to 3.90.x (`~3.90.0`), the latest 3.x; npm's `latest` tag is now Phaser 4.
- Casting lasts 0.5 s; presses during casting and waiting are ignored.
- The bar mini-game is simulated in fixed 1/60 s steps, so it behaves the same at 30, 60 and 120 Hz. At 120 Hz its marker only moves every other frame.
- After Josh's first play on a phone, the bar mini-game no longer uses the prototype's tuning. Quick taps now push the marker right as well as holding does (before, a tap only slowed the drift left). The green zone darts to random spots: small, fast and restless at level 1, larger and calmer up to level 6. The numbers are at the top of `src/logic/mechanics/bar.ts`. In simulations with human-like reaction delays, an average player landed the cod about half the time at level 1 and about 90% at level 2; real players will differ.
- `update` simulates at most 0.05 s per call (as the prototype's loop does), so a backgrounded tab does not skip the game.
- Random rarity: one roll, read as common, then uncommon, then rare, for both day and night. Night is read at the moment of the bite, and level when the mini-game starts.
- The save lives under the `localStorage` key `zoshsFarm.save`, version 1. Any invalid or unknown-version data loads as a fresh save (and is overwritten by the next write). The prototype's `holidayFishing` save is not migrated.
- Open tabs share the save (`src/state/saveSlot.ts`). A tab takes in the other's writes on the `storage` event and reads storage again just before any change. XP and catch counts take the higher value, and settings follow the stored ones unless this tab's last write failed. Missing, cleared, corrupt or unreadable storage never replaces progress already in memory, so clearing website data does not reset a game that is still open.
- The fishing state does not own the save: it takes the save in and returns it, so later activities can share it.
- The pond is drawn with `fillRect` into a 90x160 canvas texture, as the prototype does. CSS scales the canvas; the DOM HUD and messages fill the same box, so they stay aligned. Phaser's own input, audio and scale manager are not used.
- The stage is the largest 9:16 box in the safe area with a whole number of device pixels per grid pixel, so there can be a thin border around it.
- Taps anywhere on the screen count, including the border around the pond, for one-thumb play.
- Overlay text scales with the stage (11px to 17px). The message box sits at the very bottom with a thinner border and padding than the other boxes, so a two-line message stays below the meters (grid row 147). The bite message can run to three lines and reach higher, but no meters are on screen then. A new mini-game instruction longer than two lines would cover them.
- Each mechanic has one renderer in `src/scenes/minigames/`, registered by `MechanicId`. Fish sprites are in `src/scenes/fishSprites.ts`, with an optional silhouette colour for the collection screen.
- Josh later swapped the mini-games round: uncommon fish are bells, rare fish are the bar, and the Starlight Sturgeon has its own longer, faster peal. Bells are now random, 5 or 6 a round (9 or 10 for the sturgeon), and one missed bell or stray tap loses the fish. Two kindnesses: taps in the first 0.4 s are ignored, because the tap that starts a round is often a double one, and after a fish gets away taps are ignored for 0.7 s, so a late tap does not cast again before you see what happened.
- The timing zone's centre is now part of its state, and the hit, miss and bell targets are exported constants, so the screen does not repeat them.
- Only the card's button closes it (not a tap on the pond, not Space unless the button has focus). It ignores the button for 0.4 s, including a tap that starts in that time, so the last tap of a mini-game cannot dismiss it. A first catch is marked "New fish!".
- The collection opens only when idle or escaped (the button is disabled otherwise), so a round is never lost. It is a modal `<dialog>` outside the game surface, so its taps cannot cast, and it closes with its button or Escape. Focus returns to the HUD button only if it was opened from the keyboard.
- Uncaught fish show a silhouette, "???" and "Not caught yet"; their rarity is hidden too.
- The HUD buttons are drawn pixel icons with aria-labels, to fit one row at 360px. The day/night icon shows what a press switches to; the speaker shows the current state.
- A button clicked or tapped gives up focus, so Space goes back to the game. A button focused with Tab keeps Space for itself.
- Tones are skipped while muted. Audio is unlocked on the first gesture; on an iPhone the ring/silent switch may still silence it.
- On very narrow stages (landscape phones, and short portrait ones such as 375x553) the HUD wraps to two rows. Portrait is the supported layout.
- The anglers live in `src/scenes/anglers.ts`, drawn from text maps (one character per grid pixel). Left: yellow bobble hat, long auburn hair, teal scarf, belted pink coat with fur trim. Right: blue beanie, short dark hair, red scarf with a loose end, quilted green jacket, gloved hand on the rod.
- Their idle animation is breathing, an occasional lean towards each other and a scarf flutter, on timings that do not line up. Only the breathing runs during a mini-game, and nothing moves with reduced motion (the pond's waves and bobber still do).
- At night they are tinted towards navy, with a warm edge on the lantern side.
- The rod now swings back to the right of the anglers when casting, so it no longer crosses a hat.
- PWA: `vite-plugin-pwa` 2.0 (supports Vite 8, no forced peer dependencies) generates the service worker and manifest. Registration is our own `src/pwa.ts`, because the plugin's helper never reloaded a page that was on its first visit.
- A new version is applied only between rounds (idle or escaped), and only if the page has not been touched since loading or is in the background; otherwise on the next open.
- Icons are the Claus Cod sprite on a dusk pond, drawn by `scripts/icons.mjs` and committed in `public/`. They are not redrawn during the build.


## Summary (end of the fishing build, milestones 1 to 8)

### What works
- The whole loop for all three fish: cast, bite, mini-game, catch card, collection, XP and levels, day and night, mute, and the save.
- Touch, mouse and Space.
- Two tabs open at once keep each other's catches and XP.
- Installable PWA: manifest, icons, offline play, updates that keep the save and never interrupt a round.
- `npm test`, `npm run typecheck` and `npm run build` pass.
- Checked in headless desktop Chrome against the production build, at a domain root and in a subfolder: offline reload and a catch, manifest and icon sizes, a second build reaching a returning visitor, no console errors and no external requests.
- Checked the same way after the review fixes: all three fish with emulated touch input; two tabs in both directions, also with `storage` events blocked to stand in for a frozen tab; a save from the other tab during a mini-game; cleared and throwing storage; the meters clear of the message box at 320x568, 375x553, 360x640, 390x664 and 390x844, by measurement and screenshots; and an install already under way at registration, with a stand-in registration.

### Not verified
- No real phone has run it: touch feel, one-thumb comfort, safe areas and notches, and performance or battery are all untested.
- Nothing has been tried in iOS Safari or on a real Android phone, including Add to Home Screen, the installed icon, the status bar, offline and updates there.
- Nobody has heard the sound. Tests only show tones are requested.
- Difficulty and fun have not been judged by a person. The tuning is the prototype's, and the automated play is not evidence of how hard it is.
- Nothing is deployed. The README's deploy steps and workflow follow the current docs but have not been run.

### Known limits
- Saves are per browser and device; iPhone Safari and the home screen app are separate.
- If two tabs record a catch while storage is refusing writes, their counts are not added together.
- A game left open and visible after being touched only updates once it goes to the background or is reopened.
- The JavaScript bundle is about 1.2 MB (330 kB compressed), nearly all Phaser, and the build warns about it.
- `npm audit` reports 4 moderate issues in build tools pulled in by `vite-plugin-pwa` (`glob`, `minimatch`). They are not part of the game.

### Try first
1. `npm run dev -- --host` and play all three fish on your phone. Judge difficulty, text size and sound (check the iPhone's silent switch).
2. Deploy (see the README), add it to the home screen, then try it in aeroplane mode.
3. Catch something, deploy a small change, reopen the app and check the save is still there.


## Ideas for another day

A team of five agents (director, engineer, designer, producer, tester) proposed and voted on these. The first three won their round and are next in line; none is started.

- **Snowball fight:** "Throw" on snow or near a snowman, whenever the button has nothing better to do. A hit gives a three-second snow hat, and a hug melts it. Only ever play: no hearts lost, nothing happens to anyone fishing, sitting, in bed or in a window. Alone, Pip throws one back.
- **Raise the house together:** add materials bit by bit from either bag, and the house goes up in three visible stages. Same total cost. Nothing may be lost or counted twice.
- **Who lives in the fishbowl?** Pick any fish from your bag to swim in it. Swapping gives the old one back.
- **Garden patch:** plant, water, pick. Nothing wilts, and friends can water.
- **Friends on the map**, as named pins.
- **Wren's sightings:** one rare bird a day that really is where Wren says. Rare birds are hard to find now: in a simulation flamingos were out about 12% of the daytime, swans 10-15% of the night.
- **Smaller ones:** stargazing from a bench, cocoa for two on a seat, a sign with the farm's name, Pip keeping you company on a bench, supper to share on a table, footprints in the snow, roomier bird cards in the journal at 320 px, the town fire with neighbours round it, a scrapbook of firsts, two people on one bird, a race against Pip.

Known limits the team found: there is still no way to remove someone from a shared farm, and it remembers at most 40 people for good. A furniture item added later would break phones still on an older version if it is placed on a shared farm (`worldView.ts` reads its size unchecked).
