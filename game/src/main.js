// HARBOUR ROAR — boot and the fixed-step loop. One job: own the screen
// state machine (title → hub → match → half-time → full-time → hub),
// run the match on a fixed 60 Hz step with an accumulator, and draw the
// current screen every frame. Simulation always runs at 60 Hz; rendering
// follows the display. The game never reads the frame dt for motion.

import { H, W } from './pitch.js';
import { bindInput, consumeEdges, makeInput } from './input.js';
import { createMatch, renderMatch, resumeSecondHalf, stepMatch } from './match.js';
import { ballSpeed } from './ball.js';
import { buyUpgrade, createSeason, loadSeason, resetSeason, seasonOpponent } from './season.js';
import { drawCabinet, drawFullTime, drawHalfTime, drawHowTo, drawHub, drawTitle } from './screens.js';
import { clickUpgrades } from './upgrades.js';
import { makeAudio, playSound, setCrowd, unlockAudio } from './audio.js';
import { stageShot } from './shots.js';
import { USER_BENCH, clubById } from './data.js';
import { makePlayer } from './players.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const autoplay = params.get('autoplay') === '1';

const audio = makeAudio();
const input = makeInput();
bindInput(input, canvas, () => unlockAudio(audio));

const game = {
  screen: 'title',
  season: loadSeason(),
  match: null,
  buttons: [],
  tiles: [],
  subButtons: [],
  bench: USER_BENCH.map((b) => ({ ...b })),
  frozen: false, // ?shot= frames are staged and do not advance.
  fps: 0,
  frameCount: 0,
  lastFpsTime: 0,
};

function soundFor(event) {
  const map = {
    whistle: 'whistle', kick: 'kick', shoot: 'shoot', thunder: 'thunder',
    pass: 'pass', tackle: 'tackle', post: 'post', goal: 'goal', concede: 'concede',
  };
  if (map[event]) playSound(audio, map[event]);
}

function startMatch() {
  const opp = seasonOpponent(game.season);
  game.match = createMatch(game.season, opp, { autoplay, onEvent: soundFor });
  game.bench = USER_BENCH.map((b) => ({ ...b }));
  game.screen = 'match';
}

function startSecondHalf() {
  resumeSecondHalf(game.match);
  game.screen = 'match';
}

// A half-time substitution: the bench player replaces the most tired
// starter of the same role, and the starter takes the bench seat.
function doSub(index) {
  const m = game.match;
  if (!m || m.phase !== 'halftime') return false;
  const benchDef = game.bench[index];
  if (!benchDef) return false;
  let worst = null;
  let worstStamina = Infinity;
  for (const p of m.home) {
    if (p.role === benchDef.role && p.stamina < worstStamina) { worst = p; worstStamina = p.stamina; }
  }
  if (!worst) return false;
  const spot = m.home.indexOf(worst);
  const sub = makePlayer(benchDef, 'home', m.homeClub, spot);
  sub.x = worst.x; sub.y = worst.y;
  sub.homeX = worst.homeX; sub.homeY = worst.homeY;
  sub.stamina = benchDef.stamina;
  m.home[spot] = sub;
  if (m.active === worst) m.active = sub;
  game.bench[index] = { name: worst.name, nick: worst.nick, role: worst.role, num: worst.num, stamina: Math.round(worst.stamina), pace: worst.pace, shot: worst.shot, pass: worst.pass };
  playSound(audio, 'click');
  return true;
}

function routeClick(x, y) {
  // Upgrade tiles first (hub and half-time both show them).
  if (game.tiles.length > 0) {
    const before = game.season.coins;
    if (clickUpgrades(game.season, game.tiles, x, y)) {
      playSound(audio, 'coin');
      return;
    }
    void before;
  }
  for (const b of game.buttons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
  for (const b of game.subButtons) {
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      handleButton(b.id);
      return;
    }
  }
}

function handleButton(id) {
  playSound(audio, 'click');
  switch (id) {
    case 'start':
      game.screen = 'hub';
      break;
    case 'play':
      startMatch();
      break;
    case 'cabinet':
      game.screen = 'cabinet';
      break;
    case 'howto':
      game.screen = 'howto';
      break;
    case 'hub':
      game.screen = 'hub';
      break;
    case 'newseason':
      game.season = resetSeason();
      game.screen = 'hub';
      break;
    case 'secondhalf':
      startSecondHalf();
      break;
    case 'sub0':
      doSub(0);
      break;
    case 'sub1':
      doSub(1);
      break;
    default:
      break;
  }
}

// ---- the fixed-step loop ----

