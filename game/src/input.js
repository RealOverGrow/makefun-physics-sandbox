// Tumble Yard input — mouse drag with a spring, click-to-spawn per tool,
// keyboard shortcuts for every tool and action. Coordinates are converted
// from screen space into the 1280x720 logical playfield.
import { FIELD, TOOLS } from './config.js';
import { bodyCenter } from './physics.js';

export function createInput(canvas) {
  return {
    canvas,
    mouse: { x: 0, y: 0, down: false },
    grabbed: null,
    grabOffset: { x: 0, y: 0 },
    tool: TOOLS.grab,
    // Callbacks the main loop wires up.
    onSpawn: null,
    onErase: null,
    onBomb: null,
    onToolChange: null,
    onPause: null,
    onClear: null,
    onPreset: null,
  };
}

/** Convert a pointer event into logical playfield coordinates. */
export function toLogical(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = FIELD.width / rect.width;
  const scaleY = FIELD.height / rect.height;
  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY,
  };
}

export function nearestBody(world, x, y, maxDist = 70) {
  let best = null;
  let bestDist = maxDist;
  for (const body of world.bodies) {
    if (body.dead) continue;
    const c = bodyCenter(body);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  return best;
}

export function nearestParticle(body, x, y) {
  let best = body.pts[0];
  let bestDist = Infinity;
  for (const p of body.pts) {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

const KEY_TOOLS = {
  1: TOOLS.grab,
  2: TOOLS.ball,
  3: TOOLS.box,
  4: TOOLS.plank,
  5: TOOLS.wheel,
  6: TOOLS.domino,
  7: TOOLS.star,
  8: TOOLS.bomb,
  9: TOOLS.erase,
};

export function attachInput(input, world) {
  const canvas = input.canvas;
  canvas.addEventListener('pointerdown', (event) => {
    const pos = toLogical(canvas, event);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    input.mouse.down = true;
    canvas.setPointerCapture(event.pointerId);
    if (input.tool === TOOLS.grab) {
      const body = nearestBody(world, pos.x, pos.y);
      if (body) {
        const p = nearestParticle(body, pos.x, pos.y);
        input.grabbed = p;
        input.grabOffset = { x: p.x - pos.x, y: p.y - pos.y };
      }
    } else if (input.tool === TOOLS.erase) {
      const body = nearestBody(world, pos.x, pos.y);
      if (body && input.onErase) input.onErase(body);
    } else if (input.tool === TOOLS.bomb) {
      if (input.onBomb) input.onBomb(pos.x, pos.y);
    } else if (input.onSpawn) {
      input.onSpawn(input.tool, pos.x, pos.y);
    }
  });
  canvas.addEventListener('pointermove', (event) => {
    const pos = toLogical(canvas, event);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
  });
  const release = () => {
    input.mouse.down = false;
    input.grabbed = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  window.addEventListener('keydown', (event) => {
    if (event.target && (event.target.tagName === 'INPUT' || event.target.tagName === 'SELECT')) return;
    const tool = KEY_TOOLS[event.key];
    if (tool) {
      input.tool = tool;
      if (input.onToolChange) input.onToolChange(tool);
    } else if (event.key === ' ' || event.key.toLowerCase() === 'p') {
      event.preventDefault();
      if (input.onPause) input.onPause();
    } else if (event.key.toLowerCase() === 'c') {
      if (input.onClear) input.onClear();
    }
  });
}

/** Pull the grabbed particle toward the mouse each step (a stiff spring). */
export function applyGrab(input) {
  if (!input.grabbed || !input.mouse.down) return;
  const p = input.grabbed;
  const tx = input.mouse.x + input.grabOffset.x;
  const ty = input.mouse.y + input.grabOffset.y;
  p.x += (tx - p.x) * 0.35;
  p.y += (ty - p.y) * 0.35;
  p.px = p.x;
  p.py = p.y;
}
