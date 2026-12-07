// HARBOUR ROAR — the cabinet. One job: the countable completion
// surfaces. The 24-trophy grid (won lit, locked silhouetted), the
// golden-boot race, and the season log of every result. The season owns
// the data; this module draws it.

import { TROPHIES, clubById } from './data.js';
import { bootRace, sortedTable, trophiesCount } from './season.js';

// The trophy grid. `cols` lays the 24 trophies out in as many columns;
// `compact` shrinks the glyph and type so the grid fits a strip (the
// full-time screen) instead of a full panel (the cabinet screen).
export function drawCabinetGrid(ctx, season, x, y, cellW, cellH, gap, cols, compact) {
  const columns = cols || 6;
  const cells = [];
  const glyphR = compact ? 8 : 11;
  const fontPx = compact ? 9 : 10;
  TROPHIES.forEach((t, i) => {
    const col = i % columns;
    const row = Math.floor(i / columns);
    const cx = x + col * (cellW + gap);
    const cy = y + row * (cellH + gap);
    const won = season.trophiesWon[t.id];
    ctx.fillStyle = won ? '#3a2f10' : '#131c26';
    ctx.fillRect(cx, cy, cellW, cellH);
    ctx.strokeStyle = won ? '#ffd65a' : '#2c3e50';
    ctx.lineWidth = won ? 2 : 1;
    ctx.strokeRect(cx, cy, cellW, cellH);
    ctx.textAlign = 'center';
    // Trophy glyph: a cup drawn from arcs, or a lock silhouette.
    const gx = cx + cellW / 2;
    const gy = cy + (compact ? 13 : cellH / 2 - 8);
    if (won) {
      ctx.fillStyle = '#ffd65a';
      ctx.beginPath();
      ctx.arc(gx, gy, glyphR, 0, Math.PI);
      ctx.fill();
      ctx.fillRect(gx - glyphR, gy - 2, glyphR * 2, 3);
      ctx.fillRect(gx - 3, gy + 2, 6, 8);
      ctx.fillRect(gx - 7, gy + 10, 14, 3);
    } else {
      ctx.strokeStyle = '#54677c';
      ctx.lineWidth = 2;
      ctx.strokeRect(gx - 5, gy - 2, 10, 9);
      ctx.beginPath();
      ctx.arc(gx, gy - 2, 4, Math.PI, 0);
      ctx.stroke();
    }
    ctx.fillStyle = won ? '#ffe9a8' : '#7d8ea3';
    ctx.font = `${fontPx}px system-ui, sans-serif`;
    wrapCentre(ctx, t.name, gx, cy + cellH - (compact ? 18 : 26), cellW - 8, fontPx + 1);
    if (won && !compact) {
      ctx.fillStyle = '#f5a623';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText(won, gx, cy + cellH - 8);
    }
    cells.push({ x: cx, y: cy, w: cellW, h: cellH, id: t.id });
  });
  return cells;
}

function wrapCentre(ctx, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  const lines = [];
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  for (const l of lines.slice(0, 2)) {
    ctx.fillText(l, cx, yy);
    yy += lh;
  }
}

export function drawBootRace(ctx, season, x, y, w, rows) {
  const race = bootRace(season);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('GOLDEN BOOT RACE', x, y);
  ctx.font = '13px system-ui, sans-serif';
  const shown = race.slice(0, rows);
  shown.forEach((r, i) => {
    const yy = y + 24 + i * 20;
    ctx.fillStyle = r.isUser ? '#ffd65a' : '#c8d4e0';
    ctx.fillText(`${i + 1}. ${r.name}`, x, yy);
    ctx.textAlign = 'right';
    ctx.fillText(`${r.goals} goal${r.goals === 1 ? '' : 's'}`, x + w, yy);
    ctx.textAlign = 'left';
  });
  if (shown.length === 0) {
    ctx.fillStyle = '#9fb3c8';
    ctx.fillText('No goals yet this season — score one and the race begins.', x, y + 24);
  }
  return shown.length;
}

export function drawSeasonLog(ctx, season, x, y, w, rows) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('SEASON LOG', x, y);
  ctx.font = '13px system-ui, sans-serif';
  const log = season.log.filter((e) => !e.sim).slice(-rows);
  log.forEach((e, i) => {
    const yy = y + 24 + i * 20;
    const home = clubById(e.home).short;
    const away = clubById(e.away).short;
    const scorers = e.scorers.filter((s) => s.team === 'home').map((s) => `${s.name.split(' ')[0]} ${s.minute}'`).join(', ');
    ctx.fillStyle = '#c8d4e0';
    ctx.fillText(`MD${e.md}  ${home} ${e.hs}–${e.as} ${away}`, x, yy);
    if (scorers) {
      ctx.fillStyle = '#9fb3c8';
      ctx.fillText(scorers, x + 190, yy);
    }
  });
  if (log.length === 0) {
    ctx.fillStyle = '#9fb3c8';
    ctx.fillText('No matches played yet.', x, y + 24);
  }
}

export function cabinetSummary(season) {
  return `${trophiesCount(season)}/24`;
}

export function drawTable(ctx, season, x, y, w, highlightId) {
  const rows = sortedTable(season);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('HARBOUR LEAGUE TABLE', x, y);
  ctx.font = '13px system-ui, sans-serif';
  const headY = y + 22;
  ctx.fillStyle = '#9fb3c8';
  ctx.fillText('#  CLUB', x, headY);
  ctx.textAlign = 'center';
  const cols = ['P', 'W', 'D', 'L', 'GF', 'GA', 'GD', 'PTS'];
  const cw = [34, 34, 34, 34, 40, 40, 44, 52];
  let cx = x + w - cw.reduce((a, b) => a + b, 0) - 30;
  cols.forEach((c, i) => {
    ctx.fillText(c, cx + cw.slice(0, i).reduce((a, b) => a + b, 0) + cw[i] / 2, headY);
  });
  ctx.textAlign = 'left';
  rows.forEach((r, i) => {
    const yy = headY + 20 + i * 18;
    const club = clubById(r.id);
    if (r.id === highlightId) {
      ctx.fillStyle = 'rgba(245,166,35,0.18)';
      ctx.fillRect(x - 6, yy - 15, w + 12, 21);
    }
    ctx.fillStyle = r.id === highlightId ? '#ffd65a' : '#c8d4e0';
    ctx.fillText(`${i + 1}. ${club.name}`, x, yy);
    ctx.textAlign = 'center';
    const vals = [r.p, r.w, r.d, r.l, r.gf, r.ga, r.gf - r.ga, r.pts];
    vals.forEach((v, j) => {
      ctx.fillStyle = j === 7 ? '#ffffff' : r.id === highlightId ? '#ffd65a' : '#c8d4e0';
      ctx.font = j === 7 ? 'bold 13px system-ui, sans-serif' : '13px system-ui, sans-serif';
      ctx.fillText(String(v), cx + cw.slice(0, j).reduce((a, b) => a + b, 0) + cw[j] / 2, yy);
    });
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
  });
}
