import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateDevToolsChoreography } from './stage2Choreography';
import { drawInspectedGhost } from './devtoolsGhostRenderer';
import {
  createInitialDevtoolsState,
  type DevtoolsInteractionState,
} from './devtoolsInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const DEFAULT_DEVTOOLS_INTERACTION = createInitialDevtoolsState();
const era = ERAS.find((e) => e.slug === 'devtools')!;

/**
 * Draws the crisp top & left pixel rulers and subtle layout grid of the original
 * dark Browser Inspector viewport.
 */
function drawViewportRulers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  viewportRight: number,
): void {
  const rulerSize = 24;

  // Subtle architectural grid lines
  ctx.save();
  ctx.strokeStyle = 'rgba(136, 180, 226, 0.10)';
  ctx.lineWidth = 1;
  for (let x = rulerSize + 40; x < viewportRight; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, rulerSize);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = rulerSize + 40; y < h; y += 40) {
    ctx.beginPath();
    ctx.moveTo(rulerSize, y + 0.5);
    ctx.lineTo(viewportRight, y + 0.5);
    ctx.stroke();
  }

  // Ruler backgrounds
  ctx.fillStyle = '#202635';
  ctx.fillRect(0, 0, viewportRight, rulerSize);
  ctx.fillRect(0, 0, rulerSize, h);

  // Ruler borders
  ctx.strokeStyle = '#364158';
  ctx.beginPath();
  ctx.moveTo(0, rulerSize + 0.5);
  ctx.lineTo(viewportRight, rulerSize + 0.5);
  ctx.moveTo(rulerSize + 0.5, 0);
  ctx.lineTo(rulerSize + 0.5, h);
  ctx.stroke();

  // Horizontal pixel ticks & numbers
  ctx.fillStyle = '#9AA9C2';
  ctx.strokeStyle = '#4B5874';
  ctx.font = '500 9.5px "JetBrains Mono", monospace';
  ctx.textBaseline = 'top';
  for (let px = 0; px < viewportRight - rulerSize; px += 20) {
    const x = rulerSize + px + 0.5;
    const major = px % 100 === 0;
    const mid = px % 50 === 0;
    const tickH = major ? 11 : mid ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(x, rulerSize - tickH);
    ctx.lineTo(x, rulerSize);
    ctx.stroke();
    if (major && px > 0) {
      ctx.fillText(String(px), x + 4, 4);
    }
  }

  // Vertical pixel ticks & numbers
  for (let py = 0; py < h - rulerSize; py += 20) {
    const y = rulerSize + py + 0.5;
    const major = py % 100 === 0;
    const mid = py % 50 === 0;
    const tickW = major ? 11 : mid ? 7 : 4;
    ctx.beginPath();
    ctx.moveTo(rulerSize - tickW, y);
    ctx.lineTo(rulerSize, y);
    ctx.stroke();
    if (major && py > 0 && py < h - 130) {
      ctx.save();
      ctx.translate(4, y + 4);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'right';
      ctx.fillText(String(py), 0, 0);
      ctx.restore();
    }
  }

  // Corner origin badge
  ctx.fillStyle = '#222938';
  ctx.fillRect(0, 0, rulerSize, rulerSize);
  ctx.fillStyle = '#52CCF0';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('px', rulerSize * 0.5, rulerSize * 0.5 + 0.5);

  ctx.restore();
}

