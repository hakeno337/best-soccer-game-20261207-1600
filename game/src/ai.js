// HARBOUR ROAR — AI. Role FSMs with perception, decision and steering
// kept apart (game-ai skill): perceive at 8 Hz onto a small blackboard,
// decide an intent from the role FSM, steer with priority truncation
// (separation first, then seek). The AI chases the ball's last-known
// position, never reads hidden state, and reacts with a delay so a human
// can answer it.

import { CY, GOAL, GOAL_LX, GOAL_RX, PITCH } from './pitch.js';
import { PLAYER_R, movePlayer, playerSpeed, separate } from './players.js';
import { BALL_R, ballSpeed, kick } from './ball.js';

const PERCEIVE_HZ = 8;
const REACT_DELAY = 0.22; // s before the AI answers a change of possession.

// Temperament scales: how high the team presses and how deep it sits.
const TEMPERAMENT = {
  pressing: { pressLine: 0.62, sitBack: 0.12, aggression: 1.25 },
  balanced: { pressLine: 0.5, sitBack: 0.2, aggression: 1.0 },
  lowblock: { pressLine: 0.34, sitBack: 0.3, aggression: 0.8 },
};

function goalTarget(team) {
  // The goal this team attacks.
  return team === 'home' ? { x: GOAL_RX, y: CY } : { x: GOAL_LX, y: CY };
}

function ownGoal(team) {
  return team === 'home' ? { x: GOAL_LX, y: CY } : { x: GOAL_RX, y: CY };
}

// Perceive: refresh the blackboard at 8 Hz. Cheap checks first.
export function perceive(p, ball, opponents, now) {
  if (now - (p.lastPerceive || 0) < 1 / PERCEIVE_HZ) return;
  p.lastPerceive = now;
  p.bb = p.bb || {};
  p.bb.distBall = Math.hypot(ball.x - p.x, ball.y - p.y);
  p.bb.ballLoose = !ball.owner;
  let nearest = null;
  let nd = Infinity;
  for (const o of opponents) {
    const d = Math.hypot(o.x - p.x, o.y - p.y);
    if (d < nd) { nd = d; nearest = o; }
  }
  p.bb.nearestOpp = nearest;
  p.bb.nearestOppDist = nd;
}

