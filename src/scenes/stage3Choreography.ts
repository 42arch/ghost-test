import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';
import { clamp, lerp, smoothstep, smootherstep } from '../timeline/timeline';
import { evaluateZoetropeTimer } from './zoetropeTimer';

export interface TassiliChoreography {
  /** 0..1 ghost dipping fingertip toward the foreground ochre stone pigment bowl */
  dipPigment: number;
  /** -1..1 rhythmic brushwork oscillation while painting on the sandstone cliff */
  paintStrokePhase: number;
  /** 0..1 permanent blown-ochre hand stencil pressed onto the rock wall right before painting */
  stencilStampProgress: number;
  /** 0..1 permanent cave-art mini-ghost mural appearance on the rock wall */
  paintProgress: number;
  /** 0..1 cheerful bounce of the newly painted cave-art mini-ghost */
  muralBounce: number;
  /** 0..1 expanding warm mineral light ripple radiating across the sandstone when mural completes */
  muralWakeWave: number;
  /** 0..1 joyful mid-air leap of the nearby Tassili rock-art gazelle */
  gazelleLeap: number;
  /** 0..1 rhythmic leap of the Tassili bow-and-plume hunter-dancer */
  dancerStep: number;
  /** 0..1 elder Round-Head Shaman raising arms & tilting feathered crown in wonder */
  shamanWonder: number;
  /** 0..1 rhythmic frame-drum vibration beside the Round-Head Shaman */
  drumBeat: number;
  /** 0..1 warm stone hearth firelight surge during Bar 2 celebration */
  hearthFlare: number;
  /** 0..1 warm hematite red-ochre glow on the ghost's painting hand */
  ochreGlow: number;
}

export function evaluateTassiliChoreography(localTime: number): TassiliChoreography {
  const lt = clamp(localTime, 0, 6.0);
  const dipPigment = clamp(
    smoothstep(1.52, 1.88, lt) * (1 - smoothstep(2.05, 2.38, lt)),
    0,
    1,
  );
  const paintWindow = clamp(
    smoothstep(1.95, 2.15, lt) * (1 - smoothstep(2.98, 3.22, lt)),
    0,
    1,
  );
  const paintStrokePhase = paintWindow * Math.sin((lt - 1.95) * 14.0);
  // Permanent blown-ochre hand stencil pressed right beside the mural as ghost starts painting
  const stencilStampProgress = smootherstep(1.92, 2.24, lt);
  // Permanent mineral-pigment mural painted onto the Saharan sandstone shelter wall
  const paintProgress = smootherstep(2.05, 3.05, lt);

  const muralBounce = clamp(
    smoothstep(2.95, 3.25, lt) *
      (1 - smoothstep(4.65, 5.45, lt)) *
      (0.35 + 0.65 * Math.abs(Math.sin((lt - 2.95) * Math.PI * 2.2))),
    0,
    1,
  );

  const muralWakeWave = clamp(
    smoothstep(2.92, 3.35, lt) * (1 - smoothstep(3.75, 4.35, lt)),
    0,
    1,
  );

  const gazelleLeap = clamp(
    smoothstep(2.85, 3.25, lt) *
      (1 - smoothstep(4.85, 5.65, lt)) *
      (0.4 + 0.6 * Math.abs(Math.sin((lt - 2.85) * Math.PI * 1.9))),
    0,
    1,
  );

  const dancerStep = clamp(
    smoothstep(2.98, 3.32, lt) *
      (1 - smoothstep(4.75, 5.45, lt)) *
      (0.3 + 0.7 * Math.abs(Math.sin((lt - 2.98) * Math.PI * 2.5))),
    0,
    1,
  );

  const shamanWonder = clamp(
    smootherstep(2.65, 3.15, lt) * (1 - smoothstep(4.85, 5.55, lt)),
    0,
    1,
  );

  const drumBeat = clamp(
    smoothstep(2.82, 3.18, lt) *
      (1 - smoothstep(4.65, 5.35, lt)) *
      Math.abs(Math.sin((lt - 2.82) * Math.PI * 4.0)),
    0,
    1,
  );

  const hearthFlare = clamp(
    smootherstep(2.35, 3.05, lt) * (1 - smoothstep(4.75, 5.65, lt)),
    0,
    1,
  );

  const ochreGlow = clamp(
    smoothstep(1.72, 2.15, lt) * (1 - smoothstep(2.90, 3.12, lt)),
    0,
    1,
  );

  return {
    dipPigment,
    paintStrokePhase,
    stencilStampProgress,
    paintProgress,
    muralBounce,
    muralWakeWave,
    gazelleLeap,
    dancerStep,
    shamanWonder,
    drumBeat,
    hearthFlare,
    ochreGlow,
  };
}

export interface ClayChoreography {
  pressDown: number;           // 0..1 ghost pressing hands into wet clay
  imprintDepth: number;        // 0..1 permanent recessed handprints left in wet clay
  scribeAnger: number;         // 0..1 bas-relief scribe raising reed stylus exasperatedly
  stylusShake: number;         // rapid oscillation when scribe waves stylus
  /** 0..1 real-time global wet-clay moisture film reflectivity across the tablet */
  wetnessReflectivity: number;
  /** 0..1 real-time localized moisture pooling & slip-water sheen inside the stamped handprints */
  imprintMoisture: number;
  /** 0..1 displaced wet-clay rim ridge squeezed outward around the handprints */
  rimDisplace: number;
  /** Continuous slow sunlight sweep phase for raking wet-clay specular reflections */
  lightSweepPhase: number;
}

