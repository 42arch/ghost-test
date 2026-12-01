/**
 * Pure deterministic choreography & pointer-interaction state for Era 03:
 * Ancient Egyptian Papyrus Scroll (约前1300).
 *
 * Narrative choreography across the 6.0s era:
 * - Bar 1 (0.00..1.50s): Pharaoh statue stands proudly wearing the blue-and-gold Nemes headdress.
 * - Snatch (1.50..2.12s): As the Little Ghost glides past the Pharaoh statue, it swipes the Nemes
 *   headdress cleanly off the Pharaoh's head in a bouncy arc onto its own crown.
 * - Bar 2 Show-Off (2.12..4.12s): The Little Ghost wears the stolen Nemes headdress, strikes the
 *   canonical Egyptian 90°-bent-arms pose holding a golden Ankh inside a red-dashed proportion grid,
 *   while the bald Pharaoh statue glints with 3 shiny ticks and all 4 attendants pop red "!" marks.
 * - Polite Return (4.12..4.90s): Before leaving, the Ghost arcs the Nemes headdress right back onto
 *   the Pharaoh statue's head.
 * - Restored (4.90..6.00s): The headdress settles with a golden royal sparkle, the Pharaoh regains
 *   serene dignity, attendants calm down, and the Ghost glides cleanly into Era 04.
 *
 * Interactive Scepter Ritual Drag:
 * - Users can grab and drag the Pharaoh's golden Was-Scepter (resting at SCEPTER_REST_POS) toward
 *   the screen center (RITUAL_CENTER_POS) while the Little Ghost eagerly follows and channels
 *   telekinetic gold light.
 * - Dropping the scepter inside RITUAL_TRIGGER_RADIUS launches a 2.8s Solar Temple Ritual animation
 *   (levitating scepter, 16-ray Ra sunburst, rotating hieroglyph rings, floating Ankhs, ecstatic
 *   Ghost & ceremonial lotus salute), followed by an automatic 0.95s golden arc return to rest.
 */

export type EgyptHoverTarget = 'scepter' | 'pharaoh' | 'cartouche' | 'attendant' | 'scroll' | null;
export type EgyptGlyphKind = 'ankh' | 'lotus' | 'eye';
export type EgyptHeaddressPhase =
  | 'on-pharaoh'
  | 'snatching'
  | 'on-ghost'
  | 'returning'
  | 'returned';
export type EgyptScepterMode = 'rest' | 'dragging' | 'ritual' | 'returning';

export const SCEPTER_REST_POS = { nx: 0.418, ny: 0.672 } as const;
export const RITUAL_CENTER_POS = { nx: 0.52, ny: 0.49 } as const;
export const RITUAL_TRIGGER_RADIUS = 0.165;
export const RITUAL_DURATION_MS = 2800;
export const SCEPTER_RETURN_DURATION_MS = 950;
export const SCEPTER_SNAPBACK_DURATION_MS = 520;

export interface EgyptGlyphStamp {
  id: number;
  /** Normalized scroll coordinates (0..1) */
  nx: number;
  ny: number;
  kind: EgyptGlyphKind;
  createdAtMs: number;
}

export interface EgyptPapyrusInteractionState {
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: EgyptHoverTarget;
  /** Clicking the Pharaoh statue triggers a playful headdress hop & surprise gasp */
  pharaohReactionAtMs: number | null;
  /** Clicking the Royal Cartouche ("小幽灵到此一游") illuminates the golden cartouche */
  cartoucheGlowAtMs: number | null;
  /** Clicking an attendant makes all attendants wave their blue lotuses & pop "!" */
  attendantWaveAtMs: number | null;
  /** Dragging the Pharaoh's golden Was-Scepter */
  draggingScepter: boolean;
  dragScepterX: number;
  dragScepterY: number;
  /** Timestamp when scepter was dropped in center to launch special Solar Ritual */
  scepterRitualAtMs: number | null;
  /** Coordinates and timing for automatic smooth return back to Pharaoh's side */
  scepterReturnFromX: number;
  scepterReturnFromY: number;
  scepterReturnAtMs: number | null;
  scepterReturnDurationMs: number;
  /** Suppresses spurious click right after a drag release */
  lastScepterReleaseAtMs: number | null;
  glyphStamps: readonly EgyptGlyphStamp[];
  nextStampId: number;
}