// Decide: the role FSM. Returns an intent { kind, x, y, action }.
// Hysteresis: enter thresholds differ from exit thresholds, and every state
// has a minimum time, so no agent flickers between states.
function decide(p, ball, team, match, opts) {
  const bb = p.bb || {};
  const attack = goalTarget(team);
  const own = ownGoal(team);
  const myGoalDist = Math.hypot(ball.x - own.x, ball.y - own.y);
  const tempo = TEMPERAMENT[opts.temperament] || TEMPERAMENT.balanced;
  const hasBall = ball.owner === p;
  const teamHasBall = ball.owner && ball.owner.team === team;
  const minState = 0.35;

  // With the ball, every role — the keeper included — plays the same
  // way: drive at goal when close, pass when pressed or far out. (The
  // keeper used to fall through to the hold-the-line branch with the ball
  // at his feet and stand on it until someone tackled him.)
  if (hasBall) {
    const distGoal = Math.hypot(attack.x - p.x, attack.y - p.y);
    const pressed = bb.nearestOppDist < 46;
    if (distGoal < 300 && p.stateTime > 0.4) return { kind: 'shoot', x: attack.x, y: attack.y };
    if (pressed || distGoal > 520) return { kind: 'pass', x: attack.x, y: attack.y };
    return { kind: 'carry', x: attack.x, y: attack.y };
  }

  // Goalkeeper: hold the line, rush a loose ball in the box, dive at shots.
  if (p.role === 'GK') {
    const inBox = myGoalDist < 200;
    const shotComing = !ball.owner && ballSpeed(ball) > 420 && ((team === 'home' && ball.vx < 0) || (team === 'away' && ball.vx > 0));
    if (shotComing) return { kind: 'dive', x: ball.x, y: ball.y };
    if (bb.ballLoose && inBox) return { kind: 'chase', x: ball.x + ball.vx * 0.25, y: ball.y + ball.vy * 0.25 };
    // Hold the line: shuffle along the goal mouth, tracking the ball's y.
    const gx = own.x + (team === 'home' ? 34 : -34);
    const gy = CY + (ball.y - CY) * 0.55;
    return { kind: 'hold', x: gx, y: gy };
  }

  // A pass is in flight to me: run onto it, at its landing point.
  if (match.passFlight && match.passFlight.target === p && match.now < match.passFlight.until) {
    return { kind: 'chase', x: ball.x + ball.vx * 0.3, y: ball.y + ball.vy * 0.3 };
  }

  if (teamHasBall) {
    // Support: offer a passing lane ahead of the carrier, spaced from
    // teammates; forwards run off the last shoulder.
    const carrier = ball.owner;
    const dir = team === 'home' ? 1 : -1;
    if (p.role === 'FW') {
      return { kind: 'support', x: carrier.x + dir * 190, y: p.homeY < 0.5 ? PITCH.y + PITCH.h * 0.3 : PITCH.y + PITCH.h * 0.7 };
    }
    const lx = carrier.x + dir * 130;
    const ly = PITCH.y + p.homeY * PITCH.h + (carrier.y - (PITCH.y + p.homeY * PITCH.h)) * 0.25;
    return { kind: 'support', x: lx, y: ly };
  }

  // Nobody has it, or the opponent has it.
  const oppHasBall = ball.owner && ball.owner.team !== team;
  const attackSide = team === 'home' ? ball.x > PITCH.x + PITCH.w * tempo.pressLine : ball.x < PITCH.x + PITCH.w * (1 - tempo.pressLine);
  if (bb.ballLoose) {
    // Loose ball: the nearest three chase its landing point, leading it —
    // chasing the ball's current spot never catches a rolling ball.
    const mates = opts.mates;
    const sorted = [...mates].filter((m) => m.role !== 'GK').sort((a, b) => (a.bb?.distBall ?? 9999) - (b.bb?.distBall ?? 9999));
    if (sorted[0] === p || sorted[1] === p || sorted[2] === p) return { kind: 'chase', x: ball.x + ball.vx * 0.25, y: ball.y + ball.vy * 0.25 };
    return { kind: 'hold', x: PITCH.x + p.homeX * PITCH.w * (team === 'home' ? 1 : -1) + (team === 'home' ? 0 : PITCH.w), y: PITCH.y + p.homeY * PITCH.h };
  }
  if (oppHasBall) {
    // Press: the nearest outfield player ALWAYS presses the carrier — a
    // team that never presses never wins the ball back. The second
    // nearest cuts the passing lane when the ball is high, and drops to
    // press as well when the ball is deep in our own half.
    const mates = opts.mates.filter((m) => m.role !== 'GK');
    const sorted = [...mates].sort((a, b) => (a.bb?.distBall ?? 9999) - (b.bb?.distBall ?? 9999));
    if (sorted[0] === p) return { kind: 'press', x: ball.owner.x + ball.owner.vx * 0.3, y: ball.owner.y + ball.owner.vy * 0.3 };
    if (sorted[1] === p) {
      if (attackSide) {
        return { kind: 'support', x: (ball.owner.x + attack.x) / 2, y: (ball.owner.y + attack.y) / 2 };
      }
      return { kind: 'press', x: ball.owner.x + ball.owner.vx * 0.3, y: ball.owner.y + ball.owner.vy * 0.3 };
    }
    const anchorX = PITCH.x + (team === 'home' ? p.homeX : 1 - p.homeX) * PITCH.w * 0.85 + (team === 'home' ? PITCH.x * 0.15 : PITCH.w * 0.15);
    return { kind: 'hold', x: anchorX, y: PITCH.y + p.homeY * PITCH.h };
  }
  void minState;
  return { kind: 'hold', x: PITCH.x + p.homeX * PITCH.w, y: PITCH.y + p.homeY * PITCH.h };
}

// Steer: priority truncation. Avoidance (separation) first, then seek the
// intent; the remaining budget goes to the lower behaviour, never the sum.
function steer(p, intent, mates, dt, paceBonus) {
  let tx = intent.x;
  let ty = intent.y;
  let speed = playerSpeed(p, intent.kind === 'press' || intent.kind === 'chase', paceBonus);
  // A diving keeper moves faster than his base pace — a dive is a lunge.
  if (intent.kind === 'dive') speed *= 1.7;
  let vx = 0;
  let vy = 0;
  // Separation first: push away from any teammate too close.
  for (const m of mates) {
    if (m === p) continue;
    const dx = p.x - m.x;
    const dy = p.y - m.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.01 && d < PLAYER_R * 2 + 4) {
      vx += (dx / d) * speed * 0.9;
      vy += (dy / d) * speed * 0.9;
    }
  }
  // Then seek, with the remaining budget.
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const arrive = Math.max(PLAYER_R, speed * dt);
  if (d > arrive) {
    const used = Math.hypot(vx, vy);
    const budget = Math.max(0, speed - used);
    vx += (dx / d) * budget;
    vy += (dy / d) * budget;
  }
  const mag = Math.hypot(vx, vy);
  if (mag > speed) { vx = (vx / mag) * speed; vy = (vy / mag) * speed; }
  movePlayer(p, vx, vy, dt);
  return { vx, vy };
}

