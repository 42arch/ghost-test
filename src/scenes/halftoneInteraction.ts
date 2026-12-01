import type { HalftoneChoreography } from './stage3Choreography';

export type HalftoneHoverTarget = 'exclamation' | 'taxi' | 'lamp' | 'detective' | null;

export interface HalftoneInteractionState {
  draggingExclamation: boolean;
  dragMoved: boolean;
  dragStartX: number;
  dragStartY: number;
  /** Optional normalized override coordinates (0..1) while user drags/places the red "!" */
  customExNormX: number | null;
  customExNormY: number | null;
  /** Toggle override when user clicks the "!" to steal or return it */
  stolenOverride: boolean | null;
  sfxBurstAtMs: number | null;
  sfxLabel: 'YOINK!' | 'WHOOPS!';
  /** Left panel yellow cab honk timestamp */
  taxiHonkAtMs: number | null;
  /** Right panel green banker's lamp spotlight flare timestamp */
  lampFlareAtMs: number | null;
  /** Detective startled double-take timestamp */
  detectiveStartleAtMs: number | null;
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: HalftoneHoverTarget;
}

export interface HalftoneInteractiveEffects {
  /** Custom placed exclamation coordinates in px, or null to follow choreography */
  customExPos: { x: number; y: number } | null;
  /** 0..1 active comic SFX burst above exclamation/gutter */
  sfxBurst: number;
  sfxLabel: 'YOINK!' | 'WHOOPS!';
  /** 0..1 yellow cab BEEP-BEEP! & headlight flare */
  taxiHonk: number;
  /** 0..1 banker's lamp emerald spotlight boost */
  lampFlare: number;
  /** 0..1 detective startle reaction boost */
  detectiveStartle: number;
  hoveredTarget: HalftoneHoverTarget;
}

export const HALFTONE_SFX_MS = 1050;
export const HALFTONE_TAXI_MS = 1150;
export const HALFTONE_LAMP_MS = 1350;
export const HALFTONE_DETECTIVE_MS = 1150;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createInitialHalftoneState(): HalftoneInteractionState {
  return {
    draggingExclamation: false,
    dragMoved: false,
    dragStartX: 0.5,
    dragStartY: 0.35,
    customExNormX: null,
    customExNormY: null,
    stolenOverride: null,
    sfxBurstAtMs: null,
    sfxLabel: 'YOINK!',
    taxiHonkAtMs: null,
    lampFlareAtMs: null,
    detectiveStartleAtMs: null,
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
  };
}

export function computeHalftoneLayout(w: number, h: number, panelOffsetX = 0) {
  const marginX = w * 0.042;
  const marginY = h * 0.064;
  const panelH = h - marginY - 138;
  const gutterX = w * 0.555 + panelOffsetX * 0.72;
  const gutterW = 24;
  const leftPanelX = marginX + panelOffsetX * 0.72;
  const leftPanelW = Math.max(120, gutterX - gutterW * 0.5 - leftPanelX);
  const rightPanelX = gutterX + gutterW * 0.5;
  const rightPanelW = Math.max(120, w - marginX + panelOffsetX * 0.72 - rightPanelX);

  const homeExX = rightPanelX + rightPanelW * 0.34;
  const homeExY = marginY + panelH * 0.32;

  const streetY = marginY + panelH - 38;
  const cabX = leftPanelX + leftPanelW * 0.56;
  const cabY = streetY + 8;

  const deskY = marginY + panelH - 66;
  const lampX = rightPanelX + rightPanelW - 64;
  const lampY = deskY - 46;

  const detX = rightPanelX + rightPanelW * 0.54;
  const detY = marginY + panelH * 0.63;
  const detScale = Math.min(w, h) * 0.242;

  return {
    marginY,
    panelH,
    gutterX,
    leftPanelX,
    leftPanelW,
    rightPanelX,
    rightPanelW,
    homeExX,
    homeExY,
    cabX,
    cabY,
    lampX,
    lampY,
    detX,
    detY,
    detScale,
  };
}

