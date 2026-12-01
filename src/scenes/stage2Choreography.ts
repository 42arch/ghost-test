import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';
import { clamp, lerp, smoothstep, smootherstep } from '../timeline/timeline';

export interface StainedGlassChoreography {
  /** Normalized 0..1 ghost gripping and tilting the hanging crystal prism during Bar 2 */
  nudgeProgress: number;
  /** Hanging brass-and-crystal prism rotation in radians (tilted by ghost, then damped pendulum swing on release) */
  prismTiltRad: number;
  /** 0..1 optical starburst flash inside the crystal prism as it catches & bends the sunbeam */
  prismFlash: number;
  /** Refracted rainbow beam angle offset in radians (tilts from cathedral floor onto knight's visor in Bar 2) */
  beamTiltRad: number;
  /** 0..1 intensity of rainbow light hitting knight's visor/eyes */
  rainbowOnKnight: number;
  /** 0..1 knight squinting response */
  knightSquint: number;
  /** 0..1 knight lifting his heraldic kite shield defensively against the rainbow glare */
  shieldRaise: number;
  /** 0..1 knight slight backward head recoil when blinded */
  headRecoil: number;
  /** 0..1 comedic stained-glass sweatdrop during the cheeky double-tilt tease */
  sweatDrop: number;
  /** 0..1 helmet plume twitch oscillation */
  plumeTwitch: number;
  /** 0..1 knight recovery blink in Bar 3 after glare subsides */
  knightBlink: number;
  /** 0..1 playful extra tilt tease that skips rainbow glints over the raised shield */
  teasePulse: number;
}

/**
 * Pure deterministic choreography for Era 02 (Gothic Stained Glass, 6.0s local time):
 * - Bar 1 (0.0..1.95s): Golden sunbeam streams from rose window through hanging crystal prism onto floor; knight stands solemnly.
 * - Bar 2a (1.95..3.15s): Ghost grips & tilts the hanging prism; rainbow bends onto knight's visor; knight squints & raises shield.
 * - Bar 2b (3.15..4.05s): Ghost cheekily wiggles the prism an extra notch, skipping prismatic sparks right over the shield rim.
 * - Bar 3 (4.05..6.0s): Ghost releases prism (damped pendulum swing) & glides off; knight lowers shield and blinks back to composure.
 */
