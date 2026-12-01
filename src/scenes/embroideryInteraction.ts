export type EmbroideryHoverTarget = 'thread' | 'peony-0' | 'peony-1' | 'peony-2' | 'willow' | null;

export interface EmbroideryInteractionState {
  draggingThread: boolean;
  /** Dragged pinch point in scene-local coordinates relative to crane wing anchor (in px) */
  dragOffsetX: number;
  dragOffsetY: number;
  /** Normalized 0..1 active user pull amount while dragging */
  dragPullAmount: number;
  /** Timestamp of last gold thread release or pluck click (drives elastic spring-twang decay) */
  twangAtMs: number | null;
  twangStrength: number;
  /** Last click timestamps for the 3 embroidered peonies (0: bottom-left, 1: bottom-right, 2: top-right) */
  peonyPulseAtMs: [number | null, number | null, number | null];
  /** Last click timestamp for the weeping willow fronds */
  willowGustAtMs: number | null;
  pluckCount: number;
  pointerX: number;
  pointerY: number;
  pointerInside: boolean;
  hoveredTarget: EmbroideryHoverTarget;
  dragMoved: boolean;
  dragStartX: number;
  dragStartY: number;
}

export interface EmbroideryInteractiveEffects {
  activeDrag: boolean;
  /** Screen-space offset from crane anchor when user is actively dragging the thread */
  dragOffsetX: number;
  dragOffsetY: number;
  /** 0..1 extra tension boost for Canvas2D + WebGL uThreadTension */
  threadTensionBoost: number;
  /** 0..1 extra loose curl boost right after releasing the thread */
  threadLooseBoost: number;
  /** -1..+1 underdamped spring-twang vibration after release or click-pluck */
  threadVibrationBoost: number;
  /** 0..1 silk pucker boost for Canvas2D + WebGL uFabricPucker */
  fabricPuckerBoost: number;
  /** 0..1 unraveled golden stitches boost */
  unravelBoost: number;
  /** 0..1 crane glancing over at the tugged gold wing thread */
  craneGlanceBoost: number;
  /** 0..1 gentle pat/sparkle settle ring after twang subsides */
  patSparkleBoost: number;
  /** Per-peony 0..1 shimmer & golden pollen burst intensity */
  peonyPulses: [number, number, number];
  /** 0..1 extra willow silk breeze sway amplitude */
  willowGust: number;
}

export const EMBROIDERY_TWANG_MS = 1550;
export const EMBROIDERY_PEONY_MS = 1250;
export const EMBROIDERY_WILLOW_MS = 1550;

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createInitialEmbroideryState(): EmbroideryInteractionState {
  return {
    draggingThread: false,
    dragOffsetX: 0,
    dragOffsetY: 0,
    dragPullAmount: 0,
    twangAtMs: null,
    twangStrength: 0,
    peonyPulseAtMs: [null, null, null],
    willowGustAtMs: null,
    pluckCount: 0,
    pointerX: 0.5,
    pointerY: 0.5,
    pointerInside: false,
    hoveredTarget: null,
    dragMoved: false,
    dragStartX: 0.5,
    dragStartY: 0.5,
  };
}

export function getEmbroideryAnchorMetrics(w: number, h: number, panelOffsetX = 0) {
  const craneShift = panelOffsetX * 0.75;
  const hoopShift = panelOffsetX * 0.42;
  const craneScale = Math.min(w, h) * 0.258;
  const craneCx = w * 0.66 + craneShift;
  const craneCy = h * 0.54;
  // Matches anchorX = -s * 0.24, anchorY = -s * 0.02 inside drawEmbroideredCrane
  const anchorX = craneCx - craneScale * 0.24;
  const anchorY = craneCy - craneScale * 0.02;

  const minDim = Math.min(w, h);
  const peonies: readonly { x: number; y: number; r: number }[] = [
    { x: w * 0.14 + hoopShift, y: h * 0.8, r: minDim * 0.095 },
    { x: w * 0.87 + hoopShift, y: h * 0.76, r: minDim * 0.088 },
    { x: w * 0.84 + hoopShift, y: h * 0.14, r: minDim * 0.075 },
  ];

  const willow = {
    x: w * 0.28 + hoopShift,
    y: h * 0.2,
    rx: w * 0.09,
    ry: h * 0.14,
  };

  return { craneScale, anchorX, anchorY, peonies, willow };
}

