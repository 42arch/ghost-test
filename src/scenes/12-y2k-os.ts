import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateY2kChoreography } from './stage3Choreography';
import {
  computeY2kDesktopLayout,
  Y2K_TOOL_NAMES,
  type Y2kDesktopIconKind,
  type Y2kInteractionState,
  type Y2kPaintDab,
} from './y2kInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'y2k-os')!;

/** Draws a classic crisp 2000s 3D beveled rectangle (raised or sunken). */
function drawBevelRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  sunken = false,
): void {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);

  const light = sunken ? '#404040' : '#FFFFFF';
  const dark = sunken ? '#FFFFFF' : '#404040';
  const midLight = sunken ? '#808080' : '#EFECE6';
  const midDark = sunken ? '#DFDFDF' : '#808080';

  ctx.lineWidth = 1.5;
  ctx.strokeStyle = light;
  ctx.beginPath();
  ctx.moveTo(x + 0.5, y + h - 0.5);
  ctx.lineTo(x + 0.5, y + 0.5);
  ctx.lineTo(x + w - 0.5, y + 0.5);
  ctx.stroke();

  ctx.strokeStyle = dark;
  ctx.beginPath();
  ctx.moveTo(x + w - 0.5, y + 0.5);
  ctx.lineTo(x + w - 0.5, y + h - 0.5);
  ctx.lineTo(x + 0.5, y + h - 0.5);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.strokeStyle = midLight;
  ctx.beginPath();
  ctx.moveTo(x + 1.5, y + h - 2);
  ctx.lineTo(x + 1.5, y + 1.5);
  ctx.lineTo(x + w - 2, y + 1.5);
  ctx.stroke();

  ctx.strokeStyle = midDark;
  ctx.beginPath();
  ctx.moveTo(x + w - 1.5, y + 2);
  ctx.lineTo(x + w - 1.5, y + h - 1.5);
  ctx.lineTo(x + 2, y + h - 1.5);
  ctx.stroke();
}

