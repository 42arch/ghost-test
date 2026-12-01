import { clamp } from '../timeline/timeline';

export type ParticleFieldMode = 'attract' | 'repel';

export interface ParticlesInteractionState {
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  pointerDown: boolean;
  mode: ParticleFieldMode;
  pulseAtMs: number;
  pulseX: number;
  pulseY: number;
  pulseMode: ParticleFieldMode;
}

export const PARTICLES_PULSE_DURATION_MS = 1150;

export function createInitialParticlesState(): ParticlesInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    pointerDown: false,
    mode: 'attract',
    pulseAtMs: -10000,
    pulseX: 0.5,
    pulseY: 0.5,
    pulseMode: 'attract',
  };
}

export function updateParticlesPointer(
  state: ParticlesInteractionState,
  nx: number,
  ny: number,
  active: boolean,
): ParticlesInteractionState {
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  if (!active) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: false,
      pointerDown: false,
    };
  }
  return {
    ...state,
    pointerX: cx,
    pointerY: cy,
    pointerActive: true,
  };
}

export function setParticlesPointerDown(
  state: ParticlesInteractionState,
  nx: number,
  ny: number,
  down: boolean,
): ParticlesInteractionState {
  return {
    ...state,
    pointerX: clamp(nx, 0, 1),
    pointerY: clamp(ny, 0, 1),
    pointerActive: down ? true : state.pointerActive,
    pointerDown: down,
  };
}

export function recordParticlesClick(
  state: ParticlesInteractionState,
  nx: number,
  ny: number,
  nowMs: number,
): { nextState: ParticlesInteractionState; kind: 'pulse-toggle' } {
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  const nextMode: ParticleFieldMode = state.mode === 'attract' ? 'repel' : 'attract';
  return {
    nextState: {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: true,
      mode: nextMode,
      pulseAtMs: nowMs,
      pulseX: cx,
      pulseY: cy,
      pulseMode: nextMode,
    },
    kind: 'pulse-toggle',
  };
}

export interface EvaluatedParticlesUniforms {
  pointerNdcX: number;
  pointerNdcY: number;
  pointerStrength: number;
  pointerModeSign: number; // +1 = attract vortex, -1 = repel bloom
  pulseNdcX: number;
  pulseNdcY: number;
  pulseProgress: number;
  pulseAmp: number;
}

export function evaluateParticlesUniforms(
  state: ParticlesInteractionState,
  nowMs: number,
): EvaluatedParticlesUniforms {
  const pointerNdcX = state.pointerX * 2 - 1;
  const pointerNdcY = (1 - state.pointerY) * 2 - 1;
  const pointerStrength = !state.pointerActive ? 0 : state.pointerDown ? 1.25 : 0.72;
  const pointerModeSign = state.mode === 'attract' ? 1 : -1;

  let pulseProgress = 0;
  let pulseAmp = 0;
  if (state.pulseAtMs >= 0 && nowMs >= state.pulseAtMs) {
    const age = nowMs - state.pulseAtMs;
    if (age < PARTICLES_PULSE_DURATION_MS) {
      pulseProgress = age / PARTICLES_PULSE_DURATION_MS;
      pulseAmp = Math.sin(pulseProgress * Math.PI) * Math.exp(-pulseProgress * 1.15);
    }
  }

  return {
    pointerNdcX,
    pointerNdcY,
    pointerStrength,
    pointerModeSign,
    pulseNdcX: state.pulseX * 2 - 1,
    pulseNdcY: (1 - state.pulseY) * 2 - 1,
    pulseProgress,
    pulseAmp,
  };
}

export function hasActiveParticlesTransient(
  state: ParticlesInteractionState,
  nowMs: number,
): boolean {
  if (state.pointerDown) return true;
  return (
    state.pulseAtMs >= 0 &&
    nowMs >= state.pulseAtMs &&
    nowMs - state.pulseAtMs < PARTICLES_PULSE_DURATION_MS
  );
}
