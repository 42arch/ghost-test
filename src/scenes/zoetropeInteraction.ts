export type ZoetropeShutterMode = 'standard' | 'wide' | 'rapid';
export type ZoetropeHoverTarget = 'drum' | 'brass-rim' | null;

export interface ZoetropeInteractionState {
  shutterMode: ZoetropeShutterMode;
  shutterFlashAtMs: number | null;
  draggingDrum: boolean;
  dragStartX: number;
  dragLastX: number;
  dragMoved: boolean;
  /** Accumulated manual angle offset in radians from user hand-cranking & click-pushes */
  manualDrumAngle: number;
  /** Flywheel spin impulse released on pointerUp or click-push */
  spinImpulseVelocity: number;
  pushImpulseAtMs: number | null;
  pushImpactNormX: number;
  pushImpactNormY: number;
  pushCount: number;
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: ZoetropeHoverTarget;
}

export interface ZoetropeInteractiveEffects {
  /** Extra drum angle in radians (from hand-crank drag + decaying push spin) */
  extraDrumAngle: number;
  /** 0..1 active mechanical push impact burst */
  pushShock: number;
  /** Underdamped brass cylinder jitter offsets */
  extraJitterX: number;
  extraJitterY: number;
  extraTiltJitterRad: number;
  /** 0..1 extra pony speed/afterimage boost during user push */
  speedBoost: number;
  /** 0..1 shutter rim flash right after toggling shutter mode */
  shutterRimFlash: number;
  /** Elapsed seconds since last push impulse (for concentric resonance rings) */
  pushElapsedSec: number;
  pushImpactNormX: number;
  pushImpactNormY: number;
  shutterMode: ZoetropeShutterMode;
}

export const ZOETROPE_PUSH_MS = 1450;
export const ZOETROPE_SHUTTER_FLASH_MS = 650;

const SHUTTER_CYCLE: readonly ZoetropeShutterMode[] = ['standard', 'wide', 'rapid'];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createInitialZoetropeState(): ZoetropeInteractionState {
  return {
    shutterMode: 'standard',
    shutterFlashAtMs: null,
    draggingDrum: false,
    dragStartX: 0.5,
    dragLastX: 0.5,
    dragMoved: false,
    manualDrumAngle: 0,
    spinImpulseVelocity: 0,
    pushImpulseAtMs: null,
    pushImpactNormX: 0.5,
    pushImpactNormY: 0.5,
    pushCount: 0,
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
  };
}

export function hitTestZoetropeScene(
  nx: number,
  ny: number,
  h: number,
): ZoetropeHoverTarget {
  // Exclude top-left stamp card & bottom playback dock
  if ((nx < 0.25 && ny < 0.17) || ny > 0.86) {
    return null;
  }
  const py = ny * h;
  const stripTop = h * 0.19;
  const stripBottom = h * 0.8;

  // Top & bottom burnished brass rims (generous 32px band)
  if (
    (py >= stripTop - 30 && py <= stripTop + 6) ||
    (py >= stripBottom - 6 && py <= stripBottom + 30)
  ) {
    return 'brass-rim';
  }

  if (py > stripTop + 6 && py < stripBottom - 6) {
    return 'drum';
  }

  return null;
}

export function beginZoetropePointerDown(
  state: ZoetropeInteractionState,
  nx: number,
  ny: number,
  h: number,
): { nextState: ZoetropeInteractionState; startedDrag: boolean } {
  const target = hitTestZoetropeScene(nx, ny, h);
  if (target !== 'drum') {
    return { nextState: state, startedDrag: false };
  }
  return {
    startedDrag: true,
    nextState: {
      ...state,
      draggingDrum: true,
      dragStartX: nx,
      dragLastX: nx,
      dragMoved: false,
      spinImpulseVelocity: 0,
      hoveredTarget: 'drum',
      pointerX: nx,
      pointerY: ny,
      pointerInside: true,
    },
  };
}

export function updateZoetropePointer(
  state: ZoetropeInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  h: number,
): ZoetropeInteractionState {
  if (!inside) {
    return {
      ...state,
      pointerInside: false,
      hoveredTarget: state.draggingDrum ? 'drum' : null,
    };
  }

  if (state.draggingDrum) {
    const dx = nx - state.dragLastX;
    const moved = state.dragMoved || Math.abs(nx - state.dragStartX) > 0.012;
    // Hand-cranking horizontally advances the zoetrope strip angle smoothly
    const angleDelta = dx * 9.5;
    const vel = clamp(dx * 58, -8, 8);
    return {
      ...state,
      pointerX: clamp(nx, 0, 1),
      pointerY: clamp(ny, 0, 1),
      pointerInside: true,
      hoveredTarget: 'drum',
      dragLastX: nx,
      dragMoved: moved,
      manualDrumAngle: state.manualDrumAngle + angleDelta,
      spinImpulseVelocity: vel * 0.65 + state.spinImpulseVelocity * 0.35,
    };
  }

  return {
    ...state,
    pointerX: clamp(nx, 0, 1),
    pointerY: clamp(ny, 0, 1),
    pointerInside: true,
    hoveredTarget: hitTestZoetropeScene(nx, ny, h),
  };
}

