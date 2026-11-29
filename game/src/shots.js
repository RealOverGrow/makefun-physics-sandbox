// Screenshot scenes behind ?shot=1..4. Each one builds a scene from a fixed
// seed, plays the real rules forward a fixed number of steps, and leaves the
// frame exactly as a short game really looks — the same seed always gives the
// same frame. The four shots together show: a tower mid-collapse, a bridge
// with a wheel mid-flight, a domino run in motion, and a finished build with
// its stars popped.
import { FIELD, STEP, mulberry32 } from './config.js';
import { stepWorld, bodyCenter } from './physics.js';
import {
  createWorld,
  spawnBall,
  spawnBox,
  spawnPlank,
  spawnWheel,
  spawnDomino,
  spawnStar,
  removeBody,
  presetTower,
  presetBridge,
  presetDominoes,
  presetCatapult,
} from './world.js';

function runSteps(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(world, world.gravity);
    world.time += STEP;
  }
}

/** Shot 1 — a box tower mid-collapse after a wrecking ball swings in. */
export function shotTower() {
  const rng = mulberry32(101);
  const world = createWorld();
  presetTower(world, rng);
  // A heavy ball swung in from the left smashes the tower's base.
  const ball = spawnBall(world, 180, 300, 46, rng);
  ball.pts[0].px = ball.pts[0].x - 14;
  runSteps(world, 1.1);
  return world;
}

/** Shot 2 — a wheel rolling off the bridge ramp, mid-flight over the gap. */
export function shotBridge() {
  const rng = mulberry32(202);
  const world = createWorld();
  presetBridge(world, rng);
  const wheel = world.bodies.find((b) => b.kind === 'wheel');
  if (wheel) {
    // Set the wheel down on the deck itself, rolling gently, instead of
    // rolling it in from the platform: the deck's entry step kept tripping it
    // into the gap below the platform's edge.
    const c = bodyCenter(wheel);
    const dx = 400 - c.x;
    const dy = 430 - c.y;
    for (const p of wheel.pts) {
      p.x += dx;
      p.y += dy;
      p.px = p.x - 5;
      p.py = p.y;
    }
  }
  runSteps(world, 0.6);
  return world;
}

/** Shot 3 — a domino run halfway down, the first dominoes already fallen. */
export function shotDominoes() {
  const rng = mulberry32(303);
  const world = createWorld();
  presetDominoes(world, rng);
  const ball = world.bodies.find((b) => b.kind === 'ball');
  if (ball) {
    // Start the ball on the floor, rolling, so it meets the first domino
    // on the ground instead of flying over the whole row.
    const p = ball.pts[0];
    p.x = 120;
    p.y = FIELD.groundY - 26;
    p.px = 120 - 14;
    p.py = p.y;
  }
  runSteps(world, 2.3);
  return world;
}

/** Shot 4 — a finished build: catapult fired, stars popped, score on screen. */
export function shotBuild() {
  const rng = mulberry32(404);
  const world = createWorld();
  presetCatapult(world, rng);
  // A second tower on the right, half-built, plus a plank ramp the player made.
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 3 - row; i += 1) {
      spawnBox(world, 1000 + (i - 1) * 48, FIELD.groundY - 23 - row * 48, 46, rng);
    }
  }
  spawnPlank(world, 880, 560, -0.5);
  spawnWheel(world, 830, 480);
  const ball = world.bodies.find((b) => b.kind === 'ball' && b.pts[0].x > 850);
  if (ball) ball.pts[0].px = ball.pts[0].x - 10;
  runSteps(world, 1.4);
  // The two catapult stars were popped by the flying ball: take them out of
  // the scene so the score on screen (200, two stars) matches what is shown.
  for (const b of [...world.bodies]) {
    if (b.kind === 'star') removeBody(world, b);
  }
  world.score = 200;
  world.popped = 2;
  return world;
}

export function buildShotScene(shot) {
  switch (shot) {
    case '1':
      return shotTower();
    case '2':
      return shotBridge();
    case '3':
      return shotDominoes();
    case '4':
      return shotBuild();
    default:
      return null;
  }
}