export function evaluateStainedGlassChoreography(localTime: number): StainedGlassChoreography {
  const lt = clamp(localTime, 0, 6.0);

  // Bar 2 (1.95..4.15s): Ghost reaches out to grip and tilt the suspended crystal prism
  const nudgeIn = smootherstep(1.95, 2.65, lt);
  const nudgeOut = 1 - smootherstep(3.85, 4.35, lt);
  const nudgeProgress = clamp(nudgeIn * nudgeOut, 0, 1);

  // Playful cheeky extra tilt pulse once the knight starts lifting his shield (3.15..3.95s)
  const teaseEnv = smoothstep(3.05, 3.35, lt) * (1 - smoothstep(3.75, 4.1, lt));
  const teasePulse = clamp(teaseEnv * (0.65 + 0.35 * Math.sin((lt - 3.15) * Math.PI * 3.2)), 0, 1);

  // Underdamped pendulum swing after ghost lets go at t = 4.15s
  let pendulumSwing = 0;
  if (lt > 4.15) {
    const dt = lt - 4.15;
    pendulumSwing = Math.exp(-dt * 2.6) * Math.sin(dt * 7.8) * 0.22;
  }

  // Gentle ambient breeze micro-sway in Bar 1 before contact
  const ambientSway = Math.sin(lt * 1.9) * 0.025 * (1 - nudgeProgress);
  const prismTiltRad = -nudgeProgress * 0.44 - teasePulse * 0.14 + pendulumSwing + ambientSway;

  // Optical starburst flare inside the crystal prism when refracting actively
  const prismFlash = clamp(nudgeProgress * 0.82 + teasePulse * 0.38, 0, 1);

  // Refracted rainbow shaft angle offset (tilts upward onto knight's visor during Bar 2)
  const beamTiltRad =
    (nudgeProgress * 0.25 + teasePulse * 0.045 - pendulumSwing * 0.32);

  const rainbowOnKnight = clamp(
    smoothstep(0.28, 0.88, nudgeProgress + teasePulse * 0.35),
    0,
    1,
  );

  // Knight squints right after rainbow hits his visor, holds squint through tease, then recovers
  const squintIn = smoothstep(2.45, 2.85, lt);
  const squintOut = 1 - smoothstep(4.15, 4.75, lt);
  const knightSquint = clamp(squintIn * squintOut, 0, 1);

  // Defensive kite-shield raise lags slightly behind initial squint, lowers smoothly in Bar 3
  const shieldIn = smootherstep(2.65, 3.25, lt);
  const shieldOut = 1 - smootherstep(4.2, 5.05, lt);
  const shieldRaise = clamp(shieldIn * shieldOut, 0, 1);

  // Slight backward head recoil while blinded
  const headRecoil = clamp(knightSquint * 0.78 + teasePulse * 0.22, 0, 1);

  // Comedic stained-glass bead when rainbow sneaks over the raised shield
  const sweatIn = smoothstep(3.2, 3.45, lt);
  const sweatOut = 1 - smoothstep(4.15, 4.55, lt);
  const sweatDrop = clamp(sweatIn * sweatOut, 0, 1);

  const plumeTwitch = knightSquint * Math.sin(lt * 19.0) * (0.62 + teasePulse * 0.38);

  // Relieved recovery blink in Bar 3 (around 4.85s..5.12s)
  const blink1 =
    lt > 4.82 && lt < 5.06 ? Math.sin(((lt - 4.82) / 0.24) * Math.PI) : 0;
  const knightBlink = clamp(blink1, 0, 1);

  return {
    nudgeProgress,
    prismTiltRad,
    prismFlash,
    beamTiltRad,
    rainbowOnKnight,
    knightSquint,
    shieldRaise,
    headRecoil,
    sweatDrop,
    plumeTwitch,
    knightBlink,
    teasePulse,
  };
}

export interface RubberHoseChoreography {
  /** 0..1 beat bounce pulse synced to 120 BPM (quantized upstream to 12fps) */
  beatBounce: number;
  /** 0..1 streetlamp leaning forward curiously toward ghost */
  lampLean: number;
  /** 0..1 ghost pressing down on the lampshade (hat-tip salute) */
  shadePress: number;
  /** Resulting vertical squash offset & tilt on the lampshade */
  shadeSquash: number;
  shadeTiltRad: number;
  /** 0..1 streetlamp delighted polite bow-back in early Bar 3 */
  politeBow: number;
}

/**
 * Pure deterministic choreography for Era 08 (1930s Rubber-Hose Animation, quantized 12fps local time).
 */
export function evaluateRubberHoseChoreography(quantizedLocalTime: number): RubberHoseChoreography {
  const lt = clamp(quantizedLocalTime, 0, 6.0);
  // 120 BPM = 2 beats/sec -> elastic double-time cartoon bounce
  const beatBounce = Math.abs(Math.sin(lt * Math.PI * 2.0));

  // Bar 1 -> Bar 2: Lamp leans forward curiously to inspect the passing ghost
  const leanIn = smoothstep(0.55, 1.85, lt);
  const leanOut = 1 - smoothstep(4.55, 5.55, lt);
  const lampLean = clamp(leanIn * leanOut, 0, 1);

  // Bar 2 (2.2..3.5s): Ghost gently presses the lampshade down over lamp's brow like a hat tip
  const pressIn = smoothstep(2.15, 2.65, lt);
  const pressHold = 1 - smoothstep(3.25, 3.6, lt);
  const shadePress = clamp(pressIn * pressHold, 0, 1);

  // Spring bounce when ghost releases shade at t = 3.4s
  let springBounce = 0;
  if (lt > 3.35 && lt < 4.5) {
    const dt = lt - 3.35;
    springBounce = Math.exp(-dt * 5.2) * Math.sin(dt * 19.0) * 0.35;
  }

  const shadeSquash = clamp(shadePress * 0.85 - springBounce, -0.35, 1.0);
  const shadeTiltRad = -0.22 * shadePress + springBounce * 0.42;

  // Bar 3 early (3.8..4.8s): Lamp cheerfully tips its own shade back in salute
  const bowIn = smoothstep(3.75, 4.15, lt);
  const bowOut = 1 - smoothstep(4.5, 5.05, lt);
  const politeBow = clamp(bowIn * bowOut, 0, 1);

  return {
    beatBounce,
    lampLean,
    shadePress,
    shadeSquash,
    shadeTiltRad,
    politeBow,
  };
}

