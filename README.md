# Golden Hour Fishing

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/gaoyangjie404/golden-hour-fishing/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/gaoyangjie404/golden-hour-fishing/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

One pier, one rod, one perfect day. **Golden Hour Fishing** is a complete
browser fishing game: charge a cast, watch the bobber, hook on the plunge,
then work the line-tension meter while the fish surges and splashes at the
surface. Eleven original species across three spots (Dawn Pier, Misty Lake,
Coral Cove), a catch log that tallies the day's worth, a tackle shop with rod,
bait and line upgrades, changing weather, a dawn-to-dusk day clock, and a
fully synthesized WebAudio soundscape. Every pixel is drawn with Canvas paths —
no image or audio assets, no network requests, plays offline.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser. Hand the entry in with:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- **Aim** with the mouse — farther casts reach bigger, rarer fish.
- **Hold** mouse or Space to charge the cast, **release** to throw.
- **Click** the instant the bobber plunges to hook the fish.
- **Hold** to reel; keep line tension in the green zone and ease off when
  the fish surges, or the line snaps.
- **Sell** the day's catch in the Shop (`B`) or Log (`L`) for coins, upgrade
  your gear, unlock new spots (`1`/`2`/`3`), and fish before dusk.
- `P` pause · `M` mute · `H` help · `R` next day.

## Layout

- `game/index.html` — the page; `game/src/` — config (species/spots/shop),
  render (all artwork), audio (synthesized SFX), main (game logic and UI).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes the
  dossier with the vendored make.fun library in `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (reeling, title, catch, shop).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