function drawCanvasInspectorSidebar(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  viewportRight: number,
  choreo: ReturnType<typeof evaluateDevToolsChoreography>,
): void {
  const sidebarW = w - viewportRight;
  if (sidebarW < 40) return;

  ctx.save();
  ctx.fillStyle = '#151923';
  ctx.fillRect(viewportRight, 0, sidebarW, h);

  // Header tab bar
  ctx.fillStyle = '#191F2C';
  ctx.fillRect(viewportRight, 0, sidebarW, 34);
  ctx.strokeStyle = '#252D3D';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(viewportRight, 34.5);
  ctx.lineTo(w, 34.5);
  ctx.stroke();

  ctx.font = '600 10.5px "JetBrains Mono", monospace';
  ctx.fillStyle = '#6BD8F7';
  ctx.textBaseline = 'middle';
  ctx.fillText('Elements', viewportRight + 12, 17);
  ctx.fillStyle = '#7887A1';
  ctx.fillText('Styles   Motion', viewportRight + 74, 17);
  ctx.fillStyle = '#52CCF0';
  ctx.fillRect(viewportRight + 12, 32, 52, 2);

  // DOM Tree summary lines
  let y = 52;
  ctx.font = '500 10px "JetBrains Mono", monospace';
  ctx.fillStyle = '#6F7E99';
  ctx.fillText('DOM TREE · STAGE', viewportRight + 12, y);
  y += 18;
  ctx.fillStyle = '#8595B2';
  ctx.fillText('<svg id="corridor-stage">', viewportRight + 12, y);
  y += 17;
  ctx.fillText('  <g class="era-frame">', viewportRight + 12, y);
  y += 18;

  // Highlighted active node row
  ctx.fillStyle = '#23354C';
  ctx.fillRect(viewportRight + 10, y - 9, sidebarW - 20, 18);
  ctx.fillStyle = '#52CCF0';
  ctx.fillRect(viewportRight + 10, y - 9, 2, 18);
  ctx.fillStyle = '#E9F5FF';
  ctx.fillText('    <g class="little-ghost">', viewportRight + 12, y);
  y += 18;
  ctx.fillStyle = '#93A4C2';
  ctx.fillText('      <path class="hem-bezier"/>', viewportRight + 12, y);

  // Computed Styles summary
  y += 30;
  ctx.strokeStyle = '#232B3B';
  ctx.beginPath();
  ctx.moveTo(viewportRight, y - 14);
  ctx.lineTo(w, y - 14);
  ctx.stroke();

  ctx.fillStyle = '#6F7E99';
  ctx.fillText('COMPUTED STYLES', viewportRight + 12, y);
  y += 18;
  ctx.fillStyle = '#7CD8F8';
  ctx.fillText('.little-ghost {', viewportRight + 12, y);
  y += 17;
  ctx.fillStyle = '#F2CE82';
  ctx.fillText(`  scaleY: ${choreo.stretchScaleY.toFixed(2)};`, viewportRight + 12, y);
  y += 17;
  ctx.fillStyle = '#7CE5B5';
  ctx.fillText(`  size: ${choreo.boxWidthPx} × ${choreo.boxHeightPx};`, viewportRight + 12, y);
  y += 17;
  ctx.fillStyle = '#7E8EA8';
  ctx.fillText('}', viewportRight + 12, y);

  // Mini Box Model diagram
  y += 28;
  const bmX = viewportRight + 16;
  const bmW = sidebarW - 32;
  ctx.fillStyle = 'rgba(217, 155, 82, 0.12)';
  ctx.strokeStyle = 'rgba(217, 155, 82, 0.65)';
  ctx.setLineDash([3, 2]);
  ctx.fillRect(bmX, y, bmW, 74);
  ctx.strokeRect(bmX, y, bmW, 74);
  ctx.setLineDash([]);

  ctx.fillStyle = 'rgba(78, 201, 148, 0.14)';
  ctx.strokeStyle = 'rgba(78, 201, 148, 0.65)';
  ctx.fillRect(bmX + 14, y + 14, bmW - 28, 46);
  ctx.strokeRect(bmX + 14, y + 14, bmW - 28, 46);

  ctx.fillStyle = 'rgba(82, 204, 240, 0.2)';
  ctx.strokeStyle = '#52CCF0';
  ctx.fillRect(bmX + 28, y + 25, bmW - 56, 24);
  ctx.strokeRect(bmX + 28, y + 25, bmW - 56, 24);

  ctx.fillStyle = '#EAF7FF';
  ctx.textAlign = 'center';
  ctx.fillText(`${choreo.boxWidthPx} × ${choreo.boxHeightPx}`, bmX + bmW * 0.5, y + 37);

  // Left divider seam
  ctx.strokeStyle = '#2A3346';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(viewportRight + 0.5, 0);
  ctx.lineTo(viewportRight + 0.5, h);
  ctx.stroke();

  ctx.restore();
}

export function createDevtoolsScene(): SceneModule {
  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, devtoolsInteraction } = renderCtx;
      const interaction = devtoolsInteraction?.state ?? DEFAULT_DEVTOOLS_INTERACTION;
      const nowMs = devtoolsInteraction?.nowMs ?? 0;
      const choreo = evaluateDevToolsChoreography(eraLocalTime, ghost.floatPhase);

      // Reserve right 304px for the live HD HTML Inspector Drawer Overlay
      const inspectorWidth = Math.min(312, Math.max(250, w * 0.215));
      const viewportRight = Math.max(w * 0.68, w - inspectorWidth);

      // 1. Clean Dark Slate Inspector Viewport Background
      const bg = ctx.createRadialGradient(
        viewportRight * 0.5,
        h * 0.48,
        24,
        viewportRight * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72,
      );
      bg.addColorStop(0, '#1F2636');
      bg.addColorStop(1, '#141925');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Right docked sidebar backing + miniature Inspector layout (translates smoothly with panelOffsetX)
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawCanvasInspectorSidebar(ctx, w, h, viewportRight, choreo);
      drawViewportRulers(ctx, w, h, viewportRight);
      ctx.restore();

      // 3. Subtle arrival vector-snap glow pulse completing the 19->20 particle-to-CSS transition
      if (choreo.snapArrivalPulse > 0.02) {
        ctx.save();
        const pulse = ctx.createRadialGradient(
          ghost.screenX * w,
          ghost.screenY * h,
          10,
          ghost.screenX * w,
          ghost.screenY * h,
          260,
        );
        pulse.addColorStop(0, `rgba(82, 204, 240, ${0.26 * choreo.snapArrivalPulse})`);
        pulse.addColorStop(1, 'rgba(82, 204, 240, 0)');
        ctx.fillStyle = pulse;
        ctx.fillRect(0, 0, viewportRight + panelOffsetX, h);
        ctx.restore();
      }

      // 4. Hero Little Ghost + Live CSS Box Model & Interactive Resize Handle (floats freely over code area)
      if (ghost.visibleInCorridor) {
        const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.076));
        const ghostX = ghost.screenX * w;
        const ghostY = ghost.screenY * h;

        drawInspectedGhost(
          ctx,
          ghostX,
          ghostY,
          ghostR,
          ghost,
          choreo,
          panelOffsetX + 24,
          panelOffsetX + viewportRight,
          interaction,
          nowMs,
        );
      }

      // 5. Corner Postage Stamp Card (offset cleanly below top & left 24px rulers!)
      ctx.save();
      ctx.translate(panelOffsetX + 22, 20);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    dispose() {},
  };
}
