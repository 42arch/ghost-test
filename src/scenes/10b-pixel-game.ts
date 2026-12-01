import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluatePixelGameChoreography } from './stage3Choreography';
import {
  computePixelGameHitLayout,
  createInitialPixelGameState,
  evaluatePixelGameTransients,
  type PixelRect,
} from './pixelGameInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const DEFAULT_PIXEL_INTERACTION = createInitialPixelGameState();

/**
 * Draws a crisp 8-bit NES corner selection reticle around the hovered interactive block/prop.
 */
function drawPixelHoverReticle(
  ctx: CanvasRenderingContext2D,
  rect: PixelRect,
  px: number,
  t: number,
): void {
  const pulse = Math.floor(t * 6) % 2 === 0 ? 0 : px * 0.6;
  const x0 = rect.x + px * 0.6 - pulse;
  const y0 = rect.y + px * 0.6 - pulse;
  const x1 = rect.x + rect.w - px * 0.6 + pulse;
  const y1 = rect.y + rect.h - px * 0.6 + pulse;
  const arm = Math.max(px * 2.1, 7);
  const thick = Math.max(px * 0.65, 2);

  const drawCorner = (cx: number, cy: number, dx: number, dy: number) => {
    pxRect(ctx, dx > 0 ? cx : cx - arm, cy - (dy < 0 ? thick : 0), arm, thick, '#18182C');
    pxRect(ctx, cx - (dx < 0 ? thick : 0), dy > 0 ? cy : cy - arm, thick, arm, '#18182C');
    pxRect(ctx, dx > 0 ? cx + 1 : cx - arm + 1, cy - (dy < 0 ? thick - 1 : 1), arm - 2, thick - 1, '#FFF49C');
    pxRect(ctx, cx - (dx < 0 ? thick - 1 : 1), dy > 0 ? cy + 1 : cy - arm + 1, thick - 1, arm - 2, '#FFF49C');
  };

  drawCorner(x0, y0, 1, 1);
  drawCorner(x1, y0, -1, 1);
  drawCorner(x0, y1, 1, -1);
  drawCorner(x1, y1, -1, -1);
}

const era = ERAS.find((e) => e.slug === 'pixel8bit')!;

/**
 * Helper to snap any rectangle to clean integer 8-bit pixel grid coordinates.
 */
function pxRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/**
 * Draws a stepped 8-bit sky with classic raster bands and horizon Bayer dither strip.
 */
function drawPixelSkyBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  groundY: number,
  px: number,
  t: number,
): void {
  const bands = [
    { y0: 0, y1: Math.round(groundY * 0.72), color: '#5890FA' },
    { y0: Math.round(groundY * 0.72), y1: h, color: '#6AA4FF' },
  ];
  for (const band of bands) {
    pxRect(ctx, 0, band.y0, w, band.y1 - band.y0, band.color);
  }

  // Crisp 2-row checkerboard dither transition just above the horizon
  const ditherStep = px * 2;
  const horizonSeam = Math.round(groundY * 0.72);
  for (let x = 0; x < w; x += ditherStep) {
    pxRect(ctx, x, horizonSeam - px, px, px, '#6AA4FF');
    pxRect(ctx, x + px, horizonSeam, px, px, '#5890FA');
  }

  // Tiny twinkling 8-bit sky glints high in the upper sky
  const glints: Array<[number, number, number]> = [
    [0.37, 0.10, 0.4],
    [0.54, 0.08, 1.7],
    [0.64, 0.14, 2.9],
    [0.86, 0.19, 4.1],
  ];
  for (const [gx, gy, phase] of glints) {
    const pulse = Math.sin(t * 3.8 + phase);
    if (pulse > 0.2) {
      const sx = w * gx;
      const sy = h * gy;
      pxRect(ctx, sx, sy, px * 0.7, px * 0.7, '#DDF2FF');
      if (pulse > 0.68) {
        pxRect(ctx, sx - px * 0.6, sy, px * 1.9, px * 0.4, 'rgba(255,255,255,0.65)');
        pxRect(ctx, sx, sy - px * 0.6, px * 0.4, px * 1.9, 'rgba(255,255,255,0.65)');
      }
    }
  }
}

/**
 * Draws tiny flapping 8-bit sky birds cruising above the hills.
 */
function drawPixelBird(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  px: number,
  t: number,
  phaseOffset: number,
): void {
  const flapUp = Math.floor(t * 5 + phaseOffset) % 2 === 0;
  const x = Math.round(cx);
  const y = Math.round(cy + (flapUp ? -px * 0.4 : px * 0.4));
  // Crisp dark navy pixel bird silhouette
  pxRect(ctx, x - px * 0.5, y, px, px * 0.8, '#1B347A');
  if (flapUp) {
    pxRect(ctx, x - px * 2.2, y - px * 0.9, px * 1.6, px * 0.8, '#1B347A');
    pxRect(ctx, x + px * 0.7, y - px * 0.9, px * 1.6, px * 0.8, '#1B347A');
  } else {
    pxRect(ctx, x - px * 2.2, y + px * 0.5, px * 1.6, px * 0.8, '#1B347A');
    pxRect(ctx, x + px * 0.7, y + px * 0.5, px * 1.6, px * 0.8, '#1B347A');
  }
}

/**
 * Draws a crisp 8-bit stepped sky cloud made of pure integer pixel blocks.
 */
function drawPixelCloud(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  px: number,
  wide: boolean,
): void {
  const units = wide ? 14 : 10;
  const left = Math.round(cx - (units * px) * 0.5);
  const top = Math.round(cy);

  // Dark slate-blue outline blocks
  pxRect(ctx, left + 2 * px, top - 3 * px, (units - 4) * px, px, '#2A4D9B');
  pxRect(ctx, left + px, top - 2 * px, (units - 2) * px, 2 * px, '#2A4D9B');
  pxRect(ctx, left, top, units * px, 3 * px, '#2A4D9B');
  pxRect(ctx, left + px, top + 3 * px, (units - 2) * px, px, '#2A4D9B');

  // Crisp cloud body fill
  pxRect(ctx, left + 3 * px, top - 2 * px, (units - 6) * px, 2 * px, '#FFFFFF');
  pxRect(ctx, left + 2 * px, top - px, (units - 4) * px, px, '#FFFFFF');
  pxRect(ctx, left + px, top, (units - 2) * px, 2 * px, '#FFFFFF');
  pxRect(ctx, left + 2 * px, top + 2 * px, (units - 4) * px, px, '#D0ECFF');

  // Cute 8-bit cloud eyes
  pxRect(ctx, left + Math.floor(units * 0.36) * px, top, px, px, '#2A4D9B');
  pxRect(ctx, left + Math.floor(units * 0.58) * px, top, px, px, '#2A4D9B');
}

/**
 * Draws a stepped 8-bit pixel hill in the background horizon.
 */