export function evaluateClayChoreography(localTime: number): ClayChoreography {
  const lt = clamp(localTime, 0, 6.0);
  const pressIn = smootherstep(2.0, 2.55, lt);
  const pressOut = 1 - smootherstep(2.95, 3.45, lt);
  const pressDown = clamp(pressIn * pressOut, 0, 1);

  // Handprints stay permanently stamped in the wet clay after press!
  const imprintDepth = smootherstep(2.35, 2.68, lt);

  // Raised mud lip squeezes outward slightly ahead of full depth and settles slightly after hands lift
  const rimRise = smootherstep(2.18, 2.62, lt);
  const rimSettle = smootherstep(3.15, 3.85, lt);
  const rimDisplace = clamp(rimRise * (1 - rimSettle * 0.12), 0, 1);

  // Real-time moisture squeezed out into the fresh handprints: surges during press, then settles into a persistent damp glaze
  const moistureSurge = smootherstep(2.22, 2.72, lt);
  const moistureEvap = smootherstep(3.1, 5.6, lt);
  const imprintMoisture = clamp(moistureSurge * (1 - moistureEvap * 0.22), 0, 1);

  // Global damp clay surface reflectivity gently breathes with sunlight angle and peaks slightly on contact
  const wetnessReflectivity = clamp(0.62 + 0.08 * Math.sin(lt * 1.15) + pressDown * 0.14, 0, 1);
  const lightSweepPhase = lt * 0.42;

  // Scribe notices right after press and shakes reed stylus angrily
  const scribeAnger = smootherstep(2.75, 3.35, lt) * (1 - smoothstep(5.45, 5.95, lt) * 0.25);
  const stylusShake = scribeAnger * Math.sin(lt * 22.0);

  return {
    pressDown,
    imprintDepth,
    scribeAnger,
    stylusShake,
    wetnessReflectivity,
    imprintMoisture,
    rimDisplace,
    lightSweepPhase,
  };
}

export interface EmbroideryChoreography {
  tugAmount: number;         // 0..1 pulling golden thread loose from crane wing
  threadLoose: number;       // 0..1 how curled/unraveled the gold thread currently is
  patFlat: number;           // 0..1 hurried patting motion smoothing thread back flat
  craneGlance: number;       // 0..1 crane glancing back curiously at its wing
  /** 0..1 Hookean elastic pull tension while ghost tugs against the anchored wing stitch */
  threadTension: number;
  /** -1..1 damped spring-twang oscillation right after the taut gold thread slips loose or gets patted */
  threadVibration: number;
  /** 0..1 physical cloth & feather puckering creases radiating from the pulled needle anchor */
  fabricPucker: number;
  /** 0..1 neighboring couching stitches pulled slightly askew before being patted flush */
  unraveledStitches: number;
}

export function evaluateEmbroideryChoreography(localTime: number): EmbroideryChoreography {
  const lt = clamp(localTime, 0, 6.0);
  const tugIn = smootherstep(1.9, 2.55, lt);
  const tugHold = 1 - smootherstep(3.0, 3.35, lt);
  const tugAmount = clamp(tugIn * tugHold, 0, 1);

  // Patting phase (3.25..4.25s) with 3 quick gentle pats
  const patEnvelope = smoothstep(3.2, 3.45, lt) * (1 - smoothstep(4.05, 4.35, lt));
  const patFlat = clamp(patEnvelope * (0.55 + 0.45 * Math.abs(Math.sin((lt - 3.2) * Math.PI * 5.0))), 0, 1);

  // Thread curls loose during tug, then flattens smoothly back during pats
  const looseRise = smootherstep(2.1, 2.75, lt);
  const looseFixed = smootherstep(3.45, 4.15, lt);
  const threadLoose = clamp(looseRise * (1 - looseFixed * 0.94), 0, 1);

  // Elastic Hookean tension builds steeply while pinching & pulling (2.0..2.98s), then snaps free at ~3.02s!
  const tensionBuild = smootherstep(1.95, 2.68, lt);
  const tensionRelease = 1 - smoothstep(2.96, 3.14, lt);
  const threadTension = clamp(tensionBuild * tensionRelease, 0, 1);

  // Damped harmonic spring-twang right as the taut metallic thread slips free + gentle recoil on pats
  let threadVibration = 0;
  if (lt >= 2.98 && lt <= 3.78) {
    const dt = lt - 2.98;
    threadVibration = Math.exp(-dt * 6.8) * Math.sin(dt * 34.0);
  }
  if (patFlat > 0.15) {
    threadVibration += Math.sin((lt - 3.2) * 28.0) * patFlat * 0.22;
  }
  threadVibration = clamp(threadVibration, -1, 1);

  // Surrounding celadon silk & wing feathers pucker sharply under taut pull, then relax as patted smooth
  const residualPucker = threadLoose * 0.34;
  const fabricPucker = clamp(Math.max(threadTension * 0.95, residualPucker), 0, 1);

  // Adjacent gold couching stitches along the wing ridge lift askew under pull and lock back under patFlat
  const unraveledStitches = clamp(smootherstep(2.15, 2.82, lt) * (1 - smootherstep(3.5, 4.18, lt)), 0, 1);

  const craneGlance = clamp(smoothstep(2.35, 2.85, lt) * (1 - smoothstep(4.5, 5.2, lt)), 0, 1);
  return {
    tugAmount,
    threadLoose,
    patFlat,
    craneGlance,
    threadTension,
    threadVibration,
    fabricPucker,
    unraveledStitches,
  };
}

export interface ZoetropeChoreography {
  pushProgress: number;       // 0..1 ghost nudging brass drum wall
  drumAngle: number;          // cumulative rotation phase (accelerates sharply on push!)
  speedBoost: number;         // 0..1 half-beat acceleration surge
  shutterPhase: number;       // fast sweeping black shutter bars
  drumJitterX: number;        // underdamped horizontal inertial recoil (px)
  drumJitterY: number;        // vertical brass spindle chatter (px)
  drumTiltJitterRad: number;  // subtle rotational drum-frame wobble (rad)
  handRecoilOffset: number;   // -1..1 physical push-back reaction on ghost's pushing hand
  inertiaShock: number;       // 0..1 damped impact envelope
  impulseActive: boolean;     // whether post-impact inertial recoil timer is running
}

export function evaluateZoetropeChoreography(localTime: number): ZoetropeChoreography {
  const timer = evaluateZoetropeTimer(localTime);
  return {
    pushProgress: timer.pushProgress,
    drumAngle: timer.drumAngle,
    speedBoost: timer.speedBoost,
    shutterPhase: timer.shutterPhase,
    drumJitterX: timer.drumJitterX,
    drumJitterY: timer.drumJitterY,
    drumTiltJitterRad: timer.drumTiltJitterRad,
    handRecoilOffset: timer.handRecoilOffset,
    inertiaShock: timer.inertiaShock,
    impulseActive: timer.impulseActive,
  };
}

