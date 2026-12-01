import { clamp } from '../timeline/timeline';

export type DevtoolsInspectorTab = 'Elements' | 'Styles' | 'Motion' | 'Box';

export interface DevtoolsColorTheme {
  id: 'cyan' | 'rose' | 'mint' | 'amber';
  label: string;
  stroke: string;
  glowRgba: string;
  fillTop: string;
  fillMid: string;
  fillBot: string;
  handle: string;
}

export const DEVTOOLS_COLOR_THEMES: readonly DevtoolsColorTheme[] = [
  {
    id: 'cyan',
    label: '#6BD8F7',
    stroke: '#6BD8F7',
    glowRgba: 'rgba(82, 204, 240, 0.42)',
    fillTop: 'rgba(246, 252, 255, 0.96)',
    fillMid: 'rgba(210, 238, 252, 0.88)',
    fillBot: 'rgba(146, 212, 244, 0.78)',
    handle: '#52CCF0',
  },
  {
    id: 'rose',
    label: '#F472B6',
    stroke: '#F472B6',
    glowRgba: 'rgba(244, 114, 182, 0.44)',
    fillTop: 'rgba(255, 245, 250, 0.96)',
    fillMid: 'rgba(252, 214, 234, 0.88)',
    fillBot: 'rgba(244, 152, 198, 0.78)',
    handle: '#F472B6',
  },
  {
    id: 'mint',
    label: '#4ADE80',
    stroke: '#4ADE80',
    glowRgba: 'rgba(74, 222, 128, 0.42)',
    fillTop: 'rgba(244, 255, 248, 0.96)',
    fillMid: 'rgba(202, 246, 220, 0.88)',
    fillBot: 'rgba(132, 224, 174, 0.78)',
    handle: '#4ADE80',
  },
  {
    id: 'amber',
    label: '#FBBF24',
    stroke: '#FBBF24',
    glowRgba: 'rgba(251, 191, 36, 0.44)',
    fillTop: 'rgba(255, 251, 238, 0.96)',
    fillMid: 'rgba(254, 234, 184, 0.88)',
    fillBot: 'rgba(246, 200, 108, 0.78)',
    handle: '#FBBF24',
  },
];

export const DEVTOOLS_OPACITY_PRESETS: readonly number[] = [0.92, 0.62, 1.0, 0.38];
export const DEVTOOLS_SCALE_PRESETS: readonly (number | null)[] = [null, 1.32, 0.80, 1.52];

export type DevtoolsHoverTarget = 'handle-se' | 'ghost-body' | null;

export interface DevtoolsInteractionState {
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  hoveredTarget: DevtoolsHoverTarget;
  draggingHandle: boolean;
  /** null = follow Bar-2 choreography; number = user-controlled scale */
  customScaleX: number | null;
  customScaleY: number | null;
  scalePresetIndex: number;
  colorThemeIndex: number;
  opacityPresetIndex: number;
  wireframeMode: boolean;
  showBoxModel: boolean;
  activeTab: DevtoolsInspectorTab;
  winkAtMs: number;
  flashAtMs: number;
}

export const DEVTOOLS_WINK_DURATION_MS = 1350;
export const DEVTOOLS_FLASH_DURATION_MS = 650;

export function createInitialDevtoolsState(): DevtoolsInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    hoveredTarget: null,
    draggingHandle: false,
    customScaleX: null,
    customScaleY: null,
    scalePresetIndex: 0,
    colorThemeIndex: 0,
    opacityPresetIndex: 0,
    wireframeMode: false,
    showBoxModel: true,
    activeTab: 'Elements',
    winkAtMs: -10000,
    flashAtMs: -10000,
  };
}

export interface DevtoolsGhostBoxMetrics {
  cx: number;
  cy: number;
  r: number;
  anchorTopY: number;
  boxLeft: number;
  boxRight: number;
  boxTop: number;
  boxBottom: number;
  viewportRight: number;
}

