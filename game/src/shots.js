// HARBOUR ROAR — screenshot staging. The scenes behind
// ?shot=roar|thunderstrike|hub|fulltime. Each one plays the real rules
// forward from a fresh state with a seeded autopilot (both teams driven by
// the real AI), then sets the scoreboard, clock and Roar to the frame the
// brief specifies — the same values a real match can reach — and the real
// render code draws the frame. The same seed always gives the same frame.

import { CY, GOAL_RX, PITCH } from './pitch.js';
import { THUNDER_SPEED, kick, stepBall } from './ball.js';
import { createMatch, stepMatch } from './match.js';
import { createSeason } from './season.js';
import { goalEruption } from './roar.js';

const STEP = 1 / 60;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Run `fn` with Math.random replaced by a seeded generator, so the staged
// frame is the same every run.
function seeded(seed, fn) {
  const real = Math.random;
  Math.random = mulberry32(seed);
  try {
    return fn();
  } finally {
    Math.random = real;
  }
}

function simulate(match, seconds, input) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) {
    stepMatch(match, STEP, input || {});
    if (match.phase === 'fulltime') break;
  }
}

function emptyInput() {
  return { up: false, down: false, left: false, right: false, sprint: false, shoot: false, passPressed: false, switchPressed: false, clickTarget: null };
}

// Cover: live 2nd-half match, ARUS 2–1 KARANG, 63:12, Roar near full, the
// ball mid-pass with a visible trail to a named teammate.
function stageRoar(game) {
  const season = createSeason();
  season.matchday = 4;
  const match = createMatch(season, 'karang', { autoplay: true, onEvent: () => {} });
  seeded(20261207, () => simulate(match, 16, emptyInput()));
  match.phase = 'play';
  match.half = 2;
  match.clock = 63 * 60 + 12;
  match.scoreHome = 2;
  match.scoreAway = 1;
  match.roar.value = 92;
  match.roar.full = false;
  // A staged frame is a clean live frame: no leftover goal banner,
  // particles or flare from the simulated play.
  match.roar.banner = null;
  match.roar.particles = [];
  match.roar.flash = 0;
  match.roar.crowd = 0;
  // A pass in flight: from Dedi Kurnia to Fajar Ramadhan, with a trail.
  const passer = match.home[3];
  const target = match.home[5];
  match.ball.owner = null;
  match.ball.trail.length = 0; // a fresh trail for this pass only.
  match.ball.x = passer.x + 40;
  match.ball.y = passer.y - 20;
  kick(match.ball, target.x, target.y, 560, 0, 'home');
  // Let the pass travel a few steps so the trail is visible in the frame.
  for (let i = 0; i < 12; i++) stepBall(match.ball, STEP, () => {});
  match.passTarget = target;
  match.passTargetUntil = match.now + 2;
  match.active = passer;
  match.autoplay = false;
  game.season = season;
  game.match = match;
  game.screen = 'match';
  return game;
}

// Thunderstrike: Roar full and spent, the shot released with a light
// trail, the keeper mid-dive and late, floodlights flaring, the crowd
// erupting, the THUNDERSTRIKE banner up.
function stageThunderstrike(game) {
  const season = createSeason();
  season.matchday = 4;
  const match = createMatch(season, 'karang', { autoplay: true, onEvent: () => {} });
  seeded(20261208, () => simulate(match, 20, emptyInput()));
  match.phase = 'play';
  match.half = 2;
  match.clock = 71 * 60 + 20;
  match.scoreHome = 3;
  match.scoreAway = 1;
  match.roar.value = 0;
  match.roar.full = false;
  match.roar.strikes = 1;
  // The shot: Galih Nugroho has just released it from outside the box.
  const shooter = match.home[6];
  shooter.x = GOAL_RX - 300;
  shooter.y = CY - 60;
  match.ball.owner = null;
  match.ball.trail.length = 0; // a fresh trail for this strike only.
  match.ball.x = shooter.x + 30;
  match.ball.y = shooter.y - 10;
  kick(match.ball, GOAL_RX + 10, CY + 30, THUNDER_SPEED, 320, 'home');
  match.ball.thunder = true;
  // Let the strike travel a few steps so the light trail is visible.
  for (let i = 0; i < 6; i++) stepBall(match.ball, STEP, () => {});
  // The keeper dives the wrong way, late — out off his line, stretched
  // toward the ball's line, with the dive's speed still on him.
  const gk = match.away[0];
  gk.x = GOAL_RX - 110;
  gk.y = CY + 52;
  gk.vx = 190; gk.vy = 240;
  goalEruption(match.roar, GOAL_RX, CY, true);
  match.active = shooter;
  match.autoplay = false;
  game.season = season;
  game.match = match;
  game.screen = 'match';
  return game;
}

