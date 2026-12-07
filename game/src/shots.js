// Deterministic ?shot=cover|zone|atmosphere|tournament scene stager using the real match & tournament engine.

import { MATCH_RULES, PITCH, TEAMS } from './config.js';
import { createMatchWorld, PHASE } from './match.js';
import { createRandom } from './random.js';
import { SCREEN } from './render.js';
import { createTournament } from './tournament.js';

const IDLE_INPUT = {
  moveX: 0,
  moveY: 0,
  sprint: false,
  passPressed: false,
  tacklePressed: false,
  zonePressed: false,
  switchPressed: false,
  pausePressed: false,
  mutePressed: false,
  confirmPressed: false,
  shootHeld: false,
  shootCharge: 0,
  shootReleased: false,
  shootPower: 0,
  click: null,
};

function advanceSteps(match, count, inputOverride = IDLE_INPUT) {
  for (let i = 0; i < count; i += 1) {
    match.step(MATCH_RULES.step, inputOverride);
  }
}

function positionPlayer(world, team, role, x, y, fx = 1, fy = 0, stamina = 82) {
  const matches = world.players.filter((p) => p.team === team && p.role === role);
  const p = matches[0];
  if (!p) return null;
  p.x = x;
  p.y = y;
  p.facingX = fx;
  p.facingY = fy;
  p.stamina = stamina;
  return p;
}

function positionMidfielders(world, team, coords) {
  const mids = world.players.filter((p) => p.team === team && p.role === 'MID');
  for (let i = 0; i < mids.length && i < coords.length; i += 1) {
    mids[i].x = coords[i].x;
    mids[i].y = coords[i].y;
    mids[i].facingX = coords[i].fx;
    mids[i].facingY = coords[i].fy;
    mids[i].stamina = coords[i].stamina ?? 78;
  }
}

