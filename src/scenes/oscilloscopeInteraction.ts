import { clamp } from '../timeline/timeline';

export type OscilloscopeWaveMod = 'sine' | 'harmonic' | 'ring';
export type OscilloscopeViewMode = 'xy' | 'dual';
export type OscilloscopeKnobId = 'volts' | 'time' | 'phase' | 'mod' | 'freq';

export interface OscilloscopeRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface OscilloscopeKnob {
  id: OscilloscopeKnobId;
  label: string;
  cx: number;
  cy: number;
  radius: number;
  hero?: boolean;
}

export interface OscilloscopeJewelLamp {
  id: 'power' | 'sync';
  label: string;
  cx: number;
  cy: number;
  radius: number;
}

export interface OscilloscopeLayout {
  crtRect: OscilloscopeRect;
  panelRect: OscilloscopeRect;
  knobs: readonly OscilloscopeKnob[];
  powerLamp: OscilloscopeJewelLamp;
  syncLamp: OscilloscopeJewelLamp;
  pulseBtnRect: OscilloscopeRect;
  bncY: number;
}

export const LISSAJOUS_RATIO_PRESETS: ReadonlyArray<{ fx: number; fy: number; label: string }> = [
  { fx: 3, fy: 2, label: '3:2' },
  { fx: 4, fy: 3, label: '4:3' },
  { fx: 5, fy: 3, label: '5:3' },
  { fx: 5, fy: 4, label: '5:4' },
  { fx: 2, fy: 1, label: '2:1' },
];

export const VOLTS_GAIN_PRESETS: ReadonlyArray<{ gain: number; label: string }> = [
  { gain: 1.0, label: '2.0V' },
  { gain: 1.18, label: '1.0V' },
  { gain: 0.84, label: '5.0V' },
];

export const WAVE_MOD_ORDER: readonly OscilloscopeWaveMod[] = ['sine', 'harmonic', 'ring'];

export function computeOscilloscopeLayout(w: number, h: number): OscilloscopeLayout {
  const padX = Math.max(22, w * 0.025);
  const topY = Math.max(22, h * 0.036);
  // Keep bottom bezel clean above the centered floating ControlBar (~118px tall)
  const bottomY = Math.min(h - 122, h * 0.855);
  const totalH = Math.max(300, bottomY - topY);

  const panelW = Math.min(256, Math.max(204, w * 0.205));
  const gap = Math.max(16, w * 0.015);
  const panelX = w - padX - panelW;

  const crtRect: OscilloscopeRect = {
    x: padX,
    y: topY,
    w: Math.max(320, panelX - gap - padX),
    h: totalH,
  };

  const panelRect: OscilloscopeRect = {
    x: panelX,
    y: topY,
    w: panelW,
    h: totalH,
  };

  // Classic Tektronix 545-G 2×2 upper rotary dials + 1 larger center HARMONIC RATIO dial
  const smallR = Math.max(17, Math.min(21, panelW * 0.084));
  const heroR = Math.round(smallR * 1.28);
  const colLeftX = panelX + panelW * 0.29;
  const colRightX = panelX + panelW * 0.71;
  const colMidX = panelX + panelW * 0.5;

  const row1Y = topY + totalH * 0.22;
  const row2Y = topY + totalH * 0.42;
  const row3Y = topY + totalH * 0.625;
  const lampY = topY + totalH * 0.785;
  const bncY = topY + totalH * 0.915;

  const knobs: OscilloscopeKnob[] = [
    { id: 'volts', label: 'VOLTS/DIV', cx: colLeftX, cy: row1Y, radius: smallR },
    { id: 'time', label: 'TIME/DIV', cx: colRightX, cy: row1Y, radius: smallR },
    { id: 'phase', label: 'X-Y PHASE', cx: colLeftX, cy: row2Y, radius: smallR },
    { id: 'mod', label: 'WAVE MOD', cx: colRightX, cy: row2Y, radius: smallR },
    { id: 'freq', label: 'HARMONIC RATIO', cx: colMidX, cy: row3Y, radius: heroR, hero: true },
  ];

  const lampR = 10;
  const powerLamp: OscilloscopeJewelLamp = {
    id: 'power',
    label: 'POWER',
    cx: colLeftX,
    cy: lampY,
    radius: lampR,
  };
  const syncLamp: OscilloscopeJewelLamp = {
    id: 'sync',
    label: 'X-Y SYNC',
    cx: colRightX,
    cy: lampY,
    radius: lampR,
  };

  const pulseBtnRect: OscilloscopeRect = {
    x: syncLamp.cx - 32,
    y: syncLamp.cy - 20,
    w: 64,
    h: 44,
  };

  return {
    crtRect,
    panelRect,
    knobs,
    powerLamp,
    syncLamp,
    pulseBtnRect,
    bncY,
  };
}

export function pointInOscRect(px: number, py: number, rect: OscilloscopeRect): boolean {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export function pointInOscKnob(px: number, py: number, knob: OscilloscopeKnob): boolean {
  return Math.hypot(px - knob.cx, py - knob.cy) <= knob.radius + 9;
}

export interface OscilloscopeInteractionState {
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  voltsIndex: number;
  freqPresetIndex: number;
  phaseStep: number;
  waveMod: OscilloscopeWaveMod;
  viewMode: OscilloscopeViewMode;
  hoveredTarget: OscilloscopeKnobId | 'sync' | 'crt' | null;
  knobTurnAtMs: number;
  beamPulseAtMs: number;
  warpPulseAtMs: number;
}

export function createInitialOscilloscopeState(): OscilloscopeInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    voltsIndex: 0,
    freqPresetIndex: 0,
    phaseStep: 1,
    waveMod: 'sine',
    viewMode: 'xy',
    hoveredTarget: null,
    knobTurnAtMs: -10000,
    beamPulseAtMs: -10000,
    warpPulseAtMs: -10000,
  };
}

