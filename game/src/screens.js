// HARBOUR ROAR — screens. One job: everything that is not the match
// itself. Title, season hub, half-time, full-time, cabinet. Each draw
// function returns the buttons on that screen, so the main loop can route
// a mouse click to the right action.

import { H, W } from './pitch.js';
import { CLUBS, RIVAL_CAPTAINS, SEASON_MATCHDAYS, USER_BENCH, USER_SQUAD, clubById } from './data.js';
import { drawBootRace, drawCabinetGrid, drawSeasonLog, drawTable } from './cabinet.js';
import { drawUpgradesGrid } from './upgrades.js';
import { grudgeFor, seasonOpponent, sortedTable } from './season.js';

function button(ctx, id, label, x, y, w, h, opts) {
  const o = opts || {};
  const hover = o.hover;
  ctx.fillStyle = o.accent ? '#f5a623' : hover ? '#2a3d55' : '#1d2b3a';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = o.accent ? '#ffd65a' : '#3a5068';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = o.accent ? '#1d2b3a' : '#ffffff';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  return { id, x, y, w, h };
}

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(13,22,32,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#2c3e50';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  if (title) {
    ctx.fillStyle = '#ffd65a';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(title, x + 12, y + 22);
  }
}

function backdrop(ctx, t) {
  ctx.fillStyle = '#0b1520';
  ctx.fillRect(0, 0, W, H);
  // Faint harbour skyline: cranes and containers along the bottom.
  ctx.fillStyle = '#101e2c';
  const cranes = [[90, 640], [330, 620], [700, 650], [1020, 625], [1180, 645]];
  for (const [cx, cy] of cranes) {
    ctx.fillRect(cx, cy - 90, 8, 90);
    ctx.fillRect(cx - 40, cy - 90, 110, 7);
    ctx.fillRect(cx + 62, cy - 90, 5, 26);
  }
  ctx.fillStyle = '#13273a';
  for (let i = 0; i < 9; i++) ctx.fillRect(40 + i * 140, 668, 110, 34);
  // Floodlight glow at the top.
  const g = ctx.createRadialGradient(640, 0, 10, 640, 0, 420);
  g.addColorStop(0, 'rgba(255,236,160,0.14)');
  g.addColorStop(1, 'rgba(255,236,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 420);
  void t;
}

export function drawTitle(ctx, t) {
  backdrop(ctx, t);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd65a';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('HARBOUR ROAR', W / 2, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Pelabuhan Arus FC and the 7-matchday season', W / 2, 238);
  ctx.fillText('the floodlights came back', W / 2, 272);
  ctx.fillStyle = '#c8d4e0';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Completed passes and pressing tackles charge the Roar.', W / 2, 330);
  ctx.fillText('A full Roar turns your next shot into a Thunderstrike the keeper cannot hold.', W / 2, 356);
  ctx.fillStyle = '#f5a623';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('8 named harbour clubs · 7 named players a side · 7-matchday season · 6 dockside upgrades', W / 2, 400);
  ctx.fillText('24 cabinet trophies · a golden-boot race', W / 2, 424);
  const pulse = 0.65 + Math.sin(t * 3) * 0.35;
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO PLAY', W / 2, 510);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD / arrows move · J pass · K shoot (hold to charge) · L switch · Shift sprint · mouse for menus', W / 2, 560);
  ctx.fillText('A game of the Harbour League. All clubs, players and places are invented.', W / 2, 586);
  return [button(ctx, 'start', 'PLAY — SEASON HUB', W / 2 - 150, 620, 300, 52, { accent: true })];
}

