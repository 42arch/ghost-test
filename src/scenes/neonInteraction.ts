import type { NeonChoreography } from './stage3Choreography';

export type NeonCircuitMode = 'auto' | 'overdrive' | 'buzz';
export type NeonHoverTarget = 'cafe-sign' | 'left-neon' | 'vending' | 'asphalt' | null;

export interface NeonPuddleRipple {
  nx: number;
  ny: number;
  createdAtMs: number;
  colorIndex: number;
}

export interface NeonInteractionState {
  circuitMode: NeonCircuitMode;
  signTapAtMs: number | null;
  signTapCount: number;
  leftSignSurgeAtMs: number | null;
  vendingDispenseAtMs: number | null;
  vendingCount: number;
  puddleRipples: NeonPuddleRipple[];
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: NeonHoverTarget;
}

export interface NeonInteractiveEffects {
  /** 0..1 crackling bracket arc burst */
  signSparkBoost: number;
  /** 0..1 left `夜曲唱片` & `VINYL →` neon surge */
  leftSignSurge: number;
  /** 0..1 vending machine dispense flash & floating retro drink can */
  vendingDispense: number;
  vendingCanIndex: number;
  /** Live active puddle ripples in viewport normalized coords */
  activeRipples: Array<{ nx: number; ny: number; progress: number; colorIndex: number }>;
  circuitMode: NeonCircuitMode;
  hoveredTarget: NeonHoverTarget;
}

export const NEON_SPARK_MS = 950;
export const NEON_LEFT_SURGE_MS = 1050;
export const NEON_VENDING_MS = 1400;
export const NEON_RIPPLE_MS = 1350;

const CIRCUIT_CYCLE: readonly NeonCircuitMode[] = ['auto', 'overdrive', 'buzz'];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createInitialNeonState(): NeonInteractionState {
  return {
    circuitMode: 'auto',
    signTapAtMs: null,
    signTapCount: 0,
    leftSignSurgeAtMs: null,
    vendingDispenseAtMs: null,
    vendingCount: 0,
    puddleRipples: [],
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
  };
}

export function hitTestNeonScene(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
): NeonHoverTarget {
  if ((nx < 0.25 && ny < 0.17) || ny > 0.87) {
    return null;
  }
  const px = nx * w;
  const py = ny * h;
  const signShift = panelOffsetX * 0.76;
  const facadeShift = panelOffsetX * 0.46;

  // 1. Hero `CAFE · 24H` signboard & mounting bracket
  const signCx = w * 0.71 + signShift;
  const signCy = h * 0.35;
  const s = Math.min(w, h) * 0.21;
  if (
    px >= signCx - s * 1.24 &&
    px <= signCx + s * 0.96 &&
    py >= signCy - s * 1.04 &&
    py <= signCy + s * 0.78
  ) {
    return 'cafe-sign';
  }

  const alleyLeft = w * 0.27;
  const floorY = h * 0.74;

  // 2. Retro mint-lit vending machine on left sidewalk
  const vmW = Math.min(86, alleyLeft * 0.32);
  const vmH = 128;
  const vmX = alleyLeft - vmW - 22 + facadeShift;
  const vmY = floorY - vmH;
  if (
    px >= vmX - 10 &&
    px <= vmX + vmW + 10 &&
    py >= vmY - 12 &&
    py <= floorY + 8
  ) {
    return 'vending';
  }

  // 3. Left tenement vertical `夜曲唱片` & projecting `VINYL →` neon signs
  const leftSignCx = alleyLeft * 0.34 + facadeShift;
  const leftSignCy = h * 0.42;
  const vinylCx = alleyLeft + 18 + facadeShift;
  const vinylCy = h * 0.46;
  if (
    (Math.abs(px - leftSignCx) <= 44 && Math.abs(py - leftSignCy) <= 118) ||
    (px >= vinylCx - 30 && px <= vinylCx + 62 && Math.abs(py - vinylCy) <= 28)
  ) {
    return 'left-neon';
  }

  // 4. Rain-slicked wet asphalt street
  if (py >= floorY && ny <= 0.87) {
    return 'asphalt';
  }

  return null;
}

export function updateNeonPointer(
  state: NeonInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
): NeonInteractionState {
  if (!inside) {
    return {
      ...state,
      pointerInside: false,
      hoveredTarget: null,
    };
  }
  return {
    ...state,
    pointerX: clamp(nx, 0, 1),
    pointerY: clamp(ny, 0, 1),
    pointerInside: true,
    hoveredTarget: hitTestNeonScene(nx, ny, w, h, panelOffsetX),
  };
}