export interface EgyptPapyrusChoreography {
  headdressPhase: EgyptHeaddressPhase;
  /** 0..1 smooth flight progress from Pharaoh head -> Ghost crown (1.50..2.12s) */
  snatchT: number;
  /** 0..1 smooth flight progress from Ghost crown -> Pharaoh head (4.12..4.90s) */
  returnT: number;
  /** 0..1 whether Ghost is currently wearing the Nemes headdress */
  headdressOnGhost: number;
  /** 0..1 whether Pharaoh statue's head is comically bald & glinting */
  pharaohBaldAmount: number;
  /** 0..1 cushioned bounce & sparkle when the headdress lands back on Pharaoh */
  returnLandingBounce: number;
  /** 0..1 Ghost strikes Egyptian 90°-bent-arms pose holding golden Ankh */
  egyptPoseAmount: number;
  /** 0..1 red-dashed Egyptian canon-of-proportions box around Ghost */
  proportionBoxOpacity: number;
  /** 0..1 attendants' startled "!" exclamation marks & wide side-eye */
  surpriseAmount: number;
  /** 0..1 gentle golden emphasis on the central Royal Cartouche */
  cartoucheReveal: number;
}

export interface EgyptScepterEvaluation {
  mode: EgyptScepterMode;
  /** Current normalized position in the panel (0..1) */
  nx: number;
  ny: number;
  /** Tilt angle in radians */
  tiltRad: number;
  /** 0..1 proximity glow to the center ritual altar while dragging */
  centerProximity: number;
  /** True when currently dragged inside the center trigger ring */
  inDropZone: boolean;
  /** 0..1 intensity of the special center Solar Ritual animation */
  ritualIntensity: number;
  /** 0..1 linear progress through the 2.8s ritual animation */
  ritualProgress: number;
  /** 0..1 landing sparkle right as the scepter settles back into its stand */
  returnLandingGlow: number;
  /** 0..1 how strongly the Little Ghost glides & reacts to the dragged/ritual scepter */
  ghostAssistBlend: number;
}

const MAX_GLYPH_STAMPS = 10;
const GLYPH_CYCLE: readonly EgyptGlyphKind[] = ['ankh', 'lotus', 'eye'];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

/**
 * Evaluates Bar-1..Bar-3 Pharaoh Nemes borrow-and-return choreography (0..6s).
 */
export function evaluateEgyptPapyrusChoreography(localTime: number): EgyptPapyrusChoreography {
  const t = Math.max(0, Math.min(6, localTime));

  const snatchStart = 1.5;
  const snatchEnd = 2.12;
  const returnStart = 4.12;
  const returnEnd = 4.9;

  const snatchT = smoothstep(snatchStart, snatchEnd, t);
  const returnT = smoothstep(returnStart, returnEnd, t);

  let headdressPhase: EgyptHeaddressPhase;
  if (t < snatchStart) {
    headdressPhase = 'on-pharaoh';
  } else if (t < snatchEnd) {
    headdressPhase = 'snatching';
  } else if (t < returnStart) {
    headdressPhase = 'on-ghost';
  } else if (t < returnEnd) {
    headdressPhase = 'returning';
  } else {
    headdressPhase = 'returned';
  }

  const headdressOnGhost =
    headdressPhase === 'on-ghost'
      ? 1
      : headdressPhase === 'snatching'
        ? smoothstep(0.85, 1.0, snatchT)
        : headdressPhase === 'returning'
          ? 1 - smoothstep(0.0, 0.15, returnT)
          : 0;

  // Pharaoh goes bald right as the headdress lifts off, and regains royal dignity as it lands back
  const baldIn = smoothstep(snatchStart + 0.06, snatchStart + 0.28, t);
  const baldOut = 1 - smoothstep(returnEnd - 0.14, returnEnd + 0.06, t);
  const pharaohBaldAmount = clamp01(baldIn * baldOut);

  // Soft damped landing bounce right after the Nemes touches back down on the Pharaoh's head
  const landingElapsed = t - returnEnd;
  const returnLandingBounce =
    landingElapsed >= 0 && landingElapsed < 0.65
      ? Math.sin((landingElapsed / 0.65) * Math.PI) * Math.exp(-landingElapsed * 3.2)
      : 0;

  // Canonical Egyptian bent-arms + golden Ankh + red proportion box during Bar-2 show-off
  // Brief beat right after catching the hat keeps the cute normal dot eyes (matching video 00:01 -> 00:02)
  const poseIn = smoothstep(2.3, 2.58, t);
  const poseOut = 1 - smoothstep(3.82, 4.1, t);
  const egyptPoseAmount = clamp01(poseIn * poseOut);

  const boxIn = smoothstep(2.34, 2.6, t);
  const boxOut = 1 - smoothstep(3.84, 4.1, t);
  const proportionBoxOpacity = clamp01(boxIn * boxOut);

  // Attendants pop "!" exclamation marks shortly after the snatch and relax once returned
  const surpriseIn = smoothstep(1.78, 2.18, t);
  const surpriseOut = 1 - smoothstep(4.78, 5.2, t);
  const surpriseAmount = clamp01(surpriseIn * surpriseOut);

  // Central cartouche ("小幽灵到此一游") gently shimmers while Ghost poses beside it
  const cartoucheReveal = clamp01(0.35 + 0.65 * egyptPoseAmount);

  return {
    headdressPhase,
    snatchT,
    returnT,
    headdressOnGhost,
    pharaohBaldAmount,
    returnLandingBounce,
    egyptPoseAmount,
    proportionBoxOpacity,
    surpriseAmount,
    cartoucheReveal,
  };
}