export interface ParticleFieldChoreography {
  /** 0..1 intensity of aerodynamic path perturbation around & behind the moving ghost */
  pathWake: number;
  /** 0..1 harmonic alignment from chaotic stardust into full-bleed silky luminous flow ribbons while hovering */
  nebulaGather: number;
  /** Dynamic field density multiplier (>1.0 condensed luminous flow on hover, <1.0 airy wake tide when moving) */
  nebulaDensity: number;
  /** 0..1 Bar-2 subtle aura resonance energy */
  vortexStrength: number;
  /** Continuous harmonic drift phase */
  swirlPhase: number;
  /**
   * 0..1 Special 14->15 Qualitative Transition!
   * Freezes flowing particles on the crossing beat and snaps them into crisp CSS box-model lines.
   */
  freezeSnap: number;
  /** 0..1 time slowdown factor (1 = flowing freely, 0 = frozen on 14->15 snap) */
  flowSpeed: number;
}

/**
 * Pure deterministic choreography for Era 14 (GPU SDF Particle Field):
 * - Bar 1 (0.0..1.75s): Ghost glides through an airy curl-noise stardust field, leaving a silky aerodynamic wake.
 * - Bar 2 (1.75..3.85s): As ghost pauses in center, ambient turbulence harmonizes into full-bleed luminous silk flow ribbons parting gracefully around a calm ghost sanctuary.
 * - Bar 3 (3.75..5.15s): As ghost glides rightward, flow density dynamically compresses ahead into a shimmering crest and dilutes into an airy stardust wake behind.
 * - Crossing (88.15..89.0s): Special 14->15 freeze-and-snap transition into cyan CSS box lines.
 */
export function evaluateParticleFieldChoreography(
  localTime: number,
  globalTime: number,
): ParticleFieldChoreography {
  const lt = clamp(localTime, 0, 6.8);

  // Path wake peaks while ghost is actively cruising through the flow field (Bar 1 entry & Bar 3 exit)
  const entryCruise = clamp(smoothstep(0.05, 0.45, lt) * (1 - smootherstep(1.55, 2.25, lt)), 0, 1);
  const exitCruise = clamp(smootherstep(3.65, 4.25, lt) * (1 - smoothstep(5.25, 5.75, lt)), 0, 1);
  const pathWake = clamp(Math.max(entryCruise, exitCruise), 0, 1);

  // Harmonic flow alignment: scattered stardust -> sweeping silk ribbons on hover -> releases cleanly before CSS snap
  const gatherIn = smootherstep(1.55, 2.65, lt);
  const gatherOut = 1 - smootherstep(4.25, 5.18, lt);
  const nebulaGather = clamp(gatherIn * gatherOut, 0, 1);

  // Dynamic density tide: gently condenses (>1.15) into silky luminous bands while hovering in Bar 2,
  // then opens and shifts dynamically (<0.85) as the ghost moves rightward in Bar 3
  const hoverCondense = clamp(smootherstep(1.85, 2.75, lt) * (1 - smootherstep(3.45, 4.15, lt)), 0, 1);
  const moveDilate = clamp(smootherstep(3.55, 4.35, lt) * (1 - smootherstep(4.95, 5.45, lt)), 0, 1);
  const densityPulse = Math.sin(lt * 2.4) * 0.045 * nebulaGather;
  const nebulaDensity = clamp(1.0 + hoverCondense * 0.26 - moveDilate * 0.34 + densityPulse, 0.58, 1.36);

  const vIn = smootherstep(1.55, 2.45, lt);
  const vOut = 1 - smootherstep(4.35, 5.1, lt);
  const vortexStrength = clamp(vIn * vOut, 0, 1);
  const swirlPhase = lt * 1.15 + nebulaGather * 1.35;

  // Special Particles -> DevTools Qualitative Transition around crossing border (t = 83.0s for 14 eras)
  const particlesIdx = ERAS.findIndex((e) => e.slug === 'particles');
  const particlesExitTime = INTRO_DURATION + (particlesIdx + 1) * ERA_DURATION;
  const freezeSnap = smootherstep(particlesExitTime - 0.85, particlesExitTime - 0.04, globalTime);
  const flowSpeed = 1 - smoothstep(particlesExitTime - 0.95, particlesExitTime - 0.22, globalTime);

  return {
    pathWake,
    nebulaGather,
    nebulaDensity,
    vortexStrength,
    swirlPhase,
    freezeSnap,
    flowSpeed,
  };
}

