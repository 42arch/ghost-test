import { clamp } from '../timeline/timeline';
import { evaluatePixelGameChoreography } from './stage3Choreography';

export type PixelGameTargetId =
  | 'hero-q'
  | 'bonus-q'
  | 'pipe'
  | 'chestnut'
  | 'companion'
  | 'flagpole';

export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PixelGameHitLayout {
  px: number;
  tileSize: number;
  groundY: number;
  rowY: number;
  qBlockX: number;
  bonusX: number;
  bonusY: number;
  heroQRect: PixelRect;
  bonusQRect: PixelRect;
  pipeRect: PixelRect;
  chestnutRect: PixelRect;
  companionRect: PixelRect;
  flagpoleRect: PixelRect;
}

export interface PixelBlockBurst {
  id: number;
  target: 'hero-q' | 'bonus-q';
  atMs: number;
  points: number;
}

export interface PixelGameInteractionState {
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  hoveredTarget: PixelGameTargetId | null;
  extraScore: number;
  extraCoins: number;
  nextBurstId: number;
  bursts: PixelBlockBurst[];
  pipeSproutAtMs: number;
  chestnutBonkAtMs: number;
  companionHopAtMs: number;
  flagBoostAtMs: number;
}

export const PIXEL_BURST_DURATION_MS = 1050;
export const PIXEL_PIPE_DURATION_MS = 1600;
export const PIXEL_CHESTNUT_BONK_MS = 1700;
export const PIXEL_COMPANION_HOP_MS = 900;
export const PIXEL_FLAG_BOOST_MS = 1350;

export function createInitialPixelGameState(): PixelGameInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    hoveredTarget: null,
    extraScore: 0,
    extraCoins: 0,
    nextBurstId: 1,
    bursts: [],
    pipeSproutAtMs: -10000,
    chestnutBonkAtMs: -10000,
    companionHopAtMs: -10000,
    flagBoostAtMs: -10000,
  };
}

/**
 * Computes exact screen-space hitboxes matching `10b-pixel-game.ts` layer-1 geometry.
 */
export function computePixelGameHitLayout(
  w: number,
  h: number,
  eraLocalTime: number,
  panelOffsetX = 0,
): PixelGameHitLayout {
  const px = Math.max(3, Math.round(Math.min(w, h) / 145));
  const groundY = Math.round(h * 0.77);
  const tileSize = px * 7;
  const rowY = Math.round(groundY - tileSize * 3.85);
  const offset = panelOffsetX * 0.56;

  const qBlockX = Math.round(w * 0.56 - tileSize * 0.5);
  const bonusX = qBlockX - tileSize * 5.2;
  const bonusY = Math.round(rowY - tileSize * 1.1);

  const choreo = evaluatePixelGameChoreography(eraLocalTime);
  const chestnutCx = w * 0.265 + choreo.patrolPhase * w * 0.032 + offset;
  const pipeCx = w * 0.78 + offset;
  const pipeH = tileSize * 1.95;
  const pipeLipW = Math.round(px * 11.2);
  const flagCx = w * 0.852 + offset;
  const flagPoleH = tileSize * 4.4;
  const companionCx = qBlockX + tileSize * 2.5 + offset;

  const pad = Math.max(8, px * 1.6);

  return {
    px,
    tileSize,
    groundY,
    rowY,
    qBlockX,
    bonusX,
    bonusY,
    heroQRect: {
      x: qBlockX + offset - pad,
      y: rowY - pad,
      w: tileSize + pad * 2,
      h: tileSize + pad * 2,
    },
    bonusQRect: {
      x: bonusX + offset - pad,
      y: bonusY - pad,
      w: tileSize + pad * 2,
      h: tileSize + pad * 2,
    },
    pipeRect: {
      x: pipeCx - pipeLipW * 0.5 - pad,
      y: groundY - pipeH - px * 5,
      w: pipeLipW + pad * 2,
      h: pipeH + px * 5,
    },
    chestnutRect: {
      x: chestnutCx - px * 4.2,
      y: groundY - px * 7.2,
      w: px * 8.4,
      h: px * 7.6,
    },
    companionRect: {
      x: companionCx - px * 4.6,
      y: rowY - px * 7.8,
      w: px * 9.2,
      h: px * 8.2,
    },
    flagpoleRect: {
      x: flagCx - px * 7.5,
      y: groundY - tileSize - flagPoleH - px * 2.5,
      w: px * 10.5,
      h: flagPoleH + tileSize + px * 2.5,
    },
  };
}