export function createInitialEgyptPapyrusState(): EgyptPapyrusInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
    pharaohReactionAtMs: null,
    cartoucheGlowAtMs: null,
    attendantWaveAtMs: null,
    draggingScepter: false,
    dragScepterX: SCEPTER_REST_POS.nx,
    dragScepterY: SCEPTER_REST_POS.ny,
    scepterRitualAtMs: null,
    scepterReturnFromX: SCEPTER_REST_POS.nx,
    scepterReturnFromY: SCEPTER_REST_POS.ny,
    scepterReturnAtMs: null,
    scepterReturnDurationMs: SCEPTER_RETURN_DURATION_MS,
    lastScepterReleaseAtMs: null,
    glyphStamps: [],
    nextStampId: 1,
  };
}

/**
 * Evaluates the deterministic position, mode, ritual aura, and automatic return arc
 * of the Pharaoh's golden Was-Scepter at timestamp `nowMs`.
 */
export function evaluateEgyptScepterState(
  state: EgyptPapyrusInteractionState | undefined,
  nowMs: number,
): EgyptScepterEvaluation {
  if (!state) {
    return {
      mode: 'rest',
      nx: SCEPTER_REST_POS.nx,
      ny: SCEPTER_REST_POS.ny,
      tiltRad: 0.05,
      centerProximity: 0,
      inDropZone: false,
      ritualIntensity: 0,
      ritualProgress: 0,
      returnLandingGlow: 0,
      ghostAssistBlend: 0,
    };
  }

  // 1. Active manual drag
  if (state.draggingScepter) {
    const dx = state.dragScepterX - RITUAL_CENTER_POS.nx;
    const dy = state.dragScepterY - RITUAL_CENTER_POS.ny;
    const dist = Math.hypot(dx * 1.15, dy);
    const inDropZone = dist <= RITUAL_TRIGGER_RADIUS;
    const centerProximity = clamp01(1 - dist / 0.32);
    const tiltRad = clamp((state.dragScepterX - SCEPTER_REST_POS.nx) * 0.85, -0.32, 0.32);

    return {
      mode: 'dragging',
      nx: state.dragScepterX,
      ny: state.dragScepterY,
      tiltRad,
      centerProximity,
      inDropZone,
      ritualIntensity: 0,
      ritualProgress: 0,
      returnLandingGlow: 0,
      ghostAssistBlend: 1,
    };
  }

  // 2. Special Center Solar Ritual -> Automatic Golden Return Arc
  if (state.scepterRitualAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.scepterRitualAtMs);

    if (elapsed < RITUAL_DURATION_MS) {
      const progress = clamp01(elapsed / RITUAL_DURATION_MS);
      const snapIn = easeOutCubic(clamp01(elapsed / 320));
      const levitate = Math.sin(elapsed * 0.0055) * 0.014;
      const nx = lerp(state.scepterReturnFromX, RITUAL_CENTER_POS.nx, snapIn);
      const ny = lerp(state.scepterReturnFromY, RITUAL_CENTER_POS.ny, snapIn) + levitate;
      const fadeIn = 0.28 + 0.72 * smoothstep(0.0, 0.12, progress);
      const fadeOut = 1 - smoothstep(0.84, 1.0, progress);
      const ritualIntensity = clamp01(fadeIn * fadeOut);
      const tiltRad = Math.sin(elapsed * 0.0042) * 0.045 * ritualIntensity;

      return {
        mode: 'ritual',
        nx,
        ny,
        tiltRad,
        centerProximity: 1,
        inDropZone: true,
        ritualIntensity,
        ritualProgress: progress,
        returnLandingGlow: 0,
        ghostAssistBlend: 1,
      };
    }

    const retElapsed = elapsed - RITUAL_DURATION_MS;
    if (retElapsed < SCEPTER_RETURN_DURATION_MS) {
      const p = smoothstep(0, 1, retElapsed / SCEPTER_RETURN_DURATION_MS);
      const arcLift = Math.sin(p * Math.PI) * 0.13;
      const nx = lerp(RITUAL_CENTER_POS.nx, SCEPTER_REST_POS.nx, p);
      const ny = lerp(RITUAL_CENTER_POS.ny, SCEPTER_REST_POS.ny, p) - arcLift;
      const tiltRad = -Math.sin(p * Math.PI) * 0.42 + 0.05 * p;

      return {
        mode: 'returning',
        nx,
        ny,
        tiltRad,
        centerProximity: 0,
        inDropZone: false,
        ritualIntensity: 0,
        ritualProgress: 1,
        returnLandingGlow: 0,
        ghostAssistBlend: clamp01(1 - p * 1.15),
      };
    }

    const settleElapsed = retElapsed - SCEPTER_RETURN_DURATION_MS;
    if (settleElapsed < 550) {
      const landingGlow = Math.sin((settleElapsed / 550) * Math.PI) * Math.exp(-settleElapsed / 320);
      return {
        mode: 'rest',
        nx: SCEPTER_REST_POS.nx,
        ny: SCEPTER_REST_POS.ny - landingGlow * 0.012,
        tiltRad: 0.05,
        centerProximity: 0,
        inDropZone: false,
        ritualIntensity: 0,
        ritualProgress: 0,
        returnLandingGlow: clamp01(landingGlow),
        ghostAssistBlend: 0,
      };
    }
  }

  // 3. Snap-back return when dropped outside the center ritual zone
  if (state.scepterReturnAtMs !== null) {
    const retElapsed = Math.max(0, nowMs - state.scepterReturnAtMs);
    const dur = Math.max(200, state.scepterReturnDurationMs);
    if (retElapsed < dur) {
      const p = smoothstep(0, 1, retElapsed / dur);
      const arcLift = Math.sin(p * Math.PI) * 0.065;
      const nx = lerp(state.scepterReturnFromX, SCEPTER_REST_POS.nx, p);
      const ny = lerp(state.scepterReturnFromY, SCEPTER_REST_POS.ny, p) - arcLift;
      const tiltRad = -Math.sin(p * Math.PI) * 0.24 + 0.05 * p;
      return {
        mode: 'returning',
        nx,
        ny,
        tiltRad,
        centerProximity: 0,
        inDropZone: false,
        ritualIntensity: 0,
        ritualProgress: 0,
        returnLandingGlow: 0,
        ghostAssistBlend: 0,
      };
    }
  }

  return {
    mode: 'rest',
    nx: SCEPTER_REST_POS.nx,
    ny: SCEPTER_REST_POS.ny,
    tiltRad: 0.05,
    centerProximity: 0,
    inDropZone: false,
    ritualIntensity: 0,
    ritualProgress: 0,
    returnLandingGlow: 0,
    ghostAssistBlend: 0,
  };
}