/** Draws geometric crisp window control icons (_, □, ×) inside beveled buttons. */
function drawWindowControlButton(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  kind: 'min' | 'max' | 'close',
): void {
  drawBevelRect(ctx, x, y, size, size, '#D4D0C8', false);
  ctx.save();
  ctx.fillStyle = '#181818';
  ctx.strokeStyle = '#181818';
  if (kind === 'min') {
    ctx.fillRect(x + 4, y + size - 6, size - 8, 2);
  } else if (kind === 'max') {
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x + 3.5, y + 4.5, size - 7, size - 8.5);
    ctx.fillRect(x + 3.5, y + 3.5, size - 7, 2.2);
  } else {
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(x + 4.5, y + 4.5);
    ctx.lineTo(x + size - 4.5, y + size - 4.5);
    ctx.moveTo(x + size - 4.5, y + 4.5);
    ctx.lineTo(x + 4.5, y + size - 4.5);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws the classic 4-quadrant waving pixel flag emblem. */
function drawPixelFlagEmblem(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Subtle dark border blocks
  ctx.fillStyle = '#141414';
  ctx.fillRect(0, 1, 13, 11);
  // 4 classic vibrant pixel panes
  ctx.fillStyle = '#E0432D';
  ctx.fillRect(1, 2, 5, 4);
  ctx.fillStyle = '#48A83A';
  ctx.fillRect(7, 1, 5, 4);
  ctx.fillStyle = '#2B72C8';
  ctx.fillRect(1, 7, 5, 4);
  ctx.fillStyle = '#ECC02A';
  ctx.fillRect(7, 6, 5, 4);
  ctx.restore();
}

/** Draws a crisp 16×16-style pixel icon for a Paint tool button. */
function drawPaintToolGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  toolIdx: number,
): void {
  ctx.save();
  ctx.translate(x, y);

  switch (toolIdx) {
    case 0: {
      // Free-form dashed star lasso
      ctx.strokeStyle = '#1D2944';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 2]);
      ctx.beginPath();
      ctx.moveTo(10, 3);
      ctx.lineTo(14, 15);
      ctx.lineTo(4, 8);
      ctx.lineTo(16, 8);
      ctx.lineTo(6, 15);
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 1: {
      // Dotted rectangular marquee
      ctx.strokeStyle = '#1D2944';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([2, 2]);
      ctx.strokeRect(4, 5, 12, 10);
      ctx.setLineDash([]);
      break;
    }
    case 2: {
      // Two-tone angled Eraser
      ctx.fillStyle = '#F29BB2';
      ctx.fillRect(4, 9, 8, 6);
      ctx.fillStyle = '#9BC2EB';
      ctx.fillRect(8, 5, 8, 6);
      ctx.strokeStyle = '#1D2944';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(4, 9, 8, 6);
      ctx.strokeRect(8, 5, 8, 6);
      break;
    }
    case 3: {
      // Pouring Paint Bucket
      ctx.fillStyle = '#AEB8C4';
      ctx.strokeStyle = '#1D2944';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(7, 6);
      ctx.lineTo(14, 10);
      ctx.lineTo(10, 15);
      ctx.lineTo(4, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#00A8D8';
      ctx.fillRect(3, 12, 3, 5);
      break;
    }
    case 4: {
      // Eyedropper pipette
      ctx.strokeStyle = '#1D2944';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(5, 15);
      ctx.lineTo(12, 8);
      ctx.stroke();
      ctx.fillStyle = '#1D2944';
      ctx.fillRect(11, 4, 4, 4);
      ctx.fillStyle = '#D4483B';
      ctx.fillRect(4, 14, 2, 2);
      break;
    }
    case 5: {
      // Magnifying glass
      ctx.fillStyle = '#D9F2FF';
      ctx.strokeStyle = '#1D2944';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(8.5, 8.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(11.8, 11.8);
      ctx.lineTo(16, 16);
      ctx.stroke();
      break;
    }
    case 6: {
      // Yellow Pencil
      ctx.strokeStyle = '#1D2944';
      ctx.lineWidth = 1.2;
      ctx.fillStyle = '#E8BE38';
      ctx.beginPath();
      ctx.moveTo(5, 15);
      ctx.lineTo(7, 11);
      ctx.lineTo(13, 5);
      ctx.lineTo(15, 7);
      ctx.lineTo(9, 13);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#D95D6F';
      ctx.fillRect(13, 4, 3, 3);
      break;
    }
    case 7: {
      // Artist Paintbrush
      ctx.strokeStyle = '#6C4222';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(7, 13);
      ctx.lineTo(15, 4);
      ctx.stroke();
      ctx.fillStyle = '#1F2F4C';
      ctx.beginPath();
      ctx.moveTo(4, 16);
      ctx.lineTo(6, 11);
      ctx.lineTo(9, 14);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 8: {
      // Airbrush Spray Can + spray mist dots
      ctx.fillStyle = '#4B6FA8';
      ctx.strokeStyle = '#1D2944';
      ctx.lineWidth = 1.2;
      ctx.fillRect(9, 8, 6, 8);
      ctx.strokeRect(9, 8, 6, 8);
      ctx.fillStyle = '#D4D0C8';
      ctx.fillRect(10, 5, 3, 3);
      ctx.fillStyle = '#D4483B';
      for (const [dx, dy] of [
        [4, 4],
        [6, 6],
        [3, 7],
        [7, 4],
        [5, 9],
      ]) {
        ctx.fillRect(dx, dy, 1.6, 1.6);
      }
      break;
    }
    case 9:
    default: {
      // Classic serif 'A' text tool
      ctx.fillStyle = '#1D2944';
      ctx.font = '700 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('A', 10, 10.5);
      break;
    }
  }

  ctx.restore();
}

/** Draws a rich 2000s pixel desktop icon with subtle highlights, selection marquee, and label. */
function drawPixelDesktopIcon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: Y2kDesktopIconKind,
  label: string,
  selected: boolean,
  hovered: boolean,
): void {
  ctx.save();
  ctx.translate(x, y);

  if (hovered && !selected) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(-10, -4, 58, 58);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-9.5, -3.5, 57, 57);
  }

  if (selected) {
    ctx.fillStyle = 'rgba(18, 52, 138, 0.42)';
    ctx.fillRect(-10, -4, 58, 58);
    ctx.strokeStyle = '#9BC2FF';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.strokeRect(-9.5, -3.5, 57, 57);
    ctx.setLineDash([]);
  }

  if (kind === 'computer') {
    // CRT Monitor + desktop tower
    ctx.fillStyle = '#C8C5BC';
    ctx.strokeStyle = '#1C2434';
    ctx.lineWidth = 1.5;
    ctx.fillRect(6, 2, 26, 20);
    ctx.strokeRect(6, 2, 26, 20);
    // Glowing cyan CRT display
    ctx.fillStyle = '#2B89A8';
    ctx.fillRect(9, 5, 20, 13);
    ctx.fillStyle = '#7CE0F4';
    ctx.fillRect(11, 7, 6, 4);
    // Neck + base chassis
    ctx.fillStyle = '#ABA89E';
    ctx.fillRect(15, 22, 8, 3);
    ctx.fillStyle = '#D8D5CC';
    ctx.fillRect(4, 25, 30, 8);
    ctx.strokeRect(4, 25, 30, 8);
    // Floppy slot + green power LED
    ctx.fillStyle = '#2A2F3D';
    ctx.fillRect(19, 28, 11, 2);
    ctx.fillStyle = '#48D858';
    ctx.fillRect(8, 28, 3, 2);
  } else if (kind === 'folder') {
    // Back folder tab
    ctx.fillStyle = '#D9AE3B';
    ctx.strokeStyle = '#3B2B0E';
    ctx.lineWidth = 1.5;
    ctx.fillRect(3, 5, 14, 6);
    ctx.strokeRect(3, 5, 14, 6);
    // Peeking white manuscript page
    ctx.fillStyle = '#FAF8F0';
    ctx.fillRect(8, 7, 22, 6);
    ctx.strokeRect(8, 7, 22, 6);
    // Front shaded manila pocket
    ctx.fillStyle = '#F7DC79';
    ctx.fillRect(3, 11, 31, 20);
    ctx.strokeRect(3, 11, 31, 20);
    ctx.fillStyle = '#FFF3BD';
    ctx.fillRect(5, 12.5, 27, 2);
  } else if (kind === 'journal') {
    // Classic spiral-bound notebook with bookmark ribbon
    ctx.fillStyle = '#F7F3E9';
    ctx.strokeStyle = '#1D2944';
    ctx.lineWidth = 1.5;
    ctx.fillRect(7, 3, 24, 29);
    ctx.strokeRect(7, 3, 24, 29);
    // Spiral rings on left spine
    ctx.fillStyle = '#5B677D';
    for (let r = 0; r < 5; r++) {
      ctx.fillRect(4, 6 + r * 5, 5, 2);
    }
    // Red ribbon bookmark + ruled header
    ctx.fillStyle = '#D4483B';
    ctx.fillRect(23, 3, 4, 11);
    ctx.fillStyle = '#3B6CB8';
    ctx.fillRect(11, 8, 10, 3);
    ctx.fillStyle = '#6D7D98';
    ctx.fillRect(11, 15, 16, 2);
    ctx.fillRect(11, 20, 14, 2);
    ctx.fillRect(11, 25, 11, 2);
  } else if (kind === 'paint') {
    // Wooden artist palette with 4 paint dabs + angled paintbrush
    ctx.fillStyle = '#EFE5D0';
    ctx.strokeStyle = '#1D2944';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(18, 19, 15, 11, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Thumb hole
    ctx.fillStyle = '#266C6C';
    ctx.beginPath();
    ctx.arc(22, 23, 2.4, 0, Math.PI * 2);
    ctx.fill();
    // Vibrant paint spots
    for (const [px, py, col] of [
      [10, 15, '#D4483B'],
      [18, 12, '#2B7DA8'],
      [26, 15, '#DFA72A'],
      [13, 23, '#3B9E5C'],
    ] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(px, py, 2.7, 0, Math.PI * 2);
      ctx.fill();
    }
    // Diagonal wooden brush
    ctx.strokeStyle = '#6A3F1C';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(15, 21);
    ctx.lineTo(31, 4);
    ctx.stroke();
    ctx.fillStyle = '#1C2C4A';
    ctx.fillRect(12, 19, 4, 4);
  } else {
    // Metallic mesh Recycle Bin with crumpled note inside
    ctx.fillStyle = '#F7F3E8';
    ctx.strokeStyle = '#243040';
    ctx.lineWidth = 1.3;
    ctx.fillRect(13, 3, 10, 6);
    ctx.strokeRect(13, 3, 10, 6);

    ctx.fillStyle = '#CFD6DC';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(28, 8);
    ctx.lineTo(25, 31);
    ctx.lineTo(11, 31);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Rim & mesh ribs
    ctx.fillStyle = '#E6ECEF';
    ctx.fillRect(7, 6, 22, 4);
    ctx.strokeRect(7, 6, 22, 4);
    ctx.strokeStyle = '#536275';
    ctx.lineWidth = 1.3;
    for (const rx of [14, 18, 22]) {
      ctx.beginPath();
      ctx.moveTo(rx, 11);
      ctx.lineTo(rx, 29);
      ctx.stroke();
    }
  }

  // Label pill when selected, shadowed label otherwise
  ctx.font = '500 11px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (selected) {
    const textW = ctx.measureText(label).width + 8;
    ctx.fillStyle = '#13327A';
    ctx.fillRect(19 - textW * 0.5, 38, textW, 15);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, 19, 49);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.78)';
    ctx.shadowBlur = 2;
    ctx.fillText(label, 19, 49);
  }
  ctx.restore();
}

