import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { traceGhostBodyPath } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateCyanotypeChoreography, type CyanotypeChoreography } from './stage3Choreography';
import {
  applyCyanotypeInteractionToChoreo,
  type CyanotypeInteractiveEffects,
} from './cyanotypeInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'cyanotype')!;

/**
 * Draws a crisp 1900s Beaux-Arts orthogonal rectangular hall floor-plan on the left side
 * of the cyanotype sheet (masonry walls, recessed window bays, double-swing portal doors,
 * inlaid stone floor paving, cruciform piers, grand stair with breakline, section cut A-A,
 * axis grid callouts, and multi-tier dimension chains) so the center compass study stands
 * out as the sole circular focal form.
 */
function drawHallFloorPlan(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  choreo: CyanotypeChoreography,
  planHighlight = 0,
  planHovered = false,
): void {
  const pw = size * 1.78;
  const ph = size * 1.98;
  const hw = pw * 0.5;
  const hh = ph * 0.5;
  const wallT = Math.max(8, size * 0.115);

  ctx.save();
  ctx.translate(cx, cy);

  if (planHighlight > 0.02 || planHovered) {
    const auraAlpha = Math.max(planHighlight * 0.22, planHovered ? 0.1 : 0);
    ctx.save();
    ctx.strokeStyle = `rgba(140, 236, 255, ${0.42 + planHighlight * 0.48})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(-hw - 12, -hh - 12, pw + 24, ph + 24);
    ctx.setLineDash([]);
    ctx.fillStyle = `rgba(128, 228, 255, ${auraAlpha})`;
    ctx.fillRect(-hw, -hh, pw, ph);
    ctx.restore();
  }

  // 1. Structural axis grid (orthogonal axes 1-2-3 & A-B-C) + framed drafting axis tags
  const gridCols = [-hw * 0.48, 0, hw * 0.48];
  const gridRows = [-hh * 0.48, 0, hh * 0.48];
  const colLabels = ['1', '2', '3'];
  const rowLabels = ['A', 'B', 'C'];

  ctx.strokeStyle = 'rgba(182, 224, 255, 0.30)';
  ctx.lineWidth = 0.95;
  ctx.setLineDash([7, 4, 2, 4]);
  for (const gx of gridCols) {
    ctx.beginPath();
    ctx.moveTo(gx, -hh - 44);
    ctx.lineTo(gx, hh + 14);
    ctx.stroke();
  }
  for (const gy of gridRows) {
    ctx.beginPath();
    ctx.moveTo(-hw - 42, gy);
    ctx.lineTo(hw + 16, gy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Crisp square chamfered axis grid tags (1/2/3 top, A/B/C left — non-circular to preserve compass focus)
  ctx.font = '600 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tagR = 7.5;
  for (let i = 0; i < gridCols.length; i++) {
    const gx = gridCols[i];
    const ty = -hh - 51;
    ctx.fillStyle = 'rgba(18, 52, 88, 0.85)';
    ctx.strokeStyle = 'rgba(226, 243, 255, 0.68)';
    ctx.lineWidth = 1;
    ctx.fillRect(gx - tagR, ty - tagR, tagR * 2, tagR * 2);
    ctx.strokeRect(gx - tagR, ty - tagR, tagR * 2, tagR * 2);
    ctx.fillStyle = 'rgba(235, 246, 255, 0.88)';
    ctx.fillText(colLabels[i], gx, ty + 0.5);
  }
  for (let i = 0; i < gridRows.length; i++) {
    const gy = gridRows[i];
    const tx = -hw - 49;
    ctx.fillStyle = 'rgba(18, 52, 88, 0.85)';
    ctx.strokeStyle = 'rgba(226, 243, 255, 0.68)';
    ctx.lineWidth = 1;
    ctx.fillRect(tx - tagR, gy - tagR, tagR * 2, tagR * 2);
    ctx.strokeRect(tx - tagR, gy - tagR, tagR * 2, tagR * 2);
    ctx.fillStyle = 'rgba(235, 246, 255, 0.88)';
    ctx.fillText(rowLabels[i], tx, gy + 0.5);
  }

  // 2. Rectangular double masonry walls with architectural 45° poché hatching
  ctx.fillStyle = 'rgba(226, 243, 255, 0.08)';
  ctx.strokeStyle = 'rgba(226, 243, 255, 0.62)';
  ctx.lineWidth = 1.45;
  ctx.fillRect(-hw, -hh, pw, ph);
  ctx.strokeRect(-hw, -hh, pw, ph);

  // Inner hall surface
  ctx.fillStyle = 'rgba(18, 52, 88, 0.50)';
  ctx.fillRect(-hw + wallT, -hh + wallT, pw - wallT * 2, ph - wallT * 2);
  ctx.strokeRect(-hw + wallT, -hh + wallT, pw - wallT * 2, ph - wallT * 2);

  // Fine 45° diagonal poché hatching inside the outer wall band (clipped via evenodd ring)
  ctx.save();
  ctx.beginPath();
  ctx.rect(-hw, -hh, pw, ph);
  ctx.rect(-hw + wallT, -hh + wallT, pw - wallT * 2, ph - wallT * 2);
  ctx.clip('evenodd');
  ctx.strokeStyle = 'rgba(218, 240, 255, 0.34)';
  ctx.lineWidth = 0.85;
  for (let d = -pw - ph; d < pw + ph; d += 6) {
    ctx.beginPath();
    ctx.moveTo(d, -hh);
    ctx.lineTo(d + ph, hh);
    ctx.stroke();
  }
  ctx.restore();

  // Symmetrical recessed side window bays (2 per flank wall) with stone sills & double glazing mullions
  const winH = ph * 0.16;
  const winCentersY = [-hh * 0.34, hh * 0.34];
  for (const side of [-1, 1]) {
    const wx = side < 0 ? -hw : hw - wallT;
    for (const wyc of winCentersY) {
      const wy = wyc - winH * 0.5;
      // Clear wall poché inside window aperture
      ctx.fillStyle = '#184775';
      ctx.fillRect(wx - 0.5, wy, wallT + 1, winH);
      // Outer window jambs
      ctx.strokeStyle = 'rgba(235, 247, 255, 0.74)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + wallT, wy);
      ctx.moveTo(wx, wy + winH);
      ctx.lineTo(wx + wallT, wy + winH);
      ctx.stroke();
      // Exterior sill projection & inner double-pane glass mullions
      const sillOut = side * 3;
      ctx.strokeStyle = 'rgba(218, 240, 255, 0.62)';
      ctx.lineWidth = 0.95;
      ctx.strokeRect(wx + (side < 0 ? sillOut : 0), wy - 1.5, wallT + Math.abs(sillOut), winH + 3);
      for (const frac of [0.38, 0.62]) {
        const gx = wx + wallT * frac;
        ctx.beginPath();
        ctx.moveTo(gx, wy);
        ctx.lineTo(gx, wy + winH);
        ctx.stroke();
      }
      // Center mullion tick
      ctx.beginPath();
      ctx.moveTo(wx + wallT * 0.28, wyc);
      ctx.lineTo(wx + wallT * 0.72, wyc);
      ctx.stroke();
    }
  }

  // North apse recess bay & wall-engaged side pilasters
  const nicheW = pw * 0.34;
  ctx.fillStyle = '#184775';
  ctx.fillRect(-nicheW * 0.5, -hh + wallT * 0.42, nicheW, wallT * 0.62);
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.70)';
  ctx.lineWidth = 1.1;
  ctx.strokeRect(-nicheW * 0.5, -hh + wallT * 0.42, nicheW, wallT * 0.58);
  for (const px of [-nicheW * 0.5 - 3, nicheW * 0.5 - 3]) {
    ctx.fillStyle = 'rgba(235, 246, 255, 0.22)';
    ctx.fillRect(px, -hh + wallT, 6, 4);
    ctx.strokeRect(px, -hh + wallT, 6, 4);
  }

  // Engaged wall pilasters aligned with structural rows B & C
  const pilW = Math.max(4.5, wallT * 0.45);
  const pilH = Math.max(7, size * 0.085);
  ctx.fillStyle = 'rgba(235, 246, 255, 0.24)';
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.72)';
  ctx.lineWidth = 1.05;
  for (const side of [-1, 1]) {
    const px = side < 0 ? -hw + wallT : hw - wallT - pilW;
    for (const py of [0, hh * 0.48]) {
      ctx.fillRect(px, py - pilH * 0.5, pilW, pilH);
      ctx.strokeRect(px, py - pilH * 0.5, pilW, pilH);
    }
  }

  // 3. Inlaid central hall stone floor paving pattern & cross-vault projection lines
  const innerL = -hw + wallT + 5;
  const innerR = hw - wallT - 5;
  const innerT = -hh + wallT + ph * 0.29;
  const innerB = hh - wallT - 5;
  ctx.strokeStyle = 'rgba(182, 224, 255, 0.22)';
  ctx.lineWidth = 0.85;
  ctx.strokeRect(innerL, innerT, innerR - innerL, innerB - innerT);
  // Subtle orthogonal stone slab grid inside main hall
  for (const fx of [-hw * 0.24, 0, hw * 0.24]) {
    ctx.beginPath();
    ctx.moveTo(fx, innerT);
    ctx.lineTo(fx, innerB);
    ctx.stroke();
  }
  for (const fy of [innerT + (innerB - innerT) * 0.34, innerT + (innerB - innerT) * 0.67]) {
    ctx.beginPath();
    ctx.moveTo(innerL, fy);
    ctx.lineTo(innerR, fy);
    ctx.stroke();
  }
  // Central bay chamfered floor medallion outline (octagonal-rectangular bevel, no circle!)
  const medW = hw * 0.72;
  const medH = hh * 0.38;
  const medCy = hh * 0.24;
  const bev = 10;
  ctx.strokeStyle = 'rgba(218, 240, 255, 0.34)';
  ctx.lineWidth = 0.95;
  ctx.beginPath();
  ctx.moveTo(-medW * 0.5 + bev, medCy - medH * 0.5);
  ctx.lineTo(medW * 0.5 - bev, medCy - medH * 0.5);
  ctx.lineTo(medW * 0.5, medCy - medH * 0.5 + bev);
  ctx.lineTo(medW * 0.5, medCy + medH * 0.5 - bev);
  ctx.lineTo(medW * 0.5 - bev, medCy + medH * 0.5);
  ctx.lineTo(-medW * 0.5 + bev, medCy + medH * 0.5);
  ctx.lineTo(-medW * 0.5, medCy + medH * 0.5 - bev);
  ctx.lineTo(-medW * 0.5, medCy - medH * 0.5 + bev);
  ctx.closePath();
  ctx.stroke();

  // Cross-vault diagonal rib projection lines inside main bay
  ctx.strokeStyle = 'rgba(182, 224, 255, 0.30)';
  ctx.lineWidth = 0.95;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(-hw * 0.48, 0);
  ctx.lineTo(hw * 0.48, hh * 0.48);
  ctx.moveTo(hw * 0.48, 0);
  ctx.lineTo(-hw * 0.48, hh * 0.48);
  ctx.stroke();
  ctx.setLineDash([]);

  // 4. Centered south portal break + double-swing entrance doors & 3-step stoop
  const doorW = pw * 0.30;
  const leafW = doorW * 0.47;
  ctx.fillStyle = '#184775';
  ctx.fillRect(-doorW * 0.5, hh - wallT - 1, doorW, wallT + 2);
  // Jamb reveal ticks
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.78)';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(-doorW * 0.5, hh - wallT);
  ctx.lineTo(-doorW * 0.5, hh);
  ctx.moveTo(doorW * 0.5, hh - wallT);
  ctx.lineTo(doorW * 0.5, hh);
  ctx.stroke();
  // Door leaves swung inward 90° + architectural quarter-arc dashed swing lines
  for (const side of [-1, 1]) {
    const hingeX = side * (doorW * 0.5);
    const hingeY = hh - wallT;
    ctx.strokeStyle = 'rgba(235, 247, 255, 0.85)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(hingeX, hingeY);
    ctx.lineTo(hingeX, hingeY - leafW);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(196, 232, 255, 0.46)';
    ctx.lineWidth = 0.9;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    if (side < 0) {
      ctx.arc(hingeX, hingeY, leafW, -Math.PI * 0.5, 0, false);
    } else {
      ctx.arc(hingeX, hingeY, leafW, Math.PI, Math.PI * 1.5, false);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // 3-step entrance threshold stoop
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.65)';
  ctx.lineWidth = 1.05;
  ctx.strokeRect(-doorW * 0.56, hh, doorW * 1.12, 5.5);
  ctx.strokeRect(-doorW * 0.64, hh + 5.5, doorW * 1.28, 5.5);
  ctx.strokeRect(-doorW * 0.72, hh + 11, doorW * 1.44, 5.5);

  // 5. Upper-bay rectangular stepped grand staircase with stringers, handrail, treads & breakline
  const stairW = pw * 0.54;
  const stairH = ph * 0.21;
  const stairX = -stairW * 0.5;
  const stairY = -hh + wallT + 7;
  ctx.fillStyle = 'rgba(226, 243, 255, 0.06)';
  ctx.strokeStyle = 'rgba(226, 243, 255, 0.64)';
  ctx.lineWidth = 1.2;
  ctx.fillRect(stairX, stairY, stairW, stairH);
  ctx.strokeRect(stairX, stairY, stairW, stairH);
  // Top & bottom stair stringer curb lines
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(stairX, stairY + 3.5);
  ctx.lineTo(stairX + stairW, stairY + 3.5);
  ctx.moveTo(stairX, stairY + stairH - 3.5);
  ctx.lineTo(stairX + stairW, stairY + stairH - 3.5);
  ctx.stroke();
  // Treads
  const treads = 9;
  for (let t = 1; t < treads; t++) {
    const tx = stairX + (t / treads) * stairW;
    ctx.beginPath();
    ctx.moveTo(tx, stairY + 3.5);
    ctx.lineTo(tx, stairY + stairH - 3.5);
    ctx.stroke();
  }
  // Diagonal architectural stair breakline
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.76)';
  ctx.lineWidth = 1.05;
  const bxMid = stairX + stairW * 0.68;
  ctx.beginPath();
  ctx.moveTo(bxMid - 5, stairY - 2);
  ctx.lineTo(bxMid + 5, stairY + stairH + 2);
  ctx.stroke();
  // Staircase UP climb arrow
  const arrowY = stairY + stairH * 0.5;
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.84)';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(stairX + 6, arrowY);
  ctx.lineTo(stairX + stairW - 8, arrowY);
  ctx.moveTo(stairX + stairW - 14, arrowY - 3.5);
  ctx.lineTo(stairX + stairW - 8, arrowY);
  ctx.lineTo(stairX + stairW - 14, arrowY + 3.5);
  ctx.stroke();

  // 6. Four crisp cruciform/pilastered structural piers on the orthogonal bay grid
  const pierS = Math.max(8, size * 0.11);
  for (const px of [-hw * 0.48, hw * 0.48]) {
    for (const py of [0, hh * 0.48]) {
      // Base plinth pad
      ctx.fillStyle = 'rgba(235, 246, 255, 0.14)';
      ctx.strokeStyle = 'rgba(218, 240, 255, 0.48)';
      ctx.lineWidth = 0.9;
      ctx.fillRect(px - pierS * 0.65, py - pierS * 0.65, pierS * 1.3, pierS * 1.3);
      ctx.strokeRect(px - pierS * 0.65, py - pierS * 0.65, pierS * 1.3, pierS * 1.3);
      // Solid structural pier shaft + diagonal cross
      ctx.fillStyle = 'rgba(235, 246, 255, 0.28)';
      ctx.strokeStyle = 'rgba(235, 247, 255, 0.84)';
      ctx.lineWidth = 1.25;
      ctx.fillRect(px - pierS * 0.46, py - pierS * 0.46, pierS * 0.92, pierS * 0.92);
      ctx.strokeRect(px - pierS * 0.46, py - pierS * 0.46, pierS * 0.92, pierS * 0.92);
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(px - pierS * 0.46, py - pierS * 0.46);
      ctx.lineTo(px + pierS * 0.46, py + pierS * 0.46);
      ctx.moveTo(px + pierS * 0.46, py - pierS * 0.46);
      ctx.lineTo(px - pierS * 0.46, py + pierS * 0.46);
      ctx.stroke();
    }
  }

  // 7. Architectural Section Cut Line (A ———— A) across central hall
  const secY = hh * 0.14;
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.72)';
  ctx.lineWidth = 1.25;
  ctx.setLineDash([12, 4, 2, 4]);
  ctx.beginPath();
  ctx.moveTo(-hw - 16, secY);
  ctx.lineTo(hw + 16, secY);
  ctx.stroke();
  ctx.setLineDash([]);
  // Section arrow heads pointing North toward elevation
  for (const side of [-1, 1]) {
    const sx = side * (hw + 16);
    ctx.fillStyle = 'rgba(240, 249, 255, 0.86)';
    ctx.beginPath();
    ctx.moveTo(sx, secY - 11);
    ctx.lineTo(sx - 4, secY - 2);
    ctx.lineTo(sx + 4, secY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.font = '700 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('A', sx, secY - 12);
  }

  // 8. Multi-tier Architectural Dimension Chains (top overall + sub-bays, left vertical overall)
  const dimP = choreo.planDimReveal;
  if (dimP > 0.02) {
    const dimOuterY = -hh - 32;
    const dimInnerY = -hh - 15;
    const dimLeftX = -hw - 24;
    ctx.save();
    ctx.globalAlpha = 0.25 + 0.75 * dimP;
    ctx.strokeStyle = 'rgba(218, 240, 255, 0.62)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    // Top overall & sub-bay dimension lines extending smoothly from center outward
    ctx.moveTo(-hw * dimP, dimOuterY);
    ctx.lineTo(hw * dimP, dimOuterY);
    ctx.moveTo(-hw * dimP, dimInnerY);
    ctx.lineTo(hw * dimP, dimInnerY);
    // Extension lines & 45° tick marks at edges + bay column grids
    for (const ex of [-hw, -hw * 0.48, hw * 0.48, hw]) {
      const isOuter = ex === -hw || ex === hw;
      ctx.moveTo(ex, -hh - 3);
      ctx.lineTo(ex, (isOuter ? dimOuterY : dimInnerY) - 4);
      ctx.moveTo(ex - 3.5, dimInnerY + 3.5);
      ctx.lineTo(ex + 3.5, dimInnerY - 3.5);
      if (isOuter) {
        ctx.moveTo(ex - 3.5, dimOuterY + 3.5);
        ctx.lineTo(ex + 3.5, dimOuterY - 3.5);
      }
    }
    // Left vertical dimension line growing from bottom edge upward
    ctx.moveTo(dimLeftX, hh);
    ctx.lineTo(dimLeftX, hh - ph * dimP);
    for (const ey of [-hh, hh]) {
      ctx.moveTo(-hw - 3, ey);
      ctx.lineTo(dimLeftX - 4, ey);
      ctx.moveTo(dimLeftX - 3.5, ey + 3.5);
      ctx.lineTo(dimLeftX + 3.5, ey - 3.5);
    }
    ctx.stroke();

    // Dimension text labels counting up smoothly with subtle blueprint-paper knockout pads
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = '#174572';
    ctx.fillRect(-19, dimOuterY - 12, 38, 10);
    ctx.fillRect(-15, dimInnerY - 11, 30, 9);

    ctx.fillStyle = 'rgba(235, 246, 255, 0.88)';
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.fillText(`${(9.6 * dimP).toFixed(2)}m`, 0, dimOuterY - 2);
    ctx.font = '500 7.8px "JetBrains Mono", monospace';
    ctx.fillText((2.4 * dimP).toFixed(2), -hw * 0.74, dimInnerY - 2);
    ctx.fillText((4.8 * dimP).toFixed(2), 0, dimInnerY - 2);
    ctx.fillText((2.4 * dimP).toFixed(2), hw * 0.74, dimInnerY - 2);

    // Vertical dimension text positioned cleanly between grid rows A & B
    ctx.save();
    ctx.translate(dimLeftX - 6, -hh * 0.24);
    ctx.rotate(-Math.PI * 0.5);
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(235, 246, 255, 0.88)';
    ctx.fillText(`${(10.8 * dimP).toFixed(2)}m`, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  // Sheet figure caption with crisp drafting underline
  ctx.fillStyle = 'rgba(235, 246, 255, 0.84)';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('FIG. 1 · HALL PLAN (1:100)', 0, hh + 25);
  ctx.strokeStyle = 'rgba(218, 240, 255, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-hw * 0.72, hh + 38);
  ctx.lineTo(hw * 0.72, hh + 38);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws an intricate 1900s Beaux-Arts architectural cupola & triumphal arch elevation
 * on the right side of the blueprint: subterranean foundation footing, ashlar masonry courses,
 * stepped entry portal with coffered double doors & fanlight, fluted Ionic columns,
 * triglyph frieze & dentil cornice, turned balustrade, clerestory drum gallery,
 * ribbed dome, lantern spire finial, and multi-level datum markers.
 */
function drawArchitecturalElevation(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale: number,
  choreo: CyanotypeChoreography,
  elevationWave = 0,
  elevHovered = false,
): void {
  const s = scale;
  ctx.save();
  ctx.translate(cx, baseY);

  if ((elevationWave > 0.01 && elevationWave < 0.99) || elevHovered) {
    const wavePulse =
      elevationWave > 0.01 && elevationWave < 0.99
        ? Math.sin(elevationWave * Math.PI)
        : 0.35;
    const scanY = s * 0.09 - elevationWave * s * 2.75;
    ctx.save();
    if (elevationWave > 0.01 && elevationWave < 0.99) {
      const bandGrad = ctx.createLinearGradient(0, scanY - 22, 0, scanY + 22);
      bandGrad.addColorStop(0, 'rgba(130, 236, 255, 0)');
      bandGrad.addColorStop(0.5, `rgba(148, 240, 255, ${0.28 * wavePulse})`);
      bandGrad.addColorStop(1, 'rgba(130, 236, 255, 0)');
      ctx.fillStyle = bandGrad;
      ctx.fillRect(-s * 1.15, scanY - 22, s * 2.4, 44);

      ctx.strokeStyle = `rgba(216, 250, 255, ${0.88 * wavePulse})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([8, 4]);
      ctx.beginPath();
      ctx.moveTo(-s * 1.18, scanY);
      ctx.lineTo(s * 1.28, scanY);
      ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(164, 240, 255, ${0.45 * wavePulse})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 4]);
      ctx.strokeRect(-s * 1.12, -s * 2.65, s * 2.36, s * 2.86);
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 1. Ground baseline & Subterranean Foundation Footing Band with 45° section hatching
  ctx.strokeStyle = 'rgba(235, 246, 255, 0.68)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-s * 1.18, s * 0.09);
  ctx.lineTo(s * 1.18, s * 0.09);
  ctx.stroke();

  // Stepped subterranean foundation pads
  ctx.fillStyle = 'rgba(218, 240, 255, 0.06)';
  ctx.strokeStyle = 'rgba(218, 240, 255, 0.46)';
  ctx.lineWidth = 1;
  ctx.fillRect(-s * 1.04, s * 0.09, s * 2.08, s * 0.11);
  ctx.strokeRect(-s * 1.04, s * 0.09, s * 2.08, s * 0.11);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-s * 1.04, s * 0.09, s * 2.08, s * 0.11);
  ctx.clip();
  ctx.strokeStyle = 'rgba(218, 240, 255, 0.30)';
  ctx.lineWidth = 0.85;
  for (let x = -s * 1.2; x < s * 1.25; x += 6) {
    ctx.beginPath();
    ctx.moveTo(x, s * 0.09);
    ctx.lineTo(x + s * 0.12, s * 0.21);
    ctx.stroke();
  }
  ctx.restore();

  // 2. Stepped Classical Plinth Base + Central Entry Steps
  ctx.strokeStyle = 'rgba(235, 246, 255, 0.74)';
  ctx.fillStyle = 'rgba(235, 246, 255, 0.07)';
  ctx.lineWidth = 1.45;
  ctx.fillRect(-s * 0.96, -s * 0.14, s * 1.92, s * 0.14);
  ctx.strokeRect(-s * 0.96, -s * 0.14, s * 1.92, s * 0.14);
  ctx.fillRect(-s * 1.08, 0, s * 2.16, s * 0.09);
  ctx.strokeRect(-s * 1.08, 0, s * 2.16, s * 0.09);
  // Central 3-step stair risers aligned with portal opening
  ctx.lineWidth = 1;
  for (let st = 0; st < 3; st++) {
    const sy = -s * 0.14 + st * (s * 0.075);
    const sw = s * (0.44 + st * 0.06);
    ctx.fillStyle = 'rgba(18, 52, 88, 0.65)';
    ctx.fillRect(-sw, sy, sw * 2, s * 0.075);
    ctx.strokeRect(-sw, sy, sw * 2, s * 0.075);
  }

  // 3. Facade Main Masonry Wall Block + Ashlar Stone Courses + Flanked Blind-Arch Side Bays
  ctx.fillStyle = 'rgba(235, 246, 255, 0.04)';
  ctx.strokeStyle = 'rgba(235, 246, 255, 0.56)';
  ctx.lineWidth = 1.2;
  ctx.fillRect(-s * 0.92, -s * 1.26, s * 1.84, s * 1.12);
  ctx.strokeRect(-s * 0.92, -s * 1.26, s * 1.84, s * 1.12);

  // Subtle horizontal ashlar stone course lines across wall flanks & spandrels
  ctx.strokeStyle = 'rgba(196, 232, 255, 0.22)';
  ctx.lineWidth = 0.8;
  for (let cy = -s * 0.28; cy >= -s * 1.18; cy -= s * 0.14) {
    ctx.beginPath();
    ctx.moveTo(-s * 0.92, cy);
    ctx.lineTo(-s * 0.42, cy);
    ctx.moveTo(s * 0.42, cy);
    ctx.lineTo(s * 0.92, cy);
    ctx.stroke();
  }

  // Flanked blind-arch tall lancet niches on left & right wings (between columns and outer pilasters)
  for (const dir of [-1, 1]) {
    const nx = dir * s * 0.82;
    ctx.strokeStyle = 'rgba(226, 243, 255, 0.46)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(nx - s * 0.055, -s * 0.28);
    ctx.lineTo(nx - s * 0.055, -s * 0.86);
    ctx.arc(nx, -s * 0.86, s * 0.055, Math.PI, 0, false);
    ctx.lineTo(nx + s * 0.055, -s * 0.28);
    ctx.closePath();
    ctx.stroke();
    // Window sill & transom cross
    ctx.beginPath();
    ctx.moveTo(nx - s * 0.075, -s * 0.28);
    ctx.lineTo(nx + s * 0.075, -s * 0.28);
    ctx.moveTo(nx, -s * 0.91);
    ctx.lineTo(nx, -s * 0.28);
    ctx.moveTo(nx - s * 0.055, -s * 0.62);
    ctx.lineTo(nx + s * 0.055, -s * 0.62);
    ctx.stroke();
  }

  // 4. Central Semicircular Vaulted Arch Portal + Radial Voussoirs + Keystone + Coffered Double Doors
  // Darkened portal interior recess
  ctx.fillStyle = 'rgba(12, 36, 64, 0.55)';
  ctx.beginPath();
  ctx.moveTo(-s * 0.38, -s * 0.14);
  ctx.lineTo(-s * 0.38, -s * 0.76);
  ctx.arc(0, -s * 0.76, s * 0.38, Math.PI, 0, false);
  ctx.lineTo(s * 0.38, -s * 0.14);
  ctx.closePath();
  ctx.fill();

  // Outer & inner archivolts
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.82)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-s * 0.38, -s * 0.14);
  ctx.lineTo(-s * 0.38, -s * 0.76);
  ctx.arc(0, -s * 0.76, s * 0.38, Math.PI, 0, false);
  ctx.lineTo(s * 0.38, -s * 0.14);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.68)';
  ctx.beginPath();
  ctx.arc(0, -s * 0.76, s * 0.47, Math.PI, 0, false);
  ctx.stroke();

  // Radiating stone voussoirs around the arch extrados
  for (let i = 1; i < 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * s * 0.38, -s * 0.76 + Math.sin(a) * s * 0.38);
    ctx.lineTo(Math.cos(a) * s * 0.47, -s * 0.76 + Math.sin(a) * s * 0.47);
    ctx.stroke();
  }

  // Sculpted central trapezoidal keystone at arch crown
  ctx.fillStyle = 'rgba(226, 243, 255, 0.16)';
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.86)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.045, -s * 1.13);
  ctx.lineTo(s * 0.045, -s * 1.13);
  ctx.lineTo(s * 0.068, -s * 1.26);
  ctx.lineTo(-s * 0.068, -s * 1.26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stone transom lintel & radial fanlight muntins in arched tympanum
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.70)';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(-s * 0.38, -s * 0.76, s * 0.76, s * 0.05);
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(0, -s * 0.76, s * 0.18, Math.PI, 0, false);
  for (let r = 1; r <= 5; r++) {
    const a = Math.PI + (r / 6) * Math.PI;
    ctx.moveTo(Math.cos(a) * s * 0.18, -s * 0.76 + Math.sin(a) * s * 0.18);
    ctx.lineTo(Math.cos(a) * s * 0.38, -s * 0.76 + Math.sin(a) * s * 0.38);
  }
  ctx.stroke();

  // Twin recessed coffered bronze/timber double portal doors
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.71);
  ctx.lineTo(0, -s * 0.14);
  ctx.stroke();
  ctx.lineWidth = 0.85;
  for (const dir of [-1, 1]) {
    const dx0 = dir < 0 ? -s * 0.31 : s * 0.06;
    const dw = s * 0.25;
    // Upper, middle & lower door coffer panels per leaf
    ctx.strokeRect(dx0, -s * 0.67, dw, s * 0.16);
    ctx.strokeRect(dx0, -s * 0.48, dw, s * 0.15);
    ctx.strokeRect(dx0, -s * 0.30, dw, s * 0.11);
  }

  // 5. Twin Fluted Architectural Columns + Molded Attic Bases + Ionic Capitals
  for (const dir of [-1, 1]) {
    const colX = dir * s * 0.62;
    ctx.fillStyle = 'rgba(20, 58, 96, 0.82)';
    ctx.strokeStyle = 'rgba(235, 247, 255, 0.84)';
    ctx.lineWidth = 1.4;
    // Column shaft
    ctx.fillRect(colX - s * 0.11, -s * 1.18, s * 0.22, s * 0.99);
    ctx.strokeRect(colX - s * 0.11, -s * 1.18, s * 0.22, s * 0.99);
    // Classical fluting lines
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = 'rgba(218, 240, 255, 0.62)';
    for (let f = -1.5; f <= 1.5; f += 1) {
      ctx.beginPath();
      ctx.moveTo(colX + f * s * 0.044, -s * 1.15);
      ctx.lineTo(colX + f * s * 0.044, -s * 0.22);
      ctx.stroke();
    }
    // Molded Attic column base
    ctx.fillStyle = 'rgba(235, 246, 255, 0.14)';
    ctx.strokeStyle = 'rgba(235, 247, 255, 0.82)';
    ctx.lineWidth = 1.25;
    ctx.fillRect(colX - s * 0.15, -s * 0.19, s * 0.3, s * 0.05);
    ctx.strokeRect(colX - s * 0.15, -s * 0.19, s * 0.3, s * 0.05);
    // Ionic capital abacus + necking + paired volutes
    ctx.fillRect(colX - s * 0.16, -s * 1.26, s * 0.32, s * 0.075);
    ctx.strokeRect(colX - s * 0.16, -s * 1.26, s * 0.32, s * 0.075);
    ctx.beginPath();
    ctx.arc(colX - s * 0.145, -s * 1.22, s * 0.04, 0, Math.PI * 2);
    ctx.arc(colX + s * 0.145, -s * 1.22, s * 0.04, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 6. Classical Entablature (Architrave, Triglyph Frieze, Dentil Cornice) & Turned Balustrade
  // Architrave & Frieze
  ctx.fillStyle = 'rgba(235, 246, 255, 0.08)';
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.82)';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-s * 0.96, -s * 1.42, s * 1.92, s * 0.16);
  ctx.strokeRect(-s * 0.96, -s * 1.42, s * 1.92, s * 0.16);
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-s * 0.96, -s * 1.31);
  ctx.lineTo(s * 0.96, -s * 1.31);
  ctx.stroke();
  // Triglyphs along frieze
  for (let tx = -s * 0.82; tx <= s * 0.82; tx += s * 0.205) {
    ctx.strokeRect(tx - s * 0.04, -s * 1.41, s * 0.08, s * 0.095);
    ctx.beginPath();
    ctx.moveTo(tx - s * 0.015, -s * 1.41);
    ctx.lineTo(tx - s * 0.015, -s * 1.315);
    ctx.moveTo(tx + s * 0.015, -s * 1.41);
    ctx.lineTo(tx + s * 0.015, -s * 1.315);
    ctx.stroke();
  }
  // Projecting Cornice + Dentil Course
  ctx.fillStyle = 'rgba(235, 246, 255, 0.14)';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-s * 1.02, -s * 1.49, s * 2.04, s * 0.07);
  ctx.strokeRect(-s * 1.02, -s * 1.49, s * 2.04, s * 0.07);
  ctx.lineWidth = 0.85;
  for (let dx = -s * 0.94; dx <= s * 0.94; dx += s * 0.065) {
    ctx.beginPath();
    ctx.moveTo(dx, -s * 1.455);
    ctx.lineTo(dx, -s * 1.42);
    ctx.stroke();
  }

  // Parapet Balustrade with End Pedestals & Turned Waisted Balusters
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.74)';
  ctx.lineWidth = 1.15;
  ctx.strokeRect(-s * 0.92, -s * 1.61, s * 1.84, s * 0.12);
  // Corner pedestal blocks
  for (const dir of [-1, 1]) {
    ctx.fillStyle = 'rgba(235, 246, 255, 0.12)';
    ctx.fillRect(dir * s * 0.62 - s * 0.11, -s * 1.61, s * 0.22, s * 0.12);
    ctx.strokeRect(dir * s * 0.62 - s * 0.11, -s * 1.61, s * 0.22, s * 0.12);
  }
  // Turned balusters across center & outer bays
  ctx.lineWidth = 0.95;
  for (let bx = -s * 0.85; bx <= s * 0.85; bx += s * 0.105) {
    if (Math.abs(Math.abs(bx) - s * 0.62) < s * 0.12) continue;
    ctx.beginPath();
    ctx.moveTo(bx - s * 0.018, -s * 1.49);
    ctx.lineTo(bx - s * 0.028, -s * 1.54);
    ctx.lineTo(bx - s * 0.012, -s * 1.61);
    ctx.moveTo(bx + s * 0.018, -s * 1.49);
    ctx.lineTo(bx + s * 0.028, -s * 1.54);
    ctx.lineTo(bx + s * 0.012, -s * 1.61);
    ctx.stroke();
  }

  // 7. Cylindrical Clerestory Drum (Tambour) Gallery Beneath Dome
  const drumTop = -s * 1.86;
  ctx.fillStyle = 'rgba(235, 246, 255, 0.07)';
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-s * 0.64, drumTop, s * 1.28, s * 0.25);
  ctx.strokeRect(-s * 0.64, drumTop, s * 1.28, s * 0.25);
  // Drum cornice cap
  ctx.fillRect(-s * 0.68, drumTop - s * 0.04, s * 1.36, s * 0.04);
  ctx.strokeRect(-s * 0.68, drumTop - s * 0.04, s * 1.36, s * 0.04);

  // 5 Arched clerestory windows + paired drum pilaster strips
  ctx.lineWidth = 0.95;
  for (const wx of [-0.46, -0.23, 0, 0.23, 0.46]) {
    const wcx = wx * s;
    ctx.fillStyle = 'rgba(12, 36, 64, 0.48)';
    ctx.beginPath();
    ctx.arc(wcx, drumTop + s * 0.11, s * 0.05, Math.PI, 0);
    ctx.lineTo(wcx + s * 0.05, drumTop + s * 0.23);
    ctx.lineTo(wcx - s * 0.05, drumTop + s * 0.23);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Window mullion
    ctx.beginPath();
    ctx.moveTo(wcx, drumTop + s * 0.06);
    ctx.lineTo(wcx, drumTop + s * 0.23);
    ctx.stroke();
  }
  for (const px of [-0.57, -0.345, -0.115, 0.115, 0.345, 0.57]) {
    ctx.strokeRect(px * s - s * 0.022, drumTop, s * 0.044, s * 0.25);
  }

  // 8. Ribbed Classical Cupola Dome + Horizontal Masonry Rings + Oculus Collar
  const domeBaseY = drumTop - s * 0.04;
  const domeR = s * 0.60;
  ctx.fillStyle = 'rgba(235, 246, 255, 0.09)';
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.84)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, domeBaseY, domeR, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Paired architectural dome meridian ribs
  ctx.lineWidth = 0.95;
  ctx.strokeStyle = 'rgba(226, 243, 255, 0.65)';
  for (const rx of [0.18, 0.21, 0.40, 0.43]) {
    ctx.beginPath();
    ctx.ellipse(0, domeBaseY, s * rx, domeR, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
  }
  // Horizontal dome ashlar ring courses
  ctx.strokeStyle = 'rgba(196, 232, 255, 0.32)';
  for (const hFrac of [0.28, 0.54, 0.78]) {
    const ry = domeBaseY - domeR * hFrac;
    const rx = Math.sqrt(Math.max(0, 1 - hFrac * hFrac)) * domeR;
    ctx.beginPath();
    ctx.moveTo(-rx, ry);
    ctx.lineTo(rx, ry);
    ctx.stroke();
  }

  // 9. Multi-tiered Lantern Turret + Conical Cap + Finial Cross Spire
  const lanternBaseY = domeBaseY - domeR + s * 0.03;
  // Lantern pedestal ring
  ctx.fillStyle = 'rgba(18, 52, 88, 0.82)';
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.86)';
  ctx.lineWidth = 1.3;
  ctx.fillRect(-s * 0.14, lanternBaseY - s * 0.04, s * 0.28, s * 0.04);
  ctx.strokeRect(-s * 0.14, lanternBaseY - s * 0.04, s * 0.28, s * 0.04);
  // Lantern arched colonnade
  ctx.fillRect(-s * 0.11, lanternBaseY - s * 0.22, s * 0.22, s * 0.18);
  ctx.strokeRect(-s * 0.11, lanternBaseY - s * 0.22, s * 0.22, s * 0.18);
  ctx.lineWidth = 0.9;
  for (const lx of [-s * 0.055, 0, s * 0.055]) {
    ctx.beginPath();
    ctx.moveTo(lx, lanternBaseY - s * 0.21);
    ctx.lineTo(lx, lanternBaseY - s * 0.05);
    ctx.stroke();
  }
  // Conical lantern roof cap & finial cross spire
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(-s * 0.13, lanternBaseY - s * 0.22);
  ctx.lineTo(0, lanternBaseY - s * 0.33);
  ctx.lineTo(s * 0.13, lanternBaseY - s * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, lanternBaseY - s * 0.33);
  ctx.lineTo(0, lanternBaseY - s * 0.45);
  ctx.moveTo(-s * 0.035, lanternBaseY - s * 0.40);
  ctx.lineTo(s * 0.035, lanternBaseY - s * 0.40);
  ctx.stroke();

  // 10. Centerline Axis + Stepped Proportion Construction Arc + Symmetrical Height Datum Callouts
  ctx.strokeStyle = 'rgba(182, 224, 255, 0.42)';
  ctx.lineWidth = 0.95;
  ctx.setLineDash([7, 4, 2, 4]);
  ctx.beginPath();
  ctx.moveTo(0, lanternBaseY - s * 0.50);
  ctx.lineTo(0, s * 0.24);
  ctx.stroke();
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.arc(0, domeBaseY, s * 0.78, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  ctx.setLineDash([]);

  // Compact right-hand architectural elevation datum ticks & level readouts (animated bottom-to-top!)
  const leaderEnd = s * 1.18;
  const bottomY = s * 0.09;
  const topY = lanternBaseY - s * 0.33;
  // Ordered bottom-to-top: [±0.00m, +8.10m, +12.40m, +15.60m]
  const datums: Array<[number, number, boolean]> = [
    [bottomY, s * 1.12, true],
    [-s * 1.49, s * 1.04, false],
    [domeBaseY, s * 0.64, false],
    [topY, s * 0.16, false],
  ];

  // Subtle vertical datum rail ascending from ±0.00m up to +15.60m
  if (choreo.datumScanProgress > 0.01) {
    const scanY = bottomY + (topY - bottomY) * choreo.datumScanProgress;
    ctx.strokeStyle = 'rgba(182, 224, 255, 0.26)';
    ctx.lineWidth = 0.85;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    ctx.moveTo(leaderEnd, bottomY);
    ctx.lineTo(leaderEnd, scanY);
    ctx.stroke();
    ctx.setLineDash([]);

    if (choreo.datumScanProgress < 0.99) {
      ctx.fillStyle = 'rgba(176, 236, 255, 0.88)';
      ctx.beginPath();
      ctx.arc(leaderEnd, scanY, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.font = '500 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < datums.length; i++) {
    const step = choreo.elevationDatums[i];
    if (step.opacity <= 0.01) continue;
    const [dy, startX, isZero] = datums[i];
    const lineEnd = startX + (leaderEnd - startX) * step.progress;
    const liftY = (1 - step.progress) * 7;

    ctx.save();
    ctx.globalAlpha = step.opacity;
    if (lineEnd > startX + 1) {
      ctx.strokeStyle =
        step.glow > 0.08
          ? `rgba(186, 238, 255, ${0.48 + step.glow * 0.42})`
          : 'rgba(196, 232, 255, 0.48)';
      ctx.lineWidth = 0.85 + step.glow * 0.45;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(startX, dy);
      ctx.lineTo(lineEnd, dy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Tiny architectural datum triangle scaling cleanly into place
    const triScale = 0.4 + 0.6 * step.progress;
    ctx.fillStyle =
      step.glow > 0.08
        ? `rgba(210, 246, 255, ${0.78 + step.glow * 0.22})`
        : 'rgba(235, 246, 255, 0.78)';
    ctx.beginPath();
    ctx.moveTo(leaderEnd, dy);
    ctx.lineTo(leaderEnd - 3.5 * triScale, dy - 4.5 * triScale);
    ctx.lineTo(leaderEnd + 3.5 * triScale, dy - 4.5 * triScale);
    ctx.closePath();
    ctx.fill();

    // Animated meter readout counting smoothly up as each level unlocks
    const label = isZero ? '±0.00m' : `+${step.displayMeters.toFixed(2)}m`;
    ctx.fillStyle =
      step.glow > 0.08
        ? `rgba(245, 252, 255, ${0.84 + step.glow * 0.16})`
        : 'rgba(235, 246, 255, 0.82)';
    ctx.fillText(label, leaderEnd + 7, dy + liftY);
    ctx.restore();
  }

  // Elevation caption matching Fig. 1 floor plan
  ctx.fillStyle = 'rgba(235, 246, 255, 0.84)';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('FIG. 2 · ELEVATION A–A (1:100)', 0, s * 0.25);
  ctx.strokeStyle = 'rgba(218, 240, 255, 0.45)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-s * 0.78, s * 0.325);
  ctx.lineTo(s * 0.78, s * 0.325);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws the center 尺规作图 (Compass & Straightedge) blueprint construction stage:
 * datum center O, 15° protractor ring, graduated drafting straightedge ruler & 45° set-square,
 * live swept luminous blueprint arc, angle sector wedge, radius/degree callouts,
 * and chalk-dust construction marks!
 */
function drawCompassConstructionStage(
  ctx: CanvasRenderingContext2D,
  pivotX: number,
  pivotY: number,
  orbitR: number,
  nibX: number,
  nibY: number,
  choreo: CyanotypeChoreography,
  t: number,
  effects: CyanotypeInteractiveEffects,
): void {
  const startAngle = Math.PI;
  const endAngle = startAngle + choreo.sweepProgress * Math.PI * 2;
  const active = choreo.orbitActive;
  const scaleMeters = (2.4 * effects.radiusScale).toFixed(2);
  const diaMeters = (4.8 * effects.radiusScale).toFixed(2);

  ctx.save();

  if (effects.hoveredTarget === 'compass' || effects.compassFlash > 0.04) {
    const ringAlpha = Math.max(
      effects.hoveredTarget === 'compass' ? 0.36 : 0,
      effects.compassFlash * 0.72,
    );
    ctx.save();
    ctx.strokeStyle = `rgba(166, 238, 255, ${ringAlpha})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, orbitR + 12 + (1 - effects.compassFlash) * 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 1. Faint Guide Circle & Orthogonal Axis Crosshairs Through Center O
  ctx.strokeStyle = 'rgba(182, 224, 255, 0.34)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, orbitR, 0, Math.PI * 2);
  ctx.stroke();

  // Horizontal & vertical centerlines (A — O — B)
  ctx.strokeStyle = 'rgba(182, 224, 255, 0.48)';
  ctx.setLineDash([10, 4, 2, 4]);
  ctx.beginPath();
  ctx.moveTo(pivotX - orbitR * 1.42, pivotY);
  ctx.lineTo(pivotX + orbitR * 1.42, pivotY);
  ctx.moveTo(pivotX, pivotY - orbitR * 1.32);
  ctx.lineTo(pivotX, pivotY + orbitR * 1.32);
  ctx.stroke();
  ctx.setLineDash([]);

  // Endpoint markers A (left 0°) & B (right 180°)
  ctx.fillStyle = 'rgba(232, 246, 255, 0.78)';
  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('A (0°)', pivotX - orbitR - 22, pivotY - 7);
  ctx.fillText('B (180°)', pivotX + orbitR + 28, pivotY - 7);

  // Subtle 15° inner protractor degree ticks around center O
  ctx.strokeStyle = 'rgba(196, 232, 255, 0.32)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const r0 = orbitR * (isMajor ? 0.3 : 0.34);
    const r1 = orbitR * 0.39;
    ctx.beginPath();
    ctx.moveTo(pivotX + Math.cos(a) * r0, pivotY + Math.sin(a) * r0);
    ctx.lineTo(pivotX + Math.cos(a) * r1, pivotY + Math.sin(a) * r1);
    ctx.stroke();
  }

  // 2. Live Swept Angle Sector Wedge inside Center O
  if (choreo.sweepProgress > 0.01) {
    ctx.save();
    ctx.fillStyle =
      choreo.sweepProgress >= 0.99
        ? `rgba(148, 222, 255, ${0.11 + choreo.compassCompleteGlow * 0.14})`
        : 'rgba(148, 222, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.arc(pivotX, pivotY, orbitR * 0.42, startAngle, endAngle, false);
    ctx.closePath();
    ctx.fill();

    // Crisp inner protractor arc line
    ctx.strokeStyle = 'rgba(182, 234, 255, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, orbitR * 0.42, startAngle, endAngle, false);
    ctx.stroke();
    ctx.restore();
  }

  // 3. The Freshly Scribed Luminous Blueprint Circle (stays permanently once 360° completes!)
  if (choreo.sweepProgress > 0.005) {
    ctx.save();
    // Soft sun-print outer cyan glow around scribed line
    ctx.shadowColor = 'rgba(166, 228, 255, 0.72)';
    ctx.shadowBlur = 8 + choreo.compassCompleteGlow * 14;
    ctx.strokeStyle = '#F6FBFF';
    ctx.lineWidth = 2.6 + choreo.compassCompleteGlow * 0.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, orbitR, startAngle, endAngle, false);
    ctx.stroke();
    ctx.restore();

    // Fine drafting construction ticks every 45° along the already-scribed arc!
    const maxDeg = choreo.sweepProgress * 360;
    ctx.strokeStyle = 'rgba(235, 247, 255, 0.72)';
    ctx.lineWidth = 1.2;
    for (let deg = 0; deg <= maxDeg && deg < 360; deg += 45) {
      const a = startAngle + (deg * Math.PI) / 180;
      ctx.beginPath();
      ctx.moveTo(pivotX + Math.cos(a) * (orbitR - 5), pivotY + Math.sin(a) * (orbitR - 5));
      ctx.lineTo(pivotX + Math.cos(a) * (orbitR + 5), pivotY + Math.sin(a) * (orbitR + 5));
      ctx.stroke();
    }

    // Brief celebratory concentric pulse ring when the 360° circle snaps closed!
    if (choreo.compassCompleteGlow > 0.04) {
      ctx.save();
      ctx.strokeStyle = `rgba(176, 236, 255, ${choreo.compassCompleteGlow * 0.75})`;
      ctx.lineWidth = 1.6;
      const expand = (1 - choreo.compassCompleteGlow) * 14;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, orbitR + 4 + expand, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 4. Graduated Architectural Straightedge Ruler (直尺) + 45° Drafting Set-Square (三角板)
  const rulerY = pivotY + orbitR + 36 + (1 - choreo.straightedgeSlide) * 24;
  const rulerW = orbitR * 2.55;
  const rulerH = 22;
  const rulerX = pivotX - rulerW * 0.5;
  const rulerAlpha = 0.45 + choreo.straightedgeSlide * 0.55;

  ctx.save();
  ctx.globalAlpha = rulerAlpha;

  // Transparent 45° drafting set-square resting crisply on the straightedge's left shoulder!
  const triBaseX = rulerX + 12;
  const triSize = orbitR * 0.54;
  ctx.fillStyle = 'rgba(196, 232, 255, 0.09)';
  ctx.strokeStyle = 'rgba(226, 244, 255, 0.62)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(triBaseX, rulerY);
  ctx.lineTo(triBaseX + triSize, rulerY);
  ctx.lineTo(triBaseX, rulerY - triSize);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Inner triangular cutout of set-square
  ctx.beginPath();
  ctx.moveTo(triBaseX + 12, rulerY - 10);
  ctx.lineTo(triBaseX + triSize * 0.56, rulerY - 10);
  ctx.lineTo(triBaseX + 12, rulerY - triSize * 0.56);
  ctx.closePath();
  ctx.stroke();

  // Horizontal graduated straightedge body (flat cyanotype blueprint linework matching set-square & elevation!)
  ctx.fillStyle = 'rgba(235, 246, 255, 0.07)';
  ctx.strokeStyle = 'rgba(235, 247, 255, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.fillRect(rulerX, rulerY, rulerW, rulerH);
  ctx.strokeRect(rulerX, rulerY, rulerW, rulerH);

  // Fine technical scale ticks sweeping left-to-right + highlighted near live compass projection
  const tickCount = 24;
  const maxVisibleTicks = Math.floor(choreo.rulerTickReveal * tickCount);
  const trackingRuler = active > 0.12 && choreo.sweepProgress > 0.01 && choreo.sweepProgress < 0.995;
  for (let i = 1; i < tickCount; i++) {
    if (i > maxVisibleTicks) continue;
    const tx = rulerX + (i / tickCount) * rulerW;
    const isMajor = i % 4 === 0;
    const nearNib = trackingRuler && Math.abs(tx - nibX) < 16;
    ctx.strokeStyle = nearNib ? 'rgba(170, 236, 255, 0.95)' : 'rgba(235, 247, 255, 0.72)';
    ctx.lineWidth = nearNib ? 1.45 : 1;
    ctx.beginPath();
    ctx.moveTo(tx, rulerY);
    ctx.lineTo(tx, rulerY + (isMajor ? 10 : 5.5));
    ctx.stroke();
  }
  ctx.fillStyle = trackingRuler ? 'rgba(218, 246, 255, 0.92)' : 'rgba(232, 246, 255, 0.80)';
  ctx.font = '500 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  if (trackingRuler) {
    const projM = Math.cos(choreo.orbitAngleRad) * 2.4 * effects.radiusScale;
    const projSign = projM >= 0 ? '+' : '-';
    ctx.fillText(
      `X = ${projSign}${Math.abs(projM).toFixed(2)}m   Ø = ${diaMeters}m   1:50`,
      pivotX,
      rulerY + 17,
    );
  } else {
    ctx.fillText(`Ø = ${diaMeters}m   SCALE 1:50`, pivotX, rulerY + 17);
  }

  // Live vertical dashed projection drop-line from the compass pencil tip down to the straightedge!
  if (active > 0.12 && choreo.sweepProgress > 0.01 && choreo.sweepProgress < 0.995) {
    ctx.strokeStyle = 'rgba(162, 224, 255, 0.62)';
    ctx.lineWidth = 1.1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(nibX, nibY);
    ctx.lineTo(nibX, rulerY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small sliding indicator caret right on the ruler edge
    ctx.fillStyle = '#9CE0FF';
    ctx.beginPath();
    ctx.moveTo(nibX, rulerY);
    ctx.lineTo(nibX - 4.5, rulerY - 6);
    ctx.lineTo(nibX + 4.5, rulerY - 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 5. Center Datum Target Pin "O"
  ctx.save();
  ctx.fillStyle = '#154270';
  ctx.strokeStyle = '#F5FAFF';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F5FAFF';
  ctx.beginPath();
  ctx.arc(pivotX, pivotY, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 11.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('O', pivotX + 10, pivotY + 14);
  ctx.restore();

  // 6. Live Radius Vector Line & Dynamic Angle Readout Pill ("R=2.40m · θ=225°")
  if (choreo.sweepProgress > 0.01) {
    const radAngle = choreo.sweepProgress >= 0.995 ? Math.PI * 1.75 : choreo.orbitAngleRad;
    const rx = pivotX + Math.cos(radAngle) * orbitR;
    const ry = pivotY + Math.sin(radAngle) * orbitR;

    ctx.save();
    ctx.strokeStyle = 'rgba(176, 232, 255, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(rx, ry);
    ctx.stroke();
    ctx.setLineDash([]);

    // Subtle tangent motion arrow ahead of the ghost while actively sweeping!
    if (active > 0.15 && choreo.sweepProgress < 0.98) {
      const tanAngle = radAngle + Math.PI * 0.5;
      const tLen = 30;
      const tx2 = rx + Math.cos(tanAngle) * tLen;
      const ty2 = ry + Math.sin(tanAngle) * tLen;
      ctx.strokeStyle = 'rgba(196, 240, 255, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(tx2, ty2);
      ctx.stroke();
      // Arrowhead
      ctx.fillStyle = '#D6F2FF';
      ctx.beginPath();
      ctx.moveTo(tx2, ty2);
      ctx.lineTo(tx2 - Math.cos(tanAngle - 0.45) * 7, ty2 - Math.sin(tanAngle - 0.45) * 7);
      ctx.lineTo(tx2 - Math.cos(tanAngle + 0.45) * 7, ty2 - Math.sin(tanAngle + 0.45) * 7);
      ctx.closePath();
      ctx.fill();

      // Tiny blueprint chalk-spark motes trailing behind the compass nib
      for (let m = 0; m < 4; m++) {
        const backA = radAngle - 0.09 - m * 0.07;
        const jitter = Math.sin(t * 14 + m * 2.3) * 3;
        const mx = pivotX + Math.cos(backA) * (orbitR + jitter);
        const my = pivotY + Math.sin(backA) * (orbitR + jitter);
        ctx.fillStyle = `rgba(235, 248, 255, ${0.7 - m * 0.16})`;
        ctx.beginPath();
        ctx.arc(mx, my, 2.2 - m * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Flat Engineering Callout Frame matching the architectural SHEET 05 title block aesthetic
    const badgeText =
      choreo.sweepDegrees >= 360
        ? `R = ${scaleMeters}m  ·  360° ✓`
        : `R = ${scaleMeters}m  ·  θ = ${choreo.sweepDegrees}°`;
    ctx.font = '500 11.5px "JetBrains Mono", monospace';
    const bw = ctx.measureText(badgeText).width + 24;
    const bx = pivotX - bw * 0.5;
    const by = Math.max(46, pivotY - orbitR - 118);

    ctx.fillStyle = 'rgba(235, 246, 255, 0.06)';
    ctx.strokeStyle = choreo.sweepDegrees >= 360 ? 'rgba(176, 232, 255, 0.82)' : 'rgba(235, 247, 255, 0.62)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(bx, by, bw, 24);
    ctx.strokeRect(bx, by, bw, 24);

    ctx.fillStyle = 'rgba(240, 249, 255, 0.90)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, pivotX, by + 12.5);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a minimalist flat 1900s cyanotype technical-line drafting compass (圆规):
 * pure white hairline geometry matching the rotunda plan, elevation & dashed ghost —
 * zero drop shadows, zero bulky mechanical clutter!
 */
function drawDraftingCompass(
  ctx: CanvasRenderingContext2D,
  pivotX: number,
  pivotY: number,
  nibX: number,
  nibY: number,
  visibility: number,
): void {
  if (visibility <= 0.02) return;

  // Elevated isometric hinge apex so the two slim drafting legs always form a clean geometric V
  const midX = (pivotX + nibX) * 0.5;
  const midY = (pivotY + nibY) * 0.5;
  const dx = nibX - pivotX;
  const dy = nibY - pivotY;
  const span = Math.hypot(dx, dy);
  const legLift = Math.max(76, span * 0.88);
  const verticalBias = span > 1 ? dy / span : 0;
  const apexX = midX - dx * 0.08 + verticalBias * 32;
  const apexY = Math.min(pivotY, nibY) - legLift * 0.65 + (midY - Math.min(pivotY, nibY)) * 0.28;

  const hingeR = 5.5;
  const angPin = Math.atan2(pivotY - apexY, pivotX - apexX);
  const angNib = Math.atan2(nibY - apexY, nibX - apexX);

  ctx.save();
  ctx.globalAlpha = visibility;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Two clean flat blueprint-white compass legs (starting neatly from the hollow hinge ring rim)
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.90)';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  // Fixed pin leg -> center O
  ctx.moveTo(apexX + Math.cos(angPin) * hingeR, apexY + Math.sin(angPin) * hingeR);
  ctx.lineTo(pivotX, pivotY);
  // Orbiting drafting leg -> nib tip at ghost's hand
  ctx.moveTo(apexX + Math.cos(angNib) * hingeR, apexY + Math.sin(angNib) * hingeR);
  ctx.lineTo(nibX, nibY);
  ctx.stroke();

  // 2. Subtle architectural arc-brace hairline between the two legs (matches blueprint drafting lines!)
  const braceR = Math.min(34, legLift * 0.36);
  const a0 = Math.min(angPin, angNib);
  const a1 = Math.max(angPin, angNib);
  ctx.strokeStyle = 'rgba(196, 232, 255, 0.58)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.arc(apexX, apexY, braceR, a0, a1, a1 - a0 > Math.PI);
  ctx.stroke();
  ctx.setLineDash([]);

  // 3. Minimalist hollow blueprint hinge ring + short top handle stem
  ctx.strokeStyle = 'rgba(240, 249, 255, 0.92)';
  ctx.lineWidth = 1.6;
  ctx.fillStyle = 'rgba(235, 246, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(apexX, apexY, hingeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tiny center rivet dot + slim vertical handle line
  ctx.fillStyle = '#F2F9FF';
  ctx.beginPath();
  ctx.arc(apexX, apexY, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(apexX, apexY - hingeR);
  ctx.lineTo(apexX, apexY - hingeR - 11);
  ctx.stroke();

  // 4. Tiny open drafting-nib ring right at the scribing point (nibX, nibY)
  ctx.strokeStyle = '#F6FBFF';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(nibX, nibY, 3, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export function createCyanotypeScene(): SceneModule {
  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX } = renderCtx;
      const baseChoreo = evaluateCyanotypeChoreography(eraLocalTime);
      const { choreo, effects } = applyCyanotypeInteractionToChoreo(
        baseChoreo,
        renderCtx.cyanotypeInteraction?.state,
        renderCtx.cyanotypeInteraction?.nowMs ?? 0,
      );

      // 1. Classic Prussian-Blue Cyanotype Sun-Print Backdrop
      const bg = ctx.createRadialGradient(w * 0.48, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
      bg.addColorStop(0, '#245E96');
      bg.addColorStop(0.62, '#184470');
      bg.addColorStop(1, '#102F52');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const tile = getMediumGrainTile('cyanotype');
      const pat = ctx.createPattern(tile, 'repeat');
      if (pat) {
        ctx.save();
        ctx.translate(panelOffsetX * 0.4, 0);
        ctx.fillStyle = pat;
        ctx.fillRect(-panelOffsetX * 0.4 - w, 0, w * 3, h);
        ctx.restore();
      }

      // 2. Architectural Blueprint Graph Grid, Left Rotunda Plan & Right Cupola Elevation (Layer 1)
      const sheetShiftX = panelOffsetX * 0.55;
      ctx.save();
      ctx.translate(sheetShiftX, 0);

      // Fine cyanotype drafting grid
      ctx.strokeStyle = 'rgba(218, 240, 255, 0.11)';
      ctx.lineWidth = 1;
      for (let x = 32; x < w - 32; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x + 0.5, 24);
        ctx.lineTo(x + 0.5, h - 104);
        ctx.stroke();
      }
      for (let y = 24; y < h - 104; y += 40) {
        ctx.beginPath();
        ctx.moveTo(32, y + 0.5);
        ctx.lineTo(w - 32, y + 0.5);
        ctx.stroke();
      }

      // Crisp double engineering drawing sheet border
      ctx.strokeStyle = 'rgba(235, 247, 255, 0.58)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(24, 20, w - 48, h - 122);
      ctx.lineWidth = 0.9;
      ctx.strokeRect(30, 26, w - 60, h - 134);

      // Left-side Orthogonal Hall Floor Plan & Right-side Beaux-Arts Elevation framing the compass stage!
      drawHallFloorPlan(
        ctx,
        w * 0.185,
        h * 0.56,
        Math.min(w, h) * 0.13,
        choreo,
        effects.planHighlight,
        effects.hoveredTarget === 'floorplan',
      );
      drawArchitecturalElevation(
        ctx,
        w * 0.785,
        h * 0.73,
        Math.min(w, h) * 0.185,
        choreo,
        effects.elevationWave,
        effects.hoveredTarget === 'elevation',
      );

      // Architectural Graphic Scale Bar & North Arrow in lower-left sheet margin (sequential left-to-right unfold)
      const barX = 48;
      const barY = h - 148;
      const segW = 24;
      const barP = choreo.scaleBarReveal;
      if (barP > 0.02) {
        ctx.save();
        ctx.strokeStyle = 'rgba(235, 246, 255, 0.72)';
        ctx.lineWidth = 1;
        const barLabels: Array<[number, string]> = [
          [0, '0'],
          [1, '1'],
          [2, '2'],
          [4, '4m'],
        ];
        for (let i = 0; i < 4; i++) {
          const segProg = Math.max(0, Math.min(1, (barP - i * 0.18) / 0.28));
          if (segProg <= 0) continue;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(235, 246, 255, 0.62)' : 'rgba(18, 52, 88, 0.55)';
          ctx.fillRect(barX + i * segW, barY, segW * segProg, 5);
          ctx.strokeRect(barX + i * segW, barY, segW * segProg, 5);
        }
        ctx.font = '500 8px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        for (let idx = 0; idx < barLabels.length; idx++) {
          const [unit, lbl] = barLabels[idx];
          const lblProg = Math.max(0, Math.min(1, (barP - idx * 0.18) / 0.25));
          if (lblProg <= 0.02) continue;
          ctx.fillStyle = `rgba(235, 246, 255, ${0.78 * lblProg})`;
          ctx.fillText(lbl, barX + segW * unit, barY - 2 + (1 - lblProg) * 4);
        }
        // Crisp north arrow glyph right of scale bar
        const northProg = Math.max(0, Math.min(1, (barP - 0.65) / 0.35));
        if (northProg > 0.02) {
          const nx = barX + segW * 4 + 26;
          ctx.globalAlpha = northProg;
          ctx.fillStyle = 'rgba(235, 246, 255, 0.80)';
          ctx.beginPath();
          ctx.moveTo(nx, barY - 12);
          ctx.lineTo(nx - 4.5, barY + 5);
          ctx.lineTo(nx, barY + 1);
          ctx.lineTo(nx + 4.5, barY + 5);
          ctx.closePath();
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText('N', nx + 8, barY - 2);
        }
        ctx.restore();
      }

      // Authentic Architectural Title Block in UPPER-RIGHT (updated to SHEET 05 + live compass angle!)
      const tbW = 248;
      const tbH = 54;
      const tbX = w - 42 - tbW;
      const tbY = 38;
      ctx.fillStyle = 'rgba(18, 52, 88, 0.68)';
      ctx.fillRect(tbX, tbY, tbW, tbH);
      ctx.strokeStyle = 'rgba(235, 247, 255, 0.64)';
      ctx.lineWidth = 1.3;
      ctx.strokeRect(tbX, tbY, tbW, tbH);
      ctx.beginPath();
      ctx.moveTo(tbX, tbY + 24);
      ctx.lineTo(tbX + tbW, tbY + 24);
      ctx.stroke();

      ctx.fillStyle = 'rgba(240, 249, 255, 0.88)';
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText('SHEET 05 · COMPASS STUDY · 1900', tbX + 10, tbY + 16);
      ctx.font = '400 10px "JetBrains Mono", monospace';
      ctx.fillText(
        `R = ${(2.4 * effects.radiusScale).toFixed(2)}m   ARC θ = ${choreo.sweepDegrees}°`,
        tbX + 10,
        tbY + 42,
      );
      ctx.restore();

      // 3. Center 尺规作图 Construction Stage & Orbiting Blueprint Little Ghost!
      const pivotX = w * 0.475 + sheetShiftX;
      const pivotY = h * 0.445;
      const orbitR = Math.min(w, h) * 0.145 * effects.radiusScale;
      const nibX = pivotX + Math.cos(choreo.orbitAngleRad) * orbitR;
      const nibY = pivotY + Math.sin(choreo.orbitAngleRad) * orbitR;

      // Draw the construction diagram, protractor, straightedge ruler & freshly scribed 360° arc
      drawCompassConstructionStage(ctx, pivotX, pivotY, orbitR, nibX, nibY, choreo, eraLocalTime, effects);

      if (ghost.visibleInCorridor) {
        const r = Math.max(44, Math.min(68, Math.min(w, h) * 0.072));
        const baseX = ghost.screenX * w;
        const baseY = ghost.screenY * h;

        // While orbiting, the ghost rides cleanly beside the compass lead tip (offset slightly outward so the nib meets its inner hand!)
        const active = choreo.orbitActive;
        const radialOutX = Math.cos(choreo.orbitAngleRad);
        const radialOutY = Math.sin(choreo.orbitAngleRad);
        const orbitGhostX = nibX + radialOutX * r * 0.62;
        const orbitGhostY = nibY + radialOutY * r * 0.34;

        const gx = baseX + (orbitGhostX - baseX) * active;
        const gy = baseY + (orbitGhostY - baseY) * active;

        // Playful centrifugal banking tilt along the compass orbit while keeping face adorable & readable!
        const orbitTilt = Math.sin(choreo.orbitAngleRad) * 0.24 * active;
        const tilt = ghost.tilt * (1 - active) + orbitTilt;

        // Draw the articulated 1900s drafting compass (pinned at O, lead tip held by the ghost!)
        const compassVisibility = Math.max(
          choreo.orbitActive,
          choreo.compassCompleteGlow * 0.65,
        );
        drawDraftingCompass(ctx, pivotX, pivotY, nibX, nibY, compassVisibility);

        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(tilt);
        ctx.scale(ghost.scaleX, ghost.scaleY);

        // Blueprint translucent fill + crisp 45° architectural section hatching inside ghost silhouette
        traceGhostBodyPath(ctx, r, ghost);
        ctx.fillStyle = 'rgba(235, 247, 255, 0.17)';
        ctx.fill();

        ctx.save();
        traceGhostBodyPath(ctx, r, ghost);
        ctx.clip();
        ctx.strokeStyle = 'rgba(230, 245, 255, 0.34)';
        ctx.lineWidth = 1.1;
        for (let d = -r * 2.8; d < r * 2.8; d += 8) {
          ctx.beginPath();
          ctx.moveTo(d, -r * 1.5);
          ctx.lineTo(d + r * 1.8, r * 1.5);
          ctx.stroke();
        }
        ctx.restore();

        // Dashed blueprint silhouette contour
        traceGhostBodyPath(ctx, r, ghost);
        ctx.strokeStyle = '#F2F9FF';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Center drafting symmetry axis
        ctx.strokeStyle = 'rgba(182, 224, 255, 0.50)';
        ctx.lineWidth = 1;
        ctx.setLineDash([10, 4, 2, 4]);
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.25);
        ctx.lineTo(0, r * 1.15);
        ctx.stroke();
        ctx.setLineDash([]);

        // Expressive eyes glancing toward the compass center / direction of sweep + joyful orbit smile!
        const eyeY = -r * 0.22;
        const eyeSep = r * 0.32;
        const lookBiasX = active > 0.15 ? -radialOutX * r * 0.08 : r * 0.06;
        const lookBiasY = active > 0.15 ? -radialOutY * r * 0.05 : 0;

        ctx.fillStyle = '#F5FAFF';
        for (const dir of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(
            dir * eyeSep * 0.5 + lookBiasX,
            eyeY + lookBiasY,
            r * 0.115,
            r * 0.155,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        if (active > 0.18) {
          ctx.strokeStyle = '#F5FAFF';
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(lookBiasX, eyeY + lookBiasY + r * 0.19, r * 0.1, 0.12 * Math.PI, 0.88 * Math.PI);
          ctx.stroke();
        }

        // Little hands: inner hand reaches directly toward the compass nib, outer hand waves happily!
        const toNibLocalX = ((nibX - gx) * Math.cos(-tilt) - (nibY - gy) * Math.sin(-tilt)) / Math.max(0.5, ghost.scaleX);
        const toNibLocalY = ((nibX - gx) * Math.sin(-tilt) + (nibY - gy) * Math.cos(-tilt)) / Math.max(0.5, ghost.scaleY);
        const gripRight = toNibLocalX >= 0;

        const leftHandX = gripRight ? -r * 0.96 : -r * 0.96 * (1 - active) + Math.max(-r * 1.18, toNibLocalX) * active;
        const leftHandY = gripRight ? -r * 0.12 - active * r * 0.22 : -r * 0.08 * (1 - active) + toNibLocalY * active;
        const rightHandX = gripRight ? r * 0.96 * (1 - active) + Math.min(r * 1.18, toNibLocalX) * active : r * 0.96;
        const rightHandY = gripRight ? -r * 0.08 * (1 - active) + toNibLocalY * active : -r * 0.12 - active * r * 0.22;

        for (const [hx, hy] of [
          [leftHandX, leftHandY],
          [rightHandX, rightHandY],
        ]) {
          ctx.beginPath();
          ctx.arc(hx, hy, r * 0.155, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(235, 247, 255, 0.24)';
          ctx.fill();
          ctx.strokeStyle = '#F2F9FF';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4. Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    dispose() {},
  };
}
