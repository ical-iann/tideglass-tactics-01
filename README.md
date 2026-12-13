# Tideglass Banner — Turn-Based Tactics

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ical-iann/tideglass-tactics-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/ical-iann/tideglass-tactics-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

**Tideglass Banner** is an original turn-based tactics game for the
[make.fun best turn-based tactics game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600):
five heroes — Warden, Longbow, Tidecaller, Mender and Skimmer — fight across
drowning salt flats in a 3-mission campaign against Mud Brutes, Bog Spitters,
Salt Hexers, Fen Wraiths and the Drowned King.

## How it plays

- **Grid tactics**: 12×8 maps, blue move ranges (terrain costs), red weapon
  ranges, and a live damage forecast (cover, flanking, hill bonus, counter,
  lethal warning) before you commit.
- **Terrain that matters**: reedwood cover (+2 DEF), glass hills (+2 DMG,
  +1 range), tidewater and bridges that funnel the fight, healing shrines,
  basalt rock that breaks line of sight.
- **Abilities that combine**: Shield Slam shoves foes into walls to stun,
  Pinning Shot roots, Surge Nova blasts 3×3, Second Dawn heals and cleanses,
  Twin Fangs rewards flanking.
- **Enemy AI** that focus-fires the wounded and the healer, takes cover and
  high ground, and advances when it cannot attack.
- Turn-order strip, battle log, synthesized sound, keyboard (Space end turn,
  A ability, Tab cycle hero, M mute) and mouse.

## Run it

Static files, no build step, no network: serve `game/` with any static
server (or `node serve.ts`) and open it in a desktop browser.
`node main.ts` hands the game in: it copies `game/` and `screenshots/` to
`/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.

## Source layout

- `game/src/data.js` — classes, terrain, missions
- `game/src/board.js` — movement ranges, paths, line of sight
- `game/src/ai.js` — damage forecast and the enemy brain
- `game/src/render.js` — canvas terrain, unit silhouettes, HUD, screens
- `game/src/audio.js` — synthesized WebAudio sound kit
- `game/src/main.js` — state, input, combat, turns, screenshot poses

MIT licensed. All names, art and maps are original.
