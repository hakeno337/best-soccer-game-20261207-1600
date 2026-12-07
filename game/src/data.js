// HARBOUR ROAR — data: the Harbour League world. Every club, player,
// upgrade and trophy is named here and nowhere else, so the screens, the
// match and the screenshots all read the same world.

export const LEAGUE_NAME = 'Harbour League';
export const USER_CLUB_ID = 'arus';

// 8 invented harbour clubs. Colours are kit colours (shirt / shorts).
export const CLUBS = [
  { id: 'arus', name: 'Pelabuhan Arus FC', short: 'ARUS', city: 'Pelabuhan Arus', shirt: '#f5a623', shorts: '#1d2b3a', trim: '#ffffff', temperament: 'balanced', ground: 'Dermaga Floodlight' },
  { id: 'karang', name: 'Karang United', short: 'KARANG', city: 'Karang', shirt: '#0e9aa7', shorts: '#0b3d44', trim: '#ffffff', temperament: 'pressing', ground: 'Batu Karang Bowl' },
  { id: 'mercu', name: 'Mercusuar City', short: 'MERCU', city: 'Mercusuar', shirt: '#f2f2f2', shorts: '#c0392b', trim: '#c0392b', temperament: 'balanced', ground: 'Menara Light Park' },
  { id: 'tanjong', name: 'Tanjong Rovers', short: 'TANJONG', city: 'Tanjong', shirt: '#1e8e3e', shorts: '#123f22', trim: '#ffffff', temperament: 'lowblock', ground: 'Tanjung Green' },
  { id: 'galangan', name: 'Galangan Athletic', short: 'GALANGAN', city: 'Galangan', shirt: '#1f3864', shorts: '#101d33', trim: '#f5a623', temperament: 'pressing', ground: 'Dry Dock Arena' },
  { id: 'ombak', name: 'Ombak Wanderers', short: 'OMBAK', city: 'Ombak', shirt: '#7ec8e3', shorts: '#1f3864', trim: '#ffffff', temperament: 'balanced', ground: 'Wave Terrace' },
  { id: 'pasang', name: 'Pasang Town', short: 'PASANG', city: 'Pasang', shirt: '#7b1e2b', shorts: '#2b0d12', trim: '#f5d76e', temperament: 'lowblock', ground: 'Tide End' },
  { id: 'surya', name: 'Surya Dockers', short: 'SURYA', city: 'Surya', shirt: '#111111', shorts: '#f5d76e', trim: '#f5d76e', temperament: 'pressing', ground: 'Crane Yard' },
];

export function clubById(id) {
  return CLUBS.find((c) => c.id === id) || CLUBS[0];
}

// Your seven. Roles: GK, DF, MF, FW. stamina is max stamina (0-100).
export const USER_SQUAD = [
  { name: 'Bimo Laksmana', nick: '"Tiang"', role: 'GK', num: 1, stamina: 95, pace: 62, shot: 30, pass: 70 },
  { name: 'Raka Pradana', nick: '', role: 'DF', num: 2, stamina: 88, pace: 74, shot: 45, pass: 72 },
  { name: 'Yusuf Halim', nick: '"Benteng"', role: 'DF', num: 5, stamina: 90, pace: 70, shot: 42, pass: 70 },
  { name: 'Dedi Kurnia', nick: '(C)', role: 'MF', num: 8, stamina: 92, pace: 78, shot: 68, pass: 88 },
  { name: 'Ilham Saputra', nick: '"Arus"', role: 'MF', num: 10, stamina: 90, pace: 82, shot: 70, pass: 86 },
  { name: 'Fajar Ramadhan', nick: '', role: 'FW', num: 9, stamina: 86, pace: 86, shot: 88, pass: 74 },
  { name: 'Galih Nugroho', nick: '"Petir"', role: 'FW', num: 7, stamina: 88, pace: 90, shot: 90, pass: 70 },
];

// Bench: two half-time substitutions.
export const USER_BENCH = [
  { name: 'Agus Santoso', nick: '', role: 'DF', num: 3, stamina: 84, pace: 72, shot: 40, pass: 68 },
  { name: 'Rizky Maulana', nick: '', role: 'FW', num: 11, stamina: 82, pace: 88, shot: 84, pass: 68 },
];

// Rival captains, named per club, for pre-match panels and the boot race.
export const RIVAL_CAPTAINS = {
  karang: { name: 'Andi Wijaya', role: 'FW', num: 9 },
  mercu: { name: 'Sinta Dewi', role: 'FW', num: 10 },
  tanjong: { name: 'Budi Hartono', role: 'MF', num: 8 },
  galangan: { name: 'Eko Prasetyo', role: 'FW', num: 7 },
  ombak: { name: 'Larasati Putri', role: 'FW', num: 11 },
  pasang: { name: 'Joko Susilo', role: 'MF', num: 6 },
  surya: { name: 'Dewi Anggraini', role: 'FW', num: 9 },
};

