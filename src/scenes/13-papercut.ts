import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluatePapercutChoreography } from './stage3Choreography';
import {
  computePapercutParallax,
  createInitialPapercutState,
  evaluatePapercutTransients,
} from './papercutInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const DEFAULT_PAPERCUT_INTERACTION = createInitialPapercutState();

const era = ERAS.find((e) => e.slug === 'papercut')!;

/**
 * Draws a thick cotton-paper cutout hill ridge casting a rich soft directional shadow onto layers behind it,
 * plus an optional warm backlit lightbox edge glow along the crest.
 */
function drawPaperMountainLayer(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseY: number,
  peaks: [number, number][],
  fillTop: string,
  fillBottom: string,
  shadowDepth: number,
  backlightGlow = 0,
): void {
  ctx.save();
  ctx.shadowColor = 'rgba(54, 38, 26, 0.34)';
  ctx.shadowBlur = shadowDepth * 1.65;
  ctx.shadowOffsetX = shadowDepth * 0.42;
  ctx.shadowOffsetY = -shadowDepth * 0.36;

  const grad = ctx.createLinearGradient(0, baseY - h * 0.32, 0, h);
  grad.addColorStop(0, fillTop);
  grad.addColorStop(1, fillBottom);
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(-w * 0.25, h + 40);
  ctx.lineTo(-w * 0.25, baseY);
  for (let i = 0; i < peaks.length; i++) {
    const [px, py] = peaks[i];
    const prevX = i === 0 ? -w * 0.25 : peaks[i - 1][0];
    const prevY = i === 0 ? baseY : peaks[i - 1][1];
    const midX = (prevX + px) * 0.5;
    ctx.bezierCurveTo(midX, prevY, midX, py, px, py);
  }
  ctx.lineTo(w * 1.25, baseY + 20);
  ctx.lineTo(w * 1.25, h + 40);
  ctx.closePath();
  ctx.fill();

  // Crisp cream cut-paper thickness edge highlight + subtle warm lightbox rim glow along ridge crest
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle =
    backlightGlow > 0.1
      ? `rgba(255, 244, 214, ${0.56 + backlightGlow * 0.36})`
      : 'rgba(255, 250, 242, 0.55)';
  ctx.lineWidth = 1.8 + backlightGlow * 0.6;
  ctx.stroke();
  ctx.restore();
}

/** Draws a handcrafted multi-tier cut-paper pine tree silhouette with crisp cream paper rim. */
function drawPaperPine(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(48, 34, 24, 0.28)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = color;

  const s = scale;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.65);
  ctx.lineTo(s * 0.42, -s * 0.92);
  ctx.lineTo(s * 0.2, -s * 0.92);
  ctx.lineTo(s * 0.58, -s * 0.32);
  ctx.lineTo(s * 0.26, -s * 0.32);
  ctx.lineTo(s * 0.72, s * 0.34);
  ctx.lineTo(-s * 0.72, s * 0.34);
  ctx.lineTo(-s * 0.26, -s * 0.32);
  ctx.lineTo(-s * 0.58, -s * 0.32);
  ctx.lineTo(-s * 0.2, -s * 0.92);
  ctx.lineTo(-s * 0.42, -s * 0.92);
  ctx.closePath();
  ctx.fill();

  // Subtle folded-paper center ridge highlight
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = 'rgba(255, 250, 242, 0.14)';
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.65);
  ctx.lineTo(s * 0.42, -s * 0.92);
  ctx.lineTo(s * 0.2, -s * 0.92);
  ctx.lineTo(s * 0.58, -s * 0.32);
  ctx.lineTo(s * 0.26, -s * 0.32);
  ctx.lineTo(s * 0.72, s * 0.34);
  ctx.lineTo(0, s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draws a miniature cut-paper Dutch/alpine windmill on the far sage peak with gently turning paper sails. */
function drawPaperWindmill(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  glow: number,
): void {
  const s = scale;
  ctx.save();
  ctx.translate(x, y);

  ctx.shadowColor = 'rgba(48, 34, 24, 0.26)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;

  // Tapered cut-paper tower body
  ctx.fillStyle = '#97A899';
  ctx.beginPath();
  ctx.moveTo(-s * 0.26, 0);
  ctx.lineTo(-s * 0.16, -s * 0.95);
  ctx.lineTo(s * 0.16, -s * 0.95);
  ctx.lineTo(s * 0.26, 0);
  ctx.closePath();
  ctx.fill();

  // Conical paper cap
  ctx.fillStyle = '#7D8E80';
  ctx.beginPath();
  ctx.moveTo(-s * 0.22, -s * 0.94);
  ctx.lineTo(0, -s * 1.24);
  ctx.lineTo(s * 0.22, -s * 0.94);
  ctx.closePath();
  ctx.fill();

  // Tiny glowing cutout attic window
  ctx.shadowBlur = 0;
  ctx.fillStyle = `rgba(255, 224, 148, ${0.35 + glow * 0.65})`;
  ctx.beginPath();
  ctx.arc(0, -s * 0.52, s * 0.065, Math.PI, 0);
  ctx.lineTo(s * 0.065, -s * 0.34);
  ctx.lineTo(-s * 0.065, -s * 0.34);
  ctx.closePath();
  ctx.fill();

  // 4 rotating slatted cut-paper windmill sails
  ctx.save();
  ctx.translate(0, -s * 0.9);
  ctx.rotate(angle);
  ctx.strokeStyle = '#ECE2D2';
  ctx.fillStyle = 'rgba(246, 238, 224, 0.86)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI * 0.5);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -s * 0.84);
    ctx.stroke();
    ctx.fillRect(s * 0.03, -s * 0.8, s * 0.16, s * 0.54);
    ctx.strokeStyle = 'rgba(130, 146, 132, 0.55)';
    ctx.lineWidth = 0.9;
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.moveTo(s * 0.03, -s * (0.26 + r * 0.14));
      ctx.lineTo(s * 0.19, -s * (0.26 + r * 0.14));
      ctx.stroke();
    }
    ctx.strokeStyle = '#ECE2D2';
    ctx.lineWidth = 1.6;
  }
  ctx.fillStyle = '#E6B96E';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/**
 * Draws a miniature handcrafted cut-paper storybook village (3 cottages, belltower & arched stone bridge)
 * perched along the midground terracotta ridge whose cutout windows glow warmly when the star-cord is pulled!
 */