// Act on the intent when the player has the ball.
function actWithBall(p, intent, ball, match, opts) {
  if (ball.owner !== p) return;
  const attack = goalTarget(p.team);
  if (intent.kind === 'shoot') {
    const dist = Math.hypot(attack.x - p.x, attack.y - p.y);
    if (dist < 300 && p.kickCooldown <= 0) {
      // Aim at the far corner, with error that shrinks when the shooter is
      // fresh and the shot is set — a tired shooter sprays it.
      const err = 34 + (1 - p.stamina / 130) * 52;
      const ty = attack.y + (Math.random() < 0.5 ? -1 : 1) * (GOAL.mouth / 2 - 14) + (Math.random() - 0.5) * err * 2;
      match.shoot(p, attack.x, ty, false);
      p.kickCooldown = 0.9;
    }
  } else if (intent.kind === 'pass') {
    if (p.kickCooldown <= 0) {
      const target = bestPassTarget(p, opts.mates, ball);
      if (target) {
        match.pass(p, target);
        p.kickCooldown = 0.8;
      }
    }
  }
}

// Best passing lane: the teammate with the clearest lane and the most
// space, preferring forward. A lane is clear when no opponent sits within
// 26 px of the segment.
export function bestPassTarget(p, mates, ball) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === p || m.role === 'GK') continue;
    const dx = m.x - ball.x;
    const dy = m.y - ball.y;
    const d = Math.hypot(dx, dy);
    if (d < 60 || d > 460) continue;
    const forward = p.team === 'home' ? dx : -dx;
    let blocked = false;
    for (const o of p.opponents || []) {
      // Distance from the opponent to the pass segment.
      const t = Math.max(0, Math.min(1, ((o.x - ball.x) * dx + (o.y - ball.y) * dy) / (d * d)));
      const px = ball.x + dx * t;
      const py = ball.y + dy * t;
      if (Math.hypot(o.x - px, o.y - py) < 26) { blocked = true; break; }
    }
    const score = forward * 0.9 - d * 0.55 + (blocked ? -400 : 120) + m.pace * 0.2;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

// Tackle: a pressing defender close to the carrier for a beat wins the
// ball; the ball pops loose toward the tackler's side.
export function tryTackle(defender, carrier, ball, match) {
  if (!carrier || ball.owner !== carrier) return false;
  const d = Math.hypot(defender.x - carrier.x, defender.y - carrier.y);
  if (d > PLAYER_R + BALL_R + 8) return false;
  defender.pressTime = (defender.pressTime || 0) + 1 / 60;
  if (defender.pressTime < 0.3) return false;
  const winChance = 0.55 + (defender.stamina - carrier.stamina) / 400;
  if (Math.random() > winChance) return false;
  defender.pressTime = 0;
  // A won tackle is a won ball: the tackler takes possession outright,
  // and the ball snaps to their feet on the next step. (Popping it loose
  // just handed it back to the carrier's supporting teammates.)
  ball.owner = defender;
  ball.vx = 0; ball.vy = 0;
  ball.lastTouch = defender.team;
  match.onTackleWon(defender, carrier);
  return true;
}

// Update one whole team for a fixed step. `isUser` marks the team the
// human plays; `skip` is the human-controlled player, driven by input.
export function updateTeam(team, mates, opponents, ball, match, opts, now, dt) {
  for (const p of mates) {
    p.opponents = opponents;
    perceive(p, ball, opponents, now);
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p.pressTime) p.pressTime = Math.max(0, p.pressTime - dt * 0.5);
    // The human's active player is driven by input, not by the FSM.
    if (opts.skip === p) continue;
    // Reaction delay: the FSM answers the world as it was a beat ago —
    // except a keeper facing a shot, who must react at once.
    const intentNow = decide(p, ball, team, match, { ...opts, mates });
    const urgent = intentNow.kind === 'dive' || (intentNow.kind === 'chase' && p.role === 'GK');
    if (!urgent && now - (p.lastDecision || 0) < REACT_DELAY && p.intent) {
      steer(p, p.intent, mates, dt, opts.paceBonus);
      continue;
    }
    const intent = intentNow;
    // Hysteresis: a state change needs a different intent and 0.35 s in
    // state — unless the new state is urgent (a dive).
    if (!p.intent || p.intent.kind !== intent.kind) {
      if (urgent || p.stateTime > 0.35 || !p.intent) {
        p.intent = intent;
        p.stateTime = 0;
        p.lastDecision = now;
      }
    } else {
      p.intent = intent;
    }
    p.stateTime += dt;
    steer(p, p.intent, mates, dt, opts.paceBonus);
    actWithBall(p, p.intent, ball, match, { ...opts, mates });
    // Pressing tackles: the nearest defender presses the carrier.
    if (ball.owner && ball.owner.team !== team && p.role !== 'GK') {
      tryTackle(p, ball.owner, ball, match);
    }
  }
  // Separation between teammates is handled inside steer; cross-team
  // separation keeps bodies from overlapping at the ball.
  for (const a of mates) {
    for (const b of opponents) separate(a, b);
  }
}