export function updateOscilloscopePointer(
  state: OscilloscopeInteractionState,
  nx: number,
  ny: number,
  active: boolean,
  width: number,
  height: number,
  panelOffsetNormX = 0,
): OscilloscopeInteractionState {
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  if (!active || width <= 0 || height <= 0) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: false,
      hoveredTarget: null,
    };
  }

  const px = (cx - panelOffsetNormX) * width;
  const py = cy * height;
  const layout = computeOscilloscopeLayout(width, height);

  for (const knob of layout.knobs) {
    if (pointInOscKnob(px, py, knob)) {
      return { ...state, pointerX: cx, pointerY: cy, pointerActive: true, hoveredTarget: knob.id };
    }
  }
  if (pointInOscRect(px, py, layout.pulseBtnRect)) {
    return { ...state, pointerX: cx, pointerY: cy, pointerActive: true, hoveredTarget: 'sync' };
  }
  if (pointInOscRect(px, py, layout.crtRect)) {
    return { ...state, pointerX: cx, pointerY: cy, pointerActive: true, hoveredTarget: 'crt' };
  }

  return { ...state, pointerX: cx, pointerY: cy, pointerActive: true, hoveredTarget: null };
}

export type OscilloscopeClickKind =
  | 'volts-knob'
  | 'time-knob'
  | 'phase-knob'
  | 'mod-knob'
  | 'freq-knob'
  | 'sync-pulse'
  | 'crt-ping'
  | 'ignored';

export function recordOscilloscopeClick(
  state: OscilloscopeInteractionState,
  nx: number,
  ny: number,
  width: number,
  height: number,
  nowMs: number,
  panelOffsetNormX = 0,
): { nextState: OscilloscopeInteractionState; kind: OscilloscopeClickKind } {
  if (width <= 0 || height <= 0) {
    return { nextState: state, kind: 'ignored' };
  }

  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  const px = (cx - panelOffsetNormX) * width;
  const py = cy * height;
  const layout = computeOscilloscopeLayout(width, height);

  for (const knob of layout.knobs) {
    if (pointInOscKnob(px, py, knob)) {
      if (knob.id === 'volts') {
        return {
          nextState: {
            ...state,
            voltsIndex: (state.voltsIndex + 1) % VOLTS_GAIN_PRESETS.length,
            knobTurnAtMs: nowMs,
            beamPulseAtMs: nowMs,
          },
          kind: 'volts-knob',
        };
      }
      if (knob.id === 'time') {
        return {
          nextState: {
            ...state,
            viewMode: state.viewMode === 'xy' ? 'dual' : 'xy',
            knobTurnAtMs: nowMs,
            beamPulseAtMs: nowMs,
          },
          kind: 'time-knob',
        };
      }
      if (knob.id === 'phase') {
        return {
          nextState: {
            ...state,
            phaseStep: (state.phaseStep + 1) % 8,
            knobTurnAtMs: nowMs,
          },
          kind: 'phase-knob',
        };
      }
      if (knob.id === 'mod') {
        const nextModIdx = (WAVE_MOD_ORDER.indexOf(state.waveMod) + 1) % WAVE_MOD_ORDER.length;
        return {
          nextState: {
            ...state,
            waveMod: WAVE_MOD_ORDER[nextModIdx],
            knobTurnAtMs: nowMs,
            warpPulseAtMs: nowMs,
          },
          kind: 'mod-knob',
        };
      }
      // Hero center HARMONIC RATIO knob
      return {
        nextState: {
          ...state,
          freqPresetIndex: (state.freqPresetIndex + 1) % LISSAJOUS_RATIO_PRESETS.length,
          knobTurnAtMs: nowMs,
          beamPulseAtMs: nowMs,
          warpPulseAtMs: nowMs,
        },
        kind: 'freq-knob',
      };
    }
  }

  if (pointInOscRect(px, py, layout.pulseBtnRect)) {
    return {
      nextState: {
        ...state,
        beamPulseAtMs: nowMs,
        warpPulseAtMs: nowMs,
      },
      kind: 'sync-pulse',
    };
  }

  if (pointInOscRect(px, py, layout.crtRect)) {
    return {
      nextState: {
        ...state,
        beamPulseAtMs: nowMs,
        warpPulseAtMs: nowMs,
      },
      kind: 'crt-ping',
    };
  }

  return { nextState: state, kind: 'ignored' };
}

export function evaluateOscilloscopeTransients(
  state: OscilloscopeInteractionState,
  nowMs: number,
): { knobPulse: number; beamPulse: number; warpBoost: number } {
  const decay = (ts: number, durMs: number) => {
    if (ts < 0 || nowMs < ts) return 0;
    const u = (nowMs - ts) / durMs;
    if (u >= 1) return 0;
    return Math.sin((1 - u) * Math.PI * 0.5);
  };

  return {
    knobPulse: decay(state.knobTurnAtMs, 700),
    beamPulse: decay(state.beamPulseAtMs, 1100),
    warpBoost: decay(state.warpPulseAtMs, 1300),
  };
}

export function hasActiveOscilloscopeTransient(
  state: OscilloscopeInteractionState,
  nowMs: number,
  windowMs = 1350,
): boolean {
  const checks = [state.knobTurnAtMs, state.beamPulseAtMs, state.warpPulseAtMs];
  return checks.some((ts) => ts >= 0 && nowMs >= ts && nowMs - ts < windowMs);
}
