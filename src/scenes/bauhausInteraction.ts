import { clamp } from '../timeline/timeline';

export type BauhausFormKind = 'kreis' | 'dreieck' | 'quadrat';

export interface BauhausRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface BauhausPosterLayout {
  legendItems: Array<{ kind: BauhausFormKind; label: string; color: string; rect: BauhausRect }>;
  gridToggleBtn: BauhausRect;
  kandinskyZone: BauhausRect;
  towerZone: BauhausRect;
}

export interface BauhausInteractionState {
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  showConstructionGrid: boolean;
  focusedForm: BauhausFormKind | null;
  hoveredZone: 'legend' | 'grid-btn' | 'kandinsky' | 'tower' | null;
  hoveredForm: BauhausFormKind | null;
  formPulseAtMs: number;
  kandinskySpinAtMs: number;
}

export function computeBauhausPosterLayout(w: number, h: number): BauhausPosterLayout {
  const lx = w * 0.055;
  const items: Array<{ kind: BauhausFormKind; label: string; color: string; y: number }> = [
    { kind: 'kreis', label: '01 / KREIS', color: '#DFA72A', y: h * 0.218 },
    { kind: 'dreieck', label: '02 / DREIECK', color: '#C7382B', y: h * 0.255 },
    { kind: 'quadrat', label: '03 / QUADRAT', color: '#224C85', y: h * 0.292 },
  ];

  const legendItems = items.map((item) => ({
    kind: item.kind,
    label: item.label,
    color: item.color,
    rect: {
      x: lx - 14,
      y: item.y - 14,
      w: 128,
      h: 22,
    },
  }));

  const gridToggleBtn: BauhausRect = {
    x: lx - 12,
    y: h * 0.328,
    w: 132,
    h: 22,
  };

  const kandinskyZone: BauhausRect = {
    x: w * 0.08,
    y: h * 0.43,
    w: w * 0.26,
    h: h * 0.34,
  };

  const towerZone: BauhausRect = {
    x: w * 0.54,
    y: h * 0.34,
    w: w * 0.26,
    h: h * 0.44,
  };

  return {
    legendItems,
    gridToggleBtn,
    kandinskyZone,
    towerZone,
  };
}

export function pointInBauhausRect(px: number, py: number, rect: BauhausRect): boolean {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function createInitialBauhausState(): BauhausInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    showConstructionGrid: false,
    focusedForm: null,
    hoveredZone: null,
    hoveredForm: null,
    formPulseAtMs: -10000,
    kandinskySpinAtMs: -10000,
  };
}

export function updateBauhausPointer(
  state: BauhausInteractionState,
  nx: number,
  ny: number,
  active: boolean,
  width: number,
  height: number,
  panelOffsetNormX = 0,
): BauhausInteractionState {
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  if (!active || width <= 0 || height <= 0) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: false,
      hoveredZone: null,
      hoveredForm: null,
    };
  }

  const px = (cx - panelOffsetNormX * 0.42) * width;
  const py = cy * height;
  const layout = computeBauhausPosterLayout(width, height);

  for (const item of layout.legendItems) {
    if (pointInBauhausRect(px, py, item.rect)) {
      return {
        ...state,
        pointerX: cx,
        pointerY: cy,
        pointerActive: true,
        hoveredZone: 'legend',
        hoveredForm: item.kind,
      };
    }
  }

  if (pointInBauhausRect(px, py, layout.gridToggleBtn)) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: true,
      hoveredZone: 'grid-btn',
      hoveredForm: null,
    };
  }

  const towerPx = (cx - panelOffsetNormX * 0.75) * width;
  if (pointInBauhausRect(towerPx, py, layout.towerZone)) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: true,
      hoveredZone: 'tower',
      hoveredForm: null,
    };
  }

  if (pointInBauhausRect(px, py, layout.kandinskyZone)) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: true,
      hoveredZone: 'kandinsky',
      hoveredForm: null,
    };
  }

  return {
    ...state,
    pointerX: cx,
    pointerY: cy,
    pointerActive: true,
    hoveredZone: null,
    hoveredForm: null,
  };
}