export function drawHub(ctx, season, t, mouse) {
  backdrop(ctx, t);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd65a';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('HARBOUR ROAR', 36, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`Pelabuhan Arus FC — ${season.finished ? 'SEASON COMPLETE' : `Matchday ${season.matchday} of ${SEASON_MATCHDAYS}`}`, 36, 92);
  // Coins, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd65a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${season.coins} Harbour Coins`, W - 36, 56);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '14px system-ui, sans-serif';
  const won = Object.keys(season.trophiesWon).length;
  ctx.fillText(`Cabinet ${won}/24 trophies`, W - 36, 82);
  // League table, left.
  panel(ctx, 36, 116, 560, 330);
  drawTable(ctx, season, 52, 140, 528, 'arus');
  // Next match, right top.
  const oppId = seasonOpponent(season);
  const opp = clubById(oppId);
  const grudge = grudgeFor(season, oppId);
  panel(ctx, 620, 116, 624, 160);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(`NEXT MATCH — ${opp.name} (${opp.short})`, 636, 146);
  ctx.fillStyle = '#c8d4e0';
  ctx.font = '14px system-ui, sans-serif';
  const captain = RIVAL_CAPTAINS[oppId];
  ctx.fillText(`${opp.ground} · ${opp.temperament.toUpperCase()} · Captain ${captain ? captain.name : ''}`, 636, 170);
  if (grudge) {
    ctx.fillStyle = '#ffd65a';
    ctx.font = 'italic bold 14px system-ui, sans-serif';
    ctx.fillText(`“${opp.name} ${grudge}”`, 636, 196);
  }
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Win: 150 coins · Draw: 60 · Goal: 25 · Thunderstrike goal: 40', 636, 224);
  ctx.fillText('Your seven: Bimo (GK) · Raka, Yusuf (DF) · Dedi (C), Ilham (MF) · Fajar, Galih (FW)', 636, 246);
  // Upgrades, right middle.
  panel(ctx, 620, 292, 624, 264);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('DOCKSIDE UPGRADES — click a tile to buy', 636, 316);
  const tiles = drawUpgradesGrid(ctx, season, 636, 324, 196, 108, 8);
  // Buttons.
  const buttons = [];
  const label = season.finished ? 'SEASON COMPLETE — NEW SEASON' : `PLAY MATCHDAY ${season.matchday} vs ${opp.short}`;
  buttons.push(button(ctx, season.finished ? 'newseason' : 'play', label, 36, 470, 560, 56, { accent: true }));
  buttons.push(button(ctx, 'cabinet', 'TROPHY CABINET & BOOT RACE', 36, 540, 560, 48, {}));
  buttons.push(button(ctx, 'howto', 'HOW TO PLAY', 36, 602, 560, 48, {}));
  // Golden boot leader, bottom right.
  panel(ctx, 620, 568, 624, 100);
  drawBootRace(ctx, season, 636, 592, 592, 3);
  void mouse;
  return { buttons, tiles };
}

export function drawCabinet(ctx, season, t) {
  backdrop(ctx, t);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd65a';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('TROPHY CABINET', 36, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = '16px system-ui, sans-serif';
  const won = Object.keys(season.trophiesWon).length;
  ctx.fillText(`${won} of 24 trophies won — lit gold, locked ones show what it takes.`, 36, 86);
  panel(ctx, 36, 104, 760, 420);
  drawCabinetGrid(ctx, season, 52, 120, 92, 92, 8, 6, false);
  panel(ctx, 820, 104, 424, 200);
  drawBootRace(ctx, season, 836, 128, 392, 5);
  panel(ctx, 820, 320, 424, 204);
  drawSeasonLog(ctx, season, 836, 344, 392, 5);
  void t;
  return [button(ctx, 'hub', 'BACK TO HUB', 36, 548, 300, 52, { accent: true })];
}

export function drawHowTo(ctx, t) {
  backdrop(ctx, t);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd65a';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('HOW TO PLAY', 36, 58);
  const lines = [
    ['Move', 'WASD or arrow keys — you control the ringed player.'],
    ['Switch', 'L or C, or click a teammate — the nearest man to the ball takes over.'],
    ['Pass', 'J or Z — a pass to the best-lane teammate, with a visible pass line. Click a teammate to pass to them.'],
    ['Shoot', 'K or X — hold to charge, release to fire. A rising shot arcs over the keeper.'],
    ['Sprint', 'Hold Shift — drains stamina. Tired players slow down and misplace passes.'],
    ['The Roar', 'Every completed pass (+7) and won pressing tackle (+12) charges the Roar meter.'],
    ['Thunderstrike', 'At full Roar your next shot is a Thunderstrike: faster, trailing light, the keeper cannot hold it.'],
    ['Season', '7 matchdays, 8 clubs. Win coins, buy dockside upgrades, fill the 24-trophy cabinet, win the golden boot.'],
    ['Half-time', 'Two substitutions, one quick upgrade buy. Matchday 7 level at full time goes to golden goal.'],
  ];
  let y = 110;
  for (const [head, body] of lines) {
    ctx.fillStyle = '#ffd65a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(head, 36, y);
    ctx.fillStyle = '#c8d4e0';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(body, 200, y);
    y += 34;
  }
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Keyboard and mouse. No network, no account, no download — the whole game is this page.', 36, y + 20);
  void t;
  return [button(ctx, 'hub', 'BACK TO HUB', 36, 620, 300, 52, { accent: true })];
}