export interface CyanotypeDatumStep {
  /** 0..1 leader extension & count-up progress for this elevation level */
  progress: number;
  /** 0..1 alpha visibility of the datum label */
  opacity: number;
  /** Smoothly interpolated meter value toward targetMeters */
  displayMeters: number;
  /** 0..1 highlight pulse when the datum locks in or during completion sweep */
  glow: number;
}

export interface CyanotypeChoreography {
  /** 0..1 smooth transition as the ghost latches onto the drafting compass leg */
  engage: number;
  /** 0..1 smooth release back to the travel corridor after completing the 360° circle */
  release: number;
  /** 0..1 active compass-riding weight (engage * (1 - release)) */
  orbitActive: number;
  /** 0..1 monotonic 360° scribed arc completion (stays permanently at 1 once finished) */
  sweepProgress: number;
  /** Current polar angle (radians) around datum center O, starting at Math.PI (9 o'clock) clockwise */
  orbitAngleRad: number;
  /** Live integer degree readout (0..360) for architectural protractor callout */
  sweepDegrees: number;
  /** 0..1 straightedge & set-square drafting guide engagement */
  straightedgeSlide: number;
  /** 0..1 crisp blueprint completion pulse when the circle closes at 360° */
  compassCompleteGlow: number;
  /** 4 bottom-to-top elevation datum reveal states: [±0.00m, +8.10m, +12.40m, +15.60m] */
  elevationDatums: [
    CyanotypeDatumStep,
    CyanotypeDatumStep,
    CyanotypeDatumStep,
    CyanotypeDatumStep,
  ];
  /** 0..1 upward blueprint datum rail scan progress (from ground ±0.00m up to +15.60m) */
  datumScanProgress: number;
  /** 0..1 progressive left-to-right reveal of the bottom-left graphic scale bar (0..4m) */
  scaleBarReveal: number;
  /** 0..1 progressive count-up reveal of floor plan dimensions (10.80m, 9.60m) */
  planDimReveal: number;
  /** 0..1 sequential graduation tick illumination along the center straightedge ruler */
  rulerTickReveal: number;
}

const ELEVATION_DATUM_TARGETS = [0, 8.1, 12.4, 15.6] as const;

export function evaluateCyanotypeChoreography(localTime: number): CyanotypeChoreography {
  const lt = clamp(localTime, 0, 6.0);
  const engage = smootherstep(1.82, 2.18, lt);
  const release = smootherstep(4.02, 4.48, lt);
  const orbitActive = clamp(engage * (1 - release), 0, 1);

  // Full 360° clockwise compass construction sweep during Bar 2 (2.15s .. 3.92s)
  const sweepProgress = smootherstep(2.15, 3.92, lt);
  const orbitAngleRad = Math.PI + sweepProgress * Math.PI * 2;
  const sweepDegrees = Math.round(sweepProgress * 360);

  // Architectural straightedge slides into tangent alignment as the ghost approaches
  const straightedgeSlide = smootherstep(1.45, 2.05, lt);

  // Crisp blueprint verification flash as the circle closes cleanly at 360°
  const compassCompleteGlow = clamp(
    smoothstep(3.82, 4.02, lt) * (1 - smoothstep(4.35, 5.05, lt)),
    0,
    1,
  );

  // Bottom-to-top elevation datum reveal (±0.00m -> +8.10m -> +12.40m -> +15.60m) across 0.35s..2.45s
  const datumWindows: Array<[number, number]> = [
    [0.35, 0.90],
    [0.85, 1.45],
    [1.35, 1.95],
    [1.85, 2.45],
  ];
  const elevationDatums = datumWindows.map(([t0, t1], idx) => {
    const progress = smootherstep(t0, t1, lt);
    const opacity = smoothstep(t0, t0 + 0.22, lt);
    const target = ELEVATION_DATUM_TARGETS[idx];
    const displayMeters = target * progress;
    // Brief lock-in glow as each level reaches 100%, plus gentle bottom-to-top echo at 360° completion
    const lockFlash =
      smoothstep(t1 - 0.14, t1, lt) * (1 - smoothstep(t1 + 0.04, t1 + 0.42, lt));
    const finishWaveT = 3.95 + idx * 0.14;
    const finishWave =
      smoothstep(finishWaveT, finishWaveT + 0.12, lt) *
      (1 - smoothstep(finishWaveT + 0.18, finishWaveT + 0.48, lt));
    const glow = clamp(Math.max(lockFlash, finishWave * 0.85), 0, 1);
    return { progress, opacity, displayMeters, glow };
  }) as [CyanotypeDatumStep, CyanotypeDatumStep, CyanotypeDatumStep, CyanotypeDatumStep];

  const datumScanProgress = smootherstep(0.35, 2.45, lt);
  const scaleBarReveal = smootherstep(0.30, 1.55, lt);
  const planDimReveal = smootherstep(0.45, 1.90, lt);
  const rulerTickReveal = smootherstep(1.50, 2.25, lt);

  return {
    engage,
    release,
    orbitActive,
    sweepProgress,
    orbitAngleRad,
    sweepDegrees,
    straightedgeSlide,
    compassCompleteGlow,
    elevationDatums,
    datumScanProgress,
    scaleBarReveal,
    planDimReveal,
    rulerTickReveal,
  };
}

