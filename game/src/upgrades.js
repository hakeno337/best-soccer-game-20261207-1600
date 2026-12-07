// HARBOUR ROAR — upgrades. One job: the six dockside upgrades — their
// levels, costs and what they do. The numbers live in data.js; the season
// owns the levels and the coins; this module draws the shop tiles and
// handles a buy click.

import { UPGRADES } from './data.js';
import { buyUpgrade, upgradeCost, upgradeLevel } from './season.js';

export function drawUpgradeTile(ctx, season, def, x, y, w, h, hover) {
  const lvl = upgradeLevel(season, def.id);
  const cost = upgradeCost(season, def.id);
  const maxed = cost === null;
  ctx.fillStyle = hover ? '#22344a' : '#16222f';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = maxed ? '#ffd65a' : '#3a5068';
  ctx.lineWidth = maxed ? 2 : 1;
  ctx.strokeRect(x, y, w, h);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(def.name, x + 10, y + 22);
  ctx.fillStyle = '#9fb3c8';
  ctx.font = '12px system-ui, sans-serif';
  wrapText(ctx, def.desc, x + 10, y + 40, w - 20, 15);
  // Level pips.
  for (let i = 0; i < def.max; i++) {
    ctx.fillStyle = i < lvl ? '#ffd65a' : '#33475c';
    ctx.beginPath();
    ctx.arc(x + 16 + i * 20, y + h - 24, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  // Cost or MAX.
  ctx.textAlign = 'right';
  ctx.font = 'bold 14px system-ui, sans-serif';
  if (maxed) {
    ctx.fillStyle = '#ffd65a';
    ctx.fillText('MAX', x + w - 10, y + h - 18);
  } else {
    ctx.fillStyle = season.coins >= cost ? '#2ecc71' : '#e74c3c';
    ctx.fillText(`${cost} coins`, x + w - 10, y + h - 18);
  }
  return { x, y, w, h, id: def.id };
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = word;
      yy += lh;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawUpgradesGrid(ctx, season, x, y, tileW, tileH, gap) {
  const tiles = [];
  UPGRADES.forEach((def, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    tiles.push(drawUpgradeTile(ctx, season, def, x + col * (tileW + gap), y + row * (tileH + gap), tileW, tileH, false));
  });
  return tiles;
}

// A click inside a tile buys the upgrade when affordable. Returns true
// when a purchase happened.
export function clickUpgrades(season, tiles, cx, cy) {
  for (const t of tiles) {
    if (cx >= t.x && cx <= t.x + t.w && cy >= t.y && cy <= t.y + t.h) {
      return buyUpgrade(season, t.id);
    }
  }
  return false;
}