function drawPixelHill(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  px: number,
  heightBlocks: number,
): void {
  for (let row = 0; row < heightBlocks; row++) {
    const halfSpan = (heightBlocks - row + 1) * px * 1.4;
    const y = groundY - (row + 1) * px * 2;
    pxRect(ctx, cx - halfSpan - px, y, (halfSpan + px) * 2, px * 2, '#184A24');
    pxRect(ctx, cx - halfSpan, y + px * 0.4, halfSpan * 2, px * 2, '#2C9C44');
    pxRect(ctx, cx - halfSpan + px, y + px * 0.6, halfSpan * 0.6, px, '#6AE058');
  }
  // Tiny dark decorative spots on hill
  pxRect(ctx, cx - 2 * px, groundY - Math.max(2, Math.floor(heightBlocks * 0.6)) * px * 2, px, 2 * px, '#184A24');
  pxRect(ctx, cx + 2 * px, groundY - Math.max(1, Math.floor(heightBlocks * 0.4)) * px * 2, px, 2 * px, '#184A24');
  pxRect(ctx, cx - 4 * px, groundY - Math.max(1, Math.floor(heightBlocks * 0.25)) * px * 2, px, px, '#184A24');
}

/**
 * Draws a stepped 8-bit green shrub along the ground line.
 */
function drawPixelBush(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  px: number,
  clusters: number,
): void {
  const totalW = clusters * 5 * px;
  const x0 = cx - totalW * 0.5;
  pxRect(ctx, x0 + px, groundY - 4 * px, totalW - 2 * px, 4 * px, '#105418');
  pxRect(ctx, x0, groundY - 2 * px, totalW, 2 * px, '#105418');
  pxRect(ctx, x0 + px, groundY - 3 * px, totalW - 2 * px, 3 * px, '#50CC28');
  pxRect(ctx, x0 + 2 * px, groundY - 3 * px, totalW - 5 * px, px, '#98F440');
}

/**
 * Draws animated 2-frame swaying 8-bit pixel wildflowers along the ground horizon.
 */
function drawPixelFlower(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  px: number,
  t: number,
  petalColor: string,
  phase: number,
): void {
  const sway = Math.floor(t * 3 + phase) % 2 === 0 ? 0 : px * 0.45;
  // Stem & two pixel leaves
  pxRect(ctx, cx - px * 0.35, groundY - 2.6 * px, px * 0.7, 2.6 * px, '#18681C');
  pxRect(ctx, cx - px * 1.4, groundY - 1.5 * px, px * 1.1, px * 0.7, '#48C428');
  pxRect(ctx, cx + px * 0.3, groundY - 1.2 * px, px * 1.1, px * 0.7, '#48C428');

  // Pixel blossom head
  const hx = cx + sway;
  const hy = groundY - 4.0 * px;
  pxRect(ctx, hx - px * 1.2, hy - px * 0.4, px * 2.4, px * 2.0, '#18182C');
  pxRect(ctx, hx - px * 0.9, hy - px * 0.1, px * 1.8, px * 1.4, petalColor);
  pxRect(ctx, hx - px * 0.35, hy + px * 0.25, px * 0.7, px * 0.7, '#FFF49C');
}

/**
 * Draws a charming wooden 8-bit stage signpost ("->") near the left approach.
 */
function drawPixelSignpost(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  px: number,
): void {
  // Post leg
  pxRect(ctx, cx - px * 0.6, groundY - 5 * px, px * 1.2, 5 * px, '#301A0C');
  pxRect(ctx, cx - px * 0.3, groundY - 4.8 * px, px * 0.7, 4.8 * px, '#9E5824');
  // Board
  pxRect(ctx, cx - px * 3.1, groundY - 8.4 * px, px * 6.2, px * 3.8, '#281408');
  pxRect(ctx, cx - px * 2.7, groundY - 8.0 * px, px * 5.4, px * 3.0, '#D48844');
  pxRect(ctx, cx - px * 2.7, groundY - 8.0 * px, px * 5.4, px * 0.7, '#F0B878');
  // Crisp pixel right arrow painted on wood
  pxRect(ctx, cx - px * 1.5, groundY - 6.8 * px, px * 2.5, px * 0.8, '#4E2208');
  pxRect(ctx, cx + px * 0.3, groundY - 7.3 * px, px * 0.7, px * 1.8, '#4E2208');
  pxRect(ctx, cx + px * 1.0, groundY - 6.8 * px, px * 0.6, px * 0.8, '#4E2208');
}

/**
 * Draws a single chunky 16x16px-feel brick, floor, or stone pedestal tile.
 */
function drawBrickTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tileSize: number,
  px: number,
  variant: 'ground' | 'air' | 'stone',
): void {
  const base =
    variant === 'ground' ? '#C84C0C' : variant === 'air' ? '#D05818' : '#7E869E';
  const hi =
    variant === 'ground' ? '#F09C68' : variant === 'air' ? '#F4AA74' : '#B8C4DE';
  const dark = variant === 'stone' ? '#1E2238' : '#241208';

  pxRect(ctx, x, y, tileSize, tileSize, dark);
  pxRect(ctx, x + px * 0.5, y + px * 0.5, tileSize - px, tileSize - px, base);

  // Top & left pixel bevel highlight
  pxRect(ctx, x + px * 0.5, y + px * 0.5, tileSize - px, px * 0.85, hi);
  pxRect(ctx, x + px * 0.5, y + px * 0.5, px * 0.7, tileSize - px, hi);

  if (variant === 'stone') {
    // Stepped pyramid block inner bevel
    const inset = px * 1.5;
    pxRect(ctx, x + inset, y + inset, tileSize - inset * 2, tileSize - inset * 2, '#525972');
    pxRect(ctx, x + inset, y + inset, tileSize - inset * 2 - px * 0.5, tileSize - inset * 2 - px * 0.5, '#96A0BA');
    return;
  }

  // Horizontal & staggered vertical mortar seams
  const midY = y + tileSize * 0.5;
  pxRect(ctx, x, midY - px * 0.35, tileSize, px * 0.7, dark);
  pxRect(ctx, x + tileSize * 0.5 - px * 0.35, y, px * 0.7, tileSize * 0.5, dark);
  pxRect(ctx, x + tileSize * 0.25 - px * 0.35, midY, px * 0.7, tileSize * 0.5, dark);
  pxRect(ctx, x + tileSize * 0.75 - px * 0.35, midY, px * 0.7, tileSize * 0.5, dark);
}

/**
 * Draws the Hero "?" Mystery Block (shimmering gold before impact -> used riveted bronze block after hit).
 */
function drawQuestionBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tileSize: number,
  px: number,
  blockHit: number,
  t: number,
): void {
  const hit = blockHit > 0.5;
  pxRect(ctx, x, y, tileSize, tileSize, '#201008');

  if (hit) {
    // Used bronze/umber riveted block
    pxRect(ctx, x + px * 0.5, y + px * 0.5, tileSize - px, tileSize - px, '#A4642C');
    pxRect(ctx, x + px * 0.5, y + px * 0.5, tileSize - px, px * 0.75, '#D89658');
    pxRect(ctx, x + px * 0.5, y + px * 0.5, px * 0.75, tileSize - px, '#D89658');
    pxRect(ctx, x + px * 0.5, y + tileSize - px * 1.25, tileSize - px, px * 0.75, '#683814');

    // 4 corner rivets
    const inset = px * 1.4;
    const rev = px * 0.9;
    pxRect(ctx, x + inset, y + inset, rev, rev, '#4E260A');
    pxRect(ctx, x + tileSize - inset - rev, y + inset, rev, rev, '#4E260A');
    pxRect(ctx, x + inset, y + tileSize - inset - rev, rev, rev, '#4E260A');
    pxRect(ctx, x + tileSize - inset - rev, y + tileSize - inset - rev, rev, rev, '#4E260A');
    return;
  }

  // Live shimmering 3-step golden palette cycle
  const shimmerIdx = Math.floor(t * 5) % 3;
  const goldColors = ['#FCC438', '#F8A820', '#E48410'];
  const faceCol = goldColors[shimmerIdx];

  pxRect(ctx, x + px * 0.5, y + px * 0.5, tileSize - px, tileSize - px, faceCol);
  pxRect(ctx, x + px * 0.5, y + px * 0.5, tileSize - px, px * 0.8, '#FFF2A8');
  pxRect(ctx, x + px * 0.5, y + px * 0.5, px * 0.8, tileSize - px, '#FFF2A8');
  pxRect(ctx, x + px * 0.5, y + tileSize - px * 1.25, tileSize - px, px * 0.75, '#9E4C08');

  // Corner rivets
  const rIn = px * 1.3;
  pxRect(ctx, x + rIn, y + rIn, px * 0.8, px * 0.8, '#803804');
  pxRect(ctx, x + tileSize - rIn - px * 0.8, y + rIn, px * 0.8, px * 0.8, '#803804');
  pxRect(ctx, x + rIn, y + tileSize - rIn - px * 0.8, px * 0.8, px * 0.8, '#803804');
  pxRect(ctx, x + tileSize - rIn - px * 0.8, y + tileSize - rIn - px * 0.8, px * 0.8, px * 0.8, '#803804');

  // Stepped pixel "?" glyph with 1px dark drop shadow
  const qx = x + tileSize * 0.5;
  const qy = y + tileSize * 0.5;
  const drawQ = (ox: number, oy: number, col: string) => {
    pxRect(ctx, qx - 1.8 * px + ox, qy - 2.6 * px + oy, 3.6 * px, px * 0.95, col);
    pxRect(ctx, qx - 2.2 * px + ox, qy - 1.8 * px + oy, px * 1.1, px * 1.2, col);
    pxRect(ctx, qx + 1.0 * px + ox, qy - 1.8 * px + oy, px * 1.2, px * 1.8, col);
    pxRect(ctx, qx - 0.3 * px + ox, qy - 0.3 * px + oy, px * 1.6, px * 1.0, col);
    pxRect(ctx, qx - 0.5 * px + ox, qy + 0.6 * px + oy, px * 1.1, px * 0.9, col);
    pxRect(ctx, qx - 0.5 * px + ox, qy + 2.0 * px + oy, px * 1.1, px * 1.0, col);
  };
  drawQ(px * 0.45, px * 0.45, '#7E3604');
  drawQ(0, 0, '#FFFDF0');
}

/**
 * Draws 4 radial brick/sparkle chips bursting out of the "?" block on impact.
 */
function drawBlockImpactChips(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  px: number,
  progress: number,
  alpha: number,
): void {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  const chips = [
    { vx: -10.5, vy: -9.5 },
    { vx: 10.5, vy: -9.5 },
    { vx: -6.5, vy: -14.0 },
    { vx: 6.5, vy: -14.0 },
  ];
  for (let i = 0; i < chips.length; i++) {
    const c = chips[i];
    const x = cx + c.vx * px * progress;
    const y = cy + (c.vy * progress + 13.0 * progress * progress) * px;
    const col = i < 2 ? '#FCC438' : '#FFF4B8';
    pxRect(ctx, x - px * 0.7, y - px * 0.7, px * 1.4, px * 1.4, '#201008');
    pxRect(ctx, x - px * 0.45, y - px * 0.45, px * 0.9, px * 0.9, col);
  }
  ctx.restore();
}

/**
 * Draws a cute chomping 8-bit Piranha/Flower sprout peeking out of the emerald warp pipe.
 */
function drawPipeSprout(
  ctx: CanvasRenderingContext2D,
  cx: number,
  pipeTopY: number,
  px: number,
  rise: number,
  t: number,
): void {
  const emerge = Math.max(0, rise) * px * 5.4;
  if (emerge < px * 0.8) return;

  const headY = pipeTopY - emerge;
  const mouthOpen = Math.floor(t * 4) % 2 === 0;

  ctx.save();
  // Clip cleanly at the pipe top edge so the stem emerges seamlessly from inside the pipe!
  ctx.beginPath();
  ctx.rect(cx - px * 5, pipeTopY - px * 12, px * 10, px * 12);
  ctx.clip();

  // Green stem + two tiny leaves
  pxRect(ctx, cx - px * 0.8, headY + px * 2.0, px * 1.6, emerge + px, '#102808');
  pxRect(ctx, cx - px * 0.5, headY + px * 2.0, px * 1.0, emerge + px, '#50CC28');
  pxRect(ctx, cx - px * 2.6, headY + px * 3.1, px * 1.8, px * 1.0, '#105418');
  pxRect(ctx, cx + px * 0.8, headY + px * 3.1, px * 1.8, px * 1.0, '#105418');

  // Red spotted pixel bulb head with chomping white pixel teeth
  pxRect(ctx, cx - px * 2.7, headY - px * 1.6, px * 5.4, px * 4.0, '#18182C');
  pxRect(ctx, cx - px * 2.2, headY - px * 1.1, px * 4.4, px * 3.0, '#EC3C24');
  // White pixel spots on cheeks
  pxRect(ctx, cx - px * 1.8, headY + px * 0.5, px * 0.9, px * 0.9, '#FFFDF5');
  pxRect(ctx, cx + px * 0.9, headY + px * 0.5, px * 0.9, px * 0.9, '#FFFDF5');
  // Mouth notch + teeth
  if (mouthOpen) {
    pxRect(ctx, cx - px * 1.2, headY - px * 1.2, px * 2.4, px * 1.4, '#18182C');
    pxRect(ctx, cx - px * 1.0, headY - px * 1.1, px * 0.7, px * 0.8, '#FFFDF5');
    pxRect(ctx, cx + px * 0.3, headY - px * 1.1, px * 0.7, px * 0.8, '#FFFDF5');
  } else {
    pxRect(ctx, cx - px * 0.8, headY - px * 1.1, px * 1.6, px * 0.7, '#FFFDF5');
  }
  ctx.restore();
}

