// Lantern Atlas — entry point. Owns the game loop and state machine
// (title / playing / help / pause / win), smooth cell-to-cell movement,
// the wraith's hunt, particles, and wiring between input, world and HUD.

import { VIEW, STEP_MS } from './config.js';
import { DIRS, canStep, findPath, openNeighbours, keyOf } from './maze.js';
import { createRun, arriveAt, leaveCell, collapsedCells, wraithTouch, say } from './world.js';
import { drawMaze, cellAtPoint } from './render.js';
import { drawTopBar, drawSidebar, drawControlsHint, drawTitle, drawHelp, drawPause, drawWin } from './hud.js';
import { createInput } from './input.js';
import { sfx, toggleMute } from './audio.js';
import { stageShot, SHOT_LEVELS } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const baseSeed = Number(params.get('seed')) || 7;

let level = SHOT_LEVELS[shot] || Number(params.get('level')) || 1;
let run = createRun(level, baseSeed + level * 131);
let state = 'title';
if (shot) state = stageShot(run, shot);

let tween = null;          // { fx, fy, tx, ty, t, dir }
let queuedDirs = [];
let queuedPath = [];
let bumpAt = 0;
let particles = [];
let buttons = [];
let hoverId = null;
let hoverCell = null;
let pathPreview = null;
let wraithTimer = 0;
let lastFrame = performance.now();

function announce(text) { status.textContent = text; }

function startLevel(nextLevel) {
  level = nextLevel;
  run = createRun(level, baseSeed + level * 131 + Math.floor(Math.random() * 0));
  tween = null;
  queuedDirs = [];
  queuedPath = [];
  particles = [];
  wraithTimer = 0;
  state = 'playing';
  say(run, `Level ${level}: ${run.spec.name}. Find 3 brass keys, then the EXIT gate.`);
  announce(`Level ${level}. Find three brass keys, then escape through the gate.`);
}

function spawnParticles(x, y, color, count, size = 0.09) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x + (Math.random() - 0.5) * 0.7,
      y: y + (Math.random() - 0.5) * 0.7,
      vx: (Math.random() - 0.5) * 1.6,
      vy: -Math.random() * 1.8 - 0.4,
      age: 0, life: 0.55 + Math.random() * 0.5,
      size, color,
    });
  }
}

function tryStep(dir) {
  if (tween || state !== 'playing') { queuedDirs.push(dir); return; }
  const { x, y } = run.player;
  run.player.facing = dir.name;
  if (!canStep(run.maze, x, y, dir, collapsedCells(run))) {
    bumpAt = performance.now();
    sfx.bump();
    // A wall you can feel: name the dead end before it wastes the run.
    if (openNeighbours(run.maze, x, y, collapsedCells(run)).length <= 1) {
      say(run, 'Dead end — the ink closes in. Backtrack along your trail.');
    }
    return;
  }
  const event = leaveCell(run, x, y, x + dir.dx, y + dir.dy);
  if (event === 'collapse') {
    sfx.collapse();
    spawnParticles(x, y, 'rgba(60,45,30,A)', 14, 0.12);
  }
  tween = { fx: x, fy: y, tx: x + dir.dx, ty: y + dir.dy, t: 0, dir };
}

function finishStep() {
  const { tx, ty } = tween;
  tween = null;
  run.player.px = tx; run.player.py = ty;
  const event = arriveAt(run, tx, ty);
  spawnParticles(tx, ty, 'rgba(255,220,150,A)', 3, 0.05);

  if (event === 'key') {
    sfx.key();
    spawnParticles(tx, ty, 'rgba(255,190,60,A)', 26, 0.11);
    announce(`Brass key ${run.keysHeld} of ${run.keys.length}.`);
  } else if (event === 'crack') {
    sfx.crack();
  } else if (event === 'locked') {
    sfx.locked();
  } else if (event === 'win') {
    sfx.win();
    spawnParticles(tx, ty, 'rgba(255,210,90,A)', 60, 0.13);
    spawnParticles(tx, ty, 'rgba(127,200,188,A)', 40, 0.1);
    state = 'win';
    announce('Gate reached. Level complete.');
    return;
  } else {
    sfx.step();
    const open = openNeighbours(run.maze, tx, ty, collapsedCells(run)).length;
    const onKey = run.keys.some((k) => k.x === tx && k.y === ty);
    if (open <= 1 && !onKey && !(tx === run.exit.x && ty === run.exit.y)) {
      say(run, 'Dead end. Your ink trail on the atlas shows the way back.');
    }
  }

  // Currents shove the bearer one extra cell, like it or not.
  const current = run.currents.get(keyOf(tx, ty));
  if (current && canStep(run.maze, tx, ty, current, collapsedCells(run))) {
    say(run, 'A current catches your cloak and shoves you onward!');
    sfx.current();
    queuedDirs.unshift(current);
  }

  checkWraithTouch();
  drainQueue();
}

function drainQueue() {
  if (tween || state !== 'playing') return;
  if (queuedPath.length) {
    const next = queuedPath[0];
    const dir = DIRS.find((d) => run.player.x + d.dx === next.x && run.player.y + d.dy === next.y);
    queuedPath.shift();
    if (dir) { tryStep(dir); return; }
    queuedPath = [];
  }
  const held = input.heldDirection();
  if (queuedDirs.length) tryStep(queuedDirs.shift());
  else if (held) tryStep(held);
}

