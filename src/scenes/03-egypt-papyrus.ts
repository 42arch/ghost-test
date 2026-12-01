import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import {
  evaluateEgyptInteractiveBoosts,
  evaluateEgyptPapyrusChoreography,
  evaluateEgyptScepterState,
  RITUAL_CENTER_POS,
  SCEPTER_REST_POS,
  type EgyptGlyphKind,
} from './egyptPapyrusInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'egyptPapyrus')!;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Draws the upper temple lotus-bud frieze (repeating pointed lapis buds with carnelian medallions).
 */
function drawTopLotusBudFrieze(
  ctx: CanvasRenderingContext2D,
  w: number,
  topY: number,
  budH: number,
  panelOffsetX: number,
): void {
  ctx.save();
  const spacing = 36;
  const shift = ((panelOffsetX * 0.14) % spacing + spacing) % spacing;

  // Warm sand cornice backing
  ctx.fillStyle = '#D5BC8B';
  ctx.fillRect(0, topY, w, budH);

  for (let x = -spacing + shift; x <= w + spacing; x += spacing) {
    const cx = x + spacing * 0.5;
    const baseY = topY + budH - 4;
    const tipY = topY + 6;

    // Outer ochre halo stroke + pointed lapis lotus bud
    ctx.fillStyle = '#25547E';
    ctx.strokeStyle = '#332314';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx, tipY);
    ctx.quadraticCurveTo(cx + 11, topY + budH * 0.56, cx + 8.5, baseY);
    ctx.lineTo(cx - 8.5, baseY);
    ctx.quadraticCurveTo(cx - 11, topY + budH * 0.56, cx, tipY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Small ochre collar bar at bud base
    ctx.fillStyle = '#D7A33B';
    ctx.fillRect(cx - 8.5, baseY - 3, 17, 3.2);

    // Carnelian red lotus heart medallion
    ctx.fillStyle = '#B84A2E';
    ctx.beginPath();
    ctx.arc(cx, baseY - 12, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draws the traditional polychrome Egyptian block-band (Khekher) border frieze.
 */
function drawEgyptianBlockFrieze(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  bandH: number,
  panelOffsetX: number,
): void {
  ctx.save();
  const colors = ['#1E4C7A', '#D9A438', '#B9462B', '#EFE3C2', '#3A6B56'];
  const blockW = 28;
  const shift = ((panelOffsetX * 0.16) % (blockW * colors.length) + blockW * colors.length) % (blockW * colors.length);

  // Dark framing rules
  ctx.fillStyle = '#2D2013';
  ctx.fillRect(x, y, width, 2.2);
  ctx.fillRect(x, y + bandH - 2.2, width, 2.2);

  const innerY = y + 2.2;
  const innerH = bandH - 4.4;
  let idx = 0;
  for (let bx = x - blockW * colors.length + shift; bx < x + width + blockW; bx += blockW) {
    ctx.fillStyle = colors[idx % colors.length];
    ctx.fillRect(bx, innerY, blockW, innerH);
    ctx.strokeStyle = 'rgba(45, 32, 19, 0.62)';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(bx, innerY, blockW, innerH);
    idx++;
  }
  ctx.restore();
}

/**
 * Draws the lower sandstone architectural dado with stylized upright lotus-bud outlines.
 */
function drawBottomDado(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  topY: number,
  panelOffsetX: number,
): void {
  ctx.save();
  const dadoGrad = ctx.createLinearGradient(0, topY, 0, h);
  dadoGrad.addColorStop(0, '#C7A971');
  dadoGrad.addColorStop(1, '#B39258');
  ctx.fillStyle = dadoGrad;
  ctx.fillRect(0, topY, w, h - topY);

  const spacing = 68;
  const shift = ((panelOffsetX * 0.16) % spacing + spacing) % spacing;
  const budTop = topY + 20;
  const budBot = Math.min(h - 14, topY + 96);

  ctx.strokeStyle = 'rgba(72, 56, 36, 0.42)';
  ctx.lineWidth = 2.2;
  for (let x = -spacing + shift; x <= w + spacing; x += spacing) {
    const cx = x + spacing * 0.5;
    ctx.beginPath();
    ctx.moveTo(cx, budTop);
    ctx.quadraticCurveTo(cx + 15, lerp(budTop, budBot, 0.55), cx + 9, budBot);
    ctx.lineTo(cx - 9, budBot);
    ctx.quadraticCurveTo(cx - 15, lerp(budTop, budBot, 0.55), cx, budTop);
    ctx.closePath();
    ctx.stroke();

    // Subtle inner vertical stem line
    ctx.beginPath();
    ctx.moveTo(cx, budTop + 14);
    ctx.lineTo(cx, budBot - 10);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the faint Egyptian artist's canon-of-proportions square grid & aged plaster cracks.
 */
function drawFrescoGridAndCracks(
  ctx: CanvasRenderingContext2D,
  w: number,
  topY: number,
  botY: number,
  panelOffsetX: number,
): void {
  ctx.save();
  const cell = Math.max(36, Math.round(Math.min(w, botY - topY) / 14));
  const ox = ((panelOffsetX * 0.16) % cell + cell) % cell;

  // Faint ochre-red canon grid lines
  ctx.strokeStyle = 'rgba(154, 114, 68, 0.22)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = ox; x <= w; x += cell) {
    ctx.moveTo(x, topY);
    ctx.lineTo(x, botY);
  }
  for (let y = topY; y <= botY; y += cell) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();

  // Delicate terracotta "+" registration ticks on every 3rd grid intersection
  ctx.strokeStyle = 'rgba(176, 76, 52, 0.36)';
  ctx.lineWidth = 1.1;
  let colIdx = 0;
  for (let x = ox; x <= w; x += cell) {
    let rowIdx = 0;
    for (let y = topY + cell; y < botY - cell * 0.5; y += cell) {
      if (colIdx % 3 === 1 && rowIdx % 3 === 1) {
        ctx.beginPath();
        ctx.moveTo(x - 4, y);
        ctx.lineTo(x + 4, y);
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x, y + 4);
        ctx.stroke();
      }
      rowIdx++;
    }
    colIdx++;
  }

  // Deterministic aged plaster/papyrus hairline cracks
  const cracks: Array<Array<[number, number]>> = [
    [
      [0.11, 0.26],
      [0.14, 0.31],
      [0.155, 0.37],
      [0.148, 0.43],
    ],
    [
      [0.65, 0.28],
      [0.72, 0.255],
      [0.78, 0.24],
      [0.83, 0.285],
      [0.87, 0.35],
      [0.86, 0.42],
    ],
    [
      [0.29, 0.72],
      [0.31, 0.76],
      [0.305, 0.81],
    ],
    [
      [0.63, 0.71],
      [0.655, 0.64],
      [0.68, 0.58],
    ],
    [
      [0.71, 0.55],
      [0.755, 0.57],
      [0.795, 0.61],
    ],
  ];

  ctx.strokeStyle = 'rgba(92, 68, 42, 0.28)';
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  for (const crack of cracks) {
    ctx.beginPath();
    crack.forEach(([nx, ny], i) => {
      const px = nx * w + panelOffsetX * 0.16;
      const py = topY + (botY - topY) * ((ny - 0.1) / 0.72);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a monumental fluted Egyptian temple column with polychrome necking & papyrus-bell capital.
 */
function drawFlutedTempleColumn(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  botY: number,
  shaftW: number,
): void {
  ctx.save();
  const capH = 44;
  const collarH = 26;
  const shaftTop = topY + capH + collarH;

  // Fluted sandstone shaft
  const shaftGrad = ctx.createLinearGradient(cx - shaftW * 0.5, 0, cx + shaftW * 0.5, 0);
  shaftGrad.addColorStop(0, '#C5A978');
  shaftGrad.addColorStop(0.32, '#DEC89B');
  shaftGrad.addColorStop(0.7, '#D5BB8A');
  shaftGrad.addColorStop(1, '#B39463');
  ctx.fillStyle = shaftGrad;
  ctx.strokeStyle = 'rgba(72, 54, 34, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.fillRect(cx - shaftW * 0.5, shaftTop, shaftW, botY - shaftTop);
  ctx.strokeRect(cx - shaftW * 0.5, shaftTop, shaftW, botY - shaftTop);

  // Vertical flutes
  ctx.strokeStyle = 'rgba(104, 80, 48, 0.25)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    const fx = cx + i * (shaftW * 0.17);
    ctx.beginPath();
    ctx.moveTo(fx, shaftTop);
    ctx.lineTo(fx, botY);
    ctx.stroke();
  }

  // Polychrome banded neck collar
  const bands = ['#D6A23C', '#24527A', '#B64B30', '#4A7B64', '#D6A23C'];
  const bandH = collarH / bands.length;
  bands.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.fillRect(cx - shaftW * 0.54, topY + capH + i * bandH, shaftW * 1.08, bandH);
  });
  ctx.strokeStyle = '#332314';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(cx - shaftW * 0.54, topY + capH, shaftW * 1.08, collarH);

  // Flaring sage-papyrus bell capital
  ctx.fillStyle = '#738564';
  ctx.strokeStyle = '#332314';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - shaftW * 0.54, topY + capH);
  ctx.quadraticCurveTo(cx - shaftW * 0.72, topY + capH * 0.4, cx - shaftW * 0.96, topY + 2);
  ctx.lineTo(cx + shaftW * 0.96, topY + 2);
  ctx.quadraticCurveTo(cx + shaftW * 0.72, topY + capH * 0.4, cx + shaftW * 0.54, topY + capH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle vertical sepal ribs on capital
  ctx.strokeStyle = 'rgba(42, 54, 34, 0.35)';
  ctx.lineWidth = 1;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * shaftW * 0.18, topY + capH);
    ctx.lineTo(cx + i * shaftW * 0.34, topY + 4);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a crisp stylized Egyptian hieroglyph symbol centered at (cx, cy).
 */
function drawHieroglyph(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  kind: EgyptGlyphKind | 'reed' | 'waves' | 'sun' | 'feather',
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, size * 0.105);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (kind) {
    case 'ankh': {
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.28, size * 0.2, size * 0.27, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.01);
      ctx.lineTo(0, size * 0.54);
      ctx.moveTo(-size * 0.32, size * 0.09);
      ctx.lineTo(size * 0.32, size * 0.09);
      ctx.stroke();
      break;
    }
    case 'lotus': {
      ctx.beginPath();
      ctx.moveTo(0, size * 0.44);
      ctx.lineTo(0, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, size * 0.06);
      ctx.quadraticCurveTo(-size * 0.34, -size * 0.1, -size * 0.28, -size * 0.38);
      ctx.quadraticCurveTo(-size * 0.08, -size * 0.2, 0, -size * 0.45);
      ctx.quadraticCurveTo(size * 0.08, -size * 0.2, size * 0.28, -size * 0.38);
      ctx.quadraticCurveTo(size * 0.34, -size * 0.1, 0, size * 0.06);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'eye': {
      ctx.beginPath();
      ctx.moveTo(-size * 0.46, 0);
      ctx.quadraticCurveTo(0, -size * 0.32, size * 0.46, 0);
      ctx.quadraticCurveTo(0, size * 0.24, -size * 0.46, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -size * 0.02, size * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'waves': {
      ctx.beginPath();
      for (let i = -3; i <= 3; i++) {
        const px = i * size * 0.135;
        const py = i % 2 === 0 ? -size * 0.11 : size * 0.11;
        if (i === -3) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      break;
    }
    case 'sun': {
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.095, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'feather': {
      ctx.beginPath();
      ctx.moveTo(-size * 0.1, size * 0.44);
      ctx.lineTo(-size * 0.1, -size * 0.38);
      ctx.quadraticCurveTo(size * 0.26, -size * 0.42, size * 0.2, -size * 0.04);
      ctx.quadraticCurveTo(size * 0.15, size * 0.2, -size * 0.1, size * 0.24);
      ctx.stroke();
      break;
    }
    case 'reed':
    default: {
      ctx.beginPath();
      ctx.moveTo(-size * 0.08, size * 0.44);
      ctx.lineTo(-size * 0.08, -size * 0.4);
      ctx.quadraticCurveTo(size * 0.28, -size * 0.26, -size * 0.08, size * 0.04);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

/**
 * Draws the symmetrical vertical hieroglyph registers flanking the left & right temple walls.
 */
function drawHieroglyphColumns(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  panelOffsetX: number,
): void {
  const glyphSize = Math.min(w, h) * 0.024;
  const colW = w * 0.031;

  const drawBlock = (
    startX: number,
    colCount: number,
    topY: number,
    botY: number,
    matrix: Array<Array<EgyptGlyphKind | 'reed' | 'waves' | 'sun' | 'feather'>>,
  ) => {
    ctx.save();
    // Vertical sepia column rules
    ctx.strokeStyle = 'rgba(116, 78, 38, 0.42)';
    ctx.lineWidth = 1.25;
    for (let c = 0; c <= colCount; c++) {
      const rx = startX + c * colW + panelOffsetX * 0.18;
      ctx.beginPath();
      ctx.moveTo(rx, topY);
      ctx.lineTo(rx, botY);
      ctx.stroke();
    }

    const rows = matrix[0].length;
    const stepY = (botY - topY - 18) / Math.max(1, rows - 1);
    for (let c = 0; c < colCount; c++) {
      const cx = startX + (c + 0.5) * colW + panelOffsetX * 0.18;
      for (let r = 0; r < rows; r++) {
        const cy = topY + 12 + r * stepY;
        const kind = matrix[c][r];
        const color =
          kind === 'eye' || kind === 'sun'
            ? 'rgba(34, 82, 122, 0.78)'
            : kind === 'waves' || kind === 'reed'
              ? 'rgba(176, 68, 44, 0.78)'
              : 'rgba(54, 108, 90, 0.8)';
        drawHieroglyph(ctx, cx, cy, glyphSize, kind, color);
      }
    }
    ctx.restore();
  };

  // Left pair (starts cleanly below top-left stamp card!)
  drawBlock(w * 0.132, 2, h * 0.17, h * 0.415, [
    ['waves', 'sun', 'reed', 'eye', 'ankh', 'waves'],
    ['ankh', 'waves', 'sun', 'reed', 'eye', 'ankh'],
  ]);

  // Right trio
  drawBlock(w * 0.76, 3, h * 0.132, h * 0.395, [
    ['ankh', 'waves', 'sun', 'reed', 'eye', 'ankh'],
    ['eye', 'ankh', 'waves', 'sun', 'reed', 'eye'],
    ['reed', 'eye', 'ankh', 'waves', 'sun', 'reed'],
  ]);
}

/**
 * Draws the central Royal Cartouche featuring a playful Little Ghost hieroglyph
 * and archival inscription 「小幽灵到此一游」.
 */
function drawGhostRoyalCartouche(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  scale: number,
  glow: number,
  hovered: boolean,
  time: number,
): void {
  ctx.save();
  ctx.translate(cx, topY);
  ctx.scale(scale, scale);

  const cw = 72;
  const ch = 192;
  const rx = cw * 0.5;

  // Soft solar halo when hovered or clicked
  if (glow > 0.05 || hovered) {
    const haloAlpha = Math.min(0.55, glow * 0.45 + (hovered ? 0.18 : 0));
    const halo = ctx.createRadialGradient(0, ch * 0.5, 16, 0, ch * 0.5, 130);
    halo.addColorStop(0, `rgba(255, 226, 130, ${haloAlpha})`);
    halo.addColorStop(1, 'rgba(255, 226, 130, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, ch * 0.5, 130, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cartouche stadium outline path helper
  const traceCapsule = (pad: number) => {
    const hw = rx - pad;
    const r = hw;
    ctx.beginPath();
    ctx.arc(0, r + pad, r, Math.PI, 0);
    ctx.lineTo(hw, ch - r - pad);
    ctx.arc(0, ch - r - pad, r, 0, Math.PI);
    ctx.closePath();
  };

  // Outer golden rope rim
  traceCapsule(0);
  ctx.fillStyle = '#D7A338';
  ctx.strokeStyle = hovered ? '#B9462B' : '#3C2816';
  ctx.lineWidth = hovered ? 2.6 : 2.1;
  ctx.fill();
  ctx.stroke();

  // Inner bright cream papyrus field
  traceCapsule(6);
  ctx.fillStyle = '#F7EED4';
  ctx.strokeStyle = '#9A6C26';
  ctx.lineWidth = 1.4;
  ctx.fill();
  ctx.stroke();

  // Delicate rope-bead ticks along the golden rim
  ctx.strokeStyle = 'rgba(116, 72, 22, 0.45)';
  ctx.lineWidth = 1.2;
  for (let y = rx; y <= ch - rx; y += 9) {
    ctx.beginPath();
    ctx.moveTo(-rx + 1, y);
    ctx.lineTo(-rx + 5, y + 3);
    ctx.moveTo(rx - 1, y);
    ctx.lineTo(rx - 5, y + 3);
    ctx.stroke();
  }

  // Flat golden cartouche base bar
  ctx.fillStyle = '#C7922E';
  ctx.strokeStyle = '#3C2816';
  ctx.lineWidth = 1.8;
  ctx.fillRect(-rx - 7, ch + 3, cw + 14, 9);
  ctx.strokeRect(-rx - 7, ch + 3, cw + 14, 9);

  // 1) Top Glyph: Cute Lapis-Blue Little Ghost Hieroglyph!
  const bob = Math.sin(time * 4.5) * (1.2 + glow * 4.5);
  ctx.save();
  ctx.translate(0, 44 + bob);
  ctx.fillStyle = '#24598A';
  ctx.strokeStyle = '#1E150D';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.bezierCurveTo(12, -18, 15, -6, 14, 14);
  ctx.lineTo(9, 10);
  ctx.lineTo(4, 15);
  ctx.lineTo(0, 10);
  ctx.lineTo(-4, 15);
  ctx.lineTo(-9, 10);
  ctx.lineTo(-14, 14);
  ctx.bezierCurveTo(-15, -6, -12, -18, 0, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Two tiny cream eyes
  ctx.fillStyle = '#FAF2DB';
  ctx.beginPath();
  ctx.arc(-4.5, -4, 2.2, 0, Math.PI * 2);
  ctx.arc(4.5, -4, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2) Middle Glyph: Walking legs (striding glyph) + golden solar disc
  ctx.strokeStyle = '#B8462B';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, 94);
  ctx.lineTo(-4, 78);
  ctx.lineTo(4, 94);
  ctx.moveTo(-17, 94);
  ctx.lineTo(-12, 94);
  ctx.moveTo(2, 94);
  ctx.lineTo(8, 94);
  ctx.stroke();

  ctx.fillStyle = '#E0A834';
  ctx.strokeStyle = '#3C2816';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(16, 85, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 3) Lower-middle Glyph: Blue water wave line
  ctx.strokeStyle = '#24598A';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-20, 114);
  ctx.lineTo(20, 114);
  ctx.stroke();
  drawHieroglyph(ctx, 0, 114, 24, 'waves', '#24598A');

  // 4) Bottom Glyph pair: Malachite Ankh + Terracotta Reed Leaf
  drawHieroglyph(ctx, -11, 146, 26, 'ankh', '#3A745E');
  drawHieroglyph(ctx, 13, 146, 26, 'reed', '#B8462B');

  // Delicate Chinese archival subtitle below cartouche bar: 「小幽灵到此一游」
  ctx.fillStyle = '#6E5332';
  ctx.font = '600 11.5px "Noto Serif SC", "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('「小幽灵到此一游」', 0, ch + 18);

  ctx.restore();
}

/**
 * Draws the iconic royal blue-and-gold striped Nemes headdress with golden Uraeus brow crest.
 * Reused seamlessly across:
 *   1. Seated on the Pharaoh statue
 *   2. Flying mid-air during snatch
 *   3. Worn grandly by the Little Ghost
 *   4. Arcing politely back onto the Pharaoh statue
 */
function drawNemesHeaddress(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  tilt: number,
  sparkle = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);

  const outline = '#26180B';
  const traceHood = () => {
    ctx.beginPath();
    // Rounded royal dome top -> flaring wing cheeks -> hanging lappets framing face
    ctx.moveTo(0, -34);
    ctx.bezierCurveTo(22, -34, 38, -22, 46, -2);
    ctx.bezierCurveTo(50, 10, 48, 22, 44, 34);
    ctx.lineTo(27, 34);
    ctx.bezierCurveTo(28, 18, 26, 6, 22, -4);
    ctx.quadraticCurveTo(0, -10, -22, -4);
    ctx.bezierCurveTo(-26, 6, -28, 18, -27, 34);
    ctx.lineTo(-44, 34);
    ctx.bezierCurveTo(-48, 22, -50, 10, -46, -2);
    ctx.bezierCurveTo(-38, -22, -22, -34, 0, -34);
    ctx.closePath();
  };

  // Base royal gold fill
  traceHood();
  ctx.fillStyle = '#E6B33E';
  ctx.fill();

  // Clipped royal lapis-blue Nemes stripes (horizontal on lappets + radial fan across crown!)
  ctx.save();
  traceHood();
  ctx.clip();

  // Lapis stripes on side lappets
  ctx.fillStyle = '#204E7C';
  for (let sy = -4; sy <= 34; sy += 9.5) {
    ctx.fillRect(-52, sy, 104, 4.8);
  }

  // Radial crown stripes above forehead
  ctx.strokeStyle = '#204E7C';
  ctx.lineWidth = 5;
  for (let i = -4; i <= 4; i++) {
    const a = -Math.PI * 0.5 + i * 0.24;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 14, -4 + Math.sin(a) * 14);
    ctx.lineTo(Math.cos(a) * 52, -4 + Math.sin(a) * 44);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp dark carbon outline around hood
  traceHood();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Golden forehead band (diadem)
  ctx.fillStyle = '#F2C655';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-25, -12, 50, 9, 4);
  ctx.fill();
  ctx.stroke();

  // Royal golden Uraeus (sacred cobra crest) centered on diadem
  ctx.fillStyle = '#F7D268';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, -16, 6.2, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#B9462B';
  ctx.beginPath();
  ctx.arc(0, -16, 2.3, 0, Math.PI * 2);
  ctx.fill();

  // Optional golden glint sparkles when freshly returned or boosted
  if (sparkle > 0.08) {
    ctx.strokeStyle = `rgba(255, 240, 162, ${Math.min(1, sparkle)})`;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const rays = [
      [-32, -30, -40, -38],
      [0, -40, 0, -51],
      [32, -30, 40, -38],
    ];
    for (const [x1, y1, x2, y2] of rays) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws the ceremonial Pharaoh Statue standing on a two-tier Ankh-carved sandstone pedestal.
 * Returns the exact anchor coordinates of the Pharaoh's crown for the shared Nemes headdress!
 */
function drawPharaohStatue(
  ctx: CanvasRenderingContext2D,
  x: number,
  floorY: number,
  scale: number,
  baldAmount: number,
  lookRightAmount: number,
  hovered: boolean,
  time: number,
): { headX: number; headY: number } {
  ctx.save();
  ctx.translate(x, floorY);
  ctx.scale(scale, scale);

  const outline = '#2B1D10';

  // Subtle hover rim highlight around pedestal
  if (hovered) {
    ctx.fillStyle = 'rgba(247, 217, 126, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, -110, 68, 124, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Two-tier carved sandstone pedestal
  ctx.fillStyle = '#B89A68';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.fillRect(-58, -38, 116, 38);
  ctx.strokeRect(-58, -38, 116, 38);

  ctx.fillStyle = '#C9AC78';
  ctx.fillRect(-46, -54, 92, 16);
  ctx.strokeRect(-46, -54, 92, 16);

  // 3 carved Ankh reliefs along front of pedestal
  for (let i = -1; i <= 1; i++) {
    drawHieroglyph(ctx, i * 32, -19, 17, 'ankh', 'rgba(72, 52, 30, 0.72)');
  }

  // Ceremonial standing legs (side-by-side mummiform/royal stance)
  ctx.fillStyle = '#C9A86A';
  ctx.fillRect(-20, -112, 19, 58);
  ctx.strokeRect(-20, -112, 19, 58);
  ctx.fillRect(1, -112, 19, 58);
  ctx.strokeRect(1, -112, 19, 58);

  // Gold & lapis ceremonial royal kilt (Shendyt)
  ctx.fillStyle = '#E0AE3C';
  ctx.beginPath();
  ctx.moveTo(-25, -148);
  ctx.lineTo(25, -148);
  ctx.lineTo(29, -104);
  ctx.lineTo(-29, -104);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Central lapis loincloth tab
  ctx.fillStyle = '#204E7C';
  ctx.fillRect(-9, -148, 18, 44);
  ctx.strokeRect(-9, -148, 18, 44);

  // Wrapped golden ceremonial torso
  ctx.fillStyle = '#D9B97C';
  ctx.beginPath();
  ctx.roundRect(-27, -214, 54, 68, 6);
  ctx.fill();
  ctx.stroke();

  // Ornate lapis & gold Usekh broad collar
  ctx.strokeStyle = '#204E7C';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, -212, 20, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#E6B33E';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, -212, 24, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  // Crossed ceremonial arms across chest
  ctx.fillStyle = '#E5CBA0';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-29, -186, 58, 15, 6);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(-27, -173, 54, 14, 6);
  ctx.fill();
  ctx.stroke();

  // Crossed golden crook & flail insignia over chest
  ctx.strokeStyle = '#E6B33E';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -172);
  ctx.lineTo(14, -206);
  ctx.moveTo(14, -172);
  ctx.lineTo(-14, -206);
  ctx.stroke();
  // Tiny crook hook + flail tip
  ctx.beginPath();
  ctx.arc(14, -208, 4.5, -Math.PI, Math.PI * 0.25);
  ctx.stroke();

  // Smooth round golden-sandstone Pharaoh head (center at y = -238)
  const headLocalY = -238;
  const headGrad = ctx.createRadialGradient(-7, headLocalY - 8, 4, 0, headLocalY, 24);
  headGrad.addColorStop(0, '#F5E7C8');
  headGrad.addColorStop(0.65, '#DFC48D');
  headGrad.addColorStop(1, '#BE9B60');
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(0, headLocalY, 19.5, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ears
  ctx.fillStyle = '#D6B77D';
  ctx.beginPath();
  ctx.ellipse(-20.5, headLocalY + 1, 3.5, 6.5, 0, 0, Math.PI * 2);
  ctx.ellipse(20.5, headLocalY + 1, 3.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Comedic bald-head specular glare + 3 shiny light-blue ticks when Nemes is stolen!
  if (baldAmount > 0.05) {
    ctx.save();
    ctx.globalAlpha = baldAmount;

    // Glossy bald oval highlight on forehead dome
    ctx.fillStyle = 'rgba(255, 253, 242, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-5, headLocalY - 12, 6, 3.2, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // 3 shiny sky-blue "bald shine!" lines radiating from the bare crown
    const pulse = 1 + Math.sin(time * 9) * 0.14;
    ctx.strokeStyle = '#4B97C7';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    const ticks: Array<[number, number, number, number]> = [
      [-12, headLocalY - 27, -18 * pulse, headLocalY - 37 * pulse],
      [0, headLocalY - 29, 0, headLocalY - 41 * pulse],
      [12, headLocalY - 27, 18 * pulse, headLocalY - 37 * pulse],
    ];
    for (const [x1, y1, x2, y2] of ticks) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Expressive Eyes: serene royal gaze normally -> wide shocked side-eye right when bald!
  const pupilShiftX = lookRightAmount * 3.4;
  const eyeRy = lerp(3.4, 5.2, baldAmount);
  for (const side of [-1, 1]) {
    const ex = side * 7.8;
    const ey = headLocalY - 2;
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 5.5, eyeRy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.arc(ex + pupilShiftX, ey, lerp(2.2, 2.5, baldAmount), 0, Math.PI * 2);
    ctx.fill();

    // Raised startled brows when bald
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(ex - 5, ey - 6.5 - baldAmount * 2.5);
    ctx.quadraticCurveTo(ex, ey - 9 - baldAmount * 3, ex + 5, ey - 6.5 - baldAmount * 2);
    ctx.stroke();
  }

  // Mouth: calm serene horizontal royal line -> shocked tiny open "o" when bald!
  if (baldAmount > 0.25) {
    ctx.fillStyle = '#5E3022';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, headLocalY + 11.5, 3.4 * baldAmount, 4.4 * baldAmount, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-4.5, headLocalY + 11);
    ctx.lineTo(4.5, headLocalY + 11);
    ctx.stroke();
  }

  ctx.restore();

  return {
    headX: x,
    headY: floorY + (headLocalY - 11) * scale,
  };
}

/**
 * Draws a canonical Egyptian temple attendant (male scribe/bearer or white-dress priestess)
 * with animated lotus/tablet lift and comedic red "!" exclamation mark pop!
 */
function drawEgyptianAttendant(
  ctx: CanvasRenderingContext2D,
  x: number,
  floorY: number,
  scale: number,
  facing: 1 | -1,
  variant: 'tablet' | 'male-lotus' | 'priestess-lotus',
  surprise: number,
  wavePhase: number,
): void {
  ctx.save();
  ctx.translate(x, floorY);
  ctx.scale(scale * facing, scale);

  const outline = '#2A1B0E';
  const skin = variant === 'priestess-lotus' ? '#E4BE7B' : '#C7723B';

  if (variant === 'priestess-lotus') {
    // Feet peeking below long white linen sheath dress (Kalasiris)
    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.lineTo(18, -2);
    ctx.lineTo(24, -10);
    ctx.lineTo(-16, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Long slender white Egyptian sheath dress with gold hem
    ctx.fillStyle = '#F7EFE0';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-18, -148);
    ctx.lineTo(18, -148);
    ctx.lineTo(22, -10);
    ctx.lineTo(-22, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#D9A438';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-21, -20);
    ctx.lineTo(21, -20);
    ctx.stroke();
  } else {
    // Striding bronze profile legs
    ctx.fillStyle = skin;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    // Back leg
    ctx.beginPath();
    ctx.moveTo(-12, -88);
    ctx.lineTo(-26, -4);
    ctx.lineTo(-10, -4);
    ctx.lineTo(-14, -10);
    ctx.lineTo(-2, -88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Front leg
    ctx.beginPath();
    ctx.moveTo(2, -88);
    ctx.lineTo(16, -4);
    ctx.lineTo(32, -4);
    ctx.lineTo(26, -10);
    ctx.lineTo(13, -88);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // White pleated linen kilt (Shendyt)
    ctx.fillStyle = '#F7EFE0';
    ctx.beginPath();
    ctx.moveTo(-18, -124);
    ctx.lineTo(18, -124);
    ctx.lineTo(24, -74);
    ctx.lineTo(-22, -74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gold belt sash
    ctx.fillStyle = '#D9A438';
    ctx.fillRect(-19, -128, 38, 7);
    ctx.strokeRect(-19, -128, 38, 7);

    // Triangular front-facing torso
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.moveTo(-22, -172);
    ctx.lineTo(22, -172);
    ctx.lineTo(16, -126);
    ctx.lineTo(-16, -126);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Ornate lapis & gold Usekh necklace
  const neckY = variant === 'priestess-lotus' ? -148 : -171;
  ctx.strokeStyle = '#204E7C';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.arc(0, neckY - 2, 16, 0.16 * Math.PI, 0.84 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#E3B03E';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, neckY - 2, 19.5, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  // Raised offering arm (lifts slightly when startled or clicked!)
  const lift = surprise * 9 + Math.sin(wavePhase) * 6;
  const shoulderY = variant === 'priestess-lotus' ? -144 : -166;
  const elbowX = 36;
  const elbowY = shoulderY + 12 - lift * 0.4;
  const handX = 52;
  const handY = shoulderY - 22 - lift;

  ctx.strokeStyle = outline;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(16, shoulderY);
  ctx.lineTo(elbowX, elbowY);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  ctx.strokeStyle = skin;
  ctx.lineWidth = 6.4;
  ctx.stroke();

  // Held prop: white papyrus/slate tablet OR blooming blue Nile lotus
  if (variant === 'tablet') {
    ctx.save();
    ctx.translate(handX + 6, handY - 8);
    ctx.rotate(-0.22);
    ctx.fillStyle = '#FAF4E4';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.fillRect(-7, -18, 15, 32);
    ctx.strokeRect(-7, -18, 15, 32);
    ctx.restore();
  } else {
    // Blooming blue Nile lotus held aloft
    ctx.save();
    ctx.translate(handX, handY);
    ctx.strokeStyle = '#3A6B52';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(4, -14, 10, -32);
    ctx.stroke();

    ctx.translate(10, -32);
    ctx.rotate(0.18);
    ctx.fillStyle = '#24588A';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(-15, -6, -13, -22);
    ctx.quadraticCurveTo(-3, -10, 0, -26);
    ctx.quadraticCurveTo(3, -10, 13, -22);
    ctx.quadraticCurveTo(15, -6, 0, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Profile head facing forward + Egyptian black wig + gold band
  const headY = variant === 'priestess-lotus' ? -174 : -196;
  ctx.fillStyle = skin;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(3, headY, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Black-indigo Egyptian wig
  ctx.fillStyle = '#1D2534';
  ctx.beginPath();
  ctx.arc(-1, headY - 2, 19, Math.PI * 0.58, Math.PI * 1.98);
  ctx.lineTo(12, headY - 6);
  ctx.lineTo(-2, headY - 6);
  ctx.lineTo(-6, headY + (variant === 'priestess-lotus' ? 28 : 16));
  ctx.lineTo(-22, headY + (variant === 'priestess-lotus' ? 26 : 14));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold fillet headband
  ctx.strokeStyle = '#E6B33E';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-17, headY - 9);
  ctx.lineTo(18, headY - 7);
  ctx.stroke();

  // Canonical front-facing almond eye inside profile face
  ctx.fillStyle = '#FFFDF5';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(9.5, headY - 1, 5.2, 2.8 + surprise * 1.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = outline;
  ctx.beginPath();
  ctx.arc(10.8, headY - 1, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Comedic Carnelian-Red "!" exclamation mark popping above head!
  if (surprise > 0.08) {
    ctx.save();
    // Unflip horizontally so "!" stays crisp & upright
    ctx.translate(4, headY - 40 - surprise * 6);
    ctx.scale(facing * (0.65 + surprise * 0.4), 0.65 + surprise * 0.4);
    ctx.globalAlpha = Math.min(1, surprise * 1.15);
    ctx.fillStyle = '#C4452B';
    ctx.strokeStyle = '#C4452B';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 10, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws the red-dashed Egyptian canon-of-proportions box with corner "+" ticks around the Ghost.
 */
function drawGhostProportionBox(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  r: number,
  opacity: number,
): void {
  if (opacity <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = opacity * 0.85;
  const hw = r * 1.72;
  const hh = r * 1.46;
  const left = gx - hw;
  const top = gy - hh * 1.02;
  const bw = hw * 2;
  const bh = hh * 1.98;

  ctx.strokeStyle = '#B9462B';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(left, top, bw, bh);
  ctx.setLineDash([]);

  // Crisp "+" artist registration crosshairs at all 4 corners
  const tick = 9;
  const corners: Array<[number, number]> = [
    [left, top],
    [left + bw, top],
    [left, top + bh],
    [left + bw, top + bh],
  ];
  ctx.lineWidth = 1.4;
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx - tick, cy);
    ctx.lineTo(cx + tick, cy);
    ctx.moveTo(cx, cy - tick);
    ctx.lineTo(cx, cy + tick);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the Little Ghost's playful 90°-angled Egyptian mural arms (left bent down, right raised holding a golden Ankh!).
 */
function drawGhostEgyptianArms(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  r: number,
  pose: number,
): void {
  if (pose <= 0.02) return;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.globalAlpha = Math.min(1, pose * 1.25);

  const outline = '#2A1B0E';
  const fill = '#F6E9C9';
  const armW = Math.max(7.5, r * 0.145);

  // Left arm: straight out left -> crisp 90° bend downward -> tiny open palm
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = outline;
  ctx.lineWidth = armW + 4.4;
  ctx.beginPath();
  ctx.moveTo(-r * 0.78, r * 0.08);
  ctx.lineTo(-r * 1.28, r * 0.08);
  ctx.lineTo(-r * 1.28, r * 0.44);
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = armW;
  ctx.stroke();

  // Right arm: straight out right -> crisp 90° bend upward holding a gleaming golden Ankh!
  ctx.strokeStyle = outline;
  ctx.lineWidth = armW + 4.4;
  ctx.beginPath();
  ctx.moveTo(r * 0.78, r * 0.04);
  ctx.lineTo(r * 1.22, r * 0.04);
  ctx.lineTo(r * 1.22, -r * 0.34);
  ctx.stroke();
  ctx.strokeStyle = fill;
  ctx.lineWidth = armW;
  ctx.stroke();

  // Golden Ankh (Key of Life) held proudly in the raised right hand
  drawHieroglyph(ctx, r * 1.38, -r * 0.56, r * 0.44, 'ankh', '#D9A032');

  ctx.restore();
}

/**
 * Draws the carved sandstone-and-gilt pedestal socket holding the Pharaoh's Was-Scepter.
 */
function drawScepterStand(
  ctx: CanvasRenderingContext2D,
  x: number,
  floorY: number,
  scale: number,
  landingGlow: number,
): void {
  ctx.save();
  ctx.translate(x, floorY);
  ctx.scale(scale, scale);

  const outline = '#2B1D10';

  // Golden landing pulse ring when the scepter auto-returns into the stand
  if (landingGlow > 0.04) {
    ctx.save();
    ctx.strokeStyle = `rgba(247, 210, 96, ${landingGlow * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, -16, 26 + (1 - landingGlow) * 32, 10 + (1 - landingGlow) * 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Ornate stepped bronze-and-sandstone base
  ctx.fillStyle = '#B8965A';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-20, -14, 40, 14, 3);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#D9A63B';
  ctx.beginPath();
  ctx.roundRect(-12, -26, 24, 12, 3);
  ctx.fill();
  ctx.stroke();

  // Lapis decorative inlay dot
  ctx.fillStyle = '#204E7C';
  ctx.beginPath();
  ctx.arc(0, -20, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the interactive target sanctuary circle at screen center while the user drags the scepter.
 */
function drawRitualTargetAltar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  proximity: number,
  inDropZone: boolean,
  time: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const pulse = 1 + Math.sin(time * 5.2) * 0.045;
  const rOuter = 112 * pulse;
  const rInner = 84;

  // Soft warm golden inviting radial glow
  const glow = ctx.createRadialGradient(0, 0, 12, 0, 0, rOuter * 1.45);
  glow.addColorStop(0, inDropZone ? 'rgba(255, 226, 118, 0.42)' : 'rgba(245, 206, 98, 0.22)');
  glow.addColorStop(0.65, inDropZone ? 'rgba(46, 142, 140, 0.16)' : 'rgba(217, 164, 56, 0.08)');
  glow.addColorStop(1, 'rgba(217, 164, 56, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, rOuter * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // Slowly rotating outer dashed sanctuary ring
  ctx.save();
  ctx.rotate(time * (inDropZone ? 0.65 : 0.28));
  ctx.strokeStyle = inDropZone ? '#D9941E' : 'rgba(186, 128, 36, 0.72)';
  ctx.lineWidth = inDropZone ? 2.8 : 2;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, rOuter, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // 8 sacred directional glyphs along the ring perimeter
  const ringGlyphs: Array<EgyptGlyphKind | 'sun' | 'waves'> = [
    'ankh',
    'sun',
    'eye',
    'lotus',
    'ankh',
    'sun',
    'eye',
    'lotus',
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const gx = Math.cos(a) * (rInner + 14);
    const gy = Math.sin(a) * (rInner + 14);
    drawHieroglyph(
      ctx,
      gx,
      gy,
      15,
      ringGlyphs[i],
      inDropZone ? 'rgba(30, 76, 122, 0.9)' : `rgba(148, 96, 30, ${0.48 + proximity * 0.42})`,
    );
  }
  ctx.restore();

  // Inner solid seal ring + center Ankh emblem
  ctx.strokeStyle = inDropZone ? '#256B7A' : 'rgba(164, 114, 38, 0.55)';
  ctx.lineWidth = inDropZone ? 2.2 : 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, rInner, 0, Math.PI * 2);
  ctx.stroke();

  drawHieroglyph(
    ctx,
    0,
    0,
    34,
    'ankh',
    inDropZone ? 'rgba(217, 146, 26, 0.92)' : 'rgba(184, 128, 38, 0.45)',
  );

  // Archival Chinese instruction badge directly beneath the sanctuary ring
  const label = inDropZone ? '✦ 松手开启太阳神仪式 ✦' : '将法老权杖拖至此处 · 唤醒仪式';
  ctx.font = '600 13px "Noto Serif SC", "Songti SC", serif';
  const textW = ctx.measureText(label).width;
  ctx.fillStyle = inDropZone ? 'rgba(36, 24, 12, 0.84)' : 'rgba(54, 38, 20, 0.72)';
  ctx.strokeStyle = inDropZone ? '#F2C655' : 'rgba(217, 164, 56, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-textW * 0.5 - 14, rOuter + 14, textW + 28, 26, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = inDropZone ? '#FFE592' : '#F6E8C4';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, rOuter + 27);

  ctx.restore();
}

/**
 * Draws the grand Solar Temple Ritual animation behind the levitating center Was-Scepter!
 * Features 16 rotating Ra sunbeams, winged sun-disc crest, counter-rotating hieroglyph rings,
 * and rising gilded sacred particles.
 */
function drawSolarRitualBackdrop(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  scale: number,
  intensity: number,
  progress: number,
  time: number,
): void {
  if (intensity <= 0.01) return;
  ctx.save();

  // 1. Warm solar temple radiance wash illuminating the entire fresco wall
  const wash = ctx.createRadialGradient(cx, cy, 24 * scale, cx, cy, Math.max(w, h) * 0.68);
  wash.addColorStop(0, `rgba(255, 236, 152, ${0.52 * intensity})`);
  wash.addColorStop(0.35, `rgba(236, 176, 56, ${0.24 * intensity})`);
  wash.addColorStop(0.75, `rgba(38, 108, 126, ${0.08 * intensity})`);
  wash.addColorStop(1, 'rgba(236, 176, 56, 0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // 2. 16 rotating golden Ra sunbeams fanning across the temple
  ctx.save();
  ctx.rotate(time * 0.26);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const beamLen = (i % 2 === 0 ? 340 : 250) * (0.72 + 0.28 * intensity);
    const halfAng = i % 2 === 0 ? 0.075 : 0.045;
    const beamGrad = ctx.createRadialGradient(0, 0, 26, 0, 0, beamLen);
    beamGrad.addColorStop(0, `rgba(255, 236, 146, ${0.46 * intensity})`);
    beamGrad.addColorStop(0.6, `rgba(228, 166, 48, ${0.18 * intensity})`);
    beamGrad.addColorStop(1, 'rgba(228, 166, 48, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, beamLen, a - halfAng, a + halfAng);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 3. Outer rotating Lapis & Gold Sacred Hieroglyphic Seal Ring
  const expand = 0.78 + 0.22 * Math.sin(Math.min(1, progress * 3.5) * Math.PI * 0.5);
  const outerR = 148 * expand;
  const innerR = 112 * expand;

  ctx.save();
  ctx.globalAlpha = intensity * 0.92;
  ctx.rotate(time * 0.42);
  ctx.strokeStyle = '#D99B28';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#1E4C7A';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.arc(0, 0, outerR - 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const ringGlyphs: Array<EgyptGlyphKind | 'sun' | 'waves' | 'feather'> = [
    'ankh',
    'eye',
    'sun',
    'lotus',
    'waves',
    'feather',
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const gx = Math.cos(a) * ((outerR + innerR) * 0.5);
    const gy = Math.sin(a) * ((outerR + innerR) * 0.5);
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(a + Math.PI * 0.5);
    drawHieroglyph(
      ctx,
      0,
      0,
      19,
      ringGlyphs[i % ringGlyphs.length],
      i % 2 === 0 ? '#1E4C7A' : '#B9462B',
    );
    ctx.restore();
  }
  ctx.restore();

  // 4. Counter-rotating inner solar octagram star seal
  ctx.save();
  ctx.globalAlpha = intensity * 0.85;
  ctx.rotate(-time * 0.55);
  ctx.strokeStyle = '#C98922';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.stroke();

  for (let sq = 0; sq < 2; sq++) {
    ctx.save();
    ctx.rotate(sq * (Math.PI / 4));
    const side = innerR * 1.414;
    ctx.strokeStyle = sq === 0 ? 'rgba(217, 154, 42, 0.72)' : 'rgba(42, 118, 128, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-side * 0.5, -side * 0.5, side, side);
    ctx.restore();
  }
  ctx.restore();

  // 5. Stylized Winged Solar Disc (Behdety) unfurling behind the upper scepter crown
  ctx.save();
  ctx.globalAlpha = intensity * 0.94;
  ctx.translate(0, -108);
  const wingSpan = 128 * (0.65 + 0.35 * intensity);
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.scale(dir, 1);
    // 3 layered feather tiers (gold, lapis, turquoise)
    const layers: Array<{ color: string; len: number; yOff: number; h: number }> = [
      { color: '#E4AE38', len: wingSpan, yOff: 0, h: 16 },
      { color: '#215482', len: wingSpan * 0.86, yOff: 12, h: 13 },
      { color: '#397C73', len: wingSpan * 0.68, yOff: 22, h: 10 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = layer.color;
      ctx.strokeStyle = '#2B1D0F';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(18, layer.yOff - 4);
      ctx.quadraticCurveTo(layer.len * 0.55, layer.yOff - 12, layer.len, layer.yOff + 4);
      ctx.quadraticCurveTo(layer.len * 0.6, layer.yOff + layer.h + 4, 18, layer.yOff + layer.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }
  // Crimson-gold solar disc at center of wings
  const sunDisc = ctx.createRadialGradient(-4, -4, 3, 0, 4, 21);
  sunDisc.addColorStop(0, '#FFF5BE');
  sunDisc.addColorStop(0.55, '#E7A832');
  sunDisc.addColorStop(1, '#B84428');
  ctx.fillStyle = sunDisc;
  ctx.strokeStyle = '#2B1D0F';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 4, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 6. Rising golden sacred particles & floating miniature Ankhs
  for (let i = 0; i < 12; i++) {
    const seed = i * 1.73;
    const cycle = ((progress * 1.9 + i * 0.17) % 1);
    const px = Math.sin(seed * 3.1 + time * 1.8) * (70 + (i % 4) * 38);
    const py = 120 - cycle * 280;
    const pAlpha = Math.sin(cycle * Math.PI) * intensity;
    if (i % 3 === 0) {
      drawHieroglyph(ctx, px, py, 16, i % 6 === 0 ? 'ankh' : 'sun', `rgba(242, 184, 52, ${pAlpha})`);
    } else {
      ctx.fillStyle = i % 2 === 0 ? `rgba(255, 236, 148, ${pAlpha})` : `rgba(82, 194, 214, ${pAlpha * 0.85})`;
      ctx.beginPath();
      ctx.arc(px, py, 2.8 + (i % 3) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draws the Pharaoh's ornate golden Was-Scepter (法老权杖) with jackal-head finial,
 * lapis-carnelian grip rings, solar disc crest, and forked ceremonial base.
 */
function drawPharaohWasScepter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  tiltRad: number,
  ritualGlow: number,
  hovered: boolean,
  dragging: boolean,
  time: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tiltRad);
  const popScale = dragging ? 1.09 : hovered ? 1.04 : 1 + ritualGlow * 0.08;
  ctx.scale(scale * popScale, scale * popScale);

  const outline = '#26180B';

  // Inviting golden aura around the scepter head (subtle at rest, blazing when hovered/dragged/ritual!)
  const auraAlpha = Math.min(0.9, 0.16 + (hovered ? 0.25 : 0) + (dragging ? 0.28 : 0) + ritualGlow * 0.65);
  const auraR = 46 + ritualGlow * 54 + (dragging ? 16 : 0);
  const aura = ctx.createRadialGradient(0, -82, 6, 0, -82, auraR);
  aura.addColorStop(0, `rgba(255, 238, 156, ${auraAlpha})`);
  aura.addColorStop(0.55, `rgba(232, 174, 48, ${auraAlpha * 0.42})`);
  aura.addColorStop(1, 'rgba(232, 174, 48, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, -82, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Soft shadow when lifted/dragged
  if (dragging) {
    ctx.fillStyle = 'rgba(42, 28, 12, 0.16)';
    ctx.beginPath();
    ctx.ellipse(10, 108, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Forked ceremonial Was-Scepter base (y = +68..+98)
  ctx.strokeStyle = outline;
  ctx.lineWidth = 9.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 66);
  ctx.lineTo(-10, 96);
  ctx.moveTo(0, 66);
  ctx.lineTo(10, 96);
  ctx.stroke();

  ctx.strokeStyle = '#E4AE38';
  ctx.lineWidth = 4.8;
  ctx.stroke();

  // Main slender gilded shaft (y = -68..+70)
  const shaftGrad = ctx.createLinearGradient(-5, 0, 5, 0);
  shaftGrad.addColorStop(0, '#C78E24');
  shaftGrad.addColorStop(0.45, '#F9DC7A');
  shaftGrad.addColorStop(1, '#B87C1D');
  ctx.fillStyle = shaftGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.roundRect(-4.5, -68, 9, 138, 3);
  ctx.fill();
  ctx.stroke();

  // Polychrome lapis, carnelian & turquoise enameled grip collars
  const bands: Array<{ y: number; color: string }> = [
    { y: -44, color: '#204E7C' },
    { y: -36, color: '#B9462B' },
    { y: -28, color: '#2F8278' },
    { y: 18, color: '#204E7C' },
    { y: 26, color: '#B9462B' },
  ];
  for (const band of bands) {
    ctx.fillStyle = band.color;
    ctx.fillRect(-5.6, band.y, 11.2, 6);
    ctx.strokeRect(-5.6, band.y, 11.2, 6);
  }

  // Stylized Egyptian Jackal / Anubis Was-Scepter Head Finial (y = -104..-62)
  ctx.fillStyle = '#E9B63E';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-5, -64);
  ctx.lineTo(-7, -86);
  // Pointed upright ceremonial ears
  ctx.lineTo(-15, -104);
  ctx.lineTo(-4, -95);
  ctx.lineTo(1, -106);
  ctx.lineTo(6, -92);
  // Elegant curved jackal snout projecting rightward
  ctx.quadraticCurveTo(22, -90, 28, -77);
  ctx.quadraticCurveTo(18, -73, 6, -74);
  ctx.lineTo(5, -64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Turquoise-lapis jewel eye on the scepter finial
  ctx.fillStyle = '#2B7D8C';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(4, -84, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Miniature Ra Solar Disc crowning the finial ears
  const discGrad = ctx.createRadialGradient(-3, -112, 2, 0, -110, 12);
  discGrad.addColorStop(0, '#FFF8CC');
  discGrad.addColorStop(0.55, '#F0B63A');
  discGrad.addColorStop(1, '#BA482A');
  ctx.fillStyle = discGrad;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.arc(-3, -110, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Gentle inviting twinkle glint at top of scepter (tells user it's interactive!)
  const twinkle = 0.45 + 0.55 * Math.sin(time * 4.2);
  if (twinkle > 0.35 || hovered || dragging || ritualGlow > 0.1) {
    const s = (hovered || dragging || ritualGlow > 0.1 ? 1.15 : 0.72) * twinkle;
    ctx.save();
    ctx.translate(-3, -110);
    ctx.strokeStyle = `rgba(255, 250, 210, ${Math.min(1, 0.55 + ritualGlow * 0.45 + (hovered ? 0.35 : 0))})`;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -18 * s);
    ctx.lineTo(0, 18 * s);
    ctx.moveTo(-18 * s, 0);
    ctx.lineTo(18 * s, 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function createEgyptPapyrusScene(): SceneModule {
  let grainPattern: CanvasPattern | null = null;

  return {
    era,
    init() {
      grainPattern = null;
    },
    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, egyptPapyrusInteraction } =
        renderCtx;

      // 1. Warm honey-sand Egyptian papyrus & lime-plaster wall
      const bgGrad = ctx.createLinearGradient(0, 0, w, h);
      bgGrad.addColorStop(0, '#EFE0B6');
      bgGrad.addColorStop(0.5, '#E4CE9B');
      bgGrad.addColorStop(1, '#D3B67D');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Cross-laminated papyrus reed fiber texture
      if (!grainPattern) {
        grainPattern = ctx.createPattern(getMediumGrainTile('egyptPapyrus'), 'repeat');
      }
      if (grainPattern) {
        ctx.save();
        ctx.translate(panelOffsetX * 0.16, 0);
        ctx.fillStyle = grainPattern;
        ctx.fillRect(-panelOffsetX * 0.16, 0, w, h);
        ctx.restore();
      }

      // Soft warm sand vignette + aged wall mottling
      const wallShade = ctx.createRadialGradient(
        w * 0.5,
        h * 0.46,
        Math.min(w, h) * 0.25,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.75,
      );
      wallShade.addColorStop(0, 'rgba(255, 248, 224, 0.18)');
      wallShade.addColorStop(1, 'rgba(130, 88, 38, 0.24)');
      ctx.fillStyle = wallShade;
      ctx.fillRect(0, 0, w, h);

      // Architectural band coordinates
      const lotusH = Math.max(42, h * 0.082);
      const topBlockH = 18;
      const wallTopY = lotusH + topBlockH;
      const floorY = h * 0.808;
      const botBlockH = 18;

      // 2. Faint Egyptian canon-of-proportions square grid & aged plaster cracks
      drawFrescoGridAndCracks(ctx, w, wallTopY, floorY, panelOffsetX);

      // 3. Top lotus-bud frieze + upper & lower polychrome Khekher block bands + bottom architectural dado
      drawTopLotusBudFrieze(ctx, w, 0, lotusH, panelOffsetX);
      drawEgyptianBlockFrieze(ctx, 0, lotusH, w, topBlockH, panelOffsetX);
      drawBottomDado(ctx, w, h, floorY + botBlockH, panelOffsetX);
      drawEgyptianBlockFrieze(ctx, 0, floorY, w, botBlockH, panelOffsetX);

      // 4. Left & right fluted papyrus-capital temple columns
      const colW = Math.max(36, w * 0.032);
      drawFlutedTempleColumn(ctx, w * 0.075 + panelOffsetX * 0.18, wallTopY, floorY, colW);
      drawFlutedTempleColumn(ctx, w * 0.925 + panelOffsetX * 0.18, wallTopY, floorY, colW);

      // 5. Symmetrical vertical hieroglyph registers flanking left & right walls
      drawHieroglyphColumns(ctx, w, h, panelOffsetX);

      // 6. Evaluate Bar-1..Bar-3 Pharaoh Nemes borrow-and-return choreography + interactive boosts & scepter ritual
      const choreo = evaluateEgyptPapyrusChoreography(eraLocalTime);
      const nowMs = egyptPapyrusInteraction?.nowMs ?? 0;
      const boosts = evaluateEgyptInteractiveBoosts(egyptPapyrusInteraction?.state, nowMs);
      const scepter = evaluateEgyptScepterState(egyptPapyrusInteraction?.state, nowMs);
      const hovered = egyptPapyrusInteraction?.state.hoveredTarget ?? null;

      const unitScale = Math.min(w / 1440, h / 900);
      const ritualCenterX = w * RITUAL_CENTER_POS.nx + panelOffsetX * 0.2;
      const ritualCenterY = h * RITUAL_CENTER_POS.ny;
      const scepterStandX = w * SCEPTER_REST_POS.nx + panelOffsetX * 0.2;
      const scepterX = w * scepter.nx + panelOffsetX * 0.2;
      const scepterY = h * scepter.ny;

      // Interactive Pharaoh click or Ritual also pops joyous awe & lotus salutes!
      const effectiveBald = Math.max(choreo.pharaohBaldAmount, boosts.pharaohReaction * 0.95);
      const effectiveSurprise = Math.max(
        choreo.surpriseAmount,
        boosts.pharaohReaction * 0.95,
        boosts.attendantWave,
        scepter.ritualIntensity * 0.95,
      );
      const effectiveCartoucheGlow = Math.min(
        1.4,
        choreo.cartoucheReveal * 0.35 + boosts.cartoucheGlow + scepter.ritualIntensity * 0.95,
      );

      // 6b. Special Center Solar Ritual Backdrop (sunbeams, winged disc, rotating hieroglyph seals!)
      if (scepter.ritualIntensity > 0.01) {
        drawSolarRitualBackdrop(
          ctx,
          ritualCenterX,
          ritualCenterY,
          w,
          h,
          unitScale,
          scepter.ritualIntensity,
          scepter.ritualProgress,
          eraLocalTime + nowMs * 0.001,
        );
      }

      // 6c. Inviting Center Ritual Target Altar Ring while user drags the Was-Scepter
      if (scepter.mode === 'dragging') {
        drawRitualTargetAltar(
          ctx,
          ritualCenterX,
          ritualCenterY,
          unitScale,
          scepter.centerProximity,
          scepter.inDropZone,
          eraLocalTime + nowMs * 0.001,
        );
      }

      // 7. Central Royal Cartouche ("小幽灵到此一游")
      const cartoucheX = w * 0.445 + panelOffsetX * 0.18;
      const cartoucheTopY = wallTopY + h * 0.014;
      drawGhostRoyalCartouche(
        ctx,
        cartoucheX,
        cartoucheTopY,
        unitScale * 0.87,
        effectiveCartoucheGlow,
        hovered === 'cartouche',
        eraLocalTime + nowMs * 0.001,
      );

      // 8. Pharaoh Statue on two-tier Ankh pedestal + Gilded Was-Scepter Stand right beside it
      const pharaohX = w * 0.365 + panelOffsetX * 0.2;
      const pharaohAnchor = drawPharaohStatue(
        ctx,
        pharaohX,
        floorY,
        unitScale * 1.06,
        effectiveBald,
        Math.max(effectiveBald, choreo.snatchT * (1 - choreo.returnT), scepter.ghostAssistBlend),
        hovered === 'pharaoh',
        eraLocalTime + nowMs * 0.001,
      );
      drawScepterStand(ctx, scepterStandX, floorY, unitScale, scepter.returnLandingGlow);

      // 9. Four Expressive Temple Attendants (2 Left facing right, 2 Right facing left)
      const wavePhase =
        eraLocalTime * 5.2 + boosts.attendantWave * 10 + scepter.ritualIntensity * (nowMs * 0.008);
      drawEgyptianAttendant(
        ctx,
        w * 0.155 + panelOffsetX * 0.2,
        floorY,
        unitScale * 1.02,
        1,
        'tablet',
        effectiveSurprise,
        wavePhase,
      );
      drawEgyptianAttendant(
        ctx,
        w * 0.248 + panelOffsetX * 0.2,
        floorY,
        unitScale * 1.02,
        1,
        'male-lotus',
        effectiveSurprise,
        wavePhase + 0.7,
      );
      drawEgyptianAttendant(
        ctx,
        w * 0.702 + panelOffsetX * 0.2,
        floorY,
        unitScale * 1.02,
        -1,
        'priestess-lotus',
        effectiveSurprise,
        wavePhase + 1.4,
      );
      drawEgyptianAttendant(
        ctx,
        w * 0.805 + panelOffsetX * 0.2,
        floorY,
        unitScale * 1.02,
        -1,
        'male-lotus',
        effectiveSurprise,
        wavePhase + 2.1,
      );

      // 10. User-clicked interactive hieroglyph stamps on the papyrus wall
      if (egyptPapyrusInteraction?.state.glyphStamps.length) {
        for (const stamp of egyptPapyrusInteraction.state.glyphStamps) {
          const age = Math.max(0, (nowMs - stamp.createdAtMs) / 450);
          const pop = age < 1 ? 0.5 + 0.65 * Math.sin(age * Math.PI * 0.5) : 1;
          const sx = stamp.nx * w + panelOffsetX;
          const sy = stamp.ny * h;
          ctx.save();
          ctx.translate(sx, sy);
          ctx.scale(pop, pop);
          ctx.strokeStyle = 'rgba(185, 70, 43, 0.55)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, 22, 0, Math.PI * 2);
          ctx.stroke();
          drawHieroglyph(
            ctx,
            0,
            0,
            24,
            stamp.kind,
            stamp.kind === 'eye' ? '#1E4C7A' : '#B9462B',
          );
          ctx.restore();
        }
      }

      // 11. Hero Little Ghost + Red-Dashed Proportion Box + 90°-Bent Egyptian Mural Arms
      // When the user drags the scepter or triggers the ritual, the Ghost eagerly glides alongside to assist!
      const baseGx = ghost.screenX * w;
      const baseGy = ghost.screenY * h - choreo.egyptPoseAmount * h * 0.015;
      const assistTargetX =
        scepter.mode === 'ritual'
          ? ritualCenterX + 158 * unitScale
          : scepterX <= ritualCenterX + 90 * unitScale
            ? ritualCenterX + 158 * unitScale
            : ritualCenterX - 158 * unitScale;
      const assistTargetY =
        scepter.mode === 'ritual'
          ? ritualCenterY - 22 * unitScale + Math.sin(nowMs * 0.007) * 10 * unitScale
          : Math.max(
              wallTopY + 70 * unitScale,
              Math.min(floorY - 115 * unitScale, ritualCenterY - 14 * unitScale),
            );

      const gx = lerp(baseGx, assistTargetX, scepter.ghostAssistBlend * 0.96);
      const gy = lerp(baseGy, assistTargetY, scepter.ghostAssistBlend * 0.72);
      const r = Math.max(46, Math.min(70, Math.min(w, h) * 0.072));

      // Golden telekinetic beam connecting Ghost to dragged/levitating scepter!
      if (scepter.ghostAssistBlend > 0.05) {
        ctx.save();
        const beamAlpha = Math.min(0.85, scepter.ghostAssistBlend * 0.78);
        ctx.strokeStyle = `rgba(248, 206, 86, ${beamAlpha})`;
        ctx.lineWidth = (2.4 + scepter.ritualIntensity * 2.4) * unitScale;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -(nowMs * 0.04);
        ctx.beginPath();
        ctx.moveTo(gx, gy - r * 0.05);
        ctx.quadraticCurveTo(
          (gx + scepterX) * 0.5,
          Math.min(gy, scepterY) - 42 * unitScale,
          scepterX,
          scepterY - 64 * unitScale,
        );
        ctx.stroke();
        ctx.setLineDash([]);

        // Radiant ceremonial halo behind Ghost during Solar Ritual!
        if (scepter.ritualIntensity > 0.05) {
          const ghostHalo = ctx.createRadialGradient(gx, gy, r * 0.3, gx, gy, r * 2.0);
          ghostHalo.addColorStop(0, `rgba(255, 238, 152, ${0.52 * scepter.ritualIntensity})`);
          ghostHalo.addColorStop(1, 'rgba(255, 238, 152, 0)');
          ctx.fillStyle = ghostHalo;
          ctx.beginPath();
          ctx.arc(gx, gy, r * 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      drawGhostProportionBox(
        ctx,
        gx,
        gy,
        r,
        choreo.proportionBoxOpacity * (1 - scepter.ghostAssistBlend * 0.85),
      );

      // Compute Ghost gaze & celebratory raised hands when assisting drag/ritual
      const lookDirX = scepterX >= gx ? 0.65 : -0.65;
      const ritualHands = scepter.ghostAssistBlend;
      const posedGhost: GhostState =
        choreo.egyptPoseAmount > 0.01 || ritualHands > 0.01
          ? {
              ...ghost,
              lookX: lerp(ghost.lookX, lookDirX, ritualHands * 0.85),
              tilt:
                ghost.tilt * (1 - choreo.egyptPoseAmount * 0.85) +
                (scepter.ritualIntensity > 0.05 ? Math.sin(nowMs * 0.009) * 0.08 : 0),
              leftHand:
                ritualHands > 0.05
                  ? {
                      ...ghost.leftHand,
                      dx: lerp(ghost.leftHand.dx, -0.95, ritualHands),
                      dy: lerp(ghost.leftHand.dy, -0.45 - scepter.ritualIntensity * 0.3, ritualHands),
                      rotation: lerp(ghost.leftHand.rotation, -0.7, ritualHands),
                    }
                  : ghost.leftHand,
              rightHand:
                ritualHands > 0.05
                  ? {
                      ...ghost.rightHand,
                      dx: lerp(ghost.rightHand.dx, 0.95, ritualHands),
                      dy: lerp(ghost.rightHand.dy, -0.45 - scepter.ritualIntensity * 0.3, ritualHands),
                      rotation: lerp(ghost.rightHand.rotation, 0.7, ritualHands),
                    }
                  : ghost.rightHand,
            }
          : ghost;

      // Draw 90°-bent Egyptian mural arms seamlessly behind/joining the Ghost body (fade out when celebrating ritual)
      const effectiveEgyptPose = choreo.egyptPoseAmount * (1 - ritualHands * 0.85);
      drawGhostEgyptianArms(ctx, gx, gy, r, effectiveEgyptPose);

      drawStyledGhost(ctx, gx, gy, posedGhost, {
        radius: r,
        style: 'egyptPapyrus',
        time: eraLocalTime + nowMs * 0.001,
        egyptPose: effectiveEgyptPose,
      });

      // 11b. Pharaoh's Golden Was-Scepter (resting on stand, dragged by user, levitating in ritual, or auto-returning!)
      if (scepter.mode === 'returning') {
        // Golden sparkle trail along the automatic return arc
        ctx.save();
        for (let i = 0; i < 5; i++) {
          const frac = (i + 0.5) / 5;
          const tx = lerp(scepterX, scepterStandX, frac * 0.35);
          const ty = lerp(scepterY, h * SCEPTER_REST_POS.ny, frac * 0.35) - 24 * unitScale;
          ctx.fillStyle = `rgba(255, 224, 112, ${0.7 - i * 0.12})`;
          ctx.beginPath();
          ctx.arc(tx, ty, 3.2 - i * 0.35, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      drawPharaohWasScepter(
        ctx,
        scepterX,
        scepterY,
        unitScale * 1.04,
        scepter.tiltRad,
        scepter.ritualIntensity + scepter.returnLandingGlow * 0.7,
        hovered === 'scepter',
        scepter.mode === 'dragging',
        eraLocalTime + nowMs * 0.001,
      );

      // 12. THE STAR PROP: Shared Traveling Pharaoh Nemes Headdress!
      // Smoothly stolen off Pharaoh's head (1.50..2.12s) -> worn by Ghost (2.12..4.12s)
      // -> tossed politely back onto Pharaoh's head (4.12..4.90s)!
      const pharaohHatScale = unitScale * 0.84;
      const ghostHatScale = (r / 44) * 1.05;
      const ghostCrownX = gx;
      const ghostCrownY = gy - r * 0.5;

      let hatX = pharaohAnchor.headX;
      let hatY = pharaohAnchor.headY;
      let hatScale = pharaohHatScale;
      let hatTilt = 0;
      let hatSparkle = choreo.returnLandingBounce;
      let trailProgress = 0;

      if (choreo.headdressPhase === 'on-pharaoh') {
        const clickHop = Math.sin(boosts.pharaohReaction * Math.PI) * 34 * unitScale;
        hatY -= clickHop;
        hatTilt = Math.sin(boosts.pharaohReaction * Math.PI * 2) * 0.16;
      } else if (choreo.headdressPhase === 'snatching') {
        const p = choreo.snatchT;
        const arcLift = Math.sin(p * Math.PI) * 95 * unitScale;
        hatX = lerp(pharaohAnchor.headX, ghostCrownX, p);
        hatY = lerp(pharaohAnchor.headY, ghostCrownY, p) - arcLift;
        hatScale = lerp(pharaohHatScale, ghostHatScale, p);
        hatTilt = -Math.sin(p * Math.PI) * 0.24;
        trailProgress = Math.sin(p * Math.PI);
      } else if (choreo.headdressPhase === 'on-ghost') {
        const clickHop = Math.sin(boosts.pharaohReaction * Math.PI) * 14 * unitScale;
        hatX = ghostCrownX;
        hatY = ghostCrownY - clickHop;
        hatScale = ghostHatScale;
        hatTilt = posedGhost.tilt * 0.45;
      } else if (choreo.headdressPhase === 'returning') {
        const p = choreo.returnT;
        const arcLift = Math.sin(p * Math.PI) * 118 * unitScale;
        hatX = lerp(ghostCrownX, pharaohAnchor.headX, p);
        hatY = lerp(ghostCrownY, pharaohAnchor.headY, p) - arcLift;
        hatScale = lerp(ghostHatScale, pharaohHatScale, p);
        hatTilt = Math.sin(p * Math.PI) * 0.34;
        trailProgress = Math.sin(p * Math.PI);
      } else {
        // 'returned': cushioned landing bounce + royal golden sparkle!
        const bounce = choreo.returnLandingBounce * 10 * unitScale;
        const clickHop = Math.sin(boosts.pharaohReaction * Math.PI) * 34 * unitScale;
        hatY = pharaohAnchor.headY - bounce - clickHop;
        hatTilt = Math.sin(boosts.pharaohReaction * Math.PI * 2) * 0.16;
        hatSparkle = Math.max(choreo.returnLandingBounce * 1.4, boosts.pharaohReaction);
      }

      // Subtle gilded flight sparkles while the Nemes arcs through the air (snatch OR return!)
      if (trailProgress > 0.08) {
        ctx.save();
        for (let i = 0; i < 6; i++) {
          const frac = (i + 0.5) / 6;
          const sx = lerp(pharaohAnchor.headX, ghostCrownX, frac);
          const sy =
            lerp(pharaohAnchor.headY, ghostCrownY, frac) -
            Math.sin(frac * Math.PI) * 92 * unitScale +
            Math.sin(eraLocalTime * 9 + i) * 5;
          ctx.fillStyle = `rgba(250, 214, 102, ${0.72 * trailProgress})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.4 + (i % 2) * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      drawNemesHeaddress(ctx, hatX, hatY, hatScale, hatTilt, hatSparkle);

      // 13. Archival era stamp plate in top-left corner
      drawEraStampCard(ctx, era, w, h);
    },
    dispose() {
      grainPattern = null;
    },
  };
}