/**
 * Draws an emerald 8-bit warp pipe with highlight stripe and dark flared lip.
 */
function drawPixelWarpPipe(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  px: number,
  pipeHeight: number,
  sproutRise: number,
  t: number,
): void {
  const shaftW = Math.round(px * 9.5);
  const lipW = Math.round(px * 11.2);
  const lipH = Math.round(px * 4.2);
  const topY = groundY - pipeHeight;

  // Draw peeking pixel sprout tucked just behind the flared pipe lip
  drawPipeSprout(ctx, cx, topY, px, sproutRise, t);

  // Shaft
  const sx = cx - shaftW * 0.5;
  pxRect(ctx, sx, topY + lipH, shaftW, pipeHeight - lipH, '#102808');
  pxRect(ctx, sx + px * 0.5, topY + lipH, shaftW - px, pipeHeight - lipH, '#00A800');
  pxRect(ctx, sx + px * 1.3, topY + lipH, px * 1.7, pipeHeight - lipH, '#88EC28');
  pxRect(ctx, sx + px * 3.4, topY + lipH, px * 0.6, pipeHeight - lipH, '#88EC28');
  pxRect(ctx, sx + shaftW - px * 2.1, topY + lipH, px * 1.4, pipeHeight - lipH, '#005C00');

  // Top flared lip
  const lx = cx - lipW * 0.5;
  pxRect(ctx, lx, topY, lipW, lipH, '#102808');
  pxRect(ctx, lx + px * 0.5, topY + px * 0.5, lipW - px, lipH - px, '#00A800');
  pxRect(ctx, lx + px * 0.5, topY + px * 0.5, lipW - px, px * 0.7, '#98F440');
  pxRect(ctx, lx + px * 1.4, topY + px * 0.5, px * 2.0, lipH - px, '#98F440');
  pxRect(ctx, lx + lipW - px * 2.2, topY + px * 0.5, px * 1.5, lipH - px, '#005C00');
}

/**
 * Draws the spinning 8-bit golden coin popping out of the "?" block.
 */
function drawSpinningPixelCoin(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  px: number,
  spinPhase: number,
  opacity: number,
  withSparkles = true,
): void {
  if (opacity <= 0.02) return;
  const frame = Math.floor(spinPhase * 4) % 4;
  const widthFactor = frame === 0 ? 1.0 : frame === 2 ? 0.35 : 0.68;
  const cw = Math.max(px * 2, Math.round(px * 4.6 * widthFactor));
  const ch = Math.round(px * 6.4);

  ctx.save();
  ctx.globalAlpha = opacity;
  pxRect(ctx, cx - cw * 0.5 - px * 0.4, cy - ch * 0.5, cw + px * 0.8, ch, '#201008');
  pxRect(ctx, cx - cw * 0.5, cy - ch * 0.5 + px * 0.4, cw, ch - px * 0.8, '#FCC438');
  pxRect(ctx, cx - cw * 0.5 + px * 0.3, cy - ch * 0.5 + px * 0.5, Math.max(px, cw * 0.35), ch - px, '#FFF6A8');
  if (widthFactor > 0.5) {
    pxRect(ctx, cx - px * 0.4, cy - ch * 0.25, px * 0.8, ch * 0.5, '#D87C0C');
  }

  if (withSparkles) {
    const spDist = px * 4.5 + ((spinPhase * 8) % 2) * px * 0.8;
    for (const [dx, dy] of [
      [-spDist, -spDist * 0.6],
      [spDist, -spDist * 0.5],
      [-spDist * 0.8, spDist * 0.6],
      [spDist * 0.85, spDist * 0.55],
    ]) {
      pxRect(ctx, cx + dx - px * 0.3, cy + dy - px * 0.3, px * 0.6, px * 0.6, '#FFFCE0');
    }
  }
  ctx.restore();
}

/**
 * Draws a cute startled red-capped pixel mushroom companion perched on the far brick platform.
 */
function drawPixelCompanion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  px: number,
  hop: number,
  t: number,
): void {
  const y = baseY - hop * px * 3.4;
  const step = Math.floor(t * 4) % 2;

  // Soft pixel shadow on brick surface
  pxRect(ctx, cx - 2.6 * px, baseY - px * 0.4, 5.2 * px, px * 0.6, 'rgba(20, 12, 8, 0.35)');

  // Cream stem + feet
  pxRect(ctx, cx - 2.2 * px, y - 2.8 * px, 4.4 * px, 2.2 * px, '#18182C');
  pxRect(ctx, cx - 1.7 * px, y - 2.4 * px, 3.4 * px, 1.5 * px, '#FCE8C8');
  pxRect(ctx, cx - 2.0 * px + step * 0.4 * px, y - 0.9 * px, 1.5 * px, 0.9 * px, '#904418');
  pxRect(ctx, cx + 0.5 * px - step * 0.4 * px, y - 0.9 * px, 1.5 * px, 0.9 * px, '#904418');

  // Red spotted toadstool cap
  pxRect(ctx, cx - 3.6 * px, y - 5.2 * px, 7.2 * px, 2.8 * px, '#18182C');
  pxRect(ctx, cx - 2.6 * px, y - 6.2 * px, 5.2 * px, px, '#18182C');
  pxRect(ctx, cx - 3.1 * px, y - 4.8 * px, 6.2 * px, 2.0 * px, '#EC3C24');
  pxRect(ctx, cx - 2.1 * px, y - 5.7 * px, 4.2 * px, 1.1 * px, '#EC3C24');
  // White spots
  pxRect(ctx, cx - 2.3 * px, y - 4.6 * px, 1.3 * px, 1.2 * px, '#FFFDF5');
  pxRect(ctx, cx + 1.0 * px, y - 4.6 * px, 1.3 * px, 1.2 * px, '#FFFDF5');
  pxRect(ctx, cx - 0.5 * px, y - 5.5 * px, 1.1 * px, 0.9 * px, '#FFFDF5');

  // Tiny surprised pixel "!" above head when startled by coin pop
  if (hop > 0.15) {
    pxRect(ctx, cx - px * 0.4, y - 9.2 * px, px * 0.8, px * 1.6, '#FFF8B8');
    pxRect(ctx, cx - px * 0.4, y - 7.1 * px, px * 0.8, px * 0.6, '#FFF8B8');
  }
}

/**
 * Draws a cute waddling 8-bit chestnut critter patrolling the left terracotta brick floor.
 */
