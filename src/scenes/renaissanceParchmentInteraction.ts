/**
 * Pure deterministic choreography & pointer-interaction state for Era 07:
 * Renaissance Parchment Codex (约1500).
 *
 * Interactive props on the Da Vinci codex spread:
 * - 'ornithopter': Click to launch Da Vinci's flying machine in a soaring parchment loop.
 * - 'gears': Click to wind up the 3-gear clockwork & anchor escapement pendulum train.
 * - 'vitruvian': Click to illuminate the Vitruvian golden-ratio study & Ghost dual-arm pose.
 * - 'quill': Grab & drag the goose-quill pen across the vellum to sketch live iron-gall
 *   calligraphy ink trails (Ghost tracks the nib); releases smoothly back into the inkwell.
 * - 'compass': Click the brass dividers compass to toggle the full-folio Golden-Ratio overlay.
 * - 'polyhedron': Click Leonardo's 3D De Divina Proportione solid to cycle geometric forms & spin.
 * - 'seal': Click the crimson wax seal to press a gilded wax seal impression burst.
 * - 'folio': Click open parchment to stamp sanguigna red-chalk Da Vinci marginalia sketches.
 */

export type RenaissanceHoverTarget =
  | 'ornithopter'
  | 'gears'
  | 'vitruvian'
  | 'quill'
  | 'compass'
  | 'polyhedron'
  | 'seal'
  | 'folio'
  | null;

export type RenaissanceStampKind = 'spiral' | 'compass-rose' | 'star-poly' | 'wing-sketch';
export type RenaissanceQuillMode = 'rest' | 'dragging' | 'returning';

export const QUILL_REST_POS = { nx: 0.865, ny: 0.48 } as const;
export const COMPASS_POS = { nx: 0.255, ny: 0.445 } as const;
export const POLYHEDRON_POS = { nx: 0.76, ny: 0.69 } as const;
export const WAX_SEAL_POS = { nx: 0.885, ny: 0.745 } as const;
export const QUILL_RETURN_DURATION_MS = 680;
export const POLYHEDRON_COUNT = 4;

export interface RenaissanceInkPoint {
  nx: number;
  ny: number;
}

export interface RenaissanceInkStroke {
  id: number;
  points: readonly RenaissanceInkPoint[];
  createdAtMs: number;
}

export interface RenaissanceSketchStamp {
  id: number;
  nx: number;
  ny: number;
  kind: RenaissanceStampKind;
  createdAtMs: number;
}

export interface RenaissanceParchmentInteractionState {
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: RenaissanceHoverTarget;
  ornithopterLaunchAtMs: number | null;
  gearSpinAtMs: number | null;
  goldenPulseAtMs: number | null;
  /** Brass dividers compass full-folio golden-ratio construction toggle */
  goldenOverlayActive: boolean;
  compassSweepAtMs: number | null;
  /** Rotating 3D De Divina Proportione geometric solid index (0..3) */
  polyhedronIndex: number;
  polyhedronSpinAtMs: number | null;
  /** Embossed crimson wax seal stamp burst */
  sealStampAtMs: number | null;
  /** Interactive Goose-Quill Pen dragging & live iron-gall calligraphy strokes */
  draggingQuill: boolean;
  dragQuillX: number;
  dragQuillY: number;
  quillReturnFromX: number;
  quillReturnFromY: number;
  quillReturnAtMs: number | null;
  lastQuillReleaseAtMs: number | null;
  inkStrokes: readonly RenaissanceInkStroke[];
  nextStrokeId: number;
  /** Open-folio sanguigna red-chalk marginalia stamps */
  sketchStamps: readonly RenaissanceSketchStamp[];
  nextStampId: number;
}

export interface RenaissanceParchmentChoreography {
  /** 0..1 Vitruvian circle & golden-ratio proportion ring illuminates around the ghost */
  vitruvianGlow: number;
  /** 0..1 Da Vinci ornithopter flying machine lifts off the folio and arcs skyward */
  ornithopterFlight: number;
  /** Wing flap angle (radians) of the inked ornithopter wings */
  wingFlapRad: number;
  /** Continuous mechanical bevel-gear rotation angle (radians) */
  gearAngleRad: number;
  /** Oscillating anchor-escapement pendulum swing angle (radians) */
  pendulumRad: number;
}

