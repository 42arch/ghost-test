import * as THREE from 'three';
import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateClayChoreography, type ClayChoreography } from './stage3Choreography';
import {
  evaluateClayEffects,
  evaluateClayStampProgress,
  type ClayStamp,
} from './clayInteraction';
import type { SceneModule, SceneRenderContext, WebGLSceneRenderContext } from './types';
import { WET_CLAY_FRAGMENT_SHADER, WET_CLAY_VERTEX_SHADER } from '../shaders/wetClayShader';

const era = ERAS.find((e) => e.slug === 'clay')!;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

/**
 * Draws a single authentic triangular reed-impressed cuneiform wedge with warm bevel highlight
 * and deep incised shadow.
 */
function drawCuneiformWedge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  angle: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Subtle lower-right rim highlight from wet displaced clay
  ctx.fillStyle = 'rgba(246, 218, 182, 0.38)';
  ctx.beginPath();
  ctx.moveTo(1.5, -len * 0.24 + 1.5);
  ctx.lineTo(len + 1.5, 1.5);
  ctx.lineTo(1.5, len * 0.24 + 1.5);
  ctx.closePath();
  ctx.fill();

  // Deep incised triangular wedge shadow
  ctx.fillStyle = 'rgba(54, 27, 12, 0.8)';
  ctx.beginPath();
  ctx.moveTo(0, -len * 0.24);
  ctx.lineTo(len, 0);
  ctx.lineTo(0, len * 0.24);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a Mesopotamian cylinder-seal rolled decorative rosette & chevron frieze band
 * along the top and bottom borders of the wet clay accounting tablet.
 */
