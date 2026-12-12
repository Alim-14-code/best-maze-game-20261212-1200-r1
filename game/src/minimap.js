// The atlas minimap: a parchment chart in the sidebar that fills in cell
// by cell as the lantern explores. Unexplored paper stays blank (faint
// fold lines only); charted corridors are inked in, with the bearer, the
// brass keys and the gate marked once the lantern has seen them.

import { PALETTE } from './config.js';
import { DIRS, keyOf } from './maze.js';

export function drawAtlas(ctx, run, box, now) {
  const { maze } = run;
  ctx.save();
  // Parchment sheet with a stitched border.
  ctx.fillStyle = '#d9bd7f';
  roundRect(ctx, box.x, box.y, box.w, box.h, 10);
  ctx.fill();
  ctx.strokeStyle = '#a9834a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  roundRect(ctx, box.x + 6, box.y + 6, box.w - 12, box.h - 12, 8);
  ctx.stroke();
  ctx.setLineDash([]);

  const pad = 16;
  const cw = (box.w - pad * 2) / maze.cols;
  const ch = (box.h - pad * 2) / maze.rows;
  const cell = Math.min(cw, ch);
  const ox = box.x + (box.w - cell * maze.cols) / 2;
  const oy = box.y + (box.h - cell * maze.rows) / 2;

  // Faint fold lines on the blank paper.
  ctx.strokeStyle = 'rgba(140,105,55,0.18)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(box.x + (box.w / 4) * i, box.y + 10);
    ctx.lineTo(box.x + (box.w / 4) * i, box.y + box.h - 10);
    ctx.stroke();
  }

  // Charted corridors: warm ink wash, walls drawn only where charted.
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!run.explored.has(keyOf(x, y))) continue;
      ctx.fillStyle = '#fdf3d0';
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
    }
  }
  ctx.strokeStyle = '#274b5e';
  ctx.lineWidth = Math.max(1.4, cell * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      if (!run.explored.has(keyOf(x, y))) continue;
      const w = maze.walls[y * maze.cols + x];
      const px = ox + x * cell, py = oy + y * cell;
      if (w & 1) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
      if (w & 8) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
      if (y === maze.rows - 1 && (w & 4)) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
      if (x === maze.cols - 1 && (w & 2)) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
    }
  }
  ctx.stroke();

  // Trail of ink dots the bearer has walked.
  ctx.fillStyle = 'rgba(31,122,114,0.55)';
  for (const t of run.trail) {
    ctx.beginPath();
    ctx.arc(ox + (t.x + 0.5) * cell, oy + (t.y + 0.5) * cell, Math.max(1.2, cell * 0.11), 0, Math.PI * 2);
    ctx.fill();
  }

  // Keys the lantern has seen but not yet taken.
  for (const k of run.keys) {
    if (k.taken || !run.explored.has(keyOf(k.x, k.y))) continue;
    ctx.fillStyle = PALETTE.brass;
    ctx.strokeStyle = '#7a5210';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(ox + (k.x + 0.5) * cell, oy + (k.y + 0.5) * cell, Math.max(2.6, cell * 0.26), 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }

  // The gate: always charted in amber — the one mark every atlas keeps.
  const ex = ox + (run.exit.x + 0.5) * cell;
  const ey = oy + (run.exit.y + 0.5) * cell;
  const pulse = 1 + Math.sin(now / 280) * 0.18;
  ctx.fillStyle = PALETTE.amber;
  ctx.strokeStyle = '#8a5a00';
  ctx.lineWidth = 1.4;
  star(ctx, ex, ey, Math.max(4.5, cell * 0.42) * pulse, Math.max(2, cell * 0.18) * pulse);
  ctx.fill(); ctx.stroke();

  // The bearer, a teal dot ringed in lantern amber.
  const px = ox + (run.player.px + 0.5) * cell;
  const py = oy + (run.player.py + 0.5) * cell;
  ctx.fillStyle = PALETTE.teal;
  ctx.strokeStyle = PALETTE.amber;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(3, cell * 0.3), 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Compass rose in the corner of the sheet.
  drawCompass(ctx, box.x + box.w - 30, box.y + 30, 15);
  ctx.restore();
  return { ox, oy, cell };
}

function drawCompass(ctx, cx, cy, r) {
  ctx.save();
  ctx.strokeStyle = 'rgba(90,64,25,0.75)';
  ctx.fillStyle = 'rgba(90,64,25,0.85)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  for (const d of DIRS) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + d.dx * r, cy + d.dy * r);
    ctx.stroke();
  }
  ctx.font = 'bold 10px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', cx, cy - r - 3);
  ctx.restore();
}

export function star(ctx, cx, cy, outer, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
