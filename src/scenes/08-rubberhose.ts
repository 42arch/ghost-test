import * as THREE from 'three';
import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateRubberHoseChoreography } from './stage2Choreography';
import {
  applyRubberhoseInteractionToChoreo,
  type RubberhoseInteractiveEffects,
} from './rubberhoseInteraction';
import type { SceneModule, SceneRenderContext, WebGLSceneRenderContext } from './types';
import {
  VINTAGE_FILM_FRAGMENT_SHADER,
  VINTAGE_FILM_VERTEX_SHADER,
} from '../shaders/vintageFilmShader';

const era = ERAS.find((e) => e.slug === 'rubberhose')!;

/**
 * Draws a charming 1930s smiling crescent moon with classic pie-cut eyes
 * bobbing gently to the 120 BPM cartoon rhythm.
 */
function drawCartoonMoon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  beatBounce: number,
  moonWink = 0,
  starPop = 0,
  hovered = false,
): void {
  ctx.save();
  ctx.translate(cx, cy - beatBounce * 5 - moonWink * 5);
  ctx.rotate(-0.18 + beatBounce * 0.08 + moonWink * 0.14);

  if (hovered) {
    ctx.strokeStyle = 'rgba(24, 22, 20, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Soft ink-wash moonlight halo
  const halo = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.1);
  halo.addColorStop(0, 'rgba(246, 240, 224, 0.34)');
  halo.addColorStop(1, 'rgba(246, 240, 224, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Crescent silhouette using smooth cubic curves
  ctx.beginPath();
  ctx.arc(0, 0, r, 0.38 * Math.PI, 1.62 * Math.PI, false);
  ctx.bezierCurveTo(-r * 0.12, -r * 0.65, -r * 0.12, r * 0.65, Math.cos(0.38 * Math.PI) * r, Math.sin(0.38 * Math.PI) * r);
  ctx.closePath();
  ctx.fillStyle = '#F3ECDA';
  ctx.fill();
  ctx.strokeStyle = '#181614';
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Pie-cut smiling cartoon eye (winks into happy arc when clicked!) & happy smirk
  if (moonWink > 0.25) {
    ctx.strokeStyle = '#181614';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-r * 0.42, -r * 0.08, r * 0.14, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#181614';
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.12);
    ctx.arc(-r * 0.42, -r * 0.12, r * 0.13, 0.3, Math.PI * 2 - 0.5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#181614';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-r * 0.36, r * 0.14, r * 0.16, 0.15 * Math.PI, (0.78 + moonWink * 0.12) * Math.PI);
  ctx.stroke();

  ctx.restore();

  // Twinkling 1930s 4-point cartoon stars dancing around the moon
  const starOffsets = [
    [-1.95, -0.55, 0.22],
    [1.65, -0.68, 0.2],
    [1.85, 0.65, 0.18],
    [-1.55, 0.85, 0.16],
  ];
  for (let i = 0; i < starOffsets.length; i++) {
    const [ox, oy, sr] = starOffsets[i];
    const pulse = 0.75 + 0.3 * Math.sin(beatBounce * Math.PI + i * 1.7) + starPop * 0.48;
    const sx = cx + ox * r;
    const sy = cy + oy * r - beatBounce * 4;
    const rad = r * sr * pulse;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(starPop * (i % 2 === 0 ? 0.65 : -0.65));
    ctx.fillStyle = '#F5EEDC';
    ctx.strokeStyle = '#181614';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const dist = k % 2 === 0 ? rad : rad * 0.34;
      if (k === 0) ctx.moveTo(Math.cos(a) * dist, Math.sin(a) * dist);
      else ctx.lineTo(Math.cos(a) * dist, Math.sin(a) * dist);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Draws swaying 1930s rubber-hose silhouettes of vintage townhouses with bouncing chimneys,
 * striped scalloped shopfront awnings, and swinging iron café/bakery signs.
 */
function drawVintageTownhouses(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  horizonY: number,
  beatBounce: number,
  t: number,
): void {
  const houses = [
    { x: 0.06, bw: 0.13, bh: 0.34, awning: false, gable: false },
    { x: 0.21, bw: 0.135, bh: 0.29, awning: true, gable: false },
    { x: 0.365, bw: 0.145, bh: 0.37, awning: true, gable: true },
    { x: 0.525, bw: 0.12, bh: 0.27, awning: false, gable: false },
    { x: 0.81, bw: 0.145, bh: 0.36, awning: true, gable: true },
    { x: 0.94, bw: 0.12, bh: 0.3, awning: false, gable: false },
  ];

  for (let i = 0; i < houses.length; i++) {
    const b = houses[i];
    const bx = b.x * w;
    const bw = b.bw * w;
    const bh = b.bh * h;
    const squash = 1 + (i % 2 === 0 ? 1 : -1) * (beatBounce - 0.5) * 0.06;
    const sway = Math.sin(t * Math.PI + i * 1.1) * 7;

    ctx.save();
    ctx.translate(bx, horizonY);
    ctx.scale(1 / Math.sqrt(squash), squash);

    // Curvy cartoon brownstone silhouette with rounded Art-Deco cornice
    ctx.beginPath();
    ctx.moveTo(-bw * 0.5, 0);
    ctx.quadraticCurveTo(-bw * 0.54 + sway * 0.5, -bh * 0.5, -bw * 0.46 + sway, -bh);
    ctx.quadraticCurveTo(sway, -bh - 18, bw * 0.46 + sway, -bh);
    ctx.quadraticCurveTo(bw * 0.54 + sway * 0.5, -bh * 0.5, bw * 0.5, 0);
    ctx.closePath();

    ctx.fillStyle = i % 2 === 0 ? '#555046' : '#686256';
    ctx.fill();
    ctx.strokeStyle = '#181614';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Decorative curved roof cornice cap
    ctx.fillStyle = '#3C3830';
    ctx.beginPath();
    ctx.roundRect(-bw * 0.49 + sway, -bh - 8, bw * 0.98, 12, 6);
    ctx.fill();
    ctx.stroke();

    // Arched Art-Deco roof pediment / clock gable on featured buildings
    if (b.gable) {
      ctx.fillStyle = '#4B463D';
      ctx.beginPath();
      ctx.arc(sway, -bh - 8, bw * 0.22, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#EFE6D2';
      ctx.beginPath();
      ctx.arc(sway, -bh - 14, bw * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Glowing vintage arched windows with cross-mullions
    const cols = 2;
    const rows = 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = -bw * 0.22 + c * bw * 0.44 + sway * (0.4 + r * 0.2);
        const wy = -bh * (0.46 + r * 0.27);
        const ww = bw * 0.2;
        const wh = 24;
        ctx.fillStyle = (r + c + i) % 3 === 0 ? '#D9CEB6' : '#F2E9D4';
        ctx.beginPath();
        ctx.roundRect(wx - ww * 0.5, wy - wh * 0.5, ww, wh, [8, 8, 2, 2]);
        ctx.fill();
        ctx.strokeStyle = '#181614';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Cross mullion lines
        ctx.beginPath();
        ctx.moveTo(wx, wy - wh * 0.5);
        ctx.lineTo(wx, wy + wh * 0.5);
        ctx.moveTo(wx - ww * 0.5, wy + 2);
        ctx.lineTo(wx + ww * 0.5, wy + 2);
        ctx.stroke();
      }
    }

    // Striped scalloped 1930s shopfront awning positioned cleanly above the iron fence pickets
    if (b.awning) {
      const awY = -bh * 0.31;
      const awW = bw * 0.86;
      const stripes = 5;
      const sw = awW / stripes;
      for (let sIdx = 0; sIdx < stripes; sIdx++) {
        const sx0 = -awW * 0.5 + sIdx * sw + sway * 0.18;
        ctx.fillStyle = sIdx % 2 === 0 ? '#EFE6D2' : '#35312B';
        ctx.beginPath();
        ctx.moveTo(sx0, awY);
        ctx.lineTo(sx0 + sw, awY);
        ctx.lineTo(sx0 + sw * 1.08, awY + 16);
        ctx.quadraticCurveTo(sx0 + sw * 0.5, awY + 23, sx0 - sw * 0.08, awY + 16);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#181614';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }

    // Curved brick chimney & puff of cartoon smoke
    ctx.fillStyle = '#3B3730';
    ctx.strokeStyle = '#181614';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(bw * 0.16 + sway, -bh - 22, 14, 18, 3);
    ctx.fill();
    ctx.stroke();

    const puffPhase = (t * 0.9 + i * 0.37) % 1;
    const px = bw * 0.23 + sway + Math.sin(puffPhase * 6) * 8;
    const py = -bh - 26 - puffPhase * 42;
    ctx.fillStyle = `rgba(235, 228, 212, ${(1 - puffPhase) * 0.62})`;
    ctx.beginPath();
    ctx.arc(px, py, 6 + puffPhase * 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

/**
 * Draws a bouncy 1930s rubber-hose cast-iron fire hydrant on the left sidewalk.
 */
function drawCartoonHydrant(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  s: number,
  beatBounce: number,
  hydrantSpout = 0,
  hydrantSquash = 0,
  hovered = false,
): void {
  ctx.save();
  ctx.translate(hx, hy);

  if (hovered) {
    ctx.strokeStyle = 'rgba(24, 22, 20, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.45, s * 0.56, s * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const sq = 1 + (beatBounce - 0.5) * 0.14 + hydrantSquash * 0.22;
  ctx.scale(1 / Math.sqrt(Math.max(0.65, sq)), sq);

  const ink = '#181614';
  ctx.fillStyle = 'rgba(20, 18, 15, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.04, s * 0.36, s * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();

  // Side nozzles
  ctx.fillStyle = '#9D9380';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.roundRect(dir > 0 ? s * 0.16 : -s * 0.32, -s * 0.44, s * 0.16, s * 0.14, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Curved barrel body
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, 0);
  ctx.bezierCurveTo(-s * 0.26, -s * 0.25, -s * 0.22, -s * 0.54, -s * 0.18, -s * 0.62);
  ctx.lineTo(s * 0.18, -s * 0.62);
  ctx.bezierCurveTo(s * 0.22, -s * 0.54, s * 0.26, -s * 0.25, s * 0.24, 0);
  ctx.closePath();
  ctx.fillStyle = '#5B5449';
  ctx.fill();
  ctx.stroke();

  // Domed cap & finial nut (pops slightly upward during spout!)
  const capLift = hydrantSpout > 0.01 && hydrantSpout < 0.95 ? Math.sin(hydrantSpout * Math.PI) * s * 0.16 : 0;
  ctx.save();
  ctx.translate(0, -capLift);
  ctx.beginPath();
  ctx.arc(0, -s * 0.62, s * 0.2, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = '#EDE4CE';
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.roundRect(-s * 0.06, -s * 0.88, s * 0.12, s * 0.09, 3);
  ctx.fillStyle = '#332F28';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Bubbly 1930s cartoon water-fountain spout & droplets when clicked!
  if (hydrantSpout > 0.01 && hydrantSpout < 0.98) {
    const fade = Math.sin(hydrantSpout * Math.PI);
    const jetH = s * (0.45 + fade * 0.85);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#F5EFE0';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.2;
    // Central foam plume
    ctx.beginPath();
    ctx.moveTo(-s * 0.07, -s * 0.66);
    ctx.quadraticCurveTo(-s * 0.12, -s * 0.66 - jetH * 0.6, 0, -s * 0.66 - jetH);
    ctx.quadraticCurveTo(s * 0.12, -s * 0.66 - jetH * 0.6, s * 0.07, -s * 0.66);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Side arcing comic water droplets
    for (const dir of [-1, 1]) {
      for (let d = 0; d < 2; d++) {
        const dp = (hydrantSpout * 1.4 + d * 0.25) % 1;
        const dx = dir * (s * 0.15 + dp * s * 0.55);
        const dy = -s * 0.72 - Math.sin(dp * Math.PI) * s * (0.78 - d * 0.22) + dp * dp * s * 0.45;
        ctx.beginPath();
        ctx.arc(dx, dy, s * (0.065 - d * 0.015), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws the hero companion: an expressive 1930s Anthropomorphic Cast-Iron Streetlamp!
 * Sculpted entirely with organic rubber-hose cubic-Bézier curves, fluted base, pie-cut eyes,
 * white-gloved cartoon hands, and a wide pleated lampshade hat that the Little Ghost presses down.
 */
function drawRubberHoseStreetlamp(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  scale: number,
  choreo: ReturnType<typeof evaluateRubberHoseChoreography>,
  t: number,
  effects?: RubberhoseInteractiveEffects,
): { shadeTopX: number; shadeTopY: number } {
  const s = scale;
  const ink = '#171512';
  const lineW = Math.max(3, s * 0.025);

  // Rhythmic 120 BPM cartoon bounce + gentle curious lean toward ghost (clear separation!)
  const bounceY = choreo.beatBounce * s * 0.055;
  const leanX = -choreo.lampLean * s * 0.15 - choreo.politeBow * s * 0.14;
  const headX = baseX + leanX;
  const headY = baseY - s * 1.72 + bounceY + choreo.shadeSquash * s * 0.11 + choreo.politeBow * s * 0.08;

  ctx.save();

  // Grounding cartoon ink contact shadow
  ctx.fillStyle = 'rgba(20, 18, 15, 0.32)';
  ctx.beginPath();
  ctx.ellipse(baseX, baseY + s * 0.04, s * 0.44 * (1 - choreo.beatBounce * 0.08), s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Curved Tapered Rubber-Hose Cast-Iron Pole (continuous organic silhouette, NOT a stick!)
  const ctrlX = baseX + leanX * 0.35;
  const ctrlY = baseY - s * 0.88;
  ctx.beginPath();
  ctx.moveTo(baseX - s * 0.13, baseY - s * 0.26);
  ctx.bezierCurveTo(
    ctrlX - s * 0.11,
    ctrlY,
    headX - s * 0.08,
    headY + s * 0.42,
    headX - s * 0.075,
    headY + s * 0.2,
  );
  ctx.lineTo(headX + s * 0.075, headY + s * 0.2);
  ctx.bezierCurveTo(
    headX + s * 0.08,
    headY + s * 0.42,
    ctrlX + s * 0.11,
    ctrlY,
    baseX + s * 0.13,
    baseY - s * 0.26,
  );
  ctx.closePath();

  const ironGrad = ctx.createLinearGradient(baseX - s * 0.2, baseY - s, baseX + s * 0.2, baseY - s);
  ironGrad.addColorStop(0, '#5B564C');
  ironGrad.addColorStop(0.35, '#34312C');
  ironGrad.addColorStop(1, '#1A1815');
  ctx.fillStyle = ironGrad;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW;
  ctx.stroke();

  // Highlight stripe along curved iron post
  ctx.strokeStyle = 'rgba(236, 229, 212, 0.36)';
  ctx.lineWidth = lineW * 0.55;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(baseX - s * 0.06, baseY - s * 0.34);
  ctx.quadraticCurveTo(ctrlX - s * 0.05, ctrlY, headX - s * 0.03, headY + s * 0.28);
  ctx.stroke();

  // 2. Ornate Fluted Cast-Iron Pedestal Base with cheerful cartoon squash-and-stretch
  ctx.save();
  ctx.translate(baseX, baseY);
  const baseStretch = 1 + choreo.beatBounce * 0.08;
  ctx.scale(1 / Math.sqrt(baseStretch), baseStretch);

  ctx.beginPath();
  ctx.moveTo(-s * 0.32, 0);
  ctx.bezierCurveTo(-s * 0.34, -s * 0.16, -s * 0.22, -s * 0.22, -s * 0.16, -s * 0.34);
  ctx.lineTo(s * 0.16, -s * 0.34);
  ctx.bezierCurveTo(s * 0.22, -s * 0.22, s * 0.34, -s * 0.16, s * 0.32, 0);
  ctx.closePath();
  ctx.fillStyle = '#2C2924';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW;
  ctx.stroke();

  // Decorative cast-iron collar ring
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.34, s * 0.18, s * 0.055, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#47433B';
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 3. Expressive Rubber-Hose Arms with Classic 1930s White Gloves!
  const collarX = baseX + leanX * 0.62;
  const collarY = baseY - s * 1.18 + bounceY * 0.7;

  // Right arm (viewer's right) resting jauntily on hip, OR lifting up to tip hat in Bar 3!
  const salute = choreo.politeBow;
  const rHandX = collarX + s * (0.34 - salute * 0.16);
  const rHandY = collarY + s * (0.28 - salute * 0.88);
  const rElbowX = collarX + s * (0.48 + salute * 0.06);
  const rElbowY = collarY + s * (0.04 - salute * 0.42);

  // Thick double-contoured rubber-hose arm tube
  ctx.strokeStyle = ink;
  ctx.lineWidth = s * 0.105;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(collarX + s * 0.05, collarY);
  ctx.quadraticCurveTo(rElbowX, rElbowY, rHandX, rHandY);
  ctx.stroke();

  ctx.strokeStyle = '#38342E';
  ctx.lineWidth = s * 0.052;
  ctx.stroke();

  // Left arm (viewer's left) resting politely forward / reacting in surprise during shade press
  const surpriseLift = choreo.shadePress * 0.24;
  const lHandX = collarX - s * (0.34 + surpriseLift * 0.14);
  const lHandY = collarY + s * (0.22 - surpriseLift * 0.45);
  const lElbowX = collarX - s * 0.44;
  const lElbowY = collarY - s * (0.02 + surpriseLift * 0.2);

  ctx.strokeStyle = ink;
  ctx.lineWidth = s * 0.105;
  ctx.beginPath();
  ctx.moveTo(collarX - s * 0.05, collarY);
  ctx.quadraticCurveTo(lElbowX, lElbowY, lHandX, lHandY);
  ctx.stroke();
  ctx.strokeStyle = '#38342E';
  ctx.lineWidth = s * 0.052;
  ctx.stroke();

  // Sculpted 1930s white cartoon gloves at both hand tips
  const drawCartoonGlove = (gx: number, gy: number, rot: number) => {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(rot);
    ctx.fillStyle = '#F5EFE0';
    ctx.strokeStyle = ink;
    ctx.lineWidth = lineW * 0.85;

    // Puffy cuff
    ctx.beginPath();
    ctx.ellipse(-s * 0.05, 0, s * 0.055, s * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rounded cartoon palm & thumb
    ctx.beginPath();
    ctx.moveTo(-s * 0.02, -s * 0.07);
    ctx.bezierCurveTo(s * 0.14, -s * 0.12, s * 0.18, s * 0.02, s * 0.11, s * 0.09);
    ctx.bezierCurveTo(s * 0.04, s * 0.12, -s * 0.03, s * 0.09, -s * 0.03, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Classic 2 ink stitch marks on back of cartoon glove
    ctx.beginPath();
    ctx.moveTo(s * 0.02, -s * 0.02);
    ctx.lineTo(s * 0.07, -s * 0.02);
    ctx.moveTo(s * 0.02, s * 0.025);
    ctx.lineTo(s * 0.065, s * 0.025);
    ctx.stroke();
    ctx.restore();
  };

  drawCartoonGlove(rHandX, rHandY, salute > 0.2 ? -2.2 : 0.7);
  drawCartoonGlove(lHandX, lHandY, -2.5 + surpriseLift * 0.9);

  // 4. Glowing Glass Lantern Head (expressive face!)
  const headTilt = -choreo.lampLean * 0.18 + choreo.shadeTiltRad * 0.45 - choreo.politeBow * 0.14;
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTilt);

  // Warm radiating lantern light halo
  const lightHalo = ctx.createRadialGradient(0, 0, s * 0.1, 0, 0, s * 1.15);
  lightHalo.addColorStop(0, 'rgba(255, 248, 224, 0.56)');
  lightHalo.addColorStop(0.5, 'rgba(244, 232, 198, 0.22)');
  lightHalo.addColorStop(1, 'rgba(244, 232, 198, 0)');
  ctx.fillStyle = lightHalo;
  ctx.beginPath();
  ctx.arc(0, 0, s * 1.15, 0, Math.PI * 2);
  ctx.fill();

  // Cast-iron lantern neck collar
  ctx.fillStyle = '#2B2823';
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.roundRect(-s * 0.16, s * 0.18, s * 0.32, s * 0.11, s * 0.04);
  ctx.fill();
  ctx.stroke();

  // Sculpted glowing lantern bulb / head
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, s * 0.19);
  ctx.bezierCurveTo(-s * 0.32, s * 0.04, -s * 0.32, -s * 0.24, -s * 0.22, -s * 0.3);
  ctx.lineTo(s * 0.22, -s * 0.3);
  ctx.bezierCurveTo(s * 0.32, -s * 0.24, s * 0.32, s * 0.04, s * 0.2, s * 0.19);
  ctx.closePath();
  const glassGrad = ctx.createRadialGradient(-s * 0.06, -s * 0.08, s * 0.03, 0, 0, s * 0.34);
  glassGrad.addColorStop(0, '#FFFDF5');
  glassGrad.addColorStop(0.7, '#F2E8CE');
  glassGrad.addColorStop(1, '#D5C7A6');
  ctx.fillStyle = glassGrad;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW;
  ctx.stroke();

  // Lantern iron side ribs
  ctx.strokeStyle = 'rgba(24, 22, 18, 0.45)';
  ctx.lineWidth = lineW * 0.5;
  ctx.beginPath();
  ctx.moveTo(-s * 0.18, -s * 0.28);
  ctx.quadraticCurveTo(-s * 0.24, -s * 0.04, -s * 0.15, s * 0.18);
  ctx.moveTo(s * 0.18, -s * 0.28);
  ctx.quadraticCurveTo(s * 0.24, -s * 0.04, s * 0.15, s * 0.18);
  ctx.stroke();

  // Expressive 1930s Pie-Cut Eyes & Cartoon Smile on the Lantern Glass!
  const lookLeft = -s * 0.055;
  const eyeY = -s * 0.04 + choreo.shadeSquash * s * 0.06;
  const squished = choreo.shadePress > 0.35;

  for (const dir of [-1, 1]) {
    const ex = lookLeft + dir * s * 0.09;
    if (squished) {
      // Surprised happy blinking arcs when lampshade tips over brow!
      ctx.strokeStyle = ink;
      ctx.lineWidth = lineW * 0.9;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY + s * 0.02, s * 0.055, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(ex, eyeY);
      ctx.arc(ex, eyeY, s * 0.064, 0.25, Math.PI * 2 - 0.5);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Cheerful cartoon mouth (open "o!" surprise during shadePress, wide smile otherwise)
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = lineW * 0.85;
  ctx.lineCap = 'round';
  if (choreo.shadePress > 0.25) {
    ctx.beginPath();
    ctx.ellipse(lookLeft, s * 0.09, s * 0.045, s * 0.058, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(lookLeft, s * 0.04, s * 0.09, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  }

  // 5. Wide Conical Vintage Lampshade Hat (squashes & tips playfully when ghost presses it!)
  const shadeDropY = -s * 0.34 + choreo.shadeSquash * s * 0.16 - choreo.politeBow * s * 0.09;
  const shadeRot = choreo.shadeTiltRad - choreo.politeBow * 0.28;
  const shadeScaleX = 1 + choreo.shadeSquash * 0.14;
  const shadeScaleY = Math.max(0.74, 1 - choreo.shadeSquash * 0.2);

  ctx.save();
  ctx.translate(0, shadeDropY);
  ctx.rotate(shadeRot);
  ctx.scale(shadeScaleX, shadeScaleY);

  // Scalloped wide metal lampshade hat
  ctx.beginPath();
  ctx.moveTo(-s * 0.56, s * 0.12);
  ctx.bezierCurveTo(-s * 0.42, -s * 0.14, -s * 0.18, -s * 0.24, 0, -s * 0.26);
  ctx.bezierCurveTo(s * 0.18, -s * 0.24, s * 0.42, -s * 0.14, s * 0.56, s * 0.12);
  ctx.quadraticCurveTo(0, s * 0.24, -s * 0.56, s * 0.12);
  ctx.closePath();

  const shadeGrad = ctx.createLinearGradient(-s * 0.5, -s * 0.24, s * 0.5, s * 0.2);
  shadeGrad.addColorStop(0, '#595449');
  shadeGrad.addColorStop(0.5, '#302D27');
  shadeGrad.addColorStop(1, '#181613');
  ctx.fillStyle = shadeGrad;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW * 1.1;
  ctx.stroke();

  // Cream enameled underside rim highlight
  ctx.strokeStyle = '#EFE6D0';
  ctx.lineWidth = lineW * 0.75;
  ctx.beginPath();
  ctx.moveTo(-s * 0.49, s * 0.12);
  ctx.quadraticCurveTo(0, s * 0.21, s * 0.49, s * 0.12);
  ctx.stroke();

  // Cute cast-iron finial knob on top of hat
  ctx.fillStyle = '#25221E';
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.arc(0, -s * 0.31, s * 0.068, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle hover hint around conical lampshade hat
  if (effects?.hoveredTarget === 'lampshade') {
    ctx.strokeStyle = 'rgba(24, 22, 20, 0.36)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.68, s * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Cartoon comic action lines & stars popping when ghost OR user presses the hat down!
  const userPop = effects?.shadeComicPop ?? 0;
  if (choreo.shadePress > 0.18 || choreo.politeBow > 0.2 || userPop > 0.12) {
    const pop = Math.max(choreo.shadePress, choreo.politeBow, userPop);
    ctx.strokeStyle = ink;
    ctx.lineWidth = lineW * 0.7;
    for (let i = -2; i <= 2; i++) {
      const ang = -Math.PI * 0.5 + i * 0.36;
      const r0 = s * 0.42;
      const r1 = s * (0.56 + pop * 0.14);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * r0, -s * 0.15 + Math.sin(ang) * r0);
      ctx.lineTo(Math.cos(ang) * r1, -s * 0.15 + Math.sin(ang) * r1);
      ctx.stroke();
    }
    // Musical note / sparkle floating off hat brim
    const noteX = -s * 0.55 - Math.sin(t * 8) * 5;
    const noteY = -s * 0.25 - pop * 16;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(noteX, noteY, s * 0.045, s * 0.032, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(noteX + s * 0.038, noteY);
    ctx.lineTo(noteX + s * 0.038, noteY - s * 0.16);
    ctx.quadraticCurveTo(noteX + s * 0.12, noteY - s * 0.13, noteX + s * 0.1, noteY - s * 0.06);
    ctx.stroke();
  }

  ctx.restore(); // end shade
  ctx.restore(); // end head
  ctx.restore(); // end lamp

  return {
    shadeTopX: headX - s * 0.48,
    shadeTopY: headY + shadeDropY + s * 0.04,
  };
}

export function createRubberhoseScene(): SceneModule {
  let glScene: THREE.Scene | null = null;
  let glCamera: THREE.OrthographicCamera | null = null;
  let glMat: THREE.ShaderMaterial | null = null;
  let glQuad: THREE.Mesh | null = null;

  const ensureWebGL = () => {
    if (glScene) return;
    glScene = new THREE.Scene();
    glCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    glMat = new THREE.ShaderMaterial({
      vertexShader: VINTAGE_FILM_VERTEX_SHADER,
      fragmentShader: VINTAGE_FILM_FRAGMENT_SHADER,
      uniforms: {
        uBaseTex: { value: null },
        uTime: { value: 0 },
        uQuantizedTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1280, 720) },
      },
      depthTest: false,
      depthWrite: false,
    });
    glQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glMat);
    glScene.add(glQuad);
  };

  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX } = renderCtx;
      // Note: eraLocalTime is already quantized to 12fps by WebGLCompositor!
      const baseChoreo = evaluateRubberHoseChoreography(eraLocalTime);
      const { choreo, effects } = applyRubberhoseInteractionToChoreo(
        baseChoreo,
        renderCtx.rubberhoseInteraction?.state,
        renderCtx.rubberhoseInteraction?.nowMs ?? 0,
      );

      // 1. Warm Ink-Wash 1930s Sky Backdrop
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#D4CCBA');
      sky.addColorStop(0.52, '#E4DCC8');
      sky.addColorStop(0.74, '#CFC5AE');
      sky.addColorStop(1, '#9A917E');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Soft cel-shaded moonlit radial backdrop behind the action
      const stageGlow = ctx.createRadialGradient(w * 0.56, h * 0.44, 30, w * 0.56, h * 0.44, w * 0.58);
      stageGlow.addColorStop(0, 'rgba(252, 247, 232, 0.55)');
      stageGlow.addColorStop(1, 'rgba(120, 112, 96, 0)');
      ctx.fillStyle = stageGlow;
      ctx.fillRect(0, 0, w, h);

      // 2. Far Layer: Smiling Moon, Drifting Ink Clouds & Bouncing 1930s Townhouses
      const horizonY = h * 0.74;
      ctx.save();
      ctx.translate(panelOffsetX * 0.35, 0);

      drawCartoonMoon(
        ctx,
        w * 0.78,
        h * 0.19,
        Math.min(w, h) * 0.068,
        choreo.beatBounce,
        effects.moonWink,
        effects.starPop,
        effects.hoveredTarget === 'moon',
      );

      // Puffy 1930s outlined clouds
      const drawCloud = (cx: number, cy: number, cw: number) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = '#F2EBDA';
        ctx.strokeStyle = '#181614';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(-cw * 0.5, cw * 0.12);
        ctx.bezierCurveTo(-cw * 0.55, -cw * 0.12, -cw * 0.25, -cw * 0.22, -cw * 0.1, -cw * 0.12);
        ctx.bezierCurveTo(0, -cw * 0.32, cw * 0.3, -cw * 0.26, cw * 0.32, -cw * 0.06);
        ctx.bezierCurveTo(cw * 0.52, -cw * 0.08, cw * 0.54, cw * 0.12, cw * 0.4, cw * 0.14);
        ctx.lineTo(-cw * 0.42, cw * 0.14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      };
      const drift = eraLocalTime * 16;
      drawCloud(((w * 0.42 + drift) % (w + 220)) - 110, h * 0.16, 116);
      drawCloud(((w * 0.12 + drift * 0.7) % (w + 220)) - 110, h * 0.25, 92);

      drawVintageTownhouses(ctx, w, h, horizonY, choreo.beatBounce, eraLocalTime);
      ctx.restore();

      // 3. Midground Cobblestone Sidewalk & Bouncing Wrought-Iron Railings
      ctx.save();
      ctx.translate(panelOffsetX * 0.72, 0);

      // Curved cobblestone ground
      ctx.fillStyle = '#B8AE98';
      ctx.strokeStyle = '#181614';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, horizonY);
      ctx.quadraticCurveTo(w * 0.5, horizonY - 12, w * 1.2, horizonY);
      ctx.lineTo(w * 1.2, h);
      ctx.lineTo(-w * 0.2, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sidewalk curb line
      ctx.fillStyle = '#978E7B';
      ctx.beginPath();
      ctx.moveTo(-w * 0.2, horizonY + h * 0.09);
      ctx.quadraticCurveTo(w * 0.5, horizonY + h * 0.07, w * 1.2, horizonY + h * 0.09);
      ctx.lineTo(w * 1.2, h);
      ctx.lineTo(-w * 0.2, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Classic scalloped cobblestone ink accents
      ctx.strokeStyle = '#2B2722';
      ctx.lineWidth = 2;
      for (let i = 0; i < 16; i++) {
        const cx = w * (0.04 + i * 0.065);
        const cy = horizonY + h * (0.14 + (i % 2) * 0.045);
        ctx.beginPath();
        ctx.ellipse(cx, cy, 22, 6, 0, 0, Math.PI);
        ctx.stroke();
      }

      // Wrought-iron fence pickets bobbing gently on the beat
      const fenceY = horizonY - 2;
      ctx.strokeStyle = '#181614';
      ctx.lineWidth = 2.6;
      const railOffset = -choreo.beatBounce * 3;
      ctx.beginPath();
      ctx.moveTo(0, fenceY - 34 + railOffset);
      ctx.lineTo(w, fenceY - 34 + railOffset);
      ctx.stroke();
      for (let x = 28; x < w; x += 38) {
        ctx.beginPath();
        ctx.moveTo(x, fenceY);
        ctx.lineTo(x, fenceY - 44 + railOffset);
        ctx.stroke();
        ctx.fillStyle = '#181614';
        ctx.beginPath();
        ctx.arc(x, fenceY - 45 + railOffset, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Bouncy 1930s fire hydrant on left sidewalk
      drawCartoonHydrant(
        ctx,
        w * 0.19,
        horizonY + h * 0.085,
        Math.min(w, h) * 0.082,
        choreo.beatBounce,
        effects.hydrantSpout,
        effects.hydrantSquash,
        effects.hoveredTarget === 'hydrant',
      );

      // 4. Hero Companion: Anthropomorphic Vintage Streetlamp (clearly separated from ghost!)
      const lampScale = Math.min(w, h) * 0.235;
      const lampBaseX = w * 0.685;
      const lampBaseY = horizonY + h * 0.06;
      const { shadeTopX, shadeTopY } = drawRubberHoseStreetlamp(
        ctx,
        lampBaseX,
        lampBaseY,
        lampScale,
        choreo,
        eraLocalTime,
        effects,
      );
      ctx.restore();

      // 5. Hero 1930s Rubber-Hose Little Ghost (12fps quantized bounce & brim-press reach!)
      if (ghost.visibleInCorridor) {
        const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
        const ghostX = ghost.screenX * w;
        // Add crisp 120 BPM cartoon bounce synced to 12fps
        const ghostY = ghost.screenY * h - choreo.beatBounce * 10;

        // Calculate rubber-hose right hand reach cleanly onto the left brim of the lampshade
        const worldShadeX = shadeTopX + panelOffsetX * 0.72;
        const worldShadeY = shadeTopY;
        const targetDx = Math.max(0.76, Math.min(1.48, (worldShadeX - ghostX) / ghostR));
        const targetDy = Math.max(-1.28, Math.min(0.28, (worldShadeY - ghostY) / ghostR));

        const ghostAdapted: GhostState = {
          ...ghost,
          scaleX: ghost.scaleX * (1 + (0.5 - choreo.beatBounce) * 0.07),
          scaleY: ghost.scaleY * (1 + (choreo.beatBounce - 0.5) * 0.09),
          expression: choreo.shadePress > 0.15 || choreo.politeBow > 0.2 ? 'delighted' : ghost.expression,
          lookX: 0.78,
          rightHand:
            choreo.shadePress > 0.02
              ? {
                  ...ghost.rightHand,
                  dx: ghost.rightHand.dx + (targetDx - ghost.rightHand.dx) * choreo.shadePress,
                  dy: ghost.rightHand.dy + (targetDy - ghost.rightHand.dy) * choreo.shadePress,
                  rotation: -0.25 * choreo.shadePress,
                }
              : ghost.rightHand,
        };

        // Curved 1930s rubber-hose arm tube linking shoulder to reaching hand when pressing lampshade
        if (choreo.shadePress > 0.08) {
          const sx = ghostX + ghostR * 0.62;
          const sy = ghostY - ghostR * 0.08;
          const hx = ghostX + ghostAdapted.rightHand.dx * ghostR;
          const hy = ghostY + ghostAdapted.rightHand.dy * ghostR;
          const cx = (sx + hx) * 0.5 + ghostR * 0.12;
          const cy = Math.max(sy, hy) + ghostR * 0.18;
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = '#191714';
          ctx.lineWidth = Math.max(7, ghostR * 0.14);
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(cx, cy, hx, hy);
          ctx.stroke();
          ctx.strokeStyle = '#EFE7D4';
          ctx.lineWidth = Math.max(3.5, ghostR * 0.075);
          ctx.stroke();
          ctx.restore();
        }

        drawStyledGhost(ctx, ghostX, ghostY, ghostAdapted, {
          radius: ghostR,
          style: 'rubberhose',
          time: eraLocalTime,
        });
      }

      // 6. Adaptive Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    renderWebGL(webglCtx: WebGLSceneRenderContext): THREE.Texture | null {
      ensureWebGL();
      if (!glScene || !glCamera || !glMat) return null;

      webglCtx.renderCanvas2d();

      glMat.uniforms.uBaseTex.value = webglCtx.canvas2dTexture;
      glMat.uniforms.uTime.value = webglCtx.timeline.clampedTime;
      glMat.uniforms.uQuantizedTime.value = webglCtx.eraLocalTime;
      glMat.uniforms.uResolution.value.set(webglCtx.target.width, webglCtx.target.height);

      webglCtx.renderer.setRenderTarget(webglCtx.target);
      webglCtx.renderer.render(glScene, glCamera);
      return webglCtx.target.texture;
    },

    dispose() {
      glQuad?.geometry.dispose();
      glMat?.dispose();
      glScene = null;
      glCamera = null;
      glMat = null;
      glQuad = null;
    },
  };
}