export interface DevToolsChoreography {
  /** 0..1 ghost grabbing the bottom-right CSS resize handle */
  grabActive: number;
  /** Vertical scale multiplier applied to the ghost & CSS bounding box (1.0 -> 1.38 -> damped bounce -> 1.0) */
  stretchScaleY: number;
  /** Compensating horizontal scale for squash-and-stretch volume conservation */
  stretchScaleX: number;
  /** Live pixel dimensions displayed in CSS box badge & inspector panel */
  boxWidthPx: number;
  boxHeightPx: number;
  /** Live CSS translateY readout in px */
  translateYPx: number;
  /** 0..1 wink intensity directed straight at viewer after springing back */
  audienceWink: number;
  /** 0..1 resize handle highlight */
  handleHighlight: number;
  /** 0..1 entrance vector-snap flash from Era 14->15 transition */
  snapArrivalPulse: number;
}

/**
 * Pure deterministic choreography for Era 15 (Live Browser Inspector, breaking the 4th wall).
 */
export function evaluateDevToolsChoreography(
  localTime: number,
  floatPhase: number,
): DevToolsChoreography {
  const lt = clamp(localTime, 0, 6.0);

  // 0..0.65s: crisp vector-snap arrival glow completing the 14->15 transition
  const snapArrivalPulse = 1 - smoothstep(0.0, 0.65, lt);

  // Bar 2 (2.0..3.35s): Ghost grabs bottom-right resize handle and stretches itself taller!
  const grabIn = smoothstep(1.9, 2.25, lt);
  const grabOut = 1 - smoothstep(3.25, 3.4, lt);
  const grabActive = clamp(grabIn * grabOut, 0, 1);

  let stretchScaleY = 1.0;
  if (lt >= 2.1 && lt <= 3.35) {
    // Smooth pull downward from 1.0 -> 1.38 with subtle playful tug
    const pull = smootherstep(2.1, 2.85, lt);
    const tug = Math.sin((lt - 2.85) * 14.0) * 0.025 * smoothstep(2.8, 3.0, lt);
    stretchScaleY = lerp(1.0, 1.38, pull) + tug;
  } else if (lt > 3.35 && lt < 4.5) {
    // Released! Elastic spring-back bounce with overshoot
    const dt = lt - 3.35;
    stretchScaleY = 1.0 + 0.38 * Math.exp(-dt * 6.8) * Math.cos(dt * 17.5);
  }

  // Slight horizontal narrowing when stretched tall for organic squash-and-stretch
  const stretchScaleX = 1.0 / Math.sqrt(Math.max(0.75, stretchScaleY));

  const baseW = 136;
  const baseH = 160;
  const boxWidthPx = Math.round(baseW * stretchScaleX);
  const boxHeightPx = Math.round(baseH * stretchScaleY);
  const translateYPx = Number((Math.sin(floatPhase) * 18.0).toFixed(1));

  // Audience wink right after bouncing back (3.75..4.55s)
  const winkU = clamp((lt - 3.75) / 0.8, 0, 1);
  const audienceWink = lt > 3.75 && lt < 4.55 ? Math.sin(winkU * Math.PI) : 0;

  const handleHighlight = clamp(smoothstep(1.75, 2.1, lt) * (1 - smoothstep(3.3, 3.65, lt)), 0, 1);

  return {
    grabActive,
    stretchScaleY,
    stretchScaleX,
    boxWidthPx,
    boxHeightPx,
    translateYPx,
    audienceWink,
    handleHighlight,
    snapArrivalPulse,
  };
}