function drawPaperVillage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  glow: number,
): void {
  const s = scale;
  ctx.save();
  ctx.translate(x, y);

  ctx.shadowColor = 'rgba(54, 36, 24, 0.28)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;

  const drawCottage = (
    cx: number,
    cy: number,
    cw: number,
    ch: number,
    roofH: number,
    bodyCol: string,
    roofCol: string,
    winRows: number,
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    // Body
    ctx.fillStyle = bodyCol;
    ctx.fillRect(-cw * 0.5, -ch, cw, ch);
    // Pitched cut-paper roof
    ctx.fillStyle = roofCol;
    ctx.beginPath();
    ctx.moveTo(-cw * 0.62, -ch);
    ctx.lineTo(0, -ch - roofH);
    ctx.lineTo(cw * 0.62, -ch);
    ctx.closePath();
    ctx.fill();
    // Little chimney
    ctx.fillRect(cw * 0.16, -ch - roofH * 0.78, cw * 0.16, roofH * 0.55);

    // Cutout glowing shadowbox windows
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    if (glow > 0.25) {
      ctx.shadowColor = `rgba(255, 214, 122, ${glow * 0.85})`;
      ctx.shadowBlur = 10 * glow;
    }
    ctx.fillStyle = `rgba(255, 232, 158, ${0.28 + glow * 0.72})`;
    const winW = cw * 0.22;
    const winH = ch * 0.22;
    for (let r = 0; r < winRows; r++) {
      const wy = -ch + ch * (0.24 + r * 0.34);
      ctx.fillRect(-cw * 0.28, wy, winW, winH);
      ctx.fillRect(cw * 0.06, wy, winW, winH);
    }
    // Warm arched doorway
    ctx.beginPath();
    ctx.arc(0, -ch * 0.18, cw * 0.11, Math.PI, 0);
    ctx.lineTo(cw * 0.11, 0);
    ctx.lineTo(-cw * 0.11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Left cozy cottage
  drawCottage(-s * 0.72, s * 0.06, s * 0.44, s * 0.46, s * 0.28, '#DFB8A7', '#B97E6D', 1);
  // Center slender storybook belltower
  drawCottage(-s * 0.12, -s * 0.04, s * 0.34, s * 0.76, s * 0.38, '#E6C2B1', '#AE7362', 2);
  // Right gabled chalet
  drawCottage(s * 0.48, s * 0.08, s * 0.5, s * 0.44, s * 0.3, '#D7AB9A', '#B67B6B', 1);

  // Miniature cut-paper arched bridge tucked beside the left cottage
  ctx.save();
  ctx.translate(-s * 1.28, s * 0.18);
  ctx.fillStyle = '#CFA18F';
  ctx.beginPath();
  ctx.moveTo(-s * 0.34, 0);
  ctx.lineTo(-s * 0.34, -s * 0.14);
  ctx.quadraticCurveTo(0, -s * 0.28, s * 0.34, -s * 0.14);
  ctx.lineTo(s * 0.34, 0);
  ctx.lineTo(s * 0.18, 0);
  ctx.arc(0, 0, s * 0.18, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/** Draws a graceful cut-paper forest stag silhouette standing along the terracotta ridge. */
function drawPaperDeer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
): void {
  const s = scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.shadowColor = 'rgba(54, 36, 24, 0.28)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#B88373';
  ctx.strokeStyle = '#B88373';
  ctx.lineCap = 'round';

  // Slender torso & legs
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.44, s * 0.34, s * 0.16, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = Math.max(2.2, s * 0.075);
  ctx.beginPath();
  ctx.moveTo(-s * 0.22, -s * 0.36);
  ctx.lineTo(-s * 0.26, 0);
  ctx.moveTo(-s * 0.1, -s * 0.36);
  ctx.lineTo(-s * 0.06, 0);
  ctx.moveTo(s * 0.2, -s * 0.36);
  ctx.lineTo(s * 0.24, 0);
  ctx.moveTo(s * 0.1, -s * 0.36);
  ctx.lineTo(s * 0.12, -s * 0.02);
  ctx.stroke();

  // Graceful neck & alert head looking right toward the village
  ctx.beginPath();
  ctx.moveTo(s * 0.22, -s * 0.46);
  ctx.lineTo(s * 0.38, -s * 0.84);
  ctx.lineTo(s * 0.56, -s * 0.8);
  ctx.lineTo(s * 0.36, -s * 0.68);
  ctx.lineTo(s * 0.14, -s * 0.38);
  ctx.closePath();
  ctx.fill();

  // Delicate branching cut-paper antlers
  ctx.lineWidth = Math.max(1.4, s * 0.042);
  ctx.beginPath();
  ctx.moveTo(s * 0.36, -s * 0.84);
  ctx.lineTo(s * 0.28, -s * 1.12);
  ctx.moveTo(s * 0.32, -s * 0.98);
  ctx.lineTo(s * 0.42, -s * 1.08);
  ctx.moveTo(s * 0.4, -s * 0.84);
  ctx.lineTo(s * 0.48, -s * 1.1);
  ctx.stroke();
  ctx.restore();
}

/** Draws a crisp folded-paper origami crane (折纸千纸鹤) with flapping geometric wings. */
function drawOrigamiCrane(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  flapPhase: number,
  alpha: number,
): void {
  if (alpha <= 0.02) return;
  const s = scale;
  const wingLift = Math.sin(flapPhase) * s * 0.44;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(-0.18 + Math.cos(flapPhase) * 0.08);

  ctx.shadowColor = 'rgba(54, 38, 26, 0.24)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 5;

  // Back wing facet (warm parchment shade)
  ctx.fillStyle = '#E8D9C3';
  ctx.beginPath();
  ctx.moveTo(-s * 0.15, 0);
  ctx.lineTo(-s * 0.32, -s * 0.46 - wingLift * 0.7);
  ctx.lineTo(s * 0.28, -s * 0.06);
  ctx.closePath();
  ctx.fill();

  // Main folded paper body + slender neck & tail
  ctx.fillStyle = '#FDF8F0';
  ctx.beginPath();
  ctx.moveTo(-s * 0.62, -s * 0.12); // beak tip
  ctx.lineTo(-s * 0.26, -s * 0.02);
  ctx.lineTo(s * 0.24, s * 0.14);
  ctx.lineTo(s * 0.68, -s * 0.26); // lifted origami tail tip
  ctx.lineTo(s * 0.22, -s * 0.02);
  ctx.lineTo(-s * 0.32, -s * 0.18);
  ctx.closePath();
  ctx.fill();

  // Front crisp diamond wing facet
  ctx.fillStyle = '#F7EFE1';
  ctx.strokeStyle = 'rgba(214, 188, 146, 0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-s * 0.14, s * 0.02);
  ctx.lineTo(s * 0.08, -s * 0.56 - wingLift);
  ctx.lineTo(s * 0.34, s * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the hanging cut-paper filigree crescent moon + golden star mobile suspended on cotton threads.
 */
function drawHangingMoonMobile(
  ctx: CanvasRenderingContext2D,
  moonX: number,
  moonY: number,
  swayPx: number,
  glow: number,
  t: number,
): void {
  ctx.save();
  // Fine stitched cotton suspension thread
  ctx.strokeStyle = 'rgba(138, 114, 86, 0.46)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(moonX, 0);
  ctx.lineTo(moonX + swayPx, moonY - 50);
  ctx.stroke();

  ctx.save();
  ctx.translate(moonX + swayPx, moonY);
  ctx.rotate(swayPx * 0.008);

  // Warm illuminated lightbox aura around the crescent moon when star-cord is pulled!
  if (glow > 0.15) {
    const aura = ctx.createRadialGradient(0, 0, 12, 0, 0, 92);
    aura.addColorStop(0, `rgba(255, 224, 142, ${glow * 0.52})`);
    aura.addColorStop(1, 'rgba(255, 224, 142, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.fill();
  }

  // Outer filigree cut-paper ring halo
  ctx.shadowColor = 'rgba(68, 48, 30, 0.28)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 8;

  ctx.strokeStyle = '#E9C178';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();

  // Hand-cut sculpted crescent moon silhouette
  ctx.fillStyle = glow > 0.5 ? '#F5CE7E' : '#E6B96E';
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0.35, Math.PI * 2 - 0.35, false);
  ctx.arc(16, -4, 33, Math.PI * 2 - 0.52, 0.52, true);
  ctx.closePath();
  ctx.fill();

  // Tiny hanging star dangle inside the crescent hollow!
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(148, 116, 76, 0.48)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(14, -32);
  ctx.lineTo(14 + Math.sin(t * 2.4) * 3, -6);
  ctx.stroke();

  ctx.fillStyle = '#FFF0BE';
  const sx = 14 + Math.sin(t * 2.4) * 3;
  const sy = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 9 : 3.6;
    if (i === 0) ctx.moveTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
    else ctx.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

/**
 * Draws the interactive hanging golden star-lantern pull-cord switch that the Little Ghost grabs and tugs
 * to illuminate the entire papercut shadowbox diorama!
 */
function drawInteractiveStarPullCord(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  restStarY: number,
  pullAmount: number,
  sway: number,
  glow: number,
): { starX: number; starY: number } {
  const starX = x + sway * 14 * (1 - pullAmount * 0.72);
  const starY = restStarY + pullAmount * 36;

  ctx.save();
  // Cotton pull cord with gentle catenary curve when swinging
  ctx.strokeStyle = 'rgba(130, 102, 72, 0.62)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.quadraticCurveTo((x + starX) * 0.5 + sway * 6, (topY + starY) * 0.5, starX, starY - 14);
  ctx.stroke();

  // Warm backlit star-switch glow when illuminated or hovered
  if (glow > 0.25) {
    const rg = ctx.createRadialGradient(starX, starY, 3, starX, starY, 44);
    rg.addColorStop(0, `rgba(255, 228, 148, ${glow * 0.65})`);
    rg.addColorStop(1, 'rgba(255, 228, 148, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(starX, starY, 44, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hand-cut layered golden 5-point paper star handle
  ctx.save();
  ctx.translate(starX, starY);
  ctx.rotate(sway * 0.22);
  ctx.shadowColor = 'rgba(54, 38, 24, 0.30)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetX = 4;
  ctx.shadowOffsetY = 5;

  ctx.fillStyle = glow > 0.5 ? '#F7D47A' : '#E5B869';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI * 0.5;
    const rr = i % 2 === 0 ? 18 : 8.2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 250, 236, 0.88)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Inner cutout star core
  ctx.shadowBlur = 0;
  ctx.fillStyle = glow > 0.5 ? '#FFF9DF' : '#F4E3BC';
  ctx.beginPath();
  ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
  ctx.fill();

  // Cute crimson-terracotta paper tassel dangling below the star handle
  ctx.fillStyle = '#C97F6E';
  ctx.beginPath();
  ctx.moveTo(-4, 15);
  ctx.lineTo(4, 15);
  ctx.lineTo(7, 30);
  ctx.lineTo(0, 27);
  ctx.lineTo(-7, 30);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
  return { starX, starY };
}

/**
 * Draws the layered foreground thick cotton-paper cloud whose lower-left corner
 * physically curls & lifts back when the Little Ghost peeks out from behind it!
 */
function drawInteractivePaperCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  cornerLift: number,
  flutter = 0,
): void {
  const s = scale;
  const effLift = Math.max(0, cornerLift + flutter);

  ctx.save();
  ctx.translate(cx, cy);

  // Rotate & tilt upward from right anchor as the ghost lifts the cloud's left corner!
  ctx.rotate(effLift * 0.19);
  ctx.translate(effLift * s * 0.22, -effLift * s * 0.30);

  // Back secondary offset paper cloud puff for unmistakable multi-layer cut-paper depth
  ctx.save();
  ctx.translate(s * 0.10, -s * 0.08);
  ctx.shadowColor = 'rgba(54, 38, 26, 0.26)';
  ctx.shadowBlur = 16 + effLift * 10;
  ctx.shadowOffsetX = 8 + effLift * 6;
  ctx.shadowOffsetY = 10 + effLift * 8;
  ctx.fillStyle = '#E9DAC6';
  ctx.beginPath();
  ctx.moveTo(-s * 1.02, s * 0.24);
  ctx.bezierCurveTo(-s * 1.12, -s * 0.18, -s * 0.62, -s * 0.44, -s * 0.32, -s * 0.24);
  ctx.bezierCurveTo(-s * 0.16, -s * 0.68, s * 0.46, -s * 0.64, s * 0.62, -s * 0.20);
  ctx.bezierCurveTo(s * 1.02, -s * 0.32, s * 1.24, 0, s * 1.08, s * 0.24);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Front primary thick cotton-paper cloud silhouette casting deep soft shadow onto ghost & mountains!
  ctx.save();
  ctx.shadowColor = 'rgba(54, 38, 26, 0.38)';
  ctx.shadowBlur = 22 + effLift * 16;
  ctx.shadowOffsetX = 10 + effLift * 10;
  ctx.shadowOffsetY = 14 + effLift * 12;

  const cloudGrad = ctx.createLinearGradient(-s, -s * 0.5, s, s * 0.5);
  cloudGrad.addColorStop(0, '#FFFDF9');
  cloudGrad.addColorStop(0.68, '#F4EAE0');
  cloudGrad.addColorStop(1, '#E3D3BE');
  ctx.fillStyle = cloudGrad;

  ctx.beginPath();
  ctx.moveTo(-s * 1.15, s * 0.28);
  ctx.bezierCurveTo(-s * 1.24, -s * 0.18, -s * 0.74, -s * 0.42, -s * 0.42, -s * 0.24);
  ctx.bezierCurveTo(-s * 0.24, -s * 0.66, s * 0.42, -s * 0.64, s * 0.56, -s * 0.2);
  ctx.bezierCurveTo(s * 0.98, -s * 0.34, s * 1.26, -s * 0.02, s * 1.12, s * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Crisp bright paper cut bevel edge + delicate inner blind-embossed stitching contour
  ctx.strokeStyle = 'rgba(255, 253, 249, 0.94)';
  ctx.lineWidth = 2.1;
  ctx.stroke();

  ctx.save();
  ctx.scale(0.92, 0.88);
  ctx.strokeStyle = 'rgba(186, 166, 144, 0.42)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 4]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Tactile curled-up underside paper flap crease right where the ghost's hand lifts the corner!
  if (effLift > 0.06) {
    ctx.save();
    ctx.shadowColor = 'rgba(54, 38, 26, 0.26)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 3;
    ctx.shadowOffsetY = 4;
    const flapGrad = ctx.createLinearGradient(-s * 1.12, s * 0.26, -s * 0.68, s * 0.04);
    flapGrad.addColorStop(0, '#DFCEB8');
    flapGrad.addColorStop(1, '#F8F0E5');
    ctx.fillStyle = flapGrad;
    ctx.beginPath();
    ctx.moveTo(-s * 1.13, s * 0.27);
    ctx.quadraticCurveTo(
      -s * (0.86 - effLift * 0.06),
      s * (0.04 - effLift * 0.16),
      -s * 0.58,
      s * 0.27,
    );
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 252, 246, 0.85)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a sculpted 2-tier layered cotton-paper shadowbox proscenium frame with overhanging cut-paper
 * botanical foliage tucked neatly into the upper-right and outer corners.
 */
function drawShadowboxProsceniumFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sway: number,
): void {
  // Helper to draw a cut-paper hanging leafy vine sprig
  const drawPaperSprig = (
    originX: number,
    originY: number,
    dirX: number,
    length: number,
    color: string,
    phase: number,
  ) => {
    ctx.save();
    ctx.translate(originX, originY);
    ctx.rotate(Math.sin(phase) * 0.04 + sway * 0.03);
    ctx.shadowColor = 'rgba(48, 34, 24, 0.26)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 6;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dirX * length * 0.35, length * 0.52, dirX * length * 0.18, length);
    ctx.stroke();
    for (let i = 1; i <= 5; i++) {
      const u = i / 6;
      const lx = dirX * length * (0.28 * Math.sin(u * Math.PI) + 0.16 * u);
      const ly = length * u;
      const side = i % 2 === 0 ? 1 : -1;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(side * 0.65 + dirX * 0.25);
      ctx.beginPath();
      ctx.ellipse(side * 10, 0, 12, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  // Delicate botanical cut-paper sprigs framing upper-right & mid-right corners (clear of top-left stamp!)
  drawPaperSprig(w - 58, 12, -1, Math.min(h * 0.26, 170), '#B8C4B6', 0.4);
  drawPaperSprig(w - 118, 10, -1, Math.min(h * 0.17, 115), '#D8C5B0', 1.7);
  drawPaperSprig(w * 0.36, 10, 1, Math.min(h * 0.14, 96), '#C5CFC2', 2.4);

  // Inner recessed warm parchment shadowbox mat (tier 1)
  ctx.save();
  ctx.fillStyle = '#ECE1D2';
  ctx.shadowColor = 'rgba(48, 34, 24, 0.28)';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.rect(-10, -10, w + 20, h + 20);
  // Inner arched theater window cutout (even-odd fill!)
  const m = 22;
  const r = 34;
  ctx.moveTo(m + r, m);
  ctx.lineTo(w - m - r, m);
  ctx.quadraticCurveTo(w - m, m, w - m, m + r);
  ctx.lineTo(w - m, h - m - r);
  ctx.quadraticCurveTo(w - m, h - m, w - m - r, h - m);
  ctx.lineTo(m + r, h - m);
  ctx.quadraticCurveTo(m, h - m, m, h - m - r);
  ctx.lineTo(m, m + r);
  ctx.quadraticCurveTo(m, m, m + r, m);
  ctx.closePath();
  ctx.fill('evenodd');
  ctx.restore();

  // Outer crisp cream-linen shadowbox bezel (tier 2)
  ctx.save();
  ctx.strokeStyle = '#F7F1E8';
  ctx.lineWidth = 22;
  ctx.shadowColor = 'rgba(48, 34, 24, 0.24)';
  ctx.shadowBlur = 14;
  ctx.strokeRect(0, 0, w, h);
  ctx.restore();
}

export function createPapercutScene(): SceneModule {
  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, papercutInteraction } = renderCtx;
      const interaction = papercutInteraction?.state ?? DEFAULT_PAPERCUT_INTERACTION;
      const nowMs = papercutInteraction?.nowMs ?? 0;
      const tr = papercutInteraction
        ? evaluatePapercutTransients(interaction, nowMs)
        : evaluatePapercutTransients(DEFAULT_PAPERCUT_INTERACTION, 0);
      const parallax = computePapercutParallax(interaction);

      const choreo = evaluatePapercutChoreography(eraLocalTime);
      const glow =
        interaction.lampOverride !== null
          ? interaction.lampOverride
            ? 1.0
            : 0.08
          : choreo.lightboxGlow;
      const effCordPull = Math.min(1.2, choreo.cordPull + tr.cordPullBoost);
      const effCordSway = choreo.cordSway + tr.cordSwayBoost;
      const effCloudLift = Math.min(1.15, choreo.cloudCornerLift + tr.cloudLiftBoost);
      const effBirdHop = Math.min(1.25, choreo.birdHop + tr.birdHopBoost);

      // 1. Layer 0: Warm Sunlit -> Golden Backlit Cotton-Paper Shadowbox Sky Backdrop
      const sky = ctx.createRadialGradient(
        w * 0.62,
        h * 0.34,
        24,
        w * 0.55,
        h * 0.46,
        Math.max(w, h) * 0.85,
      );
      sky.addColorStop(0, glow > 0.5 ? '#FFF7DF' : '#F7EFE2');
      sky.addColorStop(0.48, glow > 0.5 ? '#F5E3C2' : '#E9DBCA');
      sky.addColorStop(1, '#CEBBA8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Warm backlit amber shadowbox wash radiating upward from behind the paper hills!
      if (glow > 0.08) {
        const valleyGlow = ctx.createRadialGradient(
          w * 0.56,
          h * 0.56,
          20,
          w * 0.56,
          h * 0.54,
          Math.max(w, h) * 0.58,
        );
        valleyGlow.addColorStop(0, `rgba(255, 222, 146, ${glow * 0.52})`);
        valleyGlow.addColorStop(0.55, `rgba(255, 210, 130, ${glow * 0.22})`);
        valleyGlow.addColorStop(1, 'rgba(255, 210, 130, 0)');
        ctx.fillStyle = valleyGlow;
        ctx.fillRect(0, 0, w, h);
      }

      const tile = getMediumGrainTile('papercut');
      const pat = ctx.createPattern(tile, 'repeat');
      if (pat) {
        ctx.save();
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // 2. Layer 1: Hanging Filigree Crescent Moon & Flanking Paper Stars Mobile
      ctx.save();
      ctx.translate(panelOffsetX * 0.24 + parallax.px * 4, parallax.py * 3);
      drawHangingMoonMobile(
        ctx,
        w * 0.77,
        h * 0.22,
        (effCordSway + tr.moonSwayBoost) * 10,
        Math.max(glow, interaction.hoveredTarget === 'moon' ? 0.65 : 0),
        eraLocalTime,
      );

      for (const [sx, sy, sr, ph] of [
        [w * 0.63, h * 0.16, 15, 0.7],
        [w * 0.87, h * 0.29, 12, 2.1],
      ]) {
        const sSway = Math.sin(eraLocalTime * 1.7 + ph) * 4 + (effCordSway + tr.moonSwayBoost) * 5;
        ctx.strokeStyle = 'rgba(138, 114, 86, 0.38)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx + sSway, sy - sr);
        ctx.stroke();

        ctx.save();
        ctx.translate(sx + sSway, sy);
        ctx.shadowColor = 'rgba(68, 48, 30, 0.24)';
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 4;
        ctx.shadowOffsetY = 5;
        ctx.fillStyle = glow > 0.5 ? '#FAE09B' : '#F2CE84';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 - Math.PI * 0.5;
          const rr = i % 2 === 0 ? sr : sr * 0.45;
          if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // 3. Layer 2: Far Soft Sage-Green Scalloped Paper Mountain Ridge + Turning Paper Windmill
      ctx.save();
      ctx.translate(panelOffsetX * 0.35 + parallax.px * 7, parallax.py * 4);
      drawPaperMountainLayer(
        ctx,
        w,
        h,
        h * 0.54,
        [
          [w * 0.16, h * 0.41],
          [w * 0.38, h * 0.52],
          [w * 0.64, h * 0.38],
          [w * 0.88, h * 0.48],
        ],
        '#B4C2B4',
        '#8E9E90',
        14,
        glow,
      );
      drawPaperWindmill(
        ctx,
        w * 0.17,
        h * 0.42,
        Math.min(w, h) * 0.088,
        eraLocalTime * (0.75 + glow * 0.45) + tr.windmillAngleBoost,
        Math.max(glow, interaction.hoveredTarget === 'windmill' ? 0.72 : 0),
      );
      drawPaperPine(ctx, w * 0.11, h * 0.44, 22, '#8A9B8D');
      drawPaperPine(ctx, w * 0.63, h * 0.39, 28, '#859688');
      drawPaperPine(ctx, w * 0.68, h * 0.41, 21, '#8F9F91');
      ctx.restore();

      // 4. Layer 2.5: Flock of Delicate Origami Paper Cranes lifting out of the illuminated valley!
      if (choreo.origamiRise > 0.02 || tr.activeFlocks.length > 0) {
        ctx.save();
        ctx.translate(panelOffsetX * 0.45 + parallax.px * 10, parallax.py * 5);
        const baseCranes: Array<{
          startX: number;
          startY: number;
          dx: number;
          dy: number;
          scale: number;
          phase: number;
          delay: number;
        }> = [
          { startX: w * 0.64, startY: h * 0.50, dx: -w * 0.28, dy: -h * 0.28, scale: 26, phase: 0.2, delay: 0 },
          { startX: w * 0.70, startY: h * 0.48, dx: -w * 0.22, dy: -h * 0.24, scale: 21, phase: 1.8, delay: 0.14 },
          { startX: w * 0.59, startY: h * 0.53, dx: -w * 0.18, dy: -h * 0.20, scale: 18, phase: 3.1, delay: 0.26 },
        ];
        if (choreo.origamiRise > 0.02) {
          for (const c of baseCranes) {
            const prog = Math.max(0, Math.min(1, (choreo.origamiRise - c.delay) / (1 - c.delay)));
            if (prog <= 0.01) continue;
            const ease = 1 - Math.pow(1 - prog, 2.2);
            const cx = c.startX + c.dx * ease;
            const cy = c.startY + c.dy * ease - Math.sin(prog * Math.PI) * 26;
            const alpha = Math.min(1, prog * 3.2) * (1 - Math.max(0, (prog - 0.85) / 0.15) * 0.45);
            drawOrigamiCrane(ctx, cx, cy, c.scale, eraLocalTime * 9.5 + c.phase, alpha);
          }
        }
        // User-triggered origami crane flocks launched by pulling the golden star switch!
        for (const flock of tr.activeFlocks) {
          for (let i = 0; i < baseCranes.length; i++) {
            const c = baseCranes[i];
            const prog = Math.max(0, Math.min(1, (flock.progress - c.delay * 0.75) / (1 - c.delay * 0.75)));
            if (prog <= 0.01) continue;
            const ease = 1 - Math.pow(1 - prog, 2.1);
            const seedShiftX = Math.sin(flock.seed + i * 2.1) * 26;
            const seedShiftY = Math.cos(flock.seed + i * 1.7) * 14;
            const cx = c.startX + seedShiftX + c.dx * 1.15 * ease;
            const cy = c.startY + seedShiftY + c.dy * 1.15 * ease - Math.sin(prog * Math.PI) * 30;
            const alpha = Math.min(1, prog * 4.0) * (1 - Math.max(0, (prog - 0.78) / 0.22));
            drawOrigamiCrane(ctx, cx, cy, c.scale, prog * 24 + c.phase + flock.seed, alpha);
          }
        }
        ctx.restore();
      }

      // 5. Layer 3: Midground Warm Terracotta-Blush Ridge + Miniature Illuminated Village & Forest Stag!
      ctx.save();
      ctx.translate(panelOffsetX * 0.56 + parallax.px * 13, parallax.py * 7);
      drawPaperMountainLayer(
        ctx,
        w,
        h,
        h * 0.65,
        [
          [w * 0.18, h * 0.56],
          [w * 0.45, h * 0.67],
          [w * 0.74, h * 0.52],
          [w * 0.96, h * 0.63],
        ],
        '#D8AE9E',
        '#BA8777',
        16,
        glow,
      );
      drawPaperDeer(ctx, w * 0.31, h * 0.605, Math.min(w, h) * 0.064);
      drawPaperVillage(ctx, w * 0.74, h * 0.53, Math.min(w, h) * 0.092, glow);
      drawPaperPine(ctx, w * 0.84, h * 0.56, 28, '#AE7D6E');
      ctx.restore();

      // 6. Interactive Hanging Star-Lantern Pull-Cord Switch + Hero Papercut Ghost slipping into the diorama slot!
      const cordAnchorX = w * 0.445 + panelOffsetX * 0.68 + parallax.px * 12;
      const { starX, starY } = drawInteractiveStarPullCord(
        ctx,
        cordAnchorX,
        14,
        h * 0.395 + parallax.py * 7,
        effCordPull,
        effCordSway,
        Math.max(glow, interaction.hoveredTarget === 'star-cord' ? 0.78 : 0),
      );

      const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
      const ghostX = ghost.screenX * w;
      const ghostY = ghost.screenY * h + choreo.slipDepth * 14;

      if (ghost.visibleInCorridor) {
        const activeInteract = Math.max(choreo.cloudCornerLift, choreo.cordPull);
        // Aim left hand smoothly toward the golden star pull-cord while right hand lifts the cloud corner!
        const leftDxTarget = Math.max(-1.24, Math.min(-0.55, (starX - ghostX) / ghostR));
        const leftDyTarget = Math.max(-0.85, Math.min(0.25, (starY - ghostY) / ghostR));

        const paperGhost: GhostState =
          activeInteract > 0.02
            ? {
                ...ghost,
                tilt: ghost.tilt - choreo.slipDepth * 0.08 + choreo.cordPull * 0.07,
                expression:
                  choreo.peekSmile > 0.25 || glow > 0.65 ? 'delighted' : 'mischievous',
                lookX: choreo.cordPull > 0.45 && choreo.peekSmile < 0.4 ? -0.45 : 0.45,
                lookY: choreo.cordPull > 0.35 ? -0.25 : -0.05,
                leftHand: {
                  ...ghost.leftHand,
                  dx: ghost.leftHand.dx + (leftDxTarget - ghost.leftHand.dx) * choreo.cordPull,
                  dy: ghost.leftHand.dy + (leftDyTarget - ghost.leftHand.dy) * choreo.cordPull,
                  rotation: 0.42 * choreo.cordPull,
                },
                rightHand: {
                  ...ghost.rightHand,
                  dx: Math.min(1.16, ghost.rightHand.dx + choreo.cloudCornerLift * 0.26),
                  dy: ghost.rightHand.dy - choreo.cloudCornerLift * 0.34,
                  rotation: -0.52 * choreo.cloudCornerLift,
                },
              }
            : ghost;

        drawStyledGhost(ctx, ghostX, ghostY, paperGhost, {
          radius: ghostR,
          style: 'papercut',
          time: eraLocalTime,
        });
      }

      // 7. Layer 4 (IN FRONT OF GHOST!): Interactive Layered Cotton Cloud + Foreground Biscuit Valley & Songbird!
      ctx.save();
      ctx.translate(panelOffsetX * 0.78 + parallax.px * 20, parallax.py * 11);

      // Foreground multi-layer paper cloud right beside the ghost so ghost & user can lift & curl its corner!
      drawInteractivePaperCloud(
        ctx,
        w * 0.61,
        h * 0.51,
        Math.min(w, h) * 0.148,
        effCloudLift + (interaction.hoveredTarget === 'cloud' ? 0.14 : 0),
        choreo.cloudFlutter,
      );

      // Secondary upper-left decorative floating cotton-paper cloud
      drawInteractivePaperCloud(
        ctx,
        w * 0.30,
        h * 0.26 + Math.sin(eraLocalTime * 1.1) * 4,
        Math.min(w, h) * 0.095,
        0,
      );

      // Foreground lowest warm biscuit-paper valley layer
      drawPaperMountainLayer(
        ctx,
        w,
        h,
        h * 0.78,
        [
          [w * 0.2, h * 0.72],
          [w * 0.5, h * 0.81],
          [w * 0.84, h * 0.7],
        ],
        '#F1E8DA',
        '#DECDB9',
        18,
        glow * 0.5,
      );
      drawPaperPine(ctx, w * 0.16, h * 0.74, 28, '#D2C1AB');
      drawPaperPine(ctx, w * 0.24, h * 0.72, 35, '#C8B6A0');
      drawPaperPine(ctx, w * 0.85, h * 0.71, 38, '#C8B6A0');
      drawPaperPine(ctx, w * 0.91, h * 0.73, 27, '#D4C3AD');

      // Perched terracotta cut-paper songbird that hops & chirps joyfully when the shadowbox illuminates or clicked!
      const birdX = w * 0.24;
      const birdY = h * 0.72 - 59 - effBirdHop * 16;
      ctx.save();
      ctx.translate(birdX, birdY);
      ctx.rotate(-effBirdHop * 0.22);
      ctx.shadowColor = 'rgba(54, 38, 26, 0.26)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 4 + effBirdHop * 6;
      ctx.fillStyle = '#D48A78';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10.5, 6.5, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(8, -5, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, 1);
      ctx.lineTo(-18, -5);
      ctx.lineTo(-15, 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#E6B96E';
      ctx.beginPath();
      ctx.moveTo(12, -6);
      ctx.lineTo(18, -4);
      ctx.lineTo(12, -2);
      ctx.closePath();
      ctx.fill();
      // Tiny cut-paper music note rising when songbird chirps!
      if (effBirdHop > 0.15) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = `rgba(182, 122, 86, ${Math.min(1, effBirdHop * 0.85)})`;
        ctx.strokeStyle = `rgba(182, 122, 86, ${Math.min(1, effBirdHop * 0.85)})`;
        ctx.lineWidth = 1.6;
        const ny = -14 - effBirdHop * 12;
        ctx.beginPath();
        ctx.arc(20, ny, 2.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(22.5, ny);
        ctx.lineTo(22.5, ny - 10);
        ctx.lineTo(27.5, ny - 8);
        ctx.stroke();
      }
      ctx.restore();

      // Delicate layered cut-paper wildflowers & fern fronds dotting the foreground warm biscuit hill
      for (const [fx, fy, col] of [
        [w * 0.13, h * 0.81, '#D88E82'],
        [w * 0.34, h * 0.825, '#E4BA72'],
        [w * 0.67, h * 0.815, '#D88E82'],
        [w * 0.77, h * 0.785, '#9CB2A0'],
      ] as const) {
        ctx.save();
        ctx.translate(fx, fy);
        ctx.strokeStyle = '#9E8C78';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, 17);
        ctx.stroke();
        ctx.fillStyle = col;
        for (let p = 0; p < 5; p++) {
          const a = (p / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 4.4, Math.sin(a) * 4.4, 3.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#FDF7EC';
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      // Warm backlit floating golden paper-dust motes drifting upward once the lightbox illuminates!
      if (glow > 0.2) {
        ctx.save();
        for (let i = 0; i < 14; i++) {
          const mx = ((Math.sin(i * 41.3) * 0.4 + 0.52) * w + Math.sin(eraLocalTime * 0.9 + i) * 14);
          const my = ((Math.cos(i * 23.7) * 0.35 + 0.52) * h - eraLocalTime * (8 + (i % 3) * 3) + h) % h;
          ctx.fillStyle = `rgba(255, 236, 172, ${glow * (0.28 + (i % 3) * 0.12)})`;
          ctx.beginPath();
          ctx.arc(mx, my, 1.5 + (i % 3) * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 8. Sculpted 2-Tier Layered Shadowbox Proscenium Arch Frame + Cut-Paper Corner Foliage
      drawShadowboxProsceniumFrame(ctx, w, h, effCordSway);

      // 9. Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    dispose() {},
  };
}
