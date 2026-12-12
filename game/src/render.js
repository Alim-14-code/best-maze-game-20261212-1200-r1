// Maze rendering: ink-stone walls, parchment corridors that warm up as the
// lantern charts them, a glowing chained gate, brass keys, currents,
// crumbling ink, the wraith and the lantern-bearer. All canvas-drawn.

import { MAZE_BOX, PALETTE } from './config.js';
import { hash2 } from './random.js';
import { keyOf } from './maze.js';
import { roundRect } from './minimap.js';

export function mazeGeometry(run) {
  const cell = Math.min(MAZE_BOX.w / run.maze.cols, MAZE_BOX.h / run.maze.rows);
  return {
    cell,
    ox: MAZE_BOX.x + (MAZE_BOX.w - cell * run.maze.cols) / 2,
    oy: MAZE_BOX.y + (MAZE_BOX.h - cell * run.maze.rows) / 2,
  };
}

export function cellAtPoint(run, px, py) {
  const g = mazeGeometry(run);
  const x = Math.floor((px - g.ox) / g.cell);
  const y = Math.floor((py - g.oy) / g.cell);
  if (x < 0 || y < 0 || x >= run.maze.cols || y >= run.maze.rows) return null;
  return { x, y };
}

export function drawMaze(ctx, run, now, fx) {
  const g = mazeGeometry(run);
  const { maze } = run;
  ctx.save();

  // Board frame.
  ctx.fillStyle = '#0e2231';
  roundRect(ctx, MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12, 14);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  drawFloors(ctx, run, g);
  drawTrail(ctx, run, g);
  drawHazards(ctx, run, g, now);
  drawExitGate(ctx, run, g, now);
  drawKeys(ctx, run, g, now);
  drawWalls(ctx, run, g);
  drawExitLabel(ctx, run, g);
  if (fx.pathPreview && fx.pathPreview.length > 1) drawPathPreview(ctx, g, fx.pathPreview, now);
  if (run.wraith) drawWraith(ctx, run, g, now);
  drawBearer(ctx, run, g, now);
  drawParticles(ctx, g, fx.particles);
  drawLanternGlow(ctx, run, g, now);

  if (run.flash > 0) {
    ctx.fillStyle = `rgba(255,80,60,${(run.flash * 0.22).toFixed(3)})`;
    ctx.fillRect(MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12);
  }
  ctx.restore();
  return g;
}

