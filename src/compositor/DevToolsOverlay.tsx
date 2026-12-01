import { useLayoutEffect, useRef } from 'react';
import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';
import type { TimelineEvaluation } from '../timeline/timeline';
import { getGhostState } from '../rig/ghostRig';
import { evaluateDevToolsChoreography } from '../scenes/stage2Choreography';
import { drawInspectedGhost } from '../scenes/devtoolsGhostRenderer';
import {
  DEVTOOLS_COLOR_THEMES,
  DEVTOOLS_OPACITY_PRESETS,
  evaluateDevtoolsTransients,
  type DevtoolsInspectorTab,
  type DevtoolsInteractionState,
  type DevtoolsPanelAction,
} from '../scenes/devtoolsInteraction';

const DEVTOOLS_PANEL_INDEX = ERAS.findIndex((e) => e.slug === 'devtools');
const DEVTOOLS_ERA_NUMBER = DEVTOOLS_PANEL_INDEX + 1;
const DEVTOOLS_START_TIME = INTRO_DURATION + DEVTOOLS_PANEL_INDEX * ERA_DURATION;

interface DevToolsOverlayProps {
  timeline: TimelineEvaluation;
  devtoolsState: DevtoolsInteractionState;
  onPanelAction: (action: DevtoolsPanelAction) => void;
}

const TABS: readonly DevtoolsInspectorTab[] = ['Elements', 'Styles', 'Motion', 'Box'];

/**
 * Era 20: Live Original Browser Inspector Side Panel (HD Retina HTML/SVG Layer).
 * Synchronizes its left clip edge with `timeline.seamScreenX` across the 19->20 border
 * and lets users click live CSS properties, Box Model toggles, wink triggers, and reset controls
 * to manipulate the canvas Little Ghost in real time.
 */