export interface RenaissanceQuillEvaluation {
  mode: RenaissanceQuillMode;
  nx: number;
  ny: number;
  tiltRad: number;
  dipGlow: number;
}

const MAX_INK_STROKES = 10;
const MAX_POINTS_PER_STROKE = 48;
const MAX_SKETCH_STAMPS = 10;
const STAMP_CYCLE: readonly RenaissanceStampKind[] = [
  'spiral',
  'compass-rose',
  'star-poly',
  'wing-sketch',
];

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

/**
 * Evaluates Bar-2 choreography for Renaissance Parchment Codex (0..6s).
 * Ghost poses inside the Vitruvian geometric circle (2.0..3.6s) and taps Da Vinci's
 * inked ornithopter flying-machine sketch so it flaps off the vellum margin (2.4..4.4s).
 */
export function evaluateRenaissanceParchmentChoreography(
  localTime: number,
): RenaissanceParchmentChoreography {
  const vitIn = smoothstep(1.95, 2.55, localTime);
  const vitOut = 1 - smoothstep(3.55, 4.2, localTime);
  const vitruvianGlow = clamp01(vitIn * vitOut);

  const ornithopterFlight = smoothstep(2.4, 4.35, localTime);
  const flapSpeed = 5.5 + (ornithopterFlight > 0.02 && ornithopterFlight < 0.98 ? 16.5 : 0);
  const wingFlapRad =
    Math.sin(localTime * flapSpeed) * (0.14 + 0.56 * Math.sin(ornithopterFlight * Math.PI));

  const gearAngleRad = localTime * 0.72 + vitruvianGlow * 1.1;
  const pendulumRad = Math.sin(localTime * Math.PI * 2.0) * (0.18 + vitruvianGlow * 0.08);

  return {
    vitruvianGlow,
    ornithopterFlight,
    wingFlapRad,
    gearAngleRad,
    pendulumRad,
  };
}

export function createInitialRenaissanceParchmentState(): RenaissanceParchmentInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
    ornithopterLaunchAtMs: null,
    gearSpinAtMs: null,
    goldenPulseAtMs: null,
    goldenOverlayActive: false,
    compassSweepAtMs: null,
    polyhedronIndex: 0,
    polyhedronSpinAtMs: null,
    sealStampAtMs: null,
    draggingQuill: false,
    dragQuillX: QUILL_REST_POS.nx,
    dragQuillY: QUILL_REST_POS.ny,
    quillReturnFromX: QUILL_REST_POS.nx,
    quillReturnFromY: QUILL_REST_POS.ny,
    quillReturnAtMs: null,
    lastQuillReleaseAtMs: null,
    inkStrokes: [],
    nextStrokeId: 1,
    sketchStamps: [],
    nextStampId: 1,
  };
}

export function evaluateRenaissanceQuillState(
  state: RenaissanceParchmentInteractionState | undefined,
  nowMs: number,
): RenaissanceQuillEvaluation {
  if (!state) {
    return {
      mode: 'rest',
      nx: QUILL_REST_POS.nx,
      ny: QUILL_REST_POS.ny,
      tiltRad: 0.42,
      dipGlow: 0,
    };
  }

  if (state.draggingQuill) {
    const tiltRad = clamp(0.28 + (state.dragQuillX - 0.5) * 0.35, 0.08, 0.62);
    return {
      mode: 'dragging',
      nx: state.dragQuillX,
      ny: state.dragQuillY,
      tiltRad,
      dipGlow: 0.65,
    };
  }

  if (state.quillReturnAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.quillReturnAtMs);
    if (elapsed < QUILL_RETURN_DURATION_MS) {
      const p = smoothstep(0, 1, elapsed / QUILL_RETURN_DURATION_MS);
      const lift = Math.sin(p * Math.PI) * 0.085;
      return {
        mode: 'returning',
        nx: lerp(state.quillReturnFromX, QUILL_REST_POS.nx, p),
        ny: lerp(state.quillReturnFromY, QUILL_REST_POS.ny, p) - lift,
        tiltRad: lerp(0.22, 0.42, p) - Math.sin(p * Math.PI) * 0.18,
        dipGlow: 0.35 * (1 - p),
      };
    }
    const settle = elapsed - QUILL_RETURN_DURATION_MS;
    if (settle < 420) {
      const glow = Math.sin((settle / 420) * Math.PI) * Math.exp(-settle / 260);
      return {
        mode: 'rest',
        nx: QUILL_REST_POS.nx,
        ny: QUILL_REST_POS.ny,
        tiltRad: 0.42 - glow * 0.08,
        dipGlow: clamp01(glow),
      };
    }
  }

  return {
    mode: 'rest',
    nx: QUILL_REST_POS.nx,
    ny: QUILL_REST_POS.ny,
    tiltRad: 0.42,
    dipGlow: 0,
  };
}