export interface BauhausChoreography {
  bumpImpact: number;          // 0..1 crisp knock against crimson triangle / seesaw
  towerTiltRad: number;        // crimson triangle tilt (rad), peaks rightward then restores cleanly to 0
  beamExtraTiltRad: number;    // additional seesaw tilt of black crossbeam (rad)
  beamLandingDip: number;      // subtle downward spring cushion when yellow sphere lands back at center
  yellowRollX: number;         // legacy-compatible horizontal offset (px-scale) for rolling/flight
  /** Exact continuous yellow sphere center relative to resting beam-center (0, 0), in tower scale units (s) */
  ballX: number;
  ballY: number;
  /** Cumulative spin angle (rad) of the yellow sphere */
  ballSpinRad: number;
  /** 0..1 airborne weight (drives dashed Kandinsky trajectory & Moholy-Nagy stroboscopic echoes) */
  ballAirborne: number;
  /** 0..1 ricochet flash when yellow sphere bounces off the crimson vertical poster margin bar */
  ricochetFlash: number;
  /** 0..1 mid-air catch elastic squash & radial burst when ghost intercepts the sphere */
  catchBounce: number;
  /** 0..1 ghost actively carrying/balancing the yellow sphere overhead */
  ballHeld: number;
  /** 0..1 ghost reaching out to steady the leaning crimson triangle & toss the sphere back */
  catchSteady: number;
  /** 0..1 active blend weight shifting ghost from corridor glide into acrobatic catch/restore path */
  ghostChoreoWeight: number;
  /** Target ghost center relative to resting beam-center (0, 0), in tower scale units (s) */
  ghostTargetX: number;
  ghostTargetY: number;
  /** 0..1 crisp Bauhaus 0.0° plumb-line equilibrium flash once all 3 shapes lock back in harmony */
  equilibriumFlash: number;
  /** Sequential 0..1 lock-in highlights for left poster index (01 KREIS, 02 DREIECK, 03 QUADRAT) */
  kreisLock: number;
  dreieckLock: number;
  quadratLock: number;
}

/**
 * Computes the exact position of a ball sitting at local horizontal offset `localX` (in s-units)
 * along the black crossbeam, relative to the upright resting ball center (0, 0).
 */
function computeTiltedBeamBallPos(
  towerTiltRad: number,
  beamExtraTiltRad: number,
  localX: number,
): [number, number] {
  if (towerTiltRad === 0 && beamExtraTiltRad === 0 && localX === 0) {
    return [0, 0];
  }
  // Plinth pivot sits at (0, +1.20) relative to resting ball (0, 0)
  const pivotY = 1.2;
  // Triangle apex sits at (0, -0.88) from plinth pivot
  const apexX = Math.sin(towerTiltRad) * 0.88;
  const apexY = pivotY - Math.cos(towerTiltRad) * 0.88;
  // Ball sits at (localX, -0.32) in crossbeam frame rotated by (towerTiltRad + beamExtraTiltRad)
  const totalAng = towerTiltRad + beamExtraTiltRad;
  const cosA = Math.cos(totalAng);
  const sinA = Math.sin(totalAng);
  const bx = apexX + localX * cosA - -0.32 * sinA;
  const by = apexY + localX * sinA + -0.32 * cosA;
  return [bx, by];
}

