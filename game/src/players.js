// HARBOUR ROAR — players. One job: what a player is (named, with a role,
// stamina and kit) and how one looks and moves on the pitch. AI lives in
// ai.js; the match decides who is active here.

import { CY, PITCH, clampToPitch } from './pitch.js';

export const PLAYER_R = 13;

// 7-a-side formations, as fractions of the pitch (x: 0 = own goal line,
// 1 = opponent goal line; y: 0 = top touchline, 1 = bottom). Home attacks
// right, away attacks left, so away spots are mirrored at build time.
const FORMATION = {
  GK: { x: 0.045, y: 0.5 },
  DF: [{ x: 0.2, y: 0.28 }, { x: 0.2, y: 0.72 }],
  MF: [{ x: 0.42, y: 0.3 }, { x: 0.42, y: 0.7 }],
  FW: [{ x: 0.64, y: 0.32 }, { x: 0.64, y: 0.68 }],
};

export function makePlayer(def, team, club, spotIndex) {
  const spot = spotFor(def.role, spotIndex);
  return {
    name: def.name, nick: def.nick, role: def.role, num: def.num,
    team, club,
    // Base attributes (0-100) from data.js, scaled by upgrades at build.
    pace: def.pace, shot: def.shot, pass: def.pass,
    staminaMax: def.stamina,
    stamina: def.stamina,
    homeX: spot.x, homeY: spot.y, // formation anchor, pitch fractions.
    x: 0, y: 0, vx: 0, vy: 0,
    face: team === 'home' ? 1 : -1, // facing: +1 right, -1 left.
    state: 'hold', // FSM state, owned by ai.js.
    stateTime: 0,
    hasBall: false,
    kickCooldown: 0,
    sprinting: false,
    tired: false,
  };
}

function spotFor(role, index) {
  if (role === 'GK') return FORMATION.GK;
  if (role === 'DF') return FORMATION.DF[index % 2];
  if (role === 'MF') return FORMATION.MF[index % 2];
  return FORMATION.FW[index % 2];
}

// Place a team on the pitch for kickoff. `attackRight` true = this team
// attacks the right-hand goal.
export function placeTeam(players, attackRight) {
  for (const p of players) {
    const fx = attackRight ? p.homeX : 1 - p.homeX;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + p.homeY * PITCH.h;
    p.vx = 0; p.vy = 0;
    p.face = attackRight ? 1 : -1;
    p.state = 'hold';
    p.stateTime = 0;
  }
}

// Speed in px/s. Tired players (stamina < 25) lose a third; sprinting costs
// stamina and adds pace; upgrades scale pace via `paceBonus`.
export function playerSpeed(p, sprinting, paceBonus) {
  const base = 118 + p.pace * 1.05;
  let s = base * (1 + (paceBonus || 0));
  if (p.stamina < 25) s *= 0.66;
  else if (p.stamina < 50) s *= 0.85;
  if (sprinting && p.stamina > 0) s *= 1.32;
  return s;
}

export function drainStamina(p, dt, sprinting, pressing) {
  const drain = (sprinting ? 7.5 : 1.6) + (pressing ? 2.5 : 0);
  p.stamina = Math.max(0, p.stamina - drain * dt);
  p.tired = p.stamina < 25;
  if (!sprinting && !pressing) p.stamina = Math.min(p.staminaMax, p.stamina + 1.1 * dt);
}

// Move a player by a desired velocity, clamped to the pitch, with soft
// separation handled by the caller (ai.js) so 14 players never stack.
export function movePlayer(p, vx, vy, dt) {
  p.vx = vx;
  p.vy = vy;
  const c = clampToPitch(p.x + vx * dt, p.y + vy * dt, PLAYER_R + 2);
  p.x = c.x;
  p.y = c.y;
  if (Math.abs(vx) > 4) p.face = vx > 0 ? 1 : -1;
}

// Soft push-apart for a pair of players closer than 2 radii.
export function separate(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = PLAYER_R * 2 + 2;
  if (d > 0.001 && d < min) {
    const push = (min - d) / 2;
    const nx = dx / d;
    const ny = dy / d;
    a.x -= nx * push; a.y -= ny * push;
    b.x += nx * push; b.y += ny * push;
  }
}

export function drawPlayer(ctx, p, t, active, showName) {
  const club = p.club;
  const tired = p.stamina < 25;
  const speed = Math.hypot(p.vx, p.vy);
  // Motion streak: a sprinting player or a diving keeper reads as moving.
  if (speed > 260) {
    const nx = p.vx / speed;
    const ny = p.vy / speed;
    for (let i = 1; i <= 3; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.16 - i * 0.04})`;
      ctx.beginPath();
      ctx.arc(p.x - nx * i * 9, p.y - ny * i * 9, PLAYER_R - i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 9, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a circle kit with a shirt colour, shorts band and number.
  const bob = Math.hypot(p.vx, p.vy) > 30 ? Math.sin(t * 14 + p.num) * 1.5 : 0;
  const cy = p.y + bob * 0.4;
  ctx.fillStyle = club.shirt;
  ctx.beginPath();
  ctx.arc(p.x, cy, PLAYER_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = club.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Shorts band at the bottom of the circle.
  ctx.fillStyle = club.shorts;
  ctx.beginPath();
  ctx.arc(p.x, cy, PLAYER_R, Math.PI * 0.25, Math.PI * 0.75);
  ctx.lineTo(p.x, cy);
  ctx.closePath();
  ctx.fill();
  // Number, readable at contact-sheet size.
  ctx.fillStyle = club.shirt === '#f2f2f2' || club.shirt === '#f5d76e' ? '#111' : '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, cy - 1);
  // Facing tick: a small nose in the facing direction.
  ctx.fillStyle = club.trim;
  ctx.beginPath();
  ctx.arc(p.x + p.face * (PLAYER_R + 2), cy, 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Active-player ring + name tag, so the player always knows who they are.
  if (active) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, cy, PLAYER_R + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,214,90,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, cy, PLAYER_R + 9, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (showName) {
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    const label = `${(p.name || '?').split(' ')[0]} ${p.num}`;
    const w = ctx.measureText(label).width;
    ctx.fillRect(p.x - w / 2 - 3, cy - PLAYER_R - 19, w + 6, 14);
    ctx.fillStyle = '#fff';
    ctx.fillText(label, p.x, cy - PLAYER_R - 5);
  }
  // Stamina bar under the active player (and any tired player).
  if (active || tired) {
    const bw = 30;
    const bx = p.x - bw / 2;
    const by = p.y + PLAYER_R + 6;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 6);
    ctx.fillStyle = p.stamina < 25 ? '#e74c3c' : p.stamina < 50 ? '#f5a623' : '#2ecc71';
    ctx.fillRect(bx, by, bw * (p.stamina / p.staminaMax), 4);
  }
}
