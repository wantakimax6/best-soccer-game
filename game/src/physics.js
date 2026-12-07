// 3D ball physics (arc, spin curve, posts, net bulge, boundaries) and player collisions.

import { MATCH_RULES, PITCH } from './config.js';

const GRAVITY = 740;
const POST_RADIUS = 5;

export function clamp(val, min, max) {
  return val < min ? min : val > max ? max : val;
}

export function dist2D(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function stepBallPhysics(ball, dt, rainLevel) {
  const events = {
    goalTeam: null,
    outType: null,
    outX: ball.x,
    outY: ball.y,
    hitPost: false,
    bounced: false,
  };

  if (ball.ownerId !== null) {
    return events;
  }

  // Magnus curve perpendicular to horizontal travel
  if (Math.abs(ball.spin) > 0.01) {
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 20) {
      const nx = -ball.vy / speed;
      const ny = ball.vx / speed;
      const curveAccel = ball.spin * speed * 1.15;
      ball.vx += nx * curveAccel * dt;
      ball.vy += ny * curveAccel * dt;
    }
    ball.spin *= Math.pow(0.45, dt);
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= GRAVITY * dt;

  // Ground bounce & wet asphalt rolling friction
  if (ball.z <= 0) {
    if (ball.vz < -95) {
      events.bounced = true;
      ball.vz = -ball.vz * 0.56;
    } else {
      ball.vz = 0;
    }
    ball.z = 0;
    const wetSlide = rainLevel > 0.2 ? 0.48 : 0.42;
    const damp = Math.pow(wetSlide, dt);
    ball.vx *= damp;
    ball.vy *= damp;
  } else {
    const airDamp = Math.pow(0.84, dt);
    ball.vx *= airDamp;
    ball.vy *= airDamp;
  }

  ball.rot += Math.hypot(ball.vx, ball.vy) * dt * 0.08;

  // Goalpost collisions (4 posts)
  const posts = [
    { x: PITCH.left, y: PITCH.goalTop },
    { x: PITCH.left, y: PITCH.goalBottom },
    { x: PITCH.right, y: PITCH.goalTop },
    { x: PITCH.right, y: PITCH.goalBottom },
  ];
  for (let i = 0; i < posts.length; i += 1) {
    const post = posts[i];
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    const minD = MATCH_RULES.ballRadius + POST_RADIUS;
    if (d < minD && ball.z <= PITCH.goalCrossbarZ + 4) {
      const nx = d > 0.001 ? dx / d : 1;
      const ny = d > 0.001 ? dy / d : 0;
      ball.x = post.x + nx * minD;
      ball.y = post.y + ny * minD;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx = (ball.vx - 2 * dot * nx) * 0.78;
        ball.vy = (ball.vy - 2 * dot * ny) * 0.78;
        events.hitPost = true;
      }
    }
  }

  // Goal net checks
  const inGoalMouthY = ball.y > PITCH.goalTop + 4 && ball.y < PITCH.goalBottom - 4;
  if (inGoalMouthY && ball.z <= PITCH.goalCrossbarZ) {
    if (ball.x < PITCH.left - 3) {
      events.goalTeam = 'AWAY';
      clampInsideNet(ball, 'LEFT');
      return events;
    }
    if (ball.x > PITCH.right + 3) {
      events.goalTeam = 'HOME';
      clampInsideNet(ball, 'RIGHT');
      return events;
    }
  }

  // Crossbar hit if ball passes goal line right at crossbar height
  if (inGoalMouthY && Math.abs(ball.z - PITCH.goalCrossbarZ) < 6) {
    if (Math.abs(ball.x - PITCH.left) < 8 || Math.abs(ball.x - PITCH.right) < 8) {
      ball.vx = -ball.vx * 0.65;
      ball.vz = Math.abs(ball.vz) * 0.55;
      events.hitPost = true;
    }
  }

  // Touchline out (throw-in at the fence)
  if (ball.y < PITCH.top - 4) {
    events.outType = 'THROW';
    events.outX = clamp(ball.x, PITCH.left + 26, PITCH.right - 26);
    events.outY = PITCH.top + 4;
    return events;
  }
  if (ball.y > PITCH.bottom + 4) {
    events.outType = 'THROW';
    events.outX = clamp(ball.x, PITCH.left + 26, PITCH.right - 26);
    events.outY = PITCH.bottom - 4;
    return events;
  }

  // Endline out (corner or goal kick)
  if (ball.x < PITCH.left - 4) {
    events.outType = 'END_LEFT';
    events.outX = PITCH.left + 4;
    events.outY = clamp(ball.y, PITCH.top + 16, PITCH.bottom - 16);
    return events;
  }
  if (ball.x > PITCH.right + 4) {
    events.outType = 'END_RIGHT';
    events.outX = PITCH.right - 4;
    events.outY = clamp(ball.y, PITCH.top + 16, PITCH.bottom - 16);
    return events;
  }

  return events;
}

export function clampInsideNet(ball, side) {
  ball.vx *= 0.42;
  ball.vy *= 0.42;
  ball.vz *= 0.45;
  if (side === 'LEFT') {
    const back = PITCH.left - PITCH.goalDepth + 8;
    if (ball.x < back) {
      ball.x = back;
      ball.vx = Math.abs(ball.vx) * 0.3;
    }
  } else {
    const back = PITCH.right + PITCH.goalDepth - 8;
    if (ball.x > back) {
      ball.x = back;
      ball.vx = -Math.abs(ball.vx) * 0.3;
    }
  }
  ball.y = clamp(ball.y, PITCH.goalTop + 8, PITCH.goalBottom - 8);
  ball.z = clamp(ball.z, 0, PITCH.goalCrossbarZ - 4);
}

export function separatePlayers(players) {
  const minD = MATCH_RULES.playerRadius * 2;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < minD) {
        const push = (minD - d) * 0.5;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export function clampPlayerToPitch(player) {
  player.x = clamp(player.x, PITCH.left - 8, PITCH.right + 8);
  player.y = clamp(player.y, PITCH.top - 6, PITCH.bottom + 6);
}
