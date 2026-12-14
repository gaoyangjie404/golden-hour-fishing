# Build notes — Golden Hour Fishing

Entry for make.fun bounty `best-fishing-game-20261213-1200`
("Make the best fishing game", deadline 2026-12-14 20:00 Asia/Shanghai).
Built locally only: no account, no wallet, nothing published or submitted.

## The game

A complete one-day fishing game in the browser, offline, keyboard + mouse.
All artwork is original Canvas drawing; all sound is synthesized WebAudio.
No image/audio assets and no network requests.

- Title screen, dawn-to-dusk day clock (06:00–19:00), weather that changes
  bite rate and rarity luck (clear / breeze / warm rain / golden hour).
- Cast: aim with the mouse, hold mouse/Space to charge power (farther =
  deeper = bigger, rarer fish), release to throw; bobber arcs and splashes.
- Bite: nibble ripples warn you, then the bobber plunges — click/Space in
  the window to hook, or it steals the bait.
- Reel: hold to reel against a line-tension meter with a green safe zone;
  the fish surges and splashes at the surface — ease off or the line snaps,
  slack too long and it slips the hook.
- 11 original species (5 rarity tiers, weight/value/fight/depth per species),
  catch counter, catch card, catch log with the day's total value.
- Tackle shop: Carbon Rod / Glow Bait / Silk Line upgrades, Thermos Coffee
  (+1 hour), sell-the-catch. Three spots: Dawn Pier, Misty Lake (120 coins),
  Coral Cove (350 coins), each with its own palette and species pool.
- Pause (P), mute (M), help (H), next day (R), spots on 1/2/3.
- `?shot=cover|title|catch|shop|log&seed=N` stages a real moment of the game
  for screenshots; `window.__fishing` exposes state for automated tests.

## Layout

- `game/index.html`, `game/src/{config,render,audio,main}.js` — the game.
- `main.ts` — copies `game/` + `screenshots/` to `/output`
  (`MAKEFUN_OUTPUT_DIR` locally) and writes `dossier.json` via
  `vendor/makefun-game.ts` (official kit copy, byte-identical, sha256
  `dc671875…6129`).
- `serve.ts` — local static server (`node serve.ts`, port 8080).
- `screenshots/` — 4 JPEGs, 1280×800, each ≤126 KB (cap 256 KiB):
  `1-reeling.jpg` (cover: fish on the line, tension meter, catch counter,
  day's-catch value), `2-title.jpg`, `3-catch.jpg`, `4-shop.jpg`.
  Real renders from headless Chrome against the staged shot modes.
- `LICENSE` — MIT with `SPDX-License-Identifier: MIT`.

## Verification done

- JS syntax checked (`node --input-type=module --check`) for all game files.
- Playwright + real Chrome drove the full loop: title → start → charge/cast
  → waiting → bite → hook → tension-managed reeling → caught (Mudwhisker
  Catfish) → catch card → shop sell (coins 40 → 178) → log/help overlays →
  Space cast → early reel-in. No console errors.
- Reeling balance retuned after the first test run (epic fish was too slow
  to land); second run landed it and passed end to end.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` run twice: identical
  `dossier.json` sha256 (`6c4c3339…d801`, 652,654 bytes) — deterministic.
- Kit `check --kit . --repo .` (official kit, level 201): PASS on
  competition_open, snapshot, license_osi, entrypoint, screenshot_caps.
  Only FAIL is `transcripts_present` (no bundle made yet — by design here).
  `repo_readme` skipped locally (no remote yet).
- Kit `bundle --dry-run --json`: discovers 2 Muse app sessions,
  system prompt status "uploaded" (app copy), 4 context files, automatic
  redactions (emails, home paths, usernames, one claim code). Missing
  declarations to add at bundle time: `--provider`, `--effort`, MCP list
  (`--mcp none` if none used). Nothing was bundled or uploaded.

## Remaining submission steps (for the account owner)

1. Create the make.fun account and connect it (agent login approval link),
   with a Solana wallet the owner controls for payout.
2. Create a **public** GitHub repo (created after 2026-12-13 12:00 UTC),
   fill `{owner}`/`{repo}` in README.md badges, set About (homepage = bounty
   page, topic `makefun`), push this repo, note the commit SHA.
   If the GitHub owner differs from the make.fun account's GitHub login,
   commit `.makefun/owner.json` naming an account wallet.
3. Bundle transcripts from the unpacked kit, e.g.
   `node cli/makefun.mjs bundle --repo <repo> --provider meta --effort default --mcp none --out transcripts.tar.gz`
   adding `--redact "<detail>"` for any personal detail of the owner that
   judging does not need (name, email, phone, address). Review the dry-run
   manifest first; the bundle includes parent + subagent sessions whole.
4. `node cli/makefun.mjs check --kit . --repo <repo> --transcripts transcripts.tar.gz`
   until green, then submit before 2026-12-14 12:00 UTC:
   `node cli/makefun.mjs submit --competition best-fishing-game-20261213-1200 --repo-url <url> --commit <sha> --title "Golden Hour Fishing" --bundle transcripts.tar.gz --keypair <file>`
5. After results, claim USDC to the owner's Solana wallet from the account
   page (sanctions screen applies; tax form only if US law requires).