export function hitTestRenaissanceTarget(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
  state?: RenaissanceParchmentInteractionState,
  nowMs = 0,
): RenaissanceHoverTarget {
  const px = nx * w - panelOffsetX;
  const py = ny * h;
  const localNx = px / Math.max(1, w);
  const localNy = py / Math.max(1, h);
  const aspect = w / Math.max(1, h);

  // Exclude top-left stamp card & bottom control dock safe zones
  if (localNx < 0.24 && localNy < 0.16) return null;
  if (localNy < 0.06 || localNy > 0.855) return null;
  if (localNx < 0.04 || localNx > 0.96) return null;

  // 1. Goose-Quill Pen & Brass Inkwell (live grab/drag target checked first!)
  const quill = evaluateRenaissanceQuillState(state, nowMs);
  const quillDist = Math.hypot((localNx - quill.nx) * aspect, localNy - (quill.ny - 0.02));
  if (quillDist < 0.095) {
    return 'quill';
  }

  // 2. Da Vinci ornithopter flying machine (upper-right folio sketch)
  const birdDist = Math.hypot((localNx - 0.74) * aspect, localNy - 0.34);
  if (birdDist < 0.15) {
    return 'ornithopter';
  }

  // 3. Mechanical 3-gear + pendulum clockwork cluster (lower-left architectural study)
  const gearDist = Math.hypot((localNx - 0.22) * aspect, localNy - 0.68);
  if (gearDist < 0.14) {
    return 'gears';
  }

  // 4. Brass Dividers Compass (mid-left golden-ratio caliper toggle)
  const compassDist = Math.hypot(
    (localNx - COMPASS_POS.nx) * aspect,
    localNy - COMPASS_POS.ny,
  );
  if (compassDist < 0.09) {
    return 'compass';
  }

  // 5. Rotating 3D De Divina Proportione Polyhedron (lower-right study)
  const polyDist = Math.hypot(
    (localNx - POLYHEDRON_POS.nx) * aspect,
    localNy - POLYHEDRON_POS.ny,
  );
  if (polyDist < 0.095) {
    return 'polyhedron';
  }

  // 6. Embossed Crimson Wax Seal (bottom-right corner)
  const sealDist = Math.hypot(
    (localNx - WAX_SEAL_POS.nx) * aspect,
    localNy - WAX_SEAL_POS.ny,
  );
  if (sealDist < 0.075) {
    return 'seal';
  }

  // 7. Central Vitruvian circle & golden-ratio study frame
  const vitDist = Math.hypot((localNx - 0.5) * aspect, localNy - 0.52);
  if (vitDist < 0.23) {
    return 'vitruvian';
  }

  // 8. Open parchment surface for sanguigna red-chalk marginalia stamping
  return 'folio';
}

export function updateRenaissanceParchmentPointer(
  state: RenaissanceParchmentInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
  nowMs = 0,
): RenaissanceParchmentInteractionState {
  if (state.draggingQuill) {
    const localNx = clamp((nx * w - panelOffsetX) / Math.max(1, w), 0.06, 0.94);
    const localNy = clamp(ny, 0.08, 0.84);
    let nextStrokes = state.inkStrokes;

    if (nextStrokes.length > 0) {
      const last = nextStrokes[nextStrokes.length - 1];
      const distFromWell = Math.hypot(localNx - QUILL_REST_POS.nx, localNy - QUILL_REST_POS.ny);
      if (last.points.length > 0 || distFromWell > 0.032) {
        const prevPt = last.points[last.points.length - 1];
        const stepDist = prevPt ? Math.hypot(localNx - prevPt.nx, localNy - prevPt.ny) : 1;
        if (stepDist >= 0.0075 && last.points.length < MAX_POINTS_PER_STROKE) {
          const updatedStroke: RenaissanceInkStroke = {
            ...last,
            points: [...last.points, { nx: localNx, ny: localNy }],
          };
          nextStrokes = [...nextStrokes.slice(0, -1), updatedStroke];
        }
      }
    }

    return {
      ...state,
      pointerX: nx,
      pointerY: ny,
      pointerInside: inside,
      hoveredTarget: 'quill',
      dragQuillX: localNx,
      dragQuillY: localNy,
      inkStrokes: nextStrokes,
    };
  }

  const hoveredTarget = inside
    ? hitTestRenaissanceTarget(nx, ny, w, h, panelOffsetX, state, nowMs)
    : null;
  return {
    ...state,
    pointerX: nx,
    pointerY: ny,
    pointerInside: inside,
    hoveredTarget,
  };
}

