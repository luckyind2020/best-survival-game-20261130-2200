# Emberwild — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/luckyind2020/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/luckyind2020/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A complete browser survival game, built for the make.fun bounty
**“Make the best survival game”** ($100, free entry).

You wake in a pinewood clearing with nothing but an axe. Gather wood, stone,
berries and fiber by day, raise a campfire and a shelter before dark — and
when night falls, the wolves come out. Eat to keep hunger at bay, mend your
wounds by the fire, and survive three nights to win.

## How to play

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| E | Gather / chop the nearest tree, rock, bush or grass |
| Space | Swing the axe (hurts wolves) |
| 1 / 2 / 3 | Craft campfire / shelter / torch |
| F | Eat a berry (+26 food) |
| G | Eat meat (+34 food) |
| P / Esc | Pause |
| M | Mute |

**Win:** survive to the dawn of day 4. **Lose:** health reaches zero —
torn apart by wolves, or starved.

## The world

- **Day/night cycle** — a 150-second day: dawn, day, dusk, then a dark night
  lit only by your fire, your torch, and the moon.
- **Health + hunger** — hunger drains constantly; at zero it eats your
  health. Berries and wolf meat restore it; a campfire and a shelter heal.
- **Inventory** — wood, stone, berries, fiber, meat, gathered from the
  world and spent on crafting.
- **Gather + build** — chop pines, mine rocks, pick bushes, cut grass;
  craft a campfire (light that wolves will not enter), a shelter (heals
  through the day) and a torch (light that follows you).
- **Threat** — wolves spawn each night, hunt you, and circle outside your
  firelight. Two axe swings drive one off — and leave meat behind.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Node 22 or later, no dependencies, no network requests, no external assets —
every pixel is drawn on a canvas and every sound is synthesized.

## Hand it in

`main.ts` copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the kit's `vendor/makefun-game.ts` library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are deterministic renders of the game's own code:
`?shot=start|play|night|end&seed=1` (see `shots.json`).