export function evaluateBauhausChoreography(localTime: number): BauhausChoreography {
  const lt = clamp(localTime, 0, 6.0);

  // Act 1: Crisp playful knock against the crimson triangle & seesaw (peaks ~1.94s)
  const bumpImpact = clamp(
    smoothstep(1.72, 1.94, lt) * (1 - smoothstep(2.04, 2.32, lt)),
    0,
    1,
  );

  // Tower crimson triangle tilt: rocks sharply right on knock, teeters dramatically through 2.85s,
  // then ghost steadies it cleanly back to 0° by 4.18s (settled === 0 for lt >= 4.45s!)
  let towerTiltRad = 0;
  let beamExtraTiltRad = 0;
  if (lt > 1.82 && lt < 4.42) {
    const tiltOut = smootherstep(1.84, 2.46, lt);
    const recover = smootherstep(3.38, 4.12, lt);
    const teeterEnv = smoothstep(2.38, 2.68, lt) * (1 - recover);
    const teeter = Math.sin((lt - 2.42) * 10.5) * 0.055 * teeterEnv;
    const settleEnv = smoothstep(3.98, 4.08, lt) * (1 - smootherstep(4.12, 4.42, lt));
    const settleMicro = Math.sin((lt - 4.02) * 24.0) * 0.018 * settleEnv;
    towerTiltRad = tiltOut * (1 - recover) * 0.35 + teeter + settleMicro;
    beamExtraTiltRad = tiltOut * (1 - recover) * 0.24 + teeter * 1.15 - settleMicro * 1.4;
  }

  // Exact launch-point snapshot at tLaunch = 2.40s so beam->air transition is mathematically seamless!
  const tLaunch = 2.40;
  const tRicochet = 2.58;
  const tCatch = 2.98;
  const tTossStart = 3.54;
  const tLand = 4.02;

  const launchTowerTilt = smootherstep(1.84, 2.46, tLaunch) * 0.35;
  const launchBeamTilt = smootherstep(1.84, 2.46, tLaunch) * 0.24;
  const [launchX, launchY] = computeTiltedBeamBallPos(launchTowerTilt, launchBeamTilt, 0.68);

  // Crimson poster margin ricochet point & ghost mid-air catch/carry points (in s-units)
  const railX = 1.34;
  const railY = 0.16;
  const catchX = -1.26;
  const catchY = -0.18;
  const tossStartX = -0.68;
  const tossStartY = -0.24;

  // Landing micro-cushion on the black beam when the sphere touches back down at tLand = 4.02s
  const beamLandingDip =
    lt >= tLand && lt <= 4.48
      ? Math.exp(-(lt - tLand) * 10.5) * Math.sin((lt - tLand) * 26.0) * 0.065
      : 0;

  let ballX = 0;
  let ballY = 0;
  let ballSpinRad = 0;
  let ballAirborne = 0;
  let ballHeld = 0;

  if (lt <= 1.84) {
    // Resting calmly at exact center of the Bauhaus crossbeam
    ballX = 0;
    ballY = 0;
  } else if (lt < tLaunch) {
    // Rolling down the right-tilting seesaw crossbeam toward its right tip
    const u = smootherstep(1.90, tLaunch, lt);
    const localX = u * 0.68;
    [ballX, ballY] = computeTiltedBeamBallPos(towerTiltRad, beamExtraTiltRad, localX);
    ballSpinRad = u * 3.1;
  } else if (lt < tRicochet) {
    // Zipping off the beam tip into the crimson vertical poster rail!
    const u = (lt - tLaunch) / (tRicochet - tLaunch);
    ballX = lerp(launchX, railX, u);
    ballY = lerp(launchY, railY, u) - Math.sin(u * Math.PI) * 0.14;
    ballSpinRad = 3.1 + u * 2.2;
    ballAirborne = 1;
  } else if (lt < tCatch) {
    // High parabolic Bauhaus arc leftward across the poster (soaring cleanly at lt = 2.80s highlight!)
    const u = (lt - tRicochet) / (tCatch - tRicochet);
    ballX = lerp(railX, catchX, u);
    ballY = lerp(railY, catchY, u) - Math.sin(u * Math.PI) * 0.96;
    ballSpinRad = 5.3 - u * 5.8;
    ballAirborne = 1;
  } else if (lt < tTossStart) {
    // Caught cleanly overhead by the leaping ghost, elastic bounce, then carried right toward tower!
    const u = smootherstep(tCatch, tTossStart, lt);
    const bounce = Math.exp(-(lt - tCatch) * 9.5) * Math.sin((lt - tCatch) * 24.0) * 0.11;
    ballX = lerp(catchX, tossStartX, u);
    ballY = lerp(catchY, tossStartY, u) + bounce;
    ballSpinRad = -0.5 + u * 1.4;
    ballHeld = 1;
  } else if (lt < tLand) {
    // Precision arc toss back onto the newly leveled crossbeam center (0, 0)!
    const u = (lt - tTossStart) / (tLand - tTossStart);
    ballX = lerp(tossStartX, 0, u);
    ballY = lerp(tossStartY, 0, u) - Math.sin(u * Math.PI) * 0.56;
    ballSpinRad = 0.9 + u * 3.8;
    ballAirborne = 0.85;
  } else {
    // Restored dead-center on the black crossbeam with tiny springy cushion
    [ballX, ballY] = computeTiltedBeamBallPos(towerTiltRad, beamExtraTiltRad, 0);
    ballY += Math.max(0, beamLandingDip);
    ballSpinRad = 4.7;
  }

  // Crisp Bauhaus kinetic burst envelopes
  const ricochetFlash = clamp(
    smoothstep(tRicochet - 0.05, tRicochet + 0.02, lt) *
      (1 - smoothstep(tRicochet + 0.06, tRicochet + 0.34, lt)),
    0,
    1,
  );
  const catchBounce = clamp(
    smoothstep(tCatch - 0.04, tCatch + 0.04, lt) *
      (1 - smoothstep(tCatch + 0.10, tCatch + 0.42, lt)),
    0,
    1,
  );
  const catchSteady = clamp(
    smoothstep(3.18, 3.52, lt) * (1 - smoothstep(4.06, 4.46, lt)),
    0,
    1,
  );

  // Acrobatic ghost target path (in s-units relative to resting ball (0, 0)):
  // Approach tower -> knock -> leap left/up to intercept ball -> carry right & steady tower -> release
  const ghostChoreoWeight = clamp(
    smootherstep(1.38, 1.82, lt) * (1 - smootherstep(4.24, 4.78, lt)),
    0,
    1,
  );

  let ghostTargetX = -0.92;
  let ghostTargetY = 0.46;
  if (lt < 2.18) {
    // Lean right into the crimson triangle to deliver the playful knock
    const knock = smootherstep(1.65, 1.96, lt);
    ghostTargetX = lerp(-1.12, -0.78, knock);
    ghostTargetY = lerp(0.46, 0.54, knock);
  } else if (lt < tCatch) {
    // Zip leftward & leap upward to intercept the airborne yellow sphere!
    const u = smootherstep(2.18, tCatch, lt);
    ghostTargetX = lerp(-0.78, catchX, u);
    ghostTargetY = lerp(0.54, catchY + 0.44, u) - Math.sin(u * Math.PI) * 0.12;
  } else if (lt < tTossStart) {
    // Carry the caught sphere smoothly back toward the leaning tower (with catch squash!)
    const u = smootherstep(tCatch, tTossStart, lt);
    const squash = Math.exp(-(lt - tCatch) * 9.5) * Math.sin((lt - tCatch) * 24.0) * 0.09;
    ghostTargetX = lerp(catchX, tossStartX, u);
    ghostTargetY = lerp(catchY + 0.44, tossStartY + 0.46, u) + squash;
  } else {
    // Toss sphere back & float proudly beside the restored tower
    const u = smootherstep(tTossStart, 4.25, lt);
    ghostTargetX = lerp(tossStartX, -0.96, u);
    ghostTargetY = lerp(tossStartY + 0.46, 0.42, u);
  }

  // Crisp Bauhaus 0.0° equilibrium flash & sequential primary-color index lock-in (01/02/03)
  const equilibriumFlash = clamp(
    smoothstep(tLand - 0.04, tLand + 0.08, lt) * (1 - smoothstep(4.65, 5.35, lt)),
    0,
    1,
  );
  const kreisLock = smootherstep(tLand - 0.02, tLand + 0.16, lt);
  const dreieckLock = smootherstep(3.85, 4.08, lt);
  const quadratLock = smootherstep(3.72, 3.96, lt);

  const yellowRollX = ballX * 140;

  return {
    bumpImpact,
    towerTiltRad,
    beamExtraTiltRad,
    beamLandingDip,
    yellowRollX,
    ballX,
    ballY,
    ballSpinRad,
    ballAirborne,
    ricochetFlash,
    catchBounce,
    ballHeld,
    catchSteady,
    ghostChoreoWeight,
    ghostTargetX,
    ghostTargetY,
    equilibriumFlash,
    kreisLock,
    dreieckLock,
    quadratLock,
  };
}

export interface HalftoneChoreography {
  stealProgress: number;   // 0..1 ghost carrying the red "!" out of the detective's panel
  returnProgress: number;  // 0..1 tucking the "!" hastily back
  detectiveConfusion: number; // 0..1 detective showing puzzled "?" while "!" is missing
  exclamationHeld: number; // 0..1 whether ghost is currently holding the red "!"
}