/** Renders user-painted interactive pixel dabs cleanly clipped inside Paint's canvas. */
function drawPaintUserDab(
  ctx: CanvasRenderingContext2D,
  cvX: number,
  cvY: number,
  cvW: number,
  cvH: number,
  dab: Y2kPaintDab,
): void {
  const dx = Math.round(cvX + dab.nx * cvW);
  const dy = Math.round(cvY + dab.ny * cvH);
  ctx.fillStyle = dab.color;

  if (dab.toolIndex === 8) {
    // Spray can pixel mist cluster
    for (const [ox, oy] of [
      [-6, -4],
      [4, -5],
      [0, 0],
      [-4, 5],
      [6, 3],
      [2, -2],
      [-2, 2],
    ]) {
      ctx.fillRect(dx + ox, dy + oy, 3, 3);
    }
  } else if (dab.toolIndex === 2) {
    // Eraser block
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(dx - 6, dy - 6, 12, 12);
  } else if (dab.toolIndex === 6) {
    // Crisp 3x3 pencil pixel
    ctx.fillRect(dx - 1, dy - 1, 3, 3);
  } else {
    // Stepped 8x8 pixel brush dab
    ctx.fillRect(dx - 4, dy - 3, 8, 6);
    ctx.fillRect(dx - 3, dy - 4, 6, 8);
  }
}

/**
 * Draws the detailed open 2000s Paint window (`画图板 - ghost_sketch.bmp`)
 * with real pixel tool icons, tool option box, Foreground/Background well,
 * rich pixel-art Little Ghost doodle, and status bar.
 */
