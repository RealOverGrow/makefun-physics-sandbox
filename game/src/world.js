// Tumble Yard world — the state every frame reads: bodies, statics, score,
// and the spawn + preset builders that fill a fresh scene.
import { FIELD, SIZES, PALETTE, mulberry32 } from './config.js';
import { makeBody, makeBoxBody, makeWheelBody, makeParticle, makeConstraint } from './physics.js';

const DEFAULT_STATICS = [
  // Two platforms: a high ledge on the left, a low shelf on the right.
  { x: 60, y: 470, w: 220, h: 18 },
  { x: 1000, y: 520, w: 220, h: 18 },
];

export function createWorld() {
  return {
    bodies: [],
    statics: DEFAULT_STATICS.map((s) => ({ ...s })),
    score: 0,
    popped: 0,
    parts: 0,
    time: 0,
    gravity: 1400,
    paused: false,
    bursts: [],
  };
}

export function addBody(world, body) {
  world.bodies.push(body);
  world.parts += 1;
  return body;
}

export function spawnBall(world, x, y, radius, rng) {
  const color = PALETTE.ball[Math.floor(rng() * PALETTE.ball.length)];
  const p = makeParticle(x, y, radius, 1);
  return addBody(world, makeBody('ball', [p], [], { color, radius }));
}

export function spawnBox(world, x, y, size, rng, angle = null) {
  const color = rng() > 0.5 ? PALETTE.box : '#d96a4f';
  // A stackable box starts square; a dropped one gets a random tilt.
  return addBody(world, makeBoxBody(x, y, size, size, angle ?? (rng() - 0.5) * 0.6, color));
}

export function spawnPlank(world, x, y, angle = 0) {
  return addBody(world, makeBoxBody(x, y, SIZES.plank.w, SIZES.plank.h, angle, PALETTE.plank));
}

export function spawnWheel(world, x, y) {
  return addBody(world, makeWheelBody(x, y, SIZES.wheel, PALETTE.wheel));
}

export function spawnDomino(world, x, y) {
  const body = makeBoxBody(x, y, SIZES.domino.w, SIZES.domino.h, 0, PALETTE.domino);
  body.kind = 'domino';
  return addBody(world, body);
}

export function spawnStar(world, x, y) {
  const p = makeParticle(x, y, SIZES.star, 1);
  return addBody(world, makeBody('star', [p], [], { color: PALETTE.star, radius: SIZES.star }));
}

/** Remove a body (eraser, popped star). Dead bodies leave the next step. */
export function removeBody(world, body) {
  body.dead = true;
  world.bodies = world.bodies.filter((b) => b !== body);
  world.parts = Math.max(0, world.parts - 1);
}

export function clearDynamic(world) {
  world.bodies = [];
  world.parts = 0;
  world.score = 0;
  world.popped = 0;
  world.bursts = [];
  // Presets may add their own statics (the bridge pier); a fresh scene
  // starts from the two platforms alone.
  world.statics = DEFAULT_STATICS.map((s) => ({ ...s }));
}

/** Pop a star: score, a burst of spark particles, and a sound cue. */
export function popStar(world, body) {
  world.score += 100;
  world.popped += 1;
  const c = body.pts[0];
  for (let i = 0; i < 14; i += 1) {
    const a = (i / 14) * Math.PI * 2;
    world.bursts.push({
      x: c.x,
      y: c.y,
      vx: Math.cos(a) * (60 + Math.random() * 140),
      vy: Math.sin(a) * (60 + Math.random() * 140),
      life: 0.6,
    });
  }
  removeBody(world, body);
}

// ---- Presets: one-click scenes a player can build on, break and rebuild ----

/** A tall box tower on the ground, ready to be knocked over. */
export function presetTower(world, rng) {
  const baseX = 620;
  let y = FIELD.groundY - SIZES.box / 2;
  for (let row = 0; row < 6; row += 1) {
    const count = 5 - Math.floor(row / 2);
    for (let i = 0; i < count; i += 1) {
      const x = baseX + (i - (count - 1) / 2) * (SIZES.box + 2);
      spawnBox(world, x, y, SIZES.box, rng, 0);
    }
    y -= SIZES.box + 2;
  }
}

/** A plank bridge slung between the two platforms, with a wheel to roll over it. */
export function presetBridge(world, rng) {
  // A pier under the middle of the span, its top level with the deck, so the
  // deck holds its shape instead of sagging to the floor under its own weight.
  world.statics.push({ x: 620, y: 470, w: 40, h: 178 });
  const left = 280;
  const right = 1000;
  const y = 470;
  const n = 8;
  let prev = null;
  for (let i = 0; i < n; i += 1) {
    const x = left + ((right - left) * (i + 0.5)) / n;
    const plank = spawnPlank(world, x, y + 8, 0);
    if (prev) {
      // Hinge neighbouring planks so the bridge sags and sways like a real one.
      // makeConstraint takes the rest length from the planks' current spacing,
      // so the hinge holds the deck's shape instead of yanking it together.
      // The two diagonal cross-braces triangulate each joint: without them a
      // joint folds like a hinge and the whole deck sags to the floor.
      prev.cons.push(makeConstraint(prev.pts[1], plank.pts[0], 1));
      prev.cons.push(makeConstraint(prev.pts[2], plank.pts[3], 1));
      prev.cons.push(makeConstraint(prev.pts[1], plank.pts[3], 1));
      prev.cons.push(makeConstraint(prev.pts[2], plank.pts[0], 1));
    }
    prev = plank;
  }
  // Pin the bridge ends to the platforms.
  const first = world.bodies[world.bodies.length - n];
  first.pts[0].fixed = true;
  first.pts[3].fixed = true;
  const last = world.bodies[world.bodies.length - 1];
  last.pts[1].fixed = true;
  last.pts[2].fixed = true;
  spawnWheel(world, 180, 380);
  spawnStar(world, 640, 380);
  spawnStar(world, 1080, 460);
}

/** A domino run curving across the floor, with a ball to tip the first one. */
export function presetDominoes(world, rng) {
  const xs = [180, 240, 300, 360, 420, 480, 540, 600, 660, 720, 780, 840, 900];
  for (const x of xs) spawnDomino(world, x, FIELD.groundY - SIZES.domino.h / 2);
  spawnBall(world, 90, 300, 26, rng);
  spawnStar(world, 980, FIELD.groundY - 60);
}

/** A catapult: a plank seesaw on a fulcrum box, ball loaded on one end. */
export function presetCatapult(world, rng) {
  spawnBox(world, 640, FIELD.groundY - 23, 46, rng);
  const plank = spawnPlank(world, 640, FIELD.groundY - 70, -0.18);
  spawnBall(world, 560, FIELD.groundY - 110, 24, rng);
  spawnBall(world, 900, 200, 30, rng);
  spawnStar(world, 1060, 430);
  spawnStar(world, 180, 430);
  return plank;
}

/** The opening scene: a small tower, a bridge and a few stars to chase. */
export function presetOpening(world, rng) {
  presetTower(world, rng);
  spawnStar(world, 200, 420);
  spawnStar(world, 1080, 460);
  spawnWheel(world, 1050, 300);
}