function pointInRect(x: number, y: number, r: PixelRect): boolean {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

export function hitTestPixelGameTarget(
  pxX: number,
  pxY: number,
  layout: PixelGameHitLayout,
): PixelGameTargetId | null {
  if (pointInRect(pxX, pxY, layout.heroQRect)) return 'hero-q';
  if (pointInRect(pxX, pxY, layout.bonusQRect)) return 'bonus-q';
  if (pointInRect(pxX, pxY, layout.companionRect)) return 'companion';
  if (pointInRect(pxX, pxY, layout.chestnutRect)) return 'chestnut';
  if (pointInRect(pxX, pxY, layout.pipeRect)) return 'pipe';
  if (pointInRect(pxX, pxY, layout.flagpoleRect)) return 'flagpole';
  return null;
}

export function updatePixelGamePointer(
  state: PixelGameInteractionState,
  nx: number,
  ny: number,
  active: boolean,
  w: number,
  h: number,
  eraLocalTime: number,
  panelOffsetX = 0,
): PixelGameInteractionState {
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
  const layout = computePixelGameHitLayout(w, h, eraLocalTime, panelOffsetX);
  const hoveredTarget = hitTestPixelGameTarget(cx * w, cy * h, layout);
  return {
    ...state,
    pointerX: cx,
    pointerY: cy,
    pointerActive: true,
    hoveredTarget,
  };
}

export type PixelGameClickKind = PixelGameTargetId | 'ignored';

export function recordPixelGameClick(
  state: PixelGameInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  eraLocalTime: number,
  nowMs: number,
  panelOffsetX = 0,
): { nextState: PixelGameInteractionState; kind: PixelGameClickKind } {
  if (w <= 0 || h <= 0) {
    return { nextState: state, kind: 'ignored' };
  }
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  const layout = computePixelGameHitLayout(w, h, eraLocalTime, panelOffsetX);
  const target = hitTestPixelGameTarget(cx * w, cy * h, layout);
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  // Prune expired bursts before appending
  const liveBursts = state.bursts.filter((b) => nowMs >= b.atMs && nowMs - b.atMs < PIXEL_BURST_DURATION_MS);

  if (target === 'hero-q' || target === 'bonus-q') {
    const pts = target === 'hero-q' ? 100 : 200;
    const nextBursts = [
      ...liveBursts.slice(-5),
      {
        id: state.nextBurstId,
        target,
        atMs: nowMs,
        points: pts,
      },
    ];
    return {
      nextState: {
        ...state,
        extraScore: Math.min(999900, state.extraScore + pts),
        extraCoins: Math.min(99, state.extraCoins + 1),
        nextBurstId: state.nextBurstId + 1,
        bursts: nextBursts,
        companionHopAtMs: target === 'hero-q' ? nowMs : state.companionHopAtMs,
      },
      kind: target,
    };
  }

  if (target === 'pipe') {
    return {
      nextState: {
        ...state,
        pipeSproutAtMs: nowMs,
        bursts: liveBursts,
      },
      kind: 'pipe',
    };
  }

  if (target === 'chestnut') {
    return {
      nextState: {
        ...state,
        chestnutBonkAtMs: nowMs,
        extraScore: Math.min(999900, state.extraScore + 200),
        bursts: liveBursts,
      },
      kind: 'chestnut',
    };
  }

  if (target === 'companion') {
    return {
      nextState: {
        ...state,
        companionHopAtMs: nowMs,
        extraScore: Math.min(999900, state.extraScore + 100),
        bursts: liveBursts,
      },
      kind: 'companion',
    };
  }

  // flagpole
  return {
    nextState: {
      ...state,
      flagBoostAtMs: nowMs,
      extraScore: Math.min(999900, state.extraScore + 500),
      bursts: liveBursts,
    },
    kind: 'flagpole',
  };
}

export interface EvaluatedPixelBurst {
  target: 'hero-q' | 'bonus-q';
  points: number;
  progress: number;
  blockBump: number;
  coinRise: number;
  coinOpacity: number;
  coinSpinPhase: number;
  chipProgress: number;
  chipAlpha: number;
  scoreOpacity: number;
}

export interface EvaluatedPixelTransients {
  bursts: EvaluatedPixelBurst[];
  heroBumpBoost: number;
  bonusBumpBoost: number;
  pipeSproutBoost: number;
  chestnutSquish: number; // 0..1 (1 = squished flat)
  chestnutScoreAlpha: number;
  chestnutScoreRise: number;
  companionHopBoost: number;
  flagBoost: number;
  flagScoreAlpha: number;
}

export function evaluatePixelGameTransients(
  state: PixelGameInteractionState,
  nowMs: number,
): EvaluatedPixelTransients {
  const bursts: EvaluatedPixelBurst[] = [];
  let heroBumpBoost = 0;
  let bonusBumpBoost = 0;

  for (const b of state.bursts) {
    const age = nowMs - b.atMs;
    if (age < 0 || age >= PIXEL_BURST_DURATION_MS) continue;
    const p = age / PIXEL_BURST_DURATION_MS;
    const bump = p < 0.24 ? Math.sin((p / 0.24) * Math.PI) : 0;
    const coinRise = Math.sin(Math.min(1, p * 1.15) * Math.PI);
    const coinOpacity = p < 0.85 ? 1 : (1 - p) / 0.15;
    const chipProgress = Math.min(1, p * 1.65);
    const chipAlpha = p < 0.62 ? 1 - p / 0.62 : 0;
    const scoreOpacity = p < 0.15 ? p / 0.15 : p > 0.72 ? Math.max(0, (1 - p) / 0.28) : 1;

    if (b.target === 'hero-q') {
      heroBumpBoost = Math.max(heroBumpBoost, bump);
    } else {
      bonusBumpBoost = Math.max(bonusBumpBoost, bump);
    }

    bursts.push({
      target: b.target,
      points: b.points,
      progress: p,
      blockBump: bump,
      coinRise,
      coinOpacity,
      coinSpinPhase: p * 3.8,
      chipProgress,
      chipAlpha,
      scoreOpacity,
    });
  }

  let pipeSproutBoost = 0;
  if (state.pipeSproutAtMs >= 0 && nowMs >= state.pipeSproutAtMs) {
    const p = (nowMs - state.pipeSproutAtMs) / PIXEL_PIPE_DURATION_MS;
    if (p < 1) {
      pipeSproutBoost = Math.sin(p * Math.PI);
    }
  }

  let chestnutSquish = 0;
  let chestnutScoreAlpha = 0;
  let chestnutScoreRise = 0;
  if (state.chestnutBonkAtMs >= 0 && nowMs >= state.chestnutBonkAtMs) {
    const p = (nowMs - state.chestnutBonkAtMs) / PIXEL_CHESTNUT_BONK_MS;
    if (p < 1) {
      // Snappy 8-bit bonk: instant flat squish (~85ms), hold flat, elastic pop-back
      chestnutSquish = p < 0.05 ? p / 0.05 : p < 0.78 ? 1 : Math.max(0, (1 - p) / 0.22);
      chestnutScoreAlpha = p < 0.65 ? 1 - p / 0.65 : 0;
      chestnutScoreRise = Math.min(1, p * 1.6);
    }
  }

  let companionHopBoost = 0;
  if (state.companionHopAtMs >= 0 && nowMs >= state.companionHopAtMs) {
    const p = (nowMs - state.companionHopAtMs) / PIXEL_COMPANION_HOP_MS;
    if (p < 1) {
      companionHopBoost = Math.sin(p * Math.PI);
    }
  }

  let flagBoost = 0;
  let flagScoreAlpha = 0;
  if (state.flagBoostAtMs >= 0 && nowMs >= state.flagBoostAtMs) {
    const p = (nowMs - state.flagBoostAtMs) / PIXEL_FLAG_BOOST_MS;
    if (p < 1) {
      flagBoost = Math.sin(p * Math.PI);
      flagScoreAlpha = p < 0.75 ? 1 - p / 0.75 : 0;
    }
  }

  return {
    bursts,
    heroBumpBoost,
    bonusBumpBoost,
    pipeSproutBoost,
    chestnutSquish,
    chestnutScoreAlpha,
    chestnutScoreRise,
    companionHopBoost,
    flagBoost,
    flagScoreAlpha,
  };
}

export function hasActivePixelGameTransient(
  state: PixelGameInteractionState,
  nowMs: number,
): boolean {
  if (state.bursts.some((b) => nowMs >= b.atMs && nowMs - b.atMs < PIXEL_BURST_DURATION_MS)) {
    return true;
  }
  if (state.pipeSproutAtMs >= 0 && nowMs >= state.pipeSproutAtMs && nowMs - state.pipeSproutAtMs < PIXEL_PIPE_DURATION_MS) {
    return true;
  }
  if (state.chestnutBonkAtMs >= 0 && nowMs >= state.chestnutBonkAtMs && nowMs - state.chestnutBonkAtMs < PIXEL_CHESTNUT_BONK_MS) {
    return true;
  }
  if (state.companionHopAtMs >= 0 && nowMs >= state.companionHopAtMs && nowMs - state.companionHopAtMs < PIXEL_COMPANION_HOP_MS) {
    return true;
  }
  if (state.flagBoostAtMs >= 0 && nowMs >= state.flagBoostAtMs && nowMs - state.flagBoostAtMs < PIXEL_FLAG_BOOST_MS) {
    return true;
  }
  return false;
}
