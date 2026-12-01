import * as THREE from 'three';
import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateStainedGlassChoreography } from './stage2Choreography';
import { evaluateStainedGlassEffects } from './stainedGlassInteraction';
import type { SceneModule, SceneRenderContext, WebGLSceneRenderContext } from './types';
import {
  STAINED_GLASS_FRAGMENT_SHADER,
  STAINED_GLASS_VERTEX_SHADER,
} from '../shaders/stainedGlassShader';

const era = ERAS.find((e) => e.slug === 'stained-glass')!;

/**
 * Draws an intricate Gothic cathedral lancet stained-glass window with leaded diamond
 * quarry panes, ornamental border gems, iron saddle-bars, and a cusped quatrefoil tracery rosette.
 */
function drawGothicLancetWindow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  bottomY: number,
  halfW: number,
  palette: [string, string, string, string],
  t: number,
): void {
  const archSpringY = topY + halfW * 1.48;

  const traceLancet = (inset = 0) => {
    const hw = Math.max(8, halfW - inset);
    const ty = topY + inset * 1.15;
    const ay = archSpringY + inset * 0.25;
    ctx.beginPath();
    ctx.moveTo(cx - hw, bottomY);
    ctx.lineTo(cx - hw, ay);
    ctx.bezierCurveTo(
      cx - hw,
      ty + hw * 0.55,
      cx - hw * 0.42,
      ty + hw * 0.14,
      cx,
      ty,
    );
    ctx.bezierCurveTo(
      cx + hw * 0.42,
      ty + hw * 0.14,
      cx + hw,
      ty + hw * 0.55,
      cx + hw,
      ay,
    );
    ctx.lineTo(cx + hw, bottomY);
    ctx.closePath();
  };

  // Backlit stained-glass jewel base fill
  ctx.save();
  traceLancet(0);
  const baseGrad = ctx.createLinearGradient(cx, topY, cx, bottomY);
  baseGrad.addColorStop(0, palette[0]);
  baseGrad.addColorStop(0.45, palette[1]);
  baseGrad.addColorStop(0.82, palette[2]);
  baseGrad.addColorStop(1, palette[3]);
  ctx.fillStyle = baseGrad;
  ctx.fill();

  ctx.clip();

  // Diamond quarry mosaic panes with antique glass shimmer & inner bevel rim
  const cellW = Math.max(22, halfW * 0.42);
  const cellH = cellW * 1.28;
  for (let row = -1; row < Math.ceil((bottomY - topY) / (cellH * 0.5)) + 2; row++) {
    const py = topY + row * (cellH * 0.5);
    const xShift = row % 2 === 0 ? 0 : cellW * 0.5;
    for (let col = -3; col <= 3; col++) {
      const px = cx + col * cellW + xShift;
      const toneIdx = Math.abs(row * 3 + col * 5) % 4;
      const shimmer = 0.78 + 0.18 * Math.sin(t * 1.2 + row * 0.7 + col * 1.1);

      ctx.beginPath();
      ctx.moveTo(px, py - cellH * 0.5);
      ctx.lineTo(px + cellW * 0.5, py);
      ctx.lineTo(px, py + cellH * 0.5);
      ctx.lineTo(px - cellW * 0.5, py);
      ctx.closePath();

      ctx.fillStyle = palette[toneIdx];
      ctx.globalAlpha = 0.52 * shimmer;
      ctx.fill();

      // Inner antique glass rim glint
      ctx.globalAlpha = 0.16;
      ctx.strokeStyle = '#FFF5DC';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Dark lead came divider
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = '#101118';
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }
  }

  // Ornamental inner leaded border band with warm jewel accent strip
  ctx.globalAlpha = 0.88;
  traceLancet(halfW * 0.13);
  ctx.strokeStyle = '#D99F38';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Horizontal wrought-iron Gothic saddle-bars spanning the lancet
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = '#11131A';
  ctx.lineWidth = 3.2;
  const barCount = 4;
  for (let b = 1; b <= barCount; b++) {
    const by = archSpringY + ((bottomY - archSpringY) * b) / (barCount + 0.6);
    ctx.beginPath();
    ctx.moveTo(cx - halfW, by);
    ctx.lineTo(cx + halfW, by);
    ctx.stroke();
  }

  // Ornate Gothic Quatrefoil Tracery Rosette inside the pointed arch head
  const medY = topY + halfW * 0.92;
  const medR = halfW * 0.34;
  ctx.globalAlpha = 0.94;
  // 4 cusped quatrefoil lobes
  const lobeAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
  for (let i = 0; i < 4; i++) {
    const a = lobeAngles[i];
    const lx = cx + Math.cos(a) * medR * 0.52;
    const ly = medY + Math.sin(a) * medR * 0.52;
    ctx.beginPath();
    ctx.arc(lx, ly, medR * 0.54, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#D99F38' : '#227282';
    ctx.fill();
    ctx.strokeStyle = '#101118';
    ctx.lineWidth = 2.8;
    ctx.stroke();
  }
  // Central ruby & gold gothic flower core
  ctx.beginPath();
  ctx.arc(cx, medY, medR * 0.44, 0, Math.PI * 2);
  ctx.fillStyle = '#A82440';
  ctx.fill();
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, medY, medR * 0.18, 0, Math.PI * 2);
  ctx.fillStyle = '#F6CE70';
  ctx.fill();
  ctx.stroke();

  ctx.restore();

  // Heavy outer cathedral stone & gilded arch molding
  ctx.save();
  traceLancet(0);
  ctx.strokeStyle = '#0F1017';
  ctx.lineWidth = 7;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(226, 184, 96, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the radiant Gothic Cathedral Rose Window cleanly inside the central-left arch bay
 * with cusped outer petals, slender stone mullions, trefoil jewels, and glowing sun oculus.
 */
function drawRoseWindow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  t: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  // Outer backlit cathedral glow
  const halo = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius * 1.65);
  halo.addColorStop(0, 'rgba(255, 226, 152, 0.42)');
  halo.addColorStop(0.5, 'rgba(136, 190, 250, 0.18)');
  halo.addColorStop(1, 'rgba(14, 18, 36, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.65, 0, Math.PI * 2);
  ctx.fill();

  // Carved stone outer rim with delicate scalloped gothic ring
  ctx.fillStyle = '#131622';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.09, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 184, 96, 0.36)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // 12 stained-glass lancet rose petals
  const petalColors = ['#B82946', '#215CA8', '#D89E36', '#247E78', '#6B3494', '#C94436'];
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2;
    const a1 = ((i + 1) / 12) * Math.PI * 2;
    const aMid = (a0 + a1) * 0.5;
    const glow = 0.88 + 0.12 * Math.sin(t * 1.8 + i * 0.9);

    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, radius * 0.98, a0, a1);
    ctx.closePath();
    ctx.fillStyle = petalColors[i % petalColors.length];
    ctx.globalAlpha = glow;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#101118';
    ctx.lineWidth = 3.0;
    ctx.stroke();

    // Pointed trefoil arch jewel inside each petal
    const px = Math.cos(aMid) * radius * 0.72;
    const py = Math.sin(aMid) * radius * 0.72;
    ctx.fillStyle = i % 2 === 0 ? '#F3C86A' : '#80D8F5';
    ctx.beginPath();
    ctx.arc(px, py, radius * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#101118';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Secondary ruby/emerald bead closer to center
    const ix = Math.cos(aMid) * radius * 0.44;
    const iy = Math.sin(aMid) * radius * 0.44;
    ctx.fillStyle = i % 2 === 0 ? '#D93B58' : '#2C9E8C';
    ctx.beginPath();
    ctx.arc(ix, iy, radius * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#101118';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Concentric Gothic tracery rings
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 4.0;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
  ctx.stroke();

  // Radiant central golden sun oculus
  const centerGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, radius * 0.31);
  centerGrad.addColorStop(0, '#FFFBEB');
  centerGrad.addColorStop(0.55, '#F4C458');
  centerGrad.addColorStop(1, '#B85A28');
  ctx.fillStyle = centerGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.31, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 3.4;
  ctx.stroke();

  // Fine 8-ray leaded star inside oculus
  ctx.strokeStyle = 'rgba(18, 19, 26, 0.72)';
  ctx.lineWidth = 1.6;
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.09, Math.sin(a) * radius * 0.09);
    ctx.lineTo(Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws the perspective Gothic stone nave floor with checkered flagstones,
 * static stained-glass ambient pools, and a live moving rainbow caustic puddle
 * that lifts off the flagstones as the ghost tilts the hanging prism upward!
 */
function drawCathedralNaveFloor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  rainbowOnKnight: number,
  beamTiltRad: number,
  t: number,
): void {
  const floorTop = h * 0.85;
  ctx.save();

  // Base stone nave gradient
  const floorGrad = ctx.createLinearGradient(0, floorTop, 0, h);
  floorGrad.addColorStop(0, '#131726');
  floorGrad.addColorStop(0.45, '#191E30');
  floorGrad.addColorStop(1, '#0D101B');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, floorTop, w, h - floorTop);

  // Subtle perspective stone flagstone grid lines
  ctx.strokeStyle = 'rgba(196, 174, 134, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, floorTop);
  ctx.lineTo(w, floorTop);
  const rows = 4;
  for (let r = 1; r <= rows; r++) {
    const y = floorTop + Math.pow(r / rows, 1.35) * (h - floorTop);
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  const vanishX = w * 0.5;
  const vanishY = h * 0.38;
  for (let c = -6; c <= 6; c++) {
    const bx = w * 0.5 + c * (w * 0.125);
    const ratio = (floorTop - vanishY) / (h - vanishY);
    const tx = vanishX + (bx - vanishX) * ratio;
    ctx.moveTo(tx, floorTop);
    ctx.lineTo(bx, h);
  }
  ctx.stroke();

  // Soft sapphire & ruby stained-glass light pools resting on the stone flagstones
  const pools: Array<{ x: number; rx: number; color: string }> = [
    { x: w * 0.12, rx: w * 0.08, color: 'rgba(56, 118, 206, 0.20)' },
    { x: w * 0.34, rx: w * 0.11, color: 'rgba(182, 54, 88, 0.18)' },
    { x: w * 0.86, rx: w * 0.09, color: 'rgba(48, 128, 152, 0.18)' },
  ];
  for (const p of pools) {
    const g = ctx.createRadialGradient(p.x, floorTop + (h - floorTop) * 0.42, 4, p.x, floorTop + (h - floorTop) * 0.42, p.rx);
    g.addColorStop(0, p.color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - p.rx, floorTop, p.rx * 2, h - floorTop);
  }

  // Live moving refracted rainbow caustic puddle on the stone floor!
  // Brightest in Bar 1 & Bar 3 when beam points down; glides right & fades off the floor in Bar 2!
  const floorBeamVis = Math.max(0, 1 - rainbowOnKnight * 1.15);
  if (floorBeamVis > 0.03) {
    const poolX = w * (0.64 + beamTiltRad * 0.55);
    const poolY = floorTop + (h - floorTop) * 0.36;
    const poolRx = w * 0.095;
    const poolRy = (h - floorTop) * 0.24;
    const shimmer = 0.88 + 0.12 * Math.sin(t * 3.4);

    ctx.save();
    ctx.translate(poolX, poolY);
    ctx.scale(1, poolRy / poolRx);
    const rGrad = ctx.createLinearGradient(-poolRx, 0, poolRx, 0);
    rGrad.addColorStop(0, `rgba(255, 92, 114, ${0.34 * floorBeamVis * shimmer})`);
    rGrad.addColorStop(0.28, `rgba(255, 214, 92, ${0.40 * floorBeamVis * shimmer})`);
    rGrad.addColorStop(0.52, `rgba(98, 232, 174, ${0.38 * floorBeamVis * shimmer})`);
    rGrad.addColorStop(0.76, `rgba(94, 198, 255, ${0.38 * floorBeamVis * shimmer})`);
    rGrad.addColorStop(1, `rgba(182, 118, 255, ${0.28 * floorBeamVis * shimmer})`);
    ctx.fillStyle = rGrad;
    ctx.beginPath();
    ctx.arc(0, 0, poolRx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Carved dark Gothic sill shadow along top of floor
  ctx.strokeStyle = '#0B0D14';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, floorTop);
  ctx.lineTo(w, floorTop);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws an ornate wrought-iron Gothic cathedral candelabra with 3 glowing beeswax candles
 * on the left foreground, adding warm amber depth & scale contrast against the cool stained glass.
 */
function drawGothicCandelabra(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  t: number,
): void {
  ctx.save();
  ctx.translate(cx, baseY);
  const s = scale;

  // Wrought-iron gothic tripod base & vertical stem
  ctx.strokeStyle = '#11131B';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Tripod scroll feet
  ctx.lineWidth = Math.max(4, s * 0.052);
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.22);
  ctx.quadraticCurveTo(-s * 0.22, -s * 0.04, -s * 0.34, 0);
  ctx.moveTo(0, -s * 0.22);
  ctx.quadraticCurveTo(s * 0.22, -s * 0.04, s * 0.34, 0);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -s * 1.48);
  ctx.stroke();

  // Subtle brass highlight edge on iron stem
  ctx.strokeStyle = 'rgba(220, 178, 92, 0.34)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-1.5, -s * 0.14);
  ctx.lineTo(-1.5, -s * 1.44);
  ctx.stroke();

  // Decorative collar knop on stem
  ctx.fillStyle = '#252938';
  ctx.strokeStyle = '#0E1017';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.86, s * 0.08, s * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Twin curved wrought-iron side branches
  ctx.strokeStyle = '#11131B';
  ctx.lineWidth = Math.max(3.5, s * 0.042);
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.12);
    ctx.bezierCurveTo(dir * s * 0.14, -s * 1.04, dir * s * 0.34, -s * 1.14, dir * s * 0.34, -s * 1.34);
    ctx.stroke();
  }

  // Three ivory beeswax candles with glowing warm flickering flames
  const candles = [
    { x: -s * 0.34, top: -s * 1.34, h: s * 0.26, phase: 0.4 },
    { x: 0, top: -s * 1.48, h: s * 0.32, phase: 1.7 },
    { x: s * 0.34, top: -s * 1.34, h: s * 0.26, phase: 3.1 },
  ];

  for (const c of candles) {
    // Drip saucer cup
    ctx.fillStyle = '#C9953B';
    ctx.strokeStyle = '#101118';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(c.x, c.top, s * 0.095, s * 0.032, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Beeswax candle cylinder
    const cw = s * 0.075;
    ctx.fillStyle = '#F2E5C8';
    ctx.beginPath();
    ctx.roundRect(c.x - cw * 0.5, c.top - c.h, cw, c.h, 2);
    ctx.fill();
    ctx.stroke();

    // Warm flame halo & swaying flame tongue
    const fx = c.x + Math.sin(t * 7.2 + c.phase) * s * 0.015;
    const fy = c.top - c.h - s * 0.08;
    const pulse = 0.88 + 0.14 * Math.sin(t * 9.5 + c.phase * 2);

    const glow = ctx.createRadialGradient(fx, fy, 1, fx, fy, s * 0.34 * pulse);
    glow.addColorStop(0, 'rgba(255, 224, 130, 0.52)');
    glow.addColorStop(0.45, 'rgba(244, 146, 56, 0.18)');
    glow.addColorStop(1, 'rgba(244, 146, 56, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(fx, fy, s * 0.34 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFA93A';
    ctx.beginPath();
    ctx.moveTo(c.x, c.top - c.h - s * 0.01);
    ctx.quadraticCurveTo(fx - s * 0.048, fy + s * 0.02, fx, fy - s * 0.095 * pulse);
    ctx.quadraticCurveTo(fx + s * 0.048, fy + s * 0.02, c.x, c.top - c.h - s * 0.01);
    ctx.fill();

    ctx.fillStyle = '#FFF9DE';
    ctx.beginPath();
    ctx.ellipse(fx, fy + s * 0.01, s * 0.018, s * 0.036, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws the Hero Interactive Prop: a suspended Gothic Brass-and-Crystal Prism Sun-Catcher
 * hanging on a beaded gilded chain from the cathedral vault.
 * Returns the exact screen position of its lower-left golden grip ring so the Little Ghost's
 * hand latches onto it cleanly!
 */
function drawHangingPrism(
  ctx: CanvasRenderingContext2D,
  pivotX: number,
  pivotY: number,
  chainLen: number,
  prismTiltRad: number,
  prismFlash: number,
  t: number,
): { prismX: number; prismY: number; gripX: number; gripY: number } {
  const swingAngle = -prismTiltRad * 0.32;
  const prismX = pivotX + Math.sin(swingAngle) * chainLen;
  const prismY = pivotY + Math.cos(swingAngle) * chainLen;

  ctx.save();

  // 1. Beaded gilded cathedral suspension chain descending from vault boss
  ctx.strokeStyle = '#111218';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(prismX, prismY - 34);
  ctx.stroke();

  ctx.strokeStyle = '#D9A443';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(prismX, prismY - 34);
  ctx.stroke();

  // Fine chain links / brass beads
  const beadCount = 9;
  for (let i = 1; i < beadCount; i++) {
    const u = i / beadCount;
    const bx = pivotX + (prismX - pivotX) * u;
    const by = pivotY + (prismY - 34 - pivotY) * u;
    ctx.fillStyle = '#E8BE64';
    ctx.strokeStyle = '#111218';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 2. Rotating Brass-and-Crystal Gothic Prism Housing
  ctx.translate(prismX, prismY);
  ctx.rotate(prismTiltRad);

  const pr = 30;

  // Soft prismatic aura halo around crystal when actively catching & tilting the sunbeam
  const auraR = pr * (1.8 + prismFlash * 1.15);
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, auraR);
  aura.addColorStop(0, `rgba(255, 250, 224, ${0.42 + prismFlash * 0.36})`);
  aura.addColorStop(0.42, `rgba(130, 224, 255, ${0.22 + prismFlash * 0.24})`);
  aura.addColorStop(0.74, `rgba(255, 146, 194, ${0.12 + prismFlash * 0.14})`);
  aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Ornate Gothic brass bezel ring & trefoil crown cap
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.arc(0, 0, pr * 1.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#E4B24C';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Top swivel eyelet & Gothic trefoil finial
  ctx.fillStyle = '#E4B24C';
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, -pr * 1.24, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Faceted hexagonal leaded crystal prism (with spectral rainbow glass facets!)
  const pts: Array<[number, number]> = [
    [0, -pr * 0.98],
    [pr * 0.84, -pr * 0.36],
    [pr * 0.72, pr * 0.62],
    [0, pr * 1.02],
    [-pr * 0.72, pr * 0.62],
    [-pr * 0.84, -pr * 0.36],
  ];

  // Fill individual triangular facets around center for real leaded-crystal brilliance
  const facetColors = [
    'rgba(255, 244, 198, 0.92)',
    'rgba(138, 232, 255, 0.88)',
    'rgba(176, 152, 255, 0.86)',
    'rgba(255, 146, 184, 0.88)',
    'rgba(255, 212, 118, 0.90)',
    'rgba(148, 246, 206, 0.88)',
  ];

  for (let i = 0; i < pts.length; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(p1[0], p1[1]);
    ctx.lineTo(p2[0], p2[1]);
    ctx.closePath();
    ctx.fillStyle = facetColors[i];
    ctx.fill();
    ctx.strokeStyle = 'rgba(18, 20, 28, 0.82)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
  }

  // Inner bright diamond refraction core
  ctx.beginPath();
  ctx.moveTo(0, -pr * 0.44);
  ctx.lineTo(pr * 0.36, 0);
  ctx.lineTo(0, pr * 0.44);
  ctx.lineTo(-pr * 0.36, 0);
  ctx.closePath();
  ctx.fillStyle = `rgba(255, 255, 248, ${0.72 + prismFlash * 0.25})`;
  ctx.fill();
  ctx.strokeStyle = '#12131B';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Outer crystal outline
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 3.0;
  ctx.stroke();

  // Crisp optical starburst cross inside crystal when catching & tilting light
  if (prismFlash > 0.05) {
    const ray = pr * (0.7 + prismFlash * 0.95) * (0.92 + 0.08 * Math.sin(t * 14));
    ctx.strokeStyle = `rgba(255, 252, 232, ${0.82 * prismFlash})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-ray, 0);
    ctx.lineTo(ray, 0);
    ctx.moveTo(0, -ray);
    ctx.lineTo(0, ray);
    ctx.stroke();
  }

  // Ornate dangling golden pull-ring & crystal teardrop at lower-left bezel (where Ghost grips it!)
  const localGripX = -pr * 0.92;
  const localGripY = pr * 0.72;
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(localGripX, localGripY, 8.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#F0C45C';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Bottom crystal teardrop finial
  ctx.beginPath();
  ctx.moveTo(0, pr * 1.14);
  ctx.quadraticCurveTo(7, pr * 1.44, 0, pr * 1.62);
  ctx.quadraticCurveTo(-7, pr * 1.44, 0, pr * 1.14);
  ctx.closePath();
  ctx.fillStyle = '#9FE8FF';
  ctx.fill();
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.restore();

  // Compute exact world-space position of the golden grip ring
  const cosR = Math.cos(prismTiltRad);
  const sinR = Math.sin(prismTiltRad);
  const gripX = prismX + localGripX * cosR - localGripY * sinR;
  const gripY = prismY + localGripX * sinR + localGripY * cosR;

  return { prismX, prismY, gripX, gripY };
}

/**
 * Draws a slender royal crimson-and-gold heraldic swallowtail pennant flanking the knight's niche.
 */
function drawHeraldicPennant(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  w: number,
  h: number,
  t: number,
  phase: number,
): void {
  const sway = Math.sin(t * 1.8 + phase) * 3.5;
  ctx.save();
  ctx.translate(x, topY);

  // Brass crossbar & finial knobs
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-w * 0.65, 0);
  ctx.lineTo(w * 0.65, 0);
  ctx.stroke();
  ctx.strokeStyle = '#DFA942';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Crimson silk/glass swallowtail banner
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 2);
  ctx.lineTo(w * 0.5, 2);
  ctx.quadraticCurveTo(w * 0.52 + sway * 0.5, h * 0.55, w * 0.46 + sway, h);
  ctx.lineTo(sway * 0.9, h * 0.78);
  ctx.lineTo(-w * 0.46 + sway, h);
  ctx.quadraticCurveTo(-w * 0.52 + sway * 0.5, h * 0.55, -w * 0.5, 2);
  ctx.closePath();

  const bGrad = ctx.createLinearGradient(0, 0, 0, h);
  bGrad.addColorStop(0, '#A8223C');
  bGrad.addColorStop(0.65, '#781428');
  bGrad.addColorStop(1, '#520D1C');
  ctx.fillStyle = bGrad;
  ctx.fill();
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Gold heraldic trim stripe & diamond emblem
  ctx.strokeStyle = 'rgba(234, 186, 78, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, 6);
  ctx.lineTo(-w * 0.32 + sway * 0.7, h * 0.78);
  ctx.moveTo(w * 0.34, 6);
  ctx.lineTo(w * 0.32 + sway * 0.7, h * 0.78);
  ctx.stroke();

  ctx.fillStyle = '#E8B84E';
  ctx.beginPath();
  ctx.moveTo(sway * 0.35, h * 0.25);
  ctx.lineTo(w * 0.22 + sway * 0.35, h * 0.41);
  ctx.lineTo(sway * 0.35, h * 0.57);
  ctx.lineTo(-w * 0.22 + sway * 0.35, h * 0.41);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#101118';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws the sculpted, solemn Gothic Stained-Glass Knight on the right side of the cathedral.
 * Crafted entirely with continuous cubic-Bézier leaded stained-glass segments.
 * Now dynamically recoils, squints `> <`, lifts his fleur-de-lis kite shield defensively,
 * sweats comically during the double-tilt tease, and blinks back to composure in Bar 3!
 */
function drawStainedGlassKnight(
  ctx: CanvasRenderingContext2D,
  kx: number,
  ky: number,
  scale: number,
  params: {
    squint: number;
    rainbowOnFace: number;
    plumeTwitch: number;
    shieldRaise: number;
    headRecoil: number;
    sweatDrop: number;
    knightBlink: number;
    teasePulse: number;
    t: number;
  },
): void {
  const {
    squint,
    rainbowOnFace,
    plumeTwitch,
    shieldRaise,
    headRecoil,
    sweatDrop,
    knightBlink,
    teasePulse,
    t,
  } = params;

  ctx.save();
  ctx.translate(kx, ky);
  const s = scale;
  const leadW = Math.max(2.6, s * 0.024);

  const fillAndLead = (fill: string | CanvasGradient, strokeW = leadW) => {
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = '#111218';
    ctx.lineWidth = strokeW;
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  // Grounded carved Gothic stone pedestal with brass trefoil plaque
  ctx.save();
  const plinthGrad = ctx.createLinearGradient(-s * 0.85, s * 1.15, s * 0.85, s * 1.48);
  plinthGrad.addColorStop(0, '#2E354A');
  plinthGrad.addColorStop(0.5, '#1D2232');
  plinthGrad.addColorStop(1, '#121520');
  ctx.beginPath();
  ctx.moveTo(-s * 0.78, s * 1.14);
  ctx.lineTo(s * 0.78, s * 1.14);
  ctx.lineTo(s * 0.94, s * 1.46);
  ctx.lineTo(-s * 0.94, s * 1.46);
  ctx.closePath();
  fillAndLead(plinthGrad, leadW * 1.15);

  ctx.strokeStyle = 'rgba(228, 179, 76, 0.48)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-s * 0.64, s * 1.22, s * 1.28, s * 0.16);
  // Three decorative gothic bosses on pedestal
  for (const bx of [-s * 0.44, 0, s * 0.44]) {
    ctx.fillStyle = '#D9A23E';
    ctx.beginPath();
    ctx.arc(bx, s * 1.3, s * 0.032, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 1. Flowing emerald-teal stained-glass cloak billowing subtly behind knight
  const cloakSway = Math.sin(t * 1.6) * s * 0.025;
  ctx.beginPath();
  ctx.moveTo(-s * 0.46, -s * 0.42);
  ctx.bezierCurveTo(-s * 0.82, -s * 0.12, -s * 0.94 + cloakSway, s * 0.58, -s * 0.72 + cloakSway, s * 1.14);
  ctx.lineTo(s * 0.76 - cloakSway * 0.6, s * 1.14);
  ctx.bezierCurveTo(s * 0.92 - cloakSway * 0.5, s * 0.54, s * 0.84, -s * 0.08, s * 0.48, -s * 0.42);
  ctx.closePath();
  const cloakGrad = ctx.createLinearGradient(-s * 0.8, -s * 0.4, s * 0.8, s * 1.1);
  cloakGrad.addColorStop(0, '#1C6E69');
  cloakGrad.addColorStop(0.5, '#14535B');
  cloakGrad.addColorStop(1, '#0F3742');
  fillAndLead(cloakGrad);

  // Internal cloak stained-glass fold cames
  ctx.strokeStyle = '#111218';
  ctx.lineWidth = leadW * 0.8;
  ctx.beginPath();
  ctx.moveTo(-s * 0.52, -s * 0.15);
  ctx.quadraticCurveTo(-s * 0.68, s * 0.45, -s * 0.52, s * 1.12);
  ctx.moveTo(s * 0.54, -s * 0.15);
  ctx.quadraticCurveTo(s * 0.66, s * 0.48, s * 0.56, s * 1.12);
  ctx.stroke();

  // 2. Armored Lower Greaves & Crimson Surcoat Skirt
  ctx.beginPath();
  ctx.moveTo(-s * 0.38, s * 0.24);
  ctx.lineTo(s * 0.38, s * 0.24);
  ctx.bezierCurveTo(s * 0.46, s * 0.62, s * 0.48, s * 0.92, s * 0.44, s * 1.14);
  ctx.lineTo(-s * 0.44, s * 1.14);
  ctx.bezierCurveTo(-s * 0.48, s * 0.92, -s * 0.46, s * 0.62, -s * 0.38, s * 0.24);
  ctx.closePath();
  const skirtGrad = ctx.createLinearGradient(-s * 0.4, s * 0.24, s * 0.4, s * 1.14);
  skirtGrad.addColorStop(0, '#A6233E');
  skirtGrad.addColorStop(0.55, '#861930');
  skirtGrad.addColorStop(1, '#5D1022');
  fillAndLead(skirtGrad);

  ctx.strokeStyle = '#111218';
  ctx.lineWidth = leadW * 0.72;
  ctx.beginPath();
  ctx.moveTo(-s * 0.36, s * 0.44);
  ctx.lineTo(s * 0.41, s * 0.78);
  ctx.moveTo(s * 0.36, s * 0.44);
  ctx.lineTo(-s * 0.41, s * 0.78);
  ctx.moveTo(-s * 0.42, s * 0.94);
  ctx.lineTo(s * 0.42, s * 0.94);
  ctx.stroke();

  // 3. Broad Sculpted Crimson Tabard Torso + Gold Heraldic Cross
  ctx.beginPath();
  ctx.moveTo(-s * 0.44, -s * 0.44);
  ctx.bezierCurveTo(-s * 0.16, -s * 0.52, s * 0.16, -s * 0.52, s * 0.44, -s * 0.44);
  ctx.bezierCurveTo(s * 0.52, -s * 0.12, s * 0.45, s * 0.12, s * 0.38, s * 0.3);
  ctx.lineTo(-s * 0.38, s * 0.3);
  ctx.bezierCurveTo(-s * 0.45, s * 0.12, -s * 0.52, -s * 0.12, -s * 0.44, -s * 0.44);
  ctx.closePath();
  const torsoGrad = ctx.createLinearGradient(-s * 0.45, -s * 0.5, s * 0.45, s * 0.3);
  torsoGrad.addColorStop(0, '#C9304D');
  torsoGrad.addColorStop(0.6, '#9B1F38');
  torsoGrad.addColorStop(1, '#731428');
  fillAndLead(torsoGrad);

  // Golden heraldic cross pane inlaid on chest
  ctx.beginPath();
  ctx.rect(-s * 0.075, -s * 0.38, s * 0.15, s * 0.6);
  ctx.rect(-s * 0.24, -s * 0.22, s * 0.48, s * 0.13);
  fillAndLead('#E6B245', leadW * 0.85);

  // Ornate gilded waist belt with central ruby buckle
  ctx.beginPath();
  ctx.roundRect(-s * 0.42, s * 0.22, s * 0.84, s * 0.11, s * 0.03);
  fillAndLead('#D89D32', leadW * 0.9);
  ctx.beginPath();
  ctx.roundRect(-s * 0.08, s * 0.21, s * 0.16, s * 0.13, s * 0.03);
  fillAndLead('#B52442', leadW * 0.75);

  // 4. Layered Steel-Blue Stained-Glass Pauldrons (Shoulders) & Articulated Arms
  const steelGrad = ctx.createLinearGradient(-s * 0.6, -s * 0.5, s * 0.6, s * 0.1);
  steelGrad.addColorStop(0, '#C4DAEE');
  steelGrad.addColorStop(0.5, '#7294B8');
  steelGrad.addColorStop(1, '#415A78');

  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.26, -s * 0.48);
    ctx.bezierCurveTo(
      dir * s * 0.56,
      -s * 0.54,
      dir * s * 0.72,
      -s * 0.32,
      dir * s * 0.64,
      -s * 0.06,
    );
    ctx.bezierCurveTo(
      dir * s * 0.52,
      s * 0.02,
      dir * s * 0.36,
      -s * 0.02,
      dir * s * 0.32,
      -s * 0.18,
    );
    ctx.closePath();
    fillAndLead(steelGrad);

    // Gilded pauldron trim rib
    ctx.strokeStyle = 'rgba(232, 186, 82, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.34, -s * 0.36);
    ctx.quadraticCurveTo(dir * s * 0.52, -s * 0.34, dir * s * 0.6, -s * 0.16);
    ctx.stroke();

    // Right arm (dir=1) rests solidly on sword pommel; Left arm (dir=-1) lifts with the kite shield!
    if (dir === 1) {
      ctx.beginPath();
      ctx.moveTo(s * 0.58, -s * 0.08);
      ctx.bezierCurveTo(s * 0.64, s * 0.14, s * 0.44, s * 0.28, s * 0.14, s * 0.22);
      ctx.lineTo(s * 0.12, s * 0.08);
      ctx.bezierCurveTo(s * 0.34, s * 0.12, s * 0.44, s * 0.04, s * 0.4, -s * 0.12);
      ctx.closePath();
      fillAndLead(steelGrad);
    } else {
      ctx.save();
      ctx.translate(-s * 0.46, -s * 0.16);
      ctx.rotate(shieldRaise * 0.72);
      ctx.beginPath();
      ctx.moveTo(-s * 0.12, s * 0.08);
      ctx.bezierCurveTo(-s * 0.18, s * 0.3, s * 0.02, s * 0.44, s * 0.32, s * 0.38);
      ctx.lineTo(s * 0.34, s * 0.24);
      ctx.bezierCurveTo(s * 0.12, s * 0.28, s * 0.02, s * 0.2, s * 0.06, s * 0.04);
      ctx.closePath();
      fillAndLead(steelGrad);
      ctx.restore();
    }
  }

  // 5. Vertical Broadsword planted solemnly in front of knight
  ctx.beginPath();
  ctx.moveTo(-s * 0.065, s * 0.28);
  ctx.lineTo(s * 0.065, s * 0.28);
  ctx.lineTo(s * 0.05, s * 1.14);
  ctx.lineTo(0, s * 1.24);
  ctx.lineTo(-s * 0.05, s * 1.14);
  ctx.closePath();
  const bladeGrad = ctx.createLinearGradient(-s * 0.07, 0, s * 0.07, 0);
  bladeGrad.addColorStop(0, '#E8F2FC');
  bladeGrad.addColorStop(0.5, '#A9C2DC');
  bladeGrad.addColorStop(1, '#58718E');
  fillAndLead(bladeGrad, leadW * 0.9);

  // Golden crossguard & jeweled pommel
  ctx.beginPath();
  ctx.moveTo(-s * 0.28, s * 0.24);
  ctx.quadraticCurveTo(0, s * 0.34, s * 0.28, s * 0.24);
  ctx.lineTo(s * 0.25, s * 0.17);
  ctx.quadraticCurveTo(0, s * 0.24, -s * 0.25, s * 0.17);
  ctx.closePath();
  fillAndLead('#E6B245', leadW * 0.85);

  ctx.beginPath();
  ctx.arc(0, s * 0.06, s * 0.075, 0, Math.PI * 2);
  fillAndLead('#F0C35B', leadW * 0.85);

  // Right gauntlet clasping sword pommel
  ctx.beginPath();
  ctx.roundRect(-s * 0.08, s * 0.08, s * 0.26, s * 0.16, s * 0.06);
  fillAndLead('#9BB6D4', leadW * 0.9);

  // 6. Flowing Ruby-and-Gold Helmet Plume (twitches indignantly when blinded!)
  const recoilX = headRecoil * s * 0.07;
  const recoilY = -headRecoil * s * 0.03;
  const headTilt = headRecoil * 0.10;

  ctx.save();
  ctx.translate(recoilX, recoilY);

  ctx.save();
  ctx.translate(s * 0.04, -s * 1.06);
  ctx.rotate(0.1 + headTilt + plumeTwitch * 0.28);
  ctx.beginPath();
  ctx.moveTo(-s * 0.08, 0);
  ctx.bezierCurveTo(-s * 0.02, -s * 0.38, s * 0.46, -s * 0.38, s * 0.65, -s * 0.04);
  ctx.bezierCurveTo(s * 0.48, -s * 0.16, s * 0.32, -s * 0.04, s * 0.48, s * 0.19);
  ctx.bezierCurveTo(s * 0.24, s * 0.06, s * 0.12, s * 0.08, 0, s * 0.08);
  ctx.closePath();
  const plumeGrad = ctx.createLinearGradient(0, -s * 0.3, s * 0.62, s * 0.15);
  plumeGrad.addColorStop(0, '#E6AD3E');
  plumeGrad.addColorStop(0.45, '#C72B47');
  plumeGrad.addColorStop(1, '#7D172B');
  fillAndLead(plumeGrad, leadW * 0.95);
  ctx.restore();

  // 7. Gothic Bascinet Helmet + Radiating Nimbus Halo + Expressive Visor
  ctx.save();
  ctx.translate(0, -s * 0.72);
  ctx.rotate(headTilt);

  // Backlit golden Gothic nimbus halo with 12 leaded sun rays
  ctx.beginPath();
  ctx.arc(0, -s * 0.02, s * 0.50, 0, Math.PI * 2);
  const nimbusGrad = ctx.createRadialGradient(0, 0, s * 0.18, 0, 0, s * 0.50);
  nimbusGrad.addColorStop(0, 'rgba(248, 212, 120, 0.84)');
  nimbusGrad.addColorStop(0.68, 'rgba(220, 162, 56, 0.52)');
  nimbusGrad.addColorStop(1, 'rgba(176, 118, 36, 0.24)');
  fillAndLead(nimbusGrad, leadW * 0.85);

  ctx.strokeStyle = 'rgba(18, 19, 26, 0.45)';
  ctx.lineWidth = 1.6;
  for (let r = 0; r < 12; r++) {
    const a = (r / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 0.32, -s * 0.02 + Math.sin(a) * s * 0.32);
    ctx.lineTo(Math.cos(a) * s * 0.49, -s * 0.02 + Math.sin(a) * s * 0.49);
    ctx.stroke();
  }

  // Outer faceted helmet dome
  ctx.beginPath();
  ctx.moveTo(-s * 0.31, s * 0.22);
  ctx.bezierCurveTo(-s * 0.36, -s * 0.18, -s * 0.26, -s * 0.42, 0, -s * 0.44);
  ctx.bezierCurveTo(s * 0.26, -s * 0.42, s * 0.36, -s * 0.18, s * 0.31, s * 0.22);
  ctx.bezierCurveTo(s * 0.14, s * 0.3, -s * 0.14, s * 0.3, -s * 0.31, s * 0.22);
  ctx.closePath();
  const helmGrad = ctx.createLinearGradient(-s * 0.3, -s * 0.4, s * 0.3, s * 0.25);
  helmGrad.addColorStop(0, '#DCEAF8');
  helmGrad.addColorStop(0.52, '#86A5C6');
  helmGrad.addColorStop(1, '#4B6482');
  fillAndLead(helmGrad, leadW * 1.1);

  // Subtle vertical leaded center crest ridge on helmet brow
  ctx.strokeStyle = 'rgba(18, 20, 28, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.43);
  ctx.lineTo(0, -s * 0.18);
  ctx.stroke();

  // Golden crown-band trim with jeweled ruby & sapphire studs
  ctx.beginPath();
  ctx.moveTo(-s * 0.31, -s * 0.16);
  ctx.quadraticCurveTo(0, -s * 0.24, s * 0.31, -s * 0.16);
  ctx.lineTo(s * 0.32, -s * 0.08);
  ctx.quadraticCurveTo(0, -s * 0.16, -s * 0.32, -s * 0.08);
  ctx.closePath();
  fillAndLead('#E6B245', leadW * 0.85);

  // Center ruby gem on crown band (sparkles brightly during teasePulse!)
  ctx.fillStyle = '#D93052';
  ctx.strokeStyle = '#111218';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -s * 0.155, s * 0.036, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Open Visor Face Window (warm stained-glass ivory-peach pane)
  ctx.beginPath();
  ctx.roundRect(-s * 0.22, -s * 0.08, s * 0.44, s * 0.24, s * 0.07);
  fillAndLead('#F4D9B6', leadW * 0.9);

  // Prismatic rainbow strip reflected directly across knight's visor when ghost tilts prism!
  if (rainbowOnFace > 0.02) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-s * 0.21, -s * 0.07, s * 0.42, s * 0.22, s * 0.06);
    ctx.clip();
    const prism = ctx.createLinearGradient(-s * 0.22, -s * 0.08, s * 0.22, s * 0.14);
    prism.addColorStop(0, `rgba(255, 86, 108, ${0.62 * rainbowOnFace})`);
    prism.addColorStop(0.25, `rgba(255, 206, 82, ${0.68 * rainbowOnFace})`);
    prism.addColorStop(0.5, `rgba(98, 232, 168, ${0.64 * rainbowOnFace})`);
    prism.addColorStop(0.75, `rgba(88, 196, 255, ${0.68 * rainbowOnFace})`);
    prism.addColorStop(1, `rgba(186, 118, 255, ${0.58 * rainbowOnFace})`);
    ctx.fillStyle = prism;
    ctx.fillRect(-s * 0.24, -s * 0.1, s * 0.48, s * 0.26);
    ctx.restore();
  }

  // Expressive Knight Eyes (solemn dignified -> pinched > < squint -> recovery blink!)
  const eyeY = s * 0.035;
  const eyeSep = s * 0.095;
  ctx.strokeStyle = '#181A24';
  ctx.fillStyle = '#181A24';
  ctx.lineWidth = Math.max(2, s * 0.024);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (squint > 0.35) {
    const sq = (squint - 0.35) / 0.65;
    const pinch = s * 0.044 * (0.65 + sq * 0.35);
    // Left eye ">"
    ctx.beginPath();
    ctx.moveTo(-eyeSep - pinch, eyeY - pinch * 0.65);
    ctx.lineTo(-eyeSep + pinch * 0.5, eyeY);
    ctx.lineTo(-eyeSep - pinch, eyeY + pinch * 0.65);
    ctx.stroke();

    // Right eye "<"
    ctx.beginPath();
    ctx.moveTo(eyeSep + pinch, eyeY - pinch * 0.65);
    ctx.lineTo(eyeSep - pinch * 0.5, eyeY);
    ctx.lineTo(eyeSep + pinch, eyeY + pinch * 0.65);
    ctx.stroke();

    // Furrowed annoyed eyebrows
    ctx.beginPath();
    ctx.moveTo(-eyeSep - pinch * 1.15, eyeY - s * 0.072);
    ctx.lineTo(-eyeSep + pinch * 0.65, eyeY - s * 0.034);
    ctx.moveTo(eyeSep + pinch * 1.15, eyeY - s * 0.072);
    ctx.lineTo(eyeSep - pinch * 0.65, eyeY - s * 0.034);
    ctx.stroke();
  } else if (knightBlink > 0.45) {
    // Calm relieved closed-eye blink arcs
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * eyeSep - s * 0.044, eyeY);
      ctx.quadraticCurveTo(dir * eyeSep, eyeY + s * 0.024, dir * eyeSep + s * 0.044, eyeY);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dir * eyeSep - s * 0.045, eyeY - s * 0.055);
      ctx.lineTo(dir * eyeSep + s * 0.045, eyeY - s * 0.055);
      ctx.stroke();
    }
  } else {
    const openY = Math.max(0.25, 1 - squint * 2.2 - knightBlink * 1.4);
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * eyeSep, eyeY);
      ctx.scale(1, openY);
      ctx.beginPath();
      ctx.ellipse(-s * 0.008, 0, s * 0.034, s * 0.042, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(-s * 0.018, -s * 0.012, s * 0.011, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.beginPath();
      ctx.moveTo(dir * eyeSep - s * 0.045, eyeY - s * 0.055);
      ctx.lineTo(dir * eyeSep + s * 0.045, eyeY - s * 0.055);
      ctx.stroke();
    }
  }

  // Comedic sky-blue stained-glass sweatdrop on helmet temple during the double-tilt tease!
  if (sweatDrop > 0.05) {
    ctx.save();
    ctx.globalAlpha = sweatDrop;
    const dropX = s * 0.25;
    const dropY = -s * 0.08 + sweatDrop * s * 0.07;
    ctx.beginPath();
    ctx.moveTo(dropX, dropY - s * 0.075);
    ctx.quadraticCurveTo(dropX + s * 0.052, dropY + s * 0.015, dropX, dropY + s * 0.05);
    ctx.quadraticCurveTo(dropX - s * 0.052, dropY + s * 0.015, dropX, dropY - s * 0.075);
    ctx.closePath();
    fillAndLead('#7CD8FF', leadW * 0.72);
    ctx.restore();
  }

  // Sparkling prismatic starlight glints dancing on helmet crown during the tease phase!
  if (teasePulse > 0.08) {
    ctx.save();
    const glints = [
      { gx: -s * 0.14, gy: -s * 0.15, r: s * 0.075 },
      { gx: s * 0.06, gy: -s * 0.19, r: s * 0.095 },
    ];
    for (const g of glints) {
      const pulse = g.r * teasePulse * (0.85 + 0.15 * Math.sin(t * 16));
      ctx.fillStyle = '#FFF7D6';
      ctx.beginPath();
      ctx.moveTo(g.gx, g.gy - pulse);
      ctx.lineTo(g.gx + pulse * 0.26, g.gy - pulse * 0.26);
      ctx.lineTo(g.gx + pulse, g.gy);
      ctx.lineTo(g.gx + pulse * 0.26, g.gy + pulse * 0.26);
      ctx.lineTo(g.gx, g.gy + pulse);
      ctx.lineTo(g.gx - pulse * 0.26, g.gy + pulse * 0.26);
      ctx.lineTo(g.gx - pulse, g.gy);
      ctx.lineTo(g.gx - pulse * 0.26, g.gy - pulse * 0.26);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Steel chin-guard / gorget below visor
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, s * 0.16);
  ctx.quadraticCurveTo(0, s * 0.34, s * 0.24, s * 0.16);
  ctx.lineTo(s * 0.2, s * 0.27);
  ctx.quadraticCurveTo(0, s * 0.39, -s * 0.2, s * 0.27);
  ctx.closePath();
  fillAndLead('#6E8BA9', leadW * 0.85);

  ctx.restore();
  ctx.restore();

  // 8. Articulated Heraldic Kite Shield (left side — lifts defensively toward visor in Bar 2!)
  ctx.save();
  const shieldX = -s * 0.56 + shieldRaise * s * 0.34;
  const shieldY = s * 0.44 - shieldRaise * s * 0.68;
  const shieldRot = -0.10 + shieldRaise * 0.34;
  ctx.translate(shieldX, shieldY);
  ctx.rotate(shieldRot);

  const traceShield = () => {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.48);
    ctx.bezierCurveTo(s * 0.26, -s * 0.48, s * 0.40, -s * 0.32, s * 0.38, -s * 0.05);
    ctx.bezierCurveTo(s * 0.35, s * 0.32, s * 0.15, s * 0.54, 0, s * 0.68);
    ctx.bezierCurveTo(-s * 0.15, s * 0.54, -s * 0.35, s * 0.32, -s * 0.38, -s * 0.05);
    ctx.bezierCurveTo(-s * 0.40, -s * 0.32, -s * 0.26, -s * 0.48, 0, -s * 0.48);
    ctx.closePath();
  };
  traceShield();
  ctx.save();
  ctx.clip();

  // Quartered sapphire & antique gold stained-glass shield panels
  ctx.fillStyle = '#1F56A4';
  ctx.fillRect(-s * 0.46, -s * 0.54, s * 0.46, s * 0.60);
  ctx.fillRect(0, s * 0.06, s * 0.46, s * 0.68);
  ctx.fillStyle = '#D99E36';
  ctx.fillRect(0, -s * 0.54, s * 0.46, s * 0.60);
  ctx.fillRect(-s * 0.46, s * 0.06, s * 0.46, s * 0.68);

  // Lead cross dividers
  ctx.strokeStyle = '#111218';
  ctx.lineWidth = leadW;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.52);
  ctx.lineTo(0, s * 0.72);
  ctx.moveTo(-s * 0.42, s * 0.06);
  ctx.lineTo(s * 0.42, s * 0.06);
  ctx.stroke();

  // Central ruby & gold heraldic fleur-de-lis diamond boss
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.16);
  ctx.lineTo(s * 0.15, s * 0.06);
  ctx.lineTo(0, s * 0.28);
  ctx.lineTo(-s * 0.15, s * 0.06);
  ctx.closePath();
  fillAndLead('#A8233E', leadW * 0.8);

  ctx.beginPath();
  ctx.arc(0, s * 0.06, s * 0.055, 0, Math.PI * 2);
  fillAndLead('#F4C968', leadW * 0.65);

  // Subtle rainbow specular rim catching the top edge of the raised shield!
  if (shieldRaise > 0.15 && rainbowOnFace > 0.2) {
    const rimGrad = ctx.createLinearGradient(-s * 0.3, -s * 0.48, s * 0.3, -s * 0.24);
    rimGrad.addColorStop(0, `rgba(255, 118, 146, ${0.42 * shieldRaise})`);
    rimGrad.addColorStop(0.5, `rgba(255, 232, 134, ${0.52 * shieldRaise})`);
    rimGrad.addColorStop(1, `rgba(116, 224, 255, ${0.46 * shieldRaise})`);
    ctx.fillStyle = rimGrad;
    ctx.fillRect(-s * 0.42, -s * 0.52, s * 0.84, s * 0.24);
  }
  ctx.restore();

  // Heavy leaded outer shield rim with gilded bevel
  traceShield();
  ctx.strokeStyle = '#111218';
  ctx.lineWidth = leadW * 1.3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(232, 186, 84, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function createStainedGlassScene(): SceneModule {
  let glScene: THREE.Scene | null = null;
  let glCamera: THREE.OrthographicCamera | null = null;
  let glMat: THREE.ShaderMaterial | null = null;
  let glQuad: THREE.Mesh | null = null;

  // Shared live screen coordinates computed during Canvas2D pass & read by WebGL prism shader
  let lastRoseUvX = 0.34;
  let lastRoseUvY = 0.825;
  let lastPrismUvX = 0.555;
  let lastPrismUvY = 0.555;
  let lastVisorUvX = 0.72;
  let lastVisorUvY = 0.613;

  const ensureWebGL = () => {
    if (glScene) return;
    glScene = new THREE.Scene();
    glCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    glMat = new THREE.ShaderMaterial({
      vertexShader: STAINED_GLASS_VERTEX_SHADER,
      fragmentShader: STAINED_GLASS_FRAGMENT_SHADER,
      uniforms: {
        uBaseTex: { value: null },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uBeamTilt: { value: 0 },
        uRainbowOnKnight: { value: 0 },
        uPrismFlash: { value: 0 },
        uTeasePulse: { value: 0 },
        uRoseUv: { value: new THREE.Vector2(0.34, 0.825) },
        uPrismUv: { value: new THREE.Vector2(0.555, 0.555) },
        uKnightVisorUv: { value: new THREE.Vector2(0.72, 0.613) },
        uGhostUv: { value: new THREE.Vector2(0.5, 0.5) },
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
      const baseChoreo = evaluateStainedGlassChoreography(eraLocalTime);
      const sgInter = renderCtx.stainedGlassInteraction;
      const sgFx = sgInter ? evaluateStainedGlassEffects(sgInter.state, sgInter.nowMs) : null;
      const choreo = sgFx
        ? {
            ...baseChoreo,
            prismTiltRad: sgFx.hasPrismOverride ? sgFx.prismTiltRad : baseChoreo.prismTiltRad,
            beamTiltRad: sgFx.hasPrismOverride ? sgFx.beamTiltRad : baseChoreo.beamTiltRad,
            rainbowOnKnight: sgFx.hasPrismOverride
              ? sgFx.rainbowOnKnight
              : baseChoreo.rainbowOnKnight,
            prismFlash: Math.max(baseChoreo.prismFlash, sgFx.prismFlash),
            teasePulse: Math.max(baseChoreo.teasePulse, sgFx.teasePulse),
            knightSquint: Math.max(baseChoreo.knightSquint, sgFx.knightSquintBoost),
            shieldRaise: Math.max(baseChoreo.shieldRaise, sgFx.shieldRaiseBoost),
            headRecoil: Math.max(baseChoreo.headRecoil, sgFx.headRecoilBoost),
            sweatDrop: Math.max(baseChoreo.sweatDrop, sgFx.sweatDropBoost),
            plumeTwitch: baseChoreo.plumeTwitch + sgFx.plumeTwitchBoost,
          }
        : baseChoreo;

      // 1. Deep Cathedral Stone & Midnight Vault Background
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0B1022');
      bg.addColorStop(0.55, '#111830');
      bg.addColorStop(1, '#090D1A');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 2. Parallaxed Cathedral Stained-Glass Windows & Rose Window (Layer 1)
      const bgShift = panelOffsetX * 0.42;
      ctx.save();
      ctx.translate(bgShift, 0);

      const lancetTop = h * 0.14;
      const lancetBottom = h * 0.86;
      const lancetHalfW = Math.min(w * 0.118, h * 0.205);

      // Left, Center-Left (below Rose Window), and Right Gothic Lancet Bays
      drawGothicLancetWindow(
        ctx,
        w * 0.095,
        lancetTop + h * 0.06,
        lancetBottom,
        lancetHalfW * 0.88,
        ['#1B4B92', '#173A78', '#265E9B', '#112752'],
        eraLocalTime,
      );
      drawGothicLancetWindow(
        ctx,
        w * 0.34,
        h * 0.32,
        lancetBottom,
        lancetHalfW * 1.12,
        ['#A3213D', '#7E1A36', '#4E2268', '#1F2A5E'],
        eraLocalTime + 1.2,
      );
      drawGothicLancetWindow(
        ctx,
        w * 0.56,
        lancetTop + h * 0.02,
        lancetBottom,
        lancetHalfW * 0.86,
        ['#1E5A88', '#17446E', '#1E3468', '#101F42'],
        eraLocalTime + 1.9,
      );
      drawGothicLancetWindow(
        ctx,
        w * 0.895,
        lancetTop + h * 0.05,
        lancetBottom,
        lancetHalfW * 0.90,
        ['#133466', '#174454', '#102A54', '#0B1833'],
        eraLocalTime + 2.6,
      );

      // Cathedral vaulted dark stone piers cleanly flanking the Rose Window (zero overlap!)
      const pierXs = [w * 0.205, w * 0.475, w * 0.64];
      ctx.strokeStyle = '#0D0E15';
      ctx.lineWidth = Math.max(11, w * 0.011);
      ctx.beginPath();
      for (const px of pierXs) {
        ctx.moveTo(px, 0);
        ctx.lineTo(px, h * 0.86);
      }
      ctx.stroke();

      // Gilded Gothic stone capitals, pointed vaulting ribs & ceiling keystones
      ctx.strokeStyle = 'rgba(226, 184, 96, 0.30)';
      ctx.lineWidth = 2;
      for (const colX of pierXs) {
        ctx.beginPath();
        ctx.moveTo(colX - 16, h * 0.29);
        ctx.lineTo(colX + 16, h * 0.29);
        ctx.moveTo(colX, h * 0.29);
        ctx.quadraticCurveTo(colX - w * 0.13, h * 0.05, colX - w * 0.24, 0);
        ctx.moveTo(colX, h * 0.29);
        ctx.quadraticCurveTo(colX + w * 0.13, h * 0.05, colX + w * 0.24, 0);
        ctx.stroke();
      }

      // Grand Gothic Rose Window framed cleanly inside the [0.205 .. 0.475] center-left bay!
      const roseX = w * 0.34;
      const roseY = h * 0.175;
      const roseR = Math.min(w, h) * 0.128;
      const roseTime = eraLocalTime + (sgFx ? sgFx.roseChime * 1.4 : 0);
      drawRoseWindow(ctx, roseX, roseY, roseR, roseTime);

      // Interactive Rose Window radiant stained-glass chime burst & hover gleam
      if (sgFx && sgFx.roseChime > 0.02) {
        ctx.save();
        const chimeR = roseR * (1.28 + sgFx.roseChime * 0.55);
        const halo = ctx.createRadialGradient(roseX, roseY, roseR * 0.18, roseX, roseY, chimeR);
        halo.addColorStop(0, `rgba(255, 245, 200, ${sgFx.roseChime * 0.48})`);
        halo.addColorStop(0.5, `rgba(244, 178, 76, ${sgFx.roseChime * 0.28})`);
        halo.addColorStop(0.8, `rgba(116, 208, 255, ${sgFx.roseChime * 0.16})`);
        halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(roseX, roseY, chimeR, 0, Math.PI * 2);
        ctx.fill();

        // 12 stained-glass chime starburst petals radiating outward
        const rayCount = 12;
        for (let i = 0; i < rayCount; i++) {
          const ang = (i / rayCount) * Math.PI * 2 + sgFx.roseChime * 0.35;
          const r0 = roseR * 0.96;
          const r1 = roseR * (1.16 + sgFx.roseChime * 0.44);
          ctx.strokeStyle =
            i % 3 === 0
              ? `rgba(255, 232, 152, ${sgFx.roseChime * 0.82})`
              : i % 3 === 1
                ? `rgba(130, 224, 255, ${sgFx.roseChime * 0.72})`
                : `rgba(255, 140, 182, ${sgFx.roseChime * 0.72})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(roseX + Math.cos(ang) * r0, roseY + Math.sin(ang) * r0);
          ctx.lineTo(roseX + Math.cos(ang) * r1, roseY + Math.sin(ang) * r1);
          ctx.stroke();
        }
        ctx.restore();
      } else if (sgInter?.state.hoveredTarget === 'rose') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 228, 150, 0.46)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(roseX, roseY, roseR * 1.07, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      lastRoseUvX = (roseX + bgShift) / w;
      lastRoseUvY = 1 - roseY / h;

      ctx.restore();

      // 3. Perspective Gothic Stone Nave Floor + Live Projected Rainbow Floor Puddle
      drawCathedralNaveFloor(
        ctx,
        w,
        h,
        choreo.rainbowOnKnight,
        choreo.beamTiltRad,
        eraLocalTime,
      );

      // 4. Midground Cathedral Props & Sculpted Gothic Knight Niche (Layer 2)
      const midShift = panelOffsetX * 0.78;
      ctx.save();
      ctx.translate(midShift, 0);

      // Left foreground wrought-iron cathedral candelabra + interactive flame flare!
      const candX = w * 0.155;
      const candY = h * 0.885;
      const candScale = Math.min(w, h) * 0.21;
      drawGothicCandelabra(ctx, candX, candY, candScale, eraLocalTime);
      if (sgFx && sgFx.candleFlare > 0.02) {
        ctx.save();
        const flare = sgFx.candleFlare;
        const candleOffsets = [-candScale * 0.34, 0, candScale * 0.34];
        const flameYBase = candY - candScale * 1.48;
        for (let ci = 0; ci < candleOffsets.length; ci++) {
          const fx = candX + candleOffsets[ci];
          const fy = flameYBase - (ci === 1 ? candScale * 0.14 : 0);
          const fGrad = ctx.createRadialGradient(fx, fy, 4, fx, fy, candScale * (0.42 + flare * 0.35));
          fGrad.addColorStop(0, `rgba(255, 248, 206, ${flare * 0.78})`);
          fGrad.addColorStop(0.42, `rgba(255, 178, 66, ${flare * 0.42})`);
          fGrad.addColorStop(1, 'rgba(255, 130, 30, 0)');
          ctx.fillStyle = fGrad;
          ctx.beginPath();
          ctx.arc(fx, fy, candScale * (0.42 + flare * 0.35), 0, Math.PI * 2);
          ctx.fill();

          // Rising golden candle embers
          for (let em = 0; em < 3; em++) {
            const rise = ((1 - flare) * 52 + em * 16) % 64;
            const ex = fx + Math.sin(eraLocalTime * 6 + ci * 2 + em) * 8;
            const ey = fy - 12 - rise;
            ctx.fillStyle = `rgba(255, 232, 150, ${flare * (1 - rise / 68)})`;
            ctx.beginPath();
            ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      const knightScale = Math.min(w, h) * 0.228;
      const knightX = w * 0.72;
      const knightY = h * 0.555;

      // Recessed Gothic pointed stone niche with pinnacle spires & heraldic pennants
      ctx.save();
      const nicheW = knightScale * 1.12;
      const nicheTop = knightY - knightScale * 1.56;
      const nicheBottom = h * 0.865;

      // Flanking royal crimson-and-gold heraldic pennants
      drawHeraldicPennant(ctx, knightX - nicheW * 1.06, nicheTop + knightScale * 0.48, knightScale * 0.28, knightScale * 1.05, eraLocalTime, 0.3);
      drawHeraldicPennant(ctx, knightX + nicheW * 1.06, nicheTop + knightScale * 0.48, knightScale * 0.28, knightScale * 1.05, eraLocalTime, 2.1);

      // Niche pointed arch canopy
      ctx.beginPath();
      ctx.moveTo(knightX - nicheW, nicheBottom);
      ctx.lineTo(knightX - nicheW, knightY - knightScale * 0.55);
      ctx.bezierCurveTo(
        knightX - nicheW,
        nicheTop + knightScale * 0.36,
        knightX - nicheW * 0.42,
        nicheTop + knightScale * 0.08,
        knightX,
        nicheTop,
      );
      ctx.bezierCurveTo(
        knightX + nicheW * 0.42,
        nicheTop + knightScale * 0.08,
        knightX + nicheW,
        nicheTop + knightScale * 0.36,
        knightX + nicheW,
        knightY - knightScale * 0.55,
      );
      ctx.lineTo(knightX + nicheW, nicheBottom);
      ctx.closePath();
      const stoneGrad = ctx.createLinearGradient(knightX, nicheTop, knightX, nicheBottom);
      stoneGrad.addColorStop(0, 'rgba(13, 16, 28, 0.92)');
      stoneGrad.addColorStop(0.55, 'rgba(18, 22, 38, 0.88)');
      stoneGrad.addColorStop(1, 'rgba(10, 13, 24, 0.94)');
      ctx.fillStyle = stoneGrad;
      ctx.fill();
      ctx.strokeStyle = '#0D0E15';
      ctx.lineWidth = Math.max(5, knightScale * 0.045);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(226, 184, 96, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Gothic niche apex finial cross
      ctx.strokeStyle = '#E4B24C';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(knightX, nicheTop);
      ctx.lineTo(knightX, nicheTop - knightScale * 0.22);
      ctx.moveTo(knightX - knightScale * 0.08, nicheTop - knightScale * 0.14);
      ctx.lineTo(knightX + knightScale * 0.08, nicheTop - knightScale * 0.14);
      ctx.stroke();
      ctx.restore();

      // Draw the upgraded articulated Stained-Glass Knight
      drawStainedGlassKnight(ctx, knightX, knightY, knightScale, {
        squint: choreo.knightSquint,
        rainbowOnFace: choreo.rainbowOnKnight,
        plumeTwitch: choreo.plumeTwitch,
        shieldRaise: choreo.shieldRaise,
        headRecoil: choreo.headRecoil,
        sweatDrop: choreo.sweatDrop,
        knightBlink: choreo.knightBlink,
        teasePulse: choreo.teasePulse,
        t: eraLocalTime,
      });

      // Record exact visor world coordinates for the WebGL rainbow caustic pool
      const visorX = knightX + midShift + choreo.headRecoil * knightScale * 0.07;
      const visorY = knightY - knightScale * 0.72 - choreo.headRecoil * knightScale * 0.03;
      lastVisorUvX = visorX / w;
      lastVisorUvY = 1 - visorY / h;

      // 5. Hero Interactive Prop: Hanging Brass-and-Crystal Prism Sun-Catcher
      const prismPivotX = w * 0.555;
      const prismChainLen = h * 0.445;
      const prismInfo = drawHangingPrism(
        ctx,
        prismPivotX,
        0,
        prismChainLen,
        choreo.prismTiltRad,
        choreo.prismFlash,
        eraLocalTime,
      );

      // Subtle golden interactive bezel ring when hovering or dragging the crystal prism
      if (sgInter?.state.hoveredTarget === 'prism' || sgInter?.state.draggingPrism) {
        ctx.save();
        ctx.strokeStyle = sgInter.state.draggingPrism
          ? 'rgba(255, 246, 198, 0.88)'
          : 'rgba(255, 232, 154, 0.56)';
        ctx.lineWidth = sgInter.state.draggingPrism ? 2.6 : 1.8;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(prismInfo.prismX, prismInfo.prismY, 44, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      lastPrismUvX = (prismInfo.prismX + midShift) / w;
      lastPrismUvY = 1 - prismInfo.prismY / h;

      // Crisp prismatic sparkle motes flicking directly from the crystal prism toward knight's visor!
      if (choreo.prismFlash > 0.06) {
        ctx.save();
        const px0 = prismInfo.prismX;
        const py0 = prismInfo.prismY;
        const tx = knightX;
        const ty = knightY - knightScale * 0.72;
        for (let i = 0; i < 10; i++) {
          const u = ((i / 10) + eraLocalTime * 0.72) % 1;
          const sx = px0 + (tx - px0) * u;
          const sy =
            py0 +
            (ty - py0) * u +
            Math.sin(eraLocalTime * 7.5 + i * 1.9) * (6 + u * 8) -
            choreo.teasePulse * Math.sin(u * Math.PI) * 18;
          const sr = (2.0 + (i % 3) * 1.3) * choreo.prismFlash;
          ctx.fillStyle = i % 3 === 0 ? '#FFE699' : i % 3 === 1 ? '#8EE6FF' : '#FF9FC2';
          ctx.globalAlpha = (1 - Math.abs(u - 0.5) * 1.2) * choreo.prismFlash;
          ctx.beginPath();
          ctx.moveTo(sx, sy - sr * 1.8);
          ctx.lineTo(sx + sr, sy);
          ctx.lineTo(sx, sy + sr * 1.8);
          ctx.lineTo(sx - sr, sy);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();

      // 6. Hero Opalescent Stained-Glass Little Ghost physically gripping the hanging prism ring!
      const ghostX = ghost.screenX * w;
      const ghostY = ghost.screenY * h;
      const ghostR = Math.max(46, Math.min(70, Math.min(w, h) * 0.074));

      if (ghost.visibleInCorridor) {
        // Compute local right-hand vector pointing straight toward the prism's golden grip ring
        const worldGripX = prismInfo.gripX + midShift;
        const worldGripY = prismInfo.gripY;
        const targetDx = Math.max(-0.4, Math.min(1.38, (worldGripX - ghostX) / ghostR));
        const targetDy = Math.max(-0.95, Math.min(0.65, (worldGripY - ghostY) / ghostR));
        const np = choreo.nudgeProgress;

        const ghostWithPrismGrip: GhostState =
          np > 0.02
            ? {
                ...ghost,
                expression: 'mischievous',
                lookX: 0.85,
                lookY: -0.22,
                tilt: ghost.tilt + np * 0.14 + choreo.teasePulse * 0.08,
                rightHand: {
                  ...ghost.rightHand,
                  dx: ghost.rightHand.dx + (targetDx - ghost.rightHand.dx) * np,
                  dy: ghost.rightHand.dy + (targetDy - ghost.rightHand.dy) * np,
                  rotation: -0.52 * np - choreo.teasePulse * 0.18,
                },
                leftHand: {
                  ...ghost.leftHand,
                  dx: ghost.leftHand.dx - np * 0.12,
                  dy: ghost.leftHand.dy - np * 0.14,
                  rotation: 0.35 * np,
                },
              }
            : ghost;

        drawStyledGhost(ctx, ghostX, ghostY, ghostWithPrismGrip, {
          radius: ghostR,
          style: 'stainedGlass',
          time: eraLocalTime,
        });
      }

      // 7. Floating Cathedral Sunbeam Dust Motes (Layer 4)
      ctx.save();
      for (let i = 0; i < 22; i++) {
        const seed = 200 + i * 37;
        const mx = ((Math.sin(seed) * 0.5 + 0.5) * w + eraLocalTime * (9 + (i % 4) * 3)) % w;
        const my = ((Math.cos(seed * 1.4) * 0.5 + 0.5) * h + Math.sin(eraLocalTime * 1.6 + i) * 14 + h) % h;
        const mr = 1.4 + (i % 3) * 0.9;
        ctx.fillStyle = i % 3 === 0 ? '#FBE3A2' : i % 3 === 1 ? '#9CE4FF' : '#F4A6BD';
        ctx.globalAlpha = 0.24 + 0.22 * Math.sin(eraLocalTime * 2.5 + i);
        ctx.beginPath();
        ctx.arc(mx, my, mr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 8. Adaptive Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    renderWebGL(webglCtx: WebGLSceneRenderContext, ghost: GhostState): THREE.Texture | null {
      ensureWebGL();
      if (!glScene || !glCamera || !glMat) return null;

      webglCtx.renderCanvas2d();

      const baseChoreo = evaluateStainedGlassChoreography(webglCtx.eraLocalTime);
      const sgFx = webglCtx.stainedGlassInteraction
        ? evaluateStainedGlassEffects(
            webglCtx.stainedGlassInteraction.state,
            webglCtx.stainedGlassInteraction.nowMs,
          )
        : null;
      const beamTiltRad = sgFx?.hasPrismOverride ? sgFx.beamTiltRad : baseChoreo.beamTiltRad;
      const rainbowOnKnight = sgFx?.hasPrismOverride
        ? sgFx.rainbowOnKnight
        : baseChoreo.rainbowOnKnight;
      const prismFlash = Math.min(
        1,
        Math.max(baseChoreo.prismFlash, sgFx?.prismFlash ?? 0) + (sgFx?.roseChime ?? 0) * 0.25,
      );
      const teasePulse = Math.max(baseChoreo.teasePulse, sgFx?.teasePulse ?? 0);

      glMat.uniforms.uBaseTex.value = webglCtx.canvas2dTexture;
      glMat.uniforms.uTime.value = webglCtx.eraLocalTime;
      glMat.uniforms.uResolution.value.set(webglCtx.target.width, webglCtx.target.height);
      glMat.uniforms.uBeamTilt.value = beamTiltRad;
      glMat.uniforms.uRainbowOnKnight.value = rainbowOnKnight;
      glMat.uniforms.uPrismFlash.value = prismFlash;
      glMat.uniforms.uTeasePulse.value = teasePulse;
      glMat.uniforms.uRoseUv.value.set(lastRoseUvX, lastRoseUvY);
      glMat.uniforms.uPrismUv.value.set(lastPrismUvX, lastPrismUvY);
      glMat.uniforms.uKnightVisorUv.value.set(lastVisorUvX, lastVisorUvY);
      glMat.uniforms.uGhostUv.value.set(ghost.screenX, 1.0 - ghost.screenY);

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