export function resolveActiveExclamationPos(
  state: HalftoneInteractionState,
  choreo: HalftoneChoreography,
  w: number,
  h: number,
  ghostScreenX: number,
  ghostScreenY: number,
  panelOffsetX = 0,
): { x: number; y: number } {
  if (state.customExNormX !== null && state.customExNormY !== null) {
    return {
      x: state.customExNormX * w,
      y: state.customExNormY * h,
    };
  }
  const layout = computeHalftoneLayout(w, h, panelOffsetX);
  const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
  const heldExX = ghostScreenX * w + ghostR * 1.18;
  const heldExY = ghostScreenY * h - ghostR * 0.28;
  const u =
    state.stolenOverride === true
      ? 1
      : state.stolenOverride === false
        ? 0
        : choreo.exclamationHeld;
  return {
    x: layout.homeExX + (heldExX - layout.homeExX) * u,
    y: layout.homeExY + (heldExY - layout.homeExY) * u - Math.sin(u * Math.PI) * 36,
  };
}

export function hitTestHalftoneScene(
  nx: number,
  ny: number,
  w: number,
  h: number,
  choreo: HalftoneChoreography,
  state: HalftoneInteractionState,
  ghostScreenX: number,
  ghostScreenY: number,
  panelOffsetX = 0,
): HalftoneHoverTarget {
  if ((nx < 0.25 && ny < 0.17) || ny > 0.87) {
    return null;
  }
  const px = nx * w;
  const py = ny * h;
  const layout = computeHalftoneLayout(w, h, panelOffsetX);

  // 1. Giant Red "!" (priority hit target)
  const exPos = resolveActiveExclamationPos(
    state,
    choreo,
    w,
    h,
    ghostScreenX,
    ghostScreenY,
    panelOffsetX,
  );
  const exScale = Math.min(w, h) * 0.135;
  if (
    Math.abs(px - exPos.x) <= Math.max(54, exScale * 0.45) &&
    py >= exPos.y - exScale * 0.78 &&
    py <= exPos.y + exScale * 0.54
  ) {
    return 'exclamation';
  }

  // 2. Left Metropolis Yellow Cab (and surrounding street lane)
  if (
    px >= layout.leftPanelX &&
    px <= layout.leftPanelX + layout.leftPanelW &&
    py >= layout.cabY - 72 &&
    py <= layout.marginY + layout.panelH + 10
  ) {
    return 'taxi';
  }

  // 3. Right Noir Green Banker's Lamp
  if (
    Math.hypot(px - layout.lampX, py - (layout.lampY + 14)) <= 70
  ) {
    return 'lamp';
  }

  // 4. Right Noir Detective
  if (
    Math.abs(px - layout.detX) <= layout.detScale * 0.7 &&
    py >= layout.detY - layout.detScale * 0.8 &&
    py <= layout.detY + layout.detScale * 0.65
  ) {
    return 'detective';
  }

  return null;
}

export function beginHalftonePointerDown(
  state: HalftoneInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  choreo: HalftoneChoreography,
  ghostScreenX: number,
  ghostScreenY: number,
  panelOffsetX = 0,
): { nextState: HalftoneInteractionState; startedDrag: boolean } {
  const target = hitTestHalftoneScene(
    nx,
    ny,
    w,
    h,
    choreo,
    state,
    ghostScreenX,
    ghostScreenY,
    panelOffsetX,
  );
  if (target !== 'exclamation') {
    return { nextState: state, startedDrag: false };
  }
  return {
    startedDrag: true,
    nextState: {
      ...state,
      draggingExclamation: true,
      dragMoved: false,
      dragStartX: nx,
      dragStartY: ny,
      hoveredTarget: 'exclamation',
      pointerX: clamp(nx, 0, 1),
      pointerY: clamp(ny, 0, 1),
      pointerInside: true,
    },
  };
}