export function hitTestEmbroideryScene(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
): EmbroideryHoverTarget {
  // Exclude top-left stamp card & bottom playback dock
  if ((nx < 0.25 && ny < 0.17) || ny > 0.87) {
    return null;
  }

  const px = nx * w;
  const py = ny * h;
  const { craneScale, anchorX, anchorY, peonies, willow } = getEmbroideryAnchorMetrics(
    w,
    h,
    panelOffsetX,
  );

  // Generous hit area around the crane's golden wing thread & anchor eye
  const threadCenterX = anchorX - craneScale * 0.14;
  const threadCenterY = anchorY - craneScale * 0.04;
  const threadRx = Math.max(66, craneScale * 0.46);
  const threadRy = Math.max(52, craneScale * 0.32);
  const tdx = (px - threadCenterX) / threadRx;
  const tdy = (py - threadCenterY) / threadRy;
  if (tdx * tdx + tdy * tdy <= 1) {
    return 'thread';
  }

  // Check 3 embroidered peonies
  for (let i = 0; i < peonies.length; i++) {
    const p = peonies[i];
    if (Math.hypot(px - p.x, py - p.y) <= p.r) {
      return i === 0 ? 'peony-0' : i === 1 ? 'peony-1' : 'peony-2';
    }
  }

  // Check weeping willow fronds in upper-left
  const wdx = (px - willow.x) / Math.max(1, willow.rx);
  const wdy = (py - willow.y) / Math.max(1, willow.ry);
  if (wdx * wdx + wdy * wdy <= 1) {
    return 'willow';
  }

  return null;
}

function computeThreadDragFromPointer(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX: number,
) {
  const { craneScale, anchorX, anchorY } = getEmbroideryAnchorMetrics(w, h, panelOffsetX);
  const px = nx * w;
  const py = ny * h;
  const maxReach = Math.max(115, craneScale * 1.15);
  let dx = px - anchorX;
  let dy = py - anchorY;
  // Bias pull mostly leftward/outward from the wing anchor, while allowing natural 360-ish play
  const dist = Math.hypot(dx, dy);
  if (dist > maxReach) {
    const k = maxReach / dist;
    dx *= k;
    dy *= k;
  }
  const pullAmount = clamp(dist / Math.max(1, maxReach * 0.82), 0.12, 1);
  return { dx, dy, pullAmount };
}

export function beginEmbroideryPointerDown(
  state: EmbroideryInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
): { nextState: EmbroideryInteractionState; startedDrag: boolean } {
  const target = hitTestEmbroideryScene(nx, ny, w, h, panelOffsetX);
  if (target !== 'thread') {
    return { nextState: state, startedDrag: false };
  }
  const drag = computeThreadDragFromPointer(nx, ny, w, h, panelOffsetX);
  return {
    startedDrag: true,
    nextState: {
      ...state,
      draggingThread: true,
      dragOffsetX: drag.dx,
      dragOffsetY: drag.dy,
      dragPullAmount: drag.pullAmount,
      dragMoved: false,
      dragStartX: nx,
      dragStartY: ny,
      hoveredTarget: 'thread',
      pointerX: nx,
      pointerY: ny,
      pointerInside: true,
    },
  };
}

export function updateEmbroideryPointer(
  state: EmbroideryInteractionState,
  nx: number,
  ny: number,
  inside: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
): EmbroideryInteractionState {
  if (!inside) {
    return {
      ...state,
      pointerInside: false,
      hoveredTarget: state.draggingThread ? 'thread' : null,
    };
  }

  if (state.draggingThread) {
    const drag = computeThreadDragFromPointer(nx, ny, w, h, panelOffsetX);
    const moved =
      state.dragMoved || Math.hypot(nx - state.dragStartX, ny - state.dragStartY) > 0.012;
    return {
      ...state,
      pointerX: clamp(nx, 0, 1),
      pointerY: clamp(ny, 0, 1),
      pointerInside: true,
      hoveredTarget: 'thread',
      dragOffsetX: drag.dx,
      dragOffsetY: drag.dy,
      dragPullAmount: drag.pullAmount,
      dragMoved: moved,
    };
  }

  const target = hitTestEmbroideryScene(nx, ny, w, h, panelOffsetX);
  return {
    ...state,
    pointerX: clamp(nx, 0, 1),
    pointerY: clamp(ny, 0, 1),
    pointerInside: true,
    hoveredTarget: target,
  };
}

export function endEmbroideryPointerUp(
  state: EmbroideryInteractionState,
  nowMs: number,
): EmbroideryInteractionState {
  if (!state.draggingThread) {
    return state;
  }
  const releaseStrength = clamp(Math.max(0.62, state.dragPullAmount), 0.62, 1);
  return {
    ...state,
    draggingThread: false,
    dragPullAmount: 0,
    twangAtMs: nowMs,
    twangStrength: releaseStrength,
    pluckCount: state.pluckCount + 1,
  };
}