export function evaluateHalftoneChoreography(localTime: number): HalftoneChoreography {
  const lt = clamp(localTime, 0, 6.0);
  const stealProgress = smootherstep(1.95, 2.65, lt);
  const returnProgress = smootherstep(3.55, 4.2, lt);
  const exclamationHeld = clamp(stealProgress * (1 - returnProgress), 0, 1);
  const detectiveConfusion = clamp(smoothstep(2.35, 2.85, lt) * (1 - smoothstep(3.85, 4.35, lt)), 0, 1);

  return { stealProgress, returnProgress, detectiveConfusion, exclamationHeld };
}

export interface OscilloscopeChoreography {
  /** 0..1 harmonic sympathy coupling between Little Ghost and the right-center Lissajous vortex */
  vortexResonance: number;
  /** 0..1 miniature glowing Lissajous harmonic knot weaving around the Little Ghost */
  ghostLissajousAura: number;
  /** 0..1 harmonic frequency/amplitude bloom of the main Lissajous vortex */
  lissajousMorph: number;
  /** 0..1 playful horizontal sine-wave CRT deflection rippling through the vector ghost */
  ghostWaveWarp: number;
  /** 0..1 dashed phosphor phase-coupling arc bridging ghost and vortex */
  couplingArcAlpha: number;
  /** 0..1 crisp harmonic lock pulse flash as resonance resolves cleanly in Bar 3 */
  stabilizePulse: number;
}

/**
 * Computes a strictly forward-monotonic horizontal screenX (0..1) for Era 10 so the
 * Little Ghost glides seamlessly along the CRT carrier wave, pauses gently right beside
 * the Lissajous vortex at Bar-2 highlight (~0.422), and matches `rawScreenX` identically
 * near both era borders (lt <= 1.0 or lt >= 5.0) without ever jumping or reversing.
 */
export function evaluateOscilloscopeGhostX(localTime: number, rawScreenX: number): number {
  const lt = clamp(localTime, 0, 6.0);
  if (lt <= 1.0 || lt >= 5.0) return rawScreenX;
  if (lt < 2.2) {
    return lerp(0.22, 0.35, smoothstep(1.0, 2.2, lt));
  }
  if (lt < 3.8) {
    return lerp(0.35, 0.385, smoothstep(2.2, 3.8, lt));
  }
  return lerp(0.385, 0.77, smoothstep(3.8, 5.0, lt));
}

export function evaluateOscilloscopeChoreography(localTime: number): OscilloscopeChoreography {
  const lt = clamp(localTime, 0, 6.0);

  // Smooth harmonic resonance envelope while Little Ghost meets the Lissajous vortex in Bar 2
  const resIn = smootherstep(1.75, 2.55, lt);
  const resOut = 1 - smootherstep(3.75, 4.55, lt);
  const vortexResonance = clamp(resIn * resOut, 0, 1);

  // Miniature Lissajous harmonic loop blooms around the ghost's vector body (peaks around 3.15s!)
  const ghostLissajousAura = clamp(
    smootherstep(2.05, 2.85, lt) * (1 - smootherstep(3.65, 4.35, lt)),
    0,
    1,
  );

  // Main Lissajous vortex blooms & morphs harmoniously with the ghost's presence
  const lissajousMorph = clamp(
    smootherstep(1.9, 3.0, lt) * (1 - smootherstep(3.9, 4.65, lt) * 0.55),
    0,
    1,
  );

  // Gentle sine-wave horizontal CRT deflection rippling through the ghost silhouette
  const ghostWaveWarp = clamp(
    smootherstep(2.15, 2.85, lt) * (1 - smootherstep(3.6, 4.25, lt)) * 0.72,
    0,
    1,
  );

  // Delicate dashed phosphor coupling arc bridging ghost and vortex
  const couplingArcAlpha = clamp(
    smoothstep(1.95, 2.45, lt) * (1 - smoothstep(3.85, 4.35, lt)),
    0,
    1,
  );

  // Crisp harmonic lock pulse as the ghost untangles cleanly into Bar 3
  const stabilizePulse = clamp(
    smoothstep(3.92, 4.14, lt) * (1 - smoothstep(4.34, 4.76, lt)),
    0,
    1,
  );

  return {
    vortexResonance,
    ghostLissajousAura,
    lissajousMorph,
    ghostWaveWarp,
    couplingArcAlpha,
    stabilizePulse,
  };
}

export interface NeonChoreography {
  tap1: number;            // first gentle tap pulse
  tap2: number;            // second gentle tap pulse
  signBrightness: number;  // flickering dim -> steady radiant glow after tap 2!
  sparkBurst: number;      // electric spark burst on taps
  wireframeMorph: number;  // 0..1 special 10->11 neon-to-wireframe crossing anticipation
}

export function evaluateNeonChoreography(localTime: number, globalTime: number): NeonChoreography {
  const lt = clamp(localTime, 0, 6.5);
  const tap1 = clamp(smoothstep(2.05, 2.25, lt) * (1 - smoothstep(2.35, 2.58, lt)), 0, 1);
  const tap2 = clamp(smoothstep(2.75, 2.95, lt) * (1 - smoothstep(3.05, 3.3, lt)), 0, 1);
  const sparkBurst = Math.max(tap1, tap2);

  // Before tap 2 (lt < 2.95): sputtering loose-contact neon flicker
  let signBrightness: number;
  if (lt < 2.92) {
    const flicker = Math.sin(lt * 31.0) * Math.sin(lt * 17.3);
    const baseDim = flicker > 0.12 ? 0.62 : 0.16;
    signBrightness = clamp(baseDim + tap1 * 0.45, 0.12, 1.0);
  } else {
    // Stable, radiant warm neon glow after tap 2!
    const stabilize = smootherstep(2.92, 3.25, lt);
    signBrightness = lerp(0.55, 1.0, stabilize) + Math.sin(lt * 5.0) * 0.03;
  }

  // Special Neon -> Lowpoly crossing dynamically aligned to Neon's exit border (59.0s for 14 eras)
  const neonIdx = ERAS.findIndex((e) => e.slug === 'neon');
  const neonExitTime = INTRO_DURATION + (neonIdx + 1) * ERA_DURATION;
  const wireframeMorph = smootherstep(neonExitTime - 0.75, neonExitTime + 0.05, globalTime);

  return { tap1, tap2, signBrightness, sparkBurst, wireframeMorph };
}