export function beginRenaissancePointerDown(
  state: RenaissanceParchmentInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): { nextState: RenaissanceParchmentInteractionState; startedDrag: boolean } {
  const target = hitTestRenaissanceTarget(nx, ny, w, h, panelOffsetX, state, nowMs);
  if (target !== 'quill') {
    return { nextState: state, startedDrag: false };
  }

  const localNx = clamp((nx * w - panelOffsetX) / Math.max(1, w), 0.06, 0.94);
  const localNy = clamp(ny, 0.08, 0.84);
  const newStroke: RenaissanceInkStroke = {
    id: state.nextStrokeId,
    points: [],
    createdAtMs: nowMs,
  };
  const nextStrokes = [...state.inkStrokes, newStroke].slice(-MAX_INK_STROKES);

  return {
    nextState: {
      ...state,
      draggingQuill: true,
      hoveredTarget: 'quill',
      dragQuillX: localNx,
      dragQuillY: localNy,
      quillReturnAtMs: null,
      inkStrokes: nextStrokes,
      nextStrokeId: state.nextStrokeId + 1,
    },
    startedDrag: true,
  };
}

export function endRenaissancePointerUp(
  state: RenaissanceParchmentInteractionState,
  nowMs: number,
): { nextState: RenaissanceParchmentInteractionState; drewStroke: boolean } {
  if (!state.draggingQuill) {
    return { nextState: state, drewStroke: false };
  }

  const last = state.inkStrokes[state.inkStrokes.length - 1];
  const drewStroke = Boolean(last && last.points.length >= 2);
  // Drop tiny 1-point accidental taps so the parchment stays crisp
  const cleanedStrokes = drewStroke ? state.inkStrokes : state.inkStrokes.slice(0, -1);

  return {
    nextState: {
      ...state,
      draggingQuill: false,
      quillReturnFromX: state.dragQuillX,
      quillReturnFromY: state.dragQuillY,
      quillReturnAtMs: nowMs,
      lastQuillReleaseAtMs: nowMs,
      inkStrokes: cleanedStrokes,
    },
    drewStroke,
  };
}

export function recordRenaissanceParchmentClick(
  state: RenaissanceParchmentInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): {
  nextState: RenaissanceParchmentInteractionState;
  kind:
    | 'ornithopter'
    | 'gears'
    | 'vitruvian'
    | 'compass'
    | 'polyhedron'
    | 'seal'
    | 'stamp'
    | 'ignored';
} {
  if (state.lastQuillReleaseAtMs !== null && nowMs - state.lastQuillReleaseAtMs < 220) {
    return { nextState: state, kind: 'ignored' };
  }

  const target = hitTestRenaissanceTarget(nx, ny, w, h, panelOffsetX, state, nowMs);
  if (!target || target === 'quill') {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'ornithopter') {
    return {
      nextState: { ...state, ornithopterLaunchAtMs: nowMs },
      kind: 'ornithopter',
    };
  }

  if (target === 'gears') {
    return {
      nextState: { ...state, gearSpinAtMs: nowMs },
      kind: 'gears',
    };
  }

  if (target === 'vitruvian') {
    return {
      nextState: { ...state, goldenPulseAtMs: nowMs },
      kind: 'vitruvian',
    };
  }

  if (target === 'compass') {
    return {
      nextState: {
        ...state,
        goldenOverlayActive: !state.goldenOverlayActive,
        compassSweepAtMs: nowMs,
      },
      kind: 'compass',
    };
  }

  if (target === 'polyhedron') {
    return {
      nextState: {
        ...state,
        polyhedronIndex: (state.polyhedronIndex + 1) % POLYHEDRON_COUNT,
        polyhedronSpinAtMs: nowMs,
      },
      kind: 'polyhedron',
    };
  }

  if (target === 'seal') {
    return {
      nextState: {
        ...state,
        sealStampAtMs: nowMs,
      },
      kind: 'seal',
    };
  }

  const localNx = clamp((nx * w - panelOffsetX) / Math.max(1, w), 0.08, 0.92);
  const localNy = clamp(ny, 0.12, 0.82);
  const stamp: RenaissanceSketchStamp = {
    id: state.nextStampId,
    nx: localNx,
    ny: localNy,
    kind: STAMP_CYCLE[(state.nextStampId - 1) % STAMP_CYCLE.length],
    createdAtMs: nowMs,
  };
  return {
    nextState: {
      ...state,
      sketchStamps: [...state.sketchStamps, stamp].slice(-MAX_SKETCH_STAMPS),
      nextStampId: state.nextStampId + 1,
    },
    kind: 'stamp',
  };
}