export function DevToolsOverlay({
  timeline,
  devtoolsState,
  onPanelAction,
}: DevToolsOverlayProps) {
  const ghostCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const asideRef = useRef<HTMLElement | null>(null);

  const devtoolsVisible =
    (timeline.leftPanelIndex === DEVTOOLS_PANEL_INDEX ||
      timeline.rightPanelIndex === DEVTOOLS_PANEL_INDEX) &&
    timeline.outroVisibility < 0.92;

  const localTime = Math.max(0, timeline.clampedTime - DEVTOOLS_START_TIME);
  const ghost = getGhostState(timeline.clampedTime, timeline);
  const choreo = evaluateDevToolsChoreography(localTime, ghost.floatPhase);

  const isEnteringFromRight =
    timeline.rightPanelIndex === DEVTOOLS_PANEL_INDEX &&
    timeline.leftPanelIndex !== DEVTOOLS_PANEL_INDEX;
  const isExitingToLeft =
    timeline.leftPanelIndex === DEVTOOLS_PANEL_INDEX &&
    timeline.rightPanelIndex !== DEVTOOLS_PANEL_INDEX;
  const panelWidthPx = 304;
  const viewportW = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const viewportH = typeof window !== 'undefined' ? window.innerHeight : 900;
  const zoomedSeamPx = ((timeline.seamScreenX - 0.5) * timeline.cameraZoom + 0.5) * viewportW;
  const panelOffsetX = (DEVTOOLS_PANEL_INDEX + 0.5 - timeline.cameraX) * viewportW;
  const panelLeftPx = viewportW - panelWidthPx;

  const translateX = isExitingToLeft ? Math.min(0, panelOffsetX) : 0;
  const clipLeftPx = isEnteringFromRight
    ? Math.max(0, Math.min(panelWidthPx, zoomedSeamPx - panelLeftPx))
    : 0;
  const clipRightPx = isExitingToLeft
    ? Math.max(0, Math.min(panelWidthPx, viewportW + translateX - zoomedSeamPx))
    : 0;
  const drawerLeftPx = panelLeftPx + translateX;

  const hiddenByClip =
    !devtoolsVisible || clipLeftPx >= panelWidthPx - 1 || clipRightPx >= panelWidthPx - 1;

  // Render foreground Little Ghost + CSS Box Model over the code panel whenever the ghost overlaps it
  useLayoutEffect(() => {
    const canvas = ghostCanvasRef.current;
    const aside = asideRef.current;
    if (!canvas || !aside || hiddenByClip) return;

    const panelH = Math.max(1, aside.clientHeight || Math.max(200, viewportH - 106));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(panelWidthPx * dpr);
    const targetH = Math.round(panelH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, targetW, targetH);

    if (!ghost.visibleInCorridor) return;

    const ghostR = Math.max(46, Math.min(72, Math.min(viewportW, viewportH) * 0.076));
    const ghostX = ghost.screenX * viewportW;
    const ghostY = ghost.screenY * viewportH;
    if (ghostX + ghostR * 2.6 < drawerLeftPx) {
      return;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(-drawerLeftPx, 0);
    if (Math.abs(timeline.cameraZoom - 1) > 0.0005) {
      ctx.translate(viewportW * 0.5, viewportH * 0.5);
      ctx.scale(timeline.cameraZoom, timeline.cameraZoom);
      ctx.translate(-viewportW * 0.5, -viewportH * 0.5);
    }

    const inspectorWidth = Math.min(312, Math.max(250, viewportW * 0.215));
    const viewportRight = Math.max(viewportW * 0.68, viewportW - inspectorWidth);
    const nowMs = typeof performance !== 'undefined' ? performance.now() : 0;

    drawInspectedGhost(
      ctx,
      ghostX,
      ghostY,
      ghostR,
      ghost,
      choreo,
      panelOffsetX + 24,
      panelOffsetX + viewportRight,
      devtoolsState,
      nowMs,
    );
    ctx.restore();
  });

  if (hiddenByClip) {
    return null;
  }

  const opacity = Math.max(0, 1 - timeline.outroVisibility * 1.45);
  const effScaleX = devtoolsState.customScaleX ?? choreo.stretchScaleX;
  const effScaleY = devtoolsState.customScaleY ?? choreo.stretchScaleY;
  const boxW = Math.round(138 * effScaleX);
  const boxH = Math.round(156 * effScaleY);
  const theme = DEVTOOLS_COLOR_THEMES[devtoolsState.colorThemeIndex] ?? DEVTOOLS_COLOR_THEMES[0];
  const opacityVal = DEVTOOLS_OPACITY_PRESETS[devtoolsState.opacityPresetIndex] ?? 0.92;

  const nowMs = typeof performance !== 'undefined' ? performance.now() : 0;
  const devtoolsTransients = evaluateDevtoolsTransients(devtoolsState, nowMs);
  const effWink = Math.max(choreo.audienceWink, devtoolsTransients.winkAmount);
  const isStretching = choreo.grabActive > 0.08 || devtoolsState.draggingHandle;
  const isWinking = effWink > 0.1;
  const hasCustomOverrides =
    devtoolsState.customScaleX !== null ||
    devtoolsState.customScaleY !== null ||
    devtoolsState.colorThemeIndex !== 0 ||
    devtoolsState.opacityPresetIndex !== 0 ||
    devtoolsState.wireframeMode ||
    !devtoolsState.showBoxModel;

  const isClickable = opacity > 0.25 && clipLeftPx < panelWidthPx * 0.5 && clipRightPx < panelWidthPx * 0.5;

  return (
    <aside
      ref={asideRef}
      data-testid="devtools-inspector-panel"
      aria-label="Live Element Inspector"
      style={{
        opacity,
        transform: translateX !== 0 ? `translate3d(${translateX}px, 0, 0)` : undefined,
        clipPath: `inset(0px ${clipRightPx}px 0px ${clipLeftPx}px)`,
      }}
      className={`fixed top-0 right-0 bottom-[106px] z-10 w-[304px] ${
        isClickable ? 'pointer-events-auto' : 'pointer-events-none'
      } select-none bg-[#151923] border-l border-[#2B3446] text-[#DCE6F5] font-mono text-[11px] flex flex-col overflow-hidden`}
    >
      {/* Foreground ghost pass so the ghost floats visibly in front of the code drawer without occlusion */}
      <canvas
        ref={ghostCanvasRef}
        data-testid="devtools-ghost-overlay"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full z-20"
      />
      {/* Inspector Header Tabs */}
      <div className="flex items-center justify-between px-3 h-9 border-b border-[#252D3D] bg-[#191F2C]">
        <div className="flex items-center gap-2.5 text-[11px]">
          {TABS.map((tab) => {
            const active = devtoolsState.activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => onPanelAction({ type: 'set-tab', tab })}
                className={`py-2 cursor-pointer transition-colors ${
                  active
                    ? 'text-[#6BD8F7] border-b-2 border-[#52CCF0] font-medium'
                    : 'text-[#7887A1] hover:text-[#B8CBE4]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
        {hasCustomOverrides ? (
          <button
            type="button"
            onClick={() => onPanelAction({ type: 'reset' })}
            aria-label="Reset inspector overrides"
            className="text-[10px] px-1.5 py-0.5 rounded bg-[#233046] hover:bg-[#2F415E] text-[#8CE2FF] cursor-pointer transition-colors"
          >
            RESET
          </button>
        ) : (
          <span className="text-[10px] text-[#6E7E98] tracking-wider">INSPECTOR</span>
        )}
      </div>

      {/* Live DOM Tree Section */}
      <div
        className={`px-3 py-2.5 border-b border-[#232B3B] leading-[1.68] transition-colors ${
          devtoolsState.activeTab === 'Elements' ? 'bg-[#171E2B]/60' : ''
        }`}
      >
        <div className="flex items-center justify-between text-[#6F7E99] text-[10px] uppercase tracking-wider mb-1">
          <span>DOM Tree · Stage Layer</span>
          <button
            type="button"
            onClick={() => onPanelAction({ type: 'trigger-wink' })}
            aria-label="Trigger ghost wink"
            className="text-[9.5px] normal-case px-1.5 py-0.5 rounded bg-[#1E2B3D] hover:bg-[#2A3D56] text-[#7BE4B2] cursor-pointer transition-colors"
          >
            wink()
          </button>
        </div>
        <div className="text-[#8595B2]">&lt;svg id=&quot;corridor-stage&quot; viewBox=&quot;0 0 1440 900&quot;&gt;</div>
        <div className="pl-3 text-[#8595B2]">
          &lt;g class=&quot;era-frame&quot; data-era=&quot;{DEVTOOLS_ERA_NUMBER}&quot;&gt;
        </div>
        <div className="pl-5 -mx-1 px-1.5 py-0.5 rounded bg-[#23354C] border-l-2 border-[#52CCF0] text-[#E9F5FF]">
          <span className="text-[#7CD8F8]">&lt;g</span>{' '}
          <span className="text-[#A8C9F5]">class</span>=
          <span className="text-[#F0C87B]">&quot;little-ghost&quot;</span>
          {isStretching && (
            <>
              {' '}
              <span className="text-[#A8C9F5]">data-drag</span>=
              <span className="text-[#F072B6]">&quot;resize-se&quot;</span>
            </>
          )}
          {isWinking && (
            <>
              {' '}
              <span className="text-[#A8C9F5]">data-mood</span>=
              <span className="text-[#7BE4B2]">&quot;wink&quot;</span>
            </>
          )}
          <span className="text-[#7CD8F8]">&gt;</span>
        </div>
        <div className="pl-8 text-[#93A4C2]">
          &lt;path class=&quot;hem-bezier&quot; lobes=&quot;4&quot; /&gt;
        </div>
        <div className="pl-8 text-[#93A4C2]">
          &lt;g class=&quot;bean-eyes&quot; wink=&quot;{effWink.toFixed(2)}&quot; /&gt;
        </div>
        <div className="pl-6 text-[#7CD8F8]">&lt;/g&gt;</div>
        <div className="pl-3 text-[#8595B2]">&lt;/g&gt;</div>
        <div className="text-[#8595B2]">&lt;/svg&gt;</div>
      </div>

      {/* Live-Ticking Interactive CSS Rules */}
      <div
        className={`px-3 py-2.5 border-b border-[#232B3B] leading-[1.78] transition-colors ${
          devtoolsState.activeTab === 'Styles' ? 'bg-[#171E2B]/60' : ''
        }`}
      >
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#6F7E99] mb-1">
          <span>Computed Styles</span>
          <span className={isStretching ? 'text-[#F072B6]' : 'text-[#52CCF0]'}>
            {isStretching ? 'RESIZING' : 'CLICK TO EDIT'}
          </span>
        </div>

        <div className="text-[#7CD8F8]">
          .little-ghost <span className="text-[#7E8EA8]">{'{'}</span>
        </div>
        <div className="pl-3 flex flex-wrap items-center gap-1">
          <span className="text-[#9AB9E8]">transform</span>:
          <span className="text-[#F2CE82]">
            translateY({choreo.translateYPx.toFixed(1)}px)
          </span>
          <button
            type="button"
            onClick={() => onPanelAction({ type: 'cycle-scale' })}
            aria-label="Edit ghost scaleY"
            className="px-1 rounded bg-[#232F42] hover:bg-[#2E405C] text-[#F072B6] underline decoration-dotted cursor-pointer transition-colors"
          >
            scaleY({effScaleY.toFixed(2)})
          </button>
          <span className="text-[#7E8EA8]">;</span>
        </div>
        <div className="pl-3 flex items-center gap-1">
          <span className="text-[#9AB9E8]">color</span>:
          <button
            type="button"
            onClick={() => onPanelAction({ type: 'cycle-color' })}
            aria-label="Edit ghost color theme"
            className="inline-flex items-center gap-1.5 px-1 rounded bg-[#232F42] hover:bg-[#2E405C] text-[#DCE6F5] underline decoration-dotted cursor-pointer transition-colors"
          >
            <span
              className="inline-block w-2.5 h-2.5 rounded-sm border border-white/40"
              style={{ backgroundColor: theme.stroke }}
            />
            <span>{theme.label}</span>
          </button>
          <span className="text-[#7E8EA8]">;</span>
        </div>
        <div className="pl-3 flex items-center gap-1">
          <span className="text-[#9AB9E8]">opacity</span>:
          <button
            type="button"
            onClick={() => onPanelAction({ type: 'cycle-opacity' })}
            aria-label="Edit ghost opacity"
            className="px-1 rounded bg-[#232F42] hover:bg-[#2E405C] text-[#7CE5B5] underline decoration-dotted cursor-pointer transition-colors"
          >
            {opacityVal.toFixed(2)}
          </button>
          <span className="text-[#7E8EA8]">;</span>
        </div>
        <div className="pl-3 flex items-center gap-1">
          <span className="text-[#9AB9E8]">outline</span>:
          <button
            type="button"
            onClick={() => onPanelAction({ type: 'toggle-wireframe' })}
            aria-label="Toggle wireframe mode"
            className="px-1 rounded bg-[#232F42] hover:bg-[#2E405C] text-[#DCE6F5] underline decoration-dotted cursor-pointer transition-colors"
          >
            {devtoolsState.wireframeMode ? '1px dashed wireframe' : '2px solid vector'}
          </button>
          <span className="text-[#7E8EA8]">;</span>
        </div>
        <div className="pl-3">
          <span className="text-[#9AB9E8]">size</span>:{' '}
          <span className={isStretching ? 'text-[#F072B6] font-semibold' : 'text-[#7CE5B5]'}>
            {boxW}px × {boxH}px
          </span>
          ;
        </div>
        <div className="text-[#7E8EA8]">{'}'}</div>
      </div>

      {/* Live Interactive CSS Box Model Diagram */}
      <div
        className={`px-3 py-2.5 border-b border-[#232B3B] transition-colors ${
          devtoolsState.activeTab === 'Box' ? 'bg-[#171E2B]/60' : ''
        }`}
      >
        <div className="flex items-center justify-between text-[#6F7E99] text-[10px] uppercase tracking-wider mb-2">
          <span>Box Model</span>
          <button
            type="button"
            onClick={() => onPanelAction({ type: 'toggle-box-model' })}
            aria-label="Toggle box model guides"
            className="text-[9.5px] normal-case px-1.5 py-0.5 rounded bg-[#1E2B3D] hover:bg-[#2A3D56] text-[#9AC8E8] cursor-pointer transition-colors"
          >
            {devtoolsState.showBoxModel ? 'guides: on' : 'guides: off'}
          </button>
        </div>
        <button
          type="button"
          onClick={() => onPanelAction({ type: 'toggle-box-model' })}
          aria-label="Toggle stage box model overlay"
          className={`w-full text-center border border-dashed border-[#D99B52]/65 bg-[#D99B52]/10 p-2 cursor-pointer transition-opacity ${
            devtoolsState.showBoxModel ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <div className="text-[9px] text-[#E5B475] -mt-1 mb-1">margin · 18</div>
          <div className="border border-[#4EC994]/65 bg-[#4EC994]/12 p-2">
            <div className="text-[9px] text-[#7BE4B2] -mt-1 mb-1">padding · 9</div>
            <div className="border border-[#52CCF0] bg-[#52CCF0]/18 py-1.5 px-2 text-[#EAF7FF] font-semibold text-[11px]">
              {boxW} × {boxH}
            </div>
          </div>
        </button>
      </div>

      {/* Spring Timing Curve Preview */}
      <div
        className={`px-3 py-2.5 flex-1 flex flex-col justify-between transition-colors ${
          devtoolsState.activeTab === 'Motion' ? 'bg-[#171E2B]/60' : ''
        }`}
      >
        <div>
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#6F7E99] mb-1.5">
            <span>Hem Curve</span>
            <span className="text-[#F072B6]">cubic-bezier</span>
          </div>
          <svg viewBox="0 0 240 54" className="w-full h-[54px] bg-[#11151E] rounded border border-[#242D3F]">
            <path
              d="M 16 42 C 62 42, 74 6, 128 16 C 176 24, 194 42, 224 14"
              fill="none"
              stroke={theme.stroke}
              strokeWidth="1.8"
            />
            <line x1="16" y1="42" x2="66" y2="42" stroke="#F072B6" strokeWidth="1.1" strokeDasharray="3 2" />
            <line x1="224" y1="14" x2="178" y2="38" stroke="#F072B6" strokeWidth="1.1" strokeDasharray="3 2" />
            <circle cx="66" cy="42" r="3" fill="#151923" stroke="#F072B6" strokeWidth="1.5" />
            <circle cx="178" cy="38" r="3" fill="#151923" stroke="#F072B6" strokeWidth="1.5" />
            <circle cx="16" cy="42" r="2.8" fill={theme.stroke} />
            <circle cx="224" cy="14" r="2.8" fill={theme.stroke} />
          </svg>
        </div>

        <div className="flex items-center justify-between text-[10px] text-[#6E7E98] pt-2 border-t border-[#212938]">
          <span>node: #ghost-{DEVTOOLS_ERA_NUMBER}</span>
          <span>scaleY: {effScaleY.toFixed(2)}</span>
        </div>
      </div>
    </aside>
  );
}