export function hitTestEgyptTarget(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
  state?: EgyptPapyrusInteractionState,
  nowMs = 0,
): EgyptHoverTarget {
  const px = nx * w - panelOffsetX;
  const py = ny * h;
  const localNx = px / Math.max(1, w);
  const localNy = py / Math.max(1, h);

  // Exclude top-left stamp card & bottom control dock safe zones
  if (localNx < 0.24 && localNy < 0.16) return null;
  if (localNy < 0.1 || localNy > 0.85) return null;

  // 0. Pharaoh's Golden Was-Scepter (graspable when resting or actively dragging!)
  const scepter = evaluateEgyptScepterState(state, nowMs);
  if (scepter.mode === 'rest' || scepter.mode === 'dragging') {
    const dx = Math.abs(localNx - scepter.nx);
    const dy = Math.abs(localNy - scepter.ny);
    if (dx <= 0.048 && dy <= 0.14) {
      return 'scepter';
    }
  }

  // 1. Pharaoh statue on stepped pedestal (left-center, x ~ 0.365, y ~ 0.48..0.81)
  if (localNx >= 0.315 && localNx <= 0.405 && localNy >= 0.46 && localNy <= 0.82) {
    return 'pharaoh';
  }

  // 2. Central Royal Cartouche ("小幽灵到此一游", x ~ 0.445, y ~ 0.12..0.37)
  if (localNx >= 0.40 && localNx <= 0.49 && localNy >= 0.11 && localNy <= 0.38) {
    return 'cartouche';
  }

  // 3. Temple attendants (left pair: 0.12..0.30, right pair: 0.64..0.84, y ~ 0.50..0.82)
  if (
    localNy >= 0.5 &&
    localNy <= 0.82 &&
    ((localNx >= 0.12 && localNx <= 0.305) || (localNx >= 0.64 && localNx <= 0.84))
  ) {
    return 'attendant';
  }

  // 4. Open papyrus fresco wall surface (inside fluted temple columns)
  if (localNx >= 0.08 && localNx <= 0.92 && localNy >= 0.12 && localNy <= 0.82) {
    return 'scroll';
  }

  return null;
}

