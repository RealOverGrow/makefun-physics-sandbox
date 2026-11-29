// Tumble Yard physics — verlet particles + distance constraints.
// A body is a set of particles joined by stiff distance constraints: a ball
// is one particle with a radius, a box or plank is four corner particles
// (edges + both diagonals), a wheel is a hub plus rim particles on spokes.
// Collisions are particle-vs-particle and particle-vs-segment, plus the
// static ground, walls and platforms. No library, no network.
import { FIELD, GRAVITY, ITERATIONS, DAMPING, STEP } from './config.js';

let nextBodyId = 1;

export function makeParticle(x, y, radius, invMass, internal = false) {
  return { x, y, px: x, py: y, r: radius, invM: invMass, fixed: invMass === 0, internal };
}

export function makeConstraint(a, b, stiffness = 1) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return { a, b, rest: Math.hypot(dx, dy), k: stiffness };
}

export function makeBody(kind, particles, constraints, extra = {}) {
  return {
    id: nextBodyId++,
    kind,
    pts: particles,
    cons: constraints,
    color: extra.color ?? '#eef1f5',
    angle: 0,
    dead: false,
    frozen: false,
    ...extra,
  };
}

/** A box body: four corners, edges plus both diagonals, so it keeps shape. */
export function makeBoxBody(cx, cy, w, h, angle, color) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const hw = w / 2;
  const hh = h / 2;
  const corners = [
    [-hw, -hh],
    [hw, -hh],
    [hw, hh],
    [-hw, hh],
  ].map(([lx, ly]) => makeParticle(cx + lx * c - ly * s, cy + lx * s + ly * c, 5, 1));
  const cons = [];
  for (let i = 0; i < 4; i += 1) cons.push(makeConstraint(corners[i], corners[(i + 1) % 4]));
  cons.push(makeConstraint(corners[0], corners[2]));
  cons.push(makeConstraint(corners[1], corners[3]));
  return makeBody('box', corners, cons, { color, w, h });
}

/** A wheel: hub particle plus rim particles on stiff spokes. */
export function makeWheelBody(cx, cy, radius, color) {
  // The hub is internal: it holds the spokes together but never touches the
  // ground or other bodies, or it would sink through the wheel's own rim.
  const hub = makeParticle(cx, cy, 4, 1, true);
  const rim = [];
  const n = 8;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    // Fat rim particles (r=8) so the wheel bridges the small V-gaps where two
    // planks meet instead of slipping through them.
    rim.push(makeParticle(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 8, 1));
  }
  const cons = [];
  for (let i = 0; i < n; i += 1) {
    cons.push(makeConstraint(hub, rim[i]));
    cons.push(makeConstraint(rim[i], rim[(i + 1) % n]));
  }
  return makeBody('wheel', [hub, ...rim], cons, { color, radius });
}

export function integrateParticle(p, gravity, dt) {
  if (p.fixed) return;
  const vx = (p.x - p.px) * DAMPING;
  const vy = (p.y - p.py) * DAMPING;
  p.px = p.x;
  p.py = p.y;
  p.x += vx;
  p.y += vy + gravity * dt * dt;
}

export function solveConstraint(c) {
  const { a, b } = c;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const diff = ((dist - c.rest) / dist) * c.k;
  const wa = a.fixed ? 0 : a.invM;
  const wb = b.fixed ? 0 : b.invM;
  const w = wa + wb;
  if (w === 0) return;
  const fa = wa / w;
  const fb = wb / w;
  a.x += dx * diff * fa;
  a.y += dy * diff * fa;
  b.x -= dx * diff * fb;
  b.y -= dy * diff * fb;
}

function collideParticles(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const min = a.r + b.r;
  if (dist >= min || dist === 0) return 0;
  const push = (min - dist) / dist;
  // A pinned particle (fixed) never moves, whatever its stored mass says.
  const wa = a.fixed ? 0 : a.invM;
  const wb = b.fixed ? 0 : b.invM;
  const w = wa + wb;
  if (w === 0) return 0;
  const fa = wa / w;
  const fb = wb / w;
  a.x -= dx * push * fa;
  a.y -= dy * push * fa;
  b.x += dx * push * fb;
  b.y += dy * push * fb;
  // Friction: halve the particles' relative velocity along the contact
  // tangent, so stacked crates stop drifting apart sideways. Without it two
  // aligned corners push each other sideways, the tilt grows, and the stack
  // walks itself apart within a second.
  const nx = dx / dist;
  const ny = dy / dist;
  const tx = -ny;
  const ty = nx;
  const rvx = (b.x - b.px) - (a.x - a.px);
  const rvy = (b.y - b.py) - (a.y - a.py);
  const rvt = rvx * tx + rvy * ty;
  const damp = rvt * 0.5;
  // Signs: velocity is (x - px), so lowering px raises velocity. To shrink
  // the relative tangential velocity, a gains some of it and b loses some.
  a.px -= tx * damp * fa;
  a.py -= ty * damp * fa;
  b.px += tx * damp * fb;
  b.py += ty * damp * fb;
  return Math.abs(push);
}

function collideParticleSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby || 0.0001;
  let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const cx = a.x + abx * t;
  const cy = a.y + aby * t;
  const dx = p.x - cx;
  const dy = p.y - cy;
  const dist = Math.hypot(dx, dy);
  if (dist >= p.r || dist === 0) return;
  // Two-sided: the particle is pushed out AND the edge is pushed back, so a
  // rolling ball really knocks a domino over instead of sliding past it.
  const push = p.r - dist;
  const nx = dx / dist;
  const ny = dy / dist;
  const wp = p.fixed ? 0 : p.invM;
  const wa = a.fixed ? 0 : a.invM;
  const wb = b.fixed ? 0 : b.invM;
  const w = wp + wa + wb;
  if (w === 0) return;
  p.x += nx * push * (wp / w);
  p.y += ny * push * (wp / w);
  const share = push * ((wa + wb) / w);
  a.x -= nx * share * (1 - t);
  a.y -= ny * share * (1 - t);
  b.x -= nx * share * t;
  b.y -= ny * share * t;
  // Friction: halve the particle's velocity along the edge, so a crate resting
  // on another crate stays put instead of sliding off sideways. Without it a
  // stacked tower collapses on its own within a second.
  const tx = abx / Math.sqrt(len2);
  const ty = aby / Math.sqrt(len2);
  const vx = p.x - p.px;
  const vy = p.y - p.py;
  const vt = vx * tx + vy * ty;
  p.px += tx * vt * 0.5;
  p.py += ty * vt * 0.5;
}

/** One fixed simulation step for the whole world. */
export function stepWorld(world, gravity = GRAVITY) {
  const dt = STEP;
  for (const body of world.bodies) {
    if (body.dead || body.frozen) continue;
    for (const p of body.pts) integrateParticle(p, gravity, dt);
  }
  for (let iter = 0; iter < ITERATIONS; iter += 1) {
    for (const body of world.bodies) {
      if (body.dead || body.frozen) continue;
      for (const c of body.cons) solveConstraint(c);
    }
    collideWorld(world);
  }
  for (const body of world.bodies) {
    if (body.dead) continue;
    for (const p of body.pts) collideStatic(p, world);
  }
}

/** Particle collisions: ground, walls, platforms, then bodies vs bodies. */
export function collideWorld(world) {
  const all = [];
  for (const body of world.bodies) {
    if (body.dead) continue;
    for (const p of body.pts) {
      if (!p.internal) all.push(p);
    }
  }
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      collideParticles(all[i], all[j]);
    }
  }
  // Particle against every other body's edges (box sides, wheel spokes).
  for (const body of world.bodies) {
    if (body.dead) continue;
    const edges = bodyEdges(body);
    for (const p of all) {
      if (body.pts.includes(p)) continue;
      for (const [a, b] of edges) collideParticleSegment(p, a, b);
    }
  }
}

export function bodyEdges(body) {
  if (body.kind === 'box' || body.kind === 'plank' || body.kind === 'domino') {
    const pts = body.pts;
    return [
      [pts[0], pts[1]],
      [pts[1], pts[2]],
      [pts[2], pts[3]],
      [pts[3], pts[0]],
    ];
  }
  return [];
}

export function collideStatic(p, world) {
  if (p.internal) return;
  if (p.y + p.r > FIELD.groundY) {
    p.y = FIELD.groundY - p.r;
  }
  if (p.x - p.r < 0) p.x = p.r;
  if (p.x + p.r > FIELD.width) p.x = FIELD.width - p.r;
  if (p.y - p.r < 0) p.y = p.r;
  for (const s of world.statics) {
    if (p.x + p.r > s.x && p.x - p.r < s.x + s.w && p.y + p.r > s.y && p.y - p.r < s.y + s.h) {
      const overlapTop = p.y + p.r - s.y;
      const overlapBottom = s.y + s.h - (p.y - p.r);
      const overlapLeft = p.x + p.r - s.x;
      const overlapRight = s.x + s.w - (p.x - p.r);
      const min = Math.min(overlapTop, overlapBottom, overlapLeft, overlapRight);
      if (min === overlapTop) p.y = s.y - p.r;
      else if (min === overlapBottom) p.y = s.y + s.h + p.r;
      else if (min === overlapLeft) p.x = s.x - p.r;
      else p.x = s.x + s.w + p.r;
    }
  }
}

/** Centre of a body, for the renderer and the mouse grab. */
export function bodyCenter(body) {
  let x = 0;
  let y = 0;
  for (const p of body.pts) {
    x += p.x;
    y += p.y;
  }
  return { x: x / body.pts.length, y: y / body.pts.length };
}

/** Speed of a body's fastest particle (for star pops and sound). */
export function bodySpeed(body) {
  let best = 0;
  for (const p of body.pts) {
    const v = Math.hypot(p.x - p.px, p.y - p.py);
    if (v > best) best = v;
  }
  return best;
}