export type BauhausClickActionKind =
  | 'toggle-grid'
  | 'focus-form'
  | 'spin-kandinsky'
  | 'pulse-tower'
  | 'ignored';

export function recordBauhausClick(
  state: BauhausInteractionState,
  nx: number,
  ny: number,
  width: number,
  height: number,
  nowMs: number,
  panelOffsetNormX = 0,
): { nextState: BauhausInteractionState; kind: BauhausClickActionKind } {
  if (width <= 0 || height <= 0) {
    return { nextState: state, kind: 'ignored' };
  }

  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  const px = (cx - panelOffsetNormX * 0.42) * width;
  const py = cy * height;
  const layout = computeBauhausPosterLayout(width, height);

  if (pointInBauhausRect(px, py, layout.gridToggleBtn)) {
    return {
      nextState: {
        ...state,
        showConstructionGrid: !state.showConstructionGrid,
        formPulseAtMs: nowMs,
      },
      kind: 'toggle-grid',
    };
  }

  for (const item of layout.legendItems) {
    if (pointInBauhausRect(px, py, item.rect)) {
      return {
        nextState: {
          ...state,
          focusedForm: state.focusedForm === item.kind ? null : item.kind,
          formPulseAtMs: nowMs,
        },
        kind: 'focus-form',
      };
    }
  }

  const towerPx = (cx - panelOffsetNormX * 0.75) * width;
  if (pointInBauhausRect(towerPx, py, layout.towerZone)) {
    const order: BauhausFormKind[] = ['kreis', 'dreieck', 'quadrat'];
    const currIdx = state.focusedForm ? order.indexOf(state.focusedForm) : -1;
    const nextForm = order[(currIdx + 1) % order.length];
    return {
      nextState: {
        ...state,
        focusedForm: nextForm,
        formPulseAtMs: nowMs,
      },
      kind: 'pulse-tower',
    };
  }

  if (pointInBauhausRect(px, py, layout.kandinskyZone)) {
    return {
      nextState: {
        ...state,
        kandinskySpinAtMs: nowMs,
        formPulseAtMs: nowMs,
      },
      kind: 'spin-kandinsky',
    };
  }

  return { nextState: state, kind: 'ignored' };
}

export function computeBauhausOverprintShift(state: BauhausInteractionState): {
  shiftX: number;
  shiftY: number;
} {
  if (!state.pointerActive) {
    return { shiftX: 0, shiftY: 0 };
  }
  const dx = clamp((state.pointerX - 0.5) * 2, -1, 1);
  const dy = clamp((state.pointerY - 0.5) * 2, -1, 1);
  return {
    shiftX: dx * 7,
    shiftY: dy * 4,
  };
}

export function evaluateBauhausTransientBoost(
  state: BauhausInteractionState,
  nowMs: number,
): { formPulse: number; kandinskySpinRad: number } {
  const pulseAge = state.formPulseAtMs >= 0 && nowMs >= state.formPulseAtMs
    ? (nowMs - state.formPulseAtMs) / 900
    : 1;
  const formPulse = pulseAge < 1 ? Math.sin((1 - pulseAge) * Math.PI * 0.5) : 0;

  const spinAge = state.kandinskySpinAtMs >= 0 && nowMs >= state.kandinskySpinAtMs
    ? (nowMs - state.kandinskySpinAtMs) / 1100
    : 1;
  const kandinskySpinRad =
    spinAge < 1
      ? Math.sin(spinAge * Math.PI * 0.5) * Math.PI * 0.5 * Math.exp(-spinAge * 0.8) +
        (1 - Math.exp(-spinAge * 3.5)) * (Math.PI * 0.25) * (1 - spinAge)
      : 0;

  return { formPulse, kandinskySpinRad };
}

export function hasActiveBauhausTransient(
  state: BauhausInteractionState,
  nowMs: number,
  windowMs = 1150,
): boolean {
  return (
    (state.formPulseAtMs >= 0 && nowMs >= state.formPulseAtMs && nowMs - state.formPulseAtMs < windowMs) ||
    (state.kandinskySpinAtMs >= 0 && nowMs >= state.kandinskySpinAtMs && nowMs - state.kandinskySpinAtMs < windowMs)
  );
}
