import type { GhostState } from '../rig/ghostRig';
import { traceGhostBodyPath } from '../rig/ghostRenderer';
import type { evaluateDevToolsChoreography } from './stage2Choreography';
import {
  DEVTOOLS_COLOR_THEMES,
  DEVTOOLS_OPACITY_PRESETS,
  evaluateDevtoolsTransients,
  type DevtoolsInteractionState,
} from './devtoolsInteraction';

/**
 * Draws the stretching Little Ghost inside the live CSS Inspector stage with:
 * - Translucent CSS Margin (amber), Padding (emerald), and Content (cyan) box-model bands
 * - Live cubic-Bézier tangent control handles on the flowing hem curves
 * - Interactive bottom-right resize handle grabbed by the ghost's mini hand
 * - Breaking-the-4th-wall wink straight at the viewer after springing back
 *
 * Shared between the Era 20 WebGL2 canvas (`20-devtools.ts`) and the foreground
 * pass on `DevToolsOverlay` so the ghost floats cleanly over the right-side code panel
 * without ever being occluded by it.
 */
export function drawInspectedGhost(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  ghost: GhostState,
  choreo: ReturnType<typeof evaluateDevToolsChoreography>,
  guideLeft: number,
  guideRight: number,
  interaction: DevtoolsInteractionState,
  nowMs: number,
): void {
  const tr = evaluateDevtoolsTransients(interaction, nowMs);
  const theme = DEVTOOLS_COLOR_THEMES[interaction.colorThemeIndex] ?? DEVTOOLS_COLOR_THEMES[0];
  const opacityOverride = DEVTOOLS_OPACITY_PRESETS[interaction.opacityPresetIndex] ?? 0.92;
  const effStretchX = interaction.customScaleX ?? choreo.stretchScaleX;
  const effStretchY = interaction.customScaleY ?? choreo.stretchScaleY;
  const sx = ghost.scaleX * effStretchX;
  const sy = ghost.scaleY * effStretchY;
  const effWink = Math.max(choreo.audienceWink, tr.winkAmount);
  const handleActiveAmt = Math.max(
    choreo.handleHighlight,
    interaction.draggingHandle ? 1.0 : interaction.hoveredTarget === 'handle-se' ? 0.85 : 0,
  );
  const effGrab = Math.max(choreo.grabActive, interaction.draggingHandle ? 0.72 : 0);

  // Anchor top crown vertically so pulling bottom-right handle stretches ghost downward organically
  const anchorTopY = cy - r * 1.15;
  const stretchedCenterY = anchorTopY + r * 1.15 * sy;

  // Bounding box dimensions in viewport pixels
  const boxHalfW = r * 1.06 * sx;
  const boxTop = anchorTopY - r * 0.08;
  const boxBottom = anchorTopY + r * 2.26 * sy;
  const boxLeft = cx - boxHalfW;
  const boxRight = cx + boxHalfW;
  const boxW = boxRight - boxLeft;
  const boxH = boxBottom - boxTop;
  const displayW = Math.round(138 * effStretchX);
  const displayH = Math.round(156 * effStretchY);

  ctx.save();

  // 1. Full-viewport crosshair guide rays aligning box edges to the pixel rulers
  ctx.strokeStyle = 'rgba(82, 204, 240, 0.24)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.moveTo(guideLeft, boxTop);
  ctx.lineTo(guideRight, boxTop);
  ctx.moveTo(guideLeft, boxBottom);
  ctx.lineTo(guideRight, boxBottom);
  ctx.moveTo(boxLeft, 24);
  ctx.lineTo(boxLeft, 10000);
  ctx.moveTo(boxRight, 24);
  ctx.lineTo(boxRight, 10000);
  ctx.stroke();
  ctx.setLineDash([]);

  // 2. Outer CSS Margin Band (warm translucent amber) & Padding Band (translucent emerald)
  const marginPad = 18;
  if (interaction.showBoxModel) {
    ctx.fillStyle = 'rgba(217, 155, 82, 0.11)';
    ctx.fillRect(boxLeft - marginPad, boxTop - marginPad, boxW + marginPad * 2, boxH + marginPad * 2);
    ctx.strokeStyle = 'rgba(217, 155, 82, 0.36)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.strokeRect(boxLeft - marginPad, boxTop - marginPad, boxW + marginPad * 2, boxH + marginPad * 2);
    ctx.setLineDash([]);

    const padInset = 9;
    ctx.fillStyle = 'rgba(78, 201, 148, 0.12)';
    ctx.fillRect(boxLeft - padInset, boxTop - padInset, boxW + padInset * 2, boxH + padInset * 2);

    ctx.fillStyle = `rgba(82, 204, 240, ${0.08 + choreo.snapArrivalPulse * 0.18 + tr.flashPulse * 0.14})`;
    ctx.fillRect(boxLeft, boxTop, boxW, boxH);
  }

  // 3. The Translucent Luminous Little Ghost stretched inside its live CSS box
  ctx.save();
  ctx.translate(cx, stretchedCenterY);
  ctx.rotate(ghost.tilt * (1 - effGrab * 0.65));
  ctx.scale(sx, sy);
  ctx.globalAlpha = opacityOverride;

  if (!interaction.wireframeMode) {
    ctx.save();
    ctx.shadowColor = theme.glowRgba;
    ctx.shadowBlur = r * 0.4;
    traceGhostBodyPath(ctx, r, ghost);
    const grad = ctx.createRadialGradient(-r * 0.22, -r * 0.4, r * 0.08, 0, 0, r * 1.2);
    grad.addColorStop(0, theme.fillTop);
    grad.addColorStop(0.62, theme.fillMid);
    grad.addColorStop(1, theme.fillBot);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  } else {
    ctx.save();
    traceGhostBodyPath(ctx, r, ghost);
    ctx.clip();
    ctx.strokeStyle = theme.glowRgba;
    ctx.lineWidth = 1;
    for (let gxLine = -r * 1.4; gxLine <= r * 1.4; gxLine += 14) {
      ctx.beginPath();
      ctx.moveTo(gxLine, -r * 1.3);
      ctx.lineTo(gxLine, r * 1.3);
      ctx.stroke();
    }
    for (let gyLine = -r * 1.3; gyLine <= r * 1.3; gyLine += 14) {
      ctx.beginPath();
      ctx.moveTo(-r * 1.3, gyLine);
      ctx.lineTo(r * 1.3, gyLine);
      ctx.stroke();
    }
    ctx.restore();
  }

  traceGhostBodyPath(ctx, r, ghost);
  ctx.strokeStyle = theme.stroke;
  ctx.lineWidth = (interaction.wireframeMode ? 2.4 : 2.0) / Math.max(0.8, (sx + sy) * 0.5);
  if (interaction.wireframeMode) {
    ctx.setLineDash([5, 3]);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  // Expressive Face
  const faceLookX = effWink > 0.05 ? 0 : effGrab > 0.1 ? 0.55 : ghost.lookX;
  const faceLookY = effWink > 0.05 ? 0 : effGrab > 0.1 ? 0.55 : ghost.lookY;
  const gx = faceLookX * r * 0.13;
  const gy = faceLookY * r * 0.08 - r * 0.24;
  const eyeSep = r * 0.31;
  const eyeW = r * 0.125;
  const eyeH = r * 0.175;

  ctx.fillStyle = 'rgba(240, 128, 178, 0.28)';
  ctx.beginPath();
  ctx.ellipse(gx - eyeSep * 1.45, gy + r * 0.16, r * 0.14, r * 0.085, 0, 0, Math.PI * 2);
  ctx.ellipse(gx + eyeSep * 1.45, gy + r * 0.16, r * 0.14, r * 0.085, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawEye = (ex: number, ey: number, closeAmt: number) => {
    ctx.save();
    ctx.translate(ex, ey);
    if (closeAmt > 0.45) {
      ctx.strokeStyle = '#162130';
      ctx.lineWidth = Math.max(2.2, r * 0.068);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, eyeH * 0.24, eyeW * 1.15, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      ctx.scale(1, Math.max(0.2, 1 - closeAmt * 1.4));
      ctx.fillStyle = '#162130';
      ctx.beginPath();
      ctx.ellipse(0, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(-eyeW * 0.28, -eyeH * 0.34, eyeW * 0.34, eyeH * 0.28, -0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  drawEye(gx - eyeSep * 0.5 + r * 0.04, gy, ghost.blink);
  drawEye(
    gx + eyeSep * 0.5 + r * 0.04,
    gy,
    Math.max(ghost.blink, ghost.winkRight, effWink),
  );

  ctx.strokeStyle = interaction.wireframeMode ? theme.stroke : '#162130';
  ctx.lineWidth = Math.max(1.8, r * 0.048);
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (effWink > 0.15) {
    ctx.arc(gx + r * 0.04, gy + r * 0.18, r * 0.11, 0.1 * Math.PI, 0.9 * Math.PI);
  } else {
    ctx.moveTo(gx - r * 0.06, gy + r * 0.21);
    ctx.quadraticCurveTo(gx + r * 0.04, gy + r * 0.29, gx + r * 0.14, gy + r * 0.19);
  }
  ctx.stroke();

  const drawMiniMitten = (dx: number, dy: number, rot: number) => {
    ctx.save();
    ctx.translate(dx * r, dy * r);
    ctx.rotate(rot);
    const hr = r * 0.21;
    ctx.beginPath();
    ctx.moveTo(-hr * 0.9, 0);
    ctx.bezierCurveTo(-hr * 0.9, -hr * 0.85, hr * 0.95, -hr * 0.85, hr * 1.15, -hr * 0.1);
    ctx.bezierCurveTo(hr * 1.25, hr * 0.45, hr * 0.55, hr * 0.95, -hr * 0.15, hr * 0.78);
    ctx.bezierCurveTo(-hr * 0.7, hr * 0.68, -hr * 0.9, hr * 0.4, -hr * 0.9, 0);
    ctx.closePath();
    if (!interaction.wireframeMode) {
      ctx.fillStyle = theme.fillTop;
      ctx.fill();
    }
    ctx.strokeStyle = theme.stroke;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  };

  drawMiniMitten(ghost.leftHand.dx, ghost.leftHand.dy - effGrab * 0.18, ghost.leftHand.rotation);

  const handleLocalDx = 1.02;
  const handleLocalDy = 1.08;
  const rDx = ghost.rightHand.dx + (handleLocalDx - ghost.rightHand.dx) * effGrab;
  const rDy = ghost.rightHand.dy + (handleLocalDy - ghost.rightHand.dy) * effGrab;
  drawMiniMitten(rDx, rDy, ghost.rightHand.rotation + effGrab * 0.65);

  ctx.restore(); // end stretched ghost transform

  // 4. Cubic-Bézier Tangent Control Handles on the Ghost's Hem Curves
  const hemY = boxBottom - 16;
  const bezNodes: { x: number; y: number; h1x: number; h1y: number; h2x: number; h2y: number }[] = [
    { x: cx - boxHalfW * 0.52, y: hemY, h1x: cx - boxHalfW * 0.84, h1y: hemY + 14, h2x: cx - boxHalfW * 0.2, h2y: hemY - 14 },
    { x: cx + boxHalfW * 0.46, y: hemY - 4, h1x: cx + boxHalfW * 0.14, h1y: hemY + 12, h2x: cx + boxHalfW * 0.78, h2y: hemY - 16 },
  ];
  ctx.save();
  for (const n of bezNodes) {
    ctx.strokeStyle = 'rgba(240, 114, 182, 0.72)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(n.h1x, n.h1y);
    ctx.lineTo(n.h2x, n.h2y);
    ctx.stroke();

    for (const [hx, hy] of [
      [n.h1x, n.h1y],
      [n.h2x, n.h2y],
    ]) {
      ctx.fillStyle = '#151923';
      ctx.strokeStyle = '#F072B6';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(hx, hy, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#F072B6';
    ctx.beginPath();
    ctx.moveTo(n.x, n.y - 4.5);
    ctx.lineTo(n.x + 4.5, n.y);
    ctx.lineTo(n.x, n.y + 4.5);
    ctx.lineTo(n.x - 4.5, n.y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 5. Crisp Dashed CSS Content Box & 8 Resize Handles
  ctx.strokeStyle = theme.handle;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(boxLeft, boxTop, boxW, boxH);
  ctx.setLineDash([]);

  const handles: [number, number, boolean][] = [
    [boxLeft, boxTop, false],
    [cx, boxTop, false],
    [boxRight, boxTop, false],
    [boxLeft, (boxTop + boxBottom) * 0.5, false],
    [boxRight, (boxTop + boxBottom) * 0.5, false],
    [boxLeft, boxBottom, false],
    [cx, boxBottom, false],
    [boxRight, boxBottom, true],
  ];

  for (const [hx, hy, isBottomRight] of handles) {
    const active = isBottomRight && handleActiveAmt > 0.05;
    const sz = active ? 11 : 8;
    if (active) {
      ctx.save();
      ctx.fillStyle = theme.glowRgba;
      ctx.beginPath();
      ctx.arc(hx, hy, 14 + handleActiveAmt * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = active ? theme.handle : '#141923';
    ctx.strokeStyle = active ? '#FFFFFF' : theme.handle;
    ctx.lineWidth = 1.7;
    ctx.fillRect(hx - sz * 0.5, hy - sz * 0.5, sz, sz);
    ctx.strokeRect(hx - sz * 0.5, hy - sz * 0.5, sz, sz);
  }

  if (handleActiveAmt > 0.1) {
    ctx.save();
    ctx.translate(boxRight + 14, boxBottom + 14);
    ctx.globalAlpha = handleActiveAmt;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(6, 6);
    ctx.moveTo(-6, -6);
    ctx.lineTo(-1, -6);
    ctx.moveTo(-6, -6);
    ctx.lineTo(-6, -1);
    ctx.moveTo(6, 6);
    ctx.lineTo(1, 6);
    ctx.moveTo(6, 6);
    ctx.lineTo(6, 1);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Floating Inspector Element Dimension Tooltip Tag right above top-left corner
  const tagText = `<g.little-ghost>  ${displayW} × ${displayH}`;
  ctx.font = '600 11px "JetBrains Mono", monospace';
  const tagW = ctx.measureText(tagText).width + 18;
  const tagH = 22;
  const tagX = boxLeft;
  const tagY = boxTop - marginPad - tagH - 6;

  ctx.fillStyle = '#1D2534';
  ctx.strokeStyle = theme.handle;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(tagX, tagY, tagW, tagH, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = theme.stroke;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('<g.little-ghost>', tagX + 9, tagY + tagH * 0.5 + 0.5);
  const labelW = ctx.measureText('<g.little-ghost>  ').width;
  ctx.fillStyle = '#E6EEF8';
  ctx.fillText(`${displayW} × ${displayH}`, tagX + 9 + labelW, tagY + tagH * 0.5 + 0.5);

  ctx.restore();
}