function checkWraithTouch() {
  if (!run.wraith || run.wraith.cooldown > 0) return;
  if (run.wraith.x === run.player.x && run.wraith.y === run.player.y) {
    sfx.wraith();
    spawnParticles(run.player.x, run.player.y, 'rgba(255,100,80,A)', 30, 0.12);
    wraithTouch(run);
    announce('The ink wraith touched you. Ten seconds added.');
  }
}

function updateWraith(dt) {
  const w = run.wraith;
  if (!w || state !== 'playing') return;
  if (w.cooldown > 0) { w.cooldown -= dt; return; }
  // Smooth glide toward its current cell.
  w.px += (w.x - w.px) * Math.min(1, dt * 7);
  w.py += (w.y - w.py) * Math.min(1, dt * 7);
  wraithTimer -= dt;
  if (wraithTimer > 0) return;
  wraithTimer = 1 / Math.max(0.2, run.spec.wraithSpeed);
  const path = findPath(run.maze, w.x, w.y, run.player.x, run.player.y, collapsedCells(run));
  if (path && path.length > 1) {
    w.x = path[1].x; w.y = path[1].y;
    checkWraithTouch();
  }
}

function update(dt, now) {
  if (state === 'playing' && !shot) run.elapsed += dt;
  if (run.flash > 0) run.flash = Math.max(0, run.flash - dt * 1.6);

  if (tween) {
    tween.t += (dt * 1000) / STEP_MS;
    const k = Math.min(1, tween.t);
    const ease = 1 - (1 - k) * (1 - k);
    run.player.px = tween.fx + (tween.tx - tween.fx) * ease;
    run.player.py = tween.fy + (tween.ty - tween.fy) * ease;
    if (k >= 1) finishStep();
  } else if (state === 'playing') {
    drainQueue();
  }

  updateWraith(dt);
  for (const p of particles) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += dt * 1.2;
  }
  particles = particles.filter((p) => p.age < p.life);
  void now;
}

function draw(now) {
  const scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b1620';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale,
    (canvas.width - VIEW.width * scale) / 2, (canvas.height - VIEW.height * scale) / 2);

  // A small shake when the bearer bumps a wall.
  const sinceBump = now - bumpAt;
  if (sinceBump < 140) ctx.translate(Math.sin(sinceBump / 18) * 2.2, 0);

  drawMaze(ctx, run, now, { particles, pathPreview });
  drawTopBar(ctx, run, state);
  buttons = drawSidebar(ctx, run, now, hoverId);
  drawControlsHint(ctx);

  if (state === 'title') drawTitle(ctx, run, now);
  else if (state === 'help') drawHelp(ctx);
  else if (state === 'paused') drawPause(ctx);
  else if (state === 'win') drawWin(ctx, run, now);
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
}
window.addEventListener('resize', resize);
resize();

function confirm() {
  if (state === 'title') { sfx.click(); state = 'playing'; say(run, 'Find 3 brass keys, then escape through the EXIT gate.'); }
  else if (state === 'help' || state === 'paused') state = 'playing';
  else if (state === 'win') startLevel(level + 1);
}

const input = createInput(canvas, {
  onDirection(dir) {
    if (state === 'playing') {
      queuedPath = [];
      tryStep(dir);
    }
  },
  onAction(action) {
    if (action === 'confirm' || action === 'next') {
      if (action === 'next' && state === 'playing') return;
      confirm();
    } else if (action === 'help') {
      state = state === 'help' ? 'playing' : 'help';
    } else if (action === 'pause') {
      if (state === 'playing') state = 'paused';
      else if (state === 'paused') state = 'playing';
    } else if (action === 'restart') {
      if (state !== 'title') startLevel(level);
    } else if (action === 'mute') {
      toggleMute();
    } else if (action === 'escape') {
      if (state === 'help' || state === 'paused') state = 'playing';
    }
  },
  onClick(x, y) {
    const button = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (button) {
      sfx.click();
      if (button.id === 'help') state = state === 'help' ? 'playing' : 'help';
      else if (button.id === 'pause') state = state === 'paused' ? 'playing' : 'paused';
      else if (button.id === 'restart') startLevel(level);
      else if (button.id === 'mute') toggleMute();
      return;
    }
    if (state !== 'playing') { confirm(); return; }
    const cell = cellAtPoint(run, x, y);
    if (!cell) return;
    // Click-to-walk only over charted ground: the atlas is your map.
    if (!run.explored.has(keyOf(cell.x, cell.y))) {
      say(run, 'That corridor is uncharted — walk there to ink it in first.');
      return;
    }
    const path = findPath(run.maze, run.player.x, run.player.y, cell.x, cell.y, collapsedCells(run));
    if (path && path.length > 1) {
      queuedPath = path.slice(1);
      queuedDirs = [];
      drainQueue();
    }
  },
  onHover(x, y) {
    const button = buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    hoverId = button ? button.id : null;
    hoverCell = state === 'playing' ? cellAtPoint(run, x, y) : null;
    pathPreview = null;
    if (hoverCell && run.explored.has(keyOf(hoverCell.x, hoverCell.y))) {
      pathPreview = findPath(run.maze, run.player.x, run.player.y,
        hoverCell.x, hoverCell.y, collapsedCells(run));
    }
  },
});

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  update(dt, now);
  draw(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