export function recordNeonClick(
  state: NeonInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): {
  nextState: NeonInteractionState;
  kind: 'cafe-sign-tap' | 'left-neon-surge' | 'vending-dispense' | 'asphalt-ripple' | 'ignored';
} {
  const target = hitTestNeonScene(nx, ny, w, h, panelOffsetX);
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'cafe-sign') {
    const curIdx = CIRCUIT_CYCLE.indexOf(state.circuitMode);
    const nextMode = CIRCUIT_CYCLE[(curIdx + 1) % CIRCUIT_CYCLE.length];
    return {
      kind: 'cafe-sign-tap',
      nextState: {
        ...state,
        circuitMode: nextMode,
        signTapAtMs: nowMs,
        signTapCount: state.signTapCount + 1,
      },
    };
  }

  if (target === 'left-neon') {
    return {
      kind: 'left-neon-surge',
      nextState: {
        ...state,
        leftSignSurgeAtMs: nowMs,
      },
    };
  }

  if (target === 'vending') {
    return {
      kind: 'vending-dispense',
      nextState: {
        ...state,
        vendingDispenseAtMs: nowMs,
        vendingCount: state.vendingCount + 1,
      },
    };
  }

  const kept = state.puddleRipples.filter((r) => nowMs - r.createdAtMs < NEON_RIPPLE_MS);
  const nextRipple: NeonPuddleRipple = {
    nx: clamp(nx, 0.04, 0.96),
    ny: clamp(ny, 0.745, 0.865),
    createdAtMs: nowMs,
    colorIndex: (state.puddleRipples.length + state.signTapCount) % 3,
  };
  return {
    kind: 'asphalt-ripple',
    nextState: {
      ...state,
      puddleRipples: [...kept, nextRipple].slice(-8),
    },
  };
}

export function evaluateNeonEffects(
  state: NeonInteractionState,
  nowMs: number,
): NeonInteractiveEffects {
  let signSparkBoost = 0;
  if (state.signTapAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.signTapAtMs);
    if (elapsed < NEON_SPARK_MS) {
      signSparkBoost = Math.pow(1 - elapsed / NEON_SPARK_MS, 1.4);
    }
  }

  let leftSignSurge = 0;
  if (state.leftSignSurgeAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.leftSignSurgeAtMs);
    if (elapsed < NEON_LEFT_SURGE_MS) {
      leftSignSurge = Math.pow(1 - elapsed / NEON_LEFT_SURGE_MS, 1.35);
    }
  }

  let vendingDispense = 0;
  if (state.vendingDispenseAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.vendingDispenseAtMs);
    if (elapsed < NEON_VENDING_MS) {
      vendingDispense = elapsed / NEON_VENDING_MS;
    }
  }

  const activeRipples = state.puddleRipples
    .map((r) => ({
      nx: r.nx,
      ny: r.ny,
      progress: (nowMs - r.createdAtMs) / NEON_RIPPLE_MS,
      colorIndex: r.colorIndex,
    }))
    .filter((r) => r.progress >= 0 && r.progress < 1);

  return {
    signSparkBoost,
    leftSignSurge,
    vendingDispense,
    vendingCanIndex: state.vendingCount,
    activeRipples,
    circuitMode: state.circuitMode,
    hoveredTarget: state.hoveredTarget,
  };
}

export function applyNeonInteractionToChoreo(
  base: NeonChoreography,
  state: NeonInteractionState | undefined,
  nowMs: number,
): { choreo: NeonChoreography; effects: NeonInteractiveEffects } {
  if (!state) {
    return {
      choreo: base,
      effects: {
        signSparkBoost: 0,
        leftSignSurge: 0,
        vendingDispense: 0,
        vendingCanIndex: 0,
        activeRipples: [],
        circuitMode: 'auto',
        hoveredTarget: null,
      },
    };
  }

  const effects = evaluateNeonEffects(state, nowMs);
  let signBrightness = base.signBrightness;
  if (state.circuitMode === 'overdrive') {
    signBrightness = clamp(1.08 + effects.signSparkBoost * 0.16, 0.9, 1.25);
  } else if (state.circuitMode === 'buzz') {
    const sec = nowMs / 1000;
    const flick = Math.sin(sec * 34.0) * Math.cos(sec * 19.0);
    signBrightness = clamp(flick > 0.05 ? 0.78 : 0.24 + effects.signSparkBoost * 0.6, 0.16, 1.15);
  } else if (effects.signSparkBoost > 0.02) {
    signBrightness = clamp(Math.max(base.signBrightness, 0.65 + effects.signSparkBoost * 0.45), 0.12, 1.18);
  }

  const sparkBurst = clamp(Math.max(base.sparkBurst, effects.signSparkBoost), 0, 1);

  return {
    choreo: {
      ...base,
      signBrightness,
      sparkBurst,
    },
    effects,
  };
}

export function hasActiveNeonTransient(
  state: NeonInteractionState,
  nowMs: number,
): boolean {
  if (state.signTapAtMs !== null && nowMs - state.signTapAtMs < NEON_SPARK_MS) {
    return true;
  }
  if (state.leftSignSurgeAtMs !== null && nowMs - state.leftSignSurgeAtMs < NEON_LEFT_SURGE_MS) {
    return true;
  }
  if (state.vendingDispenseAtMs !== null && nowMs - state.vendingDispenseAtMs < NEON_VENDING_MS) {
    return true;
  }
  if (state.puddleRipples.some((r) => nowMs - r.createdAtMs < NEON_RIPPLE_MS)) {
    return true;
  }
  return false;
}
