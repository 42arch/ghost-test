import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateBauhausChoreography } from './stage3Choreography';
import {
  computeBauhausOverprintShift,
  computeBauhausPosterLayout,
  createInitialBauhausState,
  evaluateBauhausTransientBoost,
  type BauhausFormKind,
} from './bauhausInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'bauhaus')!;

/**
 * Draws the Bauhaus primary-color golden yellow sphere (01 / KREIS) with its spinning
 * constructivist bullseye & axis diameter line.
 */
function drawBauhausYellowSphere(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  spinRad: number,
  alpha = 1,
  solid = true,
  focused = false,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);

  if (solid) {
    if (focused) {
      ctx.strokeStyle = '#1B1A18';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.fillStyle = '#DFA72A';
    ctx.strokeStyle = '#1B1A18';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.rotate(spinRad);
    ctx.fillStyle = '#1B1A18';
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1B1A18';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-radius, 0);
    ctx.lineTo(radius, 0);
    ctx.stroke();
  } else {
    // Translucent Moholy-Nagy stroboscopic echo ring
    ctx.fillStyle = 'rgba(223, 167, 42, 0.36)';
    ctx.strokeStyle = 'rgba(27, 26, 24, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Draws a crisp, flat Bauhaus geometric impact burst (hairline ring + 6 radial constructivist ticks).
 */
function drawBauhausImpactBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  strength: number,
  accentColor: string,
  baseR: number,
): void {
  if (strength <= 0.04) return;
  const expand = 1 + (1 - strength) * 0.55;
  ctx.save();
  ctx.globalAlpha = strength * 0.9;
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(x, y, baseR * expand, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#1B1A18';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const r0 = baseR * expand + 5;
    const r1 = r0 + 12 * strength;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0);
    ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRegistrationMark(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.save();
  ctx.strokeStyle = 'rgba(27, 26, 24, 0.48)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.moveTo(x - 9, y);
  ctx.lineTo(x + 9, y);
  ctx.moveTo(x, y - 9);
  ctx.lineTo(x, y + 9);
  ctx.stroke();
  ctx.restore();
}

export function createBauhausScene(): SceneModule {
  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, bauhausInteraction } = renderCtx;
      const choreo = evaluateBauhausChoreography(eraLocalTime);
      const interaction = bauhausInteraction?.state ?? createInitialBauhausState();
      const nowMs = bauhausInteraction?.nowMs ?? 0;
      const boost = evaluateBauhausTransientBoost(interaction, nowMs);
      const overprint = computeBauhausOverprintShift(interaction);
      const layout = computeBauhausPosterLayout(w, h);

      const towerBaseX = w * 0.67 + panelOffsetX * 0.75;
      const towerBaseY = h * 0.78;
      const s = Math.min(w, h) * 0.225;
      const restBallX = towerBaseX;
      const restBallY = towerBaseY - s * 1.62;
      const ballRadius = s * 0.23;
      const focusedForm: BauhausFormKind | null = interaction.focusedForm;

      // 1. Warm Coarse Lithographic Poster Paper Backdrop
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, '#F4ECDC');
      bg.addColorStop(1, '#E2D6BE');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const tile = getMediumGrainTile('bauhaus');
      const pat = ctx.createPattern(tile, 'repeat');
      if (pat) {
        ctx.save();
        ctx.translate(panelOffsetX * 0.4, 0);
        ctx.fillStyle = pat;
        ctx.fillRect(-panelOffsetX * 0.4 - w, 0, w * 3, h);
        ctx.restore();
      }

      // 2. Authentic 1925 Weimar/Dessau Constructivist Poster Composition (Layer 1)
      ctx.save();
      ctx.translate(panelOffsetX * 0.42, 0);

      // 4 Lithographic Corner Crop Registration Crosshairs
      drawRegistrationMark(ctx, w * 0.032, h * 0.044);
      drawRegistrationMark(ctx, w * 0.968, h * 0.044);
      drawRegistrationMark(ctx, w * 0.032, h * 0.842);
      drawRegistrationMark(ctx, w * 0.968, h * 0.842);

      // Letterpress Geometric Dot-Screen Matrix behind Golden Sun Disc
      ctx.save();
      ctx.fillStyle = 'rgba(27, 26, 24, 0.14)';
      const dotX0 = w * 0.27;
      const dotY0 = h * 0.24;
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 8; c++) {
          ctx.beginPath();
          ctx.arc(dotX0 + c * 15, dotY0 + r * 15, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Full-bleed diagonal constructivist axis spanning edge-to-edge cleanly
      ctx.save();
      ctx.translate(w * 0.34, h * 0.46);
      ctx.rotate(-0.42);
      ctx.fillStyle = 'rgba(34, 76, 133, 0.14)';
      ctx.fillRect(-w * 1.1, -38, w * 2.2, 76);
      ctx.fillStyle = '#1B1A18';
      ctx.fillRect(-w * 1.1, -5, w * 2.2, 9);
      ctx.fillStyle = 'rgba(199, 56, 43, 0.78)';
      ctx.fillRect(-w * 1.1, 14, w * 2.2, 4);
      ctx.restore();

      // Translucent screenprint Bauhaus planes with subtle Moholy-Nagy offset overprint parallax!
      const posterPulse = Math.max(
        choreo.bumpImpact * 0.04,
        choreo.catchBounce * 0.045,
        choreo.equilibriumFlash * 0.035,
        boost.formPulse * 0.035,
      );
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      // Golden modernist sun disc behind diagonal axis
      ctx.fillStyle = `rgba(223, 167, 42, ${0.3 + posterPulse * 2.2 + (focusedForm === 'kreis' ? 0.18 : 0)})`;
      ctx.beginPath();
      ctx.arc(
        w * 0.24 + overprint.shiftX * 0.85,
        h * 0.35 + overprint.shiftY * 0.85,
        Math.min(w, h) * (0.155 + posterPulse),
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Cobalt constructivist quarter-circle sweep anchored on left baseline
      ctx.fillStyle = `rgba(34, 76, 133, ${0.24 + (focusedForm === 'quadrat' ? 0.18 : 0)})`;
      ctx.beginPath();
      ctx.moveTo(w * 0.05, h * 0.78);
      ctx.arc(
        w * 0.05 + overprint.shiftX * 0.45,
        h * 0.78 + overprint.shiftY * 0.45,
        Math.min(w, h) * 0.26,
        -Math.PI * 0.5,
        0,
      );
      ctx.closePath();
      ctx.fill();

      // Crimson vertical modernist pillar accent behind right margin (vibrates on yellow sphere ricochet!)
      const railKickX = choreo.ricochetFlash * 8;
      ctx.fillStyle = `rgba(199, 56, 43, ${0.18 + choreo.ricochetFlash * 0.34 + (focusedForm === 'dreieck' ? 0.14 : 0)})`;
      ctx.fillRect(w * 0.885 + railKickX - overprint.shiftX * 0.4, h * 0.24, w * 0.048, h * 0.54);
      ctx.restore();

      // Lower-Left Kandinsky Concentric Target + Dessau Architectural Staircase Relief
      ctx.save();
      const targetX = w * 0.205;
      const targetY = h * 0.615;
      const targetR = Math.min(w, h) * 0.095;

      // Stepped crimson Dessau architectural blocks rising on the baseline left of target
      ctx.fillStyle = '#C7382B';
      ctx.strokeStyle = '#1B1A18';
      ctx.lineWidth = 2;
      const stepW = w * 0.032;
      const steps = [0.055, 0.095, 0.135];
      steps.forEach((sh, idx) => {
        const bx = w * 0.068 + idx * (stepW + 3);
        const bh = h * sh;
        ctx.fillRect(bx, h * 0.78 - bh, stepW, bh);
        ctx.strokeRect(bx, h * 0.78 - bh, stepW, bh);
      });

      // Concentric Kandinsky geometric rings (rotates smoothly when clicked!)
      ctx.translate(targetX, targetY);
      ctx.rotate(boost.kandinskySpinRad);
      if (interaction.hoveredZone === 'kandinsky' || boost.formPulse > 0.05) {
        ctx.strokeStyle = 'rgba(27, 26, 24, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, targetR + 10 + boost.formPulse * 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = '#F4ECDC';
      ctx.strokeStyle = '#1B1A18';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, targetR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#224C85';
      ctx.beginPath();
      ctx.arc(0, 0, targetR * 0.68, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#DFA72A';
      ctx.beginPath();
      ctx.arc(0, 0, targetR * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Intersecting diagonal constructivist compass spear
      ctx.strokeStyle = '#1B1A18';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-targetR * 1.28, targetR * 0.72);
      ctx.lineTo(targetR * 1.28, -targetR * 0.72);
      ctx.stroke();
      ctx.fillStyle = '#C7382B';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Optional Interactive Construction Blueprint Grid Mode (KONSTRUKTION)
      if (interaction.showConstructionGrid) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 76, 133, 0.42)';
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 4]);
        // Golden-ratio horizontal & vertical modular divisions
        for (const gy of [h * 0.21, h * 0.38, h * 0.56]) {
          ctx.beginPath();
          ctx.moveTo(w * 0.05, gy);
          ctx.lineTo(w * 0.95, gy);
          ctx.stroke();
        }
        for (const gx of [w * 0.205, w * 0.52, w * 0.67, w * 0.82]) {
          ctx.beginPath();
          ctx.moveTo(gx, h * 0.06);
          ctx.lineTo(gx, h * 0.78);
          ctx.stroke();
        }
        // Compass construction circles around golden sun & Kandinsky target
        ctx.beginPath();
        ctx.arc(w * 0.24, h * 0.35, Math.min(w, h) * 0.21, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w * 0.67, h * 0.78 - s * 0.42, s * 1.42, -Math.PI, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // Constructivist modular index grid rules
      ctx.strokeStyle = 'rgba(27, 26, 24, 0.24)';
      ctx.lineWidth = 1.2;
      for (const gx of [w * 0.05, w * 0.38, w * 0.95]) {
        ctx.beginPath();
        ctx.moveTo(gx, h * 0.06);
        ctx.lineTo(gx, h * 0.78);
        ctx.stroke();
      }

      // Interactive Modular Bauhaus Index Legend (01 / KREIS, 02 / DREIECK, 03 / QUADRAT)
      const indexLocks: Record<BauhausFormKind, number> = {
        kreis: choreo.kreisLock,
        dreieck: choreo.dreieckLock,
        quadrat: choreo.quadratLock,
      };
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      for (const item of layout.legendItems) {
        const lx = w * 0.055;
        const iy = item.rect.y + 14;
        const lock = indexLocks[item.kind];
        const isFocused = focusedForm === item.kind;
        const isHovered = interaction.hoveredForm === item.kind;

        if (isFocused || isHovered) {
          ctx.fillStyle = isFocused ? 'rgba(27, 26, 24, 0.09)' : 'rgba(27, 26, 24, 0.05)';
          ctx.fillRect(item.rect.x, item.rect.y, item.rect.w, item.rect.h);
        }

        const barW = Math.max(isFocused ? 108 : 0, 96 * lock);
        if (barW > 1) {
          ctx.fillStyle = item.color;
          ctx.fillRect(lx, iy + 4, barW, isFocused ? 3.5 : 2.8);
        }

        const gx = lx - 9;
        const gy = iy - 3.5;
        ctx.fillStyle = lock > 0.35 || isFocused ? item.color : 'rgba(27, 26, 24, 0.42)';
        if (item.kind === 'kreis') {
          ctx.beginPath();
          ctx.arc(gx, gy, 3.8, 0, Math.PI * 2);
          ctx.fill();
        } else if (item.kind === 'dreieck') {
          ctx.beginPath();
          ctx.moveTo(gx, gy - 4.2);
          ctx.lineTo(gx + 4.2, gy + 3.6);
          ctx.lineTo(gx - 4.2, gy + 3.6);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(gx - 3.5, gy - 3.5, 7, 7);
        }

        ctx.fillStyle = lock > 0.5 || isFocused ? '#1B1A18' : 'rgba(27, 26, 24, 0.66)';
        ctx.fillText(item.label, lx, iy);
      }

      // Interactive [KONSTRUKTION] Blueprint Grid Toggle Chip
      const gb = layout.gridToggleBtn;
      const gbActive = interaction.showConstructionGrid;
      const gbHover = interaction.hoveredZone === 'grid-btn';
      ctx.fillStyle = gbActive
        ? '#1B1A18'
        : gbHover
          ? 'rgba(27, 26, 24, 0.14)'
          : 'rgba(244, 236, 220, 0.78)';
      ctx.strokeStyle = '#1B1A18';
      ctx.lineWidth = 1.4;
      ctx.fillRect(gb.x, gb.y, gb.w, gb.h);
      ctx.strokeRect(gb.x + 0.5, gb.y + 0.5, gb.w - 1, gb.h - 1);
      ctx.fillStyle = gbActive ? '#DFA72A' : '#C7382B';
      ctx.fillRect(gb.x + 1, gb.y + 1, 5, gb.h - 2);
      ctx.fillStyle = gbActive ? '#F4ECDC' : '#1B1A18';
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(gbActive ? 'RASTER : EIN' : 'RASTER : AUS', gb.x + gb.w * 0.5 + 2, gb.y + gb.h * 0.5 + 0.5);

      // Primary-color constructivist ground baseline rule + Millimeter Calibration Ticks
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = '#1B1A18';
      ctx.fillRect(w * 0.05, h * 0.78, w * 0.9, 5);
      ctx.fillStyle = '#C7382B';
      ctx.fillRect(w * 0.05, h * 0.795, w * 0.34, 8);
      ctx.fillStyle = '#224C85';
      ctx.fillRect(w * 0.41, h * 0.795, w * 0.22, 8);
      ctx.fillStyle = '#DFA72A';
      ctx.fillRect(w * 0.65, h * 0.795, w * 0.3, 8);

      // Crisp millimeter modular ticks along baseline
      ctx.strokeStyle = 'rgba(27, 26, 24, 0.52)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      const rulerSteps = 36;
      for (let i = 0; i <= rulerSteps; i++) {
        const rx = w * 0.05 + (w * 0.9 * i) / rulerSteps;
        const tickH = i % 6 === 0 ? 9 : 4.5;
        ctx.moveTo(rx, h * 0.78);
        ctx.lineTo(rx, h * 0.78 - tickH);
      }
      ctx.stroke();

      // Upper-Right Clean Framed Bauhaus Exhibition Header Card (completely clear of the diagonal stripe!)
      const hdrW = Math.min(368, w * 0.3);
      const hdrH = 104;
      const hdrX = w * 0.935 - hdrW;
      const hdrY = h * 0.062;
      ctx.fillStyle = '#F4ECDC';
      ctx.strokeStyle = '#1B1A18';
      ctx.lineWidth = 2.4;
      ctx.fillRect(hdrX, hdrY, hdrW, hdrH);
      ctx.strokeRect(hdrX, hdrY, hdrW, hdrH);
      // Bold primary-color modular block trim on header card
      ctx.fillStyle = '#1B1A18';
      ctx.fillRect(hdrX, hdrY, hdrW, 8);
      ctx.fillStyle = '#C7382B';
      ctx.fillRect(hdrX, hdrY, 54, 8);
      ctx.fillStyle = '#DFA72A';
      ctx.fillRect(hdrX + 54, hdrY, 26, 8);
      ctx.fillStyle = '#224C85';
      ctx.fillRect(hdrX + 80, hdrY, 22, 8);

      ctx.fillStyle = '#1B1A18';
      ctx.font = '800 44px "Noto Sans SC", "Helvetica Neue", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('BAUHAUS', hdrX + hdrW - 14, hdrY + 58);

      ctx.fillStyle = '#C7382B';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.fillText('FORM · FARBE · RAUM · WEIMAR 1925', hdrX + hdrW - 14, hdrY + 82);

      // Vertical Joost Schmidt-style Architectural Margin Typography along right border rule
      ctx.save();
      ctx.translate(w * 0.962, h * 0.76);
      ctx.rotate(-Math.PI * 0.5);
      ctx.fillStyle = 'rgba(27, 26, 24, 0.55)';
      ctx.font = '700 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('STAATLICHES BAUHAUS · WERKSTATT NR. 07', 0, 0);
      ctx.restore();

      ctx.restore(); // end poster Layer 1

      // 3. Primary-Color Geometric Balancing Block Sculpture (Layer 2)
      ctx.save();
      ctx.translate(towerBaseX, towerBaseY);

      // Solid Cobalt Blue Constructivist Plinth (03 / QUADRAT)
      if (focusedForm === 'quadrat') {
        ctx.strokeStyle = '#224C85';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(-s * 0.69, -s * 0.49, s * 1.38, s * 0.51);
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#224C85';
      ctx.strokeStyle = '#1B1A18';
      ctx.lineWidth = 3.2;
      ctx.fillRect(-s * 0.62, -s * 0.42, s * 1.24, s * 0.42);
      ctx.strokeRect(-s * 0.62, -s * 0.42, s * 1.24, s * 0.42);
      // Inner constructivist ivory & black geometric inset + modular rivet
      ctx.fillStyle = '#F2EAD9';
      ctx.fillRect(-s * 0.46, -s * 0.3, s * 0.3, s * 0.18);
      ctx.strokeRect(-s * 0.46, -s * 0.3, s * 0.3, s * 0.18);
      ctx.fillStyle = '#1B1A18';
      ctx.fillRect(s * 0.18, -s * 0.32, s * 0.3, s * 0.08);
      ctx.fillStyle = '#DFA72A';
      ctx.fillRect(s * 0.18, -s * 0.2, s * 0.3, s * 0.08);
      ctx.fillStyle = '#C7382B';
      ctx.beginPath();
      ctx.arc(0, -s * 0.21, 5, 0, Math.PI * 2);
      ctx.fill();

      // Upper Balancing Assembly (pivots sharply when ghost knocks it, steadied back to 0°!)
      ctx.save();
      ctx.translate(0, -s * 0.42);
      ctx.rotate(choreo.towerTiltRad);

      // Bold Crimson Equilateral Triangle (02 / DREIECK) balancing on plinth
      if (focusedForm === 'dreieck') {
        ctx.strokeStyle = '#C7382B';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(-s * 0.56, 4);
        ctx.lineTo(0, -s * 0.98);
        ctx.lineTo(s * 0.56, 4);
        ctx.closePath();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.fillStyle = '#C7382B';
      ctx.strokeStyle = '#1B1A18';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.48, 0);
      ctx.lineTo(0, -s * 0.88);
      ctx.lineTo(s * 0.48, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Half-shadow overprint facet + vertical axis bisector inside triangle
      ctx.fillStyle = 'rgba(27, 26, 24, 0.16)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -s * 0.88);
      ctx.lineTo(s * 0.48, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#F4ECDC';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -s * 0.28, s * 0.13, 0, Math.PI * 2);
      ctx.stroke();

      // Black Constructivist Seesaw Crossbeam perched right on the crimson triangle apex
      ctx.save();
      ctx.translate(0, -s * 0.88 + choreo.beamLandingDip * s);
      ctx.rotate(choreo.beamExtraTiltRad);

      ctx.fillStyle = '#1B1A18';
      ctx.fillRect(-s * 0.7, -s * 0.095, s * 1.4, s * 0.105);
      ctx.fillStyle = '#C7382B';
      ctx.fillRect(-s * 0.7, -s * 0.095, s * 0.14, s * 0.105);
      ctx.fillStyle = '#DFA72A';
      ctx.fillRect(-s * 0.035, -s * 0.095, s * 0.07, s * 0.105);
      ctx.restore(); // end crossbeam
      ctx.restore(); // end tilting assembly

      // Graphic constructivist tilt motion-arc & live degree indicator when tower rocks
      if (Math.abs(choreo.towerTiltRad) > 0.04) {
        const mag = Math.min(1, Math.abs(choreo.towerTiltRad) * 2.8);
        ctx.strokeStyle = `rgba(199, 56, 43, ${mag * 0.78})`;
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(0, -s * 0.42, s * 1.42, -Math.PI * 0.64, -Math.PI * 0.26);
        ctx.stroke();
        ctx.setLineDash([]);

        const tiltDeg = Math.round((choreo.towerTiltRad * 180) / Math.PI);
        ctx.fillStyle = `rgba(199, 56, 43, ${mag * 0.88})`;
        ctx.font = '700 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${tiltDeg > 0 ? '+' : ''}${tiltDeg}°`, s * 0.44, -s * 1.88);
      }

      // Crisp Bauhaus 0.0° Vertical Plumb-Line & Registration Reticle on equilibrium lock-in
      if (choreo.equilibriumFlash > 0.03) {
        ctx.save();
        ctx.globalAlpha = choreo.equilibriumFlash;
        ctx.strokeStyle = '#1B1A18';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(0, -s * 2.18);
        ctx.lineTo(0, 6);
        ctx.stroke();
        ctx.setLineDash([]);

        const tagW = 104;
        const tagH = 22;
        const tagY = -s * 2.18 - tagH;
        ctx.fillStyle = '#1B1A18';
        ctx.fillRect(-tagW * 0.5, tagY, tagW, tagH);
        ctx.fillStyle = '#DFA72A';
        ctx.fillRect(-tagW * 0.5, tagY, 6, tagH);
        ctx.fillStyle = '#F4ECDC';
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('0.0° · BALANCE', 3, tagY + tagH * 0.5 + 0.5);

        const eqExpand = (1 - choreo.equilibriumFlash) * 18;
        ctx.strokeStyle = `rgba(27, 26, 24, ${choreo.equilibriumFlash * 0.72})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, -s * 1.62, ballRadius + 8 + eqExpand, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore(); // end tower group

      // 4. Kandinsky Parabolic Trajectory Arc + Moholy-Nagy Stroboscopic Echoes + Yellow Sphere
      const ballWorldX = restBallX + choreo.ballX * s;
      const ballWorldY = restBallY + choreo.ballY * s;

      if (choreo.ballAirborne > 0.05) {
        ctx.save();
        ctx.strokeStyle = `rgba(27, 26, 24, ${choreo.ballAirborne * 0.52})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        let started = false;
        for (let step = 12; step >= 0; step--) {
          const sampleT = Math.max(2.4, eraLocalTime - step * 0.028);
          const sc = evaluateBauhausChoreography(sampleT);
          if (sc.ballAirborne <= 0.05) continue;
          const sx = restBallX + sc.ballX * s;
          const sy = restBallY + sc.ballY * s;
          if (!started) {
            ctx.moveTo(sx, sy);
            started = true;
          } else {
            ctx.lineTo(sx, sy);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        for (let k = 3; k >= 1; k--) {
          const sampleT = Math.max(2.4, eraLocalTime - k * 0.052);
          const sc = evaluateBauhausChoreography(sampleT);
          if (sc.ballAirborne <= 0.05) continue;
          drawBauhausYellowSphere(
            ctx,
            restBallX + sc.ballX * s,
            restBallY + sc.ballY * s,
            ballRadius * (1 - k * 0.06),
            sc.ballSpinRad,
            choreo.ballAirborne * (0.48 - k * 0.11),
            false,
          );
        }
      }

      drawBauhausImpactBurst(
        ctx,
        towerBaseX - s * 0.36,
        towerBaseY - s * 0.96,
        choreo.bumpImpact,
        '#C7382B',
        16,
      );
      drawBauhausImpactBurst(
        ctx,
        restBallX + 1.34 * s,
        restBallY + 0.16 * s,
        choreo.ricochetFlash,
        '#C7382B',
        20,
      );
      drawBauhausImpactBurst(
        ctx,
        ballWorldX,
        ballWorldY,
        Math.max(choreo.catchBounce, boost.formPulse * 0.75),
        '#DFA72A',
        ballRadius + 6,
      );

      drawBauhausYellowSphere(
        ctx,
        ballWorldX,
        ballWorldY,
        ballRadius,
        choreo.ballSpinRad,
        1,
        true,
        focusedForm === 'kreis',
      );

      // 5. Hero Minimalist Constructivist Little Ghost + Crisp Flat Baseline Marker Shadow
      if (ghost.visibleInCorridor) {
        const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
        const baseX = ghost.screenX * w;
        const baseY = ghost.screenY * h;
        const targetX = restBallX + choreo.ghostTargetX * s;
        const targetY = restBallY + choreo.ghostTargetY * s;

        const ghostX = baseX + (targetX - baseX) * choreo.ghostChoreoWeight;
        const ghostY = baseY + (targetY - baseY) * choreo.ghostChoreoWeight;

        // Flat constructivist ground anchor bar directly on baseline (replaces blurry radial drop shadow)
        ctx.save();
        const shadowScale = Math.max(0.45, 1 - Math.max(0, (h * 0.65 - ghostY) / (h * 0.32)));
        const barW = ghostR * 1.15 * shadowScale;
        ctx.fillStyle = 'rgba(27, 26, 24, 0.24)';
        ctx.fillRect(ghostX - barW * 0.5, h * 0.78 - 6, barW, 6);
        ctx.fillStyle = '#DFA72A';
        ctx.fillRect(ghostX - 5, h * 0.78 - 6, 10, 6);
        ctx.restore();

        const toBallX = ballWorldX - ghostX;
        const toBallY = ballWorldY - ghostY;
        const toBallDist = Math.hypot(toBallX, toBallY) || 1;
        const trackWeight = Math.max(choreo.ghostChoreoWeight, choreo.equilibriumFlash * 0.7);
        const lookX = ghost.lookX * (1 - trackWeight) + (toBallX / toBallDist) * 0.85 * trackWeight;
        const lookY = ghost.lookY * (1 - trackWeight) + (toBallY / toBallDist) * 0.65 * trackWeight;

        const handsUp = Math.max(choreo.ballAirborne * 0.85, choreo.ballHeld);
        const catchSquashX = 1 + choreo.catchBounce * 0.12;
        const catchSquashY = 1 - choreo.catchBounce * 0.1;

        const expression: GhostState['expression'] =
          choreo.equilibriumFlash > 0.15 || choreo.catchSteady > 0.25
            ? 'delighted'
            : choreo.ballAirborne > 0.5 && choreo.ballHeld < 0.2
              ? 'focused'
              : choreo.bumpImpact > 0.1 || choreo.ballHeld > 0.2
                ? 'mischievous'
                : ghost.expression;

        const bauGhost: GhostState =
          trackWeight > 0.02
            ? {
                ...ghost,
                scaleX: ghost.scaleX * catchSquashX,
                scaleY: ghost.scaleY * catchSquashY,
                tilt:
                  ghost.tilt +
                  choreo.bumpImpact * 0.22 -
                  choreo.ballAirborne * 0.1 +
                  choreo.catchSteady * 0.16,
                expression,
                lookX,
                lookY,
                leftHand: {
                  ...ghost.leftHand,
                  dx: ghost.leftHand.dx + handsUp * 0.34,
                  dy: ghost.leftHand.dy - handsUp * 0.62,
                  rotation: 0.45 * handsUp,
                },
                rightHand: {
                  ...ghost.rightHand,
                  dx: Math.min(
                    1.16,
                    ghost.rightHand.dx -
                      handsUp * 0.24 +
                      Math.max(choreo.bumpImpact, choreo.catchSteady) * 0.3,
                  ),
                  dy: ghost.rightHand.dy - handsUp * 0.62 - choreo.catchSteady * 0.16,
                  rotation: -0.45 * handsUp - 0.32 * choreo.catchSteady,
                },
              }
            : ghost;

        drawStyledGhost(ctx, ghostX, ghostY, bauGhost, {
          radius: ghostR,
          style: 'bauhaus',
          time: eraLocalTime,
        });
      }

      // 6. Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    dispose() {},
  };
}
