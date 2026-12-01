import { ERA_DURATION, ERAS, INTRO_DURATION, type GhostStyleId } from '../timeline/eras';
import {
  BEAT_DURATION,
  clamp,
  evaluateTimeline,
  lerp,
  quantizeTime,
  smoothstep,
  type TimelineEvaluation,
} from '../timeline/timeline';

export type GhostExpression = 'curious' | 'mischievous' | 'delighted' | 'focused' | 'wink';

export interface GhostHandState {
  /** 0 = tucked near body, 1 = fully reached out */
  extension: number;
  /** Offset in ghost-local radius units */
  dx: number;
  dy: number;
  rotation: number;
}

export interface GhostState {
  /** World X in corridor units (-1..15) */
  worldX: number;
  /** Screen X in viewport normalized units (0..1) */
  screenX: number;
  /** Screen Y in viewport normalized units (0..1, 0 = top, 1 = bottom) */
  screenY: number;
  /** Horizontal velocity proxy for skirt trailing & lean */
  velocityX: number;
  /** Vertical velocity proxy for squash & stretch */
  velocityY: number;
  /** Gentle tilt angle in radians */
  tilt: number;
  /** Squash & stretch factors */
  scaleX: number;
  scaleY: number;
  /** 2-beat (1.0s) sinusoidal float phase in radians */
  floatPhase: number;
  /** 4 bottom skirt wave lobe offsets (normalized -1..1) */
  hemLobes: [number, number, number, number];
  /** Skirt trailing sway (-1 left trail, +1 right trail) */
  hemTrail: number;
  /** Eye gaze normalized vector (-1..1) */
  lookX: number;
  lookY: number;
  /** 0 = open, 1 = fully closed blink */
  blink: number;
  /** Left/right wink override for Era 20 & Outro */
  winkRight: number;
  expression: GhostExpression;
  /** 0..1 Bar-2 highlight interaction intensity */
  interactPhase: number;
  leftHand: GhostHandState;
  rightHand: GhostHandState;
  /** Whether the ghost is visible in the main corridor canvas */
  visibleInCorridor: boolean;
  /** Current dominant style */
  activeStyle: GhostStyleId;
  /** Crossing split metadata */
  isCrossing: boolean;
  leftStyle: GhostStyleId;
  rightStyle: GhostStyleId;
  /** 0 = ghost entirely left of seam, 0.5 = half-and-half, 1 = entirely right */
  crossingSplitRatio: number;
}

/**
 * Computes strictly monotonic, C1-smooth worldX for the hero ghost.
 * - During Intro (0..5s): glides gently from off-frame/corner toward border 0, hitting x = 0.0 at t = 5.0s.
 * - During each 6s Era k (0..20):
 *   - Bar 1 (0..2s): enters from x = k to x = k + 0.44
 *   - Bar 2 (2..4s): hovers & interacts slowly from k + 0.44 to k + 0.54
 *   - Bar 3 (4..6s): glides happily from k + 0.54 to x = k + 1.0 (crossing right at t = 5 + (k+1)*6!)
 */
export function computeGhostWorldX(t: number): number {
  const corridorEnd = INTRO_DURATION + ERAS.length * ERA_DURATION;
  const clamped = clamp(t, 0, corridorEnd);

  if (clamped < INTRO_DURATION) {
    // Hidden/peeking in Intro sketch until t=3.4s, then glides in from -0.36 to 0.0 by t=5.0s
    const u = smoothstep(3.2, INTRO_DURATION, clamped);
    return lerp(-0.36, 0.0, u);
  }

  const rel = clamped - INTRO_DURATION;
  const k = Math.min(ERAS.length - 1, Math.floor(rel / ERA_DURATION));
  const localT = rel - k * ERA_DURATION; // 0..6

  let localX: number;
  if (localT < 2.0) {
    // Bar 1: enter smoothly
    const u = smoothstep(0, 2.0, localT);
    localX = lerp(0.0, 0.44, u);
  } else if (localT < 4.0) {
    // Bar 2: hover slowly during gag interaction
    const u = (localT - 2.0) / 2.0;
    localX = lerp(0.44, 0.54, smoothstep(0, 1, u));
  } else {
    // Bar 3: glide happily toward next border (or stay near center-right in final Era 21 before Outro pullout)
    const u = smoothstep(4.0, 6.0, localT);
    localX = k === ERAS.length - 1 ? lerp(0.54, 0.62, u) : lerp(0.54, 1.0, u);
  }

  return k + localX;
}