export function endZoetropePointerUp(
  state: ZoetropeInteractionState,
  nowMs: number,
): ZoetropeInteractionState {
  if (!state.draggingDrum) {
    return state;
  }
  if (state.dragMoved && Math.abs(state.spinImpulseVelocity) > 0.25) {
    return {
      ...state,
      draggingDrum: false,
      pushImpulseAtMs: nowMs,
      pushImpactNormX: state.pointerX,
      pushImpactNormY: clamp(state.pointerY, 0.24, 0.76),
      pushCount: state.pushCount + 1,
    };
  }
  return {
    ...state,
    draggingDrum: false,
  };
}

export function recordZoetropeClick(
  state: ZoetropeInteractionState,
  nx: number,
  ny: number,
  h: number,
  nowMs: number,
): { nextState: ZoetropeInteractionState; kind: 'drum-push' | 'shutter-toggle' | 'ignored' } {
  const target = hitTestZoetropeScene(nx, ny, h);
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'brass-rim') {
    const curIdx = SHUTTER_CYCLE.indexOf(state.shutterMode);
    const nextMode = SHUTTER_CYCLE[(curIdx + 1) % SHUTTER_CYCLE.length];
    return {
      kind: 'shutter-toggle',
      nextState: {
        ...state,
        shutterMode: nextMode,
        shutterFlashAtMs: nowMs,
      },
    };
  }

  // If user just finished a real drag-fling, don't double-fire a click push
  if (state.dragMoved && state.pushImpulseAtMs !== null && nowMs - state.pushImpulseAtMs < 140) {
    return { nextState: { ...state, dragMoved: false }, kind: 'drum-push' };
  }

  return {
    kind: 'drum-push',
    nextState: {
      ...state,
      dragMoved: false,
      manualDrumAngle: state.manualDrumAngle + 1.05,
      spinImpulseVelocity: 4.8,
      pushImpulseAtMs: nowMs,
      pushImpactNormX: clamp(nx, 0.08, 0.92),
      pushImpactNormY: clamp(ny, 0.24, 0.76),
      pushCount: state.pushCount + 1,
    },
  };
}

export function evaluateZoetropeEffects(
  state: ZoetropeInteractionState,
  nowMs: number,
): ZoetropeInteractiveEffects {
  let extraDrumAngle = state.manualDrumAngle;
  let pushShock = 0;
  let extraJitterX = 0;
  let extraJitterY = 0;
  let extraTiltJitterRad = 0;
  let speedBoost = 0;
  let pushElapsedSec = 0;

  if (state.pushImpulseAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.pushImpulseAtMs);
    if (elapsed < ZOETROPE_PUSH_MS) {
      const dt = elapsed / 1000;
      pushElapsedSec = dt;
      // Exponentially decaying flywheel integral: v0 * (1 - exp(-k*t)) / k
      const k = 2.6;
      const v0 = state.spinImpulseVelocity;
      extraDrumAngle += (v0 * (1 - Math.exp(-k * dt))) / k;

      const u = elapsed / ZOETROPE_PUSH_MS;
      const amp = clamp(Math.abs(v0) / 5.0, 0.45, 1.0);
      pushShock = clamp(Math.exp(-dt * 2.9) * amp * (1 - u * 0.15), 0, 1);
      speedBoost = clamp(Math.exp(-dt * 2.2) * amp, 0, 1);

      const damp = Math.exp(-dt * 5.4) * amp;
      extraJitterX = damp * Math.sin(dt * 42.0) * 8.5 * Math.sign(v0 || 1);
      extraJitterY = damp * Math.cos(dt * 34.0) * 4.2;
      extraTiltJitterRad = damp * Math.sin(dt * 38.0) * 0.011;
    } else if (state.spinImpulseVelocity !== 0) {
      // Preserve asymptotic displacement after impulse completes so drum never snaps backward!
      const k = 2.6;
      const maxDt = ZOETROPE_PUSH_MS / 1000;
      extraDrumAngle += (state.spinImpulseVelocity * (1 - Math.exp(-k * maxDt))) / k;
    }
  }

  let shutterRimFlash = 0;
  if (state.shutterFlashAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.shutterFlashAtMs);
    if (elapsed < ZOETROPE_SHUTTER_FLASH_MS) {
      shutterRimFlash = Math.pow(1 - elapsed / ZOETROPE_SHUTTER_FLASH_MS, 1.6);
    }
  }

  return {
    extraDrumAngle,
    pushShock,
    extraJitterX,
    extraJitterY,
    extraTiltJitterRad,
    speedBoost,
    shutterRimFlash,
    pushElapsedSec,
    pushImpactNormX: state.pushImpactNormX,
    pushImpactNormY: state.pushImpactNormY,
    shutterMode: state.shutterMode,
  };
}

export function hasActiveZoetropeTransient(
  state: ZoetropeInteractionState,
  nowMs: number,
): boolean {
  if (state.pushImpulseAtMs !== null && nowMs - state.pushImpulseAtMs < ZOETROPE_PUSH_MS) {
    return true;
  }
  if (
    state.shutterFlashAtMs !== null &&
    nowMs - state.shutterFlashAtMs < ZOETROPE_SHUTTER_FLASH_MS
  ) {
    return true;
  }
  return false;
}