function drawPixelChestnut(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  px: number,
  t: number,
  squish = 0,
): void {
  const step = Math.floor(t * 6) % 2;
  const x = Math.round(cx);
  const y = Math.round(groundY);

  // Ground shadow
  pxRect(ctx, x - px * (2.5 + squish * 1.1), y - px * 0.4, px * (5.0 + squish * 2.2), px * 0.5, 'rgba(20, 12, 8, 0.35)');

  if (squish > 0.35) {
    // Classic bonked flat pancake chestnut critter!
    const fw = px * (6.2 + squish * 1.2);
    const fh = Math.max(px * 1.4, px * (2.6 - squish * 1.0));
    pxRect(ctx, x - fw * 0.5, y - fh, fw, fh, '#181414');
    pxRect(ctx, x - fw * 0.5 + px * 0.5, y - fh + px * 0.4, fw - px, fh - px * 0.7, '#BA561B');
    pxRect(ctx, x - fw * 0.35, y - fh + px * 0.5, fw * 0.7, px * 0.5, '#F4A262');
    // Dizzy X-eyes
    pxRect(ctx, x - px * 1.6, y - fh + px * 0.6, px * 0.8, px * 0.45, '#FFFDF5');
    pxRect(ctx, x + px * 0.8, y - fh + px * 0.6, px * 0.8, px * 0.45, '#FFFDF5');
    return;
  }

  // Waddling dark-brown feet
  pxRect(ctx, x - px * (2.2 - step * 0.4), y - px * 1.2, px * 1.6, px * 1.2, '#181414');
  pxRect(ctx, x + px * (0.6 - step * 0.4), y - px * 1.2, px * 1.6, px * 1.2, '#181414');

  // Tan stem body
  pxRect(ctx, x - px * 1.8, y - px * 2.7, px * 3.6, px * 1.6, '#181414');
  pxRect(ctx, x - px * 1.3, y - px * 2.4, px * 2.6, px * 1.1, '#F8D4A8');

  // Chestnut-brown domed cap + warm rim highlight + determined pixel eyes
  pxRect(ctx, x - px * 2.8, y - px * 4.6, px * 5.6, px * 2.2, '#181414');
  pxRect(ctx, x - px * 1.9, y - px * 5.5, px * 3.8, px * 1.2, '#181414');
  pxRect(ctx, x - px * 2.3, y - px * 4.3, px * 4.6, px * 1.6, '#BA561B');
  pxRect(ctx, x - px * 1.4, y - px * 5.1, px * 2.8, px * 1.1, '#DE7632');
  pxRect(ctx, x - px * 1.1, y - px * 5.0, px * 1.2, px * 0.6, '#F4A262');
  // Eyes & tiny pixel scowl
  pxRect(ctx, x - px * 1.2, y - px * 3.8, px * 0.7, px * 1.0, '#FFFDF5');
  pxRect(ctx, x + px * 0.5, y - px * 3.8, px * 0.7, px * 1.0, '#FFFDF5');
  pxRect(ctx, x - px * 1.0, y - px * 3.5, px * 0.4, px * 0.7, '#181414');
  pxRect(ctx, x + px * 0.7, y - px * 3.5, px * 0.4, px * 0.7, '#181414');
}

/**
 * Draws the iconic 8-bit Goal Flagpole with golden orb & fluttering mini ghost pennant.
 */
function drawPixelFlagpole(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  tileSize: number,
  px: number,
  t: number,
): void {
  // Stone pedestal block
  drawBrickTile(ctx, cx - tileSize * 0.5, groundY - tileSize, tileSize, px, 'stone');

  const poleH = tileSize * 4.4;
  const topY = groundY - tileSize - poleH;
  // Crisp green-white metal pole
  pxRect(ctx, cx - px * 0.5, topY, px, poleH, '#182438');
  pxRect(ctx, cx - px * 0.25, topY, px * 0.5, poleH, '#D4F8D4');

  // Golden finial orb on top
  pxRect(ctx, cx - px * 1.3, topY - px * 1.6, px * 2.6, px * 2.2, '#182438');
  pxRect(ctx, cx - px * 0.9, topY - px * 1.2, px * 1.8, px * 1.4, '#88EC28');
  pxRect(ctx, cx - px * 0.6, topY - px * 1.0, px * 0.8, px * 0.7, '#E8FFA8');

  // Fluttering crisp pixel pennant flag waving leftward from pole
  const wave = Math.floor(t * 5) % 2 === 0 ? 0 : px * 0.5;
  const fx = cx - px * 6.8;
  const fy = topY + px * 1.4;
  pxRect(ctx, fx, fy + wave * 0.4, px * 6.3, px * 4.2, '#182438');
  pxRect(ctx, fx + px * 0.4, fy + px * 0.4 + wave * 0.4, px * 5.5, px * 3.4, '#FFFDF5');
  pxRect(ctx, fx + px * 0.4, fy + px * 0.4 + wave * 0.4, px * 5.5, px * 0.7, '#78E4FF');
  // Mini pixel skull/ghost mark inside flag
  pxRect(ctx, fx + px * 2.1, fy + px * 1.4 + wave * 0.4, px * 1.8, px * 1.6, '#EC4028');
  pxRect(ctx, fx + px * 2.4, fy + px * 1.8 + wave * 0.4, px * 0.4, px * 0.5, '#FFFDF5');
  pxRect(ctx, fx + px * 3.1, fy + px * 1.8 + wave * 0.4, px * 0.4, px * 0.5, '#FFFDF5');
}

/**
 * Draws a distant stepped 8-bit stone fortress with brick masonry, glowing windows & fluttering pennant.
 */
