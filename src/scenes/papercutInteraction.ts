import { clamp } from '../timeline/timeline';

export type PapercutTargetId = 'star-cord' | 'windmill' | 'cloud' | 'bird' | 'moon';

export interface PapercutCircleTarget {
  id: PapercutTargetId;
  cx: number;
  cy: number;
  r: number;
}

export interface PapercutCraneFlock {
  id: number;
  atMs: number;
  seed: number;
}

export interface PapercutInteractionState {
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  hoveredTarget: PapercutTargetId | null;
  /** null = follow timeline choreography; boolean = user toggled star-lamp ON/OFF */
  lampOverride: boolean | null;
  cordPullAtMs: number;
  windmillGustAtMs: number;
  cloudLiftAtMs: number;
  birdChirpAtMs: number;
  moonSwayAtMs: number;
  nextFlockId: number;
  craneFlocks: PapercutCraneFlock[];
}

export const PAPERCUT_CORD_MS = 1200;
export const PAPERCUT_WINDMILL_MS = 2200;
export const PAPERCUT_CLOUD_MS = 1100;
export const PAPERCUT_BIRD_MS = 1050;
export const PAPERCUT_MOON_MS = 1800;
export const PAPERCUT_CRANE_FLOCK_MS = 3800;

export function createInitialPapercutState(): PapercutInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    hoveredTarget: null,
    lampOverride: null,
    cordPullAtMs: -10000,
    windmillGustAtMs: -10000,
    cloudLiftAtMs: -10000,
    birdChirpAtMs: -10000,
    moonSwayAtMs: -10000,
    nextFlockId: 1,
    craneFlocks: [],
  };
}

/**
 * Returns normalized parallax [-1, 1] offsets driven by pointer position inside the shadowbox.
 */
export function computePapercutParallax(state: PapercutInteractionState): {
  px: number;
  py: number;
} {
  if (!state.pointerActive) {
    return { px: 0, py: 0 };
  }
  return {
    px: clamp((state.pointerX - 0.5) * 2, -1, 1),
    py: clamp((state.pointerY - 0.5) * 2, -1, 1),
  };
}

export function computePapercutHitTargets(
  w: number,
  h: number,
  panelOffsetX = 0,
  parallax = { px: 0, py: 0 },
): PapercutCircleTarget[] {
  const minDim = Math.min(w, h);
  return [
    {
      id: 'star-cord',
      cx: w * 0.445 + panelOffsetX * 0.68 + parallax.px * 12,
      cy: h * 0.395 + parallax.py * 7,
      r: Math.max(36, minDim * 0.06),
    },
    {
      id: 'windmill',
      cx: w * 0.17 + panelOffsetX * 0.35 + parallax.px * 7,
      cy: h * 0.42 - minDim * 0.065 + parallax.py * 4,
      r: Math.max(44, minDim * 0.085),
    },
    {
      id: 'cloud',
      cx: w * 0.61 + panelOffsetX * 0.78 + parallax.px * 20,
      cy: h * 0.51 + parallax.py * 11,
      r: Math.max(58, minDim * 0.13),
    },
    {
      id: 'bird',
      cx: w * 0.24 + panelOffsetX * 0.78 + parallax.px * 20,
      cy: h * 0.72 - 59 + parallax.py * 11,
      r: Math.max(32, minDim * 0.052),
    },
    {
      id: 'moon',
      cx: w * 0.77 + panelOffsetX * 0.24 + parallax.px * 4,
      cy: h * 0.22 + parallax.py * 3,
      r: Math.max(48, minDim * 0.078),
    },
  ];
}

export function hitTestPapercutTarget(
  x: number,
  y: number,
  targets: PapercutCircleTarget[],
): PapercutTargetId | null {
  for (const t of targets) {
    const dx = x - t.cx;
    const dy = y - t.cy;
    if (dx * dx + dy * dy <= t.r * t.r) {
      return t.id;
    }
  }
  return null;
}