export function updateEgyptPapyrusPointer(
  state: EgyptPapyrusInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
  nowMs = 0,
): EgyptPapyrusInteractionState {
  if (state.draggingScepter) {
    const localNx = (nx * w - panelOffsetX) / Math.max(1, w);
    const clampedX = clamp(localNx, 0.11, 0.89);
    const clampedY = clamp(ny, 0.2, 0.74);
    return {
      ...state,
      pointerX: nx,
      pointerY: ny,
      pointerInside: inside,
      hoveredTarget: 'scepter',
      dragScepterX: clampedX,
      dragScepterY: clampedY,
    };
  }

  const hoveredTarget = inside ? hitTestEgyptTarget(nx, ny, w, h, panelOffsetX, state, nowMs) : null;
  return {
    ...state,
    pointerX: nx,
    pointerY: ny,
    pointerInside: inside,
    hoveredTarget,
  };
}

export function beginEgyptPapyrusPointerDown(
  state: EgyptPapyrusInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): { nextState: EgyptPapyrusInteractionState; startedDrag: boolean } {
  const target = hitTestEgyptTarget(nx, ny, w, h, panelOffsetX, state, nowMs);
  if (target !== 'scepter') {
    return { nextState: state, startedDrag: false };
  }

  const localNx = clamp((nx * w - panelOffsetX) / Math.max(1, w), 0.11, 0.89);
  const localNy = clamp(ny, 0.2, 0.74);
  return {
    nextState: {
      ...state,
      draggingScepter: true,
      hoveredTarget: 'scepter',
      dragScepterX: localNx,
      dragScepterY: localNy,
      scepterRitualAtMs: null,
      scepterReturnAtMs: null,
    },
    startedDrag: true,
  };
}

export function endEgyptPapyrusPointerUp(
  state: EgyptPapyrusInteractionState,
  nowMs: number,
): { nextState: EgyptPapyrusInteractionState; triggeredRitual: boolean } {
  if (!state.draggingScepter) {
    return { nextState: state, triggeredRitual: false };
  }

  const dx = state.dragScepterX - RITUAL_CENTER_POS.nx;
  const dy = state.dragScepterY - RITUAL_CENTER_POS.ny;
  const dist = Math.hypot(dx * 1.15, dy);
  const triggeredRitual = dist <= RITUAL_TRIGGER_RADIUS;

  if (triggeredRitual) {
    return {
      nextState: {
        ...state,
        draggingScepter: false,
        scepterRitualAtMs: nowMs,
        scepterReturnFromX: state.dragScepterX,
        scepterReturnFromY: state.dragScepterY,
        scepterReturnAtMs: null,
        scepterReturnDurationMs: SCEPTER_RETURN_DURATION_MS,
        lastScepterReleaseAtMs: nowMs,
      },
      triggeredRitual: true,
    };
  }

  return {
    nextState: {
      ...state,
      draggingScepter: false,
      scepterRitualAtMs: null,
      scepterReturnFromX: state.dragScepterX,
      scepterReturnFromY: state.dragScepterY,
      scepterReturnAtMs: nowMs,
      scepterReturnDurationMs: SCEPTER_SNAPBACK_DURATION_MS,
      lastScepterReleaseAtMs: nowMs,
    },
    triggeredRitual: false,
  };
}