export interface PixelGameChoreography {
  /** 0..1 blend pulling ghost smoothly onto the brick floor plane for Bar 2 platforming */
  ghostChoreoWeight: number;
  /** Normalized ghost horizontal target (0..1 screen width) during Bar 2 */
  ghostTargetX: number;
  /** 0..1 parabolic jump height factor (1 at exact "?" block head-bump apex at t = 2.75s) */
  jumpArc: number;
  /** 0..1 raised celebratory fist extension during upward jump */
  fistRaise: number;
  /** 0..1 permanent switch locking the "?" block into a bumped bronze block after t = 2.75s */
  blockHit: number;
  /** 0..1 quick upward recoil bounce of the hit "?" block */
  blockBump: number;
  /** 0..1 golden pixel coin ascent height after popping out of the "?" block */
  coinRise: number;
  /** 0..1 visibility alpha of the popping golden pixel coin */
  coinOpacity: number;
  /** Continuous spinning coin phase (0..1) */
  coinSpinPhase: number;
  /** 0..1 rising "+100" floating score popup visibility */
  scorePopup: number;
  /** 0..1 upward travel progress of the "+100" floating score popup */
  scorePopupRise: number;
  /** Live HUD score (800 -> 900 on coin pop) */
  scoreValue: number;
  /** Live HUD coin counter (1 -> 2 on coin pop) */
  coinCount: number;
  /** 0..1 cute pixel mushroom companion hop startled by the block bump */
  companionHop: number;
  /** 0..1 radial pixel debris/sparkle burst travel after "?" block bump */
  brickBurstProgress: number;
  /** 0..1 visibility alpha of the "?" block impact sparkle chips */
  brickBurstAlpha: number;
  /** 0..1 playful peeking sprout emergence height out of the right emerald warp pipe */
  pipeSproutRise: number;
  /** -1..1 horizontal patrol ping-pong phase for the left-side pixel chestnut sprite */
  patrolPhase: number;
}

export function evaluatePixelGameChoreography(localTime: number): PixelGameChoreography {
  const lt = clamp(localTime, 0, 6.0);

  // Smoothly land onto the brick floor (1.25..1.85s), stay grounded/jumping through Bar 2, float back (4.15..4.75s)
  const choreoIn = smootherstep(1.25, 1.85, lt);
  const choreoOut = 1 - smootherstep(4.15, 4.75, lt);
  const ghostChoreoWeight = clamp(choreoIn * choreoOut, 0, 1);

  // Walk smoothly from left-center (0.43) to directly underneath the "?" block (0.56)
  const walkToBlock = smootherstep(1.55, 2.28, lt);
  const ghostTargetX = lerp(0.43, 0.56, walkToBlock);

  // Crisp 8-bit jump arc (2.34s .. 3.16s) peaking sharply at head-bump impact tHit = 2.75s
  const tJumpStart = 2.34;
  const tHit = 2.75;
  const tJumpEnd = 3.16;
  let jumpArc = 0;
  if (lt > tJumpStart && lt < tJumpEnd) {
    const u = (lt - tJumpStart) / (tJumpEnd - tJumpStart);
    jumpArc = Math.sin(u * Math.PI);
  }

  const fistRaise = clamp(
    smoothstep(tJumpStart + 0.04, tHit - 0.08, lt) * (1 - smoothstep(tHit + 0.14, tJumpEnd + 0.15, lt)),
    0,
    1,
  );

  // Permanent "?" -> used block state latch at exact apex tHit = 2.75s
  const blockHit = smootherstep(tHit - 0.02, tHit + 0.04, lt);

  // Block quick vertical bounce (tHit .. tHit + 0.28s)
  let blockBump = 0;
  if (lt >= tHit && lt <= tHit + 0.28) {
    const u = (lt - tHit) / 0.28;
    blockBump = Math.sin(u * Math.PI);
  }

  // Spinning golden 8-bit coin pops out of the block (tHit .. tHit + 0.92s)
  const coinRise = smootherstep(tHit, tHit + 0.42, lt);
  const coinOpacity = clamp(
    smoothstep(tHit, tHit + 0.04, lt) * (1 - smoothstep(tHit + 0.72, tHit + 0.96, lt)),
    0,
    1,
  );
  const coinSpinPhase = Math.max(0, lt - tHit) * 4.2;

  // Crisp "+100" floating score popup right after coin crests (2.90..4.10s)
  const scorePopup = clamp(
    smoothstep(tHit + 0.12, tHit + 0.24, lt) * (1 - smoothstep(tHit + 0.98, tHit + 1.38, lt)),
    0,
    1,
  );
  const scorePopupRise = smootherstep(tHit + 0.12, tHit + 1.35, lt);

  const collected = lt >= tHit + 0.04;
  const scoreValue = collected ? 900 : 800;
  const coinCount = collected ? 2 : 1;

  // Companion pixel mushroom gives a startled little hop right when the block bumps
  let companionHop = 0;
  if (lt >= tHit + 0.05 && lt <= tHit + 0.62) {
    const u = (lt - (tHit + 0.05)) / 0.57;
    companionHop = Math.sin(u * Math.PI);
  }

  // Radial pixel brick/sparkle chip burst right on "?" block impact (tHit .. tHit + 0.56s)
  const brickBurstProgress = lt >= tHit ? clamp((lt - tHit) / 0.56, 0, 1) : 0;
  const brickBurstAlpha = clamp(
    smoothstep(tHit, tHit + 0.03, lt) * (1 - smoothstep(tHit + 0.34, tHit + 0.56, lt)),
    0,
    1,
  );

  // Playful pixel sprout peeking up out of the right warp pipe (ducks briefly right on impact, then perks up)
  const rawPeek = 0.52 + 0.48 * Math.sin(lt * 2.1 - 0.5);
  const duckOnBump = clamp(1 - blockBump * 0.45, 0.35, 1);
  const pipeSproutRise = clamp(rawPeek * duckOnBump, 0.15, 1);

  // Calm rhythmic ground patrol along the left terracotta bricks (completely clear of hero ghost corridor)
  const patrolPhase = Math.sin(lt * 1.45);

  return {
    ghostChoreoWeight,
    ghostTargetX,
    jumpArc,
    fistRaise,
    blockHit,
    blockBump,
    coinRise,
    coinOpacity,
    coinSpinPhase,
    scorePopup,
    scorePopupRise,
    scoreValue,
    coinCount,
    companionHop,
    brickBurstProgress,
    brickBurstAlpha,
    pipeSproutRise,
    patrolPhase,
  };
}