export function computeDevtoolsGhostBox(
  w: number,
  h: number,
  ghostScreenX: number,
  ghostScreenY: number,
  effectiveScaleX: number,
  effectiveScaleY: number,
): DevtoolsGhostBoxMetrics {
  const inspectorWidth = Math.min(312, Math.max(250, w * 0.215));
  const viewportRight = Math.max(w * 0.68, w - inspectorWidth);
  const r = Math.max(46, Math.min(72, Math.min(w, h) * 0.076));
  const cx = ghostScreenX * w;
  const cy = ghostScreenY * h;
  const anchorTopY = cy - r * 1.15;
  const boxHalfW = r * 1.06 * effectiveScaleX;
  const boxTop = anchorTopY - r * 0.08;
  const boxBottom = anchorTopY + r * 2.26 * effectiveScaleY;
  return {
    cx,
    cy,
    r,
    anchorTopY,
    boxLeft: cx - boxHalfW,
    boxRight: cx + boxHalfW,
    boxTop,
    boxBottom,
    viewportRight,
  };
}

export function hitTestDevtoolsStage(
  pxX: number,
  pxY: number,
  box: DevtoolsGhostBoxMetrics,
): DevtoolsHoverTarget {
  if (pxX >= box.viewportRight) return null;
  const handleDist = Math.hypot(pxX - box.boxRight, pxY - box.boxBottom);
  if (handleDist <= 22) {
    return 'handle-se';
  }
  if (
    pxX >= box.boxLeft - 8 &&
    pxX <= box.boxRight + 8 &&
    pxY >= box.boxTop - 8 &&
    pxY <= box.boxBottom + 8
  ) {
    return 'ghost-body';
  }
  return null;
}

export function updateDevtoolsPointer(
  state: DevtoolsInteractionState,
  nx: number,
  ny: number,
  active: boolean,
  w: number,
  h: number,
  box: DevtoolsGhostBoxMetrics,
): DevtoolsInteractionState {
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  if (!active || w <= 0 || h <= 0) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: false,
      hoveredTarget: null,
      draggingHandle: false,
    };
  }

  const pxX = cx * w;
  const pxY = cy * h;

  if (state.draggingHandle) {
    const newHalfW = Math.max(box.r * 0.68, pxX - box.cx);
    const newHeight = Math.max(box.r * 1.45, pxY - box.anchorTopY);
    const nextScaleX = clamp(newHalfW / (box.r * 1.06), 0.65, 1.55);
    const nextScaleY = clamp(newHeight / (box.r * 2.26), 0.65, 1.68);
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: true,
      hoveredTarget: 'handle-se',
      customScaleX: nextScaleX,
      customScaleY: nextScaleY,
    };
  }

  const hoveredTarget = hitTestDevtoolsStage(pxX, pxY, box);
  return {
    ...state,
    pointerX: cx,
    pointerY: cy,
    pointerActive: true,
    hoveredTarget,
  };
}

export function beginDevtoolsPointerDown(
  state: DevtoolsInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  box: DevtoolsGhostBoxMetrics,
  nowMs: number,
): { nextState: DevtoolsInteractionState; startedDrag: boolean; winked: boolean } {
  if (w <= 0 || h <= 0) {
    return { nextState: state, startedDrag: false, winked: false };
  }
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  const hit = hitTestDevtoolsStage(cx * w, cy * h, box);
  if (hit === 'handle-se') {
    return {
      nextState: {
        ...state,
        pointerX: cx,
        pointerY: cy,
        pointerActive: true,
        hoveredTarget: 'handle-se',
        draggingHandle: true,
        flashAtMs: nowMs,
      },
      startedDrag: true,
      winked: false,
    };
  }
  if (hit === 'ghost-body') {
    return {
      nextState: {
        ...state,
        pointerX: cx,
        pointerY: cy,
        pointerActive: true,
        hoveredTarget: 'ghost-body',
        winkAtMs: nowMs,
        flashAtMs: nowMs,
      },
      startedDrag: false,
      winked: true,
    };
  }
  return { nextState: state, startedDrag: false, winked: false };
}

