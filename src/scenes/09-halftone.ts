import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateHalftoneChoreography } from './stage3Choreography';
import {
  applyHalftoneInteractionToChoreo,
  type HalftoneInteractiveEffects,
} from './halftoneInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'halftone')!;

/** Cached offscreen angled Ben-Day halftone pattern tiles for crisp, fast 1960s CMYK print screens. */
interface BenDayPalette {
  cyan: CanvasPattern | null;
  magenta: CanvasPattern | null;
  yellow: CanvasPattern | null;
  ink: CanvasPattern | null;
  cyanDense: CanvasPattern | null;
}

function createAngledDotTile(
  color: string,
  spacing: number,
  dotRadius: number,
  angleDeg: number,
): HTMLCanvasElement {
  const tile = document.createElement('canvas');
  const size = Math.max(24, Math.round(spacing * 4));
  tile.width = size;
  tile.height = size;
  const tctx = tile.getContext('2d');
  if (!tctx) return tile;

  tctx.fillStyle = color;
  tctx.save();
  tctx.translate(size * 0.5, size * 0.5);
  tctx.rotate((angleDeg * Math.PI) / 180);
  const span = size * 1.1;
  for (let y = -span; y <= span; y += spacing) {
    const rowShift = Math.round(y / spacing) % 2 === 0 ? 0 : spacing * 0.5;
    for (let x = -span; x <= span; x += spacing) {
      tctx.beginPath();
      tctx.arc(x + rowShift, y, dotRadius, 0, Math.PI * 2);
      tctx.fill();
    }
  }
  tctx.restore();
  return tile;
}

function buildBenDayPalette(ctx: CanvasRenderingContext2D): BenDayPalette {
  return {
    cyan: ctx.createPattern(createAngledDotTile('rgba(43, 125, 168, 0.25)', 10, 2.05, 15), 'repeat'),
    cyanDense: ctx.createPattern(createAngledDotTile('rgba(28, 92, 132, 0.34)', 8, 2.1, 15), 'repeat'),
    magenta: ctx.createPattern(createAngledDotTile('rgba(212, 72, 59, 0.20)', 10, 1.95, 75), 'repeat'),
    yellow: ctx.createPattern(createAngledDotTile('rgba(226, 176, 44, 0.24)', 10, 2.1, 45), 'repeat'),
    ink: ctx.createPattern(createAngledDotTile('rgba(20, 19, 18, 0.16)', 9, 1.7, 30), 'repeat'),
  };
}

/** Helper to fill a rectangle with a pre-cached CMYK Ben-Day dot pattern. */
function fillPatternRect(
  ctx: CanvasRenderingContext2D,
  pattern: CanvasPattern | null,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  if (!pattern) return;
  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(x, y, w, h);
  ctx.restore();
}

/** Draws a bold graphic 1960s Roy-Lichtenstein-style comic cloud with halftone underside. */
function drawComicCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  benDay: BenDayPalette,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(-64, 16);
    ctx.bezierCurveTo(-76, 14, -76, -8, -52, -10);
    ctx.bezierCurveTo(-50, -32, -18, -38, -4, -22);
    ctx.bezierCurveTo(10, -40, 44, -34, 48, -12);
    ctx.bezierCurveTo(72, -12, 76, 14, 58, 16);
    ctx.closePath();
  };

  // Subtle CMYK cyan misregistration offset shadow
  ctx.save();
  ctx.translate(2.5, 2.5);
  trace();
  ctx.fillStyle = 'rgba(43, 125, 168, 0.35)';
  ctx.fill();
  ctx.restore();

  trace();
  ctx.fillStyle = '#FFFDF5';
  ctx.fill();

  // Halftone blue shading along lower cloud belly
  ctx.save();
  ctx.clip();
  fillPatternRect(ctx, benDay.cyanDense, -80, 0, 160, 24);
  ctx.restore();

  trace();
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the upgraded 1960s Pop-Art / Noir Metropolis Rooftop Nocturne in the left comic panel:
 * sweeping searchlights, halftone clouds, 3-layer Art Deco skyline, water tower, rooftop billboard,
 * zigzag fire escape, streetlamp cone & cruising vintage yellow cab!
 */