export function drawHalfTime(ctx, match, season, t) {
  backdrop(ctx, t);
  const m = match;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd65a';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('HALF-TIME', 36, 58);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${m.homeClub.short} ${m.scoreHome}–${m.scoreAway} ${m.opp.short}  ·  ${matchClockText(m)}`, 36, 96);
  // Stats.
  panel(ctx, 36, 116, 560, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('FIRST-HALF NUMBERS', 52, 140);
  const pos = m.stats.possessionHome + m.stats.possessionAway;
  const posPct = pos > 0 ? Math.round((m.stats.possessionHome / pos) * 100) : 50;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#c8d4e0';
  const rows = [
    `Possession  ${posPct}% – ${100 - posPct}%`,
    `Passes completed  ${m.stats.passesDone} of ${m.stats.passes}`,
    `Pressing tackles won  ${m.stats.tackles}`,
    `Shots  ${m.stats.shots}  ·  Thunderstrikes  ${m.roar.strikes}`,
  ];
  rows.forEach((r, i) => ctx.fillText(r, 52, 168 + i * 26));
  // Subs bench.
  panel(ctx, 620, 116, 624, 150);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('SUBSTITUTIONS — two allowed, click a bench player to bring them on', 636, 140);
  const subButtons = [];
  USER_BENCH.forEach((b, i) => {
    const y = 156 + i * 44;
    ctx.fillStyle = '#c8d4e0';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(`${b.name} · ${b.role} #${b.num} · stamina ${b.stamina}`, 636, y + 16);
    subButtons.push(button(ctx, `sub${i}`, 'SUB IN', 1080, y, 140, 34, {}));
  });
  // Quick upgrade buy.
  panel(ctx, 36, 282, 1208, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`QUICK BUY — ${season.coins} Harbour Coins`, 52, 306);
  const tiles = drawUpgradesGrid(ctx, season, 52, 316, 196, 108, 8);
  void t;
  return {
    buttons: [
      button(ctx, 'secondhalf', 'START SECOND HALF', 36, 510, 560, 56, { accent: true }),
      ...subButtons,
    ],
    tiles,
  };
}

export function drawFullTime(ctx, match, season, t) {
  backdrop(ctx, t);
  const m = match;
  const result = m.result;
  ctx.textAlign = 'left';
  const verdict = result.win ? 'YOU WIN' : result.draw ? 'DRAW' : 'DEFEAT';
  ctx.fillStyle = result.win ? '#ffd65a' : '#ffffff';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`FULL-TIME — ${verdict}`, 36, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${m.homeClub.short} ${result.home}–${result.away} ${m.opp.short}${result.goldenGoal ? ' (golden goal)' : ''}`, 36, 100);
  // Scorers (left) and table (right) share the top row.
  panel(ctx, 36, 116, 560, 190);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('SCORERS', 52, 140);
  ctx.font = '15px system-ui, sans-serif';
  if (result.scorers.length === 0) {
    ctx.fillStyle = '#9fb3c8';
    ctx.fillText('No goals — a harbour stalemate.', 52, 168);
  } else {
    result.scorers.forEach((s, i) => {
      ctx.fillStyle = s.team === 'home' ? '#ffd65a' : '#c8d4e0';
      ctx.fillText(`${s.name} ${s.minute}'${s.thunder ? ' — THUNDERSTRIKE' : ''}`, 52, 168 + i * 24);
    });
  }
  panel(ctx, 620, 116, 624, 190);
  drawTable(ctx, season, 636, 132, 592, 'arus');
  // Cabinet strip: all 24 trophies in a compact 12×2 grid.
  panel(ctx, 36, 318, 1208, 134);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  const won = Object.keys(season.trophiesWon).length;
  ctx.fillText(`TROPHY CABINET — ${won}/24`, 52, 342);
  drawCabinetGrid(ctx, season, 52, 352, 92, 44, 6, 12, true);
  // Boot race + log share the bottom row.
  panel(ctx, 36, 464, 596, 156);
  drawBootRace(ctx, season, 52, 488, 564, 5);
  panel(ctx, 648, 464, 596, 156);
  drawSeasonLog(ctx, season, 664, 488, 564, 5);
  void t;
  return [button(ctx, 'hub', season.finished ? 'SEASON COMPLETE — BACK TO HUB' : 'CONTINUE TO HUB', 36, 636, 560, 44, { accent: true })];
}

export function matchClockText(m) {
  const total = Math.min(m.clock, 5400);
  const mm = Math.floor(total / 60);
  const ss = Math.floor(total % 60);
  return `${m.half === 1 ? '1ST' : '2ND'} ${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export { CLUBS, USER_SQUAD, USER_BENCH, sortedTable };