export function stageShot(shotName, seed = 7) {
  const rng = createRandom(seed);
  const tournament = createTournament(rng);
  const match = createMatchWorld(rng, null, {
    homeTeam: TEAMS.SENJA,
    awayTeam: TEAMS.RIVAL,
    isFinal: false,
  });
  const w = match.state;

  // Run real simulation past kickoff so possession, stats, and clock advance naturally
  advanceSteps(match, 210);

  if (shotName === 'tournament') {
    tournament.recordMatchResult(3, 1, {
      homePoss: 58,
      awayPoss: 42,
      passes: { HOME: 24, AWAY: 15 },
      shots: { HOME: 9, AWAY: 4 },
      fouls: { HOME: 1, AWAY: 2 },
      flowPeak: 100,
      zoneStrikes: 2,
    });
    return { match, tournament, screen: SCREEN.BRACKET };
  }

  if (shotName === 'atmosphere') {
    w.half = 2;
    w.halfClock = 64;
    w.score = { HOME: 2, AWAY: 2 };
    w.fouls = { HOME: 1, AWAY: 2 };
    w.rainLevel = 0.88;
    w.floodlightLevel = 0.98;
    w.duskLevel = 0.92;
    w.flow = 56;
    w.passChain = 2;
    w.crowdMeter = 0.72;
    w.stats.passes = { HOME: 17, AWAY: 14 };
    w.stats.shots = { HOME: 6, AWAY: 5 };

    positionPlayer(w, 'HOME', 'GK', PITCH.left + 36, PITCH.centerY - 10, 1, 0, 96);
    positionPlayer(w, 'HOME', 'DEF', 390, 395, 1, -0.2, 80);
    positionMidfielders(w, 'HOME', [
      { x: 580, y: 268, fx: 1, fy: 0.25, stamina: 74 },
      { x: 645, y: 446, fx: 0.9, fy: -0.4, stamina: 70 },
    ]);
    const raka = positionPlayer(w, 'HOME', 'ST', 752, 336, 0.92, 0.36, 68);

    positionPlayer(w, 'AWAY', 'GK', PITCH.right - 34, PITCH.centerY + 8, -1, 0, 95);
    positionPlayer(w, 'AWAY', 'DEF', 895, 368, -1, -0.15, 76);
    positionMidfielders(w, 'AWAY', [
      { x: 718, y: 274, fx: -0.95, fy: 0.2, stamina: 72 },
      { x: 792, y: 432, fx: -1, fy: -0.2, stamina: 74 },
    ]);
    positionPlayer(w, 'AWAY', 'ST', 515, 352, -1, 0, 69);

    w.phase = PHASE.PLAYING;
    if (raka) {
      w.activeHomeId = raka.id;
      match.claimBall(raka);
      const bagas = w.players.find((p) => p.team === 'HOME' && p.role === 'MID' && p.y > 400);
      if (bagas) match.kickPass(raka, bagas);
    }
    advanceSteps(match, 9);
    w.flow = 64;
    w.passChain = 3;
    w.ticker = '2ND HALF RAIN! Floodlights blaze across wet Jakarta asphalt!';
    w.eventLog = [
      { time: '01:04', text: '2ND HALF: Rain & floodlights switch on!' },
      { time: '00:52', text: '3x PASS CHAIN! Senja threads midfield (+Flow)' },
      { time: '00:34', text: 'GOAL! Yoga equalizes for Rival (2-2)' },
    ];
    return { match, tournament, screen: SCREEN.PLAY };
  }

  if (shotName === 'zone') {
    w.half = 1;
    w.halfClock = 44;
    w.score = { HOME: 1, AWAY: 1 };
    w.fouls = { HOME: 0, AWAY: 1 };
    w.flow = 100;
    w.passChain = 4;
    w.crowdMeter = 0.96;
    w.rainLevel = 0.22;
    w.floodlightLevel = 0.78;
    w.stats.passes = { HOME: 14, AWAY: 9 };
    w.stats.shots = { HOME: 5, AWAY: 3 };

    positionPlayer(w, 'HOME', 'GK', PITCH.left + 34, PITCH.centerY, 1, 0, 98);
    positionPlayer(w, 'HOME', 'DEF', 420, 368, 1, 0, 86);
    positionMidfielders(w, 'HOME', [
      { x: 690, y: 252, fx: 1, fy: 0.3, stamina: 74 },
      { x: 750, y: 454, fx: 1, fy: -0.25, stamina: 76 },
    ]);
    const raka = positionPlayer(w, 'HOME', 'ST', 872, 398, 0.95, -0.3, 66);

    positionPlayer(w, 'AWAY', 'GK', PITCH.right - 26, PITCH.centerY + 12, -1, -0.4, 92);
    positionPlayer(w, 'AWAY', 'DEF', 960, 342, -1, 0.2, 68);
    positionMidfielders(w, 'AWAY', [
      { x: 825, y: 286, fx: 0.8, fy: 0.5, stamina: 64 },
      { x: 845, y: 468, fx: 0.9, fy: -0.4, stamina: 70 },
    ]);
    positionPlayer(w, 'AWAY', 'ST', 560, 355, 1, 0, 72);

    w.phase = PHASE.PLAYING;
    if (raka) {
      w.activeHomeId = raka.id;
      match.claimBall(raka);
      match.activateZone();
      match.kickShot(raka, PITCH.goalTop + 16, 1.0, true);
    }
    advanceSteps(match, 15);
    // Keep Zone visuals bright for the Zone screenshot moment
    w.zoneActive = true;
    w.zoneTimer = 1.6;
    w.flow = 100;
    w.ball.isZoneShot = true;
    w.ticker = 'THE ZONE! Raka bends a slowed-time super strike toward top corner!';
    return { match, tournament, screen: SCREEN.PLAY };
  }

  // Default: 'cover' — match in full flow, striker firing toward goal, ALL HUD dense and crisp
  w.half = 1;
  w.halfClock = 74;
  w.score = { HOME: 2, AWAY: 1 };
  w.fouls = { HOME: 1, AWAY: 2 };
  w.flow = 78;
  w.passChain = 3;
  w.crowdMeter = 0.82;
  w.rainLevel = 0.14;
  w.floodlightLevel = 0.68;
  w.stats.passes = { HOME: 15, AWAY: 10 };
  w.stats.shots = { HOME: 6, AWAY: 3 };
  w.eventLog = [
    { time: '01:14', text: '3x PASS CHAIN! Raka curls toward top corner!' },
    { time: '00:58', text: 'GOAL! Dimas slots low past Aldo (2-1)' },
    { time: '00:31', text: 'CLEAN TACKLE! Tariq wins it (+Flow)' },
  ];

  positionPlayer(w, 'HOME', 'GK', PITCH.left + 32, PITCH.centerY, 1, 0, 96);
  positionPlayer(w, 'HOME', 'DEF', 410, 380, 1, 0, 84);
  positionMidfielders(w, 'HOME', [
    { x: 675, y: 245, fx: 1, fy: 0.25, stamina: 76 },
    { x: 755, y: 458, fx: 1, fy: -0.25, stamina: 71 },
  ]);
  const raka = positionPlayer(w, 'HOME', 'ST', 908, 304, 0.96, 0.28, 72);

  positionPlayer(w, 'AWAY', 'GK', PITCH.right - 24, PITCH.centerY + 14, -1, -0.4, 88);
  positionPlayer(w, 'AWAY', 'DEF', 922, 396, -0.8, -0.45, 66);
  positionMidfielders(w, 'AWAY', [
    { x: 810, y: 262, fx: 0.7, fy: 0.5, stamina: 69 },
    { x: 790, y: 432, fx: 0.85, fy: -0.3, stamina: 73 },
  ]);
  positionPlayer(w, 'AWAY', 'ST', 540, 344, 1, 0, 75);

  w.phase = PHASE.PLAYING;
  if (raka) {
    w.activeHomeId = raka.id;
    match.claimBall(raka);
    match.kickShot(raka, PITCH.goalTop + 20, 0.94, false);
  }
  advanceSteps(match, 11);
  w.ticker = 'Raka curls it — KEEPER DIVES AS CROWD ROARS!';
  return { match, tournament, screen: SCREEN.PLAY };
}