function drawComicMetropolisPanel(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  pw: number,
  ph: number,
  t: number,
  benDay: BenDayPalette,
  taxiHonk = 0,
  taxiHovered = false,
): void {
  ctx.save();
  const baseY = py + ph;

  // 1. Rich Twilight Comic Sky Gradient + Layered CMYK Ben-Day Sky Screen
  const skyGrad = ctx.createLinearGradient(px, py, px, baseY);
  skyGrad.addColorStop(0, '#A5D2E8');
  skyGrad.addColorStop(0.54, '#D6EAF4');
  skyGrad.addColorStop(0.84, '#F5E4B2');
  skyGrad.addColorStop(1, '#EFC678');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(px, py, pw, ph);

  fillPatternRect(ctx, benDay.cyan, px, py, pw, ph * 0.68);
  fillPatternRect(ctx, benDay.yellow, px, py + ph * 0.56, pw, ph * 0.44);

  // 2. Sweeping 1960s Metropolis Searchlight Beams crossing the halftone sky
  const beamSweepA = Math.sin(t * 0.85) * 0.14;
  const beamSweepB = Math.cos(t * 0.72 + 1.1) * 0.12;
  const searchlights = [
    { ox: px + pw * 0.22, oy: baseY - ph * 0.18, angle: -1.16 + beamSweepA, spread: 0.12 },
    { ox: px + pw * 0.74, oy: baseY - ph * 0.22, angle: -1.96 + beamSweepB, spread: 0.11 },
  ];
  for (const sl of searchlights) {
    const len = ph * 1.18;
    const beamGrad = ctx.createLinearGradient(sl.ox, sl.oy, sl.ox + Math.cos(sl.angle) * len, sl.oy + Math.sin(sl.angle) * len);
    beamGrad.addColorStop(0, 'rgba(255, 246, 178, 0.55)');
    beamGrad.addColorStop(0.65, 'rgba(255, 250, 210, 0.22)');
    beamGrad.addColorStop(1, 'rgba(255, 253, 240, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(sl.ox, sl.oy);
    ctx.lineTo(sl.ox + Math.cos(sl.angle - sl.spread) * len, sl.oy + Math.sin(sl.angle - sl.spread) * len);
    ctx.lineTo(sl.ox + Math.cos(sl.angle + sl.spread) * len, sl.oy + Math.sin(sl.angle + sl.spread) * len);
    ctx.closePath();
    ctx.fill();
  }

  // Dramatic 1960s comic speedlines radiating softly behind skyline center
  ctx.strokeStyle = 'rgba(255, 253, 244, 0.45)';
  ctx.lineWidth = 2.4;
  const sunX = px + pw * 0.54;
  const sunY = py + ph * 0.52;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(sunX + Math.cos(a) * 84, sunY + Math.sin(a) * 84);
    ctx.lineTo(sunX + Math.cos(a) * Math.max(pw, ph), sunY + Math.sin(a) * Math.max(pw, ph));
    ctx.stroke();
  }

  // 3. Graphic Yellow Comic Moon with Halftone Halo & Drifting Comic Clouds
  const moonX = px + pw * 0.78;
  const moonY = py + ph * 0.21;
  ctx.save();
  // Dotted yellow halo
  ctx.beginPath();
  ctx.arc(moonX, moonY, 44, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(248, 224, 114, 0.42)';
  ctx.fill();
  // CMYK registration offset behind moon
  ctx.beginPath();
  ctx.arc(moonX + 3, moonY + 2, 29, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(212, 72, 59, 0.34)';
  ctx.fill();
  // Moon disc
  ctx.beginPath();
  ctx.arc(moonX, moonY, 29, 0, Math.PI * 2);
  ctx.fillStyle = '#FAD952';
  ctx.fill();
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Crescent crater arc inside moon
  ctx.fillStyle = 'rgba(217, 152, 36, 0.38)';
  ctx.beginPath();
  ctx.arc(moonX + 8, moonY - 5, 7, 0, Math.PI * 2);
  ctx.arc(moonX - 7, moonY + 8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const cloudDrift = Math.sin(t * 0.45) * 9;
  drawComicCloud(ctx, px + pw * 0.62 + cloudDrift, py + ph * 0.27, 0.62, benDay);
  drawComicCloud(ctx, px + pw * 0.36 - cloudDrift * 0.7, py + ph * 0.33, 0.52, benDay);

  // 4. Far Skyline Layer — Pale Slate-Cyan Art Deco Stepped Towers
  const farTowers = [
    { x: 0.04, w: 0.14, h: 0.58, spire: true },
    { x: 0.23, w: 0.16, h: 0.52, spire: false },
    { x: 0.46, w: 0.15, h: 0.63, spire: true },
    { x: 0.68, w: 0.14, h: 0.55, spire: false },
    { x: 0.84, w: 0.16, h: 0.49, spire: true },
  ];
  for (const ft of farTowers) {
    const fx = px + ft.x * pw;
    const fw = ft.w * pw;
    const fh = ft.h * ph;
    const fy = baseY - fh;
    ctx.fillStyle = '#6A9AB8';
    ctx.strokeStyle = '#1C394E';
    ctx.lineWidth = 2;
    // Art Deco stepped crown
    ctx.beginPath();
    ctx.moveTo(fx, baseY);
    ctx.lineTo(fx, fy + 24);
    ctx.lineTo(fx + fw * 0.16, fy + 24);
    ctx.lineTo(fx + fw * 0.16, fy + 10);
    ctx.lineTo(fx + fw * 0.34, fy + 10);
    ctx.lineTo(fx + fw * 0.34, fy);
    ctx.lineTo(fx + fw * 0.66, fy);
    ctx.lineTo(fx + fw * 0.66, fy + 10);
    ctx.lineTo(fx + fw * 0.84, fy + 10);
    ctx.lineTo(fx + fw * 0.84, fy + 24);
    ctx.lineTo(fx + fw, fy + 24);
    ctx.lineTo(fx + fw, baseY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (ft.spire) {
      ctx.beginPath();
      ctx.moveTo(fx + fw * 0.5, fy);
      ctx.lineTo(fx + fw * 0.5, fy - 28);
      ctx.stroke();
      // Blinking crimson rooftop aircraft beacon
      const blink = 0.55 + 0.45 * Math.sin(t * 5.2 + ft.x * 12);
      ctx.fillStyle = `rgba(217, 66, 53, ${blink})`;
      ctx.beginPath();
      ctx.arc(fx + fw * 0.5, fy - 29, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 5. Midground Bold Comic Skyscrapers with Crosshatched Shadow Faces, Water Tower & Billboard
  const buildings = [
    { x: -0.01, w: 0.22, h: 0.47, col: '#244F6D', shadowCol: '#15344A', hasFireEscape: true },
    { x: 0.19, w: 0.21, h: 0.39, col: '#2D6080', shadowCol: '#1B4058', hasWaterTower: true },
    { x: 0.38, w: 0.22, h: 0.33, col: '#1E4460', shadowCol: '#112B3F', hasBillboard: true },
    { x: 0.58, w: 0.22, h: 0.48, col: '#275575', shadowCol: '#16374E', hasSpire: true },
    { x: 0.78, w: 0.23, h: 0.37, col: '#1D415B', shadowCol: '#11293B' },
  ];

  for (const b of buildings) {
    const bx = px + b.x * pw;
    const bw = b.w * pw;
    const bh = b.h * ph;
    const by = baseY - bh;

    // Building facade
    ctx.fillStyle = b.col;
    ctx.strokeStyle = '#141312';
    ctx.lineWidth = 3;
    ctx.fillRect(bx, by, bw, bh);

    // Bold noir ink shadow band on right third of each building
    ctx.fillStyle = b.shadowCol;
    ctx.fillRect(bx + bw * 0.7, by, bw * 0.3, bh);
    // Crisp cornice roof cap
    ctx.fillStyle = '#141312';
    ctx.fillRect(bx - 3, by - 4, bw + 6, 7);
    ctx.strokeRect(bx, by, bw, bh);

    // Classic wooden rooftop water tower on stilts!
    if (b.hasWaterTower) {
      const wx = bx + bw * 0.52;
      ctx.strokeStyle = '#141312';
      ctx.lineWidth = 2.4;
      // Stilts + cross-bracing
      ctx.beginPath();
      ctx.moveTo(wx - 16, by);
      ctx.lineTo(wx - 12, by - 22);
      ctx.moveTo(wx + 16, by);
      ctx.lineTo(wx + 12, by - 22);
      ctx.moveTo(wx - 15, by - 6);
      ctx.lineTo(wx + 13, by - 19);
      ctx.moveTo(wx + 15, by - 6);
      ctx.lineTo(wx - 13, by - 19);
      ctx.stroke();
      // Wooden tank barrel
      ctx.fillStyle = '#B87C44';
      ctx.fillRect(wx - 18, by - 48, 36, 26);
      ctx.strokeRect(wx - 18, by - 48, 36, 26);
      // Metal hoops
      ctx.beginPath();
      ctx.moveTo(wx - 18, by - 39);
      ctx.lineTo(wx + 18, by - 39);
      ctx.moveTo(wx - 18, by - 30);
      ctx.lineTo(wx + 18, by - 30);
      ctx.stroke();
      // Conical roof
      ctx.fillStyle = '#D94235';
      ctx.beginPath();
      ctx.moveTo(wx - 21, by - 48);
      ctx.lineTo(wx, by - 64);
      ctx.lineTo(wx + 21, by - 48);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Rooftop 1960s comic billboard ("NIGHT BEAT")
    if (b.hasBillboard) {
      const bbx = bx + bw * 0.08;
      const bbw = bw * 0.86;
      const bbh = 34;
      const bby = by - bbh - 14;
      ctx.strokeStyle = '#141312';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(bbx + 12, by);
      ctx.lineTo(bbx + 12, bby + bbh);
      ctx.moveTo(bbx + bbw - 12, by);
      ctx.lineTo(bbx + bbw - 12, bby + bbh);
      ctx.stroke();

      // CMYK offset shadow
      ctx.fillStyle = '#2B7DA8';
      ctx.fillRect(bbx + 3, bby + 3, bbw, bbh);
      ctx.fillStyle = '#F8E378';
      ctx.fillRect(bbx, bby, bbw, bbh);
      ctx.strokeStyle = '#141312';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bbx, bby, bbw, bbh);

      ctx.fillStyle = '#D94235';
      ctx.font = '900 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NIGHT BEAT', bbx + bbw * 0.5, bby + 21);
    }

    // Lit comic apartment windows (warm yellow + cyan TV glow)
    const cols = 3;
    const rows = Math.max(3, Math.floor((bh - 34) / 34));
    const padX = bw * 0.11;
    const usableW = bw * 0.62;
    const winW = (usableW - (cols - 1) * 6) / cols;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hash = (r * 7 + c * 5 + Math.round(b.x * 23)) % 5;
        if (hash === 0) continue;
        const wx = bx + padX + c * (winW + 6);
        const wy = by + 16 + r * 32;
        if (wy + 18 > baseY - 38) continue;
        ctx.fillStyle = hash === 1 ? '#8CD4F0' : '#FBE274';
        ctx.fillRect(wx, wy, winW, 16);
        // Tiny blind line across top of window
        ctx.fillStyle = 'rgba(20, 19, 18, 0.25)';
        ctx.fillRect(wx, wy, winW, 4);
        ctx.strokeStyle = '#141312';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(wx, wy, winW, 16);
      }
    }

    // Zigzag wrought-iron fire escape climbing the left building!
    if (b.hasFireEscape) {
      ctx.strokeStyle = '#141312';
      ctx.lineWidth = 2.2;
      const fx = bx + bw * 0.54;
      const fw = bw * 0.42;
      for (let lvl = 0; lvl < 3; lvl++) {
        const fy = by + 44 + lvl * 56;
        if (fy + 40 > baseY - 24) break;
        // Balcony landing + railing
        ctx.strokeRect(fx, fy, fw, 14);
        for (let bar = 8; bar < fw; bar += 8) {
          ctx.beginPath();
          ctx.moveTo(fx + bar, fy);
          ctx.lineTo(fx + bar, fy + 14);
          ctx.stroke();
        }
        // Diagonal iron stairs to next level
        ctx.beginPath();
        ctx.moveTo(lvl % 2 === 0 ? fx + 4 : fx + fw - 4, fy + 14);
        ctx.lineTo(lvl % 2 === 0 ? fx + fw - 4 : fx + 4, fy + 56);
        ctx.stroke();
      }
    }
  }

  // 6. Street-Level Foreground Curb, Glowing Streetlamp & Vintage 1960s Yellow Cab!
  const streetH = 38;
  const streetY = baseY - streetH;
  ctx.fillStyle = '#1C2636';
  ctx.fillRect(px, streetY, pw, streetH);
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(px, streetY);
  ctx.lineTo(px + pw, streetY);
  ctx.stroke();

  // Dashed white comic lane dashes
  ctx.fillStyle = '#F7F1E2';
  for (let lx = px + 18; lx < px + pw - 20; lx += 44) {
    ctx.fillRect(lx, streetY + 18, 22, 4);
  }

  // Curved streetlamp with warm halftone cone on left-center curb (clear of bottom-left caption!)
  const lampX = px + pw * 0.44;
  const lampTopY = streetY - 64;
  ctx.save();
  ctx.fillStyle = 'rgba(250, 225, 118, 0.28)';
  ctx.beginPath();
  ctx.moveTo(lampX + 12, lampTopY + 6);
  ctx.lineTo(lampX - 28, streetY + 12);
  ctx.lineTo(lampX + 52, streetY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(lampX, streetY + 2);
  ctx.lineTo(lampX, lampTopY + 10);
  ctx.quadraticCurveTo(lampX, lampTopY, lampX + 14, lampTopY + 2);
  ctx.stroke();
  ctx.fillStyle = '#FFF7B8';
  ctx.beginPath();
  ctx.arc(lampX + 13, lampTopY + 6, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Classic 1960s Yellow Checkerboard Taxi Cab gently rolling along the bottom edge!
  const cabX = px + pw * 0.56 + Math.sin(t * 0.75) * 14;
  const cabY = streetY + 8 - (taxiHonk > 0.05 ? Math.sin(taxiHonk * Math.PI * 3) * 3 : 0);
  ctx.save();
  // Headlight beam (flares brightly on honk!)
  const beamBoost = 0.42 + taxiHonk * 0.48;
  ctx.fillStyle = `rgba(255, 245, 168, ${beamBoost})`;
  ctx.beginPath();
  ctx.moveTo(cabX + 46, cabY - 4);
  ctx.lineTo(cabX + 104 + taxiHonk * 55, cabY - 14 - taxiHonk * 10);
  ctx.lineTo(cabX + 104 + taxiHonk * 55, cabY + 6 + taxiHonk * 10);
  ctx.closePath();
  ctx.fill();
  if (taxiHovered) {
    ctx.strokeStyle = 'rgba(248, 227, 120, 0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.strokeRect(cabX - 46, cabY - 40, 98, 52);
    ctx.setLineDash([]);
  }
  // Cab body
  ctx.fillStyle = '#F7C942';
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(cabX - 38, cabY - 16, 84, 18, 4);
  ctx.fill();
  ctx.stroke();
  // Cab cabin roof
  ctx.beginPath();
  ctx.moveTo(cabX - 22, cabY - 16);
  ctx.lineTo(cabX - 12, cabY - 30);
  ctx.lineTo(cabX + 18, cabY - 30);
  ctx.lineTo(cabX + 30, cabY - 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cabin windows
  ctx.fillStyle = '#9ED8F0';
  ctx.fillRect(cabX - 10, cabY - 26, 13, 9);
  ctx.fillRect(cabX + 6, cabY - 26, 14, 9);
  // Checkerboard taxi band
  ctx.fillStyle = '#141312';
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(cabX - 24 + i * 10, cabY - 10 + (i % 2) * 3, 5, 3);
  }
  // Tiny rooftop TAXI sign
  ctx.fillStyle = '#FFFDF5';
  ctx.fillRect(cabX - 4, cabY - 35, 14, 5);
  ctx.strokeRect(cabX - 4, cabY - 35, 14, 5);
  // Wheels
  for (const wx of [cabX - 20, cabX + 24]) {
    ctx.fillStyle = '#141312';
    ctx.beginPath();
    ctx.arc(wx, cabY + 3, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFDF5';
    ctx.beginPath();
    ctx.arc(wx, cabY + 3, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (taxiHonk > 0.08) {
    ctx.globalAlpha = Math.min(1, taxiHonk * 1.25);
    drawComicSfxBurst(ctx, cabX + 12, cabY - 62, 'BEEP!', '#F8E378', '#D94235', -0.09, 0.72 + taxiHonk * 0.16);
  }
  ctx.restore();

  // 7. Crisp Comic Narrative Caption Box in BOTTOM-LEFT (100% clear of top-left stamp card!)
  ctx.save();
  const capW = Math.min(242, pw * 0.56);
  const capH = 29;
  const capX = px + 14;
  const capY = baseY - capH - 12;
  ctx.fillStyle = '#141312';
  ctx.fillRect(capX + 3, capY + 3, capW, capH);
  ctx.fillStyle = '#F8E378';
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2.4;
  ctx.fillRect(capX, capY, capW, capH);
  ctx.strokeRect(capX, capY, capW, capH);
  ctx.fillStyle = '#141312';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('11:58 PM — ROOFTOP BEAT...', capX + 10, capY + 19);
  ctx.restore();

  ctx.restore();
}

/**
 * Draws the 1960s Noir Detective Office backdrop inside the right panel:
 * slatted venetian-blind window with comic light shafts, red-yarn clue corkboard,
 * and foreground mahogany desk with green-shaded brass banker's lamp & case files!
 */
function drawNoirOfficeBackdrop(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  benDay: BenDayPalette,
): void {
  ctx.save();
  // Warm golden-ochre noir office wall gradient
  const wallGrad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
  wallGrad.addColorStop(0, '#F5DD9E');
  wallGrad.addColorStop(0.62, '#ECC47A');
  wallGrad.addColorStop(1, '#CFA05C');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(rx, ry, rw, rh);

  fillPatternRect(ctx, benDay.magenta, rx, ry, rw, rh);

  // Recessed Noir Venetian-Blind Window on upper-right wall
  const winW = rw * 0.34;
  const winH = rh * 0.44;
  const winX = rx + rw - winW - 18;
  const winY = ry + 54;

  ctx.fillStyle = '#1E3C56';
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 3;
  ctx.fillRect(winX, winY, winW, winH);
  // Subtle midnight skyline slice visible through blinds
  ctx.fillStyle = '#122638';
  ctx.fillRect(winX + 12, winY + winH * 0.56, winW * 0.32, winH * 0.44);
  ctx.fillRect(winX + winW * 0.52, winY + winH * 0.42, winW * 0.36, winH * 0.58);
  // Slatted venetian blind bars
  for (let by = winY + 10; by < winY + winH - 6; by += 14) {
    ctx.fillStyle = '#D9B26C';
    ctx.fillRect(winX + 3, by, winW - 6, 5.5);
    ctx.fillStyle = '#141312';
    ctx.fillRect(winX + 3, by + 5.5, winW - 6, 1.8);
  }
  ctx.strokeRect(winX, winY, winW, winH);

  // Bold diagonal comic venetian-blind light & shadow shafts sweeping across office wall
  ctx.fillStyle = 'rgba(255, 249, 212, 0.26)';
  for (let i = 0; i < 6; i++) {
    const sy = winY + 14 + i * 32;
    ctx.beginPath();
    ctx.moveTo(winX, sy);
    ctx.lineTo(rx, sy + 52);
    ctx.lineTo(rx, sy + 68);
    ctx.lineTo(winX, sy + 16);
    ctx.closePath();
    ctx.fill();
  }

  // Detective's Evidence Corkboard pinned with Polaroids & Red Investigation Yarn (upper-left!)
  const cbX = rx + 16;
  const cbY = ry + 58;
  const cbW = Math.min(138, rw * 0.34);
  const cbH = Math.min(112, rh * 0.25);

  ctx.fillStyle = '#6E4627';
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2.6;
  ctx.fillRect(cbX, cbY, cbW, cbH);
  ctx.strokeRect(cbX, cbY, cbW, cbH);
  ctx.fillStyle = '#C9965B';
  ctx.fillRect(cbX + 6, cbY + 6, cbW - 12, cbH - 12);
  ctx.strokeRect(cbX + 6, cbY + 6, cbW - 12, cbH - 12);

  // Mini pinned clue cards & ghost suspect sketch
  const pins = [
    { x: cbX + 26, y: cbY + 26, w: 28, h: 32, rot: -0.09, ghostSketch: true },
    { x: cbX + cbW * 0.56, y: cbY + 22, w: 32, h: 26, rot: 0.08, ghostSketch: false },
    { x: cbX + cbW * 0.38, y: cbY + cbH - 36, w: 34, h: 24, rot: -0.05, ghostSketch: false },
  ];
  // Red yarn connecting clues
  ctx.strokeStyle = '#D4483B';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(pins[0].x + 14, pins[0].y + 4);
  ctx.lineTo(pins[1].x + 16, pins[1].y + 4);
  ctx.lineTo(pins[2].x + 17, pins[2].y + 4);
  ctx.lineTo(pins[0].x + 14, pins[0].y + 4);
  ctx.stroke();

  for (const p of pins) {
    ctx.save();
    ctx.translate(p.x + p.w * 0.5, p.y + p.h * 0.5);
    ctx.rotate(p.rot);
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = '#141312';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
    ctx.strokeRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
    if (p.ghostSketch) {
      // Cute tiny suspect ghost doodle on the corkboard!
      ctx.fillStyle = '#2B7DA8';
      ctx.beginPath();
      ctx.arc(0, -2, 6, Math.PI, 0);
      ctx.lineTo(6, 7);
      ctx.lineTo(-6, 7);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#141312';
      ctx.fillRect(-p.w * 0.34, -4, p.w * 0.68, 2);
      ctx.fillRect(-p.w * 0.34, 1, p.w * 0.48, 2);
    }
    // Red thumbtack
    ctx.fillStyle = '#D94235';
    ctx.beginPath();
    ctx.arc(0, -p.h * 0.5 + 3, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws the foreground cluttered Noir Mahogany Desk in the right comic panel
 * (grounds the detective with a green-shaded brass banker's lamp, TOP SECRET folder, coffee mug & rotary phone).
 */
function drawNoirOfficeDesk(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  t: number,
  benDay: BenDayPalette,
  lampFlare = 0,
  lampHovered = false,
): void {
  const deskY = ry + rh - 66;
  const deskH = 66;
  ctx.save();

  // Warm Ben-Day yellow light cone from the green banker's lamp spilling across the desk
  const lampX = rx + rw - 64;
  const lampY = deskY - 46;
  const coneRadius = 130 + lampFlare * 95;
  const coneGrad = ctx.createRadialGradient(lampX - 8, lampY + 18, 6, lampX - 18, deskY + 12, coneRadius);
  coneGrad.addColorStop(0, `rgba(255, 245, 166, ${0.52 + lampFlare * 0.42})`);
  coneGrad.addColorStop(0.55, `rgba(248, 218, 102, ${0.22 + lampFlare * 0.25})`);
  coneGrad.addColorStop(1, 'rgba(248, 218, 102, 0)');
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(lampX - 24, lampY + 6);
  ctx.lineTo(lampX + 20, lampY + 6);
  ctx.lineTo(lampX + 58 + lampFlare * 28, deskY + deskH);
  ctx.lineTo(lampX - 120 - lampFlare * 46, deskY + deskH);
  ctx.closePath();
  ctx.fill();

  // Mahogany desk surface
  ctx.fillStyle = '#6A3E24';
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 3;
  ctx.fillRect(rx, deskY, rw, deskH);
  fillPatternRect(ctx, benDay.ink, rx, deskY + 26, rw, deskH - 26);
  // Desk lip molding
  ctx.fillStyle = '#875130';
  ctx.fillRect(rx, deskY, rw, 14);
  ctx.strokeRect(rx, deskY, rw, 14);
  ctx.strokeRect(rx, deskY, rw, deskH);

  // Stacked TOP SECRET manila case folders on left edge of desk
  ctx.save();
  ctx.translate(rx + 26, deskY - 6);
  ctx.fillStyle = '#E8C97E';
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2.2;
  ctx.fillRect(0, 4, 86, 12);
  ctx.strokeRect(0, 4, 86, 12);
  ctx.fillStyle = '#F7DF9E';
  ctx.fillRect(6, -6, 82, 11);
  ctx.strokeRect(6, -6, 82, 11);
  ctx.fillStyle = '#D94235';
  ctx.font = '700 8.5px "JetBrains Mono", monospace';
  ctx.fillText('CASE #08', 14, 2);
  ctx.restore();

  // Steaming Detective Coffee Mug on desk
  const mugX = rx + rw * 0.34;
  const mugY = deskY - 12;
  ctx.fillStyle = '#FFFDF5';
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(mugX, mugY, 20, 22, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(mugX + 20, mugY + 11, 6, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();
  // Wavy comic ink steam curls
  ctx.strokeStyle = 'rgba(20, 19, 18, 0.55)';
  ctx.lineWidth = 1.6;
  const sw = Math.sin(t * 3.4) * 2.5;
  ctx.beginPath();
  ctx.moveTo(mugX + 7, mugY - 4);
  ctx.quadraticCurveTo(mugX + 4 + sw, mugY - 12, mugX + 8 - sw, mugY - 20);
  ctx.moveTo(mugX + 14, mugY - 5);
  ctx.quadraticCurveTo(mugX + 17 - sw, mugY - 13, mugX + 13 + sw, mugY - 22);
  ctx.stroke();

  // Compact classic black noir rotary telephone beside the coffee mug
  const phX = rx + rw * 0.56;
  const phY = deskY - 6;
  ctx.fillStyle = '#1E1D1C';
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(phX - 14, phY + 12);
  ctx.lineTo(phX - 10, phY - 2);
  ctx.lineTo(phX + 10, phY - 2);
  ctx.lineTo(phX + 14, phY + 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Handset resting on cradle
  ctx.beginPath();
  ctx.roundRect(phX - 17, phY - 7, 34, 6, 3);
  ctx.fill();
  ctx.stroke();
  // Cream rotary dial disc
  ctx.fillStyle = '#F7F1E2';
  ctx.beginPath();
  ctx.arc(phX, phY + 5, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // Classic Green-Shaded Brass Banker's Lamp on right corner of desk!
  ctx.save();
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2.4;
  // Brass pedestal & stem
  ctx.fillStyle = '#DFB247';
  ctx.beginPath();
  ctx.ellipse(lampX, deskY + 4, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(lampX - 3.5, lampY + 6, 7, deskY - lampY - 2);
  ctx.strokeRect(lampX - 3.5, lampY + 6, 7, deskY - lampY - 2);
  // Iconic emerald glass shade
  ctx.fillStyle = '#2B8E5C';
  ctx.beginPath();
  ctx.moveTo(lampX - 28, lampY + 8);
  ctx.quadraticCurveTo(lampX, lampY - 18, lampX + 26, lampY + 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Specular highlight bar on green shade
  ctx.fillStyle = lampFlare > 0.1 || lampHovered ? '#C6FFE0' : '#8FE6B5';
  ctx.fillRect(lampX - 16, lampY - 3, 18, 3.5);
  if (lampHovered) {
    ctx.strokeStyle = 'rgba(255, 250, 210, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(lampX, lampY + 10, 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  ctx.restore();
}

/**
 * Draws the sculpted 1960s CMYK Halftone Noir Detective in the right comic panel:
 * sharp comic-ink crosshatching, halftone shadow dots, shadowed fedora brim,
 * buttoned double-breasted trenchcoat, startled eyes, brass magnifying glass,
 * and dynamic comic reaction bubble when his "!" goes missing!
 */
function drawComicDetective(
  ctx: CanvasRenderingContext2D,
  dx: number,
  dy: number,
  scale: number,
  confusion: number,
  benDay: BenDayPalette,
): void {
  const s = scale;
  const ink = '#141312';
  const lineW = Math.max(3, s * 0.028);

  ctx.save();
  ctx.translate(dx, dy);

  // Classic comic radial starburst speedlines behind startled detective
  ctx.save();
  ctx.strokeStyle = confusion > 0.2 ? 'rgba(212, 72, 59, 0.44)' : 'rgba(212, 72, 59, 0.28)';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 0.5, -s * 0.25 + Math.sin(a) * s * 0.5);
    ctx.lineTo(Math.cos(a) * s * 1.24, -s * 0.25 + Math.sin(a) * s * 1.24);
    ctx.stroke();
  }
  ctx.restore();

  // 1. Double-Breasted Camel-Tan Noir Trenchcoat Shoulders & Comic Ink Hatching
  ctx.beginPath();
  ctx.moveTo(-s * 0.56, s * 0.88);
  ctx.bezierCurveTo(-s * 0.62, s * 0.34, -s * 0.48, s * 0.04, -s * 0.24, -s * 0.04);
  ctx.lineTo(s * 0.24, -s * 0.04);
  ctx.bezierCurveTo(s * 0.48, s * 0.04, s * 0.62, s * 0.34, s * 0.56, s * 0.88);
  ctx.closePath();
  ctx.fillStyle = '#E0B96B';
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW;
  ctx.stroke();

  // Right-side comic shadow crosshatching + halftone ink dots on trenchcoat
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(142, 98, 36, 0.40)';
  ctx.fillRect(s * 0.18, -s * 0.06, s * 0.52, s * 0.96);
  fillPatternRect(ctx, benDay.ink, -s * 0.65, s * 0.12, s * 1.3, s * 0.82);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.6;
  for (let hy = 0; hy < s * 0.85; hy += 11) {
    ctx.beginPath();
    ctx.moveTo(s * 0.22, hy);
    ctx.lineTo(s * 0.55, hy - 14);
    ctx.stroke();
  }
  ctx.restore();

  // Double-breasted coat buttons
  ctx.fillStyle = '#3B2C1A';
  for (const [bx, by] of [
    [-s * 0.16, s * 0.4],
    [s * 0.16, s * 0.4],
    [-s * 0.18, s * 0.58],
    [s * 0.18, s * 0.58],
  ]) {
    ctx.beginPath();
    ctx.arc(bx, by, s * 0.034, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Crisp red tie & white shirt collar V
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.moveTo(-s * 0.14, -s * 0.04);
  ctx.lineTo(0, s * 0.36);
  ctx.lineTo(s * 0.14, -s * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#D4483B';
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, s * 0.02);
  ctx.lineTo(s * 0.05, s * 0.02);
  ctx.lineTo(s * 0.07, s * 0.4);
  ctx.lineTo(0, s * 0.52);
  ctx.lineTo(-s * 0.07, s * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Upturned dramatic noir trenchcoat lapels
  ctx.fillStyle = '#C99E4E';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * s * 0.14, -s * 0.06);
    ctx.lineTo(dir * s * 0.4, -s * 0.18);
    ctx.lineTo(dir * s * 0.28, s * 0.34);
    ctx.lineTo(dir * s * 0.08, s * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 2. Sculpted Expressive Comic Detective Face
  ctx.save();
  ctx.translate(0, -s * 0.34);
  ctx.rotate(confusion * 0.09);

  // Ears
  ctx.fillStyle = '#EBC8A4';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(dir * s * 0.24, s * 0.02, s * 0.055, s * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Face contour
  ctx.fillStyle = '#F7D9B8';
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, -s * 0.18);
  ctx.bezierCurveTo(-s * 0.27, s * 0.08, -s * 0.18, s * 0.28, 0, s * 0.32);
  ctx.bezierCurveTo(s * 0.18, s * 0.28, s * 0.27, s * 0.08, s * 0.24, -s * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Crisp comic shadow cast across forehead & right cheek beneath fedora brim
  ctx.fillStyle = 'rgba(20, 19, 18, 0.22)';
  ctx.beginPath();
  ctx.moveTo(-s * 0.24, -s * 0.18);
  ctx.lineTo(s * 0.24, -s * 0.18);
  ctx.lineTo(s * 0.24, -s * 0.08);
  ctx.quadraticCurveTo(0, -s * 0.05, -s * 0.24, -s * 0.1);
  ctx.closePath();
  ctx.fill();

  // Classic sharp comic nose ridge
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW * 0.68;
  ctx.beginPath();
  ctx.moveTo(-s * 0.02, -s * 0.02);
  ctx.lineTo(-s * 0.07, s * 0.09);
  ctx.lineTo(0, s * 0.1);
  ctx.stroke();

  // Wide startled comic eyes glancing sharply left across the panel gutter!
  for (const dir of [-1, 1]) {
    const ex = -s * 0.04 + dir * s * 0.095;
    ctx.fillStyle = '#FFFDF7';
    ctx.beginPath();
    ctx.ellipse(ex, -s * 0.02, s * 0.058, s * 0.072, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = lineW * 0.72;
    ctx.stroke();

    // Pinpoint startled pupils tracking the thief ghost
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(ex - s * 0.024 - confusion * s * 0.008, -s * 0.02, s * 0.022, 0, Math.PI * 2);
    ctx.fill();

    // Bold expressive arched eyebrows
    ctx.strokeStyle = ink;
    ctx.lineWidth = lineW * 0.85;
    ctx.beginPath();
    ctx.moveTo(ex - s * 0.06, -s * 0.12);
    ctx.quadraticCurveTo(ex, -s * 0.16 - confusion * s * 0.035, ex + s * 0.06, -s * 0.11);
    ctx.stroke();
  }

  // Expressive mouth (startled O -> puzzled wavy grimace when ! is stolen!)
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW * 0.78;
  ctx.lineCap = 'round';
  if (confusion > 0.35) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.09, s * 0.18);
    ctx.quadraticCurveTo(-s * 0.02, s * 0.13, s * 0.04, s * 0.19);
    ctx.quadraticCurveTo(s * 0.08, s * 0.22, s * 0.12, s * 0.16);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#8F2622';
    ctx.beginPath();
    ctx.ellipse(-s * 0.02, s * 0.18, s * 0.056, s * 0.066, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3. Classic Slanted 1960s Cobalt-Blue Noir Fedora Hat
  ctx.save();
  ctx.translate(0, -s * 0.22);
  ctx.rotate(-0.08 + confusion * 0.07);

  ctx.fillStyle = '#2B7DA8';
  ctx.beginPath();
  ctx.moveTo(-s * 0.29, s * 0.04);
  ctx.bezierCurveTo(-s * 0.27, -s * 0.25, -s * 0.08, -s * 0.27, 0, -s * 0.2);
  ctx.bezierCurveTo(s * 0.08, -s * 0.27, s * 0.27, -s * 0.25, s * 0.29, s * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = lineW;
  ctx.stroke();

  // Comic ink crown crease highlight
  ctx.fillStyle = 'rgba(255, 253, 245, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-s * 0.11, -s * 0.12, s * 0.09, s * 0.04, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Crimson fedora ribbon band
  ctx.fillStyle = '#D4483B';
  ctx.fillRect(-s * 0.28, -s * 0.04, s * 0.56, s * 0.075);
  ctx.strokeRect(-s * 0.28, -s * 0.04, s * 0.56, s * 0.075);

  // Wide sweeping brim
  ctx.fillStyle = '#246B91';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.05, s * 0.46, s * 0.088, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Puzzled Speech Bubble ("HUH?!") + Comic Sweatdrop popping above detective while his "!" is stolen!
  if (confusion > 0.12) {
    const popScale = Math.min(1, 0.72 + confusion * 0.28);
    ctx.save();
    ctx.globalAlpha = Math.min(1, confusion * 1.8);

    // Classic comic speech bubble with pointer tail placed in clean golden wall above fedora
    const bx = -s * 0.06;
    const by = -s * 0.76;
    ctx.save();
    ctx.translate(bx, by);
    ctx.scale(popScale, popScale);
    // Cyan CMYK offset shadow
    ctx.fillStyle = 'rgba(43, 125, 168, 0.42)';
    ctx.beginPath();
    ctx.ellipse(3, 3, s * 0.32, s * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.32, s * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tail pointing down toward detective's fedora
    ctx.beginPath();
    ctx.moveTo(-s * 0.06, s * 0.15);
    ctx.lineTo(s * 0.02, s * 0.3);
    ctx.lineTo(s * 0.1, s * 0.15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#2B7DA8';
    ctx.font = `900 ${Math.round(s * 0.17)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('HUH?!', 0, 1);
    ctx.restore();

    // Comic blue sweatdrop beside temple
    ctx.fillStyle = '#6CC8F2';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(s * 0.35, -s * 0.08);
    ctx.quadraticCurveTo(s * 0.42, s * 0.04, s * 0.35, s * 0.08);
    ctx.quadraticCurveTo(s * 0.28, s * 0.04, s * 0.35, -s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();

  // 4. Detective's Sculpted Hand Holding Classic Brass Magnifying Glass (tilts curiously as confusion rises)
  ctx.save();
  ctx.translate(-s * 0.44, s * 0.22);
  ctx.rotate(-0.32 - confusion * 0.24);
  ctx.fillStyle = '#5C3A22';
  ctx.fillRect(-s * 0.04, s * 0.14, s * 0.08, s * 0.28);
  ctx.strokeRect(-s * 0.04, s * 0.14, s * 0.08, s * 0.28);
  // Gloved fist gripping handle
  ctx.fillStyle = '#F5D6B5';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.26, s * 0.085, s * 0.068, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Lens rim & gleaming cyan magnifying glass
  ctx.fillStyle = 'rgba(130, 214, 245, 0.58)';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.165, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#E2B432';
  ctx.lineWidth = 5.5;
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Specular comic gleam on glass
  ctx.strokeStyle = '#FFFDF7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.11, -Math.PI * 0.78, -Math.PI * 0.48);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/** Draws the iconic bold red 1960s comic exclamation mark "!" with CMYK offset registration shadow! */
function drawComicExclamation(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const s = scale;

  const traceBar = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.15 + ox, -s * 0.64 + oy);
    ctx.lineTo(s * 0.15 + ox, -s * 0.64 + oy);
    ctx.lineTo(s * 0.075 + ox, s * 0.08 + oy);
    ctx.lineTo(-s * 0.075 + ox, s * 0.08 + oy);
    ctx.closePath();
  };

  // Authentic 1960s CMYK Cyan misregistration fringe (top-left offset)
  ctx.fillStyle = 'rgba(43, 125, 168, 0.48)';
  traceBar(-3, -2.5);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-3, s * 0.27 - 2.5, s * 0.115, 0, Math.PI * 2);
  ctx.fill();

  // Hard comic ink drop shadow (bottom-right offset)
  ctx.fillStyle = '#141312';
  traceBar(4.5, 4.5);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(4.5, s * 0.27 + 4.5, s * 0.115, 0, Math.PI * 2);
  ctx.fill();

  // Vibrant vermilion-red comic fill + crisp black ink contour
  ctx.fillStyle = '#D94235';
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 3.2;
  traceBar(0, 0);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, s * 0.27, s * 0.115, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Comic glossy white highlight bar
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(-s * 0.065, -s * 0.54, s * 0.042, s * 0.36);

  ctx.restore();
}

/** Draws a spiky Pop-Art comic sound-effect burst ("YOINK!" / "WHOOPS!"). */
function drawComicSfxBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
  fillCol: string,
  textCol: string,
  rot: number,
  scale = 1,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);

  const traceSpikes = () => {
    ctx.beginPath();
    const spikes = 12;
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const rx = i % 2 === 0 ? 58 : 40;
      const ry = i % 2 === 0 ? 30 : 19;
      if (i === 0) ctx.moveTo(Math.cos(a) * rx, Math.sin(a) * ry);
      else ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * ry);
    }
    ctx.closePath();
  };

  // CMYK cyan shadow offset
  ctx.save();
  ctx.translate(3.5, 3.5);
  traceSpikes();
  ctx.fillStyle = '#141312';
  ctx.fill();
  ctx.restore();

  traceSpikes();
  ctx.fillStyle = fillCol;
  ctx.strokeStyle = '#141312';
  ctx.lineWidth = 2.6;
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = textCol;
  ctx.font = '900 14.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

export function createHalftoneScene(): SceneModule {
  let benDayCache: BenDayPalette | null = null;

  return {
    era,
    init() {
      benDayCache = null;
    },

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX } = renderCtx;
      const baseChoreo = evaluateHalftoneChoreography(eraLocalTime);
      const { choreo, effects } = applyHalftoneInteractionToChoreo(
        baseChoreo,
        renderCtx.halftoneInteraction?.state,
        w,
        h,
        renderCtx.halftoneInteraction?.nowMs ?? 0,
      );

      if (!benDayCache) {
        benDayCache = buildBenDayPalette(ctx);
      }
      const benDay = benDayCache;

      // 1. Aged 1960s Newsprint Comic Page Background (Gutter Ivory + Subtle Page Vignette)
      const paperGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, Math.min(w, h) * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
      paperGrad.addColorStop(0, '#FAF4E4');
      paperGrad.addColorStop(1, '#EFE5CC');
      ctx.fillStyle = paperGrad;
      ctx.fillRect(0, 0, w, h);

      const tile = getMediumGrainTile('halftone');
      const pat = ctx.createPattern(tile, 'repeat');
      if (pat) {
        ctx.save();
        ctx.fillStyle = pat;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // 2. Two Rich 1960s Comic Book Panels Separated by a Crisp White Comic Gutter!
      const marginX = w * 0.042;
      const marginY = h * 0.064;
      const panelH = h - marginY - 138;
      const gutterX = w * 0.555 + panelOffsetX * 0.72;
      const gutterW = 24;

      const leftPanelX = marginX + panelOffsetX * 0.72;
      const leftPanelW = Math.max(120, gutterX - gutterW * 0.5 - leftPanelX);
      const rightPanelX = gutterX + gutterW * 0.5;
      const rightPanelW = Math.max(120, w - marginX + panelOffsetX * 0.72 - rightPanelX);

      // Subtle vintage comic page header folio along top-right margin (never touches top-left stamp card!)
      ctx.save();
      ctx.fillStyle = 'rgba(26, 25, 24, 0.72)';
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('ISSUE NO.08 · 12¢ · MYSTERY COMICS · PRINTED IN CMYK', rightPanelX + rightPanelW, marginY - 11);
      // Tiny CMYK four-color printer's registration marks above the gutter!
      const regColors = ['#2B7DA8', '#D94235', '#F7C942', '#141312'];
      for (let i = 0; i < regColors.length; i++) {
        ctx.fillStyle = regColors[i];
        ctx.fillRect(gutterX - 24 + i * 13, marginY - 18, 9, 6);
      }
      ctx.restore();

      // Subtle book-spine vertical shadow running lightly down the comic gutter
      const spineGrad = ctx.createLinearGradient(gutterX - 18, 0, gutterX + 18, 0);
      spineGrad.addColorStop(0, 'rgba(60, 46, 28, 0)');
      spineGrad.addColorStop(0.5, 'rgba(60, 46, 28, 0.08)');
      spineGrad.addColorStop(1, 'rgba(60, 46, 28, 0)');
      ctx.fillStyle = spineGrad;
      ctx.fillRect(gutterX - 18, marginY, 36, panelH);

      // Left Comic Panel: Layered 1960s Metropolis Rooftop Nocturne
      ctx.save();
      ctx.beginPath();
      ctx.rect(leftPanelX, marginY, leftPanelW, panelH);
      ctx.clip();
      drawComicMetropolisPanel(
        ctx,
        leftPanelX,
        marginY,
        leftPanelW,
        panelH,
        eraLocalTime,
        benDay,
        effects.taxiHonk,
        effects.hoveredTarget === 'taxi',
      );
      ctx.restore();
      ctx.strokeStyle = '#141312';
      ctx.lineWidth = 4.5;
      ctx.strokeRect(leftPanelX, marginY, leftPanelW, panelH);

      // Right Comic Panel: Cluttered 1960s Noir Detective Office + Detective + Foreground Desk
      ctx.save();
      ctx.beginPath();
      ctx.rect(rightPanelX, marginY, rightPanelW, panelH);
      ctx.clip();

      drawNoirOfficeBackdrop(ctx, rightPanelX, marginY, rightPanelW, panelH, benDay);

      // Caption box at top of right comic panel
      ctx.fillStyle = '#141312';
      ctx.fillRect(rightPanelX + 19, marginY + 17, 214, 30);
      ctx.fillStyle = '#F8E378';
      ctx.strokeStyle = '#141312';
      ctx.lineWidth = 2.5;
      ctx.fillRect(rightPanelX + 16, marginY + 14, 214, 30);
      ctx.strokeRect(rightPanelX + 16, marginY + 14, 214, 30);
      ctx.fillStyle = '#141312';
      ctx.font = '700 11.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('MEANWHILE, NEXT PANEL...', rightPanelX + 26, marginY + 33);

      // Startled Noir Detective behind his cluttered desk!
      const detX = rightPanelX + rightPanelW * 0.54;
      const detY = marginY + panelH * 0.63 - effects.detectiveStartle * 8;
      const detScale = Math.min(w, h) * 0.242;
      drawComicDetective(ctx, detX, detY, detScale, choreo.detectiveConfusion, benDay);

      // Cluttered Mahogany Desk with Green Banker's Lamp in foreground (grounds the detective!)
      drawNoirOfficeDesk(
        ctx,
        rightPanelX,
        marginY,
        rightPanelW,
        panelH,
        eraLocalTime,
        benDay,
        effects.lampFlare,
        effects.hoveredTarget === 'lamp',
      );

      ctx.restore();

      ctx.strokeStyle = '#141312';
      ctx.lineWidth = 4.5;
      ctx.strokeRect(rightPanelX, marginY, rightPanelW, panelH);

      // 3. Hero CMYK Halftone Little Ghost reaching across the comic gutter!
      const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
      const ghostX = ghost.screenX * w;
      const ghostY = ghost.screenY * h;

      if (ghost.visibleInCorridor) {
        const comicGhost: GhostState =
          choreo.exclamationHeld > 0.05
            ? {
                ...ghost,
                expression: 'mischievous',
                lookX: 0.72,
                rightHand: {
                  ...ghost.rightHand,
                  dx: Math.min(1.12, ghost.rightHand.dx + choreo.exclamationHeld * 0.26),
                  dy: ghost.rightHand.dy - choreo.exclamationHeld * 0.2,
                  rotation: -0.35 * choreo.exclamationHeld,
                },
              }
            : ghost;

        drawStyledGhost(ctx, ghostX, ghostY, comicGhost, {
          radius: ghostR,
          style: 'halftone',
          time: eraLocalTime,
        });
      }

      // 4. The Stolen Giant Red "!" Vaulting Across the White Comic Gutter with Motion Arc Trail!
      const homeExX = rightPanelX + rightPanelW * 0.34;
      const homeExY = marginY + panelH * 0.32;
      const heldExX = ghostX + ghostR * 1.18;
      const heldExY = ghostY - ghostR * 0.28;

      const u = choreo.exclamationHeld;
      const exX = effects.customExPos
        ? effects.customExPos.x
        : homeExX + (heldExX - homeExX) * u;
      const exY = effects.customExPos
        ? effects.customExPos.y
        : homeExY + (heldExY - homeExY) * u - Math.sin(u * Math.PI) * 36;
      const exRot = effects.customExPos
        ? Math.sin(eraLocalTime * 8) * 0.08
        : -0.22 * u + Math.sin(eraLocalTime * 10) * 0.06 * u;

      // Dashed comic heist trajectory arc across the white gutter while "!" is displaced!
      if (u > 0.08 || effects.customExPos) {
        ctx.save();
        ctx.strokeStyle = 'rgba(217, 66, 53, 0.65)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.moveTo(homeExX, homeExY);
        const midX = (homeExX + exX) * 0.5;
        const midY = (homeExY + exY) * 0.5 - 52;
        ctx.quadraticCurveTo(midX, midY, exX, exY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Spiky Pop-Art Comic Action Burst ("YOINK!" / "WHOOPS!") positioned high above the gutter
      // and drawn BEFORE the red "!" so the hero stolen exclamation mark is NEVER obscured!
      if (effects.sfxBurst > 0.06) {
        const bx = effects.customExPos ? Math.max(90, Math.min(w - 90, exX)) : gutterX + 26;
        const by = effects.customExPos ? Math.max(80, exY - 72) : marginY + panelH * 0.24;
        const isYoink = effects.sfxLabel === 'YOINK!';
        drawComicSfxBurst(
          ctx,
          bx,
          by,
          effects.sfxLabel,
          isYoink ? '#F8E378' : '#7FD4F2',
          isYoink ? '#D94235' : '#141312',
          isYoink ? -0.11 : 0.1,
          0.86 + effects.sfxBurst * 0.16,
        );
      } else if (u > 0.2 && choreo.returnProgress < 0.22) {
        drawComicSfxBurst(ctx, gutterX + 26, marginY + panelH * 0.24, 'YOINK!', '#F8E378', '#D94235', -0.11, 0.96);
      } else if (choreo.returnProgress > 0.15 && choreo.returnProgress < 0.85) {
        drawComicSfxBurst(ctx, gutterX + 28, marginY + panelH * 0.25, 'WHOOPS!', '#7FD4F2', '#141312', 0.1, 0.9);
      }

      if (effects.hoveredTarget === 'exclamation') {
        ctx.save();
        ctx.strokeStyle = 'rgba(43, 125, 168, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(exX, exY - Math.min(w, h) * 0.02, Math.min(w, h) * 0.082, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      drawComicExclamation(ctx, exX, exY, Math.min(w, h) * 0.135, exRot);

      // 5. Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    dispose() {
      benDayCache = null;
    },
  };
}
