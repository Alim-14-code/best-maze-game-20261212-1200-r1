// Screenshot staging (?shot=start|play|action|end&seed=7). Each shot is a
// real run driven through the game's own rules — the bearer actually walks
// corridors, collects keys and charts the atlas — then paused mid-scene,
// so screenshots show genuine game state, never a mock-up.

import { findPath, distancesFrom, keyOf } from './maze.js';
import { arriveAt, leaveCell, collapsedCells, say, chartedPercent } from './world.js';

export const SHOT_LEVELS = { start: 3, play: 2, action: 3, end: 3 };

function walkPath(run, path) {
  if (!path) return;
  for (const cell of path.slice(1)) {
    leaveCell(run, run.player.x, run.player.y, cell.x, cell.y);
    arriveAt(run, cell.x, cell.y);
    if (run.finished) break;
  }
  run.player.px = run.player.x;
  run.player.py = run.player.y;
}

function walkTo(run, target) {
  walkPath(run, findPath(run.maze, run.player.x, run.player.y,
    target.x, target.y, collapsedCells(run)));
}

// Keep charting the nearest uncharted corridor until the atlas is as full
// as the shot wants — the same wandering a player does filling the map.
function exploreUntil(run, fraction, stepCap) {
  const total = run.maze.cols * run.maze.rows;
  while (run.explored.size / total < fraction && run.steps < stepCap && !run.finished) {
    const dist = distancesFrom(run.maze, run.player.x, run.player.y, collapsedCells(run));
    let target = null, best = Infinity;
    for (let y = 0; y < run.maze.rows; y++) {
      for (let x = 0; x < run.maze.cols; x++) {
        if (run.explored.has(keyOf(x, y))) continue;
        if (x === run.exit.x && y === run.exit.y) continue;
        const d = dist[y * run.maze.cols + x];
        if (d > 0 && d < best) { best = d; target = { x, y }; }
      }
    }
    if (!target) break;
    walkTo(run, target);
  }
}

function placeWraith(run, wantedDistance) {
  if (!run.wraith) return;
  const dist = distancesFrom(run.maze, run.player.x, run.player.y, collapsedCells(run));
  let chosen = null;
  for (let y = 0; y < run.maze.rows && !chosen; y++) {
    for (let x = 0; x < run.maze.cols; x++) {
      if (dist[y * run.maze.cols + x] === wantedDistance && run.explored.has(keyOf(x, y))) {
        chosen = { x, y };
        break;
      }
    }
  }
  if (!chosen) chosen = { x: run.exit.x, y: run.exit.y };
  run.wraith.x = chosen.x; run.wraith.y = chosen.y;
  run.wraith.px = chosen.x; run.wraith.py = chosen.y;
  run.wraith.cooldown = 99;
}

function collectKey(run, index) {
  const key = run.keys[index];
  if (key && !key.taken) walkTo(run, key);
}

export function stageShot(run, kind) {
  if (kind === 'play') {
    collectKey(run, 0);
    exploreUntil(run, 0.34, 220);
    run.elapsed = Math.round(run.steps * 0.58);
    placeWraith(run, 7);
    say(run, `Brass key 1 of 3. The atlas is ${chartedPercent(run)}% charted.`);
    run.messageAt = run.elapsed;
    return 'playing';
  }

  if (kind === 'action') {
    collectKey(run, 0); collectKey(run, 1); collectKey(run, 2);
    exploreUntil(run, 0.76, 520);
    // Stop three corridors short of the open gate, wraith closing in.
    const path = findPath(run.maze, run.player.x, run.player.y,
      run.exit.x, run.exit.y, collapsedCells(run));
    if (path && path.length > 4) walkPath(run, path.slice(0, path.length - 3));
    run.elapsed = Math.round(run.steps * 0.55);
    placeWraith(run, 4);
    say(run, 'All brass keys held — the gate chains fall! Run!');
    run.messageAt = run.elapsed;
    return 'playing';
  }

  if (kind === 'end') {
    collectKey(run, 0); collectKey(run, 1); collectKey(run, 2);
    exploreUntil(run, 0.9, 700);
    walkTo(run, run.exit);
    run.elapsed = Math.round(run.steps * 0.52);
    return 'win';
  }

  // start — the cover: a rich mid-run scene, two keys held, atlas half
  // inked, wraith on the chart, gate glowing across the labyrinth.
  collectKey(run, 0);
  collectKey(run, 1);
  exploreUntil(run, 0.55, 620);
  // End the cover scene mid-labyrinth, lantern lit, wraith in sight.
  let centre = null, centreScore = Infinity;
  for (const k of run.explored) {
    const [x, y] = k.split(',').map(Number);
    const score = Math.abs(x - run.maze.cols / 2) + Math.abs(y - run.maze.rows / 2);
    if (score < centreScore) { centreScore = score; centre = { x, y }; }
  }
  if (centre) walkTo(run, centre);
  run.elapsed = Math.round(run.steps * 0.6);
  placeWraith(run, 6);
  say(run, `Two brass keys held — one dead end still hides the last. Atlas ${chartedPercent(run)}% charted.`);
  run.messageAt = run.elapsed;
  return 'playing';
}
