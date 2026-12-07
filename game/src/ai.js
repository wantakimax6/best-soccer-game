// 5v5 tactical AI for teammates and 3-tier opponents (keeper, defender, midfielders, striker).

import { DIFFICULTY_TIERS, PITCH, ROLES } from './config.js';
import { clamp, dist2D } from './physics.js';

export function getHomeAnchor(player) {
  const isHome = player.team === 'HOME';
  const nx = isHome ? player.baseX : 1 - player.baseX;
  const ny = isHome ? player.baseY : 1 - player.baseY;
  return {
    x: PITCH.left + nx * PITCH.width,
    y: PITCH.top + ny * PITCH.height,
  };
}

export function computeAiControl(player, world, tierIndex, rng) {
  const tier = DIFFICULTY_TIERS[clamp(tierIndex, 0, DIFFICULTY_TIERS.length - 1)];
  const ball = world.ball;
  const isHome = player.team === 'HOME';
  const attackDir = isHome ? 1 : -1;
  const ownGoalX = isHome ? PITCH.left : PITCH.right;
  const oppGoalX = isHome ? PITCH.right : PITCH.left;
  const anchor = getHomeAnchor(player);

  const intent = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    passTo: null,
    shoot: false,
    shootTargetY: PITCH.centerY,
    shootPower: 0.78,
    tackle: false,
  };

  // If this AI player currently holds the ball
  if (ball.ownerId === player.id) {
    return computeCarrierAi(player, world, tier, attackDir, oppGoalX, intent, rng);
  }

  // Keeper logic
  if (player.role === 'GK') {
    const gkX = isHome ? PITCH.left + 20 : PITCH.right - 20;
    const predictedY = ball.y + ball.vy * 0.28;
    const gkY = clamp(predictedY, PITCH.goalTop + 10, PITCH.goalBottom - 10);
    const ballNearBox = Math.abs(ball.x - ownGoalX) < 95 && ball.ownerId === null;
    const tx = ballNearBox ? clamp(ball.x, PITCH.left + 10, PITCH.right - 10) : gkX;
    const ty = ballNearBox ? clamp(ball.y, PITCH.goalTop - 12, PITCH.goalBottom + 12) : gkY;
    aimToward(player, tx, ty, intent, Math.abs(ball.vy) > 150 || ballNearBox);
    return intent;
  }

  const teamHasBall = world.possessionTeam === player.team;
  const closestChaser = findClosestOutfield(world.players, player.team, ball);

  if (teamHasBall) {
    // Offensive support shape: push forward into space and open passing lanes
    const ballRatio = (ball.x - PITCH.left) / PITCH.width;
    const advance = isHome ? ballRatio * 185 : (1 - ballRatio) * -185;
    let tx = anchor.x + advance * (player.role === 'DEF' ? 0.45 : 0.88);
    if (player.role === 'ST') {
      tx = clamp(ball.x + attackDir * 150, PITCH.left + 120, PITCH.right - 85);
    }
    const laneOffset = Math.sin(world.clock * 1.4 + player.num) * 28;
    const ty = clamp(anchor.y + laneOffset, PITCH.top + 32, PITCH.bottom - 32);
    aimToward(player, tx, ty, intent, false);
    return intent;
  }

  // Defending / loose ball
  const shouldPress = closestChaser && closestChaser.id === player.id;
  if (shouldPress) {
    const leadX = ball.x + ball.vx * 0.12;
    const leadY = ball.y + ball.vy * 0.12;
    const dBall = dist2D(player.x, player.y, ball.x, ball.y);
    const carrier = ball.ownerId !== null ? world.playersById.get(ball.ownerId) : null;
    const shouldSprint = player.stamina > 28 && (ball.ownerId === null || rng.next() < tier.sprintBias);
    aimToward(player, leadX, leadY, intent, shouldSprint);

    if (carrier && carrier.team !== player.team && dBall < 36 && player.tackleCooldown <= 0) {
      if (rng.next() < 0.055 * tier.pressAggression) {
        intent.tackle = true;
      }
    }
    return intent;
  }

  // Defensive shape: shift between ball and own goal
  const shiftX = (ball.x - PITCH.centerX) * 0.36;
  const shiftY = (ball.y - PITCH.centerY) * 0.38;
  const tx = clamp(anchor.x + shiftX, PITCH.left + 58, PITCH.right - 58);
  const ty = clamp(anchor.y + shiftY, PITCH.top + 30, PITCH.bottom - 30);
  aimToward(player, tx, ty, intent, false);
  return intent;
}

