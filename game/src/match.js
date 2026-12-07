// HARBOUR ROAR — the match. One job: a match that can be played to its
// end. Clock, halves, score, kickoff, goals, the human's controls, and the
// bridge to the Roar, the AI and the season. Everything the screens show
// about a match comes from here.

import { BALL_R, PASS_SPEED, SHOT_SPEED, THUNDER_SPEED, ballSpeed, drawBall, kick, makeBall, resetBall, stepBall } from './ball.js';
import { CY, GOAL_LX, GOAL_RX, H, HUD_H, PITCH, W, drawPitch } from './pitch.js';
import { PLAYER_R, drawPlayer, drainStamina, makePlayer, movePlayer, placeTeam, playerSpeed } from './players.js';
import { bestPassTarget, updateTeam } from './ai.js';
import { ROAR_PER_GOAL, ROAR_PER_PASS, ROAR_PER_TACKLE, addRoar, drawRoarFx, drawRoarMeter, goalEruption, makeRoar, spendRoar, stepRoar } from './roar.js';
import { RIVAL_NAMES, USER_BENCH, USER_SQUAD, clubById } from './data.js';
import { isCupTie, recordResult, upgradeBonuses } from './season.js';

export const HALF_SECONDS = 90; // real seconds per half; 2 halves = a match.
export const MATCH_CLOCK_RATE = 30; // match-seconds per real second (90:00 in 180 s).
export const HALF_CLOCK = 45 * 60;

function rivalSquad(clubId) {
  const names = RIVAL_NAMES[clubId] || RIVAL_NAMES.karang;
  const roles = ['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW'];
  const nums = [1, 2, 5, 8, 10, 9, 7];
  return roles.map((role, i) => ({
    name: names[i], nick: '', role, num: nums[i],
    stamina: 82 + (i % 3) * 4, pace: 68 + (i % 4) * 5, shot: role === 'FW' ? 84 : 55, pass: 72 + (i % 3) * 4,
  }));
}

export function createMatch(season, opponentId, opts) {
  const opp = clubById(opponentId);
  const homeClub = clubById('arus');
  const bonuses = season ? upgradeBonuses(season) : { pace: 0, shot: 0, pass: 0, stamina: 0, gk: 0, lights: 0 };
  const home = USER_SQUAD.map((d, i) => makePlayer(d, 'home', homeClub, i));
  const away = rivalSquad(opponentId).map((d, i) => makePlayer(d, 'away', opp, i));
  const m = {
    season, opponentId, opp, homeClub,
    home, away,
    ball: makeBall(),
    roar: makeRoar(),
    bonuses,
    phase: 'kickoff', // kickoff | play | goal | halftime | fulltime
    phaseTime: 0,
    half: 1,
    clock: 0, // match-seconds elapsed (0..5400).
    scoreHome: 0, scoreAway: 0,
    scorers: [], // { name, team, minute, thunder }
    stats: { passes: 0, passesDone: 0, tackles: 0, shots: 0, possessionHome: 0, possessionAway: 0 },
    active: home[5], // Fajar Ramadhan starts as the controlled player.
    kickoffTeam: 'home',
    charge: 0, charging: false,
    passTarget: null, passTargetUntil: 0,
    passFlight: null, // { target, until } — a pass in the air.
    goldenGoal: false,
    result: null, // { home, away, scorers, ... } once the match ends.
    autoplay: !!(opts && opts.autoplay),
    onEvent: (opts && opts.onEvent) || (() => {}),
    now: 0,
    ended: false,
  };
  placeTeam(home, true);
  placeTeam(away, false);
  m.ball.owner = home[5];
  snapBallToOwner(m);
  return m;
}

function snapBallToOwner(m) {
  const o = m.ball.owner;
  if (!o) return;
  m.ball.x = o.x + o.face * (PLAYER_R + BALL_R + 1);
  m.ball.y = o.y;
  m.ball.vx = 0; m.ball.vy = 0; m.ball.z = 0; m.ball.vz = 0;
}

