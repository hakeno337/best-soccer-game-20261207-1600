// Node-side simulation probe: run the match logic without a browser and
// log the ball carrier's FSM state every game-second, to find why a
// carrier can hold the ball for a minute.
//   node tools/sim-probe.mjs
import { createMatch, stepMatch } from '../game/src/match.js';
import { createSeason } from '../game/src/season.js';
import { GOAL_LX, GOAL_RX } from '../game/src/pitch.js';

const season = createSeason();
const match = createMatch(season, 'karang', { autoplay: true, onEvent: () => {} });
const empty = {};

function distGoal(p) {
  const gx = p.team === 'home' ? GOAL_RX : GOAL_LX;
  return Math.round(Math.hypot(gx - p.x, 384 - p.y));
}

let lastOwner = null;
for (let s = 0; s < 200; s++) {
  for (let i = 0; i < 60; i++) stepMatch(match, 1 / 60, empty);
  const o = match.ball.owner;
  const name = o ? `${o.team[0]}:${o.name.split(' ')[0]}` : 'LOOSE';
  const extra = o
    ? ` intent=${o.intent?.kind} stateT=${o.stateTime?.toFixed(2)} distGoal=${distGoal(o)} nearOpp=${Math.round(o.bb?.nearestOppDist ?? -1)} cd=${(o.kickCooldown || 0).toFixed(2)} pos=(${Math.round(o.x)},${Math.round(o.y)})`
    : ` ball=(${Math.round(match.ball.x)},${Math.round(match.ball.y)}) v=${Math.round(Math.hypot(match.ball.vx, match.ball.vy))}`;
  if (name !== lastOwner) {
    console.log(`t=${s}s owner ${name}${extra}  score ${match.scoreHome}-${match.scoreAway}`);
    lastOwner = name;
  } else if (o && s % 10 === 0) {
    console.log(`t=${s}s owner ${name}${extra}  score ${match.scoreHome}-${match.scoreAway}`);
  }
  if (match.phase === 'halftime') {
    console.log(`--- halftime ${match.scoreHome}-${match.scoreAway}, stats:`, JSON.stringify(match.stats));
    break;
  }
  if (match.ended) {
    console.log(`--- fulltime ${match.scoreHome}-${match.scoreAway}`);
    break;
  }
}
