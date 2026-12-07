// HARBOUR ROAR — pitch geometry and rendering. One job: know where the
// pitch is and draw it — stripes, markings, goals, stands, floodlights.
// All match code reads PITCH from here, so the pitch never drifts between
// physics, AI and rendering.

export const W = 1280;
export const H = 720;
export const HUD_H = 64;

// The pitch rect, inside the canvas, with room for the HUD above and the
// touchline ticker below.
export const PITCH = { x: 48, y: 84, w: 1184, h: 600 };
export const GOAL = { depth: 26, mouth: 150 };
export const BOX = { depth: 132, height: 330 };
export const SIX_YARD = { depth: 56, height: 200 };
export const CENTRE_R = 82;
export const SPOT_R = 4;

export const CX = PITCH.x + PITCH.w / 2;
export const CY = PITCH.y + PITCH.h / 2;

export function clampToPitch(x, y, margin) {
  return {
    x: Math.max(PITCH.x + margin, Math.min(PITCH.x + PITCH.w - margin, x)),
    y: Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, y)),
  };
}

export function inGoalMouth(y) {
  return y > CY - GOAL.mouth / 2 && y < CY + GOAL.mouth / 2;
}

// Left goal line x and right goal line x.
export const GOAL_LX = PITCH.x;
export const GOAL_RX = PITCH.x + PITCH.w;

function stripe(ctx, t) {
  // Mowing stripes, 12 vertical bands, two close greens.
  const band = PITCH.w / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3d';
    ctx.fillRect(PITCH.x + i * band, PITCH.y, band + 1, PITCH.h);
  }
  // Floodlight pools: soft light where the lamps hit the grass.
  const g = ctx.createRadialGradient(CX, CY, 60, CX, CY, 620);
  g.addColorStop(0, 'rgba(255,244,190,0.10)');
  g.addColorStop(1, 'rgba(255,244,190,0)');
  ctx.fillStyle = g;
  ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  void t;
}

function markings(ctx) {
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(CX, PITCH.y);
  ctx.lineTo(CX, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, CENTRE_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CX, CY, SPOT_R, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, six-yard boxes, penalty spots and arcs, both ends.
  for (const side of [0, 1]) {
    const lx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(
      side === 0 ? PITCH.x : PITCH.x + PITCH.w - BOX.depth,
      CY - BOX.height / 2, BOX.depth, BOX.height,
    );
    ctx.strokeRect(
      side === 0 ? PITCH.x : PITCH.x + PITCH.w - SIX_YARD.depth,
      CY - SIX_YARD.height / 2, SIX_YARD.depth, SIX_YARD.height,
    );
    ctx.beginPath();
    ctx.arc(lx + dir * (BOX.depth + 42), CY, SPOT_R, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc, clipped to outside the box.
    ctx.beginPath();
    ctx.arc(lx + dir * (BOX.depth + 42), CY, 74, side === 0 ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1, side === 0 ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
      ctx.beginPath();
      ctx.arc(lx, cy, 16, side === 0 ? (cy === PITCH.y ? 0 : -Math.PI / 2) : (cy === PITCH.y ? Math.PI / 2 : Math.PI), side === 0 ? (cy === PITCH.y ? Math.PI / 2 : 0) : (cy === PITCH.y ? Math.PI : -Math.PI / 2));
      ctx.stroke();
    }
  }
}

function goals(ctx) {
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.w;
    const gy = CY - GOAL.mouth / 2;
    // Net: pale mesh behind the frame.
    ctx.fillStyle = 'rgba(235,240,245,0.85)';
    ctx.fillRect(gx, gy, GOAL.depth, GOAL.mouth);
    ctx.strokeStyle = 'rgba(120,130,140,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(gx, gy + (GOAL.mouth / 6) * i); ctx.lineTo(gx + GOAL.depth, gy + (GOAL.mouth / 6) * i); ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      ctx.beginPath(); ctx.moveTo(gx + (GOAL.depth / 3) * i, gy); ctx.lineTo(gx + (GOAL.depth / 3) * i, gy + GOAL.mouth); ctx.stroke();
    }
    // Frame: white posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(gx, gy, GOAL.depth, GOAL.mouth);
    ctx.beginPath();
    ctx.arc(gx + (side === 0 ? GOAL.depth : 0), gy, 5, 0, Math.PI * 2);
    ctx.arc(gx + (side === 0 ? GOAL.depth : 0), gy + GOAL.mouth, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
  }
}

// The static pitch (background, stands bands, stripes, markings, goals)
// is rendered once to an offscreen canvas; each frame draws that image
// and only the moving crowd dots and light on top. A full re-render every
// frame cost ~15 fps in headless software rendering.
let pitchCache = null;

function buildPitchCache() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#0e1a12';
  g.fillRect(0, 0, W, H);
  // Stand bands.
  const band = 34;
  g.fillStyle = '#141a24';
  g.fillRect(0, PITCH.y - band - 6, W, band);
  g.fillRect(0, PITCH.y + PITCH.h + 6, W, band);
  g.fillStyle = '#1d2735';
  g.fillRect(0, PITCH.y - 6, W, 6);
  g.fillRect(0, PITCH.y + PITCH.h, W, 6);
  stripe(g, 0);
  markings(g);
  goals(g);
  // Floodlight masts at the four corners, with a warm glow.
  for (const [mx, my] of [[30, 60], [W - 30, 60], [30, H - 26], [W - 30, H - 26]]) {
    const gr = g.createRadialGradient(mx, my, 2, mx, my, 46);
    gr.addColorStop(0, 'rgba(255,240,180,0.85)');
    gr.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.arc(mx, my, 46, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffd76a';
    g.beginPath();
    g.arc(mx, my, 6, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

// Stands: the dockside crowd. A dark band top and bottom of the pitch,
// dotted with tiny heads; `excite` (0..1) makes them jump and wave.
export function drawStands(ctx, t, excite) {
  // Crowd dots: deterministic pseudo-random per seat, so the crowd is
  // stable frame to frame and only jumps with excitement.
  const palette = ['#f5a623', '#e8e8e8', '#7ec8e3', '#c0392b', '#2f9e44', '#f5d76e', '#e67e22'];
  const band = 34;
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 96; col++) {
      const seed = row * 977 + col * 131;
      const sx = 14 + col * 13.1 + ((seed * 7) % 9);
      const baseY = row === 0
        ? PITCH.y - band + 8 + ((seed * 13) % 18)
        : PITCH.y + PITCH.h + 12 + ((seed * 13) % 18);
      const jump = excite > 0.05 ? Math.abs(Math.sin(t * 9 + seed)) * excite * 7 : 0;
      ctx.fillStyle = palette[seed % palette.length];
      ctx.fillRect(sx, baseY - jump, 5, 5);
    }
  }
}

export function drawPitch(ctx, t, excite) {
  if (!pitchCache) pitchCache = buildPitchCache();
  ctx.drawImage(pitchCache, 0, 0);
  drawStands(ctx, t, excite);
}