function computeCarrierAi(player, world, tier, attackDir, oppGoalX, intent, rng) {
  const distToGoal = Math.abs(oppGoalX - player.x);
  const nearestOpp = findNearestOpponent(world.players, player);
  const pressureDist = nearestOpp ? dist2D(player.x, player.y, nearestOpp.x, nearestOpp.y) : 999;

  // Keeper clears/passes quickly
  if (player.role === 'GK') {
    const mate = findBestPassTarget(world.players, player, attackDir, 0);
    if (mate && player.holdTime > 0.38) {
      intent.passTo = mate;
      return intent;
    }
  }

  // Shoot when within range and angle is decent
  const inShootRange = distToGoal < (player.role === 'ST' ? 285 : 230);
  const alignedWithGoal = Math.abs(player.y - PITCH.centerY) < 135;
  if (inShootRange && alignedWithGoal && player.holdTime > 0.25 && rng.next() < 0.28 * tier.reaction) {
    const oppKeeper = world.players.find((p) => p.team !== player.team && p.role === 'GK');
    const aimTop = oppKeeper ? oppKeeper.y > PITCH.centerY : rng.next() < 0.5;
    intent.shoot = true;
    intent.shootTargetY = aimTop ? PITCH.goalTop + 12 : PITCH.goalBottom - 12;
    intent.shootPower = clamp(0.78 + rng.range(0, 0.22) * tier.shotPower, 0.75, 1.0);
    return intent;
  }

  // Pass under pressure or when a teammate is well ahead
  const mate = findBestPassTarget(world.players, player, attackDir, 0);
  if (mate && (pressureDist < 72 || (player.holdTime > 0.72 && (mate.x - player.x) * attackDir > 75))) {
    if (rng.next() < 0.14 * tier.reaction || pressureDist < 52) {
      intent.passTo = mate;
      return intent;
    }
  }

  // Dribble toward goal while weaving away from nearest defender
  let targetY = PITCH.centerY + Math.sin(world.clock * 2.1 + player.num) * 48;
  if (nearestOpp && pressureDist < 95) {
    targetY = player.y < nearestOpp.y ? PITCH.top + 65 : PITCH.bottom - 65;
  }
  const targetX = clamp(player.x + attackDir * 140, PITCH.left + 70, PITCH.right - 70);
  aimToward(player, targetX, targetY, intent, player.stamina > 36 && pressureDist < 120);
  return intent;
}

function aimToward(player, tx, ty, intent, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d > 8) {
    intent.moveX = dx / d;
    intent.moveY = dy / d;
    intent.sprint = sprint && d > 28;
  }
}

function findClosestOutfield(players, team, ball) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < players.length; i += 1) {
    const p = players[i];
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist2D(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function findNearestOpponent(players, player) {
  let best = null;
  let bestD = Infinity;
  for (let i = 0; i < players.length; i += 1) {
    const p = players[i];
    if (p.team === player.team) continue;
    const d = dist2D(p.x, p.y, player.x, player.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function findBestPassTarget(players, passer, aimX = 0, aimY = 0) {
  const safeX = Number.isFinite(aimX) ? aimX : 0;
  const safeY = Number.isFinite(aimY) ? aimY : 0;
  const hasAim = Math.abs(safeX) > 0.15 || Math.abs(safeY) > 0.15;
  const dirX = hasAim ? safeX : passer.facingX;
  const dirY = hasAim ? safeY : passer.facingY;
  const dirMag = Math.hypot(dirX, dirY) || 1;
  const nx = dirX / dirMag;
  const ny = dirY / dirMag;
  const attackDir = passer.team === 'HOME' ? 1 : -1;

  let best = null;
  let bestScore = -Infinity;
  for (let i = 0; i < players.length; i += 1) {
    const mate = players[i];
    if (mate.team !== passer.team || mate.id === passer.id) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 28) continue;

    const dot = (dx / dist) * nx + (dy / dist) * ny;
    const forwardBonus = ((mate.x - passer.x) * attackDir) * 0.0025;
    const distPenalty = Math.abs(dist - 190) * 0.0018;
    const gkPenalty = mate.role === 'GK' ? -0.65 : 0;
    const score = (hasAim ? dot * 1.45 : dot * 0.5) + forwardBonus - distPenalty + gkPenalty;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function getPlayerSpeed(player, sprinting) {
  const role = ROLES[player.role];
  if (sprinting && player.stamina > 4) return role.sprint;
  return role.speed;
}
