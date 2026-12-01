import type { CyanotypeChoreography } from '../scenes/stage3Choreography';

export type CyanotypeHoverTarget = 'compass' | 'floorplan' | 'elevation' | null;

export interface CyanotypeInteractionState {
  draggingCompass: boolean;
  dragMoved: boolean;
  dragStartX: number;
  dragStartY: number;
  /** Manual compass sweep angle (radians) override when user scrubs or spins */
  manualOrbitAngleRad: number | null;
  /** Adjustable drafting compass radius multiplier (0.78..1.25) */
  radiusScale: number;
  /** Timestamp of last compass ring verification flash click */
  compassFlashAtMs: number | null;
  /** Timestamp of last elevation datum wave trigger */
  elevationWaveAtMs: number | null;
  /** Toggled inspection highlight on Hall Floor Plan */
  planHighlightActive: boolean;
  planHighlightAtMs: number | null;
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: CyanotypeHoverTarget;
}

export interface CyanotypeInteractiveEffects {
  /** 0..1 radial blueprint cyan flash on compass ring */
  compassFlash: number;
  /** 0..1 elevation datum ripple wave */
  elevationWave: number;
  /** 0..1 floor plan inspection highlight blend */
  planHighlight: number;
  /** 0..1 transient pulse when toggling floor plan */
  planTogglePulse: number;
  radiusScale: number;
  hoveredTarget: CyanotypeHoverTarget;
}

export const CYANOTYPE_FLASH_MS = 1100;
export const CYANOTYPE_WAVE_MS = 1400;
export const CYANOTYPE_PLAN_PULSE_MS = 950;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createInitialCyanotypeState(): CyanotypeInteractionState {
  return {
    draggingCompass: false,
    dragMoved: false,
    dragStartX: 0.475,
    dragStartY: 0.445,
    manualOrbitAngleRad: null,
    radiusScale: 1.0,
    compassFlashAtMs: null,
    elevationWaveAtMs: null,
    planHighlightActive: false,
    planHighlightAtMs: null,
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
  };
}

export function computeCyanotypeStageMetrics(
  w: number,
  h: number,
  panelOffsetX = 0,
) {
  const sheetShiftX = panelOffsetX * 0.55;
  const pivotX = w * 0.475 + sheetShiftX;
  const pivotY = h * 0.445;
  const baseOrbitR = Math.min(w, h) * 0.145;
  const planCx = w * 0.185 + sheetShiftX;
  const planCy = h * 0.56;
  const planSize = Math.min(w, h) * 0.13;
  const elevCx = w * 0.785 + sheetShiftX;
  const elevBaseY = h * 0.73;
  const elevScale = Math.min(w, h) * 0.185;
  return {
    sheetShiftX,
    pivotX,
    pivotY,
    baseOrbitR,
    planCx,
    planCy,
    planSize,
    elevCx,
    elevBaseY,
    elevScale,
  };
}

export function hitTestCyanotypeScene(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
  radiusScale = 1.0,
): CyanotypeHoverTarget {
  if ((nx < 0.25 && ny < 0.17) || ny > 0.87) {
    return null;
  }
  const px = nx * w;
  const py = ny * h;
  const m = computeCyanotypeStageMetrics(w, h, panelOffsetX);

  // 1. Center compass construction stage (ring + straightedge ruler)
  const compassDist = Math.hypot(px - m.pivotX, py - m.pivotY);
  const orbitR = m.baseOrbitR * radiusScale;
  if (compassDist <= Math.max(orbitR * 1.48, 155)) {
    return 'compass';
  }
  const rulerY = m.pivotY + orbitR + 36;
  if (
    Math.abs(px - m.pivotX) <= m.baseOrbitR * 1.45 &&
    py >= rulerY - 30 &&
    py <= rulerY + 34
  ) {
    return 'compass';
  }

  // 2. Right Beaux-Arts cupola elevation & datum rail
  if (
    px >= m.elevCx - m.elevScale * 1.25 &&
    px <= m.elevCx + m.elevScale * 1.6 &&
    py >= m.elevBaseY - m.elevScale * 2.8 &&
    py <= m.elevBaseY + m.elevScale * 0.42
  ) {
    return 'elevation';
  }

  // 3. Left hall floor plan
  const halfW = m.planSize * 1.05;
  const halfH = m.planSize * 1.22;
  if (
    Math.abs(px - m.planCx) <= halfW &&
    Math.abs(py - m.planCy) <= halfH
  ) {
    return 'floorplan';
  }

  return null;
}

