// HARBOUR ROAR — the season. One job: remember the league. The table,
// the fixtures, the grudge flags, the coins, the log — and keep them in
// localStorage so the long arc survives a closed tab. The match reports
// its result here; the screens read it back.

import { CLUBS, COINS_PER_DRAW, COINS_PER_GOAL, COINS_PER_THUNDER, COINS_PER_WIN, SEASON_MATCHDAYS, UPGRADES } from './data.js';

const SAVE_KEY = 'harbour-roar-season-v1';

// A 7-matchday season: each matchday the user plays one club; the other
// six play three fixtures among themselves, simulated.
const FIXTURES = [
  ['karang', 'mercu', 'tanjong', 'galangan', 'ombak', 'pasang', 'surya'],
  ['mercu', 'tanjong', 'galangan', 'ombak', 'pasang', 'surya', 'karang'],
  ['tanjong', 'galangan', 'ombak', 'pasang', 'surya', 'karang', 'mercu'],
  ['galangan', 'ombak', 'pasang', 'surya', 'karang', 'mercu', 'tanjong'],
  ['ombak', 'pasang', 'surya', 'karang', 'mercu', 'tanjong', 'galangan'],
  ['pasang', 'surya', 'karang', 'mercu', 'tanjong', 'galangan', 'ombak'],
  ['surya', 'karang', 'mercu', 'tanjong', 'galangan', 'ombak', 'pasang'],
];

export function blankTable() {
  const t = {};
  for (const c of CLUBS) t[c.id] = { id: c.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 };
  return t;
}

export function createSeason(saved) {
  const s = saved || {};
  return {
    matchday: s.matchday || 1,
    table: s.table || blankTable(),
    coins: s.coins || 0,
    upgrades: s.upgrades || {},
    trophiesWon: s.trophiesWon || {},
    boot: s.boot || {}, // scorer name -> goals.
    log: s.log || [], // { md, home, away, hs, as, scorers }.
    grudges: s.grudges || {}, // clubId -> { text, until }.
    thunderSeason: s.thunderSeason || 0,
    roarFills: s.roarFills || 0,
    cleanSheets: s.cleanSheets || 0,
    unbeaten: s.unbeaten !== undefined ? s.unbeaten : true,
    finished: !!s.finished,
    champion: !!s.champion,
  };
}

export function seasonOpponent(s) {
  const md = Math.min(s.matchday, SEASON_MATCHDAYS);
  return FIXTURES[md - 1][0];
}

export function isCupTie(s) {
  return s.matchday >= SEASON_MATCHDAYS;
}

export function upgradeBonuses(s) {
  const lvl = (id) => s.upgrades[id] || 0;
  return {
    pace: lvl('boots') * 0.06,
    shot: lvl('rig') * 0.08,
    pass: lvl('loom') * 0.08,
    stamina: lvl('lungs') * 0.2,
    gk: lvl('gloves') * 0.1,
    lights: lvl('lights') * 0.15,
  };
}

export function upgradeLevel(s, id) {
  return s.upgrades[id] || 0;
}

export function upgradeCost(s, id) {
  const def = UPGRADES.find((u) => u.id === id);
  const lvl = upgradeLevel(s, id);
  if (!def || lvl >= def.max) return null;
  return def.cost[lvl];
}

export function buyUpgrade(s, id) {
  const cost = upgradeCost(s, id);
  if (cost === null || s.coins < cost) return false;
  s.coins -= cost;
  s.upgrades[id] = (s.upgrades[id] || 0) + 1;
  saveSeason(s);
  return true;
}

function applyResult(table, homeId, awayId, hs, as) {
  const h = table[homeId];
  const a = table[awayId];
  h.p += 1; a.p += 1;
  h.gf += hs; h.ga += as;
  a.gf += as; a.ga += hs;
  if (hs > as) { h.w += 1; a.l += 1; h.pts += 3; }
  else if (hs < as) { a.w += 1; h.l += 1; a.pts += 3; }
  else { h.d += 1; a.d += 1; h.pts += 1; a.pts += 1; }
}

function simulateOtherResults(s, userOpponent) {
  // The other six clubs play three fixtures; a seeded-ish random result
  // each, weighted by temperament (pressing sides score a little more).
  const rest = CLUBS.map((c) => c.id).filter((id) => id !== 'arus' && id !== userOpponent);
  const strength = { karang: 3, mercu: 2, tanjong: 2, galangan: 3, ombak: 2, pasang: 1, surya: 3, arus: 3 };
  for (let i = 0; i < rest.length; i += 2) {
    const h = rest[i];
    const a = rest[i + 1];
    const hs = Math.max(0, Math.round((Math.random() * 2.4 + strength[h] * 0.3) - 0.4));
    const as = Math.max(0, Math.round((Math.random() * 2.2 + strength[a] * 0.3) - 0.5));
    applyResult(s.table, h, a, hs, as);
    s.log.push({ md: s.matchday, home: h, away: a, hs, as, scorers: [], sim: true });
  }
}