export function updateHalftonePointer(
  state: HalftoneInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  w: number,
  h: number,
  choreo: HalftoneChoreography,
  ghostScreenX: number,
  ghostScreenY: number,
  panelOffsetX = 0,
): HalftoneInteractionState {
  if (!inside) {
    return {
      ...state,
      pointerInside: false,
      hoveredTarget: state.draggingExclamation ? 'exclamation' : null,
    };
  }

  if (state.draggingExclamation) {
    const moved =
      state.dragMoved || Math.hypot(nx - state.dragStartX, ny - state.dragStartY) > 0.012;
    return {
      ...state,
      pointerX: clamp(nx, 0, 1),
      pointerY: clamp(ny, 0, 1),
      pointerInside: true,
      hoveredTarget: 'exclamation',
      dragMoved: moved,
      customExNormX: moved ? clamp(nx, 0.08, 0.92) : state.customExNormX,
      customExNormY: moved ? clamp(ny, 0.14, 0.78) : state.customExNormY,
    };
  }

  return {
    ...state,
    pointerX: clamp(nx, 0, 1),
    pointerY: clamp(ny, 0, 1),
    pointerInside: true,
    hoveredTarget: hitTestHalftoneScene(
      nx,
      ny,
      w,
      h,
      choreo,
      state,
      ghostScreenX,
      ghostScreenY,
      panelOffsetX,
    ),
  };
}

export function endHalftonePointerUp(
  state: HalftoneInteractionState,
  nowMs: number,
): HalftoneInteractionState {
  if (!state.draggingExclamation) {
    return state;
  }
  if (state.dragMoved) {
    return {
      ...state,
      draggingExclamation: false,
      sfxBurstAtMs: nowMs,
      sfxLabel: 'YOINK!',
    };
  }
  return {
    ...state,
    draggingExclamation: false,
  };
}

export function recordHalftoneClick(
  state: HalftoneInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  choreo: HalftoneChoreography,
  ghostScreenX: number,
  ghostScreenY: number,
  nowMs: number,
  panelOffsetX = 0,
): {
  nextState: HalftoneInteractionState;
  kind: 'exclamation-toggle' | 'taxi-honk' | 'lamp-flare' | 'detective-startle' | 'ignored';
} {
  const target = hitTestHalftoneScene(
    nx,
    ny,
    w,
    h,
    choreo,
    state,
    ghostScreenX,
    ghostScreenY,
    panelOffsetX,
  );
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'exclamation') {
    if (state.dragMoved && state.sfxBurstAtMs !== null && nowMs - state.sfxBurstAtMs < 140) {
      return {
        kind: 'exclamation-toggle',
        nextState: { ...state, dragMoved: false },
      };
    }
    const currentlyStolen =
      state.customExNormX !== null
        ? true
        : state.stolenOverride !== null
          ? state.stolenOverride
          : choreo.exclamationHeld > 0.45;
    const nextStolen = !currentlyStolen;
    return {
      kind: 'exclamation-toggle',
      nextState: {
        ...state,
        dragMoved: false,
        customExNormX: null,
        customExNormY: null,
        stolenOverride: nextStolen,
        sfxBurstAtMs: nowMs,
        sfxLabel: nextStolen ? 'YOINK!' : 'WHOOPS!',
        detectiveStartleAtMs: nextStolen ? nowMs : state.detectiveStartleAtMs,
      },
    };
  }

  if (target === 'taxi') {
    return {
      kind: 'taxi-honk',
      nextState: {
        ...state,
        taxiHonkAtMs: nowMs,
      },
    };
  }

  if (target === 'lamp') {
    return {
      kind: 'lamp-flare',
      nextState: {
        ...state,
        lampFlareAtMs: nowMs,
      },
    };
  }

  return {
    kind: 'detective-startle',
    nextState: {
      ...state,
      detectiveStartleAtMs: nowMs,
    },
  };
}

