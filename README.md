# Lantern Atlas

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/Alim-14-code/best-maze-game-20261212-1200-r1/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/Alim-14-code/best-maze-game-20261212-1200-r1/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

You are the cartographer's lantern-bearer, sent to chart a shifting ink
labyrinth. Corridors you walk ink themselves onto your atlas map for good,
so the chart fills in as you explore. Three brass keys hide in dead ends;
only with all three do the chains fall from the glowing EXIT gate. Every
run is timed and counted — and from level 2 the ink wraith hunts you by
the shortest corridor, stealing 10 seconds with every touch.

## How to play

- **Move** with the arrow keys or WASD (hold to keep walking), or **click**
  any charted corridor and the bearer pathfinds there along your atlas.
- **Chart** the maze: explored corridors turn warm parchment in the maze
  and ink into the atlas minimap, which tracks your trail, seen keys, the
  gate and your charted percentage.
- **Gather the 3 brass keys**, then reach the EXIT gate. The gate glows
  from anywhere, but stays chained until every key is held.
- **Mind the hazards**: teal currents shove you one extra cell, cracked
  ink holds once then collapses behind you (no way back), and the wraith
  costs +10s per touch. Wrong turns cost time, steps and shortcuts.
- **Score** rewards charting, keys, a fast time and beating par steps.
  Five named levels grow larger and meaner, then endless deeper charts.

Controls: `H` help · `P` pause · `R` restart · `M` mute · `Enter`/`N`
next level. Sound is fully procedural WebAudio — no audio files.

## Run it

Static files, no build step, no network: serve `game/` with any static
server, or from this repo:

```sh
node serve.ts        # then open http://localhost:8080
```

Hand-in (Node 22): `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`
copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
with the vendored make.fun library.

## Structure

- `game/index.html` — the page and canvas
- `game/src/config.js` — layout, palette, level table
- `game/src/random.js` — seeded deterministic randomness
- `game/src/maze.js` — maze generation, BFS distances and pathfinding
- `game/src/world.js` — run state and rules: keys, hazards, wraith, score
- `game/src/render.js` — maze, gate, keys, wraith and bearer drawing
- `game/src/minimap.js` — the atlas minimap that fills as you explore
- `game/src/hud.js` — title bar, counted stats, overlays (title/help/win)
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — procedural WebAudio sounds
- `game/src/shots.js` — deterministic screenshot staging (`?shot=…&seed=7`)
- `game/src/main.js` — game loop, movement, state machine
- `main.ts` / `serve.ts` — hand-in program and local static server
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — four real renders of the game

Original names, art and sounds; MIT licensed (see `LICENSE`).
