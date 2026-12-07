// Jakarta dusk ("Senja") street pitch renderer: sky, skyline, warung stalls, crowd, motorbikes, wet asphalt, nets, rain.

import { PALETTE, PITCH, VIEW } from './config.js';
import { createRandom } from './random.js';

export function createStadiumRenderer() {
  const rng = createRandom(20261207);

  // Pre-generate skyline buildings, spectators, puddles, rain drops, and lens droplets
  const buildings = [];
  let bx = 0;
  while (bx < VIEW.width) {
    const w = rng.range(36, 86);
    const h = rng.range(48, 128);
    const windows = [];
    const cols = Math.floor(w / 11);
    const rows = Math.floor(h / 13);
    for (let r = 1; r < rows; r += 1) {
      for (let c = 1; c < cols; c += 1) {
        if (rng.next() < 0.34) {
          windows.push({
            rx: c * 9,
            ry: r * 11,
            color: rng.next() < 0.65 ? PALETTE.orange : rng.next() < 0.5 ? PALETTE.white : PALETTE.cyan,
          });
        }
      }
    }
    buildings.push({ x: bx, w, h, spire: rng.next() < 0.22, windows });
    bx += w - 4;
  }

  const spectators = [];
  const crowdColors = [PALETTE.magenta, PALETTE.cyan, PALETTE.orange, PALETTE.white];
  for (let i = 0; i < 46; i += 1) {
    spectators.push({
      x: 108 + i * 23.4 + rng.range(-4, 4),
      y: 151 + rng.range(-2, 3),
      color: crowdColors[i % crowdColors.length],
      phase: rng.range(0, Math.PI * 2),
      hasFlag: i % 9 === 0,
      row: 0,
    });
  }
  for (let i = 0; i < 26; i += 1) {
    spectators.push({
      x: 138 + i * 39 + rng.range(-6, 6),
      y: 583 + rng.range(-2, 4),
      color: crowdColors[(i + 1) % crowdColors.length],
      phase: rng.range(0, Math.PI * 2),
      hasFlag: false,
      row: 1,
    });
  }

  const puddles = [
    { x: 245, y: 240, rx: 58, ry: 22, color: PALETTE.magenta },
    { x: 465, y: 472, rx: 74, ry: 24, color: PALETTE.orange },
    { x: 655, y: 228, rx: 66, ry: 20, color: PALETTE.cyan },
    { x: 845, y: 486, rx: 72, ry: 24, color: PALETTE.magenta },
    { x: 1030, y: 268, rx: 56, ry: 22, color: PALETTE.cyan },
    { x: 350, y: 360, rx: 46, ry: 18, color: PALETTE.orange },
    { x: 920, y: 356, rx: 48, ry: 18, color: PALETTE.orange },
  ];

  const raindrops = [];
  for (let i = 0; i < 95; i += 1) {
    raindrops.push({
      x: rng.range(0, VIEW.width),
      y: rng.range(0, VIEW.height),
      len: rng.range(12, 24),
      speed: rng.range(480, 740),
    });
  }

  const lensSpecks = [];
  for (let i = 0; i < 18; i += 1) {
    lensSpecks.push({
      x: rng.range(40, VIEW.width - 40),
      y: rng.range(40, VIEW.height - 40),
      r: rng.range(3, 8),
      alpha: rng.range(0.08, 0.22),
    });
  }

  function drawSkyAndSkyline(ctx, world) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 155);
    skyGrad.addColorStop(0, PALETTE.indigo);
    skyGrad.addColorStop(0.55, PALETTE.indigo);
    skyGrad.addColorStop(1, `rgba(255, 122, 26, ${0.42 + (1 - world.duskLevel) * 0.25})`);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, VIEW.width, 164);

    // Dusk sun glow on horizon
    const sunGrad = ctx.createRadialGradient(640, 134, 10, 640, 134, 340);
    sunGrad.addColorStop(0, 'rgba(255, 246, 232, 0.42)');
    sunGrad.addColorStop(0.35, 'rgba(255, 122, 26, 0.36)');
    sunGrad.addColorStop(1, 'rgba(18, 20, 43, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(280, 0, 720, 160);

    // Skyline silhouettes
    for (let i = 0; i < buildings.length; i += 1) {
      const b = buildings[i];
      const topY = 148 - b.h;
      ctx.fillStyle = 'rgba(18, 20, 43, 0.92)';
      ctx.fillRect(b.x, topY, b.w, b.h);
      if (b.spire) {
        ctx.fillRect(b.x + b.w * 0.5 - 2, topY - 22, 4, 22);
        ctx.fillStyle = PALETTE.magenta;
        ctx.fillRect(b.x + b.w * 0.5 - 1.5, topY - 24, 3, 3);
      }
      for (let w = 0; w < b.windows.length; w += 1) {
        const win = b.windows[w];
        ctx.fillStyle = win.color;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(b.x + win.rx, topY + win.ry, 4, 5);
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawWarungStalls(ctx, world) {
    const stalls = [
      { x: 170, w: 126, label: 'KOPI SENJA', accent: PALETTE.orange },
      { x: 382, w: 132, label: 'SATE BARA', accent: PALETTE.magenta },
      { x: 760, w: 134, label: 'BAKSO 5V5', accent: PALETTE.cyan },
      { x: 980, w: 126, label: 'ES JERUK', accent: PALETTE.orange },
    ];

    for (let i = 0; i < stalls.length; i += 1) {
      const s = stalls[i];
      const baseY = 98;
      // Stall body
      ctx.fillStyle = PALETTE.indigo;
      ctx.fillRect(s.x, baseY, s.w, 36);
      ctx.strokeStyle = s.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x, baseY, s.w, 36);

      // Warm interior glow
      ctx.fillStyle = 'rgba(255, 122, 26, 0.34)';
      ctx.fillRect(s.x + 8, baseY + 17, s.w - 16, 15);

      // Striped awning
      const stripes = 6;
      const sw = s.w / stripes;
      for (let k = 0; k < stripes; k += 1) {
        ctx.fillStyle = k % 2 === 0 ? s.accent : PALETTE.white;
        ctx.fillRect(s.x + k * sw, baseY - 9, sw, 10);
      }

      // Neon sign text
      ctx.fillStyle = PALETTE.white;
      ctx.font = '900 10px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.label, s.x + s.w * 0.5, baseY + 13);
    }

    // Center court banner between stalls (raised cleanly above crowd heads)
    ctx.fillStyle = PALETTE.indigo;
    ctx.fillRect(536, 94, 208, 36);
    ctx.strokeStyle = PALETTE.orange;
    ctx.lineWidth = 2;
    ctx.strokeRect(536, 94, 208, 36);
    ctx.fillStyle = PALETTE.orange;
    ctx.font = '900 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SENJA LEAGUE · JAKARTA', 640, 111);
    ctx.fillStyle = PALETTE.white;
    ctx.font = '800 10px "Trebuchet MS", sans-serif';
    ctx.fillText('DUSK 5v5 STREET CUP', 640, 124);

    // String lights draped across top fence
    const bulbs = 34;
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.36)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let i = 0; i <= bulbs; i += 1) {
      const lx = 70 + (i / bulbs) * (VIEW.width - 140);
      const sag = Math.sin((i % 6) / 5 * Math.PI) * 6;
      const ly = 89 + sag;
      if (i === 0) ctx.moveTo(lx, ly);
      else ctx.lineTo(lx, ly);
    }
    ctx.stroke();

    for (let i = 0; i <= bulbs; i += 1) {
      const lx = 70 + (i / bulbs) * (VIEW.width - 140);
      const sag = Math.sin((i % 6) / 5 * Math.PI) * 6;
      const ly = 89 + sag;
      const pulse = 0.76 + Math.sin(world.clock * 4 + i) * 0.24;
      const col = i % 2 === 0 ? PALETTE.orange : PALETTE.white;
      ctx.fillStyle = col;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = pulse * 0.26;
      ctx.beginPath();
      ctx.arc(lx, ly, 10, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMotorbikes(ctx, world) {
    const bikes = [
      { x: 42, y: 204, dir: 1, col: PALETTE.magenta },
      { x: 46, y: 242, dir: 1, col: PALETTE.cyan },
      { x: 38, y: 494, dir: 1, col: PALETTE.orange },
      { x: 1236, y: 204, dir: -1, col: PALETTE.cyan },
      { x: 1232, y: 486, dir: -1, col: PALETTE.magenta },
      { x: 1238, y: 522, dir: -1, col: PALETTE.orange },
      { x: 215, y: 584, dir: 1, col: PALETTE.cyan },
      { x: 1055, y: 584, dir: -1, col: PALETTE.magenta },
    ];

    for (let i = 0; i < bikes.length; i += 1) {
      const b = bikes[i];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(b.dir, 1);

      // Shadow
      ctx.fillStyle = 'rgba(18, 20, 43, 0.7)';
      ctx.beginPath();
      ctx.ellipse(0, 7, 16, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wheels
      ctx.fillStyle = PALETTE.indigo;
      ctx.strokeStyle = PALETTE.white;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(-10, 4, 5, 0, Math.PI * 2);
      ctx.arc(10, 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Chassis
      ctx.fillStyle = b.col;
      ctx.fillRect(-10, -5, 20, 7);
      ctx.fillStyle = PALETTE.indigo;
      ctx.fillRect(-4, -8, 10, 4);

      // Headlight beam
      ctx.fillStyle = 'rgba(255, 122, 26, 0.25)';
      ctx.beginPath();
      ctx.moveTo(12, -4);
      ctx.lineTo(28, -9);
      ctx.lineTo(28, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.white;
      ctx.fillRect(10, -4, 3, 3);
      ctx.restore();
    }
  }

  function drawCrowd(ctx, world) {
    const excitement = world.crowdMeter;
    const bounceAmp = 1.5 + excitement * 6.5;
    const bounceSpeed = 4.5 + excitement * 9;

    for (let i = 0; i < spectators.length; i += 1) {
      const s = spectators[i];
      const jump = Math.abs(Math.sin(world.clock * bounceSpeed + s.phase)) * bounceAmp;
      const sy = s.y - jump;

      // Body
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 5, sy - 4, 10, 11);
      // Head
      ctx.fillStyle = PALETTE.white;
      ctx.beginPath();
      ctx.arc(s.x, sy - 8, 4.2, 0, Math.PI * 2);
      ctx.fill();

      // Raised cheering arms when crowd is hyped
      if (excitement > 0.48 || Math.sin(world.clock * 3 + s.phase) > 0.35) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s.x - 5, sy - 2);
        ctx.lineTo(s.x - 9, sy - 9);
        ctx.moveTo(s.x + 5, sy - 2);
        ctx.lineTo(s.x + 9, sy - 9);
        ctx.stroke();
      }

      if (s.hasFlag) {
        const wave = Math.sin(world.clock * 7 + s.phase) * 3;
        ctx.strokeStyle = PALETTE.white;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(s.x + 7, sy);
        ctx.lineTo(s.x + 7, sy - 19);
        ctx.stroke();
        ctx.fillStyle = i % 2 === 0 ? PALETTE.magenta : PALETTE.orange;
        ctx.beginPath();
        ctx.moveTo(s.x + 7, sy - 19);
        ctx.lineTo(s.x + 21, sy - 16 + wave);
        ctx.lineTo(s.x + 7, sy - 11);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Low street fence bars along top and bottom touchlines
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PITCH.left - 18, PITCH.top - 7);
    ctx.lineTo(PITCH.right + 18, PITCH.top - 7);
    ctx.moveTo(PITCH.left - 18, PITCH.bottom + 8);
    ctx.lineTo(PITCH.right + 18, PITCH.bottom + 8);
    ctx.stroke();

    for (let fx = PITCH.left - 10; fx <= PITCH.right + 10; fx += 34) {
      ctx.fillStyle = 'rgba(255, 246, 232, 0.38)';
      ctx.fillRect(fx - 1.5, PITCH.top - 12, 3, 9);
      ctx.fillRect(fx - 1.5, PITCH.bottom + 4, 3, 9);
    }
  }

  function drawPitchSurface(ctx, world) {
    // Street surrounding apron
    ctx.fillStyle = PALETTE.indigo;
    ctx.fillRect(0, 152, VIEW.width, VIEW.height - 152);

    // Slight asphalt tone inside pitch rectangle
    const pitchGrad = ctx.createLinearGradient(0, PITCH.top, 0, PITCH.bottom);
    pitchGrad.addColorStop(0, 'rgba(25, 194, 255, 0.06)');
    pitchGrad.addColorStop(0.5, 'rgba(18, 20, 43, 0.96)');
    pitchGrad.addColorStop(1, 'rgba(255, 46, 99, 0.06)');
    ctx.fillStyle = PALETTE.indigo;
    ctx.fillRect(PITCH.left - 44, PITCH.top - 8, PITCH.width + 88, PITCH.height + 16);
    ctx.fillStyle = pitchGrad;
    ctx.fillRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

    // Subtle street-court stripes
    const stripes = 10;
    const stripeW = PITCH.width / stripes;
    for (let i = 0; i < stripes; i += 1) {
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 246, 232, 0.025)';
        ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW, PITCH.height);
      }
    }

    // Wet asphalt neon reflections / puddles
    const wetBoost = 0.16 + world.rainLevel * 0.22;
    for (let i = 0; i < puddles.length; i += 1) {
      const pd = puddles[i];
      const shimmer = 0.78 + Math.sin(world.clock * 2.8 + i) * 0.22;
      const g = ctx.createRadialGradient(pd.x, pd.y, 4, pd.x, pd.y, pd.rx);
      g.addColorStop(0, pd.color);
      g.addColorStop(1, 'rgba(18, 20, 43, 0)');
      ctx.globalAlpha = wetBoost * shimmer;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(pd.x, pd.y, pd.rx, pd.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Crisp warm white pitch lines
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.86)';
    ctx.lineWidth = 2.6;

    // Outer boundary
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(PITCH.centerX, PITCH.top);
    ctx.lineTo(PITCH.centerX, PITCH.bottom);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, PITCH.centerRadius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Subtle SENJA crest in center circle
    ctx.fillStyle = 'rgba(255, 122, 26, 0.22)';
    ctx.font = '900 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SENJA', PITCH.centerX, PITCH.centerY - 12);

    // Penalty boxes & goal boxes
    const penTop = PITCH.centerY - PITCH.penaltyWidth * 0.5;
    const goalBoxTop = PITCH.centerY - PITCH.goalBoxWidth * 0.5;

    ctx.strokeRect(PITCH.left, penTop, PITCH.penaltyDepth, PITCH.penaltyWidth);
    ctx.strokeRect(PITCH.right - PITCH.penaltyDepth, penTop, PITCH.penaltyDepth, PITCH.penaltyWidth);

    ctx.strokeRect(PITCH.left, goalBoxTop, PITCH.goalBoxDepth, PITCH.goalBoxWidth);
    ctx.strokeRect(PITCH.right - PITCH.goalBoxDepth, goalBoxTop, PITCH.goalBoxDepth, PITCH.goalBoxWidth);

    // Penalty spots & arcs
    ctx.fillStyle = PALETTE.white;
    ctx.beginPath();
    ctx.arc(PITCH.left + 104, PITCH.centerY, 3.5, 0, Math.PI * 2);
    ctx.arc(PITCH.right - 104, PITCH.centerY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(PITCH.left + 104, PITCH.centerY, 54, -0.68, 0.68);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.right - 104, PITCH.centerY, 54, Math.PI - 0.68, Math.PI + 0.68);
    ctx.stroke();

    // Corner arcs
    const cr = 16;
    ctx.beginPath();
    ctx.arc(PITCH.left, PITCH.top, cr, 0, Math.PI * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.right, PITCH.top, cr, Math.PI * 0.5, Math.PI);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.right, PITCH.bottom, cr, Math.PI, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.left, PITCH.bottom, cr, Math.PI * 1.5, Math.PI * 2);
    ctx.stroke();
  }

  function drawGoals(ctx, world) {
    drawSingleGoal(ctx, 'LEFT', world.netRipple.LEFT, world.clock, PALETTE.magenta);
    drawSingleGoal(ctx, 'RIGHT', world.netRipple.RIGHT, world.clock, PALETTE.cyan);
  }

  function drawSingleGoal(ctx, side, ripple, clock, teamAccent) {
    const isLeft = side === 'LEFT';
    const lineX = isLeft ? PITCH.left : PITCH.right;
    const backX = isLeft ? PITCH.left - PITCH.goalDepth : PITCH.right + PITCH.goalDepth;
    const bulge = ripple > 0 ? Math.sin(clock * 28) * ripple * 9 * (isLeft ? -1 : 1) : 0;

    // Goal floor glow
    ctx.fillStyle = isLeft ? 'rgba(255, 46, 99, 0.12)' : 'rgba(25, 194, 255, 0.12)';
    ctx.fillRect(Math.min(lineX, backX), PITCH.goalTop, PITCH.goalDepth, PITCH.goalHeight);

    // Net mesh
    ctx.strokeStyle = 'rgba(255, 246, 232, 0.34)';
    ctx.lineWidth = 1.1;
    const rows = 8;
    for (let r = 0; r <= rows; r += 1) {
      const y = PITCH.goalTop + (r / rows) * PITCH.goalHeight;
      ctx.beginPath();
      ctx.moveTo(lineX, y);
      ctx.quadraticCurveTo((lineX + backX) * 0.5 + bulge, y, backX + bulge, y);
      ctx.stroke();
    }
    const cols = 4;
    for (let c = 1; c <= cols; c += 1) {
      const t = c / cols;
      const x = lineX + (backX - lineX) * t + bulge * t;
      ctx.beginPath();
      ctx.moveTo(x, PITCH.goalTop);
      ctx.lineTo(x, PITCH.goalBottom);
      ctx.stroke();
    }

    // Outer frame & crossbar
    ctx.strokeStyle = PALETTE.white;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(lineX, PITCH.goalTop);
    ctx.lineTo(backX + bulge * 0.4, PITCH.goalTop);
    ctx.lineTo(backX + bulge * 0.4, PITCH.goalBottom);
    ctx.lineTo(lineX, PITCH.goalBottom);
    ctx.stroke();

    // Glowing post caps
    ctx.fillStyle = teamAccent;
    ctx.beginPath();
    ctx.arc(lineX, PITCH.goalTop, 5, 0, Math.PI * 2);
    ctx.arc(lineX, PITCH.goalBottom, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.white;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  function drawFloodlightsAndWeather(ctx, world) {
    const towers = [
      { x: 64, y: 128, tx: 320, ty: 270 },
      { x: 1216, y: 128, tx: 960, ty: 270 },
      { x: 64, y: 576, tx: 320, ty: 455 },
      { x: 1216, y: 576, tx: 960, ty: 455 },
    ];

    const alpha = 0.08 + world.floodlightLevel * 0.14;
    for (let i = 0; i < towers.length; i += 1) {
      const t = towers[i];
      // Volumetric cone onto pitch
      const grad = ctx.createRadialGradient(t.x, t.y, 8, t.tx, t.ty, 360);
      grad.addColorStop(0, `rgba(255, 246, 232, ${alpha * 1.4})`);
      grad.addColorStop(0.35, `rgba(255, 122, 26, ${alpha * 0.7})`);
      grad.addColorStop(1, 'rgba(18, 20, 43, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.tx - 160, t.ty - 140);
      ctx.lineTo(t.tx + 160, t.ty + 140);
      ctx.closePath();
      ctx.fill();

      // Tower pole & lamp head
      ctx.fillStyle = PALETTE.indigo;
      ctx.strokeStyle = PALETTE.white;
      ctx.lineWidth = 2;
      ctx.fillRect(t.x - 10, t.y - 8, 20, 12);
      ctx.strokeRect(t.x - 10, t.y - 8, 20, 12);
      ctx.fillStyle = PALETTE.white;
      for (let b = -6; b <= 6; b += 6) {
        ctx.beginPath();
        ctx.arc(t.x + b, t.y - 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Rain streaks & lens droplets
    if (world.rainLevel > 0.04) {
      ctx.save();
      ctx.strokeStyle = `rgba(25, 194, 255, ${world.rainLevel * 0.34})`;
      ctx.lineWidth = 1.25;
      for (let i = 0; i < raindrops.length; i += 1) {
        const d = raindrops[i];
        const rx = (d.x + world.clock * 120) % VIEW.width;
        const ry = (d.y + world.clock * d.speed) % VIEW.height;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + d.len);
        ctx.stroke();
      }

      // Lens specks
      for (let i = 0; i < lensSpecks.length; i += 1) {
        const sp = lensSpecks[i];
        ctx.fillStyle = `rgba(255, 246, 232, ${sp.alpha * world.rainLevel})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  return {
    drawBackdrop(ctx, world) {
      drawSkyAndSkyline(ctx, world);
      drawWarungStalls(ctx, world);
      drawPitchSurface(ctx, world);
      drawCrowd(ctx, world);
      drawMotorbikes(ctx, world);
      drawGoals(ctx, world);
    },
    drawLightingAndWeather(ctx, world) {
      drawFloodlightsAndWeather(ctx, world);
    },
  };
}
