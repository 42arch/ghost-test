import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';
import { clamp, smoothstep, smootherstep } from '../timeline/timeline';

const zoetropeEraIndex = ERAS.findIndex((e) => e.slug === 'zoetrope');
export const ZOETROPE_ERA_START =
  INTRO_DURATION + Math.max(0, zoetropeEraIndex) * ERA_DURATION;
export const ZOETROPE_ERA_DURATION = ERA_DURATION;
export const ZOETROPE_PUSH_APPROACH_TIME = 2.04;
export const ZOETROPE_PUSH_IMPACT_TIME = 2.3;
export const ZOETROPE_IMPULSE_DURATION = 1.75;
export const ZOETROPE_SHUTTER_BASE_FPS = 12;
export const ZOETROPE_RING_SLOT_COUNT = 12;

export const ZOETROPE_BASE_ANGULAR_VELOCITY = 2.55;
export const ZOETROPE_SURGE_ANGLE_GAIN = 3.15;
export const ZOETROPE_SURGE_START = 2.3;
export const ZOETROPE_SURGE_END = 3.85;

export interface ZoetropeTimerState {
  /** Unquantized era-local time (0..6.0s) driving continuous physical recoil */
  continuousTime: number;
  /** Discrete optical-shutter stepped time (12fps base, accelerates with drum speed) */
  shutterStepTime: number;
  /** Monotonic integer shutter tick index */
  shutterTickIndex: number;
  /** Effective optical slit shutter frequency in Hz (12..18.5fps) */
  shutterFps: number;
  /** 0..1 ghost reaching out and pressing against the rotating brass drum wall */
  pushProgress: number;
  /** Whether the dedicated post-impact inertial jitter timer is currently running */
  impulseActive: boolean;
  /** Elapsed time in seconds since push contact (0 before impact) */
  impulseElapsed: number;
  /** Normalized 0..1 progress through the damped inertial impulse window */
  impulseProgress: number;
  /** Underdamped horizontal recoil of the brass cylinder drum (px) */
  drumJitterX: number;
  /** Underdamped vertical spindle-bearing chatter (px) */
  drumJitterY: number;
  /** Subtle damped rotational wobble of the brass drum frame (rad) */
  drumTiltJitterRad: number;
  /** -1..1 damped push-back reaction felt by the ghost's pushing hand & wrist */
  handRecoilOffset: number;
  /** 0..1 monotonic decay envelope for impact shockwave arcs and rim vibrations */
  inertiaShock: number;
  /** Continuous cumulative drum rotation angle (rad), including subtle inertial kickback */
  drumAngle: number;
  /** Optical-slit stepped drum angle (rad) preserving authentic zoetrope frame cadence */
  shutterDrumAngle: number;
  /** Instantaneous drum angular velocity (rad/s) */
  angularVelocity: number;
  /** 0..1 acceleration surge envelope */
  speedBoost: number;
  /** Fast-sweeping black vertical shutter bar phase */
  shutterPhase: number;
  /** Persistent 0..11 ring frame index nearest the push contact zone at impact */
  impactFrameIndex: number;
}

export interface StaggeredPonyMotion {
  /** Circular step distance (0..6) from the push contact frame around the 12-frame ring */
  slotOrder: number;
  /** Propagation time delay (seconds) before the torque wave reaches this pony */
  lagSeconds: number;
  /** Delayed drum angle experienced by this pony (rad) */
  staggeredAngle: number;
  /** Signed angular lag relative to master drum angle (<= 0 during acceleration) */
  lagOffsetAngle: number;
  /** Horizontal visual lag displacement relative to its engraved frame slot (px) */
  lagOffsetPx: number;
  /** Delayed galloping stride phase (rad) for progressive herd acceleration */
  staggeredStride: number;
  /** Additional forward torque pitch lean as the surge wave hits this pony (rad) */
  staggeredPitch: number;
  /** 0..1 local acceleration surge intensity for this specific pony */
  localSpeedBoost: number;
  /** 0..1 opacity multiplier for Muybridge chronophotography sepia afterimages */
  afterimageAlpha: number;
  /** Horizontal spacing (px) between trailing chronophotography afterimages */
  afterimageTrailPx: number;
}

function evaluateSurgeIntegral(t: number): number {
  if (t <= ZOETROPE_SURGE_START) return 0;
  return smootherstep(ZOETROPE_SURGE_START, ZOETROPE_SURGE_END, t) * ZOETROPE_SURGE_ANGLE_GAIN;
}