export function evaluateRenaissanceInteractiveBoosts(
  state: RenaissanceParchmentInteractionState | undefined,
  nowMs: number,
): {
  ornithopterBoost: number;
  gearBoostRad: number;
  goldenPulse: number;
  compassSweep: number;
  polyhedronSpinRad: number;
  sealBurst: number;
} {
  if (!state) {
    return {
      ornithopterBoost: 0,
      gearBoostRad: 0,
      goldenPulse: 0,
      compassSweep: 0,
      polyhedronSpinRad: 0,
      sealBurst: 0,
    };
  }
  const ornithopterBoost =
    state.ornithopterLaunchAtMs !== null
      ? Math.sin(clamp01((nowMs - state.ornithopterLaunchAtMs) / 1600) * Math.PI)
      : 0;
  const gearProgress =
    state.gearSpinAtMs !== null ? clamp01((nowMs - state.gearSpinAtMs) / 1400) : 1;
  const gearBoostRad =
    state.gearSpinAtMs !== null ? (1 - Math.pow(1 - gearProgress, 3)) * Math.PI * 1.6 : 0;
  const goldenPulse =
    state.goldenPulseAtMs !== null
      ? clamp01(1 - (nowMs - state.goldenPulseAtMs) / 1200)
      : 0;
  const compassSweep =
    state.compassSweepAtMs !== null
      ? clamp01(1 - (nowMs - state.compassSweepAtMs) / 1100)
      : 0;
  const polyProgress =
    state.polyhedronSpinAtMs !== null ? clamp01((nowMs - state.polyhedronSpinAtMs) / 1000) : 1;
  const polyhedronSpinRad =
    state.polyhedronSpinAtMs !== null
      ? (1 - Math.pow(1 - polyProgress, 3)) * Math.PI * 2.0
      : 0;
  const sealBurst =
    state.sealStampAtMs !== null
      ? clamp01(1 - (nowMs - state.sealStampAtMs) / 1050)
      : 0;

  return {
    ornithopterBoost,
    gearBoostRad,
    goldenPulse,
    compassSweep,
    polyhedronSpinRad,
    sealBurst,
  };
}

export function hasActiveRenaissanceParchmentTransient(
  state: RenaissanceParchmentInteractionState,
  nowMs: number,
): boolean {
  if (state.draggingQuill) {
    return true;
  }
  if (
    state.quillReturnAtMs !== null &&
    nowMs - state.quillReturnAtMs < QUILL_RETURN_DURATION_MS + 450
  ) {
    return true;
  }
  if (state.ornithopterLaunchAtMs !== null && nowMs - state.ornithopterLaunchAtMs < 1650) {
    return true;
  }
  if (state.gearSpinAtMs !== null && nowMs - state.gearSpinAtMs < 1450) {
    return true;
  }
  if (state.goldenPulseAtMs !== null && nowMs - state.goldenPulseAtMs < 1250) {
    return true;
  }
  if (state.compassSweepAtMs !== null && nowMs - state.compassSweepAtMs < 1150) {
    return true;
  }
  if (state.polyhedronSpinAtMs !== null && nowMs - state.polyhedronSpinAtMs < 1050) {
    return true;
  }
  if (state.sealStampAtMs !== null && nowMs - state.sealStampAtMs < 1100) {
    return true;
  }
  const latestStamp = state.sketchStamps[state.sketchStamps.length - 1];
  if (latestStamp && nowMs - latestStamp.createdAtMs < 650) {
    return true;
  }
  return false;
}