function drawCylinderSealFrieze(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  bandH: number,
): void {
  ctx.save();
  // Incised horizontal border grooves
  for (const gy of [y, y + bandH]) {
    ctx.strokeStyle = 'rgba(58, 30, 14, 0.56)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, gy);
    ctx.lineTo(x + width, gy);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(248, 222, 188, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(x, gy + 1.8);
    ctx.lineTo(x + width, gy + 1.8);
    ctx.stroke();
  }

  // Alternating embossed 8-petal Sumerian rosettes & wavy Tigris/Euphrates river motifs
  const midY = y + bandH * 0.5;
  const step = 64;
  for (let rx = x + 32; rx < x + width - 24; rx += step) {
    // 8-petal incised rosette
    ctx.fillStyle = 'rgba(66, 36, 16, 0.42)';
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(rx + Math.cos(a) * 7, midY + Math.sin(a) * 7, 3.6, 1.8, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(244, 214, 174, 0.45)';
    ctx.beginPath();
    ctx.arc(rx, midY, 2.6, 0, Math.PI * 2);
    ctx.fill();

    // Wavy river zigzag divider between rosettes
    if (rx + step * 0.5 < x + width - 20) {
      const wx = rx + step * 0.5;
      ctx.strokeStyle = 'rgba(64, 34, 15, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(wx - 10, midY - 4);
      ctx.lineTo(wx - 4, midY + 4);
      ctx.lineTo(wx + 2, midY - 4);
      ctx.lineTo(wx + 8, midY + 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Draws neat, richly populated Mesopotamian accounting ledger columns filled with authentic
 * multi-wedge cuneiform glyphs, circular reed-end grain numerals, and subtotal brackets.
 */
function drawCuneiformLedger(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  tw: number,
  th: number,
): void {
  ctx.save();

  // Rolled cylinder-seal frieze bands along top and bottom margins
  const friezeH = 26;
  drawCylinderSealFrieze(ctx, tx + 24, ty + 6, tw - 48, friezeH);
  drawCylinderSealFrieze(ctx, tx + 24, ty + th - friezeH - 6, tw - 48, friezeH);

  const innerTop = ty + friezeH + 16;
  const innerH = th - (friezeH + 16) * 2;
  const rows = 6;
  const rowH = innerH / rows;

  // Horizontal incised ruling lines
  for (let r = 1; r < rows; r++) {
    const ry = innerTop + r * rowH;
    ctx.strokeStyle = 'rgba(62, 32, 14, 0.54)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tx + 26, ry);
    ctx.lineTo(tx + tw - 26, ry);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(246, 218, 182, 0.36)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(tx + 26, ry + 2);
    ctx.lineTo(tx + tw - 26, ry + 2);
    ctx.stroke();
  }

  // Two vertical accounting column dividers (Commodity | Count | Subtotal)
  const div1 = tx + tw * 0.44;
  const div2 = tx + tw * 0.68;
  for (const dx of [div1, div2]) {
    ctx.strokeStyle = 'rgba(62, 32, 14, 0.46)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(dx, innerTop);
    ctx.lineTo(dx, innerTop + innerH);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(246, 218, 182, 0.28)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(dx + 2, innerTop);
    ctx.lineTo(dx + 2, innerTop + innerH);
    ctx.stroke();
  }

  // Populate dense rows of multi-wedge cuneiform characters + circular grain numerals!
  const colsTotal = 14;
  for (let r = 0; r < rows; r++) {
    const baseY = innerTop + r * rowH + rowH * 0.48;
    for (let c = 0; c < colsTotal; c++) {
      const gx = tx + 42 + c * ((tw - 92) / colsTotal);
      if (Math.abs(gx - div1) < 22 || Math.abs(gx - div2) < 22) continue;
      // Leave space in lower-right for the sculpted bas-relief Sumerian Scribe
      if (r >= 2 && gx > tx + tw * 0.69) continue;
      // Leave a tidy open clay patch in center where the ghost stamps its two handprints!
      if ((r === 2 || r === 3) && c >= 6 && c <= 8) continue;

      const seed = r * 19 + c * 11 + 7;
      // In middle numeric column (between div1 and div2), impress authentic circular reed grain counters!
      if (gx > div1 + 16 && gx < div2 - 16 && seed % 3 === 0) {
        ctx.fillStyle = 'rgba(246, 218, 182, 0.34)';
        ctx.beginPath();
        ctx.arc(gx + 8.5, baseY + 1.5, 6.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(58, 30, 14, 0.72)';
        ctx.beginPath();
        ctx.arc(gx + 7, baseY, 6, 0, Math.PI * 2);
        ctx.fill();
        drawCuneiformWedge(ctx, gx + 16, baseY - 6, 13, 0.2);
        continue;
      }

      const pattern = seed % 5;
      if (pattern === 0) {
        drawCuneiformWedge(ctx, gx, baseY - 7, 19, 0);
        drawCuneiformWedge(ctx, gx + 5, baseY - 11, 17, Math.PI * 0.5);
        drawCuneiformWedge(ctx, gx + 12, baseY - 11, 17, Math.PI * 0.5);
      } else if (pattern === 1) {
        drawCuneiformWedge(ctx, gx, baseY - 9, 17, 0.42);
        drawCuneiformWedge(ctx, gx + 3, baseY + 3, 17, -0.42);
        drawCuneiformWedge(ctx, gx + 15, baseY - 10, 19, Math.PI * 0.5);
      } else if (pattern === 2) {
        drawCuneiformWedge(ctx, gx, baseY - 10, 17, Math.PI * 0.5);
        drawCuneiformWedge(ctx, gx + 8, baseY - 10, 17, Math.PI * 0.5);
        drawCuneiformWedge(ctx, gx - 2, baseY + 5, 20, 0);
      } else if (pattern === 3) {
        drawCuneiformWedge(ctx, gx, baseY - 6, 20, 0);
        drawCuneiformWedge(ctx, gx, baseY + 3, 20, 0);
        drawCuneiformWedge(ctx, gx + 13, baseY - 11, 20, Math.PI * 0.5);
      } else {
        // Classic star / "DINGIR" cuneiform sign
        drawCuneiformWedge(ctx, gx, baseY - 2, 18, 0);
        drawCuneiformWedge(ctx, gx + 9, baseY - 10, 18, Math.PI * 0.5);
        drawCuneiformWedge(ctx, gx + 3, baseY - 8, 16, Math.PI * 0.25);
      }
    }
  }

  // Tiny natural hand-molded drying hairline cracks near edges for museum authenticity
  ctx.strokeStyle = 'rgba(54, 27, 12, 0.36)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(tx + 8, ty + th * 0.32);
  ctx.lineTo(tx + 28, ty + th * 0.35);
  ctx.lineTo(tx + 42, ty + th * 0.33);
  ctx.moveTo(tx + tw - 10, ty + th * 0.22);
  ctx.lineTo(tx + tw - 34, ty + th * 0.24);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws the two plump recessed wet-clay ghost mitten handprints left on the tablet,
 * harmonized with the continuous terracotta slab so the WebGL 3D normal map delivers
 * crisp tactile concave depth, displaced wet-mud lip catchlights, and pooled slip sheen.
 */
function drawClayHandprints(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  choreo: ClayChoreography,
): void {
  const { imprintDepth: depth, rimDisplace, imprintMoisture } = choreo;
  if (depth <= 0.01 && rimDisplace <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = Math.max(depth, rimDisplace);

  const prints = [
    { dx: -28, dy: 5, rot: -0.22 },
    { dx: 30, dy: -6, rot: 0.25 },
  ];

  for (const offset of prints) {
    ctx.save();
    ctx.translate(cx + offset.dx, cy + offset.dy);
    ctx.rotate(offset.rot);

    // 1. Seamless squeezed-out wet clay outer lip (warm sunlit upper-left bevel fading organically into slab)
    if (rimDisplace > 0.01) {
      ctx.save();
      ctx.globalAlpha *= rimDisplace;

      const rimGrad = ctx.createRadialGradient(-6, -6, 12, 1, 1.5, 29);
      rimGrad.addColorStop(0, 'rgba(244, 212, 170, 0.52)');
      rimGrad.addColorStop(0.72, 'rgba(224, 182, 134, 0.32)');
      rimGrad.addColorStop(1, 'rgba(182, 136, 92, 0)');
      ctx.fillStyle = rimGrad;
      ctx.beginPath();
      ctx.ellipse(1.2, 1.5, 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft thumb-side displaced clay ridge
      ctx.fillStyle = 'rgba(242, 208, 166, 0.34)';
      ctx.beginPath();
      ctx.ellipse(-12.5, -11.2, 10.5, 8.0, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Concave damp terracotta mitten palm + merged thumb & plump cushion indentations
    if (depth > 0.01) {
      ctx.save();
      ctx.globalAlpha *= depth;

      const traceMittenCavity = () => {
        ctx.beginPath();
        ctx.moveTo(-20.5, 2.5);
        ctx.bezierCurveTo(-21.0, -13.5, 14.5, -15.5, 21.8, -1.5);
        ctx.bezierCurveTo(23.5, 11.5, 9.5, 18.2, -4.5, 15.6);
        ctx.bezierCurveTo(-15.5, 14.2, -20.2, 9.5, -20.5, 2.5);
        ctx.closePath();
      };

      // Continuous damp terracotta shading (rich warm clay brown, NOT near-black!)
      const depGrad = ctx.createRadialGradient(-7.5, -6.5, 2.0, 5.0, 4.5, 25.5);
      depGrad.addColorStop(0, '#6B3D1C');
      depGrad.addColorStop(0.52, '#8F5B32');
      depGrad.addColorStop(0.84, '#B07B4D');
      depGrad.addColorStop(1, 'rgba(186, 138, 92, 0.35)');
      traceMittenCavity();
      ctx.fillStyle = depGrad;
      ctx.fill();

      // Merged cute rounded thumb indentation (seamless damp terracotta)
      const thumbGrad = ctx.createRadialGradient(-14.0, -12.5, 1.0, -10.5, -9.5, 9.0);
      thumbGrad.addColorStop(0, '#6D3E1D');
      thumbGrad.addColorStop(0.65, '#956137');
      thumbGrad.addColorStop(1, 'rgba(182, 134, 88, 0.25)');
      ctx.fillStyle = thumbGrad;
      ctx.beginPath();
      ctx.ellipse(-12.0, -10.5, 7.8, 5.8, -0.46, 0, Math.PI * 2);
      ctx.fill();

      // Subtle merged fingertip cushion scallops along top mitten crest
      for (const f of [
        { x: -1.5, y: -11.5, rx: 6.2, ry: 4.8, rot: -0.14 },
        { x: 8.5, y: -10.2, rx: 6.2, ry: 4.8, rot: 0.16 },
      ]) {
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        const fg = ctx.createRadialGradient(-2, -1.8, 0.8, 1.5, 1.5, 6.8);
        fg.addColorStop(0, 'rgba(108, 62, 29, 0.65)');
        fg.addColorStop(0.7, 'rgba(148, 96, 54, 0.35)');
        fg.addColorStop(1, 'rgba(182, 134, 88, 0)');
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.ellipse(0, 0, f.rx, f.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Soft inner concave cliff shadow (upper-left) & subtle warm slip-water meniscus (lower-right)
      ctx.save();
      traceMittenCavity();
      ctx.clip();

      ctx.strokeStyle = 'rgba(62, 31, 12, 0.36)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(2.6, 2.8, 20.4, 15.4, 0, Math.PI * 0.94, Math.PI * 1.9);
      ctx.stroke();

      // Delicate damp clay compression swirl inside the palm hollow
      ctx.strokeStyle = 'rgba(84, 46, 20, 0.18)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0.5, 1.5, 11.2, 8.0, -0.1, 0, Math.PI * 2);
      ctx.stroke();

      // Warm golden-ochre damp meniscus highlight along lower-right sunlit concave bowl
      if (imprintMoisture > 0.05) {
        ctx.strokeStyle = `rgba(252, 224, 186, ${0.34 * imprintMoisture})`;
        ctx.lineWidth = 2.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(-1.4, -0.8, 17.8, 12.8, 0.06, Math.PI * 0.14, Math.PI * 0.68);
        ctx.stroke();
      }
      ctx.restore();

      ctx.restore();
    }

    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draws a museum-grade sculpted Sumerian / Mesopotamian bas-relief Little Scribe:
 * draped fringed kaunakes shawl over one shoulder, layered curled ceremonial beard,
 * classic Mesopotamian large carved profile eye & arched brow, carved hand clutching
 * an incised miniature clay ledger, and raised arm shaking a tapered reed stylus!
 */
function drawBasReliefScribe(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  scale: number,
  anger: number,
  stylusShake: number,
): void {
  ctx.save();
  ctx.translate(sx, sy);
  const s = scale;

  const fillRelief = (pathFn: () => void, lighten = false) => {
    // Embossed cast shadow (bottom-right)
    ctx.save();
    ctx.translate(s * 0.042, s * 0.052);
    pathFn();
    ctx.fillStyle = 'rgba(48, 24, 10, 0.56)';
    ctx.fill();
    ctx.restore();

    // Raised warm terracotta clay gradient
    pathFn();
    const grad = ctx.createLinearGradient(-s * 0.5, -s * 0.85, s * 0.5, s * 0.85);
    grad.addColorStop(0, lighten ? '#EED0AA' : '#E5C094');
    grad.addColorStop(0.5, '#C69565');
    grad.addColorStop(1, '#8F5F35');
    ctx.fillStyle = grad;
    ctx.fill();

    // Subtle top-left catchlight rim + carved clay outline
    ctx.strokeStyle = 'rgba(72, 38, 16, 0.65)';
    ctx.lineWidth = Math.max(1.6, s * 0.02);
    ctx.stroke();
  };

  // Carved arched niche backdrop behind scribe (authentic Ur/Nippur relief stele framing!)
  ctx.save();
  ctx.strokeStyle = 'rgba(72, 38, 16, 0.45)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-s * 0.72, s * 0.92);
  ctx.lineTo(-s * 0.72, -s * 0.56);
  ctx.arc(0, -s * 0.56, s * 0.72, Math.PI, Math.PI * 2);
  ctx.lineTo(s * 0.72, s * 0.92);
  ctx.stroke();
  ctx.restore();

  // 1. Sculpted Sumerian Draped Fringed Kaunakes Robe (flowing diagonal shawl + pleated wool tufts)
  fillRelief(() => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, -s * 0.24);
    ctx.bezierCurveTo(-s * 0.44, s * 0.14, -s * 0.48, s * 0.56, -s * 0.46, s * 0.88);
    ctx.lineTo(s * 0.46, s * 0.88);
    ctx.bezierCurveTo(s * 0.48, s * 0.54, s * 0.42, s * 0.14, s * 0.34, -s * 0.24);
    ctx.bezierCurveTo(s * 0.16, -s * 0.3, -s * 0.16, -s * 0.3, -s * 0.34, -s * 0.24);
    ctx.closePath();
  });

  // Diagonal fringed ceremonial shawl draped across torso
  fillRelief(() => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, -s * 0.22);
    ctx.quadraticCurveTo(0, -s * 0.08, s * 0.38, s * 0.24);
    ctx.lineTo(s * 0.42, s * 0.48);
    ctx.quadraticCurveTo(-s * 0.04, s * 0.18, -s * 0.4, s * 0.06);
    ctx.closePath();
  }, true);

  // Carved kaunakes wool-tuft scalloped tiers along lower skirt
  ctx.strokeStyle = 'rgba(72, 38, 16, 0.52)';
  ctx.lineWidth = Math.max(1.3, s * 0.016);
  for (let tier = 0; tier < 3; tier++) {
    const ty = s * (0.42 + tier * 0.16);
    ctx.beginPath();
    for (let u = -4; u <= 4; u++) {
      const ux = u * s * 0.1;
      ctx.moveTo(ux - s * 0.05, ty);
      ctx.quadraticCurveTo(ux, ty + s * 0.09, ux + s * 0.05, ty);
    }
    ctx.stroke();
  }

  // 2. Left sculpted arm & hand clutching an incised miniature clay ledger tablet
  fillRelief(() => {
    ctx.beginPath();
    ctx.roundRect(-s * 0.62, -s * 0.12, s * 0.3, s * 0.38, s * 0.05);
  }, true);
  // Tiny wedge marks on scribe's personal ledger!
  ctx.strokeStyle = 'rgba(62, 32, 14, 0.62)';
  ctx.lineWidth = 1.4;
  for (let row = 0; row < 3; row++) {
    const ly = -s * 0.02 + row * s * 0.09;
    ctx.beginPath();
    ctx.moveTo(-s * 0.56, ly);
    ctx.lineTo(-s * 0.38, ly);
    ctx.stroke();
  }

  // 3. Sculpted Sumerian Head in Classic Relief Profile facing LEFT toward the ghost!
  ctx.save();
  ctx.translate(-s * 0.02, -s * 0.58);
  ctx.rotate(-anger * 0.11);

  // Carved Sumerian wool-rimmed turban cap (Gudea of Lagash style!)
  fillRelief(() => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, -s * 0.06);
    ctx.bezierCurveTo(-s * 0.34, -s * 0.26, -s * 0.18, -s * 0.42, s * 0.04, -s * 0.41);
    ctx.bezierCurveTo(s * 0.26, -s * 0.4, s * 0.38, -s * 0.24, s * 0.33, -s * 0.04);
    ctx.bezierCurveTo(s * 0.14, s * 0.03, -s * 0.12, s * 0.02, -s * 0.28, -s * 0.06);
    ctx.closePath();
  }, true);

  // Spiral wool curl embossings on Sumerian cap brim
  ctx.strokeStyle = 'rgba(72, 38, 16, 0.46)';
  ctx.lineWidth = 1.3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.arc(i * s * 0.11 + s * 0.02, -s * 0.14, s * 0.042, 0.3, Math.PI * 1.65);
    ctx.stroke();
  }

  // Sculpted classical Sumerian profile face (prominent aquiline nose, rounded cheek, firm chin)
  fillRelief(() => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.22, -s * 0.04);
    ctx.lineTo(-s * 0.32, s * 0.08);
    ctx.lineTo(-s * 0.24, s * 0.12);
    ctx.bezierCurveTo(-s * 0.26, s * 0.18, -s * 0.2, s * 0.24, -s * 0.1, s * 0.25);
    ctx.lineTo(s * 0.22, s * 0.22);
    ctx.bezierCurveTo(s * 0.29, s * 0.12, s * 0.28, -s * 0.02, s * 0.22, -s * 0.06);
    ctx.closePath();
  }, true);

  // Tiered Ceremonial Mesopotamian Curled Beard (3 layered rows of spiral curls!)
  fillRelief(() => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.22, s * 0.16);
    ctx.lineTo(-s * 0.24, s * 0.44);
    ctx.bezierCurveTo(-s * 0.12, s * 0.5, s * 0.06, s * 0.49, s * 0.16, s * 0.42);
    ctx.lineTo(s * 0.18, s * 0.16);
    ctx.closePath();
  });

  // Layered curl ridges across beard
  ctx.strokeStyle = 'rgba(68, 36, 14, 0.56)';
  ctx.lineWidth = 1.4;
  for (let row = 0; row < 3; row++) {
    const by = s * (0.23 + row * 0.09);
    for (let col = -2; col <= 1; col++) {
      const bx = col * s * 0.095 + s * 0.01;
      ctx.beginPath();
      ctx.arc(bx, by, s * 0.036, 0, Math.PI);
      ctx.stroke();
    }
  }

  // Classic large sculpted Sumerian almond eye (front-facing eye in profile head!)
  ctx.fillStyle = '#F3DBC0';
  ctx.strokeStyle = '#3B1F0D';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(-s * 0.11, s * 0.04, s * 0.064, s * 0.036, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#3B1F0D';
  ctx.beginPath();
  ctx.arc(-s * 0.125, s * 0.04, s * 0.024, 0, Math.PI * 2);
  ctx.fill();

  // Bold sculpted herringbone eyebrow slanting furiously when angry!
  ctx.strokeStyle = '#3B1F0D';
  ctx.lineWidth = Math.max(2.4, s * 0.032);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.015 - anger * s * 0.025);
  ctx.quadraticCurveTo(-s * 0.11, -s * 0.04, -s * 0.02, -s * 0.01 + anger * s * 0.045);
  ctx.stroke();

  // Carved exasperation shock-lines radiating off scribe's cap when furious!
  if (anger > 0.25) {
    ctx.strokeStyle = `rgba(92, 42, 18, ${anger * 0.85})`;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const a = -2.25 + i * 0.42;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.46, -s * 0.18 + Math.sin(a) * s * 0.46);
      ctx.lineTo(Math.cos(a) * s * 0.62, -s * 0.18 + Math.sin(a) * s * 0.62);
      ctx.stroke();
    }
  }
  ctx.restore();

  // 4. Raised sculpted right arm clearly lifted out to the right, shaking his reed stylus indignantly!
  ctx.save();
  ctx.translate(s * 0.3, -s * 0.14);
  ctx.rotate(0.16 - anger * 0.18 + stylusShake * 0.26);
  fillRelief(() => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.06, s * 0.08);
    ctx.bezierCurveTo(s * 0.22, s * 0.02, s * 0.4, -s * 0.16, s * 0.34, -s * 0.46);
    ctx.bezierCurveTo(s * 0.3, -s * 0.54, s * 0.18, -s * 0.52, s * 0.17, -s * 0.44);
    ctx.bezierCurveTo(s * 0.2, -s * 0.24, s * 0.1, -s * 0.08, -s * 0.06, -s * 0.08);
    ctx.closePath();
  }, true);

  // Carved bronze wrist bangle
  ctx.strokeStyle = 'rgba(72, 38, 16, 0.68)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(s * 0.19, -s * 0.36);
  ctx.lineTo(s * 0.33, -s * 0.36);
  ctx.stroke();

  // Tapered triangular reed stylus gripped high in raised fist!
  ctx.save();
  ctx.translate(s * 0.26, -s * 0.49);
  ctx.rotate(-0.38);
  ctx.fillStyle = '#6A3D1D';
  ctx.strokeStyle = '#3B1F0D';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-s * 0.044, s * 0.14);
  ctx.lineTo(-s * 0.024, -s * 0.52);
  ctx.lineTo(s * 0.044, -s * 0.52);
  ctx.lineTo(s * 0.046, s * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Reed node rings
  ctx.strokeStyle = 'rgba(242, 206, 162, 0.52)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.034, -s * 0.14);
  ctx.lineTo(s * 0.042, -s * 0.14);
  ctx.moveTo(-s * 0.03, -s * 0.32);
  ctx.lineTo(s * 0.042, -s * 0.32);
  ctx.stroke();
  ctx.restore();
  ctx.restore();

  ctx.restore();
}

/**
 * Draws a permanent user-impressed wet clay motif (ghost mitten handprint, DINGIR cuneiform star,
 * or reed-end grain numeral) with displaced clay rim highlight, recessed terracotta shadow,
 * and a brief wet-slip meniscus glint right after pressing.
 */
function drawInteractiveClayStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  stamp: ClayStamp,
  nowMs: number,
): void {
  const { pressFlash, depthFactor } = evaluateClayStampProgress(stamp, nowMs);
  const s = 26 * stamp.scale * (0.94 + depthFactor * 0.06);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(stamp.rotation);

  if (stamp.kind === 'handprint') {
    // Raised displaced wet-clay rim lip around the pressed mitten palm
    ctx.fillStyle = `rgba(248, 222, 186, ${0.36 + pressFlash * 0.28})`;
    ctx.beginPath();
    ctx.ellipse(2.5, 2.5, s * 0.88, s * 0.72, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-s * 0.68 + 2, -s * 0.2 + 2, s * 0.34, s * 0.24, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // Recessed wet-terracotta palm cavity
    const grad = ctx.createRadialGradient(-s * 0.18, -s * 0.16, 2, 0, 0, s * 0.95);
    grad.addColorStop(0, 'rgba(66, 34, 15, 0.78)');
    grad.addColorStop(0.75, 'rgba(98, 54, 24, 0.62)');
    grad.addColorStop(1, 'rgba(132, 78, 38, 0.34)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.78, s * 0.62, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-s * 0.68, -s * 0.2, s * 0.28, s * 0.19, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // Inner upper-left deep shadow crescent
    ctx.strokeStyle = 'rgba(44, 21, 9, 0.56)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.62, Math.PI * 0.95, Math.PI * 1.65);
    ctx.stroke();
  } else if (stamp.kind === 'cuneiform-star') {
    // Authentic Mesopotamian DINGIR (sky/star) 4-axis crossed reed-wedge rosette
    for (let k = 0; k < 4; k++) {
      const ang = (k * Math.PI) / 4;
      drawCuneiformWedge(ctx, -Math.cos(ang) * s * 0.85, -Math.sin(ang) * s * 0.85, s * 1.7, ang);
    }
    // Central impressed dimple
    ctx.fillStyle = 'rgba(54, 26, 11, 0.72)';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Circular reed-butt grain numeral (1 large circular pip + 3 diagonal wedge tallies)
    ctx.fillStyle = `rgba(246, 218, 182, ${0.42 + pressFlash * 0.24})`;
    ctx.beginPath();
    ctx.arc(-s * 0.22 + 2.2, 2.2, s * 0.42, 0, Math.PI * 2);
    ctx.fill();

    const holeGrad = ctx.createRadialGradient(-s * 0.3, -s * 0.08, 1, -s * 0.22, 0, s * 0.42);
    holeGrad.addColorStop(0, 'rgba(46, 22, 9, 0.86)');
    holeGrad.addColorStop(1, 'rgba(112, 64, 30, 0.55)');
    ctx.fillStyle = holeGrad;
    ctx.beginPath();
    ctx.arc(-s * 0.22, 0, s * 0.38, 0, Math.PI * 2);
    ctx.fill();

    for (let k = 0; k < 3; k++) {
      drawCuneiformWedge(ctx, s * 0.22, -s * 0.34 + k * s * 0.34, s * 0.68, 0.14);
    }
  }

  // Brief glistening slip-water meniscus ring right after stamping!
  if (pressFlash > 0.04) {
    ctx.strokeStyle = `rgba(255, 240, 212, ${pressFlash * 0.72})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, s * (0.92 + (1 - pressFlash) * 0.36), 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

export function createClayScene(): SceneModule {
  let glScene: THREE.Scene | null = null;
  let glCamera: THREE.OrthographicCamera | null = null;
  let glMat: THREE.ShaderMaterial | null = null;
  let glQuad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;

  // Screen-space geometry exported from render() for exact pixel-locked WebGL normal-map alignment
  let lastTabletMinU = 0.06;
  let lastTabletMinV = 0.12;
  let lastTabletMaxU = 0.94;
  let lastTabletMaxV = 0.92;
  let lastImprintUvX = 0.56;
  let lastImprintUvY = 0.48;
  let lastCssW = 1440;
  let lastCssH = 900;
  let lastGhostUvX = 0.48;
  let lastGhostUvY = 0.5;
  let lastGhostRxUv = 0.06;
  let lastGhostRyUv = 0.1;

  function ensureWebGL(): void {
    if (glScene) return;
    glScene = new THREE.Scene();
    glCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    glMat = new THREE.ShaderMaterial({
      vertexShader: WET_CLAY_VERTEX_SHADER,
      fragmentShader: WET_CLAY_FRAGMENT_SHADER,
      uniforms: {
        uBaseTex: { value: null },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1440, 900) },
        uTabletRect: { value: new THREE.Vector4(0.06, 0.12, 0.94, 0.92) },
        uImprintCenterUv: { value: new THREE.Vector2(0.56, 0.48) },
        uImprintScale: { value: new THREE.Vector2(1440, 900) },
        uImprintDepth: { value: 0 },
        uWetnessReflectivity: { value: 0.62 },
        uImprintMoisture: { value: 0 },
        uRimDisplace: { value: 0 },
        uLightSweepPhase: { value: 0 },
        uGhostUv: { value: new THREE.Vector2(0.48, 0.5) },
        uGhostRadiusUv: { value: new THREE.Vector2(0.06, 0.1) },
        uPressDown: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    glQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), glMat);
    glScene.add(glQuad);
  }

  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX } = renderCtx;
      const choreo = evaluateClayChoreography(eraLocalTime);

      // 1. Warm Sunlit Archival Workbench Backdrop
      const bg = ctx.createRadialGradient(w * 0.35, h * 0.3, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      bg.addColorStop(0, '#9B6D44');
      bg.addColorStop(1, '#58371E');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 2. Sculpted Pillowed Wet Terracotta Clay Tablet Slab (Layer 1)
      const slabShiftX = panelOffsetX * 0.65;
      ctx.save();
      ctx.translate(slabShiftX, 0);

      const padX = w * 0.06;
      const padY = h * 0.08;
      const tw = w - padX * 2;
      const th = h - padY * 2 - 44;

      // Deep ambient drop shadow under hand-molded tablet slab
      ctx.save();
      ctx.shadowColor = 'rgba(28, 14, 5, 0.58)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetX = 12;
      ctx.shadowOffsetY = 16;

      const clayGrad = ctx.createLinearGradient(padX, padY, padX + tw, padY + th);
      clayGrad.addColorStop(0, '#DCB386');
      clayGrad.addColorStop(0.45, '#C49566');
      clayGrad.addColorStop(1, '#94653B');
      ctx.fillStyle = clayGrad;
      ctx.beginPath();
      ctx.roundRect(padX, padY, tw, th, 30);
      ctx.fill();
      ctx.restore();

      // Clip inside clay slab for wet mineral grain, moisture sheen & cuneiform ledger
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(padX, padY, tw, th, 30);
      ctx.clip();

      const tile = getMediumGrainTile('clay');
      const pattern = ctx.createPattern(tile, 'repeat');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(padX, padY, tw, th);
      }

      // Soft warm specular wet-clay sheen sweeping gently from upper-left sunlight
      const sheen = ctx.createRadialGradient(
        padX + tw * 0.25,
        padY + th * 0.2,
        20,
        padX + tw * 0.3,
        padY + th * 0.3,
        tw * 0.65,
      );
      sheen.addColorStop(0, 'rgba(255, 238, 212, 0.26)');
      sheen.addColorStop(1, 'rgba(255, 238, 212, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(padX, padY, tw, th);

      // Densely inscribed cuneiform accounting ledger with top/bottom cylinder-seal friezes
      drawCuneiformLedger(ctx, padX + 20, padY + 20, tw - 40, th - 40);

      // Permanent plump recessed handprints stamped by the ghost right in the wet mud!
      const imprintWorldX = w * 0.56;
      const imprintWorldY = h * 0.52;
      drawClayHandprints(ctx, imprintWorldX, imprintWorldY, choreo);

      // User-impressed permanent wet-clay stamps (handprints, DINGIR stars & reed numerals)
      const clayInter = renderCtx.clayInteraction;
      const clayFx = clayInter ? evaluateClayEffects(clayInter.state, clayInter.nowMs) : null;
      if (clayInter) {
        for (const stamp of clayInter.state.stamps) {
          drawInteractiveClayStamp(
            ctx,
            padX + stamp.tx * tw,
            padY + stamp.ty * th,
            stamp,
            clayInter.nowMs,
          );
        }

        // Subtle tactile reed-press reticle on hovered wet clay surface
        if (clayInter.state.hoveredTarget === 'tablet' && clayInter.state.hoveredSlabNorm) {
          const hx = padX + clayInter.state.hoveredSlabNorm.tx * tw;
          const hy = padY + clayInter.state.hoveredSlabNorm.ty * th;
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 236, 206, 0.48)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(hx, hy, 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }

      const scribeX = padX + tw * 0.84;
      const scribeY = padY + th * 0.69;
      const scribeScale = Math.min(w, h) * 0.155;

      // Subtle warm highlight behind scribe niche when hovered
      if (clayInter?.state.hoveredTarget === 'scribe') {
        ctx.save();
        const glow = ctx.createRadialGradient(
          scribeX,
          scribeY - scribeScale * 0.15,
          8,
          scribeX,
          scribeY - scribeScale * 0.15,
          scribeScale * 1.05,
        );
        glow.addColorStop(0, 'rgba(255, 232, 188, 0.24)');
        glow.addColorStop(1, 'rgba(255, 232, 188, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(scribeX, scribeY - scribeScale * 0.15, scribeScale * 1.05, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Museum-grade sculpted bas-relief Sumerian little scribe in lower-right stele niche!
      const effScribeAnger = clamp01(choreo.scribeAnger + (clayFx?.scribeAngerBoost ?? 0));
      const effStylusShake = choreo.stylusShake + (clayFx?.stylusShakeBoost ?? 0);
      drawBasReliefScribe(
        ctx,
        scribeX,
        scribeY,
        scribeScale,
        effScribeAnger,
        effStylusShake,
      );

      // Extra sharp comic exasperation burst lines when user pokes the scribe directly!
      if (clayFx && clayFx.shockLineAlpha > 0.08) {
        ctx.save();
        ctx.strokeStyle = `rgba(74, 30, 12, ${clayFx.shockLineAlpha * 0.88})`;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (let i = 0; i < 5; i++) {
          const a = -2.45 + i * 0.36;
          const r0 = scribeScale * 0.68;
          const r1 = scribeScale * (0.94 + clayFx.shockLineAlpha * 0.16);
          ctx.beginPath();
          ctx.moveTo(
            scribeX - scribeScale * 0.05 + Math.cos(a) * r0,
            scribeY - scribeScale * 0.66 + Math.sin(a) * r0,
          );
          ctx.lineTo(
            scribeX - scribeScale * 0.05 + Math.cos(a) * r1,
            scribeY - scribeScale * 0.66 + Math.sin(a) * r1,
          );
          ctx.stroke();
        }
        ctx.restore();
      }

      // Tablet inner chamfered edge highlight & rim shadow
      ctx.strokeStyle = 'rgba(255, 232, 198, 0.38)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(padX + 2, padY + 2, tw - 4, th - 4, 28);
      ctx.stroke();

      ctx.restore(); // end clay slab clip
      ctx.restore();

      // Export exact screen-space slab & handprint coordinates for the WebGL normal-map shader
      lastCssW = Math.max(1, w);
      lastCssH = Math.max(1, h);
      lastTabletMinU = (padX + slabShiftX) / lastCssW;
      lastTabletMaxU = (padX + tw + slabShiftX) / lastCssW;
      lastTabletMinV = 1 - (padY + th) / lastCssH;
      lastTabletMaxV = 1 - padY / lastCssH;
      lastImprintUvX = (imprintWorldX + slabShiftX) / lastCssW;
      lastImprintUvY = 1 - imprintWorldY / lastCssH;

      // 3. Hero Wet-Clay Relief Little Ghost pressing down into the wet mud in Bar 2!
      const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
      const ghostX = ghost.screenX * w + choreo.pressDown * 24;
      const ghostY = ghost.screenY * h + choreo.pressDown * 18;
      lastGhostUvX = clamp01(ghostX / lastCssW);
      lastGhostUvY = clamp01(1 - ghostY / lastCssH);
      lastGhostRxUv = (ghostR * 1.12) / lastCssW;
      lastGhostRyUv = (ghostR * 1.24) / lastCssH;

      if (ghost.visibleInCorridor) {
        const clayGhost: GhostState =
          choreo.pressDown > 0.02
            ? {
                ...ghost,
                tilt: ghost.tilt + choreo.pressDown * 0.11,
                scaleX: ghost.scaleX * (1 + choreo.pressDown * 0.1),
                scaleY: ghost.scaleY * (1 - choreo.pressDown * 0.1),
                expression: 'mischievous',
                lookX: 0.55,
                lookY: 0.38,
                leftHand: {
                  ...ghost.leftHand,
                  dx: ghost.leftHand.dx + choreo.pressDown * 0.18,
                  dy: ghost.leftHand.dy + choreo.pressDown * 0.24,
                  rotation: -0.22 * choreo.pressDown,
                },
                rightHand: {
                  ...ghost.rightHand,
                  dx: ghost.rightHand.dx + choreo.pressDown * 0.2,
                  dy: ghost.rightHand.dy + choreo.pressDown * 0.2,
                  rotation: 0.25 * choreo.pressDown,
                },
              }
            : ghost;

        drawStyledGhost(ctx, ghostX, ghostY, clayGhost, {
          radius: ghostR,
          style: 'clay',
          time: eraLocalTime,
        });
      }

      // 4. Floating sunlit desert dust motes (ambient life)
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const mx = ((Math.sin(i * 41.3) * 0.5 + 0.5) * w + eraLocalTime * 11) % w;
        const my = ((Math.cos(i * 29.7) * 0.5 + 0.5) * h + Math.sin(eraLocalTime * 1.4 + i) * 12 + h) % h;
        ctx.fillStyle = 'rgba(255, 236, 204, 0.24)';
        ctx.beginPath();
        ctx.arc(mx, my, 1.4 + (i % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // 5. Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    renderWebGL(webglCtx: WebGLSceneRenderContext, _ghost: GhostState): THREE.Texture | null {
      ensureWebGL();
      if (!glScene || !glCamera || !glMat) return null;

      webglCtx.renderCanvas2d();

      const choreo = evaluateClayChoreography(webglCtx.eraLocalTime);
      const clayFx = webglCtx.clayInteraction
        ? evaluateClayEffects(webglCtx.clayInteraction.state, webglCtx.clayInteraction.nowMs)
        : null;
      const wetFlash = clayFx?.wetPressFlash ?? 0;
      glMat.uniforms.uBaseTex.value = webglCtx.canvas2dTexture;
      glMat.uniforms.uTime.value = webglCtx.eraLocalTime;
      glMat.uniforms.uResolution.value.set(webglCtx.target.width, webglCtx.target.height);
      glMat.uniforms.uTabletRect.value.set(lastTabletMinU, lastTabletMinV, lastTabletMaxU, lastTabletMaxV);
      glMat.uniforms.uImprintCenterUv.value.set(lastImprintUvX, lastImprintUvY);
      glMat.uniforms.uImprintScale.value.set(lastCssW, lastCssH);
      glMat.uniforms.uImprintDepth.value = choreo.imprintDepth;
      glMat.uniforms.uWetnessReflectivity.value = Math.min(1, choreo.wetnessReflectivity + wetFlash * 0.22);
      glMat.uniforms.uImprintMoisture.value = Math.min(1, choreo.imprintMoisture + wetFlash * 0.25);
      glMat.uniforms.uRimDisplace.value = choreo.rimDisplace;
      glMat.uniforms.uLightSweepPhase.value = choreo.lightSweepPhase + wetFlash * 0.18;
      glMat.uniforms.uGhostUv.value.set(lastGhostUvX, lastGhostUvY);
      glMat.uniforms.uGhostRadiusUv.value.set(lastGhostRxUv, lastGhostRyUv);
      glMat.uniforms.uPressDown.value = Math.max(choreo.pressDown, wetFlash * 0.35);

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