function evaluateSpeedBoostEnvelope(t: number): number {
  return clamp(
    smoothstep(ZOETROPE_SURGE_START, ZOETROPE_SURGE_START + 0.3, t) *
      (1 - smoothstep(3.25, 4.15, t)),
    0,
    1,
  );
}

/**
 * Evaluates raw continuous drum rotation angle (rad) without high-frequency jitter.
 */
export function evaluateMasterDrumAngle(t: number): number {
  const ct = clamp(t, 0, ZOETROPE_ERA_DURATION);
  return ct * ZOETROPE_BASE_ANGULAR_VELOCITY + evaluateSurgeIntegral(ct);
}

/**
 * Computes the continuous-to-optical-slit stepped clock.
 * Runs at an authentic 12fps baseline and increases shutter tick cadence proportionally
 * to drum angular velocity during the Bar 2 acceleration surge.
 */
function evaluateShutterClock(ct: number): {
  shutterStepTime: number;
  shutterTickIndex: number;
  shutterFps: number;
} {
  // Integrated tick count: baseline 12 ticks/s + extra ticks accumulated during boost
  const boostTicks = evaluateSurgeIntegral(ct) * 2.15;
  const continuousTicks = ct * ZOETROPE_SHUTTER_BASE_FPS + boostTicks;
  const shutterTickIndex = Math.floor(continuousTicks + 1e-6);

  // Instantaneous shutter rate (12fps calm -> ~18.5fps at peak surge)
  const eps = 0.005;
  const dSurge =
    (evaluateSurgeIntegral(ct + eps) - evaluateSurgeIntegral(Math.max(0, ct - eps))) /
    (2 * eps);
  const shutterFps = ZOETROPE_SHUTTER_BASE_FPS + dSurge * 2.15;

  // Map integer tick index back to a crisp stepped time (exact 1/12s steps pre-impact)
  const shutterStepTime =
    shutterTickIndex / Math.max(ZOETROPE_SHUTTER_BASE_FPS, shutterFps * 0.5 + ZOETROPE_SHUTTER_BASE_FPS * 0.5);
  // Keep shutterStepTime tightly coupled to ct within 1 shutter period so drum never drifts
  const stepPeriod = 1 / shutterFps;
  const snappedTime = Math.floor(ct / stepPeriod + 1e-6) * stepPeriod;

  return {
    shutterStepTime: clamp(snappedTime, 0, ZOETROPE_ERA_DURATION),
    shutterTickIndex,
    shutterFps,
  };
}

/**
 * Dedicated Victorian Zoetrope mechanical timer & inertial physics evaluator.
 *
 * Combines:
 * 1. A continuous mechanical impulse timer triggered at push contact (t = 2.30s)
 *    that drives realistic underdamped spring-mass-damper recoil on the heavy brass drum,
 *    spindle axle, and pushing ghost hand.
 * 2. A variable-cadence 12fps optical-slit shutter clock for authentic zoetrope frame stepping.
 */
