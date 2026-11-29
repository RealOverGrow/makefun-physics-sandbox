// Tumble Yard — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720, groundY: 648 };

// The simulation's fixed step, in seconds: 60 updates a second whatever the
// display's rate. Physics is verlet: particles + distance constraints.
export const STEP = 1 / 60;
export const GRAVITY = 1400;
export const ITERATIONS = 12;
export const DAMPING = 0.999;

export const TOOLS = {
  grab: 'grab',
  ball: 'ball',
  box: 'box',
  plank: 'plank',
  wheel: 'wheel',
  domino: 'domino',
  star: 'star',
  bomb: 'bomb',
  erase: 'erase',
};

// Sizes for the spawn tools, in logical pixels.
export const SIZES = {
  ball: { min: 14, max: 42 },
  box: 46,
  plank: { w: 120, h: 14 },
  wheel: 34,
  domino: { w: 12, h: 56 },
  star: 20,
};

export const PALETTE = {
  backdrop: '#141821',
  skyTop: '#1d2333',
  skyBottom: '#12151d',
  ground: '#2b3245',
  groundTop: '#3a435c',
  grid: 'rgba(255,255,255,0.045)',
  ball: ['#f2c94c', '#e5534b', '#4fc3f7', '#7ee081', '#c792ea'],
  box: '#e08a3c',
  plank: '#c98f4e',
  plankEdge: '#8a5f2c',
  wheel: '#4fc3f7',
  wheelHub: '#1d2333',
  domino: '#eef1f5',
  dominoDot: '#e5534b',
  star: '#ffd94a',
  starPop: '#fff3b0',
  text: '#eef1f5',
  muted: '#8b93a3',
  panel: 'rgba(24, 28, 40, 0.92)',
  accent: '#4fc3f7',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'tumble-yard.best';

/** Small deterministic RNG (mulberry32) so screenshot scenes replay exactly. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a number into [lo, hi]. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}
