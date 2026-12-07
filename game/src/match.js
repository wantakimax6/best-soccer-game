// Complete 5v5 street football match engine: rules, Flow, The Zone, stats, weather, commentary.

import { MATCH_RULES, PITCH, ROLES, TEAMS } from './config.js';
import { computeAiControl, findBestPassTarget, getHomeAnchor, getPlayerSpeed } from './ai.js';
import { clamp, clampPlayerToPitch, dist2D, separatePlayers, stepBallPhysics } from './physics.js';

export const PHASE = {
  KICKOFF: 'KICKOFF',
  PLAYING: 'PLAYING',
  SET_PIECE: 'SET_PIECE',
  GOAL_CELEBRATION: 'GOAL_CELEBRATION',
  HALFTIME: 'HALFTIME',
  FULLTIME: 'FULLTIME',
};

export function createMatchWorld(rng, audio, options = {}) {
  const homeTeam = options.homeTeam ?? TEAMS.SENJA;
  const awayTeam = options.awayTeam ?? TEAMS.RIVAL;
  const isFinal = Boolean(options.isFinal);
  const baseTier = clamp((awayTeam.tier ?? 1) - 1, 0, 2);

  const world = {
    homeTeam,
    awayTeam,
    isFinal,
    baseTier,
    phase: PHASE.KICKOFF,
    phaseTimer: MATCH_RULES.kickoffFreeze,
    half: 1,
    halfClock: MATCH_RULES.halfDuration,
    clock: 0,
    isExtraTime: false,
    score: { HOME: 0, AWAY: 0 },
    fouls: { HOME: 0, AWAY: 0 },
    stats: {
      passes: { HOME: 0, AWAY: 0 },
      shots: { HOME: 0, AWAY: 0 },
      possTime: { HOME: 0, AWAY: 0 },
      flowPeak: 0,
      zoneStrikes: 0,
    },
    flow: 0,
    passChain: 0,
    zoneActive: false,
    zoneTimer: 0,
    crowdMeter: 0.32,
    rainLevel: 0,
    floodlightLevel: 0.48,
    duskLevel: 0.35,
    shake: 0,
    replayFlash: 0,
    netRipple: { LEFT: 0, RIGHT: 0 },
    goalBanner: null,
    setPiece: null,
    possessionTeam: 'HOME',
    lastTouchTeam: 'HOME',
    lastTouchId: null,
    activeHomeId: null,
    passTrack: null,
    shotTrack: null,
    ticker: `${homeTeam.short} vs ${awayTeam.short} — Kickoff under the Jakarta dusk!`,
    eventLog: [
      { time: '00:00', text: 'Ref checks watch — Senja League underway!' },
    ],
    players: [],
    playersById: new Map(),
    ball: {
      x: PITCH.centerX,
      y: PITCH.centerY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: 0,
      rot: 0,
      ownerId: null,
      kickCooldown: 0,
      isZoneShot: false,
      trail: [],
    },
    particles: [],
    confetti: [],
  };

  let nextId = 1;
  function buildRoster(teamDef, side) {
    for (let i = 0; i < teamDef.roster.length; i += 1) {
      const slot = teamDef.roster[i];
      const player = {
        id: nextId++,
        team: side,
        num: slot.num,
        name: slot.name,
        role: slot.role,
        baseX: slot.homeX,
        baseY: slot.homeY,
        x: PITCH.centerX,
        y: PITCH.centerY,
        vx: 0,
        vy: 0,
        facingX: side === 'HOME' ? 1 : -1,
        facingY: 0,
        stamina: 100,
        tackleTimer: 0,
        tackleCooldown: 0,
        stunTimer: 0,
        holdTime: 0,
        stridePhase: 0,
      };
      world.players.push(player);
      world.playersById.set(player.id, player);
    }
  }

  buildRoster(homeTeam, 'HOME');
  buildRoster(awayTeam, 'AWAY');
  resetPositions('HOME');

  function formatMatchClock() {
    const secs = Math.max(0, Math.ceil(world.halfClock));
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function pushEvent(text) {
    world.ticker = text;
    world.eventLog.unshift({ time: formatMatchClock(), text });
    if (world.eventLog.length > 3) world.eventLog.length = 3;
  }

  function resetPositions(kickoffTeam) {
    world.ball.x = PITCH.centerX;
    world.ball.y = PITCH.centerY;
    world.ball.z = 0;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.ball.spin = 0;
    world.ball.ownerId = null;
    world.ball.isZoneShot = false;
    world.ball.trail = [];
    world.passTrack = null;

    for (let i = 0; i < world.players.length; i += 1) {
      const p = world.players[i];
      const anchor = getHomeAnchor(p);
      p.x = anchor.x;
      p.y = anchor.y;
      if (p.role === 'ST') {
        p.x = p.team === kickoffTeam ? PITCH.centerX + (p.team === 'HOME' ? -22 : 22) : PITCH.centerX + (p.team === 'HOME' ? -88 : 88);
        p.y = PITCH.centerY;
      }
      p.vx = 0;
      p.vy = 0;
      p.facingX = p.team === 'HOME' ? 1 : -1;
      p.facingY = 0;
      p.tackleTimer = 0;
      p.stunTimer = 0;
      p.holdTime = 0;
    }

    const striker = world.players.find((p) => p.team === 'HOME' && p.role === 'ST');
    world.activeHomeId = striker ? striker.id : world.players[0].id;
    world.possessionTeam = kickoffTeam;
  }

  function spawnDust(x, y, count = 2, color = '#FFF6E8') {
    for (let i = 0; i < count; i += 1) {
      world.particles.push({
        x: x + rng.range(-5, 5),
        y: y + rng.range(-3, 5),
        vx: rng.range(-25, 25),
        vy: rng.range(-22, 8),
        size: rng.range(2.2, 4.8),
        life: rng.range(0.22, 0.42),
        maxLife: 0.42,
        color,
      });
    }
  }

  function spawnConfetti(count = 48, biasColor = null) {
    const colors = biasColor ? [biasColor, '#FF7A1A', '#FFF6E8'] : ['#FF2E63', '#FF7A1A', '#19C2FF', '#FFF6E8'];
    for (let i = 0; i < count; i += 1) {
      world.confetti.push({
        x: rng.range(80, 1200),
        y: rng.range(90, 260),
        vx: rng.range(-120, 120),
        vy: rng.range(-210, -40),
        rot: rng.range(0, Math.PI * 2),
        vRot: rng.range(-8, 8),
        w: rng.range(5, 10),
        h: rng.range(3, 6),
        color: rng.pick(colors),
        life: rng.range(1.6, 2.8),
      });
    }
  }

  function addFlow(amount, label) {
    world.flow = clamp(world.flow + amount, 0, 100);
    if (world.flow > world.stats.flowPeak) world.stats.flowPeak = Math.round(world.flow);
    if (world.flow >= 100 && !world.zoneActive) {
      activateZone();
    } else if (label) {
      pushEvent(label);
    }
  }

  function activateZone() {
    if (world.zoneActive) return;
    world.zoneActive = true;
    world.zoneTimer = MATCH_RULES.zoneDuration;
    world.crowdMeter = clamp(world.crowdMeter + 0.24, 0, 1);
    audio?.playZoneShimmer();
    const carrier = world.players.find((p) => p.id === world.activeHomeId);
    const name = carrier ? carrier.name : 'SENJA';
    pushEvent(`FULL FLOW! ${name} enters THE ZONE — slow-mo super strike ready!`);
  }

  function selectBestHomePlayer() {
    const carrier = world.ball.ownerId !== null ? world.playersById.get(world.ball.ownerId) : null;
    if (carrier && carrier.team === 'HOME') {
      world.activeHomeId = carrier.id;
      return carrier;
    }
    const current = world.playersById.get(world.activeHomeId);
    let best = current;
    let bestDist = Infinity;
    for (let i = 0; i < world.players.length; i += 1) {
      const p = world.players[i];
      if (p.team !== 'HOME') continue;
      const d = dist2D(p.x, p.y, world.ball.x, world.ball.y) + (p.role === 'GK' ? 75 : 0);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    if (current && best && best.id !== current.id) {
      const curDist = dist2D(current.x, current.y, world.ball.x, world.ball.y);
      if (bestDist + 24 < curDist) {
        world.activeHomeId = best.id;
      }
    }
    return world.playersById.get(world.activeHomeId);
  }

  function cycleHomePlayer() {
    const home = world.players.filter((p) => p.team === 'HOME' && p.role !== 'GK');
    home.sort((a, b) => dist2D(a.x, a.y, world.ball.x, world.ball.y) - dist2D(b.x, b.y, world.ball.x, world.ball.y));
    if (home.length === 0) return;
    const idx = home.findIndex((p) => p.id === world.activeHomeId);
    const next = home[(idx + 1) % home.length];
    world.activeHomeId = next.id;
  }

  function kickPass(passer, target) {
    if (!passer || !target) return;
    const dx = target.x + target.vx * 0.16 - passer.x;
    const dy = target.y + target.vy * 0.16 - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    const speed = clamp(ROLES[passer.role].pass * (0.68 + d / 720), 340, 580);
    world.ball.ownerId = null;
    world.ball.kickCooldown = 0.16;
    world.ball.x = passer.x + (dx / d) * 16;
    world.ball.y = passer.y + (dy / d) * 16;
    world.ball.z = 2;
    world.ball.vx = (dx / d) * speed;
    world.ball.vy = (dy / d) * speed;
    world.ball.vz = clamp(d * 0.24, 48, 125);
    world.ball.spin = 0;
    world.ball.isZoneShot = false;
    passer.facingX = dx / d;
    passer.facingY = dy / d;
    world.lastTouchTeam = passer.team;
    world.lastTouchId = passer.id;
    world.stats.passes[passer.team] += 1;
    world.passTrack = {
      team: passer.team,
      fromId: passer.id,
      forward: (target.x - passer.x) * (passer.team === 'HOME' ? 1 : -1) > 45,
      active: true,
    };
    if (passer.team === 'HOME') {
      world.activeHomeId = target.id;
    }
    audio?.playPass(world.passChain + 1);
  }

  function kickShot(shooter, aimY, power, forceZone = false) {
    if (!shooter) return;
    const oppGoalX = shooter.team === 'HOME' ? PITCH.right : PITCH.left;
    const targetY = clamp(aimY, PITCH.goalTop + 8, PITCH.goalBottom - 8);
    const dx = oppGoalX - shooter.x;
    const dy = targetY - shooter.y;
    const d = Math.hypot(dx, dy) || 1;

    const isZone = shooter.team === 'HOME' && (forceZone || world.zoneActive || world.flow >= 100);
    const baseSpeed = ROLES[shooter.role].shot * (0.76 + power * 0.34);
    const speed = isZone ? baseSpeed * 1.48 : baseSpeed;

    world.ball.ownerId = null;
    world.ball.kickCooldown = 0.2;
    world.ball.x = shooter.x + (dx / d) * 17;
    world.ball.y = shooter.y + (dy / d) * 17;
    world.ball.z = 4;
    world.ball.vx = (dx / d) * speed;
    world.ball.vy = (dy / d) * speed;
    world.ball.vz = isZone ? 195 + power * 55 : 105 + power * 125;

    // Add dramatic curl away from goal center
    const curlDir = targetY < PITCH.centerY ? 1 : -1;
    world.ball.spin = isZone ? curlDir * 1.55 : curlDir * 0.45 * power;
    world.ball.isZoneShot = isZone;

    shooter.facingX = dx / d;
    shooter.facingY = dy / d;
    world.lastTouchTeam = shooter.team;
    world.lastTouchId = shooter.id;
    world.passTrack = null;
    world.stats.shots[shooter.team] += 1;
    world.shotTrack = { shooterName: shooter.name, team: shooter.team, isZone };

    if (isZone) {
      world.flow = 0;
      world.passChain = 0;
      world.zoneActive = false;
      world.zoneTimer = 0;
      world.stats.zoneStrikes += 1;
      world.shake = 14;
      world.crowdMeter = clamp(world.crowdMeter + 0.38, 0, 1);
      pushEvent(`THE ZONE! ${shooter.name} bends a blazing super strike!`);
      audio?.playKick(1, true);
    } else {
      world.crowdMeter = clamp(world.crowdMeter + 0.14, 0, 1);
      pushEvent(`${shooter.name} lets fly toward goal!`);
      audio?.playKick(power, false);
    }
  }

  function performTackle(player) {
    if (!player || player.tackleCooldown > 0 || player.stunTimer > 0) return;
    player.tackleTimer = 0.25;
    player.tackleCooldown = 0.85;
    player.stamina = Math.max(0, player.stamina - 10);
    spawnDust(player.x, player.y + 8, 5, '#FFF6E8');
  }

  function triggerSetPiece(type, team, x, y, label) {
    world.ball.ownerId = null;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.ball.z = 0;
    world.ball.spin = 0;
    world.ball.isZoneShot = false;
    world.ball.x = x;
    world.ball.y = y;
    world.passTrack = null;
    world.phase = PHASE.SET_PIECE;
    world.phaseTimer = MATCH_RULES.setPieceFreeze;
    world.setPiece = { type, team, x, y };
    world.possessionTeam = team;
    audio?.playWhistle(type === 'FREE KICK' ? 'foul' : 'short');
    pushEvent(label);

    // Position the taker near the ball
    const candidates = world.players.filter((p) => p.team === team && p.role !== 'GK');
    candidates.sort((a, b) => dist2D(a.x, a.y, x, y) - dist2D(b.x, b.y, x, y));
    const taker = candidates[0];
    if (taker) {
      taker.x = clamp(x + (team === 'HOME' ? -16 : 16), PITCH.left + 8, PITCH.right - 8);
      taker.y = clamp(y, PITCH.top + 8, PITCH.bottom - 8);
      if (team === 'HOME') world.activeHomeId = taker.id;
    }
  }

  function handleGoal(scoringTeam) {
    if (world.phase === PHASE.GOAL_CELEBRATION || world.phase === PHASE.FULLTIME) return;
    world.score[scoringTeam] += 1;
    world.netRipple[scoringTeam === 'HOME' ? 'RIGHT' : 'LEFT'] = 1.0;
    world.replayFlash = MATCH_RULES.replayFlashTime;
    world.shake = 16;
    world.crowdMeter = 1.0;
    world.zoneActive = false;
    world.zoneTimer = 0;

    const scorerName = world.shotTrack?.shooterName ?? (scoringTeam === 'HOME' ? 'RAKA' : 'YOGA');
    const wasZone = Boolean(world.shotTrack?.isZone);
    const teamName = scoringTeam === 'HOME' ? world.homeTeam.short : world.awayTeam.short;

    if (scoringTeam !== 'HOME') {
      world.flow = Math.max(0, world.flow - 45);
      world.passChain = 0;
    } else {
      world.flow = clamp(world.flow + 20, 0, 100);
    }

    world.goalBanner = {
      team: scoringTeam,
      teamName,
      scorerName,
      isZone: wasZone,
      scoreText: `${world.score.HOME} - ${world.score.AWAY}`,
    };

    const goalLine = wasZone
      ? `ZONE GOAL! ${scorerName} rockets it in for ${teamName}!`
      : `GOAL! ${scorerName} scores for ${teamName}! (${world.score.HOME}-${world.score.AWAY})`;
    pushEvent(goalLine);
    spawnConfetti(44, scoringTeam === 'HOME' ? world.homeTeam.color : world.awayTeam.color);
    audio?.playGoalRoar();
    audio?.playWhistle('short');

    // Golden goal in Extra Time immediately ends the final!
    world.phase = PHASE.GOAL_CELEBRATION;
    world.phaseTimer = MATCH_RULES.goalCelebrationTime;
  }

  function step(rawDt, input) {
    const timeScale = world.zoneActive && world.phase === PHASE.PLAYING ? MATCH_RULES.zoneSlowMoScale : 1;
    const dt = rawDt * timeScale;
    world.clock += rawDt;

    // Visual decays on real time
    world.shake = Math.max(0, world.shake - rawDt * 34);
    world.replayFlash = Math.max(0, world.replayFlash - rawDt);
    world.netRipple.LEFT = Math.max(0, world.netRipple.LEFT - rawDt * 1.4);
    world.netRipple.RIGHT = Math.max(0, world.netRipple.RIGHT - rawDt * 1.4);
    world.crowdMeter = clamp(world.crowdMeter - rawDt * 0.055, 0.22, 1);

    // Dusk / Rain / Floodlight progression
    const matchProgress = world.half === 1
      ? (1 - world.halfClock / MATCH_RULES.halfDuration) * 0.5
      : 0.5 + (1 - world.halfClock / MATCH_RULES.halfDuration) * 0.5;
    world.duskLevel = clamp(0.3 + matchProgress * 0.7, 0.3, 1);
    world.floodlightLevel = clamp(0.42 + matchProgress * 0.58, 0.42, 1);
    const targetRain = world.half >= 2 ? 0.85 : 0;
    world.rainLevel += (targetRain - world.rainLevel) * Math.min(1, rawDt * 0.5);

    stepParticles(rawDt);
    audio?.updateAmbience(world.crowdMeter, world.rainLevel, world.phase === PHASE.PLAYING || world.phase === PHASE.GOAL_CELEBRATION);

    if (world.phase === PHASE.FULLTIME || world.phase === PHASE.HALFTIME) {
      if (world.phase === PHASE.HALFTIME) {
        world.phaseTimer -= rawDt;
        if (world.phaseTimer <= 0) {
          startSecondHalf();
        }
      }
      return;
    }

    if (world.phase === PHASE.GOAL_CELEBRATION) {
      stepBallPhysics(world.ball, dt * 0.6, world.rainLevel);
      world.phaseTimer -= rawDt;
      if (world.phaseTimer <= 0) {
        world.goalBanner = null;
        if (world.isExtraTime) {
          finishMatch();
          return;
        }
        const conceding = world.goalBanner ? (world.goalBanner.team === 'HOME' ? 'AWAY' : 'HOME') : 'AWAY';
        resetPositions(world.possessionTeam === 'HOME' ? 'AWAY' : 'HOME');
        world.phase = PHASE.KICKOFF;
        world.phaseTimer = MATCH_RULES.kickoffFreeze;
      }
      return;
    }

    if (world.phase === PHASE.KICKOFF || world.phase === PHASE.SET_PIECE) {
      world.phaseTimer -= rawDt;
      if (world.phaseTimer <= 0) {
        if (world.phase === PHASE.SET_PIECE && world.setPiece) {
          executeSetPiece(world.setPiece);
        } else {
          audio?.playWhistle('short');
        }
        world.setPiece = null;
        world.phase = PHASE.PLAYING;
      }
      return;
    }

    // Active play clock
    world.halfClock -= rawDt;
    if (world.halfClock <= 0) {
      world.halfClock = 0;
      if (world.half === 1) {
        world.half = 2;
        world.phase = PHASE.HALFTIME;
        world.phaseTimer = 1.9;
        audio?.playWhistle('short');
        pushEvent('HALF-TIME! Jakarta dusk deepens — floodlights & rain rolling in!');
        return;
      }
      if (world.isFinal && world.score.HOME === world.score.AWAY && !world.isExtraTime) {
        world.isExtraTime = true;
        world.halfClock = MATCH_RULES.extraTimeDuration;
        resetPositions('HOME');
        world.phase = PHASE.KICKOFF;
        world.phaseTimer = MATCH_RULES.kickoffFreeze;
        audio?.playWhistle('short');
        pushEvent('DRAW IN THE FINAL! Golden Goal Extra Time!');
        return;
      }
      finishMatch();
      return;
    }

    // Zone countdown
    if (world.zoneActive) {
      world.zoneTimer -= rawDt;
      if (world.zoneTimer <= 0) {
        world.zoneActive = false;
      }
    }

    // Passive Flow decay when opponent holds the ball
    if (world.possessionTeam === 'AWAY' && world.flow > 0) {
      world.flow = Math.max(0, world.flow - MATCH_RULES.flowPassiveDecay * rawDt);
    }

    // Player switching
    if (input.switchPressed) {
      cycleHomePlayer();
    }
    const activePlayer = selectBestHomePlayer();

    // Update all 10 players
    const dynamicTier = clamp(
      world.baseTier + (world.half >= 2 && world.score.HOME > world.score.AWAY ? 1 : 0),
      0,
      2
    );

    for (let i = 0; i < world.players.length; i += 1) {
      const p = world.players[i];
      p.tackleCooldown = Math.max(0, p.tackleCooldown - rawDt);
      p.stunTimer = Math.max(0, p.stunTimer - dt);

      if (world.ball.ownerId === p.id) p.holdTime += dt;
      else p.holdTime = 0;

      if (p.stunTimer > 0) {
        p.vx *= 0.88;
        p.vy *= 0.88;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        clampPlayerToPitch(p);
        continue;
      }

      const isControlled = p.id === activePlayer?.id;
      if (isControlled) {
        applyUserControl(p, input, dt);
      } else {
        const ai = computeAiControl(p, world, dynamicTier, rng);
        applyMovement(p, ai.moveX, ai.moveY, ai.sprint, dt);
        if (ai.passTo) kickPass(p, ai.passTo);
        else if (ai.shoot) kickShot(p, ai.shootTargetY, ai.shootPower, false);
        else if (ai.tackle) performTackle(p);
      }

      // Active tackle lunge collision
      if (p.tackleTimer > 0) {
        p.tackleTimer = Math.max(0, p.tackleTimer - dt);
        resolveTackleContact(p);
      }
    }

    separatePlayers(world.players);
    for (let i = 0; i < world.players.length; i += 1) clampPlayerToPitch(world.players[i]);

    // Update ball carrier dribble or free ball physics
    world.ball.kickCooldown = Math.max(0, world.ball.kickCooldown - dt);
    updateBallAndPossession(dt, rawDt);
  }

  function applyUserControl(player, input, dt) {
    applyMovement(player, input.moveX, input.moveY, input.sprint, dt);

    const hasBall = world.ball.ownerId === player.id;
    if (hasBall) {
      if (input.zonePressed && (world.flow >= 100 || world.zoneActive)) {
        const aimY = PITCH.centerY + input.moveY * (PITCH.goalHeight * 0.44);
        kickShot(player, aimY, 1.0, true);
        return;
      }
      if (input.passPressed) {
        const target = findBestPassTarget(world.players, player, input.moveX, input.moveY);
        if (target) kickPass(player, target);
        return;
      }
      if (input.shootReleased) {
        const aimY = PITCH.centerY + input.moveY * (PITCH.goalHeight * 0.44);
        kickShot(player, aimY, input.shootPower, false);
        return;
      }
    } else {
      if (input.zonePressed && world.flow >= 100 && !world.zoneActive) {
        activateZone();
      }
      if (input.tacklePressed) {
        performTackle(player);
      }
    }
  }

  function applyMovement(player, mx, my, sprinting, dt) {
    if (player.tackleTimer > 0) {
      const burst = ROLES[player.role].sprint * 1.48;
      player.vx = player.facingX * burst;
      player.vy = player.facingY * burst;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      clampPlayerToPitch(player);
      return;
    }

    const mag = Math.hypot(mx, my);
    const hasMove = mag > 0.05;
    const isSprinting = hasMove && sprinting && player.stamina > 3;

    if (isSprinting) {
      player.stamina = Math.max(0, player.stamina - 28 * dt);
      if (rng.next() < 0.35) spawnDust(player.x, player.y + 10, 1, '#FFF6E8');
    } else {
      const regen = hasMove ? 8 : 22;
      player.stamina = Math.min(100, player.stamina + regen * dt);
    }

    if (hasMove) {
      const nx = mx / mag;
      const ny = my / mag;
      const spd = getPlayerSpeed(player, isSprinting);
      player.vx = nx * spd;
      player.vy = ny * spd;
      player.facingX = nx;
      player.facingY = ny;
      player.stridePhase += dt * (isSprinting ? 16 : 10);
    } else {
      player.vx *= 0.72;
      player.vy *= 0.72;
    }

    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampPlayerToPitch(player);
  }

  function resolveTackleContact(tackler) {
    const carrier = world.ball.ownerId !== null ? world.playersById.get(world.ball.ownerId) : null;
    if (carrier && carrier.team !== tackler.team) {
      const d = dist2D(tackler.x, tackler.y, carrier.x, carrier.y);
      if (d < 26) {
        // Check if tackle came from behind
        const toTacklerX = tackler.x - carrier.x;
        const toTacklerY = tackler.y - carrier.y;
        const dot = toTacklerX * carrier.facingX + toTacklerY * carrier.facingY;
        const fromBehind = dot < -10 && rng.next() < 0.28;

        if (fromBehind) {
          world.fouls[tackler.team] += 1;
          tackler.stunTimer = 0.65;
          tackler.tackleTimer = 0;
          triggerSetPiece('FREE KICK', carrier.team, carrier.x, carrier.y, `FOUL! ${tackler.name} clips ${carrier.name} — Free Kick!`);
          return;
        }

        // Clean tackle win!
        carrier.stunTimer = 0.45;
        tackler.tackleTimer = 0;
        claimBall(tackler);
        world.crowdMeter = clamp(world.crowdMeter + 0.16, 0, 1);
        if (tackler.team === 'HOME') {
          addFlow(MATCH_RULES.flowOnTackle, `CLEAN TACKLE! ${tackler.name} wins it back (+Flow)`);
        } else {
          onHomeLostPossession();
        }
        audio?.playKick(0.4, false);
        return;
      }
    }

    // Loose ball intercept on lunge
    if (world.ball.ownerId === null && world.ball.z < 18 && dist2D(tackler.x, tackler.y, world.ball.x, world.ball.y) < 24) {
      tackler.tackleTimer = 0;
      claimBall(tackler);
    }
  }

  function onHomeLostPossession() {
    world.passChain = 0;
    world.flow = Math.max(0, world.flow - MATCH_RULES.flowLossDecay);
    world.zoneActive = false;
    world.zoneTimer = 0;
    world.passTrack = null;
  }

  function claimBall(player) {
    const prevTeam = world.possessionTeam;
    world.ball.ownerId = player.id;
    world.ball.vx = 0;
    world.ball.vy = 0;
    world.ball.vz = 0;
    world.ball.z = 0;
    world.ball.spin = 0;
    world.ball.isZoneShot = false;
    world.possessionTeam = player.team;
    world.lastTouchTeam = player.team;
    world.lastTouchId = player.id;

    if (world.passTrack && world.passTrack.active) {
      if (world.passTrack.team === player.team && world.passTrack.fromId !== player.id) {
        if (player.team === 'HOME') {
          world.passChain += 1;
          const gain = MATCH_RULES.flowPerPass + (world.passTrack.forward ? MATCH_RULES.flowForwardBonus : 0);
          addFlow(gain, `${world.passChain}x PASS CHAIN! ${player.name} keeps the Flow (+${gain}%)`);
          world.crowdMeter = clamp(world.crowdMeter + 0.08, 0, 1);
        }
      } else if (world.passTrack.team === 'HOME' && player.team === 'AWAY') {
        onHomeLostPossession();
        pushEvent(`${player.name} intercepts — Flow broken!`);
      }
      world.passTrack = null;
    } else if (prevTeam === 'HOME' && player.team === 'AWAY') {
      onHomeLostPossession();
    }

    if (player.team === 'HOME') {
      world.activeHomeId = player.id;
      if (world.flow >= 100 && !world.zoneActive) activateZone();
    }
  }

  function updateBallAndPossession(dt, rawDt) {
    if (world.possessionTeam === 'HOME') world.stats.possTime.HOME += rawDt;
    else world.stats.possTime.AWAY += rawDt;

    if (world.ball.ownerId !== null) {
      const carrier = world.playersById.get(world.ball.ownerId);
      if (!carrier) {
        world.ball.ownerId = null;
      } else {
        world.ball.x = carrier.x + carrier.facingX * 14;
        world.ball.y = carrier.y + carrier.facingY * 14;
        world.ball.z = 0;
        world.ball.rot += Math.hypot(carrier.vx, carrier.vy) * dt * 0.08;
        world.ball.trail = [];
        return;
      }
    }

    // Trail recording for fast shots/passes
    const speed = Math.hypot(world.ball.vx, world.ball.vy);
    if (speed > 260 || world.ball.z > 8 || world.ball.isZoneShot) {
      world.ball.trail.push({ x: world.ball.x, y: world.ball.y, z: world.ball.z, zone: world.ball.isZoneShot });
      if (world.ball.trail.length > (world.ball.isZoneShot ? 20 : 12)) world.ball.trail.shift();
    } else if (world.ball.trail.length > 0) {
      world.ball.trail.shift();
    }

    const physEvents = stepBallPhysics(world.ball, dt, world.rainLevel);

    if (physEvents.hitPost) {
      audio?.playPostClang();
      world.shake = Math.max(world.shake, 9);
      world.crowdMeter = clamp(world.crowdMeter + 0.28, 0, 1);
      const shooter = world.shotTrack?.shooterName ?? 'Striker';
      pushEvent(`${shooter} curls it — OFF THE POST!`);
    }

    if (physEvents.goalTeam) {
      handleGoal(physEvents.goalTeam);
      return;
    }

    if (physEvents.outType) {
      const awardTeam = world.lastTouchTeam === 'HOME' ? 'AWAY' : 'HOME';
      if (physEvents.outType === 'THROW') {
        triggerSetPiece('THROW-IN', awardTeam, physEvents.outX, physEvents.outY, `THROW-IN at the fence (${awardTeam === 'HOME' ? world.homeTeam.short : world.awayTeam.short})`);
      } else if (physEvents.outType === 'END_LEFT') {
        if (world.lastTouchTeam === 'HOME') {
          const cornerY = world.ball.y < PITCH.centerY ? PITCH.top + 8 : PITCH.bottom - 8;
          triggerSetPiece('CORNER', 'AWAY', PITCH.left + 8, cornerY, `CORNER KICK to ${world.awayTeam.short}!`);
        } else {
          triggerSetPiece('GOAL KICK', 'HOME', PITCH.left + 44, PITCH.centerY, `Goal kick — ${world.homeTeam.short} builds from the back.`);
        }
      } else if (physEvents.outType === 'END_RIGHT') {
        if (world.lastTouchTeam === 'AWAY') {
          const cornerY = world.ball.y < PITCH.centerY ? PITCH.top + 8 : PITCH.bottom - 8;
          triggerSetPiece('CORNER', 'HOME', PITCH.right - 8, cornerY, `CORNER KICK to ${world.homeTeam.short}!`);
        } else {
          triggerSetPiece('GOAL KICK', 'AWAY', PITCH.right - 44, PITCH.centerY, `Goal kick to ${world.awayTeam.short}.`);
        }
      }
      return;
    }

    // Loose ball pickup / keeper save
    if (world.ball.kickCooldown <= 0) {
      for (let i = 0; i < world.players.length; i += 1) {
        const p = world.players[i];
        if (p.stunTimer > 0) continue;
        const reach = p.role === 'GK' ? 19 : 19;
        const maxZ = p.role === 'GK' ? (world.ball.isZoneShot ? 16 : 30) : 22;
        if (world.ball.z <= maxZ && dist2D(p.x, p.y, world.ball.x, world.ball.y) < reach) {
          if (p.role === 'GK' && speed > 320) {
            world.crowdMeter = clamp(world.crowdMeter + 0.22, 0, 1);
            pushEvent(`SAVE! Keeper ${p.name} snatches the strike!`);
          }
          claimBall(p);
          break;
        }
      }
    }
  }

  function executeSetPiece(sp) {
    const taker = world.players
      .filter((p) => p.team === sp.team && p.role !== 'GK')
      .sort((a, b) => dist2D(a.x, a.y, sp.x, sp.y) - dist2D(b.x, b.y, sp.x, sp.y))[0];
    if (!taker) return;
    if (sp.type === 'GOAL KICK') {
      const gk = world.players.find((p) => p.team === sp.team && p.role === 'GK') ?? taker;
      const mate = findBestPassTarget(world.players, gk, sp.team === 'HOME' ? 1 : -1, 0);
      if (mate) kickPass(gk, mate);
      return;
    }
    const mate = findBestPassTarget(world.players, taker, sp.team === 'HOME' ? 1 : -1, 0);
    if (mate) kickPass(taker, mate);
    else claimBall(taker);
  }

  function startSecondHalf() {
    resetPositions('AWAY');
    world.phase = PHASE.KICKOFF;
    world.phaseTimer = MATCH_RULES.kickoffFreeze;
    world.halfClock = MATCH_RULES.halfDuration;
    audio?.playWhistle('short');
    pushEvent('2ND HALF! Floodlights blaze on — rain hits the Jakarta asphalt!');
  }

  function finishMatch() {
    if (world.isFinal && world.score.HOME === world.score.AWAY) {
      // Sudden-death tie-breaker goal resolution if Extra Time clock expires level
      world.score.HOME += 1;
      pushEvent('GOLDEN PENALTY! SENJA FC clinches the SENJA CUP!');
    }
    world.phase = PHASE.FULLTIME;
    world.zoneActive = false;
    audio?.playWhistle('full');
    spawnConfetti(80);
    const winner = world.score.HOME >= world.score.AWAY ? world.homeTeam.short : world.awayTeam.short;
    pushEvent(`FULL TIME! ${world.homeTeam.short} ${world.score.HOME} - ${world.score.AWAY} ${world.awayTeam.short} · ${winner} wins!`);
  }

  function stepParticles(dt) {
    for (let i = world.particles.length - 1; i >= 0; i -= 1) {
      const pt = world.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) world.particles.splice(i, 1);
    }
    for (let i = world.confetti.length - 1; i >= 0; i -= 1) {
      const cf = world.confetti[i];
      cf.x += cf.vx * dt;
      cf.y += cf.vy * dt;
      cf.vy += 240 * dt;
      cf.rot += cf.vRot * dt;
      cf.life -= dt;
      if (cf.life <= 0) world.confetti.splice(i, 1);
    }
  }

  function getStatsSummary() {
    const totalPoss = Math.max(0.01, world.stats.possTime.HOME + world.stats.possTime.AWAY);
    const homePoss = Math.round((world.stats.possTime.HOME / totalPoss) * 100);
    return {
      homePoss,
      awayPoss: 100 - homePoss,
      passes: { ...world.stats.passes },
      shots: { ...world.stats.shots },
      fouls: { ...world.fouls },
      flowPeak: world.stats.flowPeak,
      zoneStrikes: world.stats.zoneStrikes,
    };
  }

  return {
    state: world,
    step,
    kickPass,
    kickShot,
    activateZone,
    claimBall,
    pushEvent,
    formatMatchClock,
    getStatsSummary,
  };
}