export function beginCyanotypePointerDown(
  state: CyanotypeInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
): { nextState: CyanotypeInteractionState; startedDrag: boolean } {
  const target = hitTestCyanotypeScene(nx, ny, w, h, panelOffsetX, state.radiusScale);
  if (target !== 'compass') {
    return { nextState: state, startedDrag: false };
  }
  return {
    startedDrag: true,
    nextState: {
      ...state,
      draggingCompass: true,
      dragMoved: false,
      dragStartX: nx,
      dragStartY: ny,
      hoveredTarget: 'compass',
      pointerX: clamp(nx, 0, 1),
      pointerY: clamp(ny, 0, 1),
      pointerInside: true,
    },
  };
}

export function updateCyanotypePointer(
  state: CyanotypeInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
): CyanotypeInteractionState {
  if (!inside) {
    return {
      ...state,
      pointerInside: false,
      hoveredTarget: state.draggingCompass ? 'compass' : null,
    };
  }

  if (state.draggingCompass) {
    const px = nx * w;
    const py = ny * h;
    const m = computeCyanotypeStageMetrics(w, h, panelOffsetX);
    const dx = px - m.pivotX;
    const dy = py - m.pivotY;
    const dist = Math.hypot(dx, dy);
    const moved =
      state.dragMoved || Math.hypot(nx - state.dragStartX, ny - state.dragStartY) > 0.012;
    const angle = dist > 8 ? Math.atan2(dy, dx) : state.manualOrbitAngleRad ?? Math.PI;
    const nextRadiusScale =
      dist > 18 ? clamp(dist / Math.max(24, m.baseOrbitR), 0.78, 1.24) : state.radiusScale;

    return {
      ...state,
      pointerX: clamp(nx, 0, 1),
      pointerY: clamp(ny, 0, 1),
      pointerInside: true,
      hoveredTarget: 'compass',
      dragMoved: moved,
      manualOrbitAngleRad: moved ? angle : state.manualOrbitAngleRad,
      radiusScale: moved ? nextRadiusScale : state.radiusScale,
    };
  }

  return {
    ...state,
    pointerX: clamp(nx, 0, 1),
    pointerY: clamp(ny, 0, 1),
    pointerInside: true,
    hoveredTarget: hitTestCyanotypeScene(nx, ny, w, h, panelOffsetX, state.radiusScale),
  };
}

export function endCyanotypePointerUp(
  state: CyanotypeInteractionState,
  nowMs: number,
): CyanotypeInteractionState {
  if (!state.draggingCompass) {
    return state;
  }
  if (state.dragMoved) {
    return {
      ...state,
      draggingCompass: false,
      compassFlashAtMs: nowMs,
    };
  }
  return {
    ...state,
    draggingCompass: false,
  };
}

export function recordCyanotypeClick(
  state: CyanotypeInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): {
  nextState: CyanotypeInteractionState;
  kind: 'compass-flash' | 'elevation-wave' | 'floorplan-toggle' | 'ignored';
} {
  const target = hitTestCyanotypeScene(nx, ny, w, h, panelOffsetX, state.radiusScale);
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'compass') {
    if (state.dragMoved && state.compassFlashAtMs !== null && nowMs - state.compassFlashAtMs < 140) {
      return {
        kind: 'compass-flash',
        nextState: { ...state, dragMoved: false },
      };
    }
    const m = computeCyanotypeStageMetrics(w, h, panelOffsetX);
    const angle = Math.atan2(ny * h - m.pivotY, nx * w - m.pivotX);
    return {
      kind: 'compass-flash',
      nextState: {
        ...state,
        dragMoved: false,
        manualOrbitAngleRad: angle,
        compassFlashAtMs: nowMs,
      },
    };
  }

  if (target === 'elevation') {
    return {
      kind: 'elevation-wave',
      nextState: {
        ...state,
        elevationWaveAtMs: nowMs,
      },
    };
  }

  return {
    kind: 'floorplan-toggle',
    nextState: {
      ...state,
      planHighlightActive: !state.planHighlightActive,
      planHighlightAtMs: nowMs,
    },
  };
}

