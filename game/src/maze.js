// Maze generation and graph queries. Cells carry a wall bitmask
// (1=N, 2=E, 4=S, 8=W); a recursive backtracker carves a perfect maze,
// then braiding knocks out extra walls so dead ends become escape loops.

import { shuffle } from './random.js';

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, bit: 1, opposite: 4 },
  { name: 'east', dx: 1, dy: 0, bit: 2, opposite: 8 },
  { name: 'south', dx: 0, dy: 1, bit: 4, opposite: 1 },
  { name: 'west', dx: -1, dy: 0, bit: 8, opposite: 2 },
];

export const keyOf = (x, y) => `${x},${y}`;
export const inBounds = (maze, x, y) => x >= 0 && y >= 0 && x < maze.cols && y < maze.rows;

export function generateMaze(cols, rows, rng, braid) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const seen = new Uint8Array(cols * rows);
  const stack = [[0, 0]];
  seen[0] = 1;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = x + d.dx, ny = y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !seen[ny * cols + nx];
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rng() * options.length)];
    const nx = x + d.dx, ny = y + d.dy;
    walls[y * cols + x] &= ~d.bit;
    walls[ny * cols + nx] &= ~d.opposite;
    seen[ny * cols + nx] = 1;
    stack.push([nx, ny]);
  }
  // Braid: open a share of the remaining interior walls to make loops.
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      for (const d of [DIRS[1], DIRS[2]]) {
        const nx = x + d.dx, ny = y + d.dy;
        if (nx >= cols || ny >= rows) continue;
        if ((walls[y * cols + x] & d.bit) && rng() < braid) {
          walls[y * cols + x] &= ~d.bit;
          walls[ny * cols + nx] &= ~d.opposite;
        }
      }
    }
  }
  return { cols, rows, walls };
}

export function openNeighbours(maze, x, y, blocked = null) {
  const out = [];
  const w = maze.walls[y * maze.cols + x];
  for (const d of DIRS) {
    if (w & d.bit) continue;
    const nx = x + d.dx, ny = y + d.dy;
    if (!inBounds(maze, nx, ny)) continue;
    if (blocked && blocked.has(keyOf(nx, ny))) continue;
    out.push({ x: nx, y: ny, dir: d });
  }
  return out;
}

export function canStep(maze, x, y, dir, blocked = null) {
  if (maze.walls[y * maze.cols + x] & dir.bit) return false;
  const nx = x + dir.dx, ny = y + dir.dy;
  return inBounds(maze, nx, ny) && !(blocked && blocked.has(keyOf(nx, ny)));
}

// Breadth-first distances from one cell; -1 where unreachable.
export function distancesFrom(maze, sx, sy, blocked = null) {
  const dist = new Int32Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const n of openNeighbours(maze, x, y, blocked)) {
      if (dist[n.y * maze.cols + n.x] === -1) {
        dist[n.y * maze.cols + n.x] = dist[y * maze.cols + x] + 1;
        queue.push([n.x, n.y]);
      }
    }
  }
  return dist;
}

// Shortest open path between two cells, inclusive of both ends, or null.
export function findPath(maze, sx, sy, tx, ty, blocked = null) {
  if (sx === tx && sy === ty) return [{ x: sx, y: sy }];
  const prev = new Map([[keyOf(sx, sy), null]]);
  const queue = [[sx, sy]];
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const n of openNeighbours(maze, x, y, blocked)) {
      const k = keyOf(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, { x, y });
      if (n.x === tx && n.y === ty) {
        const path = [{ x: tx, y: ty }];
        let cur = prev.get(k);
        while (cur) { path.push(cur); cur = prev.get(keyOf(cur.x, cur.y)); }
        return path.reverse();
      }
      queue.push([n.x, n.y]);
    }
  }
  return null;
}

export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const w = maze.walls[y * maze.cols + x];
      const open = DIRS.filter((d) => !(w & d.bit)).length;
      if (open === 1) out.push({ x, y });
    }
  }
  return out;
}

// Spread `count` points over far-apart dead ends: sort by distance from the
// start, then greedily keep the ones farthest from those already chosen, so
// keys force real detours instead of clustering on one corridor.
export function spreadPoints(maze, rng, count, dist, taken) {
  const candidates = shuffle(rng, deadEnds(maze))
    .filter((c) => !taken.has(keyOf(c.x, c.y)) && dist[c.y * maze.cols + c.x] > 6)
    .sort((a, b) => dist[b.y * maze.cols + b.x] - dist[a.y * maze.cols + a.x]);
  const chosen = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (chosen.every((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) >= 6)) chosen.push(c);
  }
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (!chosen.includes(c)) chosen.push(c);
  }
  return chosen;
}