export function evaluateZoetropeTimer(continuousLocalTime: number): ZoetropeTimerState {
  const ct = clamp(continuousLocalTime, 0, ZOETROPE_ERA_DURATION);

  const pushIn = smoothstep(ZOETROPE_PUSH_APPROACH_TIME, 2.48, ct);
  const pushOut = 1 - smoothstep(2.86, 3.28, ct);
  const pushProgress = clamp(pushIn * pushOut, 0, 1);

  const speedBoost = evaluateSpeedBoostEnvelope(ct);

  // Dedicated post-impact mechanical impulse timer
  const rawElapsed = ct - ZOETROPE_PUSH_IMPACT_TIME;
  const impulseElapsed = rawElapsed > 0 ? rawElapsed : 0;
  const impulseActive = rawElapsed > 0 && rawElapsed <= ZOETROPE_IMPULSE_DURATION;
  const impulseProgress = clamp(impulseElapsed / ZOETROPE_IMPULSE_DURATION, 0, 1);

  let drumJitterX = 0;
  let drumJitterY = 0;
  let drumTiltJitterRad = 0;
  let handRecoilOffset = 0;
  let inertiaShock = 0;
  let angularKickback = 0;

  if (impulseElapsed > 0) {
    const dt = impulseElapsed;
    // Smooth 28ms contact attack followed by authentic underdamped exponential decay
    const attack = smoothstep(0, 0.028, dt);
    const tailFade = 1 - smoothstep(ZOETROPE_IMPULSE_DURATION - 0.25, ZOETROPE_IMPULSE_DURATION, dt);
    const gate = attack * tailFade;

    // Primary tangential brass-wall torsional recoil (~5.4 Hz) + metallic overtone (~9.8 Hz)
    const primaryOsc = Math.exp(-3.4 * dt) * Math.sin(dt * 34.0);
    const metallicOvertone = Math.exp(-5.1 * dt) * Math.sin(dt * 61.5 + 0.65) * 0.34;
    drumJitterX = gate * 13.5 * (primaryOsc + metallicOvertone);

    // Secondary vertical spindle-bearing chatter (out of phase for believable 2D mechanical shudder)
    const axleOsc = Math.exp(-4.0 * dt) * Math.cos(dt * 44.0 + 0.3);
    drumJitterY = gate * 5.8 * axleOsc;

    // Subtle damped rocking tilt of the heavy brass drum frame
    const tiltOsc = Math.exp(-3.8 * dt) * Math.sin(dt * 27.5 + 0.35);
    drumTiltJitterRad = gate * 0.0125 * tiltOsc;

    // Ghost hand & wrist recoil kicking back against the drum's rotational inertia
    handRecoilOffset = clamp(-gate * Math.exp(-4.2 * dt) * Math.sin(dt * 31.0) * 1.15, -1, 1);

    // Clean monotonic decay envelope for vibration arcs, rattling rivets & contact glow
    inertiaShock = clamp(gate * Math.exp(-2.85 * dt), 0, 1);

    // Subtle torsional kickback ripple inside the drum's angular rotation on impact
    angularKickback = -gate * 0.068 * Math.exp(-4.3 * dt) * Math.sin(dt * 30.0);
  }

  const baseDrumAngle = evaluateMasterDrumAngle(ct);
  const drumAngle = baseDrumAngle + angularKickback;

  const { shutterStepTime, shutterTickIndex, shutterFps } = evaluateShutterClock(ct);
  const shutterDrumAngle = evaluateMasterDrumAngle(shutterStepTime) + angularKickback * 0.55;

  // Instantaneous angular velocity via centered difference
  const eps = 0.008;
  const angularVelocity = Math.max(
    1.5,
    (evaluateMasterDrumAngle(ct + eps) - evaluateMasterDrumAngle(Math.max(0, ct - eps))) /
      (2 * eps),
  );

  const shutterPhase = ct * 4.5 + evaluateSurgeIntegral(ct) * 0.92;

  // Compute persistent ring frame (0..11) at the push zone at exact impact time
  const impactAngle = evaluateMasterDrumAngle(ZOETROPE_PUSH_IMPACT_TIME);
  const impactFrameIndex =
    ((Math.round(impactAngle * 1.65) % ZOETROPE_RING_SLOT_COUNT) + ZOETROPE_RING_SLOT_COUNT) %
    ZOETROPE_RING_SLOT_COUNT;

  return {
    continuousTime: ct,
    shutterStepTime,
    shutterTickIndex,
    shutterFps,
    pushProgress,
    impulseActive,
    impulseElapsed,
    impulseProgress,
    drumJitterX,
    drumJitterY,
    drumTiltJitterRad,
    handRecoilOffset,
    inertiaShock,
    drumAngle,
    shutterDrumAngle,
    angularVelocity,
    speedBoost,
    shutterPhase,
    impactFrameIndex,
  };
}

/**
 * Computes the exact persistent 0..11 ring frame index nearest to the ghost's push point
 * at impact time (`t = ZOETROPE_PUSH_IMPACT_TIME`) for a given viewport width & pony spacing,
 * ensuring the staggered acceleration wave originates strictly from the ghost's pushing hand.
 */
export function computeImpactFrameIndex(
  ghostPushX: number,
  ponySpacingPx: number,
  ringCount = ZOETROPE_RING_SLOT_COUNT,
): number {
  const impactAngle = evaluateMasterDrumAngle(ZOETROPE_PUSH_IMPACT_TIME);
  const impactTravelPx = impactAngle * 165;
  const travelOffset = impactTravelPx % ponySpacingPx;
  const baseCellShift = Math.floor(impactTravelPx / ponySpacingPx);
  const nearestCell = Math.round((ghostPushX - travelOffset) / ponySpacingPx);
  return (((nearestCell - baseCellShift) % ringCount) + ringCount) % ringCount;
}