function drawRetroPaintWindow(
  ctx: CanvasRenderingContext2D,
  layout: ReturnType<typeof computeY2kDesktopLayout>,
  selectedToolIndex: number,
  activeColor: string,
  paintDabs: readonly Y2kPaintDab[],
  hoveredCanvasNorm: { nx: number; ny: number } | null,
): void {
  const { x, y, w, h } = layout.paintWindowRect;
  const cv = layout.paintCanvasRect;

  ctx.save();
  // Subtle crisp window shadow
  ctx.fillStyle = 'rgba(8, 22, 24, 0.28)';
  ctx.fillRect(x + 4, y + 4, w, h);

  drawBevelRect(ctx, x, y, w, h, '#D4D0C8', false);

  // Title Bar
  const titleH = 24;
  const tGrad = ctx.createLinearGradient(x + 4, y + 4, x + w - 4, y + 4);
  tGrad.addColorStop(0, '#4E6380');
  tGrad.addColorStop(1, '#8598AE');
  ctx.fillStyle = tGrad;
  ctx.fillRect(x + 4, y + 4, w - 8, titleH);

  // Mini 12x12 palette bitmap icon on title bar left
  ctx.fillStyle = '#F3ECD8';
  ctx.fillRect(x + 9, y + 10, 12, 11);
  ctx.strokeStyle = '#1C2434';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 9, y + 10, 12, 11);
  ctx.fillStyle = '#D4483B';
  ctx.fillRect(x + 11, y + 12, 3, 3);
  ctx.fillStyle = '#2B7DA8';
  ctx.fillRect(x + 16, y + 12, 3, 3);
  ctx.fillStyle = '#DFA72A';
  ctx.fillRect(x + 13, y + 16, 4, 3);

  ctx.fillStyle = '#F5F7FA';
  ctx.font = '600 11.5px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('画图板 - ghost_sketch.bmp', x + 26, y + 4 + titleH * 0.5);

  // Geometric window control buttons (- [] ×)
  drawWindowControlButton(ctx, x + w - 63, y + 7.5, 17, 'min');
  drawWindowControlButton(ctx, x + w - 44, y + 7.5, 17, 'max');
  drawWindowControlButton(ctx, x + w - 24, y + 7.5, 17, 'close');

  // Menu Bar + etched bottom hairline
  ctx.fillStyle = '#1E1E1E';
  ctx.font = '400 10.5px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('文件(F)  编辑(E)  查看(V)  图像(I)  颜色(C)', x + 10, y + 39);
  ctx.strokeStyle = '#ACA89E';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 6, y + 47.5);
  ctx.lineTo(x + w - 6, y + 47.5);
  ctx.stroke();

  // Left 5×2 Tool Buttons with genuine pixel icons
  for (let i = 0; i < layout.paintTools.length; i++) {
    const tr = layout.paintTools[i];
    const active = i === selectedToolIndex;
    drawBevelRect(ctx, tr.x, tr.y, tr.w, tr.h, active ? '#EFECE6' : '#D4D0C8', active);
    drawPaintToolGlyph(ctx, tr.x + (active ? 1 : 0), tr.y + (active ? 1 : 0), i);
  }

  // Tool Option Box beneath the tool strip (brush stroke dot selector)
  const optX = x + 8;
  const optY = y + 165;
  const optW = 42;
  const optH = Math.max(26, cv.y + cv.h - optY);
  if (optH >= 24) {
    drawBevelRect(ctx, optX, optY, optW, optH, '#DFDCD5', true);
    ctx.fillStyle = '#1D2944';
    ctx.fillRect(optX + 8, optY + 6, 4, 4);
    ctx.fillRect(optX + 18, optY + 5, 6, 6);
    ctx.fillRect(optX + 29, optY + 4, 7, 7);
    if (optH >= 38) {
      ctx.fillStyle = '#2B5B9A';
      ctx.fillRect(optX + 5, optY + 17, optW - 10, 12);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(optX + 9, optY + 21, optW - 18, 4);
    }
  }

  // Sunken Pixel Painting Canvas
  drawBevelRect(ctx, cv.x, cv.y, cv.w, cv.h, '#FFFFFF', true);

  ctx.save();
  ctx.beginPath();
  ctx.rect(cv.x + 2, cv.y + 2, cv.w - 4, cv.h - 4);
  ctx.clip();

  // Layered stepped 16-color pixel sky
  ctx.fillStyle = '#B8E2F8';
  ctx.fillRect(cv.x + 2, cv.y + 2, cv.w - 4, cv.h * 0.34);
  ctx.fillStyle = '#D1EEFC';
  ctx.fillRect(cv.x + 2, cv.y + 2 + cv.h * 0.34, cv.w - 4, cv.h * 0.3);

  // Rolling stepped pixel hills
  ctx.fillStyle = '#85C470';
  ctx.fillRect(cv.x + 2, cv.y + cv.h * 0.62, cv.w - 4, cv.h * 0.38);
  ctx.fillStyle = '#6AA856';
  ctx.fillRect(cv.x + 2, cv.y + cv.h * 0.72, cv.w * 0.52, cv.h * 0.28);
  ctx.fillRect(cv.x + cv.w * 0.65, cv.y + cv.h * 0.68, cv.w * 0.35, cv.h * 0.32);

  // Stepped pixel clouds
  const drawPixelCloud = (cx: number, cy: number) => {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(cx - 14, cy, 28, 8);
    ctx.fillRect(cx - 9, cy - 5, 16, 6);
    ctx.fillStyle = '#D8ECF6';
    ctx.fillRect(cx - 12, cy + 6, 24, 2);
  };
  drawPixelCloud(cv.x + cv.w * 0.24, cv.y + 20);
  drawPixelCloud(cv.x + cv.w * 0.56, cv.y + 14);

  // Pixel Sun with crisp rays
  const sunX = cv.x + cv.w - 36;
  const sunY = cv.y + 14;
  ctx.fillStyle = '#F5CC44';
  ctx.fillRect(sunX, sunY, 16, 16);
  ctx.fillStyle = '#FFF2A6';
  ctx.fillRect(sunX + 3, sunY + 3, 6, 6);
  ctx.fillStyle = '#E8A824';
  ctx.fillRect(sunX - 5, sunY + 7, 3, 2);
  ctx.fillRect(sunX + 18, sunY + 7, 3, 2);
  ctx.fillRect(sunX + 7, sunY - 5, 2, 3);
  ctx.fillRect(sunX + 7, sunY + 18, 2, 3);

  // Tiny pixel cottage on left hillside
  const houseX = cv.x + 24;
  const houseY = cv.y + cv.h * 0.63;
  ctx.fillStyle = '#F5EAD2';
  ctx.fillRect(houseX, houseY, 26, 20);
  ctx.fillStyle = '#C94436';
  ctx.fillRect(houseX - 3, houseY - 6, 32, 6);
  ctx.fillRect(houseX + 2, houseY - 10, 22, 4);
  ctx.fillStyle = '#734B2E';
  ctx.fillRect(houseX + 10, houseY + 9, 6, 11);
  ctx.fillStyle = '#6DC4E8';
  ctx.fillRect(houseX + 3, houseY + 6, 5, 5);

  // Pixel Little Ghost portrait waving in center-right of the Paint canvas!
  const gx = Math.round(cv.x + cv.w * 0.54);
  const gy = Math.round(cv.y + cv.h * 0.45);
  // Shadow
  ctx.fillStyle = 'rgba(42, 82, 38, 0.25)';
  ctx.fillRect(gx - 15, gy + 24, 30, 5);
  // Ghost stepped pixel outline (rounded crown + wavy hem + tiny hands)
  ctx.fillStyle = '#1E2C4A';
  ctx.fillRect(gx - 9, gy - 23, 18, 3);
  ctx.fillRect(gx - 15, gy - 20, 6, 3);
  ctx.fillRect(gx + 9, gy - 20, 6, 3);
  ctx.fillRect(gx - 18, gy - 17, 3, 36);
  ctx.fillRect(gx + 15, gy - 17, 3, 36);
  // Tiny waving pixel hands
  ctx.fillRect(gx - 23, gy - 2, 5, 6);
  ctx.fillRect(gx + 18, gy - 6, 5, 6);
  ctx.fillRect(gx - 15, gy + 19, 8, 3);
  ctx.fillRect(gx - 4, gy + 19, 8, 3);
  ctx.fillRect(gx + 7, gy + 19, 8, 3);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(gx - 9, gy - 20, 18, 3);
  ctx.fillRect(gx - 15, gy - 17, 30, 36);
  ctx.fillRect(gx - 21, gy - 1, 3, 4);
  ctx.fillRect(gx + 18, gy - 5, 3, 4);
  // Soft cyan shading + rosy pixel blush
  ctx.fillStyle = '#D9F0FC';
  ctx.fillRect(gx + 8, gy - 14, 7, 30);
  ctx.fillStyle = '#F497B0';
  ctx.fillRect(gx - 12, gy + 1, 5, 3);
  ctx.fillRect(gx + 6, gy + 1, 5, 3);
  // Crisp eyes & happy mouth
  ctx.fillStyle = '#1E2C4A';
  ctx.fillRect(gx - 9, gy - 7, 5, 7);
  ctx.fillRect(gx + 3, gy - 7, 5, 7);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(gx - 8, gy - 6, 2, 2);
  ctx.fillRect(gx + 4, gy - 6, 2, 2);
  ctx.fillStyle = '#1E2C4A';
  ctx.fillRect(gx - 3, gy + 3, 6, 3);

  // Cute pixel flower accents in the grass
  for (const [fx, fy, fcol] of [
    [cv.x + cv.w * 0.34, cv.y + cv.h * 0.84, '#F55444'],
    [cv.x + cv.w * 0.78, cv.y + cv.h * 0.82, '#FCE055'],
    [cv.x + cv.w * 0.85, cv.y + cv.h * 0.76, '#FFFFFF'],
  ] as const) {
    ctx.fillStyle = fcol;
    ctx.fillRect(fx, fy, 4, 4);
  }

  // User-painted interactive pixel dabs
  for (const dab of paintDabs) {
    drawPaintUserDab(ctx, cv.x, cv.y, cv.w, cv.h, dab);
  }
  ctx.restore();

  // Foreground / Background overlapping color well beside the 16 swatches
  const palY = y + h - 52;
  drawBevelRect(ctx, x + 8, palY, 28, 26, '#DFDCD5', true);
  drawBevelRect(ctx, x + 19, palY + 10, 12, 12, '#FFFFFF', false);
  drawBevelRect(ctx, x + 12, palY + 4, 12, 12, activeColor, false);

  // 16-Color Swatch Palette
  for (const sw of layout.paintSwatches) {
    drawBevelRect(ctx, sw.rect.x, sw.rect.y, sw.rect.w, sw.rect.h, sw.color, true);
    if (sw.color.toLowerCase() === activeColor.toLowerCase()) {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(sw.rect.x + 1.5, sw.rect.y + 1.5, sw.rect.w - 3, sw.rect.h - 3);
    }
  }

  // Bottom sunken Status Bar inside Paint window
  const statusY = y + h - 22;
  drawBevelRect(ctx, x + 6, statusY, w - 102, 16, '#D4D0C8', true);
  drawBevelRect(ctx, x + w - 92, statusY, 86, 16, '#D4D0C8', true);
  ctx.fillStyle = '#2A2A2A';
  ctx.font = '400 10px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const toolLabel = Y2K_TOOL_NAMES[selectedToolIndex] ?? '画笔';
  ctx.fillText(`工具: ${toolLabel} · 16色位图`, x + 12, statusY + 8.5);

  ctx.font = '500 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  const pxCoord = hoveredCanvasNorm
    ? `${Math.round(hoveredCanvasNorm.nx * 256)}, ${Math.round(hoveredCanvasNorm.ny * 192)}`
    : '128, 96';
  ctx.fillText(pxCoord, x + w - 49, statusY + 8.5);

  ctx.restore();
}

