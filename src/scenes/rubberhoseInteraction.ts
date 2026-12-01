import type { RubberHoseChoreography } from './stage2Choreography';

export type RubberhoseHoverTarget = 'lampshade' | 'moon' | 'hydrant' | null;

export interface RubberhoseInteractionState {
  draggingShade: boolean;
  dragStartY: number;
  dragMoved: boolean;
  /** Manual pull-down offset (0..1) applied to the lampshade hat */
  manualShadePress: number;
  /** Manual tilt (rad) when dragging horizontally */
  manualShadeTilt: number;
  /** Timestamp when shade was released / clicked for underdamped spring wobble */
  shadeSpringAtMs: number | null;
  shadeTapCount: number;
  /** Timestamp when smiling crescent moon was clicked to wink & twinkle stars */
  moonWinkAtMs: number | null;
  /** Timestamp when sidewalk hydrant was clicked for cartoon water-spout burst */
  hydrantSpoutAtMs: number | null;
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: RubberhoseHoverTarget;
}

export interface RubberhoseInteractiveEffects {
  /** 0..1 moon pie-cut wink closure */
  moonWink: number;
  /** 0..1 star twinkle pop */
  starPop: number;
  /** 0..1 hydrant cartoon water-spout progress */
  hydrantSpout: number;
  /** 0..1 active hydrant bounce envelope */
  hydrantSquash: number;
  /** 0..1 cartoon comic burst ("BOING!" / sparkle) when lampshade springs */
  shadeComicPop: number;
  hoveredTarget: RubberhoseHoverTarget;
}

export const RUBBERHOSE_SPRING_MS = 1250;
export const RUBBERHOSE_MOON_WINK_MS = 950;
export const RUBBERHOSE_HYDRANT_MS = 1350;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createInitialRubberhoseState(): RubberhoseInteractionState {
  return {
    draggingShade: false,
    dragStartY: 0.36,
    dragMoved: false,
    manualShadePress: 0,
    manualShadeTilt: 0,
    shadeSpringAtMs: null,
    shadeTapCount: 0,
    moonWinkAtMs: null,
    hydrantSpoutAtMs: null,
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
  };
}

export function computeRubberhoseTargets(w: number, h: number, panelOffsetX = 0) {
  const horizonY = h * 0.74;
  const midShift = panelOffsetX * 0.72;
  const skyShift = panelOffsetX * 0.35;

  const lampScale = Math.min(w, h) * 0.235;
  const lampBaseX = w * 0.685 + midShift;
  const lampBaseY = horizonY + h * 0.06;
  const lampHeadX = lampBaseX;
  const lampHeadY = lampBaseY - lampScale * 1.85;

  const moonX = w * 0.78 + skyShift;
  const moonY = h * 0.19;
  const moonR = Math.min(w, h) * 0.085;

  const hydrantX = w * 0.19 + midShift;
  const hydrantY = horizonY + h * 0.05;
  const hydrantScale = Math.min(w, h) * 0.085;

  return {
    lampHeadX,
    lampHeadY,
    lampScale,
    moonX,
    moonY,
    moonR,
    hydrantX,
    hydrantY,
    hydrantScale,
  };
}

export function hitTestRubberhoseScene(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
): RubberhoseHoverTarget {
  if ((nx < 0.25 && ny < 0.17) || ny > 0.87) {
    return null;
  }
  const px = nx * w;
  const py = ny * h;
  const t = computeRubberhoseTargets(w, h, panelOffsetX);

  // 1. Cast-iron streetlamp lampshade & face head
  if (
    Math.abs(px - t.lampHeadX) <= Math.max(t.lampScale * 0.78, 95) &&
    py >= t.lampHeadY - t.lampScale * 0.65 &&
    py <= t.lampHeadY + t.lampScale * 0.65
  ) {
    return 'lampshade';
  }

  // 2. Smiling crescent moon
  if (Math.hypot(px - t.moonX, py - t.moonY) <= Math.max(t.moonR * 1.45, 72)) {
    return 'moon';
  }

  // 3. Sidewalk fire hydrant
  if (
    Math.abs(px - t.hydrantX) <= Math.max(t.hydrantScale * 0.85, 58) &&
    py >= t.hydrantY - t.hydrantScale * 1.25 &&
    py <= t.hydrantY + t.hydrantScale * 0.55
  ) {
    return 'hydrant';
  }

  return null;
}

