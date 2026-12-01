export type ClayStampKind = 'handprint' | 'cuneiform-star' | 'reed-numeral';
export type ClayHoverTarget = 'tablet' | 'scribe' | null;

export interface ClayStamp {
  id: number;
  /** Slab-normalized x in [0, 1] inside the terracotta tablet */
  tx: number;
  /** Slab-normalized y in [0, 1] inside the terracotta tablet */
  ty: number;
  kind: ClayStampKind;
  rotation: number;
  scale: number;
  createdAtMs: number;
}

export interface ClayInteractionState {
  stamps: ClayStamp[];
  nextStampId: number;
  scribeProvokedAtMs: number | null;
  scribeProvokeStrength: number;
  scribeProvokeCount: number;
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: ClayHoverTarget;
  hoveredSlabNorm: { tx: number; ty: number } | null;
}

export interface ClayClickOutcome {
  nextState: ClayInteractionState;
  kind: 'stamp' | 'scribe' | 'ignored';
}

export interface ClayInteractiveEffects {
  /** 0..1 extra scribe indignation boost */
  scribeAngerBoost: number;
  /** Oscillating stylus shake boost when scribe is provoked */
  stylusShakeBoost: number;
  /** 0..1 radiating comic shock-lines around the scribe's cap */
  shockLineAlpha: number;
  /** 0..1 wet-clay sheen/press impulse right after stamping */
  wetPressFlash: number;
}

export const MAX_CLAY_STAMPS = 14;
export const CLAY_STAMP_SETTLE_MS = 950;
export const CLAY_SCRIBE_REACT_MS = 1650;

const STAMP_CYCLE: readonly ClayStampKind[] = ['handprint', 'cuneiform-star', 'reed-numeral'];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createInitialClayState(): ClayInteractionState {
  return {
    stamps: [],
    nextStampId: 1,
    scribeProvokedAtMs: null,
    scribeProvokeStrength: 0,
    scribeProvokeCount: 0,
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
    hoveredSlabNorm: null,
  };
}

export function computeClaySlabRect(w: number, h: number, panelOffsetX = 0) {
  const slabShiftX = panelOffsetX * 0.65;
  const padX = w * 0.06;
  const padY = h * 0.08;
  const tw = w - padX * 2;
  const th = h - padY * 2 - 44;
  return {
    slabShiftX,
    padX,
    padY,
    tw,
    th,
    scribeX: padX + tw * 0.84,
    scribeY: padY + th * 0.69,
    scribeScale: Math.min(w, h) * 0.155,
  };
}

export function hitTestClayScene(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
): { target: ClayHoverTarget; slabNorm: { tx: number; ty: number } | null } {
  // Exclude top-left stamp card & bottom playback dock
  if ((nx < 0.27 && ny < 0.17) || ny > 0.85) {
    return { target: null, slabNorm: null };
  }

  const rect = computeClaySlabRect(w, h, panelOffsetX);
  const lx = nx * w - rect.slabShiftX;
  const ly = ny * h;

  // Check Bas-Relief Sumerian Scribe stele niche first
  const sc = rect.scribeScale;
  if (
    Math.abs(lx - rect.scribeX) <= sc * 0.88 &&
    ly >= rect.scribeY - sc * 1.18 &&
    ly <= rect.scribeY + sc * 1.02
  ) {
    return { target: 'scribe', slabNorm: null };
  }

  // Check inside wet terracotta tablet interior
  const margin = 16;
  if (
    lx >= rect.padX + margin &&
    lx <= rect.padX + rect.tw - margin &&
    ly >= rect.padY + margin &&
    ly <= rect.padY + rect.th - margin
  ) {
    const tx = clamp((lx - rect.padX) / Math.max(1, rect.tw), 0.03, 0.97);
    const ty = clamp((ly - rect.padY) / Math.max(1, rect.th), 0.04, 0.96);
    return { target: 'tablet', slabNorm: { tx, ty } };
  }

  return { target: null, slabNorm: null };
}

export function updateClayPointer(
  state: ClayInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
): ClayInteractionState {
  if (!inside) {
    return {
      ...state,
      pointerInside: false,
      hoveredTarget: null,
      hoveredSlabNorm: null,
    };
  }
  const hit = hitTestClayScene(nx, ny, w, h, panelOffsetX);
  return {
    ...state,
    pointerX: clamp(nx, 0, 1),
    pointerY: clamp(ny, 0, 1),
    pointerInside: true,
    hoveredTarget: hit.target,
    hoveredSlabNorm: hit.slabNorm,
  };
}