export function updatePapercutPointer(
  state: PapercutInteractionState,
  nx: number,
  ny: number,
  active: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
): PapercutInteractionState {
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  if (!active || w <= 0 || h <= 0) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: false,
      hoveredTarget: null,
    };
  }
  const nextBase: PapercutInteractionState = {
    ...state,
    pointerX: cx,
    pointerY: cy,
    pointerActive: true,
  };
  const parallax = computePapercutParallax(nextBase);
  const targets = computePapercutHitTargets(w, h, panelOffsetX, parallax);
  const hoveredTarget = hitTestPapercutTarget(cx * w, cy * h, targets);
  return {
    ...nextBase,
    hoveredTarget,
  };
}

export type PapercutClickKind = PapercutTargetId | 'ignored';

export function recordPapercutClick(
  state: PapercutInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  choreoGlow: number,
  nowMs: number,
  panelOffsetX = 0,
): { nextState: PapercutInteractionState; kind: PapercutClickKind } {
  if (w <= 0 || h <= 0) {
    return { nextState: state, kind: 'ignored' };
  }
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  const parallax = computePapercutParallax({
    ...state,
    pointerX: cx,
    pointerY: cy,
    pointerActive: true,
  });
  const targets = computePapercutHitTargets(w, h, panelOffsetX, parallax);
  const target = hitTestPapercutTarget(cx * w, cy * h, targets);
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  const liveFlocks = state.craneFlocks.filter(
    (f) => nowMs >= f.atMs && nowMs - f.atMs < PAPERCUT_CRANE_FLOCK_MS,
  );

  if (target === 'star-cord') {
    const currentlyLit = state.lampOverride !== null ? state.lampOverride : choreoGlow > 0.45;
    const nextLit = !currentlyLit;
    const nextFlocks = nextLit
      ? [
          ...liveFlocks.slice(-2),
          { id: state.nextFlockId, atMs: nowMs, seed: state.nextFlockId * 1.37 },
        ]
      : liveFlocks;
    return {
      nextState: {
        ...state,
        lampOverride: nextLit,
        cordPullAtMs: nowMs,
        birdChirpAtMs: nextLit ? nowMs : state.birdChirpAtMs,
        nextFlockId: state.nextFlockId + 1,
        craneFlocks: nextFlocks,
      },
      kind: 'star-cord',
    };
  }

  if (target === 'windmill') {
    return {
      nextState: {
        ...state,
        windmillGustAtMs: nowMs,
        craneFlocks: liveFlocks,
      },
      kind: 'windmill',
    };
  }

  if (target === 'cloud') {
    return {
      nextState: {
        ...state,
        cloudLiftAtMs: nowMs,
        craneFlocks: liveFlocks,
      },
      kind: 'cloud',
    };
  }

  if (target === 'bird') {
    return {
      nextState: {
        ...state,
        birdChirpAtMs: nowMs,
        craneFlocks: liveFlocks,
      },
      kind: 'bird',
    };
  }

  // moon
  return {
    nextState: {
      ...state,
      moonSwayAtMs: nowMs,
      craneFlocks: liveFlocks,
    },
    kind: 'moon',
  };
}

export interface EvaluatedPapercutTransients {
  cordPullBoost: number;
  cordSwayBoost: number;
  windmillAngleBoost: number;
  cloudLiftBoost: number;
  birdHopBoost: number;
  moonSwayBoost: number;
  activeFlocks: Array<{ progress: number; seed: number }>;
}

