export type StainedGlassTarget = 'prism' | 'rose' | 'candelabra' | 'knight' | null;

export interface StainedGlassInteractionState {
  draggingPrism: boolean;
  dragStartX: number;
  dragStartY: number;
  dragMoved: boolean;
  /** Persistent user prism angle override in radians (-0.64 aims high onto knight's visor; +0.28 aims down at nave floor) */
  prismTiltOverride: number | null;
  prismFlashAtMs: number | null;
  roseChimeAtMs: number | null;
  roseChimeCount: number;
  candleFlareAtMs: number | null;
  candleFlareCount: number;
  knightStartleAtMs: number | null;
  knightStartleCount: number;
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: StainedGlassTarget;
}

export interface StainedGlassInteractiveEffects {
  hasPrismOverride: boolean;
  prismTiltRad: number;
  beamTiltRad: number;
  rainbowOnKnight: number;
  prismFlash: number;
  teasePulse: number;
  knightSquintBoost: number;
  shieldRaiseBoost: number;
  headRecoilBoost: number;
  sweatDropBoost: number;
  plumeTwitchBoost: number;
  roseChime: number;
  candleFlare: number;
  knightStartle: number;
}

export const STAINED_GLASS_ROSE_MS = 1450;
export const STAINED_GLASS_CANDLE_MS = 1300;
export const STAINED_GLASS_STARTLE_MS = 1250;
export const STAINED_GLASS_PRISM_FLASH_MS = 900;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function createInitialStainedGlassState(): StainedGlassInteractionState {
  return {
    draggingPrism: false,
    dragStartX: 0.555,
    dragStartY: 0.445,
    dragMoved: false,
    prismTiltOverride: null,
    prismFlashAtMs: null,
    roseChimeAtMs: null,
    roseChimeCount: 0,
    candleFlareAtMs: null,
    candleFlareCount: 0,
    knightStartleAtMs: null,
    knightStartleCount: 0,
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
  };
}

export function getStainedGlassPropBounds(
  w: number,
  h: number,
  panelOffsetX = 0,
  prismTiltRad = 0,
) {
  const bgShift = panelOffsetX * 0.42;
  const midShift = panelOffsetX * 0.78;
  const minDim = Math.min(w, h);

  const rose = {
    x: w * 0.34 + bgShift,
    y: h * 0.175,
    r: minDim * 0.142,
  };

  const prismPivotX = w * 0.555 + midShift;
  const chainLen = h * 0.445;
  const swingAngle = -prismTiltRad * 0.32;
  const prism = {
    pivotX: prismPivotX,
    chainLen,
    x: prismPivotX + Math.sin(swingAngle) * chainLen,
    y: Math.cos(swingAngle) * chainLen,
    r: Math.max(48, minDim * 0.068),
  };

  const candScale = minDim * 0.21;
  const candelabra = {
    x: w * 0.155 + midShift,
    y: h * 0.885,
    halfW: candScale * 0.65,
    topY: h * 0.885 - candScale * 1.85,
    bottomY: h * 0.885 + candScale * 0.08,
  };

  const knightScale = minDim * 0.228;
  const knight = {
    x: w * 0.72 + midShift,
    y: h * 0.555,
    halfW: knightScale * 0.76,
    topY: h * 0.555 - knightScale * 1.12,
    bottomY: h * 0.555 + knightScale * 1.15,
  };

  return { rose, prism, candelabra, knight };
}

export function hitTestStainedGlassScene(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
  prismTiltRad = 0,
): StainedGlassTarget {
  // Exclude top-left stamp card & bottom playback dock
  if ((nx < 0.25 && ny < 0.17) || ny > 0.86) {
    return null;
  }

  const px = nx * w;
  const py = ny * h;
  const { rose, prism, candelabra, knight } = getStainedGlassPropBounds(
    w,
    h,
    panelOffsetX,
    prismTiltRad,
  );

  // 1. Hanging Crystal Prism (highest priority hero interactive prop)
  if (Math.hypot(px - prism.x, py - prism.y) <= prism.r) {
    return 'prism';
  }

  // 2. Grand Rose Window
  if (Math.hypot(px - rose.x, py - rose.y) <= rose.r) {
    return 'rose';
  }

  // 3. Stained-Glass Knight
  if (
    Math.abs(px - knight.x) <= knight.halfW &&
    py >= knight.topY &&
    py <= knight.bottomY
  ) {
    return 'knight';
  }

  // 4. Left Wrought-Iron Candelabra
  if (
    Math.abs(px - candelabra.x) <= candelabra.halfW &&
    py >= candelabra.topY &&
    py <= candelabra.bottomY
  ) {
    return 'candelabra';
  }

  return null;
}

