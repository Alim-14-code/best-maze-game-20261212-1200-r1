// World state for one run: the maze, the lantern-bearer, keys, hazards,
// the ink wraith, and everything the run counts (time, steps, charted %).
// Pure state + rules; rendering and input live in their own files.

import { levelSpec, WRAITH_PENALTY_S, KEY_BONUS, EXPLORE_BONUS } from './config.js';
import { mulberry32, shuffle } from './random.js';
import { generateMaze, distancesFrom, spreadPoints, keyOf, DIRS, canStep, findPath } from './maze.js';

export function createRun(level, seed) {
  const spec = levelSpec(level);
  const rng = mulberry32(seed * 7919 + level * 104729);
  const maze = generateMaze(spec.cols, spec.rows, rng, spec.braid);
  const start = { x: 0, y: spec.rows - 1 };
  const dist = distancesFrom(maze, start.x, start.y);

  // Exit: the farthest cell from the start, so the gate is always earned.
  let exit = start, best = -1;
  for (let y = 0; y < spec.rows; y++) {
    for (let x = 0; x < spec.cols; x++) {
      const d = dist[y * spec.cols + x];
      if (d > best) { best = d; exit = { x, y }; }
    }
  }

  const taken = new Set([keyOf(start.x, start.y), keyOf(exit.x, exit.y)]);
  const keys = spreadPoints(maze, rng, spec.keys, dist, taken)
    .map((p, i) => ({ ...p, id: i, taken: false }));
  keys.forEach((k) => taken.add(keyOf(k.x, k.y)));

  // Hazards sit on ordinary corridors, never on the start, exit or a key.
  const corridor = [];
  for (let y = 0; y < spec.rows; y++) {
    for (let x = 0; x < spec.cols; x++) {
      if (!taken.has(keyOf(x, y)) && dist[y * spec.cols + x] > 4) corridor.push({ x, y });
    }
  }
  const shuffled = shuffle(rng, corridor);
  const currents = new Map();
  for (const c of shuffled.slice(0, spec.currents)) {
    const open = DIRS.filter((d) => canStep(maze, c.x, c.y, d));
    if (open.length) currents.set(keyOf(c.x, c.y), open[Math.floor(rng() * open.length)]);
  }
  const crumbles = new Map(); // key -> 0 sound, 1 cracked, 2 collapsed
  for (const c of shuffled.slice(spec.currents, spec.currents + spec.crumbles)) {
    crumbles.set(keyOf(c.x, c.y), 0);
  }

  const run = {
    level, spec, seed, maze, start, exit, keys, currents, crumbles,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, facing: 'east' },
    wraith: spec.wraithSpeed > 0
      ? { x: exit.x, y: exit.y, px: exit.x, py: exit.y, cooldown: 6 }
      : null,
    explored: new Set(),
    trail: [],
    steps: 0,
    elapsed: 0,
    penalty: 0,
    keysHeld: 0,
    score: 0,
    message: '',
    messageAt: -99,
    flash: 0,
    finished: false,
    parSteps: best + keys.length * 28 + spec.cols * 2,
  };
  revealAround(run, start.x, start.y);
  return run;
}

// Lantern light charts the cell you stand on and every corridor mouth you
// can see into; the atlas fills permanently, cell by cell.
export function revealAround(run, x, y) {
  let fresh = 0;
  const mark = (cx, cy) => {
    const k = keyOf(cx, cy);
    if (!run.explored.has(k)) { run.explored.add(k); fresh++; }
  };
  mark(x, y);
  const w = run.maze.walls[y * run.maze.cols + x];
  for (const d of DIRS) if (!(w & d.bit)) mark(x + d.dx, y + d.dy);
  run.score += fresh * EXPLORE_BONUS;
  return fresh;
}

export function collapsedCells(run) {
  const blocked = new Set();
  for (const [k, state] of run.crumbles) if (state === 2) blocked.add(k);
  return blocked;
}

export function say(run, text) {
  run.message = text;
  run.messageAt = run.elapsed;
}

// Apply everything that happens when the bearer arrives on a cell.
// Returns an event name the caller turns into sound / overlays.
export function arriveAt(run, x, y) {
  run.player.x = x; run.player.y = y;
  run.steps++;
  run.trail.push({ x, y });
  if (run.trail.length > 900) run.trail.shift();
  revealAround(run, x, y);

  const key = run.keys.find((k) => !k.taken && k.x === x && k.y === y);
  if (key) {
    key.taken = true;
    run.keysHeld++;
    run.score += KEY_BONUS;
    say(run, run.keysHeld >= run.keys.length
      ? 'All brass keys held — the gate chains fall!'
      : `Brass key ${run.keysHeld} of ${run.keys.length}. The gate still holds.`);
    return 'key';
  }

  const ck = keyOf(x, y);
  if (run.crumbles.has(ck)) {
    const state = run.crumbles.get(ck);
    if (state === 0) { run.crumbles.set(ck, 1); say(run, 'The ink cracks underfoot — it will not hold twice.'); return 'crack'; }
  }

  if (x === run.exit.x && y === run.exit.y) {
    if (run.keysHeld >= run.keys.length) { run.finished = true; return 'win'; }
    say(run, `The gate is chained. ${run.keys.length - run.keysHeld} brass key(s) still out there.`);
    return 'locked';
  }
  return 'step';
}

// Leaving a cracked tile collapses it: the way back is gone, so a wrong
// turn over crumbling ink costs you the shortcut home. Fairness guard: a
// tile never collapses if that would seal off the gate or a brass key the
// bearer still needs — it stays cracked and groaning instead.
export function leaveCell(run, x, y, nx, ny) {
  const ck = keyOf(x, y);
  if (run.crumbles.get(ck) !== 1) return null;
  const blocked = collapsedCells(run);
  blocked.add(ck);
  const goals = [run.exit, ...run.keys.filter((k) => !k.taken)];
  const sealed = goals.some((goal) =>
    !(goal.x === nx && goal.y === ny) &&
    !findPath(run.maze, nx, ny, goal.x, goal.y, blocked));
  if (sealed) return null;
  run.crumbles.set(ck, 2);
  say(run, 'Crumbling ink collapses behind you!');
  return 'collapse';
}

export function wraithTouch(run) {
  run.penalty += WRAITH_PENALTY_S;
  run.flash = 1;
  say(run, `The ink wraith brushes past — +${WRAITH_PENALTY_S}s on the clock!`);
  if (run.wraith) {
    run.wraith.x = run.exit.x; run.wraith.y = run.exit.y;
    run.wraith.px = run.exit.x; run.wraith.py = run.exit.y;
    run.wraith.cooldown = 8;
  }
}

export function chartedPercent(run) {
  return Math.round((100 * run.explored.size) / (run.maze.cols * run.maze.rows));
}

export function finalScore(run) {
  const timeBonus = Math.max(0, 900 - Math.floor(run.elapsed + run.penalty) * 2);
  const stepBonus = Math.max(0, (run.parSteps - run.steps) * 3);
  const chartBonus = chartedPercent(run) * 5;
  return {
    base: run.score,
    timeBonus, stepBonus, chartBonus,
    total: run.score + timeBonus + stepBonus + chartBonus,
    stars: run.steps <= run.parSteps ? 3
      : (run.steps <= run.parSteps * 1.6 || chartedPercent(run) >= 80) ? 2 : 1,
  };
}