/**
 * Draws the optional toggleable `漫游手账.txt` classic Notepad window
 * when toggled by the user via desktop icon or Start menu.
 */
function drawRetroNotepadWindow(
  ctx: CanvasRenderingContext2D,
  layout: ReturnType<typeof computeY2kDesktopLayout>,
): void {
  const { x: nx, y: ny, w: nw, h: nh } = layout.notepadWindowRect;
  const closeR = layout.notepadCloseRect;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 22, 24, 0.28)';
  ctx.fillRect(nx + 4, ny + 4, nw, nh);
  drawBevelRect(ctx, nx, ny, nw, nh, '#D4D0C8', false);

  const grad = ctx.createLinearGradient(nx + 4, ny + 4, nx + nw - 4, ny + 4);
  grad.addColorStop(0, '#13327A');
  grad.addColorStop(1, '#3E72BD');
  ctx.fillStyle = grad;
  ctx.fillRect(nx + 4, ny + 4, nw - 8, 22);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 11px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('记事本 - 漫游手账.txt', nx + 10, ny + 15);
  drawWindowControlButton(ctx, closeR.x, closeR.y, closeR.w, 'close');

  drawBevelRect(ctx, nx + 6, ny + 30, nw - 12, nh - 36, '#FFFFFF', true);
  // Crisp right scrollbar
  drawBevelRect(ctx, nx + nw - 20, ny + 32, 12, nh - 40, '#DFDCD5', false);

  ctx.fillStyle = '#1E2430';
  ctx.font = '500 10.5px "JetBrains Mono", "Noto Sans SC", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('2002-10-31  20:02', nx + 14, ny + 47);
  ctx.fillStyle = '#2B4C7E';
  ctx.font = '600 11px "Noto Sans SC", sans-serif';
  ctx.fillText('小幽灵串门手记：', nx + 14, ny + 68);
  ctx.fillStyle = '#2A2A2A';
  ctx.font = '400 11px "Noto Sans SC", sans-serif';
  ctx.fillText('· 在画图板画了一张像素自画像', nx + 14, ny + 89);
  ctx.fillText('· 把 Ghost.exe 撞出了窗口残影', nx + 14, ny + 109);

  ctx.restore();
}

/**
 * Draws the classic 2000s Start Menu popup when toggled by clicking `开始`.
 */