function drawFloors(ctx, run, g) {
  const { maze } = run;
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const explored = run.explored.has(keyOf(x, y));
      const jitter = hash2(x, y, run.seed);
      if (explored) {
        // Warm parchment, gently varied like hand-laid paper tiles.
        ctx.fillStyle = jitter > 0.5 ? '#ecd9a4' : '#e3cd8f';
      } else {
        // Uncharted corridors stay visible but cold and dim, so the maze
        // reads at a glance while charted ground clearly fills in.
        ctx.fillStyle = jitter > 0.5 ? '#274b5e' : '#224355';
      }
      ctx.fillRect(g.ox + x * g.cell, g.oy + y * g.cell, g.cell + 0.5, g.cell + 0.5);
      if (explored && jitter > 0.82) {
        ctx.fillStyle = 'rgba(150,115,60,0.35)';
        ctx.beginPath();
        ctx.arc(g.ox + (x + 0.3 + jitter * 0.4) * g.cell, g.oy + (y + 0.65) * g.cell, g.cell * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawTrail(ctx, run, g) {
  ctx.fillStyle = 'rgba(31,122,114,0.4)';
  const seen = new Set();
  for (const t of run.trail) {
    const k = keyOf(t.x, t.y);
    if (seen.has(k)) continue;
    seen.add(k);
    ctx.beginPath();
    ctx.arc(g.ox + (t.x + 0.5) * g.cell, g.oy + (t.y + 0.5) * g.cell, g.cell * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHazards(ctx, run, g, now) {
  // Currents: teal chevrons flowing in the shove direction.
  for (const [k, dir] of run.currents) {
    const [x, y] = k.split(',').map(Number);
    const cx = g.ox + (x + 0.5) * g.cell, cy = g.oy + (y + 0.5) * g.cell;
    const flow = ((now / 420) % 1) * g.cell * 0.3;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.atan2(dir.dy, dir.dx));
    ctx.strokeStyle = 'rgba(20,140,150,0.95)';
    ctx.lineWidth = Math.max(2, g.cell * 0.09);
    ctx.lineCap = 'round';
    for (const off of [-0.22, 0.08]) {
      const bx = (off * g.cell) + flow - g.cell * 0.15;
      ctx.beginPath();
      ctx.moveTo(bx - g.cell * 0.14, -g.cell * 0.2);
      ctx.lineTo(bx + g.cell * 0.1, 0);
      ctx.lineTo(bx - g.cell * 0.14, g.cell * 0.2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Crumbling ink: cracked parchment, then a collapsed black hole.
  for (const [k, state] of run.crumbles) {
    if (state === 0) continue;
    const [x, y] = k.split(',').map(Number);
    const px = g.ox + x * g.cell, py = g.oy + y * g.cell;
    if (state === 2) {
      ctx.fillStyle = '#060d13';
      ctx.fillRect(px + 1, py + 1, g.cell - 2, g.cell - 2);
      ctx.strokeStyle = 'rgba(255,180,58,0.5)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px + 2, py + 2, g.cell - 4, g.cell - 4);
    } else {
      ctx.strokeStyle = 'rgba(70,45,20,0.9)';
      ctx.lineWidth = Math.max(1.4, g.cell * 0.05);
      ctx.beginPath();
      ctx.moveTo(px + g.cell * 0.15, py + g.cell * 0.2);
      ctx.lineTo(px + g.cell * 0.45, py + g.cell * 0.5);
      ctx.lineTo(px + g.cell * 0.3, py + g.cell * 0.85);
      ctx.moveTo(px + g.cell * 0.45, py + g.cell * 0.5);
      ctx.lineTo(px + g.cell * 0.85, py + g.cell * 0.35);
      ctx.moveTo(px + g.cell * 0.45, py + g.cell * 0.5);
      ctx.lineTo(px + g.cell * 0.8, py + g.cell * 0.8);
      ctx.stroke();
    }
  }
}

function drawExitGate(ctx, run, g, now) {
  const unlocked = run.keysHeld >= run.keys.length;
  const cx = g.ox + (run.exit.x + 0.5) * g.cell;
  const cy = g.oy + (run.exit.y + 0.5) * g.cell;
  const r = g.cell * 0.46;
  const pulse = 0.75 + Math.sin(now / 300) * 0.25;

  // Beacon of light so the way out is findable from anywhere.
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, g.cell * 2.4);
  glow.addColorStop(0, `rgba(255,190,70,${0.55 * pulse})`);
  glow.addColorStop(1, 'rgba(255,190,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - g.cell * 2.4, cy - g.cell * 2.4, g.cell * 4.8, g.cell * 4.8);

  // Stone arch with a bright doorway.
  ctx.fillStyle = unlocked ? '#ffe9a8' : '#f5c65c';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.72, cy + r);
  ctx.lineTo(cx - r * 0.72, cy - r * 0.25);
  ctx.arc(cx, cy - r * 0.25, r * 0.72, Math.PI, 0);
  ctx.lineTo(cx + r * 0.72, cy + r);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#8a5a00';
  ctx.lineWidth = Math.max(2, g.cell * 0.08);
  ctx.stroke();
  ctx.fillStyle = unlocked ? '#fff8dc' : '#c98f1f';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.42, cy + r);
  ctx.lineTo(cx - r * 0.42, cy - r * 0.2);
  ctx.arc(cx, cy - r * 0.2, r * 0.42, Math.PI, 0);
  ctx.lineTo(cx + r * 0.42, cy + r);
  ctx.closePath();
  ctx.fill();

  if (!unlocked) {
    // Chains across the doorway until every brass key is held.
    ctx.strokeStyle = '#3d4a52';
    ctx.lineWidth = Math.max(2.4, g.cell * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.7, cy - r * 0.35); ctx.lineTo(cx + r * 0.7, cy + r * 0.45);
    ctx.moveTo(cx + r * 0.7, cy - r * 0.35); ctx.lineTo(cx - r * 0.7, cy + r * 0.45);
    ctx.stroke();
    ctx.fillStyle = '#54666f';
    ctx.beginPath();
    ctx.arc(cx, cy + r * 0.05, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

}

// EXIT label on a small brass plaque above the arch, drawn after the walls
// so the way out is never hidden behind ink-stone.
function drawExitLabel(ctx, run, g) {
  const unlocked = run.keysHeld >= run.keys.length;
  const cx = g.ox + (run.exit.x + 0.5) * g.cell;
  const cy = g.oy + (run.exit.y + 0.5) * g.cell;
  const r = g.cell * 0.46;
  const label = unlocked ? 'EXIT — OPEN' : 'EXIT';
  ctx.font = `bold ${Math.max(11, g.cell * 0.42)}px Georgia, serif`;
  const w = ctx.measureText(label).width + 14;
  const ly = Math.max(g.oy + 4, cy - r - Math.max(11, g.cell * 0.42) - 10);
  const lx = Math.min(Math.max(cx, g.ox + w / 2 + 2), g.ox + run.maze.cols * g.cell - w / 2 - 2);
  ctx.fillStyle = 'rgba(60,38,4,0.92)';
  roundRect(ctx, lx - w / 2, ly, w, Math.max(16, g.cell * 0.55), 5);
  ctx.fill();
  ctx.fillStyle = PALETTE.amberHot;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, lx, ly + Math.max(16, g.cell * 0.55) / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

export function drawBrassKey(ctx, cx, cy, size, angle = -0.6) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = '#a8741a';
  ctx.fillStyle = PALETTE.amber;
  ctx.lineWidth = size * 0.16;
  ctx.beginPath();
  ctx.arc(-size * 0.34, 0, size * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 0.08, 0);
  ctx.lineTo(size * 0.62, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(size * 0.38, 0); ctx.lineTo(size * 0.38, size * 0.3);
  ctx.moveTo(size * 0.6, 0); ctx.lineTo(size * 0.6, size * 0.38);
  ctx.stroke();
  ctx.restore();
}

function drawKeys(ctx, run, g, now) {
  for (const k of run.keys) {
    if (k.taken) continue;
    const cx = g.ox + (k.x + 0.5) * g.cell;
    const cy = g.oy + (k.y + 0.5) * g.cell + Math.sin(now / 350 + k.id * 2) * g.cell * 0.05;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, g.cell * 0.85);
    glow.addColorStop(0, 'rgba(255,200,80,0.65)');
    glow.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - g.cell, cy - g.cell, g.cell * 2, g.cell * 2);
    drawBrassKey(ctx, cx, cy, g.cell * 0.52);
  }
}

function drawWalls(ctx, run, g) {
  const { maze } = run;
  const segments = [];
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const w = maze.walls[y * maze.cols + x];
      const px = g.ox + x * g.cell, py = g.oy + y * g.cell;
      if (w & 1) segments.push([px, py, px + g.cell, py]);
      if (w & 8) segments.push([px, py, px, py + g.cell]);
      if (y === maze.rows - 1 && (w & 4)) segments.push([px, py + g.cell, px + g.cell, py + g.cell]);
      if (x === maze.cols - 1 && (w & 2)) segments.push([px + g.cell, py, px + g.cell, py + g.cell]);
    }
  }
  const trace = () => {
    ctx.beginPath();
    for (const [x1, y1, x2, y2] of segments) { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
  };
  ctx.lineCap = 'round';
  // Shadow pass, body pass, then a teal-lit top edge: walls read as raised
  // ink-stone hedges against both parchment and uncharted floors.
  ctx.strokeStyle = 'rgba(4,10,16,0.55)';
  ctx.lineWidth = g.cell * 0.4;
  ctx.save(); ctx.translate(2, 3); trace(); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = g.cell * 0.36;
  trace(); ctx.stroke();
  ctx.strokeStyle = PALETTE.inkEdge;
  ctx.lineWidth = g.cell * 0.2;
  ctx.save(); ctx.translate(0, -g.cell * 0.05); trace(); ctx.stroke(); ctx.restore();
  ctx.strokeStyle = 'rgba(127,200,188,0.5)';
  ctx.lineWidth = Math.max(1.2, g.cell * 0.045);
  ctx.save(); ctx.translate(0, -g.cell * 0.13); trace(); ctx.stroke(); ctx.restore();
}

function drawPathPreview(ctx, g, path, now) {
  ctx.fillStyle = `rgba(255,180,58,${0.55 + Math.sin(now / 160) * 0.25})`;
  for (const p of path.slice(1)) {
    ctx.beginPath();
    ctx.arc(g.ox + (p.x + 0.5) * g.cell, g.oy + (p.y + 0.5) * g.cell, g.cell * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWraith(ctx, run, g, now) {
  const w = run.wraith;
  const cx = g.ox + (w.px + 0.5) * g.cell;
  const cy = g.oy + (w.py + 0.5) * g.cell + Math.sin(now / 240) * g.cell * 0.06;
  const r = g.cell * 0.4;
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, g.cell * 1.5);
  glow.addColorStop(0, 'rgba(255,90,70,0.45)');
  glow.addColorStop(1, 'rgba(255,90,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - g.cell * 1.5, cy - g.cell * 1.5, g.cell * 3, g.cell * 3);
  // Tattered ink-cloak body.
  ctx.fillStyle = '#40222e';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.15, r, Math.PI, 0);
  for (let i = 0; i <= 4; i++) {
    const x = cx + r - (i / 4) * r * 2;
    const y = cy + r * (i % 2 === 0 ? 1.05 : 0.62);
    ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.coral;
  ctx.lineWidth = Math.max(1.6, g.cell * 0.05);
  ctx.stroke();
  // Burning eyes track the bearer.
  const look = Math.atan2(run.player.py - w.py, run.player.px - w.px);
  ctx.fillStyle = '#ffd166';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + s * r * 0.36 + Math.cos(look) * r * 0.12,
            cy - r * 0.28 + Math.sin(look) * r * 0.12, r * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBearer(ctx, run, g, now) {
  const p = run.player;
  const cx = g.ox + (p.px + 0.5) * g.cell;
  const cy = g.oy + (p.py + 0.5) * g.cell;
  const r = g.cell * 0.44;
  // Soft shadow.
  ctx.fillStyle = 'rgba(20,30,20,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.95, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  // Teal cloak.
  ctx.fillStyle = '#14665e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r * 1.05);
  ctx.quadraticCurveTo(cx + r * 1.05, cy + r * 0.2, cx + r * 0.8, cy + r);
  ctx.lineTo(cx - r * 0.8, cy + r);
  ctx.quadraticCurveTo(cx - r * 1.05, cy + r * 0.2, cx, cy - r * 1.05);
  ctx.fill();
  ctx.strokeStyle = '#0b3d38';
  ctx.lineWidth = Math.max(1.6, g.cell * 0.05);
  ctx.stroke();
  // Hooded face.
  ctx.fillStyle = '#f0c297';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.42, r * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#123b36';
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.52, r * 0.52, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();
  ctx.fillStyle = '#22303a';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + s * r * 0.17, cy - r * 0.4, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  // The lantern, held out toward the facing direction, swinging gently.
  const face = { east: [1, 0.25], west: [-1, 0.25], north: [0.55, -0.5], south: [0.55, 0.7] }[p.facing] || [1, 0.25];
  const swing = Math.sin(now / 300) * r * 0.08;
  const lx = cx + face[0] * r * 0.95;
  const ly = cy + face[1] * r + swing;
  ctx.strokeStyle = '#5a3d10';
  ctx.lineWidth = Math.max(1.6, g.cell * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx + face[0] * r * 0.4, cy + r * 0.25);
  ctx.lineTo(lx, ly - r * 0.34);
  ctx.stroke();
  ctx.fillStyle = '#3a2a12';
  roundRect(ctx, lx - r * 0.3, ly - r * 0.36, r * 0.6, r * 0.78, r * 0.14);
  ctx.fill();
  ctx.fillStyle = PALETTE.amberHot;
  roundRect(ctx, lx - r * 0.19, ly - r * 0.24, r * 0.38, r * 0.54, r * 0.1);
  ctx.fill();
}

function drawParticles(ctx, g, particles) {
  for (const p of particles) {
    const a = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.color.replace('A', a.toFixed(3));
    ctx.beginPath();
    ctx.arc(g.ox + (p.x + 0.5) * g.cell, g.oy + (p.y + 0.5) * g.cell, g.cell * p.size * (1 - a * 0.4), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLanternGlow(ctx, run, g, now) {
  const cx = g.ox + (run.player.px + 0.5) * g.cell;
  const cy = g.oy + (run.player.py + 0.5) * g.cell;
  const flicker = 1 + Math.sin(now / 130) * 0.03 + Math.sin(now / 47) * 0.015;
  const glow = ctx.createRadialGradient(cx, cy, g.cell * 0.4, cx, cy, g.cell * 3.4 * flicker);
  glow.addColorStop(0, 'rgba(255,205,100,0.30)');
  glow.addColorStop(0.55, 'rgba(255,180,70,0.12)');
  glow.addColorStop(1, 'rgba(255,180,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - g.cell * 3.6, cy - g.cell * 3.6, g.cell * 7.2, g.cell * 7.2);
}