function getStyleForPanel(panelIndex: number): GhostStyleId {
  if (panelIndex < 0) return 'sketch';
  const safe = clamp(panelIndex, 0, ERAS.length - 1);
  return ERAS[safe].ghostStyle;
}

export function getGhostState(time: number, precomputedTimeline?: TimelineEvaluation): GhostState {
  const tl = precomputedTimeline ?? evaluateTimeline(time);
  const t = tl.clampedTime;

  // Apply 12fps quantization to internal ghost micro-motion (float, hem, hands) ONLY inside 12fps eras (Era 7, 10 & 16)
  // while keeping corridor translation smooth when crossing borders!
  const eraFps = tl.segment.kind === 'era' && !tl.crossing.active ? tl.segment.era?.fpsCap ?? null : null;
  const motionTime = eraFps ? quantizeTime(t, eraFps) : t;

  const worldX = computeGhostWorldX(t);
  const dtProbe = 0.04;
  const worldXNext = computeGhostWorldX(Math.min(t + dtProbe, INTRO_DURATION + ERAS.length * ERA_DURATION));
  const velocityX = (worldXNext - worldX) / dtProbe;

  // Screen position relative to camera
  const screenX = 0.5 + (worldX - tl.cameraX);

  // 2-beat (1.0s) sinusoidal vertical float!
  const floatPeriod = BEAT_DURATION * 2; // 1.0s
  const floatPhase = (motionTime / floatPeriod) * Math.PI * 2;
  const floatWave = Math.sin(floatPhase);
  const floatVel = Math.cos(floatPhase);

  // Bar-2 highlight interaction intensity (peaks smoothly around localTime = 3.0s inside each era)
  let interactPhase = 0;
  if (tl.segment.kind === 'era') {
    const lt = eraFps ? quantizeTime(tl.localTime, eraFps) : tl.localTime;
    const rise = smoothstep(1.85, 2.55, lt);
    const fall = 1 - smoothstep(3.65, 4.35, lt);
    interactPhase = clamp(rise * fall, 0, 1);
  }

  // Vertical position: gentle hover, slight dip/lift during interaction
  const baseY = 0.51;
  const floatAmp = lerp(0.032, 0.018, interactPhase);
  const interactDip = Math.sin(interactPhase * Math.PI) * -0.022;
  const screenY = baseY + floatWave * floatAmp + interactDip;
  const velocityY = floatVel * floatAmp * (Math.PI * 2);

  // Squash & stretch coupled to vertical velocity & crossing energy
  const stretchImpulse = clamp(velocityY * 0.16, -0.06, 0.06);
  const crossingStretch = tl.crossing.active ? tl.crossing.sparkIntensity * 0.08 : 0;
  const scaleX = 1.0 - stretchImpulse * 0.65 + crossingStretch;
  const scaleY = 1.0 + stretchImpulse * 0.85 - crossingStretch * 0.45;

  // Gentle forward lean while cruising
  const tilt = clamp(velocityX * 0.28, -0.14, 0.18) * (1 - interactPhase * 0.65);

  // 4 soft waving skirt hem lobes trailing smoothly behind motion
  const hemTrail = clamp(-velocityX * 1.4, -0.9, 0.9);
  const hemLobes: [number, number, number, number] = [
    Math.sin(floatPhase * 1.0 + 0.0) * 0.8 + hemTrail * 0.35,
    Math.sin(floatPhase * 1.0 - 0.85) * 0.9 + hemTrail * 0.25,
    Math.sin(floatPhase * 1.0 - 1.7) * 0.85 + hemTrail * 0.15,
    Math.sin(floatPhase * 1.0 - 2.55) * 0.75 + hemTrail * 0.05,
  ];

  // Periodic natural blink every ~3.4s (deterministic)
  const blinkCycle = (motionTime + 1.1) % 3.4;
  const blink = blinkCycle < 0.14 ? Math.sin((blinkCycle / 0.14) * Math.PI) : 0;

  // DevTools era playful wink near end of Bar 2 / early Bar 3
  let winkRight = 0;
  if (tl.segment.era?.slug === 'devtools' && tl.localTime > 3.7 && tl.localTime < 4.55) {
    winkRight = Math.sin(clamp((tl.localTime - 3.7) / 0.85, 0, 1) * Math.PI);
  }

  // Gaze tracks interaction target during Bar 2, looks eagerly ahead when approaching border
  let lookX = 0.35;
  let lookY = floatWave * 0.12;
  if (interactPhase > 0.1) {
    lookX = lerp(0.35, 0.65, interactPhase);
    lookY = lerp(lookY, 0.22, interactPhase);
  } else if (tl.crossing.active) {
    lookX = 0.72;
    lookY = -0.05;
  }

  // Expression state machine
  let expression: GhostExpression = 'curious';
  if (winkRight > 0.3) {
    expression = 'wink';
  } else if (interactPhase > 0.45) {
    expression = 'mischievous';
  } else if (tl.crossing.active && tl.crossing.signedProgress > 0) {
    expression = 'delighted';
  } else if (tl.segment.kind === 'era' && tl.barInEra === 2) {
    expression = 'delighted';
  } else if (tl.segment.kind === 'era' && tl.barInEra === 0) {
    expression = 'curious';
  }

  // Animated mini hands: tucked when cruising, actively reaching/poking during Bar 2
  const pokeOsc = Math.sin(motionTime * Math.PI * 4) * 0.22 * interactPhase;
  const rightHand: GhostHandState = {
    extension: clamp(0.15 + interactPhase * 0.85, 0, 1),
    dx: lerp(0.58, 1.08, interactPhase) + pokeOsc,
    dy: lerp(0.12, -0.04, interactPhase) + Math.sin(floatPhase) * 0.06,
    rotation: lerp(0.18, -0.35, interactPhase) + pokeOsc * 0.8,
  };
  const leftHand: GhostHandState = {
    extension: clamp(0.12 + interactPhase * 0.55, 0, 1),
    dx: lerp(-0.56, -0.82, interactPhase * 0.7),
    dy: lerp(0.14, 0.04, interactPhase) - Math.sin(floatPhase) * 0.05,
    rotation: lerp(-0.2, 0.25, interactPhase),
  };

  // Visibility in main corridor: enters from t = 3.25s onward, fades out cleanly as Outro pulls back
  const visibleInCorridor = t >= 3.25 && tl.outroVisibility < 0.92;

  // Style resolution across left & right of border seam
  const leftStyle = getStyleForPanel(tl.leftPanelIndex);
  const rightStyle = getStyleForPanel(tl.rightPanelIndex);
  const activeStyle =
    tl.segment.kind === 'era' && tl.segment.era
      ? tl.segment.era.ghostStyle
      : tl.segment.kind === 'intro'
        ? 'sketch'
        : ERAS[ERAS.length - 1].ghostStyle;

  // Estimate ghost body split ratio relative to crossing seam
  const ghostHalfWidth = 0.075;
  const distFromSeam = screenX - tl.seamScreenX;
  const crossingSplitRatio = clamp((distFromSeam + ghostHalfWidth) / (ghostHalfWidth * 2), 0, 1);

  return {
    worldX,
    screenX,
    screenY,
    velocityX,
    velocityY,
    tilt,
    scaleX,
    scaleY,
    floatPhase,
    hemLobes,
    hemTrail,
    lookX,
    lookY,
    blink,
    winkRight,
    expression,
    interactPhase,
    leftHand,
    rightHand,
    visibleInCorridor,
    activeStyle,
    isCrossing: tl.crossing.active,
    leftStyle,
    rightStyle,
    crossingSplitRatio,
  };
}