export function recordEgyptPapyrusClick(
  state: EgyptPapyrusInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): {
  nextState: EgyptPapyrusInteractionState;
  kind: 'pharaoh' | 'cartouche' | 'attendant' | 'stamp' | 'ignored';
} {
  // Ignore trailing click event immediately following a scepter drag release
  if (state.lastScepterReleaseAtMs !== null && nowMs - state.lastScepterReleaseAtMs < 220) {
    return { nextState: state, kind: 'ignored' };
  }

  const target = hitTestEgyptTarget(nx, ny, w, h, panelOffsetX, state, nowMs);
  if (!target || target === 'scepter') {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'pharaoh') {
    return {
      nextState: {
        ...state,
        pharaohReactionAtMs: nowMs,
      },
      kind: 'pharaoh',
    };
  }

  if (target === 'cartouche') {
    return {
      nextState: {
        ...state,
        cartoucheGlowAtMs: nowMs,
      },
      kind: 'cartouche',
    };
  }

  if (target === 'attendant') {
    return {
      nextState: {
        ...state,
        attendantWaveAtMs: nowMs,
      },
      kind: 'attendant',
    };
  }

  const localNx = (nx * w - panelOffsetX) / Math.max(1, w);
  const kind = GLYPH_CYCLE[(state.nextStampId - 1) % GLYPH_CYCLE.length];
  const stamp: EgyptGlyphStamp = {
    id: state.nextStampId,
    nx: Math.max(0.1, Math.min(0.9, localNx)),
    ny: Math.max(0.16, Math.min(0.78, ny)),
    kind,
    createdAtMs: nowMs,
  };

  const nextStamps = [...state.glyphStamps, stamp].slice(-MAX_GLYPH_STAMPS);
  return {
    nextState: {
      ...state,
      glyphStamps: nextStamps,
      nextStampId: state.nextStampId + 1,
    },
    kind: 'stamp',
  };
}

export function evaluateEgyptInteractiveBoosts(
  state: EgyptPapyrusInteractionState | undefined,
  nowMs: number,
): { pharaohReaction: number; cartoucheGlow: number; attendantWave: number } {
  if (!state) {
    return { pharaohReaction: 0, cartoucheGlow: 0, attendantWave: 0 };
  }
  const pharaohReaction =
    state.pharaohReactionAtMs !== null
      ? clamp01(1 - (nowMs - state.pharaohReactionAtMs) / 1400)
      : 0;
  const cartoucheGlow =
    state.cartoucheGlowAtMs !== null
      ? clamp01(1 - (nowMs - state.cartoucheGlowAtMs) / 1300)
      : 0;
  const attendantWave =
    state.attendantWaveAtMs !== null
      ? clamp01(1 - (nowMs - state.attendantWaveAtMs) / 1100)
      : 0;
  return { pharaohReaction, cartoucheGlow, attendantWave };
}

export function hasActiveEgyptPapyrusTransient(
  state: EgyptPapyrusInteractionState,
  nowMs: number,
): boolean {
  if (state.draggingScepter) {
    return true;
  }
  if (
    state.scepterRitualAtMs !== null &&
    nowMs - state.scepterRitualAtMs < RITUAL_DURATION_MS + SCEPTER_RETURN_DURATION_MS + 600
  ) {
    return true;
  }
  if (
    state.scepterReturnAtMs !== null &&
    nowMs - state.scepterReturnAtMs < state.scepterReturnDurationMs + 80
  ) {
    return true;
  }
  if (state.pharaohReactionAtMs !== null && nowMs - state.pharaohReactionAtMs < 1450) {
    return true;
  }
  if (state.cartoucheGlowAtMs !== null && nowMs - state.cartoucheGlowAtMs < 1350) {
    return true;
  }
  if (state.attendantWaveAtMs !== null && nowMs - state.attendantWaveAtMs < 1150) {
    return true;
  }
  const latestStamp = state.glyphStamps[state.glyphStamps.length - 1];
  if (latestStamp && nowMs - latestStamp.createdAtMs < 650) {
    return true;
  }
  return false;
}
