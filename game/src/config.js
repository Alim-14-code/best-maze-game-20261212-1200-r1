// Lantern Atlas — shared constants: canvas layout, palette and the level table.
// Everything visual keys off these values so the parchment-and-ink look stays
// consistent across the maze view, the atlas minimap and the HUD.

export const VIEW = { width: 1280, height: 720 };
export const TOP_BAR = 64;                 // title + objective strip
export const MAZE_BOX = { x: 24, y: 84, w: 872, h: 612 };
export const SIDE_BOX = { x: 920, y: 84, w: 336, h: 612 };

export const PALETTE = {
  inkDeep: '#0b1620',       // page background, unexplored dark
  ink: '#12293a',           // wall body
  inkEdge: '#1d4258',       // wall lit edge
  teal: '#1f7a72',          // corridor accent, explored tint
  tealSoft: '#7fc8bc',
  parchment: '#f2dfae',     // explored floor / atlas paper
  parchmentDim: '#cdb37e',
  amber: '#ffb43a',         // lantern glow, exit, keys
  amberHot: '#ffe08a',
  brass: '#d99a2b',
  coral: '#ff6b57',         // wraith, danger, penalties
  cream: '#fff6dd',         // HUD text
  slate: '#9db8c4',         // secondary HUD text
  panel: '#10222f',
  panelEdge: '#2a4d63',
};

// Each level is bigger, more braided (loops to escape through), and adds a
// hazard: currents shove you sideways from level 2, crumbling ink tiles
// collapse behind you from level 3, and the wraith hunts faster every level.
export const LEVELS = [
  { name: 'The First Chart',   cols: 17, rows: 11, braid: 0.06, keys: 3, currents: 0, crumbles: 0,  wraithSpeed: 0 },
  { name: 'Crosscurrents',     cols: 21, rows: 13, braid: 0.10, keys: 3, currents: 5, crumbles: 0,  wraithSpeed: 0.55 },
  { name: 'Crumbling Ink',     cols: 25, rows: 15, braid: 0.12, keys: 3, currents: 6, crumbles: 10, wraithSpeed: 0.7 },
  { name: 'The Wraith Roads',  cols: 29, rows: 17, braid: 0.14, keys: 3, currents: 8, crumbles: 14, wraithSpeed: 0.85 },
  { name: 'Atlas of the Deep', cols: 33, rows: 19, braid: 0.16, keys: 3, currents: 10, crumbles: 18, wraithSpeed: 1.0 },
];

export const STEP_MS = 105;          // one cell of travel, snappy but readable
export const WRAITH_PENALTY_S = 10;  // seconds the wraith steals on a touch
export const KEY_BONUS = 250;
export const EXPLORE_BONUS = 4;      // score per newly charted cell

export function levelSpec(level) {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  const last = LEVELS[LEVELS.length - 1];
  const extra = level - LEVELS.length;
  return {
    ...last,
    name: `Uncharted Deep ${extra}`,
    cols: Math.min(41, last.cols + extra * 2),
    rows: Math.min(23, last.rows + extra),
    wraithSpeed: Math.min(1.5, last.wraithSpeed + extra * 0.08),
  };
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