function computePrismTiltFromPointer(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX: number,
): number {
  const midShift = panelOffsetX * 0.78;
  const pivotX = w * 0.555 + midShift;
  const px = nx * w;
  const py = Math.max(h * 0.18, ny * h);
  // Horizontal & vertical steer relative to pivot: dragging right/up tilts prism negatively (beams up to knight visor)
  const swingAngle = Math.atan2(px - pivotX, py);
  const tilt = -swingAngle / 0.34;
  return clamp(tilt, -0.64, 0.3);
}

export function beginStainedGlassPointerDown(
  state: StainedGlassInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
  currentPrismTiltRad = 0,
): { nextState: StainedGlassInteractionState; startedDrag: boolean } {
  const activeTilt = state.prismTiltOverride ?? currentPrismTiltRad;
  const target = hitTestStainedGlassScene(nx, ny, w, h, panelOffsetX, activeTilt);
  if (target !== 'prism') {
    return { nextState: state, startedDrag: false };
  }
  return {
    startedDrag: true,
    nextState: {
      ...state,
      draggingPrism: true,
      dragStartX: nx,
      dragStartY: ny,
      dragMoved: false,
      prismFlashAtMs: nowMs,
      hoveredTarget: 'prism',
      pointerX: nx,
      pointerY: ny,
      pointerInside: true,
    },
  };
}

export function updateStainedGlassPointer(
  state: StainedGlassInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
  currentPrismTiltRad = 0,
): StainedGlassInteractionState {
  if (!inside) {
    return {
      ...state,
      pointerInside: false,
      hoveredTarget: state.draggingPrism ? 'prism' : null,
    };
  }

  if (state.draggingPrism) {
    const moved =
      state.dragMoved || Math.hypot(nx - state.dragStartX, ny - state.dragStartY) > 0.012;
    const nextTilt = moved
      ? computePrismTiltFromPointer(nx, ny, w, h, panelOffsetX)
      : state.prismTiltOverride;
    return {
      ...state,
      pointerX: clamp(nx, 0, 1),
      pointerY: clamp(ny, 0, 1),
      pointerInside: true,
      hoveredTarget: 'prism',
      dragMoved: moved,
      prismTiltOverride: nextTilt,
    };
  }

  const activeTilt = state.prismTiltOverride ?? currentPrismTiltRad;
  const target = hitTestStainedGlassScene(nx, ny, w, h, panelOffsetX, activeTilt);
  return {
    ...state,
    pointerX: clamp(nx, 0, 1),
    pointerY: clamp(ny, 0, 1),
    pointerInside: true,
    hoveredTarget: target,
  };
}

export function endStainedGlassPointerUp(
  state: StainedGlassInteractionState,
  nowMs: number,
): StainedGlassInteractionState {
  if (!state.draggingPrism) {
    return state;
  }
  return {
    ...state,
    draggingPrism: false,
    prismFlashAtMs: nowMs,
  };
}

export function recordStainedGlassClick(
  state: StainedGlassInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
  currentPrismTiltRad = 0,
): { nextState: StainedGlassInteractionState; kind: StainedGlassTarget | 'ignored' } {
  const activeTilt = state.prismTiltOverride ?? currentPrismTiltRad;
  const target = hitTestStainedGlassScene(nx, ny, w, h, panelOffsetX, activeTilt);
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'prism') {
    if (state.dragMoved) {
      return {
        kind: 'prism',
        nextState: { ...state, dragMoved: false, prismFlashAtMs: nowMs },
      };
    }
    // Simple click toggles aiming directly at the Knight's visor (-0.52) vs sweeping down to floor (+0.14)
    const currentlyAimedAtKnight = activeTilt < -0.25;
    const nextTilt = currentlyAimedAtKnight ? 0.14 : -0.52;
    return {
      kind: 'prism',
      nextState: {
        ...state,
        prismTiltOverride: nextTilt,
        prismFlashAtMs: nowMs,
      },
    };
  }

  if (target === 'rose') {
    return {
      kind: 'rose',
      nextState: {
        ...state,
        roseChimeAtMs: nowMs,
        roseChimeCount: state.roseChimeCount + 1,
      },
    };
  }

  if (target === 'candelabra') {
    return {
      kind: 'candelabra',
      nextState: {
        ...state,
        candleFlareAtMs: nowMs,
        candleFlareCount: state.candleFlareCount + 1,
      },
    };
  }

  return {
    kind: 'knight',
    nextState: {
      ...state,
      knightStartleAtMs: nowMs,
      knightStartleCount: state.knightStartleCount + 1,
    },
  };
}

