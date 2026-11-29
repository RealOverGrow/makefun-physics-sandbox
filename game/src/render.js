// Tumble Yard renderer — one canvas, flat colours with soft shading, a
// dotted grid, and a DOM toolbar above it (the toolbar is HTML, not canvas,
// so it stays crisp and readable in screenshots).
import { FIELD, PALETTE, FONT } from './config.js';
import { bodyCenter } from './physics.js';

export function setupCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = FIELD.width * dpr;
  canvas.height = FIELD.height * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function drawBackdrop(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 40; x < FIELD.width; x += 40) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, FIELD.height);
  }
  for (let y = 40; y < FIELD.height; y += 40) {
    ctx.moveTo(0, y);
    ctx.lineTo(FIELD.width, y);
  }
  ctx.stroke();
  // Ground slab with a lighter top edge.
  ctx.fillStyle = PALETTE.ground;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
  ctx.fillStyle = PALETTE.groundTop;
  ctx.fillRect(0, FIELD.groundY, FIELD.width, 4);
}

function drawPolygon(ctx, pts, fill, stroke) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();
}

function drawStarShape(ctx, x, y, r, color) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(angle) * rad;
    const py = y + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawBody(ctx, body) {
  if (body.kind === 'ball') {
    const p = body.pts[0];
    const grad = ctx.createRadialGradient(p.x - body.radius * 0.3, p.y - body.radius * 0.3, 2, p.x, p.y, body.radius);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.25, body.color);
    grad.addColorStop(1, 'rgba(0,0,0,0.35)');
    ctx.beginPath();
    ctx.arc(p.x, p.y, body.radius, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.3)';
    ctx.lineWidth = 2;
    ctx.stroke();
    return;
  }
  if (body.kind === 'star') {
    const p = body.pts[0];
    drawStarShape(ctx, p.x, p.y, body.radius, body.color);
    return;
  }
  if (body.kind === 'wheel') {
    const c = bodyCenter(body);
    ctx.beginPath();
    ctx.arc(c.x, c.y, body.radius, 0, Math.PI * 2);
    ctx.fillStyle = body.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(c.x, c.y, body.radius * 0.35, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.wheelHub;
    ctx.fill();
    // Spokes, so the spin reads in motion.
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let i = 1; i < body.pts.length; i += 1) {
      const p = body.pts[i];
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    return;
  }
  // Box, plank, domino: the four corner particles are the polygon.
  drawPolygon(ctx, body.pts, body.color, 'rgba(0,0,0,0.35)');
  if (body.kind === 'domino') {
    const c = bodyCenter(body);
    ctx.beginPath();
    ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.dominoDot;
    ctx.fill();
  }
  if (body.kind === 'plank') {
    ctx.beginPath();
    ctx.moveTo(body.pts[0].x, body.pts[0].y);
    ctx.lineTo(body.pts[1].x, body.pts[1].y);
    ctx.strokeStyle = PALETTE.plankEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function drawWorld(ctx, world, input) {
  drawBackdrop(ctx);
  // Platforms.
  for (const s of world.statics) {
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(s.x, s.y, s.w, 4);
  }
  for (const body of world.bodies) {
    if (body.dead) continue;
    drawBody(ctx, body);
  }
  // Star-pop bursts.
  for (const b of world.bursts) {
    ctx.globalAlpha = Math.max(0, b.life / 0.6);
    ctx.fillStyle = PALETTE.starPop;
    ctx.beginPath();
    ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Grab line from the mouse to the held particle.
  if (input && input.grabbed && input.mouse.down) {
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(input.mouse.x, input.mouse.y);
    ctx.lineTo(input.grabbed.x, input.grabbed.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Score, top-left, drawn on the canvas so it shows in every screenshot.
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`Score ${world.score}`, 20, 40);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `500 16px ${FONT}`;
  ctx.fillText(`Stars ${world.popped}  ·  Parts ${world.parts}`, 20, 66);
  if (world.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FIELD.width / 2, FIELD.height / 2);
    ctx.font = `500 18px ${FONT}`;
    ctx.fillText('Press Space to resume', FIELD.width / 2, FIELD.height / 2 + 34);
  }
}