// Rival outfield names per club, so rival teams are named people, not numbers.
export const RIVAL_NAMES = {
  karang: ['Andi Wijaya', 'Tono Basuki', 'Slamet Riyadi', 'Hendra Gunawan', 'Fajar Nugroho', 'Putra Mahesa', 'Bagas Prakoso'],
  mercu: ['Sinta Dewi', 'Ratna Sari', 'Made Wirawan', 'Ketut Agus', 'Nyoman Dita', 'Wayan Surya', 'Komang Arya'],
  tanjong: ['Budi Hartono', 'Ahmad Fauzi', 'Dedi Supriadi', 'Rian Hidayat', 'Yoga Pratama', 'Dian Puspita', 'Eko Santoso'],
  galangan: ['Eko Prasetyo', 'Bambang Sutrisno', 'Agung Wibowo', 'Sigit Purnomo', 'Rudi Hermawan', 'Joko Prasetyo', 'Dedi Kurniawan'],
  ombak: ['Larasati Putri', 'Maya Kusuma', 'Intan Permata', 'Bayu Samudra', 'Arif Rahman', 'Dimas Angga', 'Rizky Ramadhan'],
  pasang: ['Joko Susilo', 'Surya Atmaja', 'Wahyu Hidayat', 'Fajar Sidik', 'Rizal Fahmi', 'Hadi Gunawan', 'Asep Saepudin'],
  surya: ['Dewi Anggraini', 'Citra Lestari', 'Rani Wijaya', 'Sari Melati', 'Tania Putri', 'Nadia Safitri', 'Putri Ayu'],
};

// 6 dockside upgrades. 3 levels each; cost grows per level.
export const UPGRADES = [
  { id: 'boots', name: 'Dock Boots', desc: 'Team pace +6% per level. Quayside soles, broken in on wet concrete.', cost: [120, 240, 420], max: 3 },
  { id: 'rig', name: 'Finishing Rig', desc: 'Shot power +8% per level. A rusted trawler winch, re-rigged for striking.', cost: [150, 300, 500], max: 3 },
  { id: 'loom', name: 'Passing Loom', desc: 'Pass speed +8% and lane error -25% per level. Net-menders weave the lanes.', cost: [140, 280, 460], max: 3 },
  { id: 'lungs', name: 'Lung Tank', desc: 'Stamina drain -20% per level. Diver tanks, refilled at the harbour clinic.', cost: [130, 260, 440], max: 3 },
  { id: 'gloves', name: "Keeper's Gloves", desc: 'GK reach +10% per level. Tarred rope, stitched by the sailmaker.', cost: [130, 260, 440], max: 3 },
  { id: 'lights', name: 'Floodlights', desc: 'Roar charges +15% per level. The old lamps, relit one bulb at a time.', cost: [160, 320, 540], max: 3 },
];

// 24 cabinet trophies. id, name, condition shown when locked.
export const TROPHIES = [
  { id: 'champion', name: 'Harbour League Champions', cond: 'Finish 1st in the season' },
  { id: 'md1', name: 'Matchday 1 Win', cond: 'Win matchday 1' },
  { id: 'md2', name: 'Matchday 2 Win', cond: 'Win matchday 2' },
  { id: 'md3', name: 'Matchday 3 Win', cond: 'Win matchday 3' },
  { id: 'md4', name: 'Matchday 4 Win', cond: 'Win matchday 4' },
  { id: 'md5', name: 'Matchday 5 Win', cond: 'Win matchday 5' },
  { id: 'md6', name: 'Matchday 6 Win', cond: 'Win matchday 6' },
  { id: 'md7', name: 'Matchday 7 Win', cond: 'Win matchday 7' },
  { id: 'clean1', name: 'First Clean Sheet', cond: 'Win a match without conceding' },
  { id: 'clean3', name: 'Three Clean Sheets', cond: 'Keep 3 clean sheets in a season' },
  { id: 'hattrick', name: 'Hat-trick Hero', cond: 'One player scores 3 in a match' },
  { id: 'boot', name: 'Golden Boot', cond: 'Your player tops the scoring race' },
  { id: 'thunder1', name: 'First Thunderstrike', cond: 'Score a Thunderstrike goal' },
  { id: 'thunder3', name: 'Thunder Triple', cond: 'Score 3 Thunderstrikes in a season' },
  { id: 'thunder5', name: 'Storm Season', cond: 'Score 5 Thunderstrikes in a season' },
  { id: 'unbeaten', name: 'Unbeaten Season', cond: 'No defeat in 7 matchdays' },
  { id: 'comeback', name: 'Harbour Comeback', cond: 'Win after trailing at half-time' },
  { id: 'derby', name: 'Karang Derby', cond: 'Beat Karang United' },
  { id: 'floodlit', name: 'Floodlit Night', cond: 'Score a Thunderstrike under full lights' },
  { id: 'passer', name: 'Loom Master', cond: 'Complete 25 passes in one match' },
  { id: 'presser', name: 'Press Gang', cond: 'Win 8 tackles in one match' },
  { id: 'roar5', name: 'Roar Five', cond: 'Fill the Roar meter 5 times in a season' },
  { id: 'coins500', name: 'Coin Hoard', cond: 'Hold 500 Harbour Coins at once' },
  { id: 'fullhouse', name: 'Full Cabinet', cond: 'Win the other 23 trophies' },
];

export const SEASON_MATCHDAYS = 7;
export const COINS_PER_WIN = 150;
export const COINS_PER_DRAW = 60;
export const COINS_PER_GOAL = 25;
export const COINS_PER_THUNDER = 40;