// Season hub at matchday 4 of 7: a table with results, a grudge note,
// upgrade levels, coins, cabinet 9/24, a boot-race leader.
function demoSeason() {
  const s = createSeason();
  s.matchday = 4;
  s.coins = 340;
  s.table.arus = { id: 'arus', p: 3, w: 2, d: 1, l: 0, gf: 7, ga: 3, pts: 7 };
  s.table.karang = { id: 'karang', p: 3, w: 2, d: 0, l: 1, gf: 6, ga: 4, pts: 6 };
  s.table.mercu = { id: 'mercu', p: 3, w: 1, d: 2, l: 0, gf: 5, ga: 4, pts: 5 };
  s.table.galangan = { id: 'galangan', p: 3, w: 1, d: 1, l: 1, gf: 4, ga: 4, pts: 4 };
  s.table.tanjong = { id: 'tanjong', p: 3, w: 1, d: 1, l: 1, gf: 3, ga: 3, pts: 4 };
  s.table.ombak = { id: 'ombak', p: 3, w: 0, d: 2, l: 1, gf: 3, ga: 5, pts: 2 };
  s.table.pasang = { id: 'pasang', p: 3, w: 0, d: 1, l: 2, gf: 2, ga: 5, pts: 1 };
  s.table.surya = { id: 'surya', p: 3, w: 0, d: 1, l: 2, gf: 2, ga: 6, pts: 1 };
  s.upgrades = { boots: 2, loom: 1, lights: 1, rig: 1 };
  s.boot = { 'Galih Nugroho': 4, 'Fajar Ramadhan': 2, 'Andi Wijaya': 3, 'Eko Prasetyo': 2, 'Dedi Kurnia': 1 };
  s.trophiesWon = {
    md1: 'MD1', md2: 'MD2', md3: 'MD3', clean1: 'MD2', thunder1: 'MD1',
    thunder3: 'MD3', passer: 'MD2', derby: 'MD3', roar5: 'MD3',
  };
  s.log = [
    { md: 1, home: 'arus', away: 'karang', hs: 3, as: 0, scorers: [{ name: 'Galih Nugroho', team: 'home', minute: 12, thunder: true }, { name: 'Fajar Ramadhan', team: 'home', minute: 41 }, { name: 'Galih Nugroho', team: 'home', minute: 78, thunder: true }], sim: false },
    { md: 2, home: 'arus', away: 'mercu', hs: 2, as: 1, scorers: [{ name: 'Dedi Kurnia', team: 'home', minute: 23 }, { name: 'Galih Nugroho', team: 'home', minute: 66 }], sim: false },
    { md: 3, home: 'arus', away: 'tanjong', hs: 2, as: 2, scorers: [{ name: 'Fajar Ramadhan', team: 'home', minute: 9 }, { name: 'Galih Nugroho', team: 'home', minute: 88, thunder: true }], sim: false },
  ];
  s.grudges = { karang: { text: 'remember the 3–0 — they park the bus today', until: 11 } };
  s.thunderSeason = 3;
  s.cleanSheets = 1;
  return s;
}

function stageHub(game) {
  game.season = demoSeason();
  game.screen = 'hub';
  return game;
}

// Full-time: a finished match with scorers, the table moved, the cabinet
// and the boot race on show.
function stageFullTime(game) {
  const season = demoSeason();
  const match = createMatch(season, 'karang', { autoplay: true, onEvent: () => {} });
  seeded(20261209, () => simulate(match, 12, emptyInput()));
  match.phase = 'fulltime';
  match.ended = true;
  match.half = 2;
  match.clock = 5400;
  match.scoreHome = 3;
  match.scoreAway = 1;
  match.scorers = [
    { name: 'Galih Nugroho', team: 'home', minute: 12, thunder: true },
    { name: 'Fajar Ramadhan', team: 'home', minute: 41, thunder: false },
    { name: 'Andi Wijaya', team: 'away', minute: 55, thunder: false },
    { name: 'Galih Nugroho', team: 'home', minute: 78, thunder: true },
  ];
  match.result = { home: 3, away: 1, scorers: match.scorers, win: true, draw: false, stats: match.stats, opponentId: 'karang', goldenGoal: false, roarFills: 2 };
  game.season = season;
  game.match = match;
  game.screen = 'fulltime';
  return game;
}

// Set `game` to the named scene and return the screen to draw.
export function stageShot(name, game) {
  if (name === 'thunderstrike') return stageThunderstrike(game);
  if (name === 'hub') return stageHub(game);
  if (name === 'fulltime') return stageFullTime(game);
  return stageRoar(game);
}