let last = performance.now();
let acc = 0;
let t = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  t += dt;
  game.frameCount += 1;
  if (now - game.lastFpsTime > 500) {
    game.fps = Math.round((game.frameCount * 1000) / (now - game.lastFpsTime));
    game.frameCount = 0;
    game.lastFpsTime = now;
  }

  // Clicks are routed once per frame.
  if (input.click) {
    routeClick(input.click.x, input.click.y);
    input.click = null;
  }
  if (input.anyKey && game.screen === 'title') game.screen = 'hub';

  if (!game.frozen && game.screen === 'match' && game.match) {
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      stepMatch(game.match, STEP, input);
      acc -= STEP;
      steps += 1;
    }
    if (steps === 5) acc = 0; // A hitch must not spiral into slow motion.
    consumeEdges(input);
    // Screen follows the match phase.
    if (game.match.phase === 'halftime') game.screen = 'halftime';
    else if (game.match.phase === 'fulltime') game.screen = 'fulltime';
    // The crowd bed follows the Roar and the excitement.
    setCrowd(audio, game.match.roar.value / 100, game.match.roar.crowd);
  } else {
    consumeEdges(input);
  }

  render(t);
}

function render(now) {
  ctx.clearRect(0, 0, W, H);
  game.buttons = [];
  game.tiles = [];
  game.subButtons = [];
  switch (game.screen) {
    case 'title':
      game.buttons = drawTitle(ctx, now);
      break;
    case 'hub': {
      const r = drawHub(ctx, game.season, now, input.mouse);
      game.buttons = r.buttons;
      game.tiles = r.tiles;
      break;
    }
    case 'cabinet':
      game.buttons = drawCabinet(ctx, game.season, now);
      break;
    case 'howto':
      game.buttons = drawHowTo(ctx, now);
      break;
    case 'match':
      if (game.match) renderMatch(ctx, game.match, now);
      break;
    case 'halftime': {
      const r = drawHalfTime(ctx, game.match, game.season, now);
      game.buttons = r.buttons;
      game.tiles = r.tiles;
      game.subButtons = r.buttons.filter((b) => b.id.startsWith('sub'));
      break;
    }
    case 'fulltime':
      if (game.match) game.buttons = drawFullTime(ctx, game.match, game.season, now);
      break;
    default:
      break;
  }
  // Mute hint, bottom-right on every screen.
  ctx.textAlign = 'right';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(200,212,224,0.7)';
  ctx.fillText('M mute · HARBOUR ROAR', W - 12, H - 8);
}

// Mute toggle.
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') audio.muted = !audio.muted;
});

// ---- headless hooks: the test harness drives the game through these ----

window.__game = {
  game,
  state() {
    const m = game.match;
    return {
      screen: game.screen,
      fps: game.fps,
      match: m ? {
        phase: m.phase, half: m.half, clock: Math.round(m.clock),
        scoreHome: m.scoreHome, scoreAway: m.scoreAway,
        ended: m.ended, goldenGoal: m.goldenGoal,
        scorers: m.scorers, roar: Math.round(m.roar.value),
        stats: m.stats, goalLog: m.goalLog || [],
        owner: m.ball.owner ? { name: m.ball.owner.name, team: m.ball.owner.team } : null,
        ball: { x: Math.round(m.ball.x), y: Math.round(m.ball.y), speed: Math.round(ballSpeed(m.ball)) },
      } : null,
      season: {
        matchday: game.season.matchday, coins: game.season.coins,
        table: game.season.table, finished: game.season.finished,
      },
    };
  },
  // Step the match N fixed steps with empty input (autoplay drives both teams).
  step(n) {
    const m = game.match;
    if (!m) return this.state();
    for (let i = 0; i < n; i++) stepMatch(m, STEP, {});
    if (m.phase === 'halftime') game.screen = 'halftime';
    else if (m.phase === 'fulltime') game.screen = 'fulltime';
    render(t);
    return this.state();
  },
  startMatch() {
    startMatch();
    return this.state();
  },
  secondHalf() {
    if (game.match && game.match.phase === 'halftime') startSecondHalf();
    return this.state();
  },
  shot(name) {
    stageShot(name, game);
    game.frozen = true;
    render(t);
    return this.state();
  },
};

// ---- boot ----

if (params.get('fresh') === '1') game.season = resetSeason();
if (shotName) {
  stageShot(shotName, game);
  game.frozen = true;
}
if (autoplay && !shotName) {
  // Headless full-match runs start straight into the match.
  startMatch();
}
game.lastFpsTime = performance.now();
requestAnimationFrame(frame);