export function beginRubberhosePointerDown(
  state: RubberhoseInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
): { nextState: RubberhoseInteractionState; startedDrag: boolean } {
  const target = hitTestRubberhoseScene(nx, ny, w, h, panelOffsetX);
  if (target !== 'lampshade') {
    return { nextState: state, startedDrag: false };
  }
  return {
    startedDrag: true,
    nextState: {
      ...state,
      draggingShade: true,
      dragStartY: ny,
      dragMoved: false,
      hoveredTarget: 'lampshade',
      pointerX: clamp(nx, 0, 1),
      pointerY: clamp(ny, 0, 1),
      pointerInside: true,
    },
  };
}

export function updateRubberhosePointer(
  state: RubberhoseInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
): RubberhoseInteractionState {
  if (!inside) {
    return {
      ...state,
      pointerInside: false,
      hoveredTarget: state.draggingShade ? 'lampshade' : null,
    };
  }

  if (state.draggingShade) {
    const dy = ny - state.dragStartY;
    const moved = state.dragMoved || Math.abs(dy) > 0.014;
    const t = computeRubberhoseTargets(w, h, panelOffsetX);
    const tilt = clamp((nx * w - t.lampHeadX) / Math.max(80, t.lampScale * 0.9), -0.45, 0.45);
    return {
      ...state,
      pointerX: clamp(nx, 0, 1),
      pointerY: clamp(ny, 0, 1),
      pointerInside: true,
      hoveredTarget: 'lampshade',
      dragMoved: moved,
      manualShadePress: moved ? clamp(0.32 + dy * 4.8, 0.05, 1.0) : state.manualShadePress,
      manualShadeTilt: moved ? tilt : state.manualShadeTilt,
    };
  }

  return {
    ...state,
    pointerX: clamp(nx, 0, 1),
    pointerY: clamp(ny, 0, 1),
    pointerInside: true,
    hoveredTarget: hitTestRubberhoseScene(nx, ny, w, h, panelOffsetX),
  };
}

export function endRubberhosePointerUp(
  state: RubberhoseInteractionState,
  nowMs: number,
): RubberhoseInteractionState {
  if (!state.draggingShade) {
    return state;
  }
  if (state.dragMoved) {
    return {
      ...state,
      draggingShade: false,
      manualShadePress: 0,
      manualShadeTilt: 0,
      shadeSpringAtMs: nowMs,
      shadeTapCount: state.shadeTapCount + 1,
    };
  }
  return {
    ...state,
    draggingShade: false,
  };
}

export function recordRubberhoseClick(
  state: RubberhoseInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): {
  nextState: RubberhoseInteractionState;
  kind: 'lampshade-bonk' | 'moon-wink' | 'hydrant-spout' | 'ignored';
} {
  const target = hitTestRubberhoseScene(nx, ny, w, h, panelOffsetX);
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'lampshade') {
    if (state.dragMoved && state.shadeSpringAtMs !== null && nowMs - state.shadeSpringAtMs < 140) {
      return {
        kind: 'lampshade-bonk',
        nextState: { ...state, dragMoved: false },
      };
    }
    return {
      kind: 'lampshade-bonk',
      nextState: {
        ...state,
        dragMoved: false,
        manualShadePress: 0,
        manualShadeTilt: 0,
        shadeSpringAtMs: nowMs,
        shadeTapCount: state.shadeTapCount + 1,
      },
    };
  }

  if (target === 'moon') {
    return {
      kind: 'moon-wink',
      nextState: {
        ...state,
        moonWinkAtMs: nowMs,
      },
    };
  }

  return {
    kind: 'hydrant-spout',
    nextState: {
      ...state,
      hydrantSpoutAtMs: nowMs,
    },
  };
}

