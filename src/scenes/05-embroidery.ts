import * as THREE from 'three';
import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateEmbroideryChoreography } from './stage3Choreography';
import { evaluateEmbroideryEffects } from './embroideryInteraction';
import type { SceneModule, SceneRenderContext, WebGLSceneRenderContext } from './types';
import {
  SILK_EMBROIDERY_FRAGMENT_SHADER,
  SILK_EMBROIDERY_VERTEX_SHADER,
} from '../shaders/silkEmbroideryShader';

const era = ERAS.find((e) => e.slug === 'embroidery')!;

/**
 * Strokes a braided metallic gold couching cord (盘金绣) with periodic perpendicular
 * dark-gold tack stitches (钉线针脚) holding the filament tightly to the silk!
 */
function strokeCouchedGoldBorder(
  ctx: CanvasRenderingContext2D,
  tracePath: () => void,
  width = 2.0,
  tackSpacing = 7.5,
): void {
  ctx.save();
  tracePath();
  ctx.strokeStyle = '#7E5A22';
  ctx.lineWidth = width + 1.1;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  tracePath();
  ctx.strokeStyle = '#E8C56E';
  ctx.lineWidth = width;
  ctx.stroke();

  // Bright metallic filament specular ridge
  tracePath();
  ctx.strokeStyle = 'rgba(255, 245, 206, 0.72)';
  ctx.lineWidth = Math.max(0.7, width * 0.35);
  ctx.stroke();

  // Periodic perpendicular couching tack stitches
  tracePath();
  ctx.strokeStyle = 'rgba(92, 62, 18, 0.85)';
  ctx.lineWidth = width + 1.4;
  ctx.setLineDash([1.4, tackSpacing]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/**
 * Draws an authentic Suzhou interlocking long-and-short stitch (套针交织) region clipped to a path.
 * Batches all staggered silk strands into 3 Canvas2D draw calls (needle dimples, shadow threads,
 * highlight threads) for silky 60fps performance even on software WebGL.
 */
function fillInterlockingStitch(
  ctx: CanvasRenderingContext2D,
  tracePath: () => void,
  baseColor: string,
  sheenColor: string,
  shadowThreadColor: string,
  angleRad: number,
  rowSpacing: number,
  stitchLen: number,
  boundsRadius: number,
  outlineGold = false,
): void {
  ctx.save();
  tracePath();
  ctx.fillStyle = baseColor;
  ctx.fill();

  ctx.clip();
  ctx.rotate(angleRad);

  const stepX = stitchLen * 0.82;
  const lim = Math.min(340, boundsRadius);
  let row = 0;

  const sheenSegs: number[] = [];
  const shadowSegs: number[] = [];
  const dimples: number[] = [];

  for (let y = -lim; y <= lim; y += rowSpacing) {
    const shift = (row % 2) * (stepX * 0.5) + ((row * 13) % 5) * 0.55;
    let colIdx = 0;
    for (let x = -lim + shift; x <= lim; x += stepX) {
      const raw = Math.sin(row * 127.1 + colIdx * 311.7 + 7.4) * 43758.5453;
      const h01 = raw - Math.floor(raw);
      const h = h01 * 2 - 1;
      const len = stitchLen * (0.76 + h01 * 0.34);
      const half = len * 0.5;
      const microTilt = h * 0.8;

      dimples.push(x - half, y - microTilt * 0.4, x + half, y + microTilt * 0.4);
      if (h01 > 0.38) {
        sheenSegs.push(x - half, y - microTilt, x + half, y + microTilt);
      } else {
        shadowSegs.push(x - half, y - microTilt, x + half, y + microTilt);
      }
      colIdx++;
    }
    row++;
  }

  // 1. Batched tiny needle-entry puncture dimples
  ctx.fillStyle = shadowThreadColor;
  ctx.beginPath();
  for (let i = 0; i < dimples.length; i += 2) {
    ctx.rect(dimples[i] - 0.75, dimples[i + 1] - 0.75, 1.5, 1.5);
  }
  ctx.fill();

  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.2, rowSpacing * 0.48);

  // 2. Batched recessed shadow silk strands
  ctx.strokeStyle = shadowThreadColor;
  ctx.beginPath();
  for (let i = 0; i < shadowSegs.length; i += 4) {
    ctx.moveTo(shadowSegs[i], shadowSegs[i + 1]);
    ctx.lineTo(shadowSegs[i + 2], shadowSegs[i + 3]);
  }
  ctx.stroke();

  // 3. Batched bright satin sheen silk strands
  ctx.strokeStyle = sheenColor;
  ctx.beginPath();
  for (let i = 0; i < sheenSegs.length; i += 4) {
    ctx.moveTo(sheenSegs[i], sheenSegs[i + 1]);
    ctx.lineTo(sheenSegs[i + 2], sheenSegs[i + 3]);
  }
  ctx.stroke();
  ctx.restore();

  if (outlineGold) {
    strokeCouchedGoldBorder(ctx, tracePath, 1.85, 7.5);
  }
}

/**
 * Draws subtle Ming-style woven celadon brocade damask cloud medallions across the silk fabric.
 */
function drawSilkBrocadeDamask(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(184, 226, 214, 0.11)';
  ctx.lineWidth = 1.15;
  const stepX = 108;
  const stepY = 92;
  for (let row = -1; row <= Math.ceil(h / stepY) + 1; row++) {
    const shiftX = row % 2 === 0 ? 0 : stepX * 0.5;
    for (let col = -1; col <= Math.ceil(w / stepX) + 1; col++) {
      const mx = col * stepX + shiftX;
      const my = row * stepY;
      ctx.beginPath();
      ctx.ellipse(mx, my, 24, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, my, 6.5, 0, Math.PI * 2);
      ctx.stroke();
      // Subtle brocade quatrefoil petals
      ctx.beginPath();
      ctx.moveTo(mx - 14, my);
      ctx.quadraticCurveTo(mx, my - 9, mx + 14, my);
      ctx.quadraticCurveTo(mx, my + 9, mx - 14, my);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Draws embroidered Song/Ming-style auspicious silk cloud scrolls (祥云) in couched gold & ivory thread.
 */
function drawSilkCloud(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number): void {
  ctx.save();
  ctx.translate(cx, cy);

  const traceCloud = () => {
    ctx.beginPath();
    ctx.moveTo(-s * 1.1, s * 0.24);
    ctx.bezierCurveTo(-s * 0.85, -s * 0.25, -s * 0.35, -s * 0.38, -s * 0.08, -s * 0.08);
    ctx.bezierCurveTo(s * 0.14, -s * 0.42, s * 0.68, -s * 0.34, s * 0.78, s * 0.04);
    ctx.bezierCurveTo(s * 1.12, -s * 0.08, s * 1.24, s * 0.28, s * 0.88, s * 0.32);
    ctx.lineTo(-s * 0.78, s * 0.32);
    ctx.closePath();
  };

  // Soft ivory-silk cloud body fill + delicate satin stitch lines
  ctx.fillStyle = 'rgba(235, 224, 198, 0.14)';
  traceCloud();
  ctx.fill();

  strokeCouchedGoldBorder(ctx, traceCloud, 1.9, 6.5);

  // Inner auspicious ruyi spiral curls
  ctx.strokeStyle = 'rgba(238, 204, 122, 0.78)';
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-s * 0.28, s * 0.05, s * 0.15, 0, Math.PI * 1.65);
  ctx.moveTo(s * 0.42, s * 0.04);
  ctx.arc(s * 0.3, s * 0.04, s * 0.12, 0, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a lush Suzhou interlocking-stitch peony blossom & jade leaves to frame the silk hoop!
 */
function drawEmbroideredPeony(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  petalBase: string,
  petalSheen: string,
): void {
  const s = scale;
  ctx.save();
  ctx.translate(x, y);

  // Embroidered emerald-jade leaves radiating behind blossom
  for (const ang of [-2.4, -1.5, 0.6, 1.8, 2.8]) {
    ctx.save();
    ctx.rotate(ang);
    fillInterlockingStitch(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(s * 0.32, -s * 0.28, s * 0.82, -s * 0.26, s * 1.18, 0);
        ctx.bezierCurveTo(s * 0.82, s * 0.26, s * 0.32, s * 0.28, 0, 0);
        ctx.closePath();
      },
      '#285A4E',
      'rgba(142, 208, 184, 0.42)',
      'rgba(18, 44, 38, 0.36)',
      0.42,
      3.4,
      11,
      s * 1.3,
      true,
    );
    ctx.restore();
  }

  // Outer ring of layered interlocking satin-stitched petals
  for (let i = 0; i < 7; i++) {
    const ang = (i / 7) * Math.PI * 2;
    ctx.save();
    ctx.rotate(ang);
    fillInterlockingStitch(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(s * 0.28, -s * 0.36, s * 0.72, -s * 0.32, s * 0.74, 0);
        ctx.bezierCurveTo(s * 0.72, s * 0.32, s * 0.28, s * 0.36, 0, 0);
        ctx.closePath();
      },
      petalBase,
      petalSheen,
      'rgba(110, 34, 38, 0.26)',
      0.22,
      3.1,
      10,
      s * 0.9,
      true,
    );
    ctx.restore();
  }

  // Inner smaller ruffled petals
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.35;
    ctx.save();
    ctx.rotate(ang);
    fillInterlockingStitch(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(s * 0.16, -s * 0.22, s * 0.44, -s * 0.2, s * 0.46, 0);
        ctx.bezierCurveTo(s * 0.44, s * 0.2, s * 0.16, s * 0.22, 0, 0);
        ctx.closePath();
      },
      petalSheen,
      'rgba(255, 248, 236, 0.72)',
      'rgba(150, 66, 62, 0.22)',
      0.18,
      2.7,
      8,
      s * 0.6,
      false,
    );
    ctx.restore();
  }

  // French-knot golden stamen cluster (打籽绣) at blossom center
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const r = i === 0 ? 0 : i < 5 ? s * 0.08 : s * 0.155;
    ctx.fillStyle = '#9D732A';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r + 0.8, Math.sin(a) * r + 0.8, s * 0.048, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#F7DC88';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, s * 0.044, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws delicate swaying embroidered weeping-willow branches hanging gracefully along upper-left silk!
 */
function drawEmbroideredWillow(
  ctx: CanvasRenderingContext2D,
  startX: number,
  startY: number,
  length: number,
  sway: number,
): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(188, 218, 170, 0.56)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.bezierCurveTo(
    startX + 18 + sway * 8,
    startY + length * 0.35,
    startX - 10 + sway * 14,
    startY + length * 0.72,
    startX + 10 + sway * 20,
    startY + length,
  );
  ctx.stroke();

  // Slender stitched willow leaves along stem with central satin rib
  ctx.fillStyle = 'rgba(126, 184, 152, 0.8)';
  ctx.strokeStyle = 'rgba(226, 198, 128, 0.58)';
  ctx.lineWidth = 0.9;
  for (let i = 1; i <= 7; i++) {
    const u = i / 8;
    const lx = startX + Math.sin(u * 2.4) * 10 + sway * u * 18;
    const ly = startY + u * length;
    const side = i % 2 === 0 ? 1 : -1;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(side * 0.55 + sway * 0.1);
    ctx.beginPath();
    ctx.ellipse(side * 11, 0, 12, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(210, 240, 224, 0.55)';
    ctx.beginPath();
    ctx.moveTo(side * 2, 0);
    ctx.lineTo(side * 19, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draws a sculpted, museum-grade Suzhou silk-embroidered Auspicious Crane (仙鹤):
 * - Interlocking long-and-short silk stitches (套针交织) across breast & body
 * - Chevron/herringbone stitched individual wing feathers with golden quills
 * - Peacock-ink interlocking tail plumes
 * - French-knot cinnabar crown (打籽绣丹顶)
 * - Physically tensioned golden wing thread with silk puckering stress creases,
 *   lifted adjacent couching stitches, elastic pull catenary, and damped spring-twang coils!
 */
function drawEmbroideredCrane(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  choreo: ReturnType<typeof evaluateEmbroideryChoreography>,
  t: number,
  interactivePull?: {
    active: boolean;
    offsetX: number;
    offsetY: number;
    hovered: boolean;
  },
): {
  anchorWorldX: number;
  anchorWorldY: number;
  pinchWorldX: number;
  pinchWorldY: number;
} {
  const s = scale;
  ctx.save();
  ctx.translate(cx, cy);

  // Embroidered concentric golden-couched lotus pond ripples below
  ctx.save();
  ctx.strokeStyle = 'rgba(222, 192, 122, 0.42)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([8, 4]);
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(0, s * (0.98 + i * 0.11), s * (0.96 - i * 0.2), s * 0.095, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // 1. Gracefully Jointed Tapered Golden-Bronze Crane Legs with Cross-Wrapped Silk Thread Binding
  const drawCraneLeg = (
    hipX: number,
    hipY: number,
    kneeX: number,
    kneeY: number,
    footX: number,
    footY: number,
    isRaised: boolean,
  ) => {
    ctx.save();
    ctx.strokeStyle = '#6E501E';
    ctx.lineWidth = Math.max(5.5, s * 0.052);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.stroke();

    ctx.strokeStyle = '#E4C06D';
    ctx.lineWidth = Math.max(4.0, s * 0.038);
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.stroke();

    // Cross-wrapped satin leg segments (缠针)
    ctx.strokeStyle = 'rgba(110, 78, 28, 0.72)';
    ctx.lineWidth = Math.max(4.4, s * 0.042);
    ctx.setLineDash([1.6, 4.2]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Slender lower tarsus
    ctx.strokeStyle = '#C49A4B';
    ctx.lineWidth = Math.max(3, s * 0.028);
    ctx.beginPath();
    ctx.moveTo(kneeX, kneeY);
    ctx.lineTo(footX, footY);
    ctx.stroke();

    // Knobby bird ankle joint
    ctx.fillStyle = '#EBD082';
    ctx.beginPath();
    ctx.arc(kneeX, kneeY, s * 0.024, 0, Math.PI * 2);
    ctx.fill();

    // Three slender articulated crane toes
    ctx.strokeStyle = '#CFA85C';
    ctx.lineWidth = Math.max(2, s * 0.018);
    ctx.beginPath();
    if (isRaised) {
      ctx.moveTo(footX, footY);
      ctx.lineTo(footX - s * 0.08, footY + s * 0.06);
      ctx.moveTo(footX, footY);
      ctx.lineTo(footX - s * 0.04, footY + s * 0.09);
      ctx.moveTo(footX, footY);
      ctx.lineTo(footX + s * 0.03, footY + s * 0.07);
    } else {
      ctx.moveTo(footX, footY);
      ctx.lineTo(footX - s * 0.11, footY + s * 0.02);
      ctx.moveTo(footX, footY);
      ctx.lineTo(footX - s * 0.03, footY + s * 0.045);
      ctx.moveTo(footX, footY);
      ctx.lineTo(footX + s * 0.08, footY + s * 0.015);
    }
    ctx.stroke();
    ctx.restore();
  };

  drawCraneLeg(-s * 0.06, s * 0.34, -s * 0.11, s * 0.64, -s * 0.14, s * 0.96, false);
  drawCraneLeg(s * 0.1, s * 0.32, s * 0.22, s * 0.64, s * 0.02, s * 0.74, true);

  // 2. Layered Peacock-Ink Interlocking Silk Cascade Tail Plumes
  for (let p = 0; p < 4; p++) {
    const oy = p * s * 0.085;
    const ox = p * s * 0.05;
    fillInterlockingStitch(
      ctx,
      () => {
        ctx.beginPath();
        ctx.moveTo(s * 0.24 + ox, s * 0.04 + oy * 0.4);
        ctx.bezierCurveTo(
          s * 0.62 + ox,
          -s * 0.02 + oy,
          s * 0.92 - p * s * 0.04,
          s * 0.22 + oy,
          s * 0.78 - p * s * 0.08,
          s * 0.56 + oy * 0.55,
        );
        ctx.bezierCurveTo(s * 0.58, s * 0.46 + oy * 0.4, s * 0.4, s * 0.44 + oy * 0.3, s * 0.24 + ox, s * 0.22 + oy * 0.3);
        ctx.closePath();
      },
      p % 2 === 0 ? '#182127' : '#243038',
      'rgba(128, 178, 190, 0.44)',
      'rgba(10, 14, 18, 0.52)',
      0.52,
      3.5,
      12,
      s * 1.15,
      true,
    );
  }

  // 3. Sculpted Ivory Silk Body with Layered Interlocking Stitches (套针交织)
  fillInterlockingStitch(
    ctx,
    () => {
      ctx.beginPath();
      ctx.moveTo(-s * 0.46, -s * 0.06);
      ctx.bezierCurveTo(-s * 0.24, -s * 0.36, s * 0.34, -s * 0.32, s * 0.58, s * 0.08);
      ctx.bezierCurveTo(s * 0.42, s * 0.44, -s * 0.14, s * 0.48, -s * 0.44, s * 0.24);
      ctx.bezierCurveTo(-s * 0.56, s * 0.14, -s * 0.54, s * 0.02, -s * 0.46, -s * 0.06);
      ctx.closePath();
    },
    '#F5EFE0',
    'rgba(255, 254, 248, 0.85)',
    'rgba(186, 166, 134, 0.46)',
    -0.22,
    3.4,
    13,
    s * 0.85,
    true,
  );

  // 4. Individually Layered Wing Feathers with Herringbone Interlocking Barbs & Golden Quills!
  // Physical tension feedback: the leading wing feather shifts subtly leftward when the thread is tugged taut!
  const featherPullShiftX = -choreo.fabricPucker * s * 0.036;
  const featherPullShiftY = -choreo.fabricPucker * s * 0.012;

  for (let f = 0; f < 4; f++) {
    const pullFactor = f === 0 ? 1.0 : f === 1 ? 0.42 : 0.12;
    const fx = -s * 0.24 + f * s * 0.14 + featherPullShiftX * pullFactor;
    const fy = -s * 0.08 + f * s * 0.035 + featherPullShiftY * pullFactor;

    const traceFeather = () => {
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.bezierCurveTo(fx + s * 0.14, fy - s * 0.14, fx + s * 0.3, fy - s * 0.06, fx + s * 0.34, fy + s * 0.16);
      ctx.bezierCurveTo(fx + s * 0.2, fy + s * 0.24, fx + s * 0.04, fy + s * 0.18, fx, fy);
      ctx.closePath();
    };

    fillInterlockingStitch(
      ctx,
      traceFeather,
      f % 2 === 0 ? '#EFE4CE' : '#F7EFE0',
      'rgba(255, 252, 242, 0.78)',
      'rgba(176, 148, 102, 0.42)',
      0.24 + f * 0.07,
      3.2,
      10,
      s * 0.55,
      true,
    );

    // Herringbone feather barb stitches + delicate golden silk rachis (羽轴)
    ctx.save();
    traceFeather();
    ctx.clip();
    const qx1 = fx + s * 0.02;
    const qy1 = fy + s * 0.02;
    const qx2 = fx + s * 0.31;
    const qy2 = fy + s * 0.14;
    ctx.strokeStyle = 'rgba(216, 178, 98, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(qx1, qy1);
    ctx.lineTo(qx2, qy2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(182, 152, 102, 0.46)';
    ctx.lineWidth = 1.0;
    for (let b = 1; b <= 6; b++) {
      const u = b / 7;
      const bx = qx1 + (qx2 - qx1) * u;
      const by = qy1 + (qy2 - qy1) * u;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + s * 0.055, by - s * 0.055);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx - s * 0.02, by + s * 0.065);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Graceful S-Curved Embroidered Crane Neck & Head (solid tapered Suzhou silk stitch!)
  const glance = choreo.craneGlance;
  const neckBreathe = Math.sin(t * 2.1) * s * 0.02;
  const headX = -s * 0.36 - glance * s * 0.08;
  const headY = -s * 0.74 + glance * s * 0.1 + neckBreathe;

  // Sample the S-curve centerline & smooth normals to build a watertight, naturally tapered neck polygon
  const p0x = -s * 0.37;
  const p0y = s * 0.04;
  const p1x = -s * 0.57;
  const p1y = -s * 0.27;
  const p2x = -s * 0.17;
  const p2y = -s * 0.48;
  const p3x = headX;
  const p3y = headY + s * 0.04;

  const steps = 18;
  const leftEdge: Array<[number, number]> = [];
  const rightEdge: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const mt = 1 - u;
    const mt2 = mt * mt;
    const u2 = u * u;

    const x = mt2 * mt * p0x + 3 * mt2 * u * p1x + 3 * mt * u2 * p2x + u2 * u * p3x;
    const y = mt2 * mt * p0y + 3 * mt2 * u * p1y + 3 * mt * u2 * p2y + u2 * u * p3y;

    const tx = 3 * mt2 * (p1x - p0x) + 6 * mt * u * (p2x - p1x) + 3 * u2 * (p3x - p2x);
    const ty = 3 * mt2 * (p1y - p0y) + 6 * mt * u * (p2y - p1y) + 3 * u2 * (p3y - p2y);
    const tLen = Math.hypot(tx, ty) || 1;
    const nx = -ty / tLen;
    const ny = tx / tLen;

    // Naturally fuller at chest base, slender through the graceful S-curve, meeting the head seamlessly
    const halfW = s * (0.064 + 0.038 * Math.pow(1 - u, 1.75) + 0.008 * Math.pow(u, 3));
    leftEdge.push([x + nx * halfW, y + ny * halfW]);
    rightEdge.push([x - nx * halfW, y - ny * halfW]);
  }

  const traceNeckSilhouette = () => {
    ctx.beginPath();
    ctx.moveTo(leftEdge[0][0], leftEdge[0][1]);
    for (let i = 1; i <= steps; i++) {
      ctx.lineTo(leftEdge[i][0], leftEdge[i][1]);
    }
    for (let i = steps; i >= 0; i--) {
      ctx.lineTo(rightEdge[i][0], rightEdge[i][1]);
    }
    ctx.closePath();
  };

  // Solid ivory-white interlocking satin stitches (套针交织) + outer couched-gold border
  fillInterlockingStitch(
    ctx,
    traceNeckSilhouette,
    '#F7F0E2',
    'rgba(255, 254, 248, 0.90)',
    'rgba(190, 172, 138, 0.36)',
    0.26,
    3.1,
    11,
    s * 1.15,
    true,
  );

  // Subtle dimensional satin shading & delicate cross-contour sheen clipped cleanly inside the solid neck
  ctx.save();
  traceNeckSilhouette();
  ctx.clip();
  const neckGrad = ctx.createLinearGradient(p0x - s * 0.2, p0y, p3x + s * 0.16, p3y);
  neckGrad.addColorStop(0, 'rgba(255, 253, 246, 0.28)');
  neckGrad.addColorStop(0.55, 'rgba(255, 252, 242, 0.05)');
  neckGrad.addColorStop(1, 'rgba(176, 152, 114, 0.24)');
  ctx.fillStyle = neckGrad;
  ctx.fillRect(-s * 0.85, -s * 1.0, s * 1.1, s * 1.2);

  ctx.strokeStyle = 'rgba(255, 252, 244, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (let i = 2; i < steps - 1; i += 2) {
    const [lx, ly] = leftEdge[i];
    const [rx, ry] = rightEdge[i];
    const mx = lx + (rx - lx) * 0.28;
    const my = ly + (ry - ly) * 0.28;
    const ex = lx + (rx - lx) * 0.72;
    const ey = ly + (ry - ly) * 0.72;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }
  ctx.restore();

  // Crane head, French-knot cinnabar crown (打籽绣丹顶) & tapered golden beak
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(-glance * 0.42);

  // Golden beak with fine stitched seam
  ctx.fillStyle = '#E4BC64';
  ctx.strokeStyle = '#6B5122';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-s * 0.08, -s * 0.02);
  ctx.lineTo(-s * 0.44, s * 0.05);
  ctx.lineTo(-s * 0.08, s * 0.08);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // White silk head with subtle stitched sheen
  ctx.fillStyle = '#F9F3E7';
  ctx.strokeStyle = '#C9A45C';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.155, s * 0.125, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Auspicious Cinnabar-Red Crown rendered with tiny French-knot seed stitches (打籽绣)
  ctx.fillStyle = '#B8342C';
  ctx.beginPath();
  ctx.ellipse(s * 0.03, -s * 0.095, s * 0.092, s * 0.05, 0.15, 0, Math.PI * 2);
  ctx.fill();
  for (let k = 0; k < 9; k++) {
    const ka = (k / 9) * Math.PI * 2;
    const kr = k === 0 ? 0 : s * 0.038;
    const kx = s * 0.03 + Math.cos(ka) * kr * 1.5;
    const ky = -s * 0.095 + Math.sin(ka) * kr * 0.85;
    ctx.fillStyle = k % 2 === 0 ? '#DF5348' : '#96241E';
    ctx.beginPath();
    ctx.arc(kx, ky, s * 0.017, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive stitched black bead eye + white silk catchlight
  ctx.fillStyle = '#191C1F';
  ctx.beginPath();
  ctx.arc(-s * 0.04, -s * 0.01, s * 0.034, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-s * 0.05, -s * 0.02, s * 0.012, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. PHYSICAL TENSION FEEDBACK: Silk Puckering Creases, Unraveled Wing Stitches & Elastic Gold Thread!
  const anchorX = -s * 0.24 + featherPullShiftX;
  const anchorY = -s * 0.02 + featherPullShiftY;
  const tension = choreo.threadTension;
  const loose = choreo.threadLoose;
  const vib = choreo.threadVibration;
  const pucker = choreo.fabricPucker;
  const unravel = choreo.unraveledStitches;

  // 6a. Radiating silk tension creases & recessed needle puncture dimple at wing anchor
  if (pucker > 0.03) {
    ctx.save();
    // Recessed needle hole strained oval along the pull vector
    ctx.fillStyle = `rgba(42, 30, 14, ${0.42 * pucker})`;
    ctx.beginPath();
    ctx.ellipse(anchorX, anchorY, s * (0.018 + pucker * 0.014), s * 0.012, 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Fine radiating stress-fold highlights & valley shadows fanning out into the wing & silk
    for (let rIdx = 0; rIdx < 6; rIdx++) {
      const rayAng = -0.65 + rIdx * 0.34;
      const rayLen = s * (0.14 + (rIdx % 2) * 0.07) * pucker;
      const rx = anchorX + Math.cos(rayAng) * rayLen;
      const ry = anchorY + Math.sin(rayAng) * rayLen;
      // Highlight ridge
      ctx.strokeStyle = `rgba(255, 250, 232, ${0.34 * pucker})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(anchorX + Math.cos(rayAng) * s * 0.02, anchorY + Math.sin(rayAng) * s * 0.02);
      ctx.lineTo(rx, ry);
      ctx.stroke();
      // Adjacent crease shadow
      ctx.strokeStyle = `rgba(38, 62, 54, ${0.28 * pucker})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(anchorX + Math.cos(rayAng) * s * 0.02, anchorY + Math.sin(rayAng) * s * 0.02 + 2.0);
      ctx.lineTo(rx, ry + 2.4);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6b. 4 Adjacent Golden Couching Stitches Along Wing Ridge Lifting Askew Under Pull!
  ctx.save();
  for (let uIdx = 0; uIdx < 4; uIdx++) {
    const ux = anchorX + s * (0.055 + uIdx * 0.068);
    const uy = anchorY + s * (0.006 + uIdx * 0.012);
    const decay = 1 - uIdx * 0.22;
    const lift = unravel * decay;
    const pullShift = -lift * s * 0.032;
    const liftY = -lift * s * 0.028 + vib * decay * s * 0.01;

    // Tiny shadow under lifted stitch
    if (lift > 0.06) {
      ctx.strokeStyle = `rgba(22, 34, 28, ${0.35 * lift})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(ux, uy + 2.5);
      ctx.quadraticCurveTo(ux + pullShift * 0.6, uy + liftY * 0.2 + 4.0, ux + s * 0.05, uy + 2.8);
      ctx.stroke();
    }

    // Golden stitch loop bending toward tension vector
    ctx.strokeStyle = '#F2CE74';
    ctx.lineWidth = 2.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ux, uy);
    ctx.quadraticCurveTo(ux + s * 0.022 + pullShift, uy + liftY, ux + s * 0.052, uy + s * 0.008);
    ctx.stroke();
  }
  ctx.restore();

  // 6c. Physically Tensioned Metallic Gold Wing Thread:
  // - Under active tug (tension > 0): taut strained catenary directly to ghost's pinching hand
  // - On slip/release (loose > 0, tension low): elastic spring-twang vibrating curl lifted off silk
  // - During patFlat: pressed progressively flush with shimmering couching-lock glints
  const pullReachX = interactivePull?.active
    ? anchorX + interactivePull.offsetX
    : anchorX - s * (0.28 + Math.max(loose, tension) * 0.44);
  const pullReachY = interactivePull?.active
    ? anchorY + interactivePull.offsetY
    : anchorY - s * (0.08 + tension * 0.16 + loose * 0.10);

  // Subtle taut elastic micro-tremor during max pull + larger damped spring-twang after release
  const tautHum = tension * Math.sin(t * 52.0) * s * 0.0045;
  const twangDisp = vib * s * 0.052;
  const threadElevation = Math.max(tension * 0.9, loose * 0.85, interactivePull?.active ? 0.95 : 0);

  const traceGoldThread = (offsetX: number, offsetY: number) => {
    ctx.beginPath();
    ctx.moveTo(anchorX + offsetX, anchorY + offsetY);

    if (loose > 0.04 || tension > 0.04) {
      // Blend smoothly between taut strained line (tension = 1) and recoiled torsion S-coil (tension = 0, loose > 0)
      const slack = clamp01(loose * (1 - tension * 0.88));
      const midX = (anchorX + pullReachX) * 0.5;
      const midY = (anchorY + pullReachY) * 0.5;

      // Control points for taut elastic curve vs slack spring-recoil wave
      const c1x = anchorX - s * (0.14 + slack * 0.06);
      const c1y = anchorY - s * (0.04 * tension + 0.25 * slack) + tautHum + twangDisp;
      const c2x = midX + s * (0.02 + slack * 0.14);
      const c2y = midY + s * (0.03 * tension + 0.24 * slack) - tautHum - twangDisp * 0.75;

      ctx.bezierCurveTo(
        c1x + offsetX,
        c1y + offsetY,
        c2x + offsetX,
        c2y + offsetY,
        pullReachX + offsetX,
        pullReachY + twangDisp * 0.45 + offsetY,
      );

      // Recoiled torsion curl tail appears when slack/released (tightens straight when pulled taut!)
      if (slack > 0.08) {
        const curlR = s * 0.17 * slack;
        const tipX = pullReachX + offsetX;
        const tipY = pullReachY + twangDisp * 0.45 + offsetY;
        ctx.bezierCurveTo(
          tipX - curlR * 0.95,
          tipY - curlR * 0.95 + twangDisp * 0.5,
          tipX + curlR * 0.55,
          tipY - curlR * 1.35 - twangDisp * 0.4,
          tipX + curlR * 0.42,
          tipY - curlR * 0.48 + twangDisp * 0.3,
        );
      }
    } else {
      // Neatly couched flush along the crane wing
      ctx.quadraticCurveTo(
        anchorX + s * 0.16 + offsetX,
        anchorY - s * 0.055 + offsetY,
        anchorX + s * 0.34 + offsetX,
        anchorY + s * 0.04 + offsetY,
      );
    }
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Cast soft 3D elevation drop shadow onto the silk beneath the lifted gold thread!
  if (threadElevation > 0.05) {
    ctx.strokeStyle = `rgba(10, 24, 20, ${0.42 * threadElevation})`;
    ctx.lineWidth = 3.8;
    traceGoldThread(s * 0.015 * threadElevation, s * (0.025 + 0.042 * threadElevation));
    ctx.stroke();
  }

  // Dark bronze-gold braided thread underlay
  ctx.strokeStyle = '#7D581B';
  ctx.lineWidth = 4.6 - tension * 0.55; // Slight elastic Poisson thinning when stretched taut!
  traceGoldThread(0, 0);
  ctx.stroke();

  // Primary lustrous 24k metallic gold filament
  ctx.strokeStyle = tension > 0.5 ? '#FFF0B0' : '#F8DA80';
  ctx.lineWidth = 3.1 - tension * 0.35;
  ctx.shadowColor = `rgba(252, 224, 132, ${0.45 + tension * 0.4})`;
  ctx.shadowBlur = 5 + tension * 6;
  traceGoldThread(0, 0);
  ctx.stroke();

  // Twisted metallic highlight core
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255, 253, 236, 0.85)';
  ctx.lineWidth = 1.0;
  ctx.setLineDash([4.5, 3.2]);
  traceGoldThread(0, -0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle taut strain spark at the stressed anchor eye when tension peaks
  if (tension > 0.45) {
    const sparkA = (tension - 0.45) / 0.55;
    ctx.strokeStyle = `rgba(255, 246, 200, ${sparkA * 0.72})`;
    ctx.lineWidth = 1.4;
    for (let k = 0; k < 4; k++) {
      const ang = -2.2 + k * 0.55;
      const r1 = s * 0.032;
      const r2 = s * (0.068 + sparkA * 0.035);
      ctx.beginPath();
      ctx.moveTo(anchorX + Math.cos(ang) * r1, anchorY + Math.sin(ang) * r1);
      ctx.lineTo(anchorX + Math.cos(ang) * r2, anchorY + Math.sin(ang) * r2);
      ctx.stroke();
    }
  }

  // Soft golden silk press ripple when ghost pats the loose thread flat
  if (choreo.patFlat > 0.15) {
    ctx.strokeStyle = `rgba(255, 238, 178, ${choreo.patFlat * 0.85})`;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(anchorX - s * 0.14, anchorY - s * 0.05, s * (0.08 + choreo.patFlat * 0.13), 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Subtle golden pinch glint when hovering or actively pulling the 24k wing thread
  if (interactivePull?.active) {
    ctx.fillStyle = 'rgba(255, 248, 212, 0.92)';
    ctx.beginPath();
    ctx.arc(pullReachX, pullReachY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(252, 224, 132, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pullReachX, pullReachY, 11.5, 0, Math.PI * 2);
    ctx.stroke();
  } else if (interactivePull?.hovered) {
    ctx.strokeStyle = 'rgba(255, 240, 186, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(anchorX - s * 0.08, anchorY - s * 0.02, s * 0.14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  ctx.restore();

  return {
    anchorWorldX: cx + anchorX,
    anchorWorldY: cy + anchorY,
    pinchWorldX: cx + pullReachX,
    pinchWorldY: cy + pullReachY,
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function createEmbroideryScene(): SceneModule {
  let glScene: THREE.Scene | null = null;
  let glCamera: THREE.OrthographicCamera | null = null;
  let glMat: THREE.ShaderMaterial | null = null;
  let glQuad: THREE.Mesh | null = null;

  // Shared screen-space anchor coordinates written by Canvas2D render() for the WebGL silk shader
  let lastAnchorUvX = 0.6;
  let lastAnchorUvY = 0.46;
  let lastPullDirX = -1.0;
  let lastPullDirY = 0.15;

  // Lazy offscreen caches for heavy static embroidery textures (damask + 3 corner peonies)
  let cachedW = 0;
  let cachedH = 0;
  let damaskCache: HTMLCanvasElement | null = null;
  let peonyCaches: HTMLCanvasElement[] = [];

  const ensureCaches = (w: number, h: number) => {
    const iw = Math.max(1, Math.round(w));
    const ih = Math.max(1, Math.round(h));
    if (damaskCache && cachedW === iw && cachedH === ih && peonyCaches.length === 3) {
      return;
    }
    cachedW = iw;
    cachedH = ih;

    damaskCache = document.createElement('canvas');
    damaskCache.width = iw;
    damaskCache.height = ih;
    const dCtx = damaskCache.getContext('2d');
    if (dCtx) {
      drawSilkBrocadeDamask(dCtx, iw, ih);
      const tile = getMediumGrainTile('embroidery');
      const pat = dCtx.createPattern(tile, 'repeat');
      if (pat) {
        dCtx.globalAlpha = 0.28;
        dCtx.fillStyle = pat;
        dCtx.fillRect(0, 0, iw, ih);
        dCtx.globalAlpha = 1;
      }
    }

    const minDim = Math.min(iw, ih);
    const defs = [
      { r: minDim * 0.082, c1: '#C85E64', c2: '#EE9CA0' },
      { r: minDim * 0.072, c1: '#D98C62', c2: '#F7CAA2' },
      { r: minDim * 0.056, c1: '#C85E64', c2: '#F0A4A8' },
    ];
    peonyCaches = defs.map((def) => {
      const spriteHalf = Math.ceil(def.r * 1.45);
      const spriteSize = spriteHalf * 2;
      const c = document.createElement('canvas');
      c.width = spriteSize;
      c.height = spriteSize;
      const pCtx = c.getContext('2d');
      if (pCtx) {
        drawEmbroideredPeony(pCtx, spriteHalf, spriteHalf, def.r, def.c1, def.c2);
      }
      return c;
    });
  };

  const ensureWebGL = () => {
    if (glScene) return;
    glScene = new THREE.Scene();
    glCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);
    glMat = new THREE.ShaderMaterial({
      vertexShader: SILK_EMBROIDERY_VERTEX_SHADER,
      fragmentShader: SILK_EMBROIDERY_FRAGMENT_SHADER,
      uniforms: {
        uBaseTex: { value: null },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1440, 900) },
        uGhostUv: { value: new THREE.Vector2(0.5, 0.5) },
        uPullAnchorUv: { value: new THREE.Vector2(0.6, 0.46) },
        uPullDir: { value: new THREE.Vector2(-1, 0.15) },
        uFabricPucker: { value: 0 },
        uThreadTension: { value: 0 },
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
      ensureCaches(w, h);
      const baseChoreo = evaluateEmbroideryChoreography(eraLocalTime);
      const embInter = renderCtx.embroideryInteraction;
      const embFx = embInter ? evaluateEmbroideryEffects(embInter.state, embInter.nowMs) : null;
      const choreo = embFx
        ? {
            ...baseChoreo,
            threadTension: clamp01(Math.max(baseChoreo.threadTension, embFx.threadTensionBoost)),
            threadLoose: clamp01(Math.max(baseChoreo.threadLoose, embFx.threadLooseBoost)),
            threadVibration: baseChoreo.threadVibration + embFx.threadVibrationBoost,
            fabricPucker: clamp01(Math.max(baseChoreo.fabricPucker, embFx.fabricPuckerBoost)),
            unraveledStitches: clamp01(Math.max(baseChoreo.unraveledStitches, embFx.unravelBoost)),
            craneGlance: clamp01(Math.max(baseChoreo.craneGlance, embFx.craneGlanceBoost)),
            patFlat: clamp01(Math.max(baseChoreo.patFlat, embFx.patSparkleBoost)),
          }
        : baseChoreo;

      // 1. Luminous Celadon-Jade Silk Satin Backdrop with Cached Woven Damask Sheen
      const bg = ctx.createRadialGradient(w * 0.48, h * 0.44, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.82);
      bg.addColorStop(0, '#447970');
      bg.addColorStop(0.55, '#2C5650');
      bg.addColorStop(1, '#193531');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      if (damaskCache) {
        ctx.save();
        const shiftX = panelOffsetX * 0.35;
        ctx.translate(shiftX, 0);
        ctx.drawImage(damaskCache, 0, 0, w, h);
        if (shiftX > 0.5) {
          ctx.drawImage(damaskCache, -w, 0, w, h);
        } else if (shiftX < -0.5) {
          ctx.drawImage(damaskCache, w, 0, w, h);
        }
        ctx.restore();
      }

      // 2. Carved Rosewood Embroidery Hoop + Brass Clasp + Embroidered Peonies, Willow & Clouds (Layer 1)
      ctx.save();
      ctx.translate(panelOffsetX * 0.42, 0);

      const hoopCX = w * 0.52;
      const hoopCY = h * 0.49;
      const hoopR = Math.min(w * 0.45, h * 0.46);

      // Delicate embroidered corner willow fronds swaying softly (+ interactive silk breeze gust!)
      const willowSway = Math.sin(eraLocalTime * 1.4) + (embFx?.willowGust ?? 0) * 2.1;
      drawEmbroideredWillow(ctx, w * 0.25, h * 0.08, h * 0.3, willowSway);
      drawEmbroideredWillow(ctx, w * 0.31, h * 0.06, h * 0.24, willowSway * 0.85 + 0.2);

      // Auspicious Song/Ming couched-gold silk clouds
      drawSilkCloud(ctx, w * 0.28, h * 0.34, 50);
      drawSilkCloud(ctx, w * 0.77, h * 0.23, 56);
      drawSilkCloud(ctx, w * 0.24, h * 0.72, 46);

      // Lush interlocking-stitch corner peony blossoms & jade leaves framing the embroidery stage!
      const peonyDefs: ReadonlyArray<{ x: number; y: number; r: number }> = [
        { x: w * 0.14, y: h * 0.8, r: Math.min(w, h) * 0.082 },
        { x: w * 0.87, y: h * 0.76, r: Math.min(w, h) * 0.072 },
        { x: w * 0.84, y: h * 0.14, r: Math.min(w, h) * 0.056 },
      ];
      for (let pi = 0; pi < peonyDefs.length; pi++) {
        const pd = peonyDefs[pi];
        const pulse = embFx?.peonyPulses[pi] ?? 0;
        const sprite = peonyCaches[pi];
        if (sprite) {
          const scaleFactor = 1 + pulse * 0.12;
          const dw = sprite.width * scaleFactor;
          const dh = sprite.height * scaleFactor;
          ctx.drawImage(sprite, pd.x - dw * 0.5, pd.y - dh * 0.5, dw, dh);
        }

        // Satin petal shimmer & golden French-knot pollen burst on click!
        if (pulse > 0.02) {
          ctx.save();
          const aura = ctx.createRadialGradient(pd.x, pd.y, pd.r * 0.15, pd.x, pd.y, pd.r * 1.8);
          aura.addColorStop(0, `rgba(255, 240, 188, ${pulse * 0.45})`);
          aura.addColorStop(0.55, `rgba(244, 174, 178, ${pulse * 0.22})`);
          aura.addColorStop(1, 'rgba(255, 240, 188, 0)');
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(pd.x, pd.y, pd.r * 1.8, 0, Math.PI * 2);
          ctx.fill();

          for (let k = 0; k < 8; k++) {
            const ang = (k / 8) * Math.PI * 2 + pulse * 0.6;
            const dist = pd.r * (0.65 + (1 - pulse * 0.45) * 0.95);
            const sx = pd.x + Math.cos(ang) * dist;
            const sy = pd.y + Math.sin(ang) * dist - (1 - pulse) * 14;
            ctx.fillStyle = k % 2 === 0 ? `rgba(255, 232, 148, ${pulse * 0.92})` : `rgba(255, 206, 212, ${pulse * 0.85})`;
            ctx.beginPath();
            ctx.arc(sx, sy, 2.4 + (k % 2) * 1.1, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Carved rosewood embroidery hoop ring with specular bevel & top brass tension screw clasp!
      ctx.save();
      ctx.strokeStyle = 'rgba(10, 22, 18, 0.24)';
      ctx.lineWidth = 30;
      ctx.beginPath();
      ctx.arc(hoopCX, hoopCY, hoopR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#6B4024';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.arc(hoopCX, hoopCY, hoopR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#B88352';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(hoopCX, hoopCY, hoopR - 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#3E2210';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(hoopCX, hoopCY, hoopR + 8, 0, Math.PI * 2);
      ctx.stroke();

      // Authentic brass tension screw clasp at top apex of hoop
      const claspY = hoopCY - hoopR - 10;
      ctx.fillStyle = '#D4AF5A';
      ctx.strokeStyle = '#4B3314';
      ctx.lineWidth = 1.6;
      ctx.fillRect(hoopCX - 18, claspY - 10, 12, 18);
      ctx.strokeRect(hoopCX - 18, claspY - 10, 12, 18);
      ctx.fillRect(hoopCX + 6, claspY - 10, 12, 18);
      ctx.strokeRect(hoopCX + 6, claspY - 10, 12, 18);
      ctx.fillStyle = '#F5DC93';
      ctx.fillRect(hoopCX - 28, claspY - 4, 56, 6);
      ctx.strokeRect(hoopCX - 28, claspY - 4, 56, 6);
      ctx.restore();
      ctx.restore();

      // 3. Sculpted Interlocking-Stitch Auspicious Crane + Physically Tensioned Gold Thread (Layer 2)
      ctx.save();
      ctx.translate(panelOffsetX * 0.75, 0);
      const craneScale = Math.min(w, h) * 0.258;
      const { anchorWorldX, anchorWorldY, pinchWorldX, pinchWorldY } = drawEmbroideredCrane(
        ctx,
        w * 0.66,
        h * 0.54,
        craneScale,
        choreo,
        eraLocalTime,
        embFx
          ? {
              active: embFx.activeDrag,
              offsetX: embFx.dragOffsetX,
              offsetY: embFx.dragOffsetY,
              hovered: embInter?.state.hoveredTarget === 'thread',
            }
          : undefined,
      );
      ctx.restore();

      // Export exact screen-space UV of crane wing anchor & pull vector to the WebGL silk shader
      const screenAnchorX = anchorWorldX + panelOffsetX * 0.75;
      const screenAnchorY = anchorWorldY;
      const screenPinchX = pinchWorldX + panelOffsetX * 0.75;
      const screenPinchY = pinchWorldY;

      lastAnchorUvX = clamp01(screenAnchorX / Math.max(1, w));
      lastAnchorUvY = clamp01(1 - screenAnchorY / Math.max(1, h));
      const pdx = screenPinchX - screenAnchorX;
      const pdy = -(screenPinchY - screenAnchorY);
      const plen = Math.hypot(pdx, pdy) || 1;
      lastPullDirX = pdx / plen;
      lastPullDirY = pdy / plen;

      // 4. Hero White-Silk Interlocking-Stitched Little Ghost pinching, tugging & patting the gold thread!
      if (ghost.visibleInCorridor) {
        const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
        const ghostX = ghost.screenX * w;
        const ghostY = ghost.screenY * h;

        const activeInteract = Math.max(choreo.tugAmount, choreo.patFlat);
        // Track the exact thread pinch point when tugging, and move closer to the anchor when patting it flat!
        const patBlend = choreo.patFlat > 0.15 ? 0.55 : 0;
        const handTargetX = screenPinchX + (screenAnchorX - screenPinchX) * patBlend;
        const handTargetY = screenPinchY + (screenAnchorY - screenPinchY) * patBlend;

        const targetDx = Math.max(0.72, Math.min(1.25, (handTargetX - ghostX) / ghostR));
        const targetDy = Math.max(-0.55, Math.min(0.45, (handTargetY - ghostY) / ghostR));
        // Subtle elastic tug lean-back as ghost pulls against thread tension!
        const pullLean = -choreo.threadTension * 0.085;

        const silkGhost: GhostState =
          activeInteract > 0.02
            ? {
                ...ghost,
                tilt: ghost.tilt + pullLean,
                expression: choreo.patFlat > 0.2 ? 'delighted' : 'mischievous',
                lookX: 0.78,
                rightHand: {
                  ...ghost.rightHand,
                  dx: ghost.rightHand.dx + (targetDx - ghost.rightHand.dx) * activeInteract,
                  dy:
                    ghost.rightHand.dy +
                    (targetDy - ghost.rightHand.dy) * activeInteract +
                    Math.sin(eraLocalTime * 26) * choreo.patFlat * 0.15,
                  rotation: -0.38 * choreo.tugAmount + 0.34 * choreo.patFlat,
                },
              }
            : ghost;

        drawStyledGhost(ctx, ghostX, ghostY, silkGhost, {
          radius: ghostR,
          style: 'embroidery',
          time: eraLocalTime,
        });
      }

      // 5. Floating golden silk lint motes catching studio light
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const mx = ((Math.sin(i * 33.1) * 0.5 + 0.5) * w + eraLocalTime * 8) % w;
        const my = ((Math.cos(i * 19.7) * 0.5 + 0.5) * h + Math.sin(eraLocalTime * 1.5 + i) * 14 + h) % h;
        ctx.fillStyle = 'rgba(245, 220, 148, 0.34)';
        ctx.beginPath();
        ctx.arc(mx, my, 1.3 + (i % 3) * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 6. Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    renderWebGL(webglCtx: WebGLSceneRenderContext, ghost: GhostState): THREE.Texture | null {
      ensureWebGL();
      if (!glScene || !glCamera || !glMat) return null;

      webglCtx.renderCanvas2d();

      const baseChoreo = evaluateEmbroideryChoreography(webglCtx.eraLocalTime);
      const embFx = webglCtx.embroideryInteraction
        ? evaluateEmbroideryEffects(
            webglCtx.embroideryInteraction.state,
            webglCtx.embroideryInteraction.nowMs,
          )
        : null;
      glMat.uniforms.uBaseTex.value = webglCtx.canvas2dTexture;
      glMat.uniforms.uTime.value = webglCtx.eraLocalTime;
      glMat.uniforms.uResolution.value.set(webglCtx.target.width, webglCtx.target.height);
      glMat.uniforms.uGhostUv.value.set(ghost.screenX, 1.0 - ghost.screenY);
      glMat.uniforms.uPullAnchorUv.value.set(lastAnchorUvX, lastAnchorUvY);
      glMat.uniforms.uPullDir.value.set(lastPullDirX, lastPullDirY);
      glMat.uniforms.uFabricPucker.value = clamp01(
        Math.max(baseChoreo.fabricPucker, embFx?.fabricPuckerBoost ?? 0),
      );
      glMat.uniforms.uThreadTension.value = clamp01(
        Math.max(baseChoreo.threadTension, embFx?.threadTensionBoost ?? 0),
      );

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
      damaskCache = null;
      peonyCaches = [];
      cachedW = 0;
      cachedH = 0;
    },
  };
}