function drawStartMenuPopup(
  ctx: CanvasRenderingContext2D,
  layout: ReturnType<typeof computeY2kDesktopLayout>,
  pointerX: number,
  pointerY: number,
  w: number,
  h: number,
): void {
  const m = layout.startMenuRect;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 22, 24, 0.34)';
  ctx.fillRect(m.x + 4, m.y + 4, m.w, m.h);
  drawBevelRect(ctx, m.x, m.y, m.w, m.h, '#D4D0C8', false);

  // Classic vertical royal-blue side banner
  const bannerW = 22;
  const bGrad = ctx.createLinearGradient(0, m.y + m.h, 0, m.y);
  bGrad.addColorStop(0, '#102B6E');
  bGrad.addColorStop(1, '#3C74C6');
  ctx.fillStyle = bGrad;
  ctx.fillRect(m.x + 4, m.y + 4, bannerW, m.h - 8);

  ctx.save();
  ctx.translate(m.x + 15, m.y + m.h - 12);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#DCE8FF';
  ctx.font = '700 11px "JetBrains Mono", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('GhostOS 2000', 0, 0);
  ctx.restore();

  const px = pointerX * w;
  const py = pointerY * h;
  for (let i = 0; i < layout.startMenuItems.length; i++) {
    const item = layout.startMenuItems[i];
    const hovered =
      px >= item.rect.x &&
      px <= item.rect.x + item.rect.w &&
      py >= item.rect.y &&
      py <= item.rect.y + item.rect.h;
    if (hovered) {
      ctx.fillStyle = '#14378A';
      ctx.fillRect(item.rect.x, item.rect.y, item.rect.w, item.rect.h);
    }

    // Crisp mini pixel item icon
    const ix = item.rect.x + 7;
    const iy = item.rect.y + 10;
    if (i === 0) {
      // Mini Paint palette
      ctx.fillStyle = '#EFE5D0';
      ctx.fillRect(ix, iy + 2, 16, 12);
      ctx.strokeStyle = hovered ? '#FFFFFF' : '#1D2944';
      ctx.lineWidth = 1;
      ctx.strokeRect(ix, iy + 2, 16, 12);
      ctx.fillStyle = '#D4483B';
      ctx.fillRect(ix + 2, iy + 4, 4, 4);
      ctx.fillStyle = '#2B7DA8';
      ctx.fillRect(ix + 9, iy + 4, 4, 4);
      ctx.fillStyle = '#DFA72A';
      ctx.fillRect(ix + 5, iy + 9, 5, 3);
    } else if (i === 1) {
      // Mini Notepad sheet
      ctx.fillStyle = '#FAF7EE';
      ctx.fillRect(ix + 2, iy + 1, 12, 14);
      ctx.strokeStyle = hovered ? '#FFFFFF' : '#1D2944';
      ctx.lineWidth = 1;
      ctx.strokeRect(ix + 2, iy + 1, 12, 14);
      ctx.fillStyle = '#3B6CB8';
      ctx.fillRect(ix + 2, iy + 1, 12, 3);
      ctx.fillStyle = '#6D7D98';
      ctx.fillRect(ix + 4, iy + 7, 8, 1.5);
      ctx.fillRect(ix + 4, iy + 10, 6, 1.5);
    } else if (i === 2) {
      // Mini pixel Ghost.exe icon
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(ix + 2, iy + 1, 12, 13);
      ctx.strokeStyle = '#13327A';
      ctx.lineWidth = 1;
      ctx.strokeRect(ix + 2, iy + 1, 12, 13);
      ctx.fillStyle = '#13327A';
      ctx.fillRect(ix + 5, iy + 5, 2, 3);
      ctx.fillRect(ix + 9, iy + 5, 2, 3);
    } else {
      // Mini eraser/reset icon
      ctx.fillStyle = '#F29BB2';
      ctx.fillRect(ix + 1, iy + 7, 9, 6);
      ctx.fillStyle = '#9BC2EB';
      ctx.fillRect(ix + 6, iy + 3, 9, 6);
      ctx.strokeStyle = hovered ? '#FFFFFF' : '#1D2944';
      ctx.lineWidth = 1;
      ctx.strokeRect(ix + 1, iy + 7, 9, 6);
      ctx.strokeRect(ix + 6, iy + 3, 9, 6);
    }

    ctx.fillStyle = hovered ? '#FFFFFF' : '#171717';
    ctx.font = '500 11.5px "Noto Sans SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, item.rect.x + 29, item.rect.y + item.rect.h * 0.5);
  }

  ctx.restore();
}

/**
 * Draws a classic 2000s beveled system alert dialog box (`系统提示 · Ghost.exe`),
 * returning the center coordinates of the `确定` button so the pixel cursor can click it!
 */
function drawClassicDialog(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isFront: boolean,
  okPressed: number,
): { okCenterX: number; okCenterY: number } {
  ctx.save();
  if (isFront) {
    ctx.fillStyle = 'rgba(8, 22, 24, 0.30)';
    ctx.fillRect(x + 4, y + 4, w, h);
  }
  drawBevelRect(ctx, x, y, w, h, '#D4D0C8', false);

  // Classic Royal-Blue Gradient Title Bar
  const titleH = 26;
  const tGrad = ctx.createLinearGradient(x + 4, y + 4, x + w - 4, y + 4);
  tGrad.addColorStop(0, isFront ? '#13327A' : '#6A7280');
  tGrad.addColorStop(1, isFront ? '#3E72BD' : '#969EA8');
  ctx.fillStyle = tGrad;
  ctx.fillRect(x + 4, y + 4, w - 8, titleH);

  // Tiny ghost pixel emblem on title bar
  ctx.fillStyle = isFront ? '#FFFFFF' : '#D5D9E0';
  ctx.fillRect(x + 10, y + 10, 12, 13);
  ctx.fillStyle = '#13327A';
  ctx.fillRect(x + 12.5, y + 14, 2, 3);
  ctx.fillRect(x + 17.5, y + 14, 2, 3);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '600 12px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('系统提示 · Ghost.exe', x + 28, y + 4 + titleH * 0.5);

  // Classic beveled geometric "×" close button
  drawWindowControlButton(ctx, x + w - 26, y + 7.5, 18, 'close');

  // Friendly 3D shaded yellow exclamation warning badge inside dialog
  ctx.fillStyle = '#E8BE38';
  ctx.strokeStyle = '#382B0C';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x + 36, y + 46);
  ctx.lineTo(x + 54, y + 80);
  ctx.lineTo(x + 18, y + 80);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#FFF3B8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + 22, y + 77);
  ctx.lineTo(x + 36, y + 51);
  ctx.stroke();

  ctx.fillStyle = '#1B1710';
  ctx.font = '800 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('!', x + 36, y + 68);

  // Dialog copy
  ctx.fillStyle = '#171717';
  ctx.font = '600 13px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('检测到一只路过的小幽灵！', x + 68, y + 58);
  ctx.fillStyle = '#4A4A4A';
  ctx.font = '400 11.5px "Noto Sans SC", sans-serif';
  ctx.fillText('它刚才不小心把窗口撞出了残影。', x + 68, y + 79);

  // Tactile 3D Beveled "确定 (OK)" button
  const btnW = 92;
  const btnH = 28;
  const btnX = x + w * 0.5 - btnW * 0.5;
  const btnY = y + h - 42;
  const pressed = isFront && okPressed > 0.35;
  drawBevelRect(ctx, btnX, btnY, btnW, btnH, '#D4D0C8', pressed);

  // Dotted focus rect on front OK button
  if (isFront) {
    ctx.strokeStyle = '#171717';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.strokeRect(btnX + 4.5, btnY + 4.5, btnW - 9, btnH - 9);
    ctx.setLineDash([]);
  }

  ctx.fillStyle = '#171717';
  ctx.font = '600 12px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('确 定', btnX + btnW * 0.5 + (pressed ? 1 : 0), btnY + btnH * 0.5 + (pressed ? 1 : 0));

  ctx.restore();
  return {
    okCenterX: btnX + btnW * 0.5,
    okCenterY: btnY + btnH * 0.5,
  };
}