export function evaluateStainedGlassEffects(
  state: StainedGlassInteractionState,
  nowMs: number,
): StainedGlassInteractiveEffects {
  const hasPrismOverride = state.prismTiltOverride !== null;
  const prismTiltRad = state.prismTiltOverride ?? 0;

  let prismFlashPulse = 0;
  if (state.prismFlashAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.prismFlashAtMs);
    if (elapsed < STAINED_GLASS_PRISM_FLASH_MS) {
      prismFlashPulse = Math.pow(1 - elapsed / STAINED_GLASS_PRISM_FLASH_MS, 1.5);
    }
  }

  // Negative prismTiltRad bends the refracted rainbow beam upward onto the knight's visor!
  const beamTiltRad = hasPrismOverride ? clamp(-prismTiltRad * 0.56, -0.18, 0.34) : 0;
  const rainbowOnKnight = hasPrismOverride
    ? smoothstep(-0.18, -0.44, prismTiltRad)
    : 0;
  const teasePulse = hasPrismOverride
    ? clamp(smoothstep(-0.38, -0.56, prismTiltRad) * 0.88, 0, 1)
    : 0;
  const prismFlash = hasPrismOverride
    ? clamp(rainbowOnKnight * 0.85 + prismFlashPulse * 0.45 + (state.draggingPrism ? 0.25 : 0), 0, 1)
    : prismFlashPulse;

  let roseChime = 0;
  if (state.roseChimeAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.roseChimeAtMs);
    if (elapsed < STAINED_GLASS_ROSE_MS) {
      const u = elapsed / STAINED_GLASS_ROSE_MS;
      roseChime = clamp(Math.sin(Math.min(1, u * 1.15) * Math.PI) * (1 - u * 0.35), 0, 1);
    }
  }

  let candleFlare = 0;
  if (state.candleFlareAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.candleFlareAtMs);
    if (elapsed < STAINED_GLASS_CANDLE_MS) {
      const u = elapsed / STAINED_GLASS_CANDLE_MS;
      candleFlare = clamp(Math.sin(u * Math.PI) * (1 - u * 0.22), 0, 1);
    }
  }

  let knightStartle = 0;
  if (state.knightStartleAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.knightStartleAtMs);
    if (elapsed < STAINED_GLASS_STARTLE_MS) {
      const u = elapsed / STAINED_GLASS_STARTLE_MS;
      knightStartle = clamp(u < 0.12 ? u / 0.12 : Math.pow(1 - (u - 0.12) / 0.88, 1.5), 0, 1);
    }
  }

  const knightSquintBoost = clamp(Math.max(rainbowOnKnight, knightStartle * 0.95), 0, 1);
  const shieldRaiseBoost = clamp(Math.max(rainbowOnKnight * 0.96, knightStartle), 0, 1);
  const headRecoilBoost = clamp(Math.max(rainbowOnKnight * 0.82, knightStartle * 0.85), 0, 1);
  const sweatDropBoost = clamp(Math.max(teasePulse * 0.95, knightStartle * 0.72), 0, 1);
  const plumeTwitchBoost =
    (rainbowOnKnight > 0.25 || knightStartle > 0.1)
      ? Math.sin((nowMs / 1000) * 19.0) * Math.max(rainbowOnKnight, knightStartle)
      : 0;

  return {
    hasPrismOverride,
    prismTiltRad,
    beamTiltRad,
    rainbowOnKnight,
    prismFlash,
    teasePulse,
    knightSquintBoost,
    shieldRaiseBoost,
    headRecoilBoost,
    sweatDropBoost,
    plumeTwitchBoost,
    roseChime,
    candleFlare,
    knightStartle,
  };
}

export function hasActiveStainedGlassTransient(
  state: StainedGlassInteractionState,
  nowMs: number,
): boolean {
  if (
    state.prismFlashAtMs !== null &&
    nowMs - state.prismFlashAtMs < STAINED_GLASS_PRISM_FLASH_MS
  ) {
    return true;
  }
  if (state.roseChimeAtMs !== null && nowMs - state.roseChimeAtMs < STAINED_GLASS_ROSE_MS) {
    return true;
  }
  if (
    state.candleFlareAtMs !== null &&
    nowMs - state.candleFlareAtMs < STAINED_GLASS_CANDLE_MS
  ) {
    return true;
  }
  if (
    state.knightStartleAtMs !== null &&
    nowMs - state.knightStartleAtMs < STAINED_GLASS_STARTLE_MS
  ) {
    return true;
  }
  return false;
}