export function recordEmbroideryClick(
  state: EmbroideryInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): { nextState: EmbroideryInteractionState; kind: EmbroideryHoverTarget | 'ignored' } {
  const target = hitTestEmbroideryScene(nx, ny, w, h, panelOffsetX);
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'thread') {
    // If just released from a drag, pointerUp already triggered the twang; still allow direct click-pluck!
    if (state.twangAtMs !== null && nowMs - state.twangAtMs < 140) {
      return { nextState: state, kind: 'thread' };
    }
    return {
      kind: 'thread',
      nextState: {
        ...state,
        twangAtMs: nowMs,
        twangStrength: 0.92,
        pluckCount: state.pluckCount + 1,
      },
    };
  }

  if (target === 'peony-0' || target === 'peony-1' || target === 'peony-2') {
    const idx = target === 'peony-0' ? 0 : target === 'peony-1' ? 1 : 2;
    const nextPulses: [number | null, number | null, number | null] = [...state.peonyPulseAtMs];
    nextPulses[idx] = nowMs;
    return {
      kind: target,
      nextState: {
        ...state,
        peonyPulseAtMs: nextPulses,
      },
    };
  }

  return {
    kind: 'willow',
    nextState: {
      ...state,
      willowGustAtMs: nowMs,
    },
  };
}

export function evaluateEmbroideryEffects(
  state: EmbroideryInteractionState,
  nowMs: number,
): EmbroideryInteractiveEffects {
  let threadTensionBoost = 0;
  let threadLooseBoost = 0;
  let threadVibrationBoost = 0;
  let fabricPuckerBoost = 0;
  let unravelBoost = 0;
  let craneGlanceBoost = 0;
  let patSparkleBoost = 0;

  if (state.draggingThread) {
    const pull = clamp(state.dragPullAmount, 0, 1);
    threadTensionBoost = pull;
    threadLooseBoost = pull * 0.72;
    fabricPuckerBoost = pull * 0.96;
    unravelBoost = pull * 0.92;
    craneGlanceBoost = clamp(pull * 1.15, 0, 1);
  } else if (state.twangAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.twangAtMs);
    if (elapsed < EMBROIDERY_TWANG_MS) {
      const dt = elapsed / 1000;
      const u = elapsed / EMBROIDERY_TWANG_MS;
      const str = state.twangStrength;
      const damp = Math.exp(-dt * 2.9);
      threadVibrationBoost = damp * Math.sin(dt * 34.0) * str;
      threadLooseBoost = clamp(Math.pow(1 - u, 1.3) * 0.92 * str, 0, 1);
      threadTensionBoost = clamp(Math.exp(-dt * 6.5) * 0.65 * str, 0, 1);
      fabricPuckerBoost = clamp(Math.exp(-dt * 4.2) * 0.78 * str, 0, 1);
      unravelBoost = clamp(Math.pow(1 - u, 1.4) * 0.75 * str, 0, 1);
      craneGlanceBoost = clamp(Math.pow(1 - u, 1.15) * 0.95 * str, 0, 1);
      // Shimmering settle sparkle during the final half of recovery
      patSparkleBoost =
        u > 0.35 ? clamp(Math.sin(((u - 0.35) / 0.65) * Math.PI) * 0.78 * str, 0, 1) : 0;
    }
  }

  const peonyPulses: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const ts = state.peonyPulseAtMs[i];
    if (ts !== null) {
      const elapsed = Math.max(0, nowMs - ts);
      if (elapsed < EMBROIDERY_PEONY_MS) {
        const u = elapsed / EMBROIDERY_PEONY_MS;
        peonyPulses[i] = clamp(Math.sin(u * Math.PI) * (1 - u * 0.25), 0, 1);
      }
    }
  }

  let willowGust = 0;
  if (state.willowGustAtMs !== null) {
    const elapsed = Math.max(0, nowMs - state.willowGustAtMs);
    if (elapsed < EMBROIDERY_WILLOW_MS) {
      const dt = elapsed / 1000;
      const u = elapsed / EMBROIDERY_WILLOW_MS;
      willowGust = Math.exp(-dt * 1.9) * Math.sin(dt * 9.5) * (1 - u * 0.2);
    }
  }

  return {
    activeDrag: state.draggingThread,
    dragOffsetX: state.dragOffsetX,
    dragOffsetY: state.dragOffsetY,
    threadTensionBoost,
    threadLooseBoost,
    threadVibrationBoost,
    fabricPuckerBoost,
    unravelBoost,
    craneGlanceBoost,
    patSparkleBoost,
    peonyPulses,
    willowGust,
  };
}

export function hasActiveEmbroideryTransient(
  state: EmbroideryInteractionState,
  nowMs: number,
): boolean {
  if (state.twangAtMs !== null && nowMs - state.twangAtMs < EMBROIDERY_TWANG_MS) {
    return true;
  }
  for (let i = 0; i < 3; i++) {
    const ts = state.peonyPulseAtMs[i];
    if (ts !== null && nowMs - ts < EMBROIDERY_PEONY_MS) return true;
  }
  if (state.willowGustAtMs !== null && nowMs - state.willowGustAtMs < EMBROIDERY_WILLOW_MS) {
    return true;
  }
  return false;
}