/** Draws a razor-sharp classic pixelated white arrow cursor with black border. */
function drawPixelCursor(ctx: CanvasRenderingContext2D, x: number, y: number, clickBurst = 0): void {
  ctx.save();
  ctx.translate(x, y);

  if (clickBurst > 0.05) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${clickBurst * 0.85})`;
    ctx.lineWidth = 1.6;
    const rad = 6 + (1 - clickBurst) * 14;
    ctx.strokeRect(-rad * 0.5, -rad * 0.5, rad, rad);
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#121212';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 22);
  ctx.lineTo(5.5, 17);
  ctx.lineTo(9.5, 25);
  ctx.lineTo(13, 23.5);
  ctx.lineTo(9, 15.5);
  ctx.lineTo(16, 15.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function createY2kOsScene(): SceneModule {
  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, y2kInteraction } = renderCtx;
      const choreo = evaluateY2kChoreography(eraLocalTime);
      const layout = computeY2kDesktopLayout(w, h);
      const ui: Y2kInteractionState | null = y2kInteraction?.state ?? null;
      const nowMs = y2kInteraction?.nowMs ?? 0;

      // 1. Classic 2000s Teal Desktop Wallpaper + Subtle CRT Scanline Sheen
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2F8282');
      bg.addColorStop(0.55, '#277070');
      bg.addColorStop(1, '#1E5959');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Soft CRT monitor screen reflection arc
      const glare = ctx.createRadialGradient(w * 0.25, h * 0.14, 18, w * 0.35, h * 0.28, w * 0.72);
      glare.addColorStop(0, 'rgba(182, 236, 236, 0.12)');
      glare.addColorStop(1, 'rgba(182, 236, 236, 0)');
      ctx.fillStyle = glare;
      ctx.fillRect(0, 0, w, h);

      // Subtle crisp 2000s desktop grid dots
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      for (let gx = 12; gx < w; gx += 28) {
        for (let gy = 12; gy < layout.taskbarY; gy += 28) {
          ctx.fillRect(gx, gy, 1.5, 1.5);
        }
      }

      // 2. Desktop Icons, Paint Window, Optional Notepad & Taskbar (Layer 1)
      ctx.save();
      ctx.translate(panelOffsetX * 0.72, 0);

      for (const icon of layout.icons) {
        const isSel = ui ? ui.selectedIcon === icon.kind : icon.kind === 'paint';
        const isHover = ui ? ui.hoveredIcon === icon.kind : false;
        drawPixelDesktopIcon(
          ctx,
          icon.rect.x + 10,
          icon.rect.y,
          icon.kind,
          icon.label,
          isSel,
          isHover,
        );
      }

      drawRetroPaintWindow(
        ctx,
        layout,
        ui ? ui.selectedToolIndex : 7,
        ui ? ui.activeColor : '#D4483B',
        ui ? ui.paintDabs : [],
        ui ? ui.hoveredCanvasNorm : null,
      );

      // Classic 2000s Beveled Gray Taskbar docked neatly ABOVE our bottom control bar!
      const { taskbarY: taskY, taskbarH: taskH } = layout;
      drawBevelRect(ctx, 0, taskY, w, taskH, '#D4D0C8', false);

      // "开始" Start button
      const startPressed = Boolean(ui?.startMenuOpen);
      drawBevelRect(
        ctx,
        layout.startBtnRect.x,
        layout.startBtnRect.y,
        layout.startBtnRect.w,
        layout.startBtnRect.h,
        startPressed ? '#E4E0D8' : '#D4D0C8',
        startPressed,
      );
      drawPixelFlagEmblem(
        ctx,
        layout.startBtnRect.x + 7 + (startPressed ? 1 : 0),
        layout.startBtnRect.y + 7 + (startPressed ? 1 : 0),
        1,
      );
      ctx.fillStyle = '#171717';
      ctx.font = '700 12px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('开始', 31 + (startPressed ? 1 : 0), taskY + taskH * 0.5 + (startPressed ? 1 : 0));

      // Quick Launch divider + 3 mini shortcut glyphs
      ctx.strokeStyle = '#808080';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(84.5, taskY + 5);
      ctx.lineTo(84.5, taskY + taskH - 5);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(85.5, taskY + 5);
      ctx.lineTo(85.5, taskY + taskH - 5);
      ctx.stroke();

      // Quick Launch mini icons (Show Desktop, Paint, Ghost.exe)
      const qlY = taskY + 10;
      ctx.fillStyle = '#2B7DA8';
      ctx.fillRect(92, qlY, 12, 11);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(94, qlY + 2, 6, 7);
      ctx.fillStyle = '#D4483B';
      ctx.fillRect(111, qlY + 1, 11, 10);
      ctx.fillStyle = '#F2C94C';
      ctx.fillRect(113, qlY + 3, 5, 5);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(129, qlY + 1, 10, 11);
      ctx.fillStyle = '#171717';
      ctx.fillRect(131, qlY + 4, 2, 2);
      ctx.fillRect(135, qlY + 4, 2, 2);

      // Raised grip handle before window tabs
      drawBevelRect(ctx, 146, taskY + 6, 3, taskH - 12, '#D4D0C8', false);

      // Background Paint taskbar button
      const paintTabActive = !choreo.dialogVisible;
      drawBevelRect(
        ctx,
        154,
        taskY + 4,
        158,
        taskH - 8,
        paintTabActive ? '#E6E4DE' : '#D4D0C8',
        paintTabActive,
      );
      ctx.fillStyle = '#D4483B';
      ctx.fillRect(162, taskY + 11, 10, 10);
      ctx.fillStyle = '#F5CC44';
      ctx.fillRect(165, taskY + 14, 4, 4);
      ctx.fillStyle = '#242424';
      ctx.font = `${paintTabActive ? '600' : '500'} 11px "Noto Sans SC", sans-serif`;
      ctx.fillText('画图板 - ghost_sketch', 178, taskY + taskH * 0.5);

      // Active Ghost.exe taskbar window tab
      if (choreo.dialogVisible) {
        drawBevelRect(ctx, 318, taskY + 4, 168, taskH - 8, '#E6E4DE', true);
        ctx.fillStyle = '#E8BE38';
        ctx.fillRect(326, taskY + 12, 9, 9);
        ctx.fillStyle = '#171717';
        ctx.font = '600 11px "Noto Sans SC", sans-serif';
        ctx.fillText('系统提示 · Ghost.exe', 340, taskY + taskH * 0.5);
      }

      // Sunken System Tray on right (Speaker + Blinking Dial-Up Modem + IME + 20:02 Clock)
      const tr = layout.trayRect;
      drawBevelRect(ctx, tr.x, tr.y, tr.w, tr.h, '#C9C5BD', true);

      // Mini pixel speaker icon
      const spX = tr.x + 10;
      const spY = tr.y + 8;
      ctx.fillStyle = '#2B3548';
      ctx.fillRect(spX, spY + 3, 3, 5);
      ctx.beginPath();
      ctx.moveTo(spX + 3, spY + 3);
      ctx.lineTo(spX + 7, spY);
      ctx.lineTo(spX + 7, spY + 11);
      ctx.lineTo(spX + 3, spY + 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#2B6CB0';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(spX + 7, spY + 5.5, 3.2, -0.7, 0.7);
      ctx.stroke();

      // Blinking Twin-Monitor Dial-up Modem icon
      const modemBurst =
        ui && ui.modemBurstAtMs >= 0 && nowMs - ui.modemBurstAtMs < 1400;
      const blinkPhase = Math.floor((eraLocalTime + (modemBurst ? nowMs * 0.008 : 0)) * 5) % 4;
      const mdX = tr.x + 28;
      const mdY = tr.y + 7;
      ctx.fillStyle = '#333C4D';
      ctx.fillRect(mdX, mdY + 4, 9, 7);
      ctx.fillRect(mdX + 6, mdY, 9, 7);
      ctx.fillStyle = blinkPhase === 0 || blinkPhase === 2 ? '#5CE8F0' : '#1E4C5C';
      ctx.fillRect(mdX + 2, mdY + 6, 5, 3);
      ctx.fillStyle = blinkPhase === 1 || blinkPhase === 2 ? '#72F272' : '#244A24';
      ctx.fillRect(mdX + 8, mdY + 2, 5, 3);

      // '中' IME indicator square
      drawBevelRect(ctx, tr.x + 50, tr.y + 5, 16, 16, '#DCD8D0', false);
      ctx.fillStyle = '#171717';
      ctx.font = '600 9.5px "Noto Sans SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('中', tr.x + 58, tr.y + 13.5);

      // Clock readout
      ctx.fillStyle = '#171717';
      ctx.font = '500 11.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('20:02', tr.x + 104, tr.y + tr.h * 0.5 + 0.5);

      // 3. Classic Cascading Error-Dialog Echo Trail (Iconic Solitaire / Alert Lag Trail!)
      let okCenterX = w * 0.68;
      let okCenterY = h * 0.52;
      const pingPulse =
        ui && ui.ghostPingAtMs >= 0 && nowMs - ui.ghostPingAtMs < 1600
          ? 1 - (nowMs - ui.ghostPingAtMs) / 1600
          : 0;
      const showDialogs = choreo.dialogVisible || pingPulse > 0.05;
      const trailCount = choreo.dialogVisible ? choreo.trailCount : pingPulse > 0.05 ? 3 : 0;

      if (showDialogs) {
        const dlgW = 312;
        const dlgH = 148;
        const startX = w * 0.52;
        const startY = h * 0.25;
        const stepX = 22;
        const stepY = 18;

        for (let i = 0; i <= trailCount; i++) {
          const isFront = i === trailCount;
          const pos = drawClassicDialog(
            ctx,
            startX + i * stepX,
            startY + i * stepY,
            dlgW,
            dlgH,
            isFront,
            choreo.okPressed,
          );
          if (isFront) {
            okCenterX = pos.okCenterX;
            okCenterY = pos.okCenterY;
          }
        }
      }

      if (ui?.notepadOpen) {
        drawRetroNotepadWindow(ctx, layout);
      }

      if (ui?.startMenuOpen) {
        drawStartMenuPopup(ctx, layout, ui.pointerX, ui.pointerY, w, h);
      }

      ctx.restore();

      // 4. Hero Beveled Glossy Y2K Little Ghost + Pixel Arrow Cursor clicking "确定"!
      if (ghost.visibleInCorridor) {
        const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
        const ghostX = ghost.screenX * w;
        const ghostY = ghost.screenY * h;

        const y2kGhost: GhostState =
          choreo.cursorMove > 0.05
            ? {
                ...ghost,
                expression: choreo.okPressed > 0.2 ? 'delighted' : 'mischievous',
                lookX: 0.72,
                rightHand: {
                  ...ghost.rightHand,
                  dx: Math.min(1.12, ghost.rightHand.dx + choreo.cursorMove * 0.22),
                  dy: ghost.rightHand.dy - choreo.okPressed * 0.14,
                },
              }
            : ghost;

        drawStyledGhost(ctx, ghostX, ghostY, y2kGhost, {
          radius: ghostR,
          style: 'y2k',
          time: eraLocalTime,
        });

        // Animated pixel cursor gliding smoothly onto the "确定" button and clicking it!
        if (choreo.dialogVisible && choreo.cursorMove > 0.02) {
          const worldOkX = okCenterX + panelOffsetX * 0.72;
          const worldOkY = okCenterY;
          const curStartX = ghostX + ghostR * 1.1;
          const curStartY = ghostY - ghostR * 0.15;
          const curX = curStartX + (worldOkX - curStartX) * choreo.cursorMove;
          const curY = curStartY + (worldOkY - curStartY) * choreo.cursorMove;
          drawPixelCursor(ctx, curX, curY, choreo.okPressed);
        }
      }

      // 5. Subtle 2000s CRT Horizontal Scanlines & Corner Screen Vignette
      ctx.save();
      ctx.fillStyle = 'rgba(8, 22, 24, 0.042)';
      for (let sy = 0; sy < h; sy += 3) {
        ctx.fillRect(0, sy, w, 1);
      }
      const vig = ctx.createRadialGradient(
        w * 0.5,
        h * 0.45,
        Math.min(w, h) * 0.42,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.76,
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(6, 18, 20, 0.22)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // 6. Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    dispose() {},
  };
}