export function endDevtoolsPointerUp(
  state: DevtoolsInteractionState,
): DevtoolsInteractionState {
  if (!state.draggingHandle) return state;
  return {
    ...state,
    draggingHandle: false,
  };
}

export type DevtoolsPanelAction =
  | { type: 'cycle-scale' }
  | { type: 'cycle-color' }
  | { type: 'cycle-opacity' }
  | { type: 'toggle-wireframe' }
  | { type: 'toggle-box-model' }
  | { type: 'trigger-wink' }
  | { type: 'set-tab'; tab: DevtoolsInspectorTab }
  | { type: 'reset' };

export function applyDevtoolsPanelAction(
  state: DevtoolsInteractionState,
  action: DevtoolsPanelAction,
  nowMs: number,
): DevtoolsInteractionState {
  switch (action.type) {
    case 'cycle-scale': {
      const nextIdx = (state.scalePresetIndex + 1) % DEVTOOLS_SCALE_PRESETS.length;
      const presetY = DEVTOOLS_SCALE_PRESETS[nextIdx];
      return {
        ...state,
        scalePresetIndex: nextIdx,
        customScaleY: presetY,
        customScaleX: presetY === null ? null : clamp(1 - (presetY - 1) * 0.25, 0.78, 1.18),
        flashAtMs: nowMs,
      };
    }
    case 'cycle-color':
      return {
        ...state,
        colorThemeIndex: (state.colorThemeIndex + 1) % DEVTOOLS_COLOR_THEMES.length,
        flashAtMs: nowMs,
      };
    case 'cycle-opacity':
      return {
        ...state,
        opacityPresetIndex: (state.opacityPresetIndex + 1) % DEVTOOLS_OPACITY_PRESETS.length,
        flashAtMs: nowMs,
      };
    case 'toggle-wireframe':
      return {
        ...state,
        wireframeMode: !state.wireframeMode,
        flashAtMs: nowMs,
      };
    case 'toggle-box-model':
      return {
        ...state,
        showBoxModel: !state.showBoxModel,
        flashAtMs: nowMs,
      };
    case 'trigger-wink':
      return {
        ...state,
        winkAtMs: nowMs,
        flashAtMs: nowMs,
      };
    case 'set-tab':
      return {
        ...state,
        activeTab: action.tab,
      };
    case 'reset':
      return {
        ...createInitialDevtoolsState(),
        pointerX: state.pointerX,
        pointerY: state.pointerY,
        pointerActive: state.pointerActive,
        activeTab: state.activeTab,
        flashAtMs: nowMs,
      };
  }
}

export function evaluateDevtoolsTransients(
  state: DevtoolsInteractionState,
  nowMs: number,
): { winkAmount: number; flashPulse: number } {
  let winkAmount = 0;
  if (state.winkAtMs >= 0 && nowMs >= state.winkAtMs) {
    const p = (nowMs - state.winkAtMs) / DEVTOOLS_WINK_DURATION_MS;
    if (p < 1) {
      winkAmount = Math.sin(p * Math.PI);
    }
  }
  let flashPulse = 0;
  if (state.flashAtMs >= 0 && nowMs >= state.flashAtMs) {
    const p = (nowMs - state.flashAtMs) / DEVTOOLS_FLASH_DURATION_MS;
    if (p < 1) {
      flashPulse = 1 - p;
    }
  }
  return { winkAmount, flashPulse };
}

export function hasActiveDevtoolsTransient(
  state: DevtoolsInteractionState,
  nowMs: number,
): boolean {
  if (state.draggingHandle) return true;
  if (state.winkAtMs >= 0 && nowMs >= state.winkAtMs && nowMs - state.winkAtMs < DEVTOOLS_WINK_DURATION_MS) {
    return true;
  }
  if (state.flashAtMs >= 0 && nowMs >= state.flashAtMs && nowMs - state.flashAtMs < DEVTOOLS_FLASH_DURATION_MS) {
    return true;
  }
  return false;
}