// Resume after half-time: the away side kicks off the second half.
export function resumeSecondHalf(m) {
  m.phase = 'kickoff';
  m.phaseTime = 0;
  m.kickoffTeam = 'away';
  placeTeam(m.home, true);
  placeTeam(m.away, false);
  resetBall(m.ball, 'away');
  m.ball.owner = m.away[5];
  snapBallToOwner(m);
  if (!m.autoplay) switchActive(m, m.home[5]);
  m.onEvent('whistle');
}

export function matchClockText(m) {
  const total = Math.min(m.clock, 5400);
  const mm = Math.floor(total / 60);
  const ss = Math.floor(total % 60);
  const half = m.half === 1 ? '1ST' : '2ND';
  return `${half} ${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

// ---- the human's actions (also called by the AI for its own team) ----

export function doPass(m, passer) {
  const target = m.passTarget && m.now < m.passTargetUntil ? m.passTarget : bestPassTarget(passer, passer.team === 'home' ? m.home : m.away, m.ball);
  if (!target) return false;
  const lead = 0.28;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const dist = Math.hypot(tx - m.ball.x, ty - m.ball.y);
  const speed = PASS_SPEED * (1 + m.bonuses.pass) * Math.min(1.25, 0.7 + dist / 700);
  kick(m.ball, tx, ty, speed, 0, passer.team);
  m.ball.owner = null;
  m.passFlight = { target, until: m.now + 2.2, passer };
  m.stats.passes += 1;
  m.onEvent('kick');
  return true;
}

export function doShoot(m, shooter, charge) {
  const attack = shooter.team === 'home' ? { x: GOAL_RX, y: CY } : { x: GOAL_LX, y: CY };
  const thunder = shooter.team === 'home' && spendRoar(m.roar);
  const power = thunder ? 1 : 0.55 + charge * 0.45;
  const speed = thunder ? THUNDER_SPEED : SHOT_SPEED * power * (1 + m.bonuses.shot);
  // Aim at the far corner from the keeper, with error that shrinks when
  // the shooter is fresh and the shot is charged.
  const err = (1 - shooter.stamina / 140) * 34 + (1 - charge) * 26;
  const ty = attack.y + (shooter.y < CY ? -1 : 1) * (44 + Math.random() * 26) + (Math.random() - 0.5) * err;
  kick(m.ball, attack.x, ty, speed, thunder ? 320 : 150 + charge * 160, shooter.team);
  m.ball.owner = null;
  m.ball.lastShooter = shooter;
  m.stats.shots += 1;
  m.onEvent(thunder ? 'thunder' : 'shoot');
  return thunder;
}

export function onTackleWon(m, defender) {
  if (defender.team === 'home') {
    addRoar(m.roar, ROAR_PER_TACKLE, m.bonuses.lights);
    m.stats.tackles += 1;
    m.onEvent('tackle');
  }
}

// ---- possession ----

function updatePossession(m) {
  const b = m.ball;
  if (b.owner) return;
  // The nearest player within reach takes the ball. A fast ball can still
  // be trapped when it arrives at a player's feet — that is how a keeper
  // saves a shot — so the reach is wider than the slow-ball radius and
  // has no speed gate; a slower ball is taken from further out.
  let best = null;
  let bd = Infinity;
  for (const p of [...m.home, ...m.away]) {
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < bd) { bd = d; best = p; }
  }
  if (!best) return;
  const close = bd < PLAYER_R + BALL_R + 4;
  const slowNear = ballSpeed(b) < 340 && bd < PLAYER_R + BALL_R + 12;
  if (close || slowNear) {
    b.owner = best;
    b.lastTouch = best.team;
    snapBallToOwner(m);
    // A completed pass: the intended receiver took it.
    if (m.passFlight && m.passFlight.target === best && m.now < m.passFlight.until) {
      m.stats.passesDone += 1;
      if (best.team === 'home') {
        addRoar(m.roar, ROAR_PER_PASS, m.bonuses.lights);
        m.onEvent('pass');
      }
      m.passFlight = null;
    }
    // Possession changed: the human's active player follows the ball.
    if (best.team === 'home' && !m.autoplay) switchActive(m, best);
  }
}

function switchActive(m, to) {
  if (!to || to.team !== 'home') return;
  m.active = to;
}

// ---- the fixed step ----

export function stepMatch(m, dt, input) {
  m.now += dt;
  stepRoar(m.roar, dt);

  if (m.phase === 'kickoff') {
    m.phaseTime += dt;
    if (m.phaseTime > 1.1) { m.phase = 'play'; m.phaseTime = 0; }
    return;
  }
  if (m.phase === 'goal') {
    m.phaseTime += dt;
    if (m.phaseTime > 2.4) {
      m.phase = 'kickoff'; m.phaseTime = 0;
      m.kickoffTeam = m.kickoffTeam === 'home' ? 'away' : 'home';
      placeTeam(m.home, true);
      placeTeam(m.away, false);
      resetBall(m.ball, m.kickoffTeam);
      m.ball.owner = m.kickoffTeam === 'home' ? m.home[5] : m.away[5];
      snapBallToOwner(m);
      if (m.kickoffTeam === 'home' && !m.autoplay) switchActive(m, m.home[5]);
    }
    return;
  }
  if (m.phase === 'halftime' || m.phase === 'fulltime') return;

  // Clock runs only in play.
  m.clock += dt * MATCH_CLOCK_RATE;
  if (m.clock >= HALF_CLOCK && m.half === 1) {
    m.half = 2;
    m.phase = 'halftime';
    m.phaseTime = 0;
    if (m.season) m.season.halfTimeTrailing = m.scoreHome < m.scoreAway;
    m.onEvent('whistle');
    return;
  }
  if (m.clock >= HALF_CLOCK * 2) {
    if (m.scoreHome === m.scoreAway && m.season && isCupTie(m.season)) {
      m.goldenGoal = true; // matchday 7, level: next goal wins.
    } else {
      endMatch(m);
      return;
    }
  }

  // Possession: the ball rides with its owner.
  if (m.ball.owner) snapBallToOwner(m);
  else {
    const goal = stepBall(m.ball, dt, () => m.onEvent('post'));
    if (goal) { onGoal(m, goal); return; }
  }
  updatePossession(m);

  // Human input drives the active player; the AI drives everyone else.
  handleInput(m, dt, input);
  updateTeam('home', m.home, m.away, m.ball, matchApi(m), { temperament: 'balanced', paceBonus: m.bonuses.pace, skip: m.autoplay ? null : m.active }, m.now, dt);
  updateTeam('away', m.away, m.home, m.ball, matchApi(m), { temperament: m.opp.temperament, paceBonus: 0, skip: null }, m.now, dt);

  // Stamina: sprinting and pressing drain it; walking recovers a little.
  for (const p of [...m.home, ...m.away]) {
    const sprinting = p === m.active && !!(input && input.sprint);
    drainStamina(p, dt, sprinting, p.intent && p.intent.kind === 'press');
  }
  if (m.ball.owner) {
    if (m.ball.owner.team === 'home') m.stats.possessionHome += dt;
    else m.stats.possessionAway += dt;
  }
  if (m.passFlight && m.now > m.passFlight.until) m.passFlight = null;
}

// The small API the AI calls back into. Kept on the match so ai.js never
// reaches into match internals.
let apiCache = null;
function matchApi(m) {
  if (apiCache && apiCache.m === m) return apiCache.api;
  const api = {
    get passFlight() { return m.passFlight; },
    get now() { return m.now; },
    shoot: (p, x, y, thunder) => {
      if (p.team === 'home' && m.roar.full) return doShoot(m, p, 1);
      return doShoot(m, p, 0.7);
    },
    pass: (p, target) => { m.passTarget = target; m.passTargetUntil = m.now + 0.4; return doPass(m, p); },
    onTackleWon: (defender) => onTackleWon(m, defender),
  };
  apiCache = { m, api };
  return api;
}

function handleInput(m, dt, input) {
  const p = m.active;
  if (!p || m.autoplay) return;
  if (m.ball.owner === p) {
    // Shooting: hold to charge, release to fire.
    if (input.shoot) {
      m.charging = true;
      m.charge = Math.min(1, m.charge + dt / 0.7);
    } else if (m.charging) {
      doShoot(m, p, m.charge);
      m.charging = false;
      m.charge = 0;
    }
    if (input.passPressed) {
      if (input.clickTarget) {
        const t = [...m.home].find((q) => q !== p && Math.hypot(q.x - input.clickTarget.x, q.y - input.clickTarget.y) < 60);
        if (t) { m.passTarget = t; m.passTargetUntil = m.now + 0.4; }
      }
      doPass(m, p);
    }
  } else {
    if (input.passPressed) {
      // Off the ball, pass asks for a switch to the nearest man.
      switchActive(m, nearestToBall(m, m.home));
    }
  }
  if (input.switchPressed) switchActive(m, nearestToBall(m, m.home, p));
  // Movement: arrows/WASD, Shift to sprint.
  let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const mag = Math.hypot(mx, my);
  if (mag > 0) { mx /= mag; my /= mag; }
  const speed = playerSpeed(p, !!input.sprint, m.bonuses.pace);
  movePlayer(p, mx * speed, my * speed, dt);
  p.sprinting = !!input.sprint && mag > 0;
  // The pass target line, so a pass can be aimed by eye.
  if (m.ball.owner === p && m.passTarget && m.now < m.passTargetUntil) {
    m.passTargetUntil = m.now + 0.15;
  }
}

function nearestToBall(m, team, exclude) {
  const b = m.ball;
  let best = null;
  let bd = Infinity;
  for (const p of team) {
    if (p === exclude || p.role === 'GK') continue;
    const d = Math.hypot(p.x - b.x, p.y - b.y);
    if (d < bd) { bd = d; best = p; }
  }
  return best || team[0];
}

function onGoal(m, goal) {
  const homeScored = goal === 'goal-home';
  const shooter = m.ball.lastShooter;
  const minute = Math.max(1, Math.floor(m.clock / 60));
  // Debug log kept on the match so headless runs can audit every goal.
  (m.goalLog = m.goalLog || []).push({
    goal, minute, shooter: shooter ? shooter.name : null,
    speed: Math.round(ballSpeed(m.ball)), x: Math.round(m.ball.x), y: Math.round(m.ball.y),
    owner: m.ball.owner ? m.ball.owner.name : null,
  });
  if (homeScored) m.scoreHome += 1; else m.scoreAway += 1;
  const thunder = !!m.ball.thunder;
  if (shooter) {
    m.scorers.push({ name: shooter.name, team: shooter.team, minute, thunder });
  }
  const gx = homeScored ? GOAL_RX : GOAL_LX;
  goalEruption(m.roar, gx, CY, thunder);
  if (homeScored) {
    addRoar(m.roar, ROAR_PER_GOAL, m.bonuses.lights);
    m.onEvent('goal');
  } else {
    m.onEvent('concede');
  }
  m.phase = 'goal';
  m.phaseTime = 0;
  m.ball.thunder = false;
  if (m.goldenGoal) {
    endMatch(m);
  }
}

function endMatch(m) {
  m.phase = 'fulltime';
  m.phaseTime = 0;
  m.ended = true;
  const homeWin = m.scoreHome > m.scoreAway;
  m.result = {
    home: m.scoreHome, away: m.scoreAway,
    scorers: m.scorers,
    win: homeWin, draw: m.scoreHome === m.scoreAway,
    stats: m.stats,
    opponentId: m.opponentId,
    goldenGoal: m.goldenGoal,
    roarFills: m.roar.fills,
  };
  m.onEvent('whistle');
  if (m.season) recordResult(m.season, m.result);
}

// ---- rendering ----

export function renderMatch(ctx, m, t) {
  drawPitch(ctx, t, m.roar.crowd);
  // Pass lane preview: a dotted line from the carrier to the target.
  if (m.ball.owner && m.passTarget && m.now < m.passTargetUntil) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.setLineDash([8, 7]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(m.ball.x, m.ball.y);
    ctx.lineTo(m.passTarget.x, m.passTarget.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,214,90,0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(m.passTarget.x, m.passTarget.y, PLAYER_R + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Name labels only where they can be read: the active player, the ball
  // owner, the pass target, and anyone near the ball. Every shirt carries
  // its number, so the teams stay readable without a pile of overlapping
  // labels when play bunches up.
  const nearBall = (p) => Math.hypot(p.x - m.ball.x, p.y - m.ball.y) < 260;
  const labelFor = (p) => p === m.active || p === m.ball.owner || p === m.passTarget || nearBall(p);
  for (const p of m.away) drawPlayer(ctx, p, t, false, labelFor(p));
  for (const p of m.home) drawPlayer(ctx, p, t, p === m.active && !m.autoplay, labelFor(p));
  drawBall(ctx, m.ball, t);
  drawRoarFx(ctx, m.roar, t);
  drawHud(ctx, m);
  // Charge bar while the shot is being wound up.
  if (m.charging && m.ball.owner === m.active) {
    const bw = 120;
    const bx = m.active.x - bw / 2;
    const by = m.active.y - PLAYER_R - 34;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 10);
    ctx.fillStyle = m.roar.full ? '#ffd65a' : '#ffffff';
    ctx.fillRect(bx, by, bw * m.charge, 8);
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.fillText(m.roar.full ? 'THUNDERSTRIKE' : 'SHOT POWER', m.active.x, by - 5);
  }
  if (m.phase === 'kickoff') {
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.fillText(m.half === 1 ? 'KICK OFF — MATCHDAY' : 'SECOND HALF', W / 2, 200);
  }
  if (m.goldenGoal && m.phase === 'play') {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd65a';
    ctx.fillText('GOLDEN GOAL — NEXT GOAL WINS', W / 2, 130);
  }
}

function drawHud(ctx, m) {
  // Top bar.
  ctx.fillStyle = 'rgba(10,16,24,0.92)';
  ctx.fillRect(0, 0, W, HUD_H);
  ctx.fillStyle = '#f5a623';
  ctx.fillRect(0, HUD_H - 3, W, 3);
  // Scoreboard, centre.
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  const score = `${m.homeClub.short} ${m.scoreHome}–${m.scoreAway} ${m.opp.short}`;
  ctx.fillText(score, W / 2, 24);
  // Clock, right of the scoreboard.
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd65a';
  ctx.fillText(matchClockText(m), W / 2 + 260, 24);
  // Matchday + opponent, left.
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText(`HARBOUR LEAGUE · MD ${m.season ? m.season.matchday : 1} OF 7`, 18, 24);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#c8d4e0';
  ctx.fillText(`${m.opp.name} — ${m.opp.temperament.toUpperCase()} · ${m.opp.ground}`, 18, 46);
  // Roar meter, under the scoreboard.
  drawRoarMeter(ctx, m.roar, W / 2 - 190, 44, 380);
  // Active player, bottom-left: name, role, stamina.
  const p = m.active;
  if (p && !m.autoplay) {
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${p.name} ${p.nick} · ${p.role} #${p.num}`, 18, H - 46);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = '#c8d4e0';
    ctx.fillText(`Stamina ${Math.round(p.stamina)} · WASD move · J pass · K shoot (hold) · L switch · Shift sprint`, 18, H - 24);
  }
}