export function evaluateCyanotypeEffects(
  state: CyanotypeInteractionState,
  nowMs: number,
): CyanotypeInteractiveEffects {
  let compassFlash = 0;
  if (state.compassFlashAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.compassFlashAtMs);
    if (elapsed < CYANOTYPE_FLASH_MS) {
      compassFlash = Math.pow(1 - elapsed / CYANOTYPE_FLASH_MS, 1.5);
    }
  }

  let elevationWave = 0;
  if (state.elevationWaveAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.elevationWaveAtMs);
    if (elapsed < CYANOTYPE_WAVE_MS) {
      elevationWave = elapsed / CYANOTYPE_WAVE_MS;
    }
  }

  let planTogglePulse = 0;
  if (state.planHighlightAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.planHighlightAtMs);
    if (elapsed < CYANOTYPE_PLAN_PULSE_MS) {
      planTogglePulse = Math.pow(1 - elapsed / CYANOTYPE_PLAN_PULSE_MS, 1.4);
    }
  }

  return {
    compassFlash,
    elevationWave,
    planHighlight: state.planHighlightActive ? 1 : planTogglePulse * 0.65,
    planTogglePulse,
    radiusScale: state.radiusScale,
    hoveredTarget: state.hoveredTarget,
  };
}

/**
 * Combines timeline CyanotypeChoreography with live manual compass scrubbing & elevation wave.
 */
export function applyCyanotypeInteractionToChoreo(
  base: CyanotypeChoreography,
  state: CyanotypeInteractionState | undefined,
  nowMs: number,
): { choreo: CyanotypeChoreography; effects: CyanotypeInteractiveEffects } {
  if (!state) {
    return {
      choreo: base,
      effects: {
        compassFlash: 0,
        elevationWave: 0,
        planHighlight: 0,
        planTogglePulse: 0,
        radiusScale: 1.0,
        hoveredTarget: null,
      },
    };
  }

  const effects = evaluateCyanotypeEffects(state, nowMs);
  let orbitAngleRad = base.orbitAngleRad;
  let sweepProgress = base.sweepProgress;
  let sweepDegrees = base.sweepDegrees;
  let compassCompleteGlow = base.compassCompleteGlow;
  let orbitActive = base.orbitActive;

  if (state.manualOrbitAngleRad !== null) {
    orbitAngleRad = state.manualOrbitAngleRad;
    // Express angle clockwise from 9 o'clock (Math.PI)
    const rel = ((orbitAngleRad - Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    sweepProgress = Math.max(base.sweepProgress, clamp(rel / (Math.PI * 2), 0.04, 1.0));
    sweepDegrees = Math.round((rel / (Math.PI * 2)) * 360) || 360;
    orbitActive = Math.max(base.orbitActive, state.draggingCompass ? 0.92 : effects.compassFlash * 0.85);
    compassCompleteGlow = clamp(Math.max(base.compassCompleteGlow, effects.compassFlash), 0, 1);
  } else if (effects.compassFlash > 0.01) {
    compassCompleteGlow = clamp(Math.max(base.compassCompleteGlow, effects.compassFlash), 0, 1);
  }

  let elevationDatums = base.elevationDatums;
  if (effects.elevationWave > 0 && effects.elevationWave < 1) {
    const u = effects.elevationWave;
    elevationDatums = base.elevationDatums.map((d, idx) => {
      const center = 0.14 + idx * 0.21;
      const dist = Math.abs(u - center);
      const waveGlow = dist < 0.26 ? Math.cos((dist / 0.26) * Math.PI * 0.5) : 0;
      return {
        ...d,
        opacity: Math.max(d.opacity, 0.88),
        progress: Math.max(d.progress, 0.95),
        glow: clamp(Math.max(d.glow, waveGlow), 0, 1),
      };
    }) as CyanotypeChoreography['elevationDatums'];
  }

  return {
    choreo: {
      ...base,
      orbitAngleRad,
      sweepProgress,
      sweepDegrees,
      compassCompleteGlow,
      orbitActive,
      elevationDatums,
    },
    effects,
  };
}

export function hasActiveCyanotypeTransient(
  state: CyanotypeInteractionState,
  nowMs: number,
): boolean {
  if (state.compassFlashAtMs !== null && nowMs - state.compassFlashAtMs < CYANOTYPE_FLASH_MS) {
    return true;
  }
  if (
    state.elevationWaveAtMs !== null &&
    nowMs - state.elevationWaveAtMs < CYANOTYPE_WAVE_MS
  ) {
    return true;
  }
  if (
    state.planHighlightAtMs !== null &&
    nowMs - state.planHighlightAtMs < CYANOTYPE_PLAN_PULSE_MS
  ) {
    return true;
  }
  return false;
}
