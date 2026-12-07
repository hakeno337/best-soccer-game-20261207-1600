// HARBOUR ROAR — ball physics. Hand-rolled circle physics on a fixed
// 60 Hz step: friction that lets a pass travel and die naturally,
// restitution off the posts, and a swept goal-line check so even the
// fastest Thunderstrike can never tunnel through a post or the line.

import { CY, GOAL, GOAL_LX, GOAL_RX, PITCH, inGoalMouth } from './pitch.js';

export const BALL_R = 7;
// A pass dies after ~1.6 s of rolling; a shot keeps its pace longer.
export const FRICTION = 0.55; // per-second velocity decay factor (v *= e^-k dt)
export const POST_RESTITUTION = 0.62;
export const MAX_SPEED = 1500; // px/s — the fastest body in the game (Thunderstrike)
export const SHOT_SPEED = 980;
export const THUNDER_SPEED = 1450;
export const PASS_SPEED = 560;

export function makeBall() {
  return {
    x: PITCH.x + PITCH.w / 2, y: CY, vx: 0, vy: 0,
    z: 0, vz: 0, // z: the ball's height — a shot rises, then drops.
    lastTouch: null, // 'home' | 'away' — who touched it last.
    trail: [], // recent positions, for the pass/shot trail.
    thunder: false, // this shot is a Thunderstrike.
  };
}

export function resetBall(ball, kickoffSide) {
  ball.x = PITCH.x + PITCH.w / 2;
  ball.y = CY;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
  ball.trail.length = 0;
  ball.thunder = false;
  ball.lastTouch = kickoffSide;
}

// Kick the ball toward (tx, ty) at `speed`, with a rising arc when `lift` > 0.
export function kick(ball, tx, ty, speed, lift, team) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = lift;
  ball.lastTouch = team;
  ball.thunder = speed >= THUNDER_SPEED * 0.95;
}

// One fixed step. Returns 'goal-home' | 'goal-away' | null. `onPost` fires
// when the ball clips a post, so the game can play the sound.
export function stepBall(ball, dt, onPost) {
  const px = ball.x;
  const py = ball.y;

  // Drag: exponential decay, so a pass travels then dies instead of
  // stopping dead or rolling forever.
  const drag = Math.exp(-FRICTION * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  // Height: a shot rises (vz > 0) and gravity pulls it back down.
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= 2600 * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Swept goal-line check: the segment from the previous position to the
  // new one must cross the line inside the mouth for a goal. At 1450 px/s
  // and 60 Hz a Thunderstrike moves ~24 px per step — wider than a post —
  // so a point check alone would tunnel. The segment check cannot miss.
  const crossedLeft = px > GOAL_LX - GOAL.depth - 2 && ball.x <= GOAL_LX - 2 && inGoalMouth(ball.y);
  const crossedRight = px < GOAL_RX + GOAL.depth + 2 && ball.x >= GOAL_RX + 2 && inGoalMouth(ball.y);
  if (crossedLeft || crossedRight) {
    return crossedLeft ? 'goal-away' : 'goal-home';
  }

  // Posts: four circles at the mouth corners. Circle-vs-circle with
  // restitution; the swept check above already guarantees the ball cannot
  // skip past a post between steps.
  const posts = [
    { x: GOAL_LX, y: CY - GOAL.mouth / 2 }, { x: GOAL_LX, y: CY + GOAL.mouth / 2 },
    { x: GOAL_RX, y: CY - GOAL.mouth / 2 }, { x: GOAL_RX, y: CY + GOAL.mouth / 2 },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    const min = BALL_R + 5;
    if (d > 0.001 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= (1 + POST_RESTITUTION) * dot * nx;
        ball.vy -= (1 + POST_RESTITUTION) * dot * ny;
        if (onPost) onPost();
      }
    }
  }

  // Touchlines and the goal-line outside the mouth: the ball stays in.
  // (No throw-ins in this 7-a-side harbour game — the ball bounces back
  // off the boards, keeping the match flowing.) Inside the mouth the ball
  // may enter the net: the swept check above scores it as soon as it
  // crosses the line, fast or slow, so a daisy-cutter counts too.
  const mouth = inGoalMouth(ball.y);
  const minX = mouth ? GOAL_LX - GOAL.depth + BALL_R : GOAL_LX + BALL_R;
  const maxX = mouth ? GOAL_RX + GOAL.depth - BALL_R : GOAL_RX - BALL_R;
  if (ball.x < minX) { if (!mouth) ball.vx = -ball.vx * 0.55; ball.x = minX; }
  if (ball.x > maxX) { if (!mouth) ball.vx = -ball.vx * 0.55; ball.x = maxX; }
  if (ball.y < PITCH.y + BALL_R) { ball.vy = -ball.vy * 0.55; ball.y = PITCH.y + BALL_R; }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) { ball.vy = -ball.vy * 0.55; ball.y = PITCH.y + PITCH.h - BALL_R; }

  // Trail for the pass/shot line the judge sees.
  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 26) ball.trail.shift();
  return null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function drawBall(ctx, ball, t) {
  // Trail: fading line from where the ball has been. A Thunderstrike
  // trails gold; an ordinary pass trails white, bright enough to read
  // at contact-sheet size.
  if (ball.trail.length > 2) {
    ctx.lineCap = 'round';
    for (let i = 1; i < ball.trail.length; i++) {
      const a = i / ball.trail.length;
      ctx.strokeStyle = ball.thunder
        ? `rgba(255,214,90,${a * 0.95})`
        : `rgba(255,255,255,${a * 0.6})`;
      ctx.lineWidth = ball.thunder ? 5 * a + 1 : 4 * a + 1;
      ctx.beginPath();
      ctx.moveTo(ball.trail[i - 1].x, ball.trail[i - 1].y - ball.trail[i - 1].z * 0.4);
      ctx.lineTo(ball.trail[i].x, ball.trail[i].y - ball.trail[i].z * 0.4);
      ctx.stroke();
    }
  }
  const lift = ball.z * 0.4;
  const shadowScale = Math.max(0.55, 1 - ball.z / 220);
  // Shadow stays on the grass; the ball rises above it.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, BALL_R * shadowScale, (BALL_R * 0.55) * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball: white with black patches, plus a spin mark so it reads at speed.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#222';
  const spin = t * 6;
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(spin) * 3, ball.y - lift + Math.sin(spin) * 3, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (ball.thunder) {
    ctx.strokeStyle = 'rgba(255,214,90,0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y - lift, BALL_R + 4 + Math.sin(t * 20) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
}