export function evaluateHalftoneEffects(
  state: HalftoneInteractionState,
  w: number,
  h: number,
  nowMs: number,
): HalftoneInteractiveEffects {
  let sfxBurst = 0;
  if (state.sfxBurstAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.sfxBurstAtMs);
    if (elapsed < HALFTONE_SFX_MS) {
      sfxBurst = Math.pow(1 - elapsed / HALFTONE_SFX_MS, 1.3);
    }
  }

  let taxiHonk = 0;
  if (state.taxiHonkAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.taxiHonkAtMs);
    if (elapsed < HALFTONE_TAXI_MS) {
      taxiHonk = Math.pow(1 - elapsed / HALFTONE_TAXI_MS, 1.35);
    }
  }

  let lampFlare = 0;
  if (state.lampFlareAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.lampFlareAtMs);
    if (elapsed < HALFTONE_LAMP_MS) {
      lampFlare = Math.sin((elapsed / HALFTONE_LAMP_MS) * Math.PI);
    }
  }

  let detectiveStartle = 0;
  if (state.detectiveStartleAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.detectiveStartleAtMs);
    if (elapsed < HALFTONE_DETECTIVE_MS) {
      detectiveStartle = Math.sin((elapsed / HALFTONE_DETECTIVE_MS) * Math.PI);
    }
  }

  const customExPos =
    state.customExNormX !== null && state.customExNormY !== null
      ? { x: state.customExNormX * w, y: state.customExNormY * h }
      : null;

  return {
    customExPos,
    sfxBurst,
    sfxLabel: state.sfxLabel,
    taxiHonk,
    lampFlare,
    detectiveStartle,
    hoveredTarget: state.hoveredTarget,
  };
}

export function applyHalftoneInteractionToChoreo(
  base: HalftoneChoreography,
  state: HalftoneInteractionState | undefined,
  w: number,
  h: number,
  nowMs: number,
): { choreo: HalftoneChoreography; effects: HalftoneInteractiveEffects } {
  if (!state) {
    return {
      choreo: base,
      effects: {
        customExPos: null,
        sfxBurst: 0,
        sfxLabel: 'YOINK!',
        taxiHonk: 0,
        lampFlare: 0,
        detectiveStartle: 0,
        hoveredTarget: null,
      },
    };
  }

  const effects = evaluateHalftoneEffects(state, w, h, nowMs);
  let exclamationHeld = base.exclamationHeld;
  let detectiveConfusion = base.detectiveConfusion;

  if (state.customExNormX !== null) {
    // Displaced manually by user -> detective reacts strongly!
    const distFromHome = Math.hypot(state.customExNormX - 0.72, (state.customExNormY ?? 0.34) - 0.34);
    exclamationHeld = clamp(Math.max(base.exclamationHeld, distFromHome * 2.5 + 0.35), 0, 1);
    detectiveConfusion = clamp(Math.max(base.detectiveConfusion, 0.72 + effects.detectiveStartle * 0.28), 0, 1);
  } else if (state.stolenOverride !== null) {
    exclamationHeld = state.stolenOverride ? 1.0 : 0.0;
    detectiveConfusion = state.stolenOverride
      ? clamp(Math.max(base.detectiveConfusion, 0.85), 0, 1)
      : Math.max(0, effects.detectiveStartle);
  } else if (effects.detectiveStartle > 0.05) {
    detectiveConfusion = clamp(Math.max(base.detectiveConfusion, effects.detectiveStartle), 0, 1);
  }

  return {
    choreo: {
      ...base,
      exclamationHeld,
      detectiveConfusion,
    },
    effects,
  };
}

export function hasActiveHalftoneTransient(
  state: HalftoneInteractionState,
  nowMs: number,
): boolean {
  if (state.sfxBurstAtMs !== null && nowMs - state.sfxBurstAtMs < HALFTONE_SFX_MS) {
    return true;
  }
  if (state.taxiHonkAtMs !== null && nowMs - state.taxiHonkAtMs < HALFTONE_TAXI_MS) {
    return true;
  }
  if (state.lampFlareAtMs !== null && nowMs - state.lampFlareAtMs < HALFTONE_LAMP_MS) {
    return true;
  }
  if (
    state.detectiveStartleAtMs !== null &&
    nowMs - state.detectiveStartleAtMs < HALFTONE_DETECTIVE_MS
  ) {
    return true;
  }
  return false;
}
