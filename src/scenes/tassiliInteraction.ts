import { clamp } from '../timeline/timeline';

export type TassiliStampKind = 'hand' | 'spiral' | 'spirit' | 'gazelle';
export type TassiliPigmentVariant = 'ochre' | 'kaolin' | 'gold';

export interface TassiliPointerInput {
  nx: number;
  ny: number;
  active: boolean;
}

export interface TassiliUserStamp {
  id: number;
  /** Normalized wall X coordinate (0..1) */
  nx: number;
  /** Normalized wall Y coordinate (0..1) */
  ny: number;
  kind: TassiliStampKind;
  colorVariant: TassiliPigmentVariant;
  rotation: number;
  scale: number;
  createdAtMs: number;
}

export interface TassiliInteractionState {
  pointer: TassiliPointerInput;
  stamps: TassiliUserStamp[];
  nextId: number;
  /** Timestamp (ms) of latest interactive ochre bowl splash ripple */
  bowlSplashAtMs: number;
  /** Timestamp (ms) of latest interactive hearth fire stoke flare */
  hearthPulseAtMs: number;
}

export interface TassiliMotifHighlight {
  cattle: number;
  gazelle: number;
  shaman: number;
  spiral: number;
  bowl: number;
  hearth: number;
  mural: number;
  dancer: number;
}

export const MAX_TASSILI_STAMPS = 18;

const STAMP_KINDS: readonly TassiliStampKind[] = ['hand', 'spiral', 'spirit', 'gazelle'];
const PIGMENT_VARIANTS: readonly TassiliPigmentVariant[] = ['ochre', 'kaolin', 'gold'];

export function createInitialTassiliState(): TassiliInteractionState {
  return {
    pointer: { nx: 0.5, ny: 0.5, active: false },
    stamps: [],
    nextId: 1,
    bowlSplashAtMs: -10000,
    hearthPulseAtMs: -10000,
  };
}

export function updateTassiliPointer(
  state: TassiliInteractionState,
  nx: number,
  ny: number,
  active: boolean,
): TassiliInteractionState {
  const clampedX = clamp(nx, 0, 1);
  const clampedY = clamp(ny, 0, 1);
  return {
    ...state,
    pointer: { nx: clampedX, ny: clampedY, active },
  };
}

/**
 * Prevents accidentally stamping over the top-left archival stamp card or bottom control dock.
 */
export function isTassiliStampablePoint(nx: number, ny: number): boolean {
  if (nx < 0.03 || nx > 0.97 || ny < 0.05 || ny > 0.85) {
    return false;
  }
  // Keep clear of top-left stamp card zone (NO.01 撒哈拉岩画)
  if (nx < 0.27 && ny < 0.17) {
    return false;
  }
  return true;
}

export type TassiliClickResultKind = 'stamped' | 'bowl-splash' | 'hearth-stoke' | 'ignored';

export interface TassiliClickOutcome {
  nextState: TassiliInteractionState;
  kind: TassiliClickResultKind;
  addedStamp: TassiliUserStamp | null;
}

/**
 * Handles a click on the Tassili sandstone cliff:
 * - Clicking directly on the stone mortar triggers an ochre pigment ripple.
 * - Clicking directly on the stone hearth flares the fire & sparks.
 * - Clicking anywhere else on the stampable sandstone wall adds a prehistoric rock-art stamp.
 */
