// Tumble Yard — entry point. Wires the canvas, the DOM toolbar, the physics
// loop and the screenshot scenes together. The game is plain static files:
// index.html + these ES modules, no build step, no network request.
import { FIELD, STEP, TOOLS, SIZES, BEST_KEY, mulberry32 } from './config.js';
import { stepWorld, bodySpeed } from './physics.js';
import {
  createWorld,
  spawnBall,
  spawnBox,
  spawnPlank,
  spawnWheel,
  spawnDomino,
  spawnStar,
  removeBody,
  clearDynamic,
  popStar,
  presetTower,
  presetBridge,
  presetDominoes,
  presetCatapult,
  presetOpening,
} from './world.js';
import { createInput, attachInput, applyGrab } from './input.js';
import { setupCanvas, drawWorld } from './render.js';
import { buildShotScene } from './shots.js';
import { ensureAudio, thud, chime, boom, setMuted } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const ctx = setupCanvas(canvas);
const world = createWorld();
const input = createInput(canvas);
const rng = mulberry32((Math.random() * 1e9) | 0);
let best = Number(localStorage.getItem(BEST_KEY) || 0);

const toolButtons = [...document.querySelectorAll('[data-tool]')];
const gravitySlider = document.getElementById('gravity');
const gravityLabel = document.getElementById('gravity-value');
const pauseButton = document.getElementById('pause-btn');
const clearButton = document.getElementById('clear-btn');
const presetSelect = document.getElementById('preset');
const soundButton = document.getElementById('sound-btn');
const hint = document.getElementById('hint');

function setTool(tool) {
  input.tool = tool;
  for (const btn of toolButtons) btn.classList.toggle('active', btn.dataset.tool === tool);
  const names = {
    grab: 'Grab — drag anything, fling it around',
    ball: 'Ball — click to drop a bouncy ball',
    box: 'Box — click to drop a crate',
    plank: 'Plank — click to place a beam',
    wheel: 'Wheel — click to drop a rolling wheel',
    domino: 'Domino — click to stand a domino',
    star: 'Star — place a star, then knock it to score',
    bomb: 'Bomb — click for a shockwave',
    erase: 'Eraser — click a part to remove it',
  };
  hint.textContent = names[tool] || '';
}

function spawnAt(tool, x, y) {
  ensureAudio();
  if (tool === TOOLS.ball) spawnBall(world, x, y, 18 + rng() * 20, rng);
  else if (tool === TOOLS.box) spawnBox(world, x, y, SIZES.box, rng);
  else if (tool === TOOLS.plank) spawnPlank(world, x, y, (rng() - 0.5) * 0.5);
  else if (tool === TOOLS.wheel) spawnWheel(world, x, y);
  else if (tool === TOOLS.domino) spawnDomino(world, x, y);
  else if (tool === TOOLS.star) spawnStar(world, x, y);
}

function explode(x, y) {
  ensureAudio();
  boom();
  for (const body of world.bodies) {
    if (body.dead) continue;
    for (const p of body.pts) {
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < 260) {
        const force = (1 - d / 260) * 26;
        p.px -= (dx / d) * force;
        p.py -= (dy / d) * force;
      }
    }
  }
}

input.onSpawn = spawnAt;
input.onErase = (body) => removeBody(world, body);
input.onBomb = explode;
input.onToolChange = setTool;
input.onPause = () => togglePause();
input.onClear = () => {
  clearDynamic(world);
  presetOpening(world, rng);
};

function togglePause() {
  world.paused = !world.paused;
  pauseButton.textContent = world.paused ? '▶ Resume' : '⏸ Pause';
}

for (const btn of toolButtons) {
  btn.addEventListener('click', () => {
    ensureAudio();
    setTool(btn.dataset.tool);
  });
}
pauseButton.addEventListener('click', () => {
  ensureAudio();
  togglePause();
});
clearButton.addEventListener('click', () => {
  ensureAudio();
  clearDynamic(world);
  presetOpening(world, rng);
});
gravitySlider.addEventListener('input', () => {
  world.gravity = Number(gravitySlider.value);
  gravityLabel.textContent = `${Math.round((world.gravity / 1400) * 100)}%`;
});
soundButton.addEventListener('click', () => {
  const muted = soundButton.textContent.includes('On');
  setMuted(muted);
  soundButton.textContent = muted ? '🔇 Sound Off' : '🔊 Sound On';
});
presetSelect.addEventListener('change', () => {
  ensureAudio();
  const value = presetSelect.value;
  if (!value) return;
  clearDynamic(world);
  if (value === 'tower') presetTower(world, rng);
  else if (value === 'bridge') presetBridge(world, rng);
  else if (value === 'dominoes') presetDominoes(world, rng);
  else if (value === 'catapult') presetCatapult(world, rng);
  presetSelect.value = '';
});
attachInput(input, world);

// ---- simulation loop: fixed steps, then one draw per frame ----
let acc = 0;
let last = performance.now();
let loudest = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!world.paused) {
    acc += dt;
    while (acc >= STEP) {
      applyGrab(input);
      stepWorld(world, world.gravity);
      world.time += STEP;
      acc -= STEP;
      // Star pops: a fast hit on a star scores, with a chime.
      for (const body of [...world.bodies]) {
        if (body.kind !== 'star') continue;
        for (const other of world.bodies) {
          if (other === body || other.kind === 'star') continue;
          const hit = bodySpeed(other) > 260;
          const c = body.pts[0];
          const oc = other.pts[0];
          if (hit && Math.hypot(c.x - oc.x, c.y - oc.y) < 90) {
            chime();
            popStar(world, body);
            break;
          }
        }
      }
      for (const body of world.bodies) {
        const speed = bodySpeed(body);
        if (speed > loudest) loudest = speed;
      }
      if (loudest > 300) thud(loudest);
      loudest = 0;
      for (const b of world.bursts) {
        b.x += b.vx * STEP;
        b.y += b.vy * STEP;
        b.life -= STEP;
      }
      world.bursts = world.bursts.filter((b) => b.life > 0);
    }
  }
  if (world.score > best) {
    best = world.score;
    localStorage.setItem(BEST_KEY, String(best));
  }
  drawWorld(ctx, world, input);
  requestAnimationFrame(frame);
}

// ---- boot: a screenshot scene, or the opening scene for play ----
if (shot) {
  const scene = buildShotScene(shot);
  if (scene) {
    world.bodies = scene.bodies;
    world.statics = scene.statics;
    world.score = scene.score;
    world.popped = scene.popped;
    world.parts = scene.parts;
    drawWorld(ctx, world, input);
  }
} else {
  presetOpening(world, rng);
  setTool(TOOLS.grab);
  requestAnimationFrame(frame);
}