export function evaluatePapercutTransients(
  state: PapercutInteractionState,
  nowMs: number,
): EvaluatedPapercutTransients {
  let cordPullBoost = 0;
  let cordSwayBoost = 0;
  if (state.cordPullAtMs >= 0 && nowMs >= state.cordPullAtMs) {
    const p = (nowMs - state.cordPullAtMs) / PAPERCUT_CORD_MS;
    if (p < 1) {
      cordPullBoost = p < 0.25 ? Math.sin((p / 0.25) * Math.PI) : 0;
      cordSwayBoost = Math.sin(p * Math.PI * 5) * Math.exp(-p * 3.0) * 1.4;
    }
  }

  let windmillAngleBoost = 0;
  if (state.windmillGustAtMs >= 0 && nowMs >= state.windmillGustAtMs) {
    const p = (nowMs - state.windmillGustAtMs) / PAPERCUT_WINDMILL_MS;
    if (p < 1) {
      // Smooth decaying spin gust totaling ~1.6 full turns
      windmillAngleBoost = (1 - Math.exp(-p * 4.2)) * Math.PI * 3.2;
    }
  }

  let cloudLiftBoost = 0;
  if (state.cloudLiftAtMs >= 0 && nowMs >= state.cloudLiftAtMs) {
    const p = (nowMs - state.cloudLiftAtMs) / PAPERCUT_CLOUD_MS;
    if (p < 1) {
      cloudLiftBoost = Math.sin(p * Math.PI) * 0.95;
    }
  }

  let birdHopBoost = 0;
  if (state.birdChirpAtMs >= 0 && nowMs >= state.birdChirpAtMs) {
    const p = (nowMs - state.birdChirpAtMs) / PAPERCUT_BIRD_MS;
    if (p < 1) {
      // Double cheerful hop
      birdHopBoost = Math.abs(Math.sin(p * Math.PI * 2)) * (1 - p * 0.35);
    }
  }

  let moonSwayBoost = 0;
  if (state.moonSwayAtMs >= 0 && nowMs >= state.moonSwayAtMs) {
    const p = (nowMs - state.moonSwayAtMs) / PAPERCUT_MOON_MS;
    if (p < 1) {
      moonSwayBoost = Math.sin(p * Math.PI * 4) * Math.exp(-p * 2.2) * 2.2;
    }
  }

  const activeFlocks: Array<{ progress: number; seed: number }> = [];
  for (const f of state.craneFlocks) {
    const age = nowMs - f.atMs;
    if (age >= 0 && age < PAPERCUT_CRANE_FLOCK_MS) {
      activeFlocks.push({
        progress: age / PAPERCUT_CRANE_FLOCK_MS,
        seed: f.seed,
      });
    }
  }

  return {
    cordPullBoost,
    cordSwayBoost,
    windmillAngleBoost,
    cloudLiftBoost,
    birdHopBoost,
    moonSwayBoost,
    activeFlocks,
  };
}

export function hasActivePapercutTransient(
  state: PapercutInteractionState,
  nowMs: number,
): boolean {
  if (state.craneFlocks.some((f) => nowMs >= f.atMs && nowMs - f.atMs < PAPERCUT_CRANE_FLOCK_MS)) {
    return true;
  }
  if (state.cordPullAtMs >= 0 && nowMs >= state.cordPullAtMs && nowMs - state.cordPullAtMs < PAPERCUT_CORD_MS) {
    return true;
  }
  if (state.windmillGustAtMs >= 0 && nowMs >= state.windmillGustAtMs && nowMs - state.windmillGustAtMs < PAPERCUT_WINDMILL_MS) {
    return true;
  }
  if (state.cloudLiftAtMs >= 0 && nowMs >= state.cloudLiftAtMs && nowMs - state.cloudLiftAtMs < PAPERCUT_CLOUD_MS) {
    return true;
  }
  if (state.birdChirpAtMs >= 0 && nowMs >= state.birdChirpAtMs && nowMs - state.birdChirpAtMs < PAPERCUT_BIRD_MS) {
    return true;
  }
  if (state.moonSwayAtMs >= 0 && nowMs >= state.moonSwayAtMs && nowMs - state.moonSwayAtMs < PAPERCUT_MOON_MS) {
    return true;
  }
  return false;
}