function drawPixelCastle(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  px: number,
  t: number,
): void {
  const baseW = 18 * px;
  const baseH = 12 * px;
  const x0 = Math.round(cx - baseW * 0.5);
  const y0 = groundY - baseH;

  // Main keep + dark outline
  pxRect(ctx, x0 - px, y0 - px, baseW + 2 * px, baseH + px, '#222848');
  pxRect(ctx, x0, y0, baseW, baseH, '#A89488');
  pxRect(ctx, x0 + px, y0 + px, 2 * px, baseH - px, '#D8C8BE');

  // Subtle horizontal stone brick mortar courses
  for (let row = 3; row <= 9; row += 3) {
    pxRect(ctx, x0, y0 + row * px, baseW, px * 0.5, '#78665E');
  }

  // Top turret tower
  const tw = 10 * px;
  const th = 7 * px;
  const tx = Math.round(cx - tw * 0.5);
  const ty = y0 - th;
  pxRect(ctx, tx - px, ty - px, tw + 2 * px, th + px, '#222848');
  pxRect(ctx, tx, ty, tw, th, '#B8A498');
  pxRect(ctx, tx, ty + 3.5 * px, tw, px * 0.5, '#78665E');

  // Battlement crenels on keep shoulders & top turret
  for (let i = 0; i < 3; i++) {
    pxRect(ctx, tx + i * 4 * px, ty - 2 * px, 2 * px, 2 * px, '#222848');
    pxRect(ctx, tx + i * 4 * px + px * 0.3, ty - 1.7 * px, 1.4 * px, 1.7 * px, '#D8C8BE');
  }
  pxRect(ctx, x0, y0 - 2 * px, 2 * px, 2 * px, '#222848');
  pxRect(ctx, x0 + baseW - 2 * px, y0 - 2 * px, 2 * px, 2 * px, '#222848');

  // Arched castle doorway & warm torchlit slit windows
  pxRect(ctx, cx - 2 * px, groundY - 6 * px, 4 * px, 6 * px, '#1C1C34');
  pxRect(ctx, cx - px, y0 + 3 * px, 2 * px, 2.5 * px, '#1C1C34');
  pxRect(ctx, cx - 5.5 * px, y0 + 2 * px, 1.5 * px, 2.5 * px, '#1C1C34');
  pxRect(ctx, cx + 4 * px, y0 + 2 * px, 1.5 * px, 2.5 * px, '#1C1C34');
  // Subtle warm torch glow inside upper slits
  const torchFlicker = Math.floor(t * 6) % 2 === 0 ? '#FCC438' : '#F48C24';
  pxRect(ctx, cx - 5.1 * px, y0 + 2.5 * px, 0.7 * px, 1.4 * px, torchFlicker);
  pxRect(ctx, cx + 4.4 * px, y0 + 2.5 * px, 0.7 * px, 1.4 * px, torchFlicker);

  // Animated 2-frame fluttering red pennant flag atop spire
  const flutter = Math.floor(t * 5) % 2 === 0 ? 0 : px * 0.5;
  pxRect(ctx, cx - px * 0.4, ty - 7 * px, px * 0.8, 5 * px, '#222848');
  pxRect(ctx, cx + px * 0.4, ty - 6.5 * px + flutter, 4.2 * px, 2.5 * px, '#EC4028');
  pxRect(ctx, cx + px * 0.8, ty - 6.0 * px + flutter, 1.4 * px, 1.2 * px, '#FFFDF5');
}

/**
 * Draws the crisp retro arcade top-right HUD (mini pixel ghost icon, SCORE, COINS, WORLD 1-1, TIME).
 */
function drawPixelArcadeHud(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  px: number,
  scoreValue: number,
  coinCount: number,
  localTime: number,
): void {
  const padRight = Math.max(40, w * 0.044);
  const topY = Math.max(24, h * 0.044);
  const timeLeft = Math.max(380, 399 - Math.floor(localTime * 2));

  ctx.save();
  ctx.font = `700 ${Math.max(12, Math.round(px * 2.5))}px "JetBrains Mono", monospace`;
  ctx.textBaseline = 'top';

  const cols = [
    { label: 'GHOST', value: scoreValue.toString().padStart(6, '0'), x: w - padRight - 322, hasGhost: true },
    { label: 'COIN', value: `×${coinCount.toString().padStart(2, '0')}`, x: w - padRight - 202, hasCoin: true },
    { label: 'WORLD', value: '1-1', x: w - padRight - 114 },
    { label: 'TIME', value: timeLeft.toString(), x: w - padRight - 44 },
  ];

  for (const c of cols) {
    ctx.textAlign = 'left';
    if (c.hasGhost) {
      // Tiny crisp pixel ghost emblem just left of the GHOST label
      const gx = c.x - px * 3.1;
      const gy = topY + px * 0.2;
      pxRect(ctx, gx, gy, px * 2.2, px * 2.3, '#182A68');
      pxRect(ctx, gx + px * 0.3, gy + px * 0.3, px * 1.6, px * 1.6, '#FFFDF8');
      pxRect(ctx, gx + px * 0.5, gy + px * 0.7, px * 0.35, px * 0.5, '#182A68');
      pxRect(ctx, gx + px * 1.2, gy + px * 0.7, px * 0.35, px * 0.5, '#182A68');
    }

    // Crisp 2px pixel drop shadow
    ctx.fillStyle = '#182A68';
    ctx.fillText(c.label, c.x + 2, topY + 2);
    ctx.fillStyle = '#FFFDF5';
    ctx.fillText(c.label, c.x, topY);

    if (c.hasCoin) {
      // Mini spinning HUD coin icon
      const coinFlip = Math.floor(localTime * 4) % 2 === 0 ? 1 : 0.6;
      const cw = Math.max(4, Math.round(px * 1.4 * coinFlip));
      pxRect(ctx, c.x, topY + px * 3.1, cw + 2, px * 2.1, '#182A68');
      pxRect(ctx, c.x + 1, topY + px * 3.1 + 1, cw, px * 2.1 - 2, '#FCC438');
      ctx.fillStyle = '#182A68';
      ctx.fillText(c.value, c.x + px * 2.2 + 2, topY + px * 2.9 + 2);
      ctx.fillStyle = '#FFE87A';
      ctx.fillText(c.value, c.x + px * 2.2, topY + px * 2.9);
    } else {
      ctx.fillStyle = '#182A68';
      ctx.fillText(c.value, c.x + 2, topY + px * 2.9 + 2);
      ctx.fillStyle = '#FFFDF5';
      ctx.fillText(c.value, c.x, topY + px * 2.9);
    }
  }
  ctx.restore();
}