export function evaluateRubberhoseEffects(
  state: RubberhoseInteractionState,
  nowMs: number,
): RubberhoseInteractiveEffects {
  let moonWink = 0;
  let starPop = 0;
  if (state.moonWinkAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.moonWinkAtMs);
    if (elapsed < RUBBERHOSE_MOON_WINK_MS) {
      const u = elapsed / RUBBERHOSE_MOON_WINK_MS;
      moonWink = Math.sin(u * Math.PI);
      starPop = Math.pow(1 - u, 1.3);
    }
  }

  let hydrantSpout = 0;
  let hydrantSquash = 0;
  if (state.hydrantSpoutAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.hydrantSpoutAtMs);
    if (elapsed < RUBBERHOSE_HYDRANT_MS) {
      const u = elapsed / RUBBERHOSE_HYDRANT_MS;
      hydrantSpout = u;
      hydrantSquash = Math.exp(-u * 3.8) * Math.sin(u * Math.PI * 4.5);
    }
  }

  let shadeComicPop = 0;
  if (state.draggingShade && state.manualShadePress > 0.15) {
    shadeComicPop = state.manualShadePress;
  } else if (state.shadeSpringAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.shadeSpringAtMs);
    if (elapsed < RUBBERHOSE_SPRING_MS) {
      shadeComicPop = Math.pow(1 - elapsed / RUBBERHOSE_SPRING_MS, 1.4);
    }
  }

  return {
    moonWink,
    starPop,
    hydrantSpout,
    hydrantSquash,
    shadeComicPop,
    hoveredTarget: state.hoveredTarget,
  };
}

export function applyRubberhoseInteractionToChoreo(
  base: RubberHoseChoreography,
  state: RubberhoseInteractionState | undefined,
  nowMs: number,
): { choreo: RubberHoseChoreography; effects: RubberhoseInteractiveEffects } {
  if (!state) {
    return {
      choreo: base,
      effects: {
        moonWink: 0,
        starPop: 0,
        hydrantSpout: 0,
        hydrantSquash: 0,
        shadeComicPop: 0,
        hoveredTarget: null,
      },
    };
  }

  const effects = evaluateRubberhoseEffects(state, nowMs);
  let shadePress = base.shadePress;
  let shadeSquash = base.shadeSquash;
  let shadeTiltRad = base.shadeTiltRad;
  let politeBow = base.politeBow;

  if (state.draggingShade) {
    shadePress = clamp(Math.max(base.shadePress, state.manualShadePress), 0, 1);
    shadeSquash = clamp(Math.max(base.shadeSquash, state.manualShadePress * 0.9), -0.35, 1.0);
    shadeTiltRad = state.manualShadeTilt !== 0 ? state.manualShadeTilt : base.shadeTiltRad;
  } else if (state.shadeSpringAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.shadeSpringAtMs);
    if (elapsed < RUBBERHOSE_SPRING_MS) {
      const dt = elapsed / 1000;
      const initialBonk = clamp(1 - dt / 0.18, 0, 1);
      const spring = Math.exp(-dt * 4.4) * Math.sin(dt * 21.0) * 0.48;
      shadePress = clamp(Math.max(base.shadePress, initialBonk * 0.92), 0, 1);
      shadeSquash = clamp(base.shadeSquash + initialBonk * 0.72 - spring, -0.4, 1.0);
      shadeTiltRad = base.shadeTiltRad - initialBonk * 0.25 + spring * 0.55;
      politeBow = clamp(Math.max(base.politeBow, Math.sin((elapsed / RUBBERHOSE_SPRING_MS) * Math.PI) * 0.75), 0, 1);
    }
  }

  return {
    choreo: {
      ...base,
      shadePress,
      shadeSquash,
      shadeTiltRad,
      politeBow,
    },
    effects,
  };
}

export function hasActiveRubberhoseTransient(
  state: RubberhoseInteractionState,
  nowMs: number,
): boolean {
  if (state.shadeSpringAtMs !== null && nowMs - state.shadeSpringAtMs < RUBBERHOSE_SPRING_MS) {
    return true;
  }
  if (state.moonWinkAtMs !== null && nowMs - state.moonWinkAtMs < RUBBERHOSE_MOON_WINK_MS) {
    return true;
  }
  if (state.hydrantSpoutAtMs !== null && nowMs - state.hydrantSpoutAtMs < RUBBERHOSE_HYDRANT_MS) {
    return true;
  }
  return false;
}
