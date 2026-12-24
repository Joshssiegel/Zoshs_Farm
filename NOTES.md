# Notes

## Decisions
- `prototype.html` was missing from the folder and was restored from Josh's "Holiday Fishing" artifact.
- Phaser is pinned to 3.90.x (`~3.90.0`), the latest 3.x; npm's `latest` tag is now Phaser 4.
- Casting lasts 0.5 s; presses during casting and waiting are ignored.
- The bar mini-game is simulated in fixed 1/60 s steps, so it matches the prototype at 60 fps and behaves the same at 30 and 120 Hz. At 120 Hz its marker only moves every other frame.
- `update` simulates at most 0.05 s per call (as the prototype's loop does), so a backgrounded tab does not skip the game.
- Random rarity: one roll, read as common, then uncommon, then rare, for both day and night. Night is read at the moment of the bite, and level when the mini-game starts.
- The save lives under the `localStorage` key `zoshsFarm.save`, version 1. Any invalid or unknown-version data loads as a fresh save (and is overwritten by the next write). The prototype's `holidayFishing` save is not migrated.
- The fishing state does not own the save: it takes the save in and returns it, so later activities can share it.
- The pond is drawn with `fillRect` into a 90x160 canvas texture, as the prototype does. CSS scales the canvas; the DOM HUD and messages fill the same box, so they stay aligned. Phaser's own input, audio and scale manager are not used.
- The stage is the largest 9:16 box in the safe area with a whole number of device pixels per grid pixel, so there can be a thin border around it.
- Taps anywhere on the screen count, including the border around the pond, for one-thumb play.
- Overlay text scales with the stage (11px to 17px) and sits a little lower than in the prototype, so a two-line message does not cover the meters on a 360x640 phone.
