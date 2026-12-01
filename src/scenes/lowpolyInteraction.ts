import { clamp } from '../timeline/timeline';

export type LowpolyShadingMode = 'shaded' | 'wireframe' | 'normals';

export interface LowpolyRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface LowpolyHudLayout {
  modeButtons: Array<{ mode: LowpolyShadingMode; label: string; rect: LowpolyRect }>;
  teapotZone: LowpolyRect;
  specimenZone: LowpolyRect;
  topViewRect: LowpolyRect;
}

export interface LowpolyInteractionState {
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  shadingMode: LowpolyShadingMode;
  hoveredMode: LowpolyShadingMode | null;
  hoveredTarget: 'teapot' | 'specimen' | 'mode' | null;
  specimenHighlightIndex: number;
  steamBurstAtMs: number;
  lidBounceAtMs: number;
  cagePulseAtMs: number;
}

export const LOWPOLY_SHADING_MODES: ReadonlyArray<{ mode: LowpolyShadingMode; label: string }> = [
  { mode: 'shaded', label: 'GOURAUD' },
  { mode: 'wireframe', label: 'WIRE' },
  { mode: 'normals', label: 'NORMAL' },
];

export function computeLowpolyHudLayout(w: number, h: number): LowpolyHudLayout {
  const btnW = 66;
  const btnH = 22;
  const gap = 6;
  const totalW = LOWPOLY_SHADING_MODES.length * btnW + (LOWPOLY_SHADING_MODES.length - 1) * gap;
  const startX = Math.max(360, w - 28 - totalW);
  const startY = 26;

  const modeButtons = LOWPOLY_SHADING_MODES.map((item, idx) => ({
    mode: item.mode,
    label: item.label,
    rect: {
      x: startX + idx * (btnW + gap),
      y: startY,
      w: btnW,
      h: btnH,
    },
  }));

  const teapotZone: LowpolyRect = {
    x: w * 0.56,
    y: h * 0.34,
    w: w * 0.28,
    h: h * 0.38,
  };

  const specimenZone: LowpolyRect = {
    x: w * 0.14,
    y: h * 0.29,
    w: w * 0.24,
    h: h * 0.28,
  };

  // Placed cleanly in the bottom-right corner above ControlBar
  const topViewW = 128;
  const topViewH = 84;
  const topViewRect: LowpolyRect = {
    x: w - topViewW - 26,
    y: Math.max(140, h - 216),
    w: topViewW,
    h: topViewH,
  };

  return {
    modeButtons,
    teapotZone,
    specimenZone,
    topViewRect,
  };
}

export function pointInLowpolyRect(px: number, py: number, rect: LowpolyRect): boolean {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function createInitialLowpolyState(): LowpolyInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    shadingMode: 'shaded',
    hoveredMode: null,
    hoveredTarget: null,
    specimenHighlightIndex: 0,
    steamBurstAtMs: -10000,
    lidBounceAtMs: -10000,
    cagePulseAtMs: -10000,
  };
}

export function updateLowpolyPointer(
  state: LowpolyInteractionState,
  nx: number,
  ny: number,
  active: boolean,
  width: number,
  height: number,
  panelOffsetNormX = 0,
): LowpolyInteractionState {
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  if (!active || width <= 0 || height <= 0) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: false,
      hoveredMode: null,
      hoveredTarget: null,
    };
  }

  const px = (cx - panelOffsetNormX) * width;
  const py = cy * height;
  const layout = computeLowpolyHudLayout(width, height);

  for (const btn of layout.modeButtons) {
    if (pointInLowpolyRect(px, py, btn.rect)) {
      return {
        ...state,
        pointerX: cx,
        pointerY: cy,
        pointerActive: true,
        hoveredMode: btn.mode,
        hoveredTarget: 'mode',
      };
    }
  }

  if (pointInLowpolyRect(px, py, layout.teapotZone)) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: true,
      hoveredMode: null,
      hoveredTarget: 'teapot',
    };
  }

  if (pointInLowpolyRect(px, py, layout.specimenZone)) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: true,
      hoveredMode: null,
      hoveredTarget: 'specimen',
    };
  }

  return {
    ...state,
    pointerX: cx,
    pointerY: cy,
    pointerActive: true,
    hoveredMode: null,
    hoveredTarget: null,
  };
}