export interface LowpolyChoreography {
  lidLift: number;         // 0..1 lifting the 3D Utah teapot lid
  steamIntensity: number;  // 0..1 billowing wireframe triangle steam puffs
  teapotSpin: number;      // gentle turntable rotation
}

export function evaluateLowpolyChoreography(localTime: number): LowpolyChoreography {
  const lt = clamp(localTime, 0, 6.0);
  const liftIn = smootherstep(1.95, 2.65, lt);
  const liftOut = 1 - smootherstep(3.9, 4.55, lt);
  const lidLift = clamp(liftIn * liftOut, 0, 1);

  const steamIntensity = clamp(smoothstep(2.2, 2.75, lt) * (1 - smoothstep(4.3, 5.1, lt)), 0, 1);
  const teapotSpin = lt * 0.32;

  return { lidLift, steamIntensity, teapotSpin };
}

export interface Y2kChoreography {
  trailCount: number;      // 0..7 cascading classic dialog echo windows
  dialogVisible: boolean;
  okPressed: number;       // 0..1 ghost clicking "确定" button to dismiss cleanly
  cursorMove: number;      // 0..1 pixel cursor moving onto OK button
}

export function evaluateY2kChoreography(localTime: number): Y2kChoreography {
  const lt = clamp(localTime, 0, 6.0);
  const cascade = smootherstep(1.85, 2.95, lt);
  const dismissed = lt >= 4.15;

  const cursorMove = smootherstep(3.1, 3.75, lt);
  const okPressed = clamp(smoothstep(3.75, 3.95, lt) * (1 - smoothstep(4.05, 4.2, lt)), 0, 1);
  const trailCount = dismissed ? 0 : Math.round(cascade * 7);

  return {
    trailCount,
    dialogVisible: lt >= 1.55 && !dismissed,
    okPressed,
    cursorMove,
  };
}

export interface PapercutChoreography {
  slipDepth: number;       // 0..1 ghost slipping snugly behind foreground cloud & valley layer
  cloudCornerLift: number; // 0..1 lifting & curling the corner of the foreground paper cloud to peek
  cloudFlutter: number;    // subtle damped paper flutter as the cloud corner settles back
  peekSmile: number;       // 0..1 cheeky peek expression while peering around lifted cloud
  cordPull: number;        // 0..1 ghost pulling down the hanging golden paper star-lantern cord
  cordSway: number;        // pendulum sway of hanging moon/star mobile after cord pull
  lightboxGlow: number;    // 0..1 warm amber shadowbox backlight illuminating valleys & village windows
  origamiRise: number;     // 0..1 flock of folded paper cranes lifting off into the backlit sky
  birdHop: number;         // 0..1 joyful hop & chirp of the foreground paper songbird
}

export function evaluatePapercutChoreography(localTime: number): PapercutChoreography {
  const lt = clamp(localTime, 0, 6.0);

  // Act 1..4: Slip cleanly behind foreground paper cloud & ridge (1.55..4.75s)
  const slipIn = smootherstep(1.55, 2.25, lt);
  const slipOut = 1 - smootherstep(4.10, 4.78, lt);
  const slipDepth = clamp(slipIn * slipOut, 0, 1);

  // Act 2: Lift & curl back the thick cotton-paper cloud corner to peek out (peaks cleanly at 3.20s!)
  const liftIn = smootherstep(2.10, 2.82, lt);
  const liftOut = 1 - smootherstep(3.88, 4.46, lt);
  const cloudCornerLift = clamp(liftIn * liftOut, 0, 1);

  // Tiny crisp paper-cardstock spring flutter right as the cloud corner settles back
  const cloudFlutter =
    lt >= 4.25 && lt <= 4.95
      ? Math.exp(-(lt - 4.25) * 6.5) * Math.sin((lt - 4.25) * 22.0) * 0.14
      : 0;

  const peekSmile = clamp(
    smoothstep(2.35, 2.85, lt) * (1 - smoothstep(3.92, 4.42, lt)),
    0,
    1,
  );

  // Act 2b: Ghost tugs downward on the hanging golden star-tassel pull-cord (2.48..3.48s)
  const pullIn = smootherstep(2.45, 2.88, lt);
  const pullRelease = 1 - smootherstep(3.28, 3.62, lt);
  const cordPull = clamp(pullIn * pullRelease, 0, 1);

  // Gentle ambient breeze + lively damped pendulum swing after the star-cord is released
  let cordSway = Math.sin(lt * 1.45) * 0.25;
  if (lt >= 3.25) {
    const dt = lt - 3.25;
    cordSway += Math.exp(-dt * 1.65) * Math.sin(dt * 7.8) * 0.85;
  }

  // Act 3: Shadowbox warm amber LED backlight switches ON once cord pulls past threshold (stays warmly lit!)
  const lightboxGlow = clamp(0.14 + smootherstep(2.74, 3.18, lt) * 0.86, 0, 1);

  // Flock of delicate origami paper cranes rises out of the illuminated valley
  const origamiRise = smootherstep(2.86, 5.25, lt);

  // Foreground perched paper songbird gives two cheerful hops when the diorama lights up
  const hopEnv = smoothstep(3.02, 3.22, lt) * (1 - smoothstep(4.25, 4.65, lt));
  const birdHop = clamp(hopEnv * Math.abs(Math.sin((lt - 3.0) * Math.PI * 2.4)), 0, 1);

  return {
    slipDepth,
    cloudCornerLift,
    cloudFlutter,
    peekSmile,
    cordPull,
    cordSway,
    lightboxGlow,
    origamiRise,
    birdHop,
  };
}