export function recordClayClick(
  state: ClayInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): ClayClickOutcome {
  const hit = hitTestClayScene(nx, ny, w, h, panelOffsetX);
  if (!hit.target) {
    return { nextState: state, kind: 'ignored' };
  }

  if (hit.target === 'scribe') {
    return {
      kind: 'scribe',
      nextState: {
        ...state,
        scribeProvokedAtMs: nowMs,
        scribeProvokeStrength: 1.0,
        scribeProvokeCount: state.scribeProvokeCount + 1,
      },
    };
  }

  const slab = hit.slabNorm!;
  const id = state.nextStampId;
  const kind = STAMP_CYCLE[(id - 1) % STAMP_CYCLE.length];
  const seed = Math.sin(id * 12.9898 + slab.tx * 78.233) * 43758.5453;
  const frac = seed - Math.floor(seed);
  const rotation = (frac - 0.5) * 0.42;
  const scale = 0.88 + ((id * 37) % 10) * 0.028;

  const newStamp: ClayStamp = {
    id,
    tx: slab.tx,
    ty: slab.ty,
    kind,
    rotation,
    scale,
    createdAtMs: nowMs,
  };

  const nextStamps = [...state.stamps, newStamp].slice(-MAX_CLAY_STAMPS);
  return {
    kind: 'stamp',
    nextState: {
      ...state,
      stamps: nextStamps,
      nextStampId: id + 1,
      // Stamping his pristine accounting ledger mildly riles up the scribe too!
      scribeProvokedAtMs: nowMs,
      scribeProvokeStrength: Math.max(state.scribeProvokeStrength * 0.6, 0.48),
      scribeProvokeCount: state.scribeProvokeCount + 1,
    },
  };
}

export function evaluateClayStampProgress(
  stamp: ClayStamp,
  nowMs: number,
): { settle01: number; pressFlash: number; depthFactor: number } {
  const elapsed = Math.max(0, nowMs - stamp.createdAtMs);
  const settle01 = clamp(elapsed / CLAY_STAMP_SETTLE_MS, 0, 1);
  // Crisp initial press-in overshoot then settles into firm carved depth
  const depthFactor =
    settle01 >= 1
      ? 1
      : settle01 < 0.25
        ? (settle01 / 0.25) * 1.15
        : 1.15 - ((settle01 - 0.25) / 0.75) * 0.15;
  const pressFlash = Math.pow(1 - settle01, 2.2);
  return { settle01, pressFlash, depthFactor };
}

export function evaluateClayEffects(
  state: ClayInteractionState,
  nowMs: number,
): ClayInteractiveEffects {
  let scribeAngerBoost = 0;
  let stylusShakeBoost = 0;
  let shockLineAlpha = 0;

  if (state.scribeProvokedAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.scribeProvokedAtMs);
    if (elapsed < CLAY_SCRIBE_REACT_MS) {
      const u = elapsed / CLAY_SCRIBE_REACT_MS;
      const env = u < 0.08 ? u / 0.08 : Math.pow(1 - (u - 0.08) / 0.92, 1.45);
      scribeAngerBoost = clamp(env * state.scribeProvokeStrength, 0, 1);
      stylusShakeBoost =
        Math.sin((elapsed / 1000) * 32) * env * state.scribeProvokeStrength * 1.1;
      shockLineAlpha = clamp(env * (state.scribeProvokeStrength >= 0.8 ? 1.0 : 0.45), 0, 1);
    }
  }

  let wetPressFlash = 0;
  for (let i = state.stamps.length - 1; i >= 0; i--) {
    const { pressFlash } = evaluateClayStampProgress(state.stamps[i], nowMs);
    if (pressFlash > wetPressFlash) {
      wetPressFlash = pressFlash;
    }
  }

  return {
    scribeAngerBoost,
    stylusShakeBoost,
    shockLineAlpha,
    wetPressFlash,
  };
}

export function hasActiveClayTransient(state: ClayInteractionState, nowMs: number): boolean {
  if (
    state.scribeProvokedAtMs !== null &&
    nowMs - state.scribeProvokedAtMs < CLAY_SCRIBE_REACT_MS
  ) {
    return true;
  }
  const latest = state.stamps[state.stamps.length - 1];
  if (latest && nowMs - latest.createdAtMs < CLAY_STAMP_SETTLE_MS) {
    return true;
  }
  return false;
}