export type LowpolyClickActionKind = 'mode-change' | 'teapot-burst' | 'specimen-cycle' | 'ignored';

export function recordLowpolyClick(
  state: LowpolyInteractionState,
  nx: number,
  ny: number,
  width: number,
  height: number,
  nowMs: number,
  panelOffsetNormX = 0,
): { nextState: LowpolyInteractionState; kind: LowpolyClickActionKind } {
  if (width <= 0 || height <= 0) {
    return { nextState: state, kind: 'ignored' };
  }

  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  const px = (cx - panelOffsetNormX) * width;
  const py = cy * height;
  const layout = computeLowpolyHudLayout(width, height);

  for (const btn of layout.modeButtons) {
    if (pointInLowpolyRect(px, py, btn.rect)) {
      return {
        nextState: {
          ...state,
          shadingMode: btn.mode,
          cagePulseAtMs: nowMs,
        },
        kind: 'mode-change',
      };
    }
  }

  if (pointInLowpolyRect(px, py, layout.teapotZone)) {
    return {
      nextState: {
        ...state,
        steamBurstAtMs: nowMs,
        lidBounceAtMs: nowMs,
        cagePulseAtMs: nowMs,
      },
      kind: 'teapot-burst',
    };
  }

  if (pointInLowpolyRect(px, py, layout.specimenZone)) {
    return {
      nextState: {
        ...state,
        specimenHighlightIndex: (state.specimenHighlightIndex + 1) % 3,
        cagePulseAtMs: nowMs,
      },
      kind: 'specimen-cycle',
    };
  }

  return { nextState: state, kind: 'ignored' };
}

export function computeLowpolyCameraOffset(state: LowpolyInteractionState): {
  yawOffset: number;
  pitchOffset: number;
} {
  if (!state.pointerActive) {
    return { yawOffset: 0, pitchOffset: 0 };
  }
  const dx = clamp((state.pointerX - 0.5) * 2, -1, 1);
  const dy = clamp((state.pointerY - 0.5) * 2, -1, 1);
  return {
    yawOffset: dx * 0.28,
    pitchOffset: -dy * 0.14,
  };
}

export function evaluateLowpolyTransientBoost(
  state: LowpolyInteractionState,
  nowMs: number,
): { steamBoost: number; lidBounce: number; cagePulse: number } {
  const decay = (ts: number, durMs: number) => {
    if (ts < 0 || nowMs < ts) return 0;
    const u = (nowMs - ts) / durMs;
    if (u >= 1) return 0;
    return Math.sin((1 - u) * Math.PI * 0.5);
  };

  const lidAge = state.lidBounceAtMs >= 0 && nowMs >= state.lidBounceAtMs
    ? (nowMs - state.lidBounceAtMs) / 950
    : 1;
  const lidBounce =
    lidAge < 1
      ? Math.max(0, Math.sin(lidAge * Math.PI) * (0.85 + 0.25 * Math.sin(lidAge * Math.PI * 3)))
      : 0;

  return {
    steamBoost: decay(state.steamBurstAtMs, 1500),
    lidBounce,
    cagePulse: decay(state.cagePulseAtMs, 800),
  };
}

export function hasActiveLowpolyTransient(
  state: LowpolyInteractionState,
  nowMs: number,
  windowMs = 1550,
): boolean {
  const checks = [state.steamBurstAtMs, state.lidBounceAtMs, state.cagePulseAtMs];
  return checks.some((ts) => ts >= 0 && nowMs >= ts && nowMs - ts < windowMs);
}
