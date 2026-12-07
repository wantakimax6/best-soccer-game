// Broadcast-grade renderer: players, 3D ball & trails, Zone FX, full HUD, and menus.

import { DIFFICULTY_TIERS, PALETTE, PITCH, ROLES, VIEW } from './config.js';
import { findBestPassTarget } from './ai.js';
import { PHASE } from './match.js';
import { createStadiumRenderer } from './stadium.js';

export const SCREEN = {
  TITLE: 'TITLE',
  BRACKET: 'BRACKET',
  PLAY: 'PLAY',
  PAUSED: 'PAUSED',
  MATCH_END: 'MATCH_END',
};

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const stadium = createStadiumRenderer();
  const clickableButtons = [];

  function registerBtn(id, x, y, w, h) {
    clickableButtons.push({ id, x, y, w, h });
  }

  function hitTestButton(cx, cy) {
    for (let i = clickableButtons.length - 1; i >= 0; i -= 1) {
      const b = clickableButtons[i];
      if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
        return b.id;
      }
    }
    return null;
  }

  function drawRoundedRect(x, y, w, h, r = 8) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawPlayersAndBall(world, inputCharge = 0) {
    // Pass target indicator for active player
    const active = world.playersById.get(world.activeHomeId);
    if (active && world.ball.ownerId === active.id) {
      const target = findBestPassTarget(world.players, active, active.facingX, active.facingY);
      if (target) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 122, 26, 0.72)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(active.x, active.y);
        ctx.lineTo(target.x, target.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(target.x, target.y + 8, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Sort by Y for 2.5D overlap
    const entities = [...world.players].map((p) => ({ kind: 'player', y: p.y, p }));
    entities.push({ kind: 'ball', y: world.ball.y });
    entities.sort((a, b) => a.y - b.y);

    for (let i = 0; i < entities.length; i += 1) {
      if (entities[i].kind === 'player') {
        drawPlayer(entities[i].p, world, inputCharge);
      } else {
        drawBall(world);
      }
    }
  }

  function drawPlayer(p, world, inputCharge) {
    const isHome = p.team === 'HOME';
    const isActive = p.id === world.activeHomeId;
    const hasBall = world.ball.ownerId === p.id;
    const isZoneCarrier = hasBall && world.zoneActive;
    const kitColor = isHome ? world.homeTeam.color : world.awayTeam.color;
    const trimColor = p.role === 'GK' ? PALETTE.orange : PALETTE.white;

    ctx.save();
    ctx.translate(p.x, p.y);

    // Zone aura under carrier
    if (isZoneCarrier) {
      const pulse = 1 + Math.sin(world.clock * 14) * 0.14;
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, 34 * pulse);
      g.addColorStop(0, 'rgba(255, 122, 26, 0.75)');
      g.addColorStop(0.55, 'rgba(255, 46, 99, 0.42)');
      g.addColorStop(1, 'rgba(18, 20, 43, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active player ring
    if (isActive) {
      ctx.strokeStyle = world.zoneActive ? PALETTE.orange : PALETTE.white;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 9, 17, 9, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Shot charge arc
      if (hasBall && inputCharge > 0.04) {
        ctx.strokeStyle = PALETTE.orange;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 22, -Math.PI * 0.5, -Math.PI * 0.5 + inputCharge * Math.PI * 2);
        ctx.stroke();
      }
    }

    // Ground shadow
    ctx.fillStyle = 'rgba(18, 20, 43, 0.65)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tackle tilt
    if (p.tackleTimer > 0) {
      ctx.rotate(Math.atan2(p.facingY, p.facingX) * 0.25);
    }

    // Stride legs
    const swing = Math.sin(p.stridePhase) * 4.5;
    ctx.strokeStyle = PALETTE.indigo;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, 4);
    ctx.lineTo(-4 + swing, 10);
    ctx.moveTo(4, 4);
    ctx.lineTo(4 - swing, 10);
    ctx.stroke();

    // Jersey torso
    ctx.fillStyle = kitColor;
    ctx.strokeStyle = p.role === 'GK' ? PALETTE.orange : PALETTE.indigo;
    ctx.lineWidth = 2;
    drawRoundedRect(-10, -10, 20, 16, 5);
    ctx.fill();
    ctx.stroke();

    // Shoulder sash / trim
    ctx.fillStyle = trimColor;
    ctx.fillRect(-9, -9, 18, 3.5);

    // Head
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(0, -13, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.indigo;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Jersey number
    ctx.fillStyle = PALETTE.indigo;
    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.num), 0, 2);

    // Facing arrow indicator
    const ang = Math.atan2(p.facingY, p.facingX);
    ctx.fillStyle = isActive ? PALETTE.orange : kitColor;
    ctx.beginPath();
    ctx.arc(Math.cos(ang) * 16, Math.sin(ang) * 10 + 4, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Name tag for active or ball carrier
    if (isActive || hasBall) {
      const label = p.name;
      ctx.fillStyle = 'rgba(18, 20, 43, 0.88)';
      drawRoundedRect(-26, -32, 52, 13, 3);
      ctx.fill();
      ctx.strokeStyle = kitColor;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.white;
      ctx.font = '800 9px "Trebuchet MS", sans-serif';
      ctx.fillText(label, 0, -22.5);
    }

    ctx.restore();
  }

  function drawBall(world) {
    const ball = world.ball;

    // Motion trail (passes, shots, Zone Super Strike)
    if (ball.trail.length > 1) {
      for (let i = 0; i < ball.trail.length; i += 1) {
        const pt = ball.trail[i];
        const t = (i + 1) / ball.trail.length;
        const vy = pt.y - pt.z * 0.65;
        ctx.fillStyle = pt.zone
          ? (i % 2 === 0 ? PALETTE.orange : PALETTE.magenta)
          : PALETTE.white;
        ctx.globalAlpha = t * (pt.zone ? 0.72 : 0.35);
        ctx.beginPath();
        ctx.arc(pt.x, vy, (pt.zone ? 11 : 6.5) * t, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Ground shadow
    const shadowScale = Math.max(0.45, 1 - ball.z * 0.008);
    ctx.fillStyle = `rgba(18, 20, 43, ${0.62 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, 9 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lifted ball (3D height)
    const drawY = ball.y - ball.z * 0.68;
    const radius = 7.6 * (1 + ball.z * 0.0065);

    ctx.save();
    ctx.translate(ball.x, drawY);

    if (ball.isZoneShot || world.zoneActive) {
      const aura = ctx.createRadialGradient(0, 0, 3, 0, 0, radius * 2.6);
      aura.addColorStop(0, 'rgba(255, 246, 232, 0.9)');
      aura.addColorStop(0.45, 'rgba(255, 122, 26, 0.75)');
      aura.addColorStop(1, 'rgba(255, 46, 99, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, radius * 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.indigo;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Spinning street ball patches
    ctx.rotate(ball.rot);
    ctx.fillStyle = ball.isZoneShot ? PALETTE.orange : PALETTE.indigo;
    for (let k = 0; k < 3; k += 1) {
      const a = (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * radius * 0.48, Math.sin(a) * radius * 0.48, radius * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(world) {
    for (let i = 0; i < world.particles.length; i += 1) {
      const pt = world.particles[i];
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < world.confetti.length; i += 1) {
      const cf = world.confetti[i];
      ctx.save();
      ctx.translate(cf.x, cf.y);
      ctx.rotate(cf.rot);
      ctx.globalAlpha = Math.min(1, cf.life);
      ctx.fillStyle = cf.color;
      ctx.fillRect(-cf.w * 0.5, -cf.h * 0.5, cf.w, cf.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawZoneEffects(world) {
    const zoneLit = world.zoneActive || world.ball.isZoneShot;
    if (!zoneLit) return;

    // Glowing edges
    const edgeGrad = ctx.createRadialGradient(640, 360, 260, 640, 360, 720);
    edgeGrad.addColorStop(0, 'rgba(18, 20, 43, 0)');
    edgeGrad.addColorStop(0.72, 'rgba(255, 122, 26, 0.12)');
    edgeGrad.addColorStop(1, 'rgba(255, 46, 99, 0.48)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    // Radial speed lines around perimeter
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 122, 26, 0.38)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2 + world.clock * 0.4;
      const r1 = 520 + (i % 3) * 24;
      const r2 = 690;
      ctx.beginPath();
      ctx.moveTo(640 + Math.cos(a) * r1, 360 + Math.sin(a) * r1 * 0.58);
      ctx.lineTo(640 + Math.cos(a) * r2, 360 + Math.sin(a) * r2 * 0.58);
      ctx.stroke();
    }
    ctx.restore();

    // Central Zone badge callout cleanly inside upper pitch apron (below top banner)
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.92)';
    drawRoundedRect(442, 170, 396, 32, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.orange;
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    const label = world.ball.isZoneShot
      ? 'THE ZONE · SLOW-MO CURVED SUPER STRIKE!'
      : 'THE ZONE ACTIVE · SLOW-MO · PRESS SPACE / SHOOT!';
    ctx.fillText(label, 640, 191);
    ctx.restore();
  }

  function drawHud(world, tournament, muted) {
    // 1. TOP-LEFT SCORE BUG
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.92)';
    drawRoundedRect(16, 12, 434, 76, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.32)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Home team pill (SENJA)
    ctx.fillStyle = world.homeTeam.color;
    drawRoundedRect(24, 20, 114, 38, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 18px "Arial Narrow", "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.homeTeam.short, 81, 45);

    // Huge broadcast score numerals
    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 36px Impact, "Arial Narrow", sans-serif';
    ctx.fillText(`${world.score.HOME} : ${world.score.AWAY}`, 196, 51);

    // Away team pill (RIVAL / opponent)
    ctx.fillStyle = world.awayTeam.color;
    drawRoundedRect(254, 20, 108, 38, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.indigo;
    ctx.font = '900 18px "Arial Narrow", "Trebuchet MS", sans-serif';
    ctx.fillText(world.awayTeam.short, 308, 45);

    // Clock & Half indicator
    ctx.fillStyle = PALETTE.orange;
    drawRoundedRect(370, 20, 70, 38, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.indigo;
    ctx.font = '900 19px Impact, "Arial Narrow", sans-serif';
    ctx.fillText(formatClock(world.halfClock), 405, 41);
    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    const halfText = world.isExtraTime ? 'ET' : world.half === 1 ? '1ST' : '2ND';
    ctx.fillText(halfText, 405, 53);

    // Live Possession Arrow & Bar
    const totalPoss = Math.max(0.01, world.stats.possTime.HOME + world.stats.possTime.AWAY);
    const homeShare = world.stats.possTime.HOME / totalPoss;
    ctx.fillStyle = 'rgba(255, 246, 232, 0.16)';
    ctx.fillRect(26, 67, 412, 12);
    ctx.fillStyle = world.homeTeam.color;
    ctx.fillRect(26, 67, 412 * homeShare, 12);
    ctx.fillStyle = world.awayTeam.color;
    ctx.fillRect(26 + 412 * homeShare, 67, 412 * (1 - homeShare), 12);

    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    const arrow = world.possessionTeam === 'HOME' ? '◀ POSSESSION' : 'POSSESSION ▶';
    ctx.fillText(`${Math.round(homeShare * 100)}%`, 30, 77);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.white;
    ctx.fillText(arrow, 232, 77);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.indigo;
    ctx.fillText(`${100 - Math.round(homeShare * 100)}%`, 434, 77);
    ctx.restore();

    // 2. TOP-RIGHT: FLOW METER + TEAM STAMINA + FOULS + BUTTONS
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.92)';
    drawRoundedRect(784, 12, 480, 78, 10);
    ctx.fill();
    ctx.strokeStyle = world.zoneActive || world.flow >= 100 ? PALETTE.orange : 'rgba(255, 246, 232, 0.32)';
    ctx.lineWidth = world.zoneActive || world.flow >= 100 ? 2.6 : 2;
    ctx.stroke();

    // Flow label & rule hint
    ctx.fillStyle = PALETTE.orange;
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    const flowTitle = world.zoneActive
      ? 'THE ZONE ACTIVE!'
      : world.flow >= 100
        ? 'FLOW 100% · ZONE READY!'
        : `FLOW ${Math.round(world.flow)}%`;
    ctx.fillText(flowTitle, 798, 31);

    ctx.fillStyle = PALETTE.white;
    ctx.font = '800 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    const chainLabel = world.passChain > 0 ? `${world.passChain}x PASS CHAIN` : 'PASSES = FLOW · 100% = ZONE';
    ctx.fillText(chainLabel, 1184, 30);

    // Big Flow progress bar + Zone threshold marker
    const barX = 798;
    const barY = 38;
    const barW = 386;
    const barH = 18;
    ctx.fillStyle = 'rgba(255, 246, 232, 0.14)';
    drawRoundedRect(barX, barY, barW, barH, 5);
    ctx.fill();

    const fillW = Math.max(0, Math.min(1, world.flow / 100)) * barW;
    if (fillW > 0) {
      const fGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      fGrad.addColorStop(0, PALETTE.magenta);
      fGrad.addColorStop(0.65, PALETTE.orange);
      fGrad.addColorStop(1, PALETTE.white);
      ctx.fillStyle = fGrad;
      drawRoundedRect(barX, barY, fillW, barH, 5);
      ctx.fill();
    }
    // Segmented ticks (25%, 50%, 75%) & Zone threshold label
    ctx.strokeStyle = PALETTE.indigo;
    ctx.lineWidth = 2;
    for (let s = 1; s <= 3; s += 1) {
      const tx = barX + (barW * s) / 4;
      ctx.beginPath();
      ctx.moveTo(tx, barY);
      ctx.lineTo(tx, barY + barH);
      ctx.stroke();
    }
    ctx.fillStyle = world.flow >= 94 ? PALETTE.indigo : PALETTE.white;
    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('NEXT: ZONE ▶', barX + barW - 7, barY + 13);

    // Team stamina & fouls row
    const homeStam = avgStamina(world.players, 'HOME');
    const awayStam = avgStamina(world.players, 'AWAY');
    ctx.fillStyle = PALETTE.white;
    ctx.font = '800 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TEAM STAMINA', 798, 76);

    ctx.fillStyle = 'rgba(255, 246, 232, 0.18)';
    ctx.fillRect(884, 67, 74, 9);
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(884, 67, 74 * (homeStam / 100), 9);

    ctx.fillStyle = 'rgba(255, 246, 232, 0.18)';
    ctx.fillRect(966, 67, 74, 9);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(966, 67, 74 * (awayStam / 100), 9);

    ctx.fillStyle = PALETTE.white;
    ctx.textAlign = 'left';
    ctx.fillText(`FOULS  ${world.fouls.HOME} - ${world.fouls.AWAY}`, 1054, 76);

    // Mute & Pause HUD buttons
    drawSmallHudBtn('mute', 1196, 18, 30, 26, muted ? 'OFF' : 'SFX', !muted);
    drawSmallHudBtn('pause', 1230, 18, 28, 26, 'II', false);
    drawSmallHudBtn('touch', 1196, 52, 62, 26, 'PAD', false);
    ctx.restore();

    // 3. BOTTOM DOCK (y: 604..710)
    // Bottom-Left: Crowd Meter + Live Ticker + 3-Event Log
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.94)';
    drawRoundedRect(16, 604, 412, 104, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Crowd equalizer meter
    ctx.fillStyle = PALETTE.orange;
    ctx.font = '900 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CROWD', 28, 623);

    const bars = 12;
    for (let b = 0; b < bars; b += 1) {
      const lit = (b + 1) / bars <= world.crowdMeter;
      ctx.fillStyle = lit ? (b > 8 ? PALETTE.magenta : PALETTE.orange) : 'rgba(255, 246, 232, 0.18)';
      ctx.fillRect(80 + b * 10, 613, 7, 11);
    }

    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(world.rainLevel > 0.25 ? '2ND HALF RAIN · FLOODLIGHTS' : 'JAKARTA DUSK · LIVE', 416, 623);

    // Live commentary headline
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(28, 631, 4, 18);
    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(truncateText(world.ticker, 52), 38, 644);

    // Last 3 events log
    for (let i = 0; i < world.eventLog.length && i < 3; i += 1) {
      const ev = world.eventLog[i];
      ctx.fillStyle = PALETTE.orange;
      ctx.font = '900 10px "Trebuchet MS", sans-serif';
      ctx.fillText(ev.time, 28, 665 + i * 16);
      ctx.fillStyle = 'rgba(255, 246, 232, 0.88)';
      ctx.font = '700 10px "Trebuchet MS", sans-serif';
      ctx.fillText(truncateText(ev.text, 48), 66, 665 + i * 16);
    }
    ctx.restore();

    // Bottom-Center: Selected Player Card + Context Controls
    const selected = world.playersById.get(world.activeHomeId) ?? world.players[4];
    const roleDef = ROLES[selected.role];
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.94)';
    drawRoundedRect(440, 604, 468, 104, 10);
    ctx.fill();
    ctx.strokeStyle = world.zoneActive ? PALETTE.orange : PALETTE.magenta;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Jersey emblem
    ctx.fillStyle = PALETTE.magenta;
    drawRoundedRect(452, 616, 48, 48, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 22px Impact, "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`#${selected.num}`, 476, 648);

    // Name, Position & Skill
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 16px "Trebuchet MS", sans-serif';
    ctx.fillText(selected.name, 512, 632);
    ctx.fillStyle = PALETTE.orange;
    ctx.font = '900 11px "Trebuchet MS", sans-serif';
    ctx.fillText(`${roleDef.label} · ★ ${roleDef.skill}: ${roleDef.skillDesc}`, 512, 649);

    // Selected player stamina bar
    ctx.fillStyle = PALETTE.white;
    ctx.font = '800 10px "Trebuchet MS", sans-serif';
    ctx.fillText('SPRINT STAMINA', 748, 628);
    ctx.fillStyle = 'rgba(255, 246, 232, 0.18)';
    drawRoundedRect(748, 634, 146, 12, 4);
    ctx.fill();
    ctx.fillStyle = selected.stamina > 25 ? PALETTE.cyan : PALETTE.magenta;
    drawRoundedRect(748, 634, 146 * (selected.stamina / 100), 12, 4);
    ctx.fill();

    // Controls strip
    const keys = [
      { k: 'WASD', l: 'MOVE', hi: false },
      { k: 'X', l: 'PASS', hi: false },
      { k: 'C', l: 'SHOOT', hi: false },
      { k: 'V', l: 'TACKLE', hi: false },
      { k: 'SHIFT', l: 'SPRINT', hi: false },
      { k: 'SPACE', l: 'ZONE', hi: world.flow >= 100 || world.zoneActive },
    ];
    let kx = 452;
    for (let i = 0; i < keys.length; i += 1) {
      const item = keys[i];
      const kw = i === 0 ? 78 : i >= 4 ? 76 : 64;
      ctx.fillStyle = item.hi ? PALETTE.orange : 'rgba(255, 246, 232, 0.12)';
      drawRoundedRect(kx, 673, kw, 24, 5);
      ctx.fill();
      ctx.fillStyle = item.hi ? PALETTE.indigo : PALETTE.white;
      ctx.font = '900 10px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${item.k} ${item.l}`, kx + kw * 0.5, 689);
      kx += kw + 6;
    }
    ctx.restore();

    // Bottom-Right: Mini Pitch Radar
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.94)';
    drawRoundedRect(920, 604, 344, 104, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const rx = 934;
    const ry = 622;
    const rw = 210;
    const rh = 76;
    ctx.fillStyle = 'rgba(25, 194, 255, 0.08)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(rx, ry, rw, rh);
    ctx.beginPath();
    ctx.moveTo(rx + rw * 0.5, ry);
    ctx.lineTo(rx + rw * 0.5, ry + rh);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx + rw * 0.5, ry + rh * 0.5, 12, 0, Math.PI * 2);
    ctx.stroke();

    // 10 player dots on radar
    for (let i = 0; i < world.players.length; i += 1) {
      const p = world.players[i];
      const px = rx + ((p.x - PITCH.left) / PITCH.width) * rw;
      const py = ry + ((p.y - PITCH.top) / PITCH.height) * rh;
      ctx.fillStyle = p.team === 'HOME' ? PALETTE.magenta : PALETTE.cyan;
      ctx.beginPath();
      ctx.arc(px, py, p.id === world.activeHomeId ? 4.4 : 3.4, 0, Math.PI * 2);
      ctx.fill();
      if (p.id === world.activeHomeId) {
        ctx.strokeStyle = PALETTE.white;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
    // Ball dot on radar
    const bx = rx + ((world.ball.x - PITCH.left) / PITCH.width) * rw;
    const by = ry + ((world.ball.y - PITCH.top) / PITCH.height) * rh;
    ctx.fillStyle = PALETTE.orange;
    ctx.beginPath();
    ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.white;
    ctx.lineWidth = 1;
    ctx.stroke();

    // Radar side info
    const tierInfo = DIFFICULTY_TIERS[world.baseTier];
    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('RADAR · 5v5', 1154, 634);
    ctx.fillStyle = PALETTE.orange;
    ctx.fillText(world.isFinal ? 'SENJA FINAL' : 'SEMI-FINAL', 1154, 653);
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillText(tierInfo.label, 1154, 670);
    ctx.fillStyle = PALETTE.white;
    ctx.fillText(`SHOTS ${world.stats.shots.HOME}-${world.stats.shots.AWAY}`, 1154, 689);
    ctx.restore();
  }

  function drawSmallHudBtn(id, x, y, w, h, label, active) {
    registerBtn(id, x, y, w, h);
    ctx.fillStyle = active ? PALETTE.orange : 'rgba(255, 246, 232, 0.14)';
    drawRoundedRect(x, y, w, h, 5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = active ? PALETTE.indigo : PALETTE.white;
    ctx.font = '900 10px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w * 0.5, y + 17);
  }

  function drawGoalOrSetPieceBanner(world) {
    if (world.replayFlash > 0) {
      ctx.fillStyle = `rgba(255, 246, 232, ${world.replayFlash * 0.65})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }

    if (world.goalBanner) {
      const gb = world.goalBanner;
      const accent = gb.team === 'HOME' ? PALETTE.magenta : PALETTE.cyan;
      ctx.save();
      ctx.fillStyle = 'rgba(18, 20, 43, 0.92)';
      drawRoundedRect(340, 224, 600, 146, 14);
      ctx.fill();
      ctx.strokeStyle = gb.isZone ? PALETTE.orange : accent;
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = gb.isZone ? PALETTE.orange : accent;
      ctx.font = '900 44px Impact, "Arial Narrow", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(gb.isZone ? 'ZONE SUPER GOAL!' : 'GOAL!', 640, 286);

      ctx.fillStyle = PALETTE.white;
      ctx.font = '900 20px "Trebuchet MS", sans-serif';
      ctx.fillText(`${gb.scorerName} · ${gb.teamName}  (${gb.scoreText})`, 640, 326);
      ctx.fillStyle = PALETTE.orange;
      ctx.font = '800 12px "Trebuchet MS", sans-serif';
      ctx.fillText('CROWD ERUPTS UNDER THE JAKARTA LIGHTS!', 640, 352);
      ctx.restore();
      return;
    }

    if (world.phase === PHASE.SET_PIECE && world.setPiece) {
      ctx.save();
      ctx.fillStyle = 'rgba(18, 20, 43, 0.9)';
      drawRoundedRect(470, 174, 340, 34, 8);
      ctx.fill();
      ctx.strokeStyle = PALETTE.orange;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.white;
      ctx.font = '900 14px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      const owner = world.setPiece.team === 'HOME' ? world.homeTeam.short : world.awayTeam.short;
      ctx.fillText(`${world.setPiece.type} · ${owner}`, 640, 196);
      ctx.restore();
    } else if (world.phase === PHASE.KICKOFF) {
      ctx.save();
      ctx.fillStyle = 'rgba(18, 20, 43, 0.86)';
      drawRoundedRect(475, 174, 330, 34, 8);
      ctx.fill();
      ctx.strokeStyle = PALETTE.white;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.orange;
      ctx.font = '900 14px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(world.isExtraTime ? 'EXTRA TIME · GOLDEN GOAL!' : `KICKOFF · HALF ${world.half}`, 640, 196);
      ctx.restore();
    }
  }

  function drawTitleScreen(world, cupsWon) {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.62)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.fillStyle = 'rgba(18, 20, 43, 0.95)';
    drawRoundedRect(240, 108, 800, 496, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = PALETTE.orange;
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('JAKARTA DUSK 5v5 STREET FOOTBALL', 640, 152);

    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 66px Impact, "Arial Narrow", sans-serif';
    ctx.fillText('SENJA LEAGUE', 640, 224);

    ctx.fillStyle = PALETTE.magenta;
    drawRoundedRect(310, 248, 660, 56, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.white;
    ctx.font = '800 16px "Trebuchet MS", sans-serif';
    ctx.fillText('Passes build FLOW. Full FLOW unlocks THE ZONE — a slowed-time super strike.', 640, 282);

    // 3 visual hook pillars
    const cards = [
      { title: '1 · PASS FOR FLOW', desc: 'Chain passes with X to fill Flow', col: PALETTE.magenta },
      { title: '2 · ENTER THE ZONE', desc: '100% Flow slows time & curves shots', col: PALETTE.orange },
      { title: '3 · WIN SENJA CUP', desc: '4-team dusk bracket: Semi & Final', col: PALETTE.cyan },
    ];
    for (let i = 0; i < cards.length; i += 1) {
      const cx = 286 + i * 242;
      ctx.fillStyle = 'rgba(255, 246, 232, 0.08)';
      drawRoundedRect(cx, 326, 224, 92, 10);
      ctx.fill();
      ctx.strokeStyle = cards[i].col;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = cards[i].col;
      ctx.font = '900 14px "Trebuchet MS", sans-serif';
      ctx.fillText(cards[i].title, cx + 112, 358);
      ctx.fillStyle = PALETTE.white;
      ctx.font = '700 12px "Trebuchet MS", sans-serif';
      ctx.fillText(cards[i].desc, cx + 112, 386);
    }

    drawActionButton('start_cup', 380, 452, 250, 58, 'PLAY SENJA CUP', PALETTE.magenta, PALETTE.white);
    drawActionButton('view_bracket', 650, 452, 250, 58, 'TOURNAMENT BRACKET', PALETTE.orange, PALETTE.indigo);

    ctx.fillStyle = PALETTE.white;
    ctx.font = '800 12px "Trebuchet MS", sans-serif';
    ctx.fillText('WASD/Arrows Move · X Pass · C Shoot · V Tackle · Shift Sprint · Space Zone · P Pause · M Mute', 640, 548);
    if (cupsWon > 0) {
      ctx.fillStyle = PALETTE.orange;
      ctx.fillText(`SENJA CUPS WON: ${cupsWon}`, 640, 574);
    }
    ctx.restore();
  }

  function drawTournamentScreen(tournament) {
    const cup = tournament.state;
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.80)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.fillStyle = 'rgba(18, 20, 43, 0.96)';
    drawRoundedRect(88, 72, 1104, 576, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Header
    ctx.fillStyle = PALETTE.orange;
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SENJA CUP · 4-TEAM JAKARTA KNOCKOUT', 640, 110);
    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 40px Impact, "Arial Narrow", sans-serif';
    const headline = cup.round === 'CHAMPION'
      ? 'SENJA FC ARE CHAMPIONS!'
      : cup.round === 'FINAL'
        ? 'NEXT FIXTURE: THE SENJA CUP FINAL'
        : cup.round === 'ELIMINATED'
          ? 'KNOCKED OUT — RUN IT BACK!'
          : 'SEMI-FINAL BRACKET';
    ctx.fillText(headline, 640, 154);

    // Semi-Final 1 Box
    drawBracketMatchBox(132, 194, 340, 134, 'SEMI-FINAL 1 · TIER I', cup.semi1.home.name, cup.semi1.away.name, cup.semi1.homeScore, cup.semi1.awayScore, cup.semi1.done);
    // Semi-Final 2 Box
    drawBracketMatchBox(132, 368, 340, 134, 'SEMI-FINAL 2 · TIER II', cup.semi2.home.name, cup.semi2.away.name, cup.semi2.homeScore, cup.semi2.awayScore, cup.semi2.done);

    // Connector lines to Final
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(472, 261);
    ctx.lineTo(526, 261);
    ctx.lineTo(526, 348);
    ctx.lineTo(568, 348);
    ctx.moveTo(472, 435);
    ctx.lineTo(526, 435);
    ctx.lineTo(526, 348);
    ctx.stroke();

    // Trophy badge above Final Box
    ctx.fillStyle = PALETTE.orange;
    ctx.font = '900 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('★ SENJA CUP TROPHY MATCH ★', 746, 256);

    // Final Box
    drawBracketMatchBox(568, 272, 356, 152, 'SENJA CUP FINAL · TIER III', cup.final.home.name, cup.final.away.name, cup.final.homeScore, cup.final.awayScore, cup.final.done, true);

    // Semi-Final Stats / Roster Summary Card on Right
    ctx.fillStyle = 'rgba(255, 246, 232, 0.06)';
    drawRoundedRect(948, 194, 212, 308, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.cyan;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = PALETTE.cyan;
    ctx.font = '900 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(cup.semi1.done ? 'SEMI-FINAL STATS' : 'SENJA FC SQUAD', 1054, 224);

    if (cup.semi1.done && cup.semi1.stats) {
      const st = cup.semi1.stats;
      const rows = [
        ['POSSESSION', `${st.homePoss}% - ${st.awayPoss}%`],
        ['PASSES', `${st.passes.HOME} - ${st.passes.AWAY}`],
        ['SHOTS', `${st.shots.HOME} - ${st.shots.AWAY}`],
        ['FLOW PEAK', `${st.flowPeak}%`],
        ['ZONE STRIKES', `${st.zoneStrikes}`],
        ['FOULS', `${st.fouls.HOME} - ${st.fouls.AWAY}`],
      ];
      for (let i = 0; i < rows.length; i += 1) {
        const y = 264 + i * 38;
        ctx.textAlign = 'left';
        ctx.fillStyle = PALETTE.orange;
        ctx.font = '800 11px "Trebuchet MS", sans-serif';
        ctx.fillText(rows[i][0], 966, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = PALETTE.white;
        ctx.font = '900 14px "Trebuchet MS", sans-serif';
        ctx.fillText(rows[i][1], 1142, y);
      }
    } else {
      const roster = cup.semi1.home.roster;
      for (let i = 0; i < roster.length; i += 1) {
        const y = 266 + i * 44;
        ctx.textAlign = 'left';
        ctx.fillStyle = PALETTE.magenta;
        ctx.font = '900 13px "Trebuchet MS", sans-serif';
        ctx.fillText(`#${roster[i].num} ${roster[i].name}`, 968, y);
        ctx.textAlign = 'right';
        ctx.fillStyle = PALETTE.white;
        ctx.font = '800 11px "Trebuchet MS", sans-serif';
        ctx.fillText(roster[i].role, 1140, y);
      }
    }

    // Primary CTA
    if (cup.round === 'CHAMPION' || cup.round === 'ELIMINATED') {
      drawActionButton('reset_cup', 470, 550, 340, 56, 'PLAY AGAIN (NEW CUP)', PALETTE.magenta, PALETTE.white);
    } else {
      const btnText = cup.round === 'FINAL' ? 'KICK OFF FINAL MATCH' : 'KICK OFF SEMI-FINAL';
      drawActionButton('play_next', 470, 550, 340, 56, btnText, PALETTE.magenta, PALETTE.white);
    }
    ctx.restore();
  }

  function drawBracketMatchBox(x, y, w, h, title, homeName, awayName, hScore, aScore, done, highlight = false) {
    ctx.fillStyle = 'rgba(18, 20, 43, 0.96)';
    drawRoundedRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = highlight ? PALETTE.orange : done ? PALETTE.cyan : 'rgba(255, 246, 232, 0.4)';
    ctx.lineWidth = highlight ? 2.8 : 2;
    ctx.stroke();

    ctx.fillStyle = highlight ? PALETTE.orange : PALETTE.cyan;
    ctx.font = '900 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 16, y + 24);

    // Home row
    ctx.fillStyle = PALETTE.magenta;
    ctx.fillRect(x + 16, y + 40, 6, 32);
    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 17px "Trebuchet MS", sans-serif';
    ctx.fillText(homeName, x + 32, y + 62);
    ctx.textAlign = 'right';
    ctx.font = '900 24px Impact, "Arial Narrow", sans-serif';
    ctx.fillText(done ? String(hScore) : '-', x + w - 20, y + 65);

    // Away row
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.cyan;
    ctx.fillRect(x + 16, y + 84, 6, 32);
    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 17px "Trebuchet MS", sans-serif';
    ctx.fillText(awayName, x + 32, y + 106);
    ctx.textAlign = 'right';
    ctx.font = '900 24px Impact, "Arial Narrow", sans-serif';
    ctx.fillText(done ? String(aScore) : '-', x + w - 20, y + 109);
  }

  function drawMatchEndScreen(world, tournament) {
    const stats = tournament.lastStats ?? {
      homePoss: 54,
      awayPoss: 46,
      passes: world.stats.passes,
      shots: world.stats.shots,
      fouls: world.fouls,
      flowPeak: world.stats.flowPeak,
      zoneStrikes: world.stats.zoneStrikes,
    };
    const won = world.score.HOME >= world.score.AWAY;

    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.82)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.fillStyle = 'rgba(18, 20, 43, 0.96)';
    drawRoundedRect(260, 108, 760, 504, 16);
    ctx.fill();
    ctx.strokeStyle = won ? PALETTE.orange : PALETTE.cyan;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = won ? PALETTE.orange : PALETTE.cyan;
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.isFinal ? 'SENJA CUP FINAL · FULL TIME' : 'SEMI-FINAL · FULL TIME', 640, 148);

    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 54px Impact, "Arial Narrow", sans-serif';
    ctx.fillText(`${world.homeTeam.short}  ${world.score.HOME} : ${world.score.AWAY}  ${world.awayTeam.short}`, 640, 212);

    const rows = [
      ['POSSESSION', `${stats.homePoss}%`, `${stats.awayPoss}%`],
      ['PASSES', String(stats.passes.HOME), String(stats.passes.AWAY)],
      ['SHOTS', String(stats.shots.HOME), String(stats.shots.AWAY)],
      ['FOULS', String(stats.fouls.HOME), String(stats.fouls.AWAY)],
      ['FLOW PEAK / ZONE', `${stats.flowPeak}%`, `${stats.zoneStrikes} STRIKES`],
    ];
    for (let i = 0; i < rows.length; i += 1) {
      const y = 266 + i * 44;
      ctx.fillStyle = 'rgba(255, 246, 232, 0.08)';
      drawRoundedRect(320, y - 24, 640, 34, 6);
      ctx.fill();
      ctx.fillStyle = PALETTE.magenta;
      ctx.font = '900 16px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(rows[i][1], 348, y);
      ctx.fillStyle = PALETTE.orange;
      ctx.font = '800 12px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(rows[i][0], 640, y - 2);
      ctx.fillStyle = PALETTE.cyan;
      ctx.font = '900 16px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(rows[i][2], 932, y);
    }

    drawActionButton('continue_bracket', 360, 514, 260, 56, 'TOURNAMENT BRACKET', PALETTE.orange, PALETTE.indigo);
    drawActionButton('play_again', 660, 514, 260, 56, 'PLAY AGAIN', PALETTE.magenta, PALETTE.white);
    ctx.restore();
  }

  function drawPauseOverlay(muted, touchEnabled) {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 20, 43, 0.78)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);

    ctx.fillStyle = 'rgba(18, 20, 43, 0.96)';
    drawRoundedRect(420, 162, 440, 396, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = PALETTE.white;
    ctx.font = '900 38px Impact, "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MATCH PAUSED', 640, 224);

    drawActionButton('resume', 480, 254, 320, 50, 'RESUME MATCH (P)', PALETTE.magenta, PALETTE.white);
    drawActionButton('restart_match', 480, 318, 320, 50, 'RESTART MATCH', PALETTE.orange, PALETTE.indigo);
    drawActionButton('mute_toggle', 480, 382, 320, 50, muted ? 'SOUND: MUTED (M)' : 'SOUND: ON (M)', PALETTE.cyan, PALETTE.indigo);
    drawActionButton('quit_bracket', 480, 446, 320, 50, touchEnabled ? 'HIDE TOUCH PAD & BRACKET' : 'EXIT TO BRACKET', 'rgba(255, 246, 232, 0.16)', PALETTE.white);
    ctx.restore();
  }

  function drawActionButton(id, x, y, w, h, label, bg, fg) {
    registerBtn(id, x, y, w, h);
    ctx.fillStyle = bg;
    drawRoundedRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.white;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.font = '900 16px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w * 0.5, y + h * 0.5 + 6);
  }

  function formatClock(secs) {
    const s = Math.max(0, Math.ceil(secs));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
  }

  function avgStamina(players, team) {
    let sum = 0;
    let cnt = 0;
    for (let i = 0; i < players.length; i += 1) {
      if (players[i].team === team) {
        sum += players[i].stamina;
        cnt += 1;
      }
    }
    return cnt > 0 ? sum / cnt : 100;
  }

  function truncateText(text, max) {
    if (!text || text.length <= max) return text ?? '';
    return `${text.slice(0, max - 1)}…`;
  }

  function draw(world, screen, opts = {}) {
    clickableButtons.length = 0;

    ctx.save();
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);

    // Camera shake + slight Zone zoom
    const shakeX = world.shake > 0.2 ? (Math.sin(world.clock * 70) * world.shake * 0.5) : 0;
    const shakeY = world.shake > 0.2 ? (Math.cos(world.clock * 63) * world.shake * 0.5) : 0;
    if (world.zoneActive) {
      ctx.translate(VIEW.width * 0.5 + shakeX, VIEW.height * 0.5 + shakeY);
      ctx.scale(1.028, 1.028);
      ctx.translate(-VIEW.width * 0.5, -VIEW.height * 0.5);
    } else if (shakeX !== 0 || shakeY !== 0) {
      ctx.translate(shakeX, shakeY);
    }

    stadium.drawBackdrop(ctx, world);
    drawParticles(world);
    drawPlayersAndBall(world, opts.shootCharge ?? 0);
    stadium.drawLightingAndWeather(ctx, world);
    ctx.restore();

    drawZoneEffects(world);
    drawHud(world, opts.tournament, opts.muted);
    drawGoalOrSetPieceBanner(world);

    if (screen === SCREEN.TITLE) {
      drawTitleScreen(world, opts.cupsWon ?? 0);
    } else if (screen === SCREEN.BRACKET) {
      drawTournamentScreen(opts.tournament);
    } else if (screen === SCREEN.MATCH_END) {
      drawMatchEndScreen(world, opts.tournament);
    } else if (screen === SCREEN.PAUSED) {
      drawPauseOverlay(opts.muted, opts.touchEnabled);
    }
  }

  return {
    draw,
    hitTestButton,
  };
}