/**
 * Computes shortest circular ring distance (0..6) between a pony's persistent
 * 12-frame strip index and the impact origin frame so the acceleration torque wave
 * propagates seamlessly around the circular cylinder without viewport-wrap popping.
 */
export function computeRingSlotOrder(
  frameIndex: number,
  impactFrameIndex: number,
  ringCount = ZOETROPE_RING_SLOT_COUNT,
): number {
  const diff = (((frameIndex - impactFrameIndex) % ringCount) + ringCount) % ringCount;
  return Math.min(diff, ringCount - diff);
}

/**
 * Evaluates staggered acceleration & visual lag for a single pony around the zoetrope ring.
 *
 * Ponies closer to the ghost's push point (slotOrder = 0) surge forward immediately,
 * while ponies further around the circular drum strip (slotOrder = 1..6) experience a
 * progressive temporal lag (`lagSeconds`) in angular surge, galloping stride cadence,
 * forward torque pitch, and Muybridge chronophotography afterimage trailing before
 * smoothly catching back up to synchronized spacing once acceleration settles.
 */
export function evaluateStaggeredPonyMotion(
  timer: ZoetropeTimerState,
  slotOrder: number,
  ponySpacingPx: number,
  ponyIndexOffset = 0,
): StaggeredPonyMotion {
  const maxOrder = Math.floor(ZOETROPE_RING_SLOT_COUNT / 2); // 6
  const clampedOrder = clamp(slotOrder, 0, maxOrder);
  const orderNorm = clampedOrder / maxOrder;

  // Progressive torque-wave propagation delay around the ring (0s -> 0.54s)
  const lagSeconds = clampedOrder * 0.09;

  // Use optical-slit stepped time for authentic zoetrope stride stepping, blended smoothly with continuous lag
  const evalTime = timer.shutterStepTime;
  const delayedTime = Math.max(0, evalTime - lagSeconds);

  const masterSurge = evaluateSurgeIntegral(evalTime);
  const delayedSurge = evaluateSurgeIntegral(delayedTime);

  // Subtle underdamped elastic snap-back ripple as each strip segment finishes catching up
  let elasticRipple = 0;
  const slotElapsed = timer.continuousTime - (ZOETROPE_PUSH_IMPACT_TIME + lagSeconds);
  if (slotElapsed > 0 && clampedOrder > 0) {
    const slotAttack = smoothstep(0, 0.055, slotElapsed);
    const slotFade = 1 - smoothstep(1.35, 1.85, slotElapsed);
    elasticRipple =
      -slotAttack * slotFade * 0.085 * orderNorm * Math.exp(-3.0 * slotElapsed) * Math.sin(slotElapsed * 15.5);
  }

  // Angular lag is 0 before push, markedly negative during acceleration, and settles cleanly to 0 afterward!
  const lagOffsetAngle = delayedSurge - masterSurge + elasticRipple;

  // Visual horizontal lag clamped safely below 35% of ponySpacing so adjacent horses never collide
  const maxLagPx = ponySpacingPx * 0.35;
  const lagOffsetPx = clamp(lagOffsetAngle * 118, -maxLagPx, maxLagPx);

  const staggeredAngle = timer.shutterDrumAngle + lagOffsetAngle;
  const staggeredStride = staggeredAngle * 3.15 + ponyIndexOffset * 1.15;

  // Local acceleration surge intensity arrives later for higher slotOrder!
  const localSpeedBoost = evaluateSpeedBoostEnvelope(delayedTime);

  // Extra forward pitch torque while catching up + elastic settle
  const lagMagnitude = Math.abs(lagOffsetAngle);
  const staggeredPitch = localSpeedBoost * 0.085 + clamp(lagMagnitude * 0.16, 0, 0.14);

  // Pronounced Muybridge chronophotography sepia afterimage echoes while lagging behind master drum
  const rawAfterimage = clamp(lagMagnitude * 1.28 + localSpeedBoost * 0.42, 0, 1);
  const afterimageAlpha =
    timer.continuousTime <= ZOETROPE_PUSH_IMPACT_TIME ? 0 : smoothstep(0.05, 0.8, rawAfterimage);
  const afterimageTrailPx = clamp(15 + lagMagnitude * 36 + localSpeedBoost * 18, 12, 54);

  return {
    slotOrder: clampedOrder,
    lagSeconds,
    staggeredAngle,
    lagOffsetAngle,
    lagOffsetPx,
    staggeredStride,
    staggeredPitch,
    localSpeedBoost,
    afterimageAlpha,
    afterimageTrailPx,
  };
}