export function recordResult(s, result) {
  const opp = result.opponentId;
  applyResult(s.table, 'arus', opp, result.home, result.away);
  // Coins: win, goals, Thunderstrikes.
  let earned = result.win ? COINS_PER_WIN : result.draw ? COINS_PER_DRAW : 0;
  earned += result.home * COINS_PER_GOAL;
  const thunderGoals = result.scorers.filter((sc) => sc.thunder && sc.team === 'home').length;
  earned += thunderGoals * COINS_PER_THUNDER;
  s.coins += earned;
  // Boot race + season log.
  for (const sc of result.scorers) {
    if (sc.team !== 'home') continue;
    s.boot[sc.name] = (s.boot[sc.name] || 0) + 1;
  }
  // Rival scorers feed the boot race too, so the race is a league race.
  const rivalScorers = result.scorers.filter((sc) => sc.team === 'away');
  for (const sc of rivalScorers) s.boot[sc.name] = (s.boot[sc.name] || 0) + 1;
  s.log.push({ md: s.matchday, home: 'arus', away: opp, hs: result.home, as: result.away, scorers: result.scorers, sim: false });
  simulateOtherResults(s, opp);
  // Trophies earned by this match.
  const won = s.trophiesWon;
  const mark = (id, when) => { if (!won[id]) won[id] = when; };
  const md = s.matchday;
  const when = `MD${md}`;
  if (result.win) mark(`md${md}`, when);
  if (result.win && result.away === 0) {
    mark('clean1', when);
    s.cleanSheets += 1;
    if (s.cleanSheets >= 3) mark('clean3', when);
  }
  if (!result.win) s.unbeaten = false;
  const hat = {};
  for (const sc of result.scorers) if (sc.team === 'home') hat[sc.name] = (hat[sc.name] || 0) + 1;
  if (Object.values(hat).some((n) => n >= 3)) mark('hattrick', when);
  if (thunderGoals > 0) {
    mark('thunder1', when);
    s.thunderSeason += thunderGoals;
    if (s.thunderSeason >= 3) mark('thunder3', when);
    if (s.thunderSeason >= 5) mark('thunder5', when);
    if (m_isFloodlit()) mark('floodlit', when);
  }
  if (result.roarFills) {
    s.roarFills += result.roarFills;
    if (s.roarFills >= 5) mark('roar5', when);
  }
  if (result.stats && result.stats.passesDone >= 25) mark('passer', when);
  if (result.stats && result.stats.tackles >= 8) mark('presser', when);
  if (result.win && result.home > result.away && s.halfTimeTrailing) mark('comeback', when);
  if (result.win && opp === 'karang') mark('derby', when);
  if (s.coins >= 500) mark('coins500', when);
  // A beaten rival remembers: next meeting they park the bus.
  if (result.win) {
    s.grudges[opp] = { text: `remember the ${result.home}–${result.away} — they park the bus today`, until: s.matchday + 7 };
  }
  // Season end?
  if (s.matchday >= SEASON_MATCHDAYS) {
    s.finished = true;
    const sorted = sortedTable(s);
    if (sorted[0].id === 'arus') {
      s.champion = true;
      mark('champion', 'MD7');
    }
    if (s.unbeaten) mark('unbeaten', 'MD7');
    const top = bootRace(s)[0];
    if (top && top.isUser) mark('boot', 'MD7');
  } else {
    s.matchday += 1;
  }
  saveSeason(s);
  return earned;
}

function m_isFloodlit() {
  // Every Harbour League match is under the floodlights.
  return true;
}

export function sortedTable(s) {
  return Object.values(s.table).sort((a, b) =>
    b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf || a.id.localeCompare(b.id));
}

export function bootRace(s) {
  const userNames = new Set(['Bimo Laksmana', 'Raka Pradana', 'Yusuf Halim', 'Dedi Kurnia', 'Ilham Saputra', 'Fajar Ramadhan', 'Galih Nugroho']);
  return Object.entries(s.boot)
    .map(([name, goals]) => ({ name, goals, isUser: userNames.has(name) }))
    .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
}

export function trophiesCount(s) {
  return Object.keys(s.trophiesWon).length;
}

export function grudgeFor(s, clubId) {
  const g = s.grudges[clubId];
  if (!g) return null;
  return g.text;
}

export function saveSeason(s) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      matchday: s.matchday, table: s.table, coins: s.coins,
      upgrades: s.upgrades, trophiesWon: s.trophiesWon, boot: s.boot,
      log: s.log, grudges: s.grudges, thunderSeason: s.thunderSeason,
      roarFills: s.roarFills, cleanSheets: s.cleanSheets,
      unbeaten: s.unbeaten, finished: s.finished, champion: s.champion,
    }));
  } catch {
    // Storage full or blocked: the season still plays, it just does not persist.
  }
}

export function loadSeason() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createSeason();
    return createSeason(JSON.parse(raw));
  } catch {
    return createSeason();
  }
}

export function resetSeason() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  return createSeason();
}
