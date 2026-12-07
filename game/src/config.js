// Core constants, strict 5-color Senja palette, pitch layout, match timing, and tournament teams.

export const VIEW = {
  width: 1280,
  height: 720,
};

export const PALETTE = {
  indigo: '#12142B',
  orange: '#FF7A1A',
  magenta: '#FF2E63',
  cyan: '#19C2FF',
  white: '#FFF6E8',
};

export const PITCH = {
  left: 112,
  right: 1168,
  top: 164,
  bottom: 562,
  width: 1056,
  height: 398,
  centerX: 640,
  centerY: 363,
  goalTop: 305,
  goalBottom: 421,
  goalHeight: 116,
  goalDepth: 42,
  goalCrossbarZ: 42,
  penaltyDepth: 148,
  penaltyWidth: 236,
  goalBoxDepth: 58,
  goalBoxWidth: 146,
  centerRadius: 68,
};

export const MATCH_RULES = {
  step: 1 / 60,
  halfDuration: 120,
  extraTimeDuration: 45,
  kickoffFreeze: 1.0,
  setPieceFreeze: 0.7,
  goalCelebrationTime: 2.3,
  replayFlashTime: 0.55,
  flowPerPass: 24,
  flowForwardBonus: 8,
  flowOnTackle: 12,
  flowLossDecay: 34,
  flowPassiveDecay: 2.2,
  zoneSlowMoScale: 0.36,
  zoneDuration: 3.2,
  playerRadius: 14,
  ballRadius: 7.5,
};

export const ROLES = {
  GK: { code: 'GK', label: 'KEEPER', speed: 245, sprint: 310, shot: 520, pass: 460, skill: 'REFLEX', skillDesc: 'Diving Save' },
  DEF: { code: 'DEF', label: 'DEFENDER', speed: 220, sprint: 300, shot: 560, pass: 485, skill: 'WALL', skillDesc: 'Clean Tackle' },
  MID: { code: 'MID', label: 'MIDFIELDER', speed: 234, sprint: 318, shot: 585, pass: 520, skill: 'THREAD', skillDesc: 'Flow Vision' },
  ST: { code: 'ST', label: 'STRIKER', speed: 242, sprint: 332, shot: 650, pass: 490, skill: 'CURVE', skillDesc: 'Zone Curler' },
};

export const DIFFICULTY_TIERS = [
  { tier: 1, label: 'TIER I · STREET', reaction: 0.78, pressAggression: 0.56, passAccuracy: 0.80, shotPower: 0.84, sprintBias: 0.45 },
  { tier: 2, label: 'TIER II · DUSK PRO', reaction: 0.90, pressAggression: 0.74, passAccuracy: 0.89, shotPower: 0.94, sprintBias: 0.65 },
  { tier: 3, label: 'TIER III · CHAMPION', reaction: 1.00, pressAggression: 0.90, passAccuracy: 0.96, shotPower: 1.04, sprintBias: 0.82 },
];

export const TEAMS = {
  SENJA: {
    id: 'SENJA',
    short: 'SENJA',
    name: 'SENJA FC',
    district: 'Kemang Dusk',
    color: PALETTE.magenta,
    trim: PALETTE.orange,
    roster: [
      { num: 1, name: 'BIMA', role: 'GK', homeX: 0.055, homeY: 0.50 },
      { num: 4, name: 'TARIQ', role: 'DEF', homeX: 0.22, homeY: 0.50 },
      { num: 6, name: 'DIMAS', role: 'MID', homeX: 0.37, homeY: 0.25 },
      { num: 8, name: 'BAGAS', role: 'MID', homeX: 0.37, homeY: 0.75 },
      { num: 10, name: 'RAKA', role: 'ST', homeX: 0.48, homeY: 0.50 },
    ],
  },
  RIVAL: {
    id: 'RIVAL',
    short: 'RIVAL',
    name: 'RIVAL UNITED',
    district: 'Menteng Alley',
    color: PALETTE.cyan,
    trim: PALETTE.white,
    tier: 1,
    roster: [
      { num: 1, name: 'ALDO', role: 'GK', homeX: 0.055, homeY: 0.50 },
      { num: 5, name: 'FARHAN', role: 'DEF', homeX: 0.22, homeY: 0.50 },
      { num: 7, name: 'NANDA', role: 'MID', homeX: 0.37, homeY: 0.25 },
      { num: 11, name: 'REZA', role: 'MID', homeX: 0.37, homeY: 0.75 },
      { num: 9, name: 'YOGA', role: 'ST', homeX: 0.48, homeY: 0.50 },
    ],
  },
  BATAVIA: {
    id: 'BATAVIA',
    short: 'BATAVIA',
    name: 'BATAVIA SPARK',
    district: 'Kota Tua',
    color: PALETTE.cyan,
    trim: PALETTE.orange,
    tier: 2,
    roster: [
      { num: 1, name: 'ILHAM', role: 'GK', homeX: 0.055, homeY: 0.50 },
      { num: 3, name: 'DENI', role: 'DEF', homeX: 0.23, homeY: 0.50 },
      { num: 8, name: 'KEVIN', role: 'MID', homeX: 0.38, homeY: 0.24 },
      { num: 14, name: 'RIZKI', role: 'MID', homeX: 0.38, homeY: 0.76 },
      { num: 10, name: 'GALIH', role: 'ST', homeX: 0.48, homeY: 0.50 },
    ],
  },
  KOTA: {
    id: 'KOTA',
    short: 'KOTA',
    name: 'KOTA KINGS',
    district: 'Sudirman Neon',
    color: PALETTE.cyan,
    trim: PALETTE.magenta,
    tier: 3,
    roster: [
      { num: 1, name: 'TEGAR', role: 'GK', homeX: 0.055, homeY: 0.50 },
      { num: 2, name: 'BAYU', role: 'DEF', homeX: 0.24, homeY: 0.50 },
      { num: 6, name: 'VICKY', role: 'MID', homeX: 0.39, homeY: 0.24 },
      { num: 7, name: 'IRFAN', role: 'MID', homeX: 0.39, homeY: 0.76 },
      { num: 9, name: 'SATRIA', role: 'ST', homeX: 0.49, homeY: 0.50 },
    ],
  },
};

export const STORAGE_KEYS = {
  bestCupWins: 'senja_league_cups_v1',
  muted: 'senja_league_muted_v1',
};