export function createPixelGameScene(): SceneModule {
  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, pixelGameInteraction } = renderCtx;
      const interaction = pixelGameInteraction?.state ?? DEFAULT_PIXEL_INTERACTION;
      const nowMs = pixelGameInteraction?.nowMs ?? 0;
      const tr = pixelGameInteraction
        ? evaluatePixelGameTransients(interaction, nowMs)
        : evaluatePixelGameTransients(DEFAULT_PIXEL_INTERACTION, 0);
      const choreo = evaluatePixelGameChoreography(eraLocalTime);
      const px = Math.max(3, Math.round(Math.min(w, h) / 145));
      const groundY = Math.round(h * 0.77);

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      // 1. Stepped 8-Bit Sky Bands + Bayer Horizon Dither + Twinkling Sky Glints (Layer 0)
      drawPixelSkyBackdrop(ctx, w, h, groundY, px, eraLocalTime);

      ctx.save();
      ctx.translate(panelOffsetX * 0.3, 0);
      drawPixelCloud(ctx, w * 0.22 - eraLocalTime * 4, h * 0.27, px, true);
      drawPixelCloud(ctx, w * 0.45 - eraLocalTime * 3, h * 0.16, px, false);
      drawPixelCloud(ctx, w * 0.71 - eraLocalTime * 5, h * 0.22, px, true);
      drawPixelCloud(ctx, w * 0.92 - eraLocalTime * 2.5, h * 0.30, px, false);

      // Tiny flapping sky birds gliding across midground sky
      drawPixelBird(ctx, w * 0.57 + eraLocalTime * 8, h * 0.23, px, eraLocalTime, 0);
      drawPixelBird(ctx, w * 0.61 + eraLocalTime * 8, h * 0.26, px, eraLocalTime, 1);

      drawPixelCastle(ctx, w * 0.92, groundY, px, eraLocalTime);
      drawPixelHill(ctx, w * 0.14, groundY, px, 7);
      drawPixelHill(ctx, w * 0.70, groundY, px, 6);
      drawPixelBush(ctx, w * 0.31, groundY, px, 3);
      drawPixelBush(ctx, w * 0.63, groundY, px, 2);
      ctx.restore();

      // 2. Terracotta Ground, Left Stair Pyramid, Signpost, Bonus Ledge, "?" Block, Pipe & Flagpole (Layer 1)
      ctx.save();
      ctx.translate(panelOffsetX * 0.56, 0);

      const tileSize = px * 7;
      // Two courses of solid terracotta floor bricks + textured 8-bit underground bedrock pattern
      const startTileX = -tileSize * 4;
      for (let tx = startTileX; tx < w + tileSize * 4; tx += tileSize) {
        drawBrickTile(ctx, tx, groundY, tileSize, px, 'ground');
        drawBrickTile(ctx, tx, groundY + tileSize, tileSize, px, 'ground');
        const subY = groundY + tileSize * 2;
        if (subY < h) {
          pxRect(ctx, tx, subY, tileSize, h - subY, '#5A1E04');
          // Chunky staggered pixel earth pebbles
          pxRect(ctx, tx + px * 1.0, subY + px * 1.2, px * 2.1, px * 1.1, '#7D300B');
          pxRect(ctx, tx + px * 4.2, subY + px * 2.6, px * 1.8, px * 1.0, '#3C1202');
          pxRect(ctx, tx + px * 2.4, subY + px * 4.4, px * 2.2, px * 1.1, '#7D300B');
        }
      }

      // Iconic left 3-step terracotta stair-pyramid sitting cleanly underneath the top-left stamp
      const stairX0 = Math.round(w * 0.045);
      for (let step = 0; step < 3; step++) {
        for (let row = 0; row <= step; row++) {
          drawBrickTile(
            ctx,
            stairX0 + step * tileSize,
            groundY - (row + 1) * tileSize,
            tileSize,
            px,
            'stone',
          );
        }
      }

      // Swaying pixel wildflowers & wooden directional signpost along the ground horizon
      drawPixelFlower(ctx, w * 0.225, groundY, px, eraLocalTime, '#EC3C24', 0);
      drawPixelFlower(ctx, w * 0.368, groundY, px, eraLocalTime, '#FCC438', 1);
      drawPixelFlower(ctx, w * 0.675, groundY, px, eraLocalTime, '#EC3C24', 0.5);
      drawPixelSignpost(ctx, w * 0.34, groundY, px);

      // Cheerful patrolling chestnut critter pacing along clear blue-sky left bricks (click to bonk!)
      const chestnutX = w * 0.265 + choreo.patrolPhase * w * 0.032;
      drawPixelChestnut(ctx, chestnutX, groundY, px, eraLocalTime, tr.chestnutSquish);
      if (tr.chestnutScoreAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = tr.chestnutScoreAlpha;
        const bonkY = groundY - px * 7.5 - tr.chestnutScoreRise * px * 5.5;
        ctx.font = `700 ${Math.max(12, Math.round(px * 2.4))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#182A68';
        ctx.fillText('BONK +200', chestnutX + 2, bonkY + 2);
        ctx.fillStyle = '#FFFCE0';
        ctx.fillText('BONK +200', chestnutX, bonkY);
        ctx.restore();
      }

      // Suspended brick + "?" block row set at natural NES jump clearance above the compact 8-bit ghost!
      const ghostR = Math.max(25, Math.min(31, Math.min(w, h) * 0.034));
      const ghostPx = Math.max(2, Math.round(ghostR / 9));
      const rowY = Math.round(groundY - tileSize * 3.85);
      const qBlockX = Math.round(w * 0.56 - tileSize * 0.5);
      const bumpOffsetY = -Math.round(Math.max(choreo.blockBump, tr.heroBumpBoost) * px * 2.8);

      // Left brick, Hero "?" Block, Middle brick, Companion brick (with crisp sky clearance underneath!)
      drawBrickTile(ctx, qBlockX - tileSize, rowY, tileSize, px, 'air');
      drawQuestionBlock(ctx, qBlockX, rowY + bumpOffsetY, tileSize, px, choreo.blockHit, eraLocalTime);
      drawBrickTile(ctx, qBlockX + tileSize, rowY, tileSize, px, 'air');
      drawBrickTile(ctx, qBlockX + tileSize * 2, rowY, tileSize, px, 'air');

      // Upper bonus brick ledge + clickable "?" block + 2 hovering spinning collectible coins on the left sky
      const bonusX = qBlockX - tileSize * 5.2;
      const bonusY = Math.round(rowY - tileSize * 1.1);
      const bonusBumpY = -Math.round(tr.bonusBumpBoost * px * 2.8);
      drawBrickTile(ctx, bonusX - tileSize, bonusY, tileSize, px, 'air');
      drawQuestionBlock(ctx, bonusX, bonusY + bonusBumpY, tileSize, px, 0, eraLocalTime + 0.4);
      drawBrickTile(ctx, bonusX + tileSize, bonusY, tileSize, px, 'air');

      for (let i = 0; i < 2; i++) {
        const hoverBob = Math.sin(eraLocalTime * 4.0 + i * 1.2) * px * 1.0;
        drawSpinningPixelCoin(
          ctx,
          bonusX + (i === 0 ? -tileSize * 0.5 : tileSize * 1.5),
          bonusY - tileSize * 0.95 + hoverBob,
          px * 0.78,
          eraLocalTime * 1.3 + i * 0.35,
          0.95,
          false,
        );
      }

      // Cute red-capped mushroom companion perched on the right suspended brick!
      drawPixelCompanion(
        ctx,
        qBlockX + tileSize * 2.5,
        rowY,
        px,
        Math.min(1.25, choreo.companionHop + tr.companionHopBoost),
        eraLocalTime,
      );

      // Impact sparkle/brick chip burst right on "?" block bump!
      const coinX = qBlockX + tileSize * 0.5;
      drawBlockImpactChips(
        ctx,
        coinX,
        rowY - px * 1.5,
        px,
        choreo.brickBurstProgress,
        choreo.brickBurstAlpha,
      );

      // Spinning golden coin popping cleanly out of the Hero "?" Block!
      const coinY = rowY - px * 2.5 - choreo.coinRise * px * 11.5;
      drawSpinningPixelCoin(
        ctx,
        coinX,
        coinY,
        px,
        choreo.coinSpinPhase,
        choreo.coinOpacity,
      );

      // Floating "+100" pixel score banner rising softly above bumped block
      if (choreo.scorePopup > 0.02) {
        ctx.save();
        ctx.globalAlpha = choreo.scorePopup;
        const popY = rowY - px * 9.5 - choreo.scorePopupRise * px * 6;
        ctx.font = `700 ${Math.max(13, Math.round(px * 2.7))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#182A68';
        ctx.fillText('+100', coinX + 2, popY + 2);
        ctx.fillStyle = '#FFFCE0';
        ctx.fillText('+100', coinX, popY);
        ctx.restore();
      }

      // Interactive user-triggered coin + brick chip + "+100/+200" bursts from either "?" block!
      for (const b of tr.bursts) {
        const bx = b.target === 'hero-q' ? qBlockX + tileSize * 0.5 : bonusX + tileSize * 0.5;
        const by = b.target === 'hero-q' ? rowY : bonusY;
        drawBlockImpactChips(ctx, bx, by - px * 1.5, px, b.chipProgress, b.chipAlpha);
        drawSpinningPixelCoin(
          ctx,
          bx,
          by - px * 2.5 - b.coinRise * px * 12.0,
          px,
          b.coinSpinPhase,
          b.coinOpacity,
          true,
        );
        if (b.scoreOpacity > 0.02) {
          ctx.save();
          ctx.globalAlpha = b.scoreOpacity;
          const pY = by - px * 9.2 - b.progress * px * 7.5;
          ctx.font = `700 ${Math.max(13, Math.round(px * 2.7))}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.fillStyle = '#182A68';
          ctx.fillText(`+${b.points}`, bx + 2, pY + 2);
          ctx.fillStyle = '#FFFCE0';
          ctx.fillText(`+${b.points}`, bx, pY);
          ctx.restore();
        }
      }

      // Iconic Emerald Warp Pipe (with interactive peeking pixel sprout!) + Goal Flagpole on the right side
      drawPixelWarpPipe(
        ctx,
        w * 0.78,
        groundY,
        px,
        tileSize * 1.95,
        Math.min(1.15, Math.max(choreo.pipeSproutRise, tr.pipeSproutBoost)),
        eraLocalTime + (tr.pipeSproutBoost > 0.05 ? nowMs * 0.004 : 0),
      );
      drawPixelFlagpole(
        ctx,
        w * 0.852,
        groundY,
        tileSize,
        px,
        eraLocalTime + tr.flagBoost * 2.4,
      );
      if (tr.flagScoreAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha = tr.flagScoreAlpha;
        const fx = w * 0.852;
        const fy = groundY - tileSize * 5.6 - (1 - tr.flagScoreAlpha) * px * 6;
        ctx.font = `700 ${Math.max(13, Math.round(px * 2.7))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#182A68';
        ctx.fillText('1UP +500', fx + 2, fy + 2);
        ctx.fillStyle = '#98F440';
        ctx.fillText('1UP +500', fx, fy);
        ctx.restore();
      }
      ctx.restore();

      // 3. Hero 8-Bit Pixel Little Ghost walking & leaping to bump the "?" block!
      if (ghost.visibleInCorridor) {
        const defaultX = ghost.screenX * w;
        const defaultY = ghost.screenY * h;

        const worldQCenterX = qBlockX + tileSize * 0.5 + panelOffsetX * 0.56;
        const standY = groundY - ghostPx * 9;
        const jumpTargetY = rowY + tileSize + ghostPx * 10;
        const jumpHeight = Math.max(40, standY - jumpTargetY);

        const targetX =
          choreo.ghostTargetX === 0.56
            ? worldQCenterX
            : w * choreo.ghostTargetX + panelOffsetX * 0.56;
        const walkStepBob =
          choreo.jumpArc < 0.05 && choreo.ghostChoreoWeight > 0.2
            ? Math.abs(Math.sin(eraLocalTime * 11)) * px * 0.9
            : 0;
        const targetY = standY - walkStepBob - choreo.jumpArc * jumpHeight;

        const ghostX = defaultX + (targetX - defaultX) * choreo.ghostChoreoWeight;
        const ghostY = defaultY + (targetY - defaultY) * choreo.ghostChoreoWeight;

        // Crisp pixel floor shadow underneath ghost when near the brick ground
        if (choreo.ghostChoreoWeight > 0.15) {
          const shadowScale = 1 - choreo.jumpArc * 0.42;
          const sw = ghostR * 1.65 * shadowScale;
          ctx.save();
          ctx.globalAlpha = 0.28 * choreo.ghostChoreoWeight * shadowScale;
          pxRect(ctx, ghostX - sw * 0.5, groundY - px * 0.45, sw, px * 0.8, '#18182C');
          ctx.restore();
        }

        const pixelGhost: GhostState =
          choreo.fistRaise > 0.05 || choreo.blockHit > 0.1
            ? {
                ...ghost,
                expression: 'delighted',
                lookX: 0.2,
                lookY: choreo.jumpArc > 0.2 ? -0.6 : 0,
                scaleX: 1 - choreo.jumpArc * 0.06,
                scaleY: 1 + choreo.jumpArc * 0.08,
                rightHand: {
                  ...ghost.rightHand,
                  dx: ghost.rightHand.dx + (0.72 - ghost.rightHand.dx) * choreo.fistRaise,
                  dy: ghost.rightHand.dy + (-0.98 - ghost.rightHand.dy) * choreo.fistRaise,
                },
              }
            : {
                ...ghost,
                lookX: 0.45,
              };

        drawStyledGhost(ctx, ghostX, ghostY, pixelGhost, {
          radius: ghostR,
          style: 'pixel8bit',
          time: eraLocalTime,
        });
      }

      // Crisp 8-bit corner reticle around hovered interactive block/prop
      if (interaction.hoveredTarget) {
        const hitLayout = computePixelGameHitLayout(w, h, eraLocalTime, panelOffsetX);
        const targetRect =
          interaction.hoveredTarget === 'hero-q'
            ? hitLayout.heroQRect
            : interaction.hoveredTarget === 'bonus-q'
              ? hitLayout.bonusQRect
              : interaction.hoveredTarget === 'pipe'
                ? hitLayout.pipeRect
                : interaction.hoveredTarget === 'chestnut'
                  ? hitLayout.chestnutRect
                  : interaction.hoveredTarget === 'companion'
                    ? hitLayout.companionRect
                    : hitLayout.flagpoleRect;
        drawPixelHoverReticle(ctx, targetRect, px, eraLocalTime + nowMs * 0.001);
      }

      // Ultra-light retro CRT pixel scanline texture across the world (below HUD & stamp card)
      ctx.fillStyle = 'rgba(10, 18, 48, 0.045)';
      for (let sy = 0; sy < h; sy += 3) {
        ctx.fillRect(0, sy, w, 1);
      }

      // 4. Retro Console Arcade Top-Right HUD + Top-Left 8-Bit Pixel Stamp Card (no bottom caption)
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawPixelArcadeHud(
        ctx,
        w,
        h,
        px,
        choreo.scoreValue + interaction.extraScore,
        choreo.coinCount + interaction.extraCoins,
        eraLocalTime,
      );
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();

      ctx.restore();
    },

    dispose() {},
  };
}