export function recordTassiliClick(
  state: TassiliInteractionState,
  nx: number,
  ny: number,
  nowMs: number,
): TassiliClickOutcome {
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);

  if (!isTassiliStampablePoint(cx, cy)) {
    return { nextState: state, kind: 'ignored', addedStamp: null };
  }

  // Check interactive workshop props first (aspect-aware normalized distances)
  const bowlDist = Math.hypot((cx - 0.45) * 1.45, cy - 0.77);
  if (bowlDist <= 0.085) {
    return {
      nextState: {
        ...state,
        pointer: { nx: cx, ny: cy, active: true },
        bowlSplashAtMs: nowMs,
      },
      kind: 'bowl-splash',
      addedStamp: null,
    };
  }

  const hearthDist = Math.hypot((cx - 0.72) * 1.45, cy - 0.79);
  if (hearthDist <= 0.09) {
    return {
      nextState: {
        ...state,
        pointer: { nx: cx, ny: cy, active: true },
        hearthPulseAtMs: nowMs,
      },
      kind: 'hearth-stoke',
      addedStamp: null,
    };
  }

  const idx = state.nextId - 1;
  const kind = STAMP_KINDS[idx % STAMP_KINDS.length];
  const colorVariant = PIGMENT_VARIANTS[idx % PIGMENT_VARIANTS.length];
  const rotation = Math.sin(cx * 27.3 + cy * 19.7 + idx * 1.7) * 0.34;
  const scale = 0.86 + ((Math.cos(idx * 2.3 + cx * 11) * 0.5 + 0.5) * 0.28);

  const addedStamp: TassiliUserStamp = {
    id: state.nextId,
    nx: cx,
    ny: cy,
    kind,
    colorVariant,
    rotation,
    scale,
    createdAtMs: nowMs,
  };

  const nextStamps = [...state.stamps, addedStamp];
  if (nextStamps.length > MAX_TASSILI_STAMPS) {
    nextStamps.splice(0, nextStamps.length - MAX_TASSILI_STAMPS);
  }

  return {
    nextState: {
      ...state,
      pointer: { nx: cx, ny: cy, active: true },
      stamps: nextStamps,
      nextId: state.nextId + 1,
    },
    kind: 'stamped',
    addedStamp,
  };
}

function radialProximity(
  px: number,
  py: number,
  tx: number,
  ty: number,
  radius: number,
  aspect: number,
): number {
  const dist = Math.hypot((px - tx) * aspect, py - ty);
  if (dist >= radius) return 0;
  const u = 1 - dist / radius;
  return u * u * (3 - 2 * u);
}

/**
 * Evaluates smooth 0..1 cursor proximity to each Tassili motif so nearby rock art glows and animates.
 */
export function evaluateTassiliProximity(
  pointer: TassiliPointerInput,
  width: number,
  height: number,
): TassiliMotifHighlight {
  if (!pointer.active || width <= 0 || height <= 0) {
    return {
      cattle: 0,
      gazelle: 0,
      shaman: 0,
      spiral: 0,
      bowl: 0,
      hearth: 0,
      mural: 0,
      dancer: 0,
    };
  }

  const aspect = Math.max(0.8, Math.min(2.2, width / height));
  const { nx, ny } = pointer;

  return {
    cattle: Math.max(
      radialProximity(nx, ny, 0.19, 0.44, 0.18, aspect),
      radialProximity(nx, ny, 0.30, 0.56, 0.15, aspect),
    ),
    gazelle: Math.max(
      radialProximity(nx, ny, 0.72, 0.24, 0.16, aspect),
      radialProximity(nx, ny, 0.85, 0.21, 0.14, aspect),
    ),
    shaman: radialProximity(nx, ny, 0.835, 0.55, 0.19, aspect),
    spiral: radialProximity(nx, ny, 0.52, 0.20, 0.15, aspect),
    bowl: radialProximity(nx, ny, 0.45, 0.77, 0.14, aspect),
    hearth: radialProximity(nx, ny, 0.72, 0.79, 0.15, aspect),
    mural: radialProximity(nx, ny, 0.61, 0.47, 0.16, aspect),
    dancer: radialProximity(nx, ny, 0.67, 0.58, 0.15, aspect),
  };
}

/**
 * Smooth 0..1 transient pulse envelope over `durationMs` after a click trigger.
 */
export function computeEnvelopePulse(triggerMs: number, nowMs: number, durationMs = 700): number {
  if (triggerMs < 0 || nowMs < triggerMs) return 0;
  const elapsed = nowMs - triggerMs;
  if (elapsed >= durationMs) return 0;
  const u = elapsed / durationMs;
  // Crisp initial pop followed by smooth decay
  const attack = Math.min(1, u / 0.16);
  const decay = 1 - Math.pow((Math.max(0, u - 0.16)) / 0.84, 1.5);
  return clamp(attack * decay, 0, 1);
}

export function hasActiveTassiliTransient(state: TassiliInteractionState, nowMs: number, windowMs = 750): boolean {
  if (computeEnvelopePulse(state.bowlSplashAtMs, nowMs, windowMs) > 0.01) return true;
  if (computeEnvelopePulse(state.hearthPulseAtMs, nowMs, windowMs) > 0.01) return true;
  for (let i = state.stamps.length - 1; i >= 0; i--) {
    const dt = nowMs - state.stamps[i].createdAtMs;
    if (dt >= 0 && dt < windowMs) return true;
  }
  return false;
}
