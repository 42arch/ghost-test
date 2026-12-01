/**
 * Pure deterministic data & parallax math for the Era 19 Meteor Shower particle system.
 * Generates multi-depth meteor streams radiating from an upper-right celestial radiant
 * and packs per-particle GPU attributes for a dedicated Three.js Points layer.
 */

export interface MeteorStreamSpec {
  /** Starting NDC position (x, y) where the meteor ignites */
  originX: number;
  originY: number;
  /** Normalized travel direction in aspect-corrected space (down-left from radiant) */
  dirX: number;
  dirY: number;
  /** Parallax depth factor in [0.24, 1.0] (low = distant hairline, high = near bright bolide) */
  depth: number;
  /** Cycle period in seconds */
  period: number;
  /** Initial phase offset in [0, 1) */
  phaseOffset: number;
  /** Fraction of cycle during which the meteor streaks across the sky */
  duty: number;
  /** Total travel distance in aspect-corrected units during active streak */
  travelDist: number;
  /** Luminous trail length in aspect-corrected units */
  trailLen: number;
  /** Color temperature bias in [0, 1] (0 = cool sapphire-silver, 1 = warm champagne-pearl) */
  tempBias: number;
}

export interface MeteorShowerBuffers {
  particleCount: number;
  streamCount: number;
  positions: Float32Array;
  origins: Float32Array;
  directions: Float32Array;
  timings: Float32Array; // vec4: (period, phaseOffset, duty, travelDist)
  trails: Float32Array;  // vec4: (trailU, spread, trailLen, kind: 0=head, 1=coreTrail, 2=emberWake)
  depths: Float32Array;  // vec2: (depth, tempBias)
  phases: Float32Array;
  sizes: Float32Array;
}

export interface MeteorVisibilitySample {
  visible: boolean;
  progress: number; // 0..1 along streak when visible
  envelope: number; // 0..1 brightness envelope
  headX: number;
  headY: number;
}

/** Deterministic PRNG (Mulberry32) */
export function createMeteorPrng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smoothstep helper matching GLSL */
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Generates multi-depth meteor streams radiating from a subtle upper-right celestial radiant
 * so streaks flow naturally down-left across the 16:9 starry sky with layered parallax depth.
 */
export function generateMeteorShowerStreams(
  streamCount = 36,
  seed = 202616,
): MeteorStreamSpec[] {
  const rand = createMeteorPrng(seed);
  const streams: MeteorStreamSpec[] = [];

  // Celestial radiant in upper-right off-frame sky (aspect-corrected feel)
  const radiantX = 1.62;
  const radiantY = 1.32;

  for (let i = 0; i < streamCount; i++) {
    // 3 explicit depth strata for unmistakable parallax depth:
    // ~42% far background hairlines, ~36% mid-sky streaks, ~22% near bright bolides
    const tierFrac = i / Math.max(1, streamCount);
    let depth: number;
    if (tierFrac < 0.42) {
      depth = 0.24 + rand() * 0.20; // 0.24 .. 0.44 (far)
    } else if (tierFrac < 0.78) {
      depth = 0.48 + rand() * 0.26; // 0.48 .. 0.74 (mid)
    } else {
      depth = 0.78 + rand() * 0.22; // 0.78 .. 1.00 (near)
    }

    // Distribute ignition origins across the upper & right/center night sky
    // Use stratified golden-ratio X distribution so streaks span the full 16:9 canvas harmoniously
    const stratX = ((i * 0.61803398875 + 0.11) % 1.0) * 2.25 - 0.90; // [-0.90, +1.35]
    const jitterX = (rand() - 0.5) * 0.16;
    const originX = Math.max(-0.92, Math.min(1.34, stratX + jitterX));

    // Origins bias toward upper half & right flank so streaks sweep gracefully into mid/lower sky
    const originY = originX > 0.42
      ? -0.14 + rand() * 1.18
      : 0.16 + rand() * 0.90;

    // Direction radiates away from celestial radiant with tiny natural atmospheric variation
    const rawDx = originX - radiantX;
    const rawDy = originY - radiantY;
    const baseAngle = Math.atan2(rawDy, rawDx);
    // Keep streak angle coherently down-left (-158 deg .. -132 deg)
    const clampedAngle = Math.max(-2.76, Math.min(-2.30, baseAngle)) + (rand() - 0.5) * 0.06;
    const dirX = Math.cos(clampedAngle);
    const dirY = Math.sin(clampedAngle);

    // Parallax kinematics: nearer meteors cross faster, farther, and leave sweeping luminous streaks
    const period = 2.7 + (1.0 - depth) * 1.35 + rand() * 1.05;
    // Stratified phase offsets guarantee steady 6-12 visible meteors across depth tiers at every timestamp
    const phaseOffset = ((i + 0.35 + (rand() - 0.5) * 0.38) / streamCount + 1.0) % 1.0;
    const duty = 0.32 + depth * 0.09 + rand() * 0.06;
    const travelDist = 0.68 + depth * 0.88 + rand() * 0.14;
    const trailLen = 0.20 + depth * 0.32 + rand() * 0.05;
    const tempBias = depth > 0.72
      ? 0.58 + rand() * 0.42
      : rand() * 0.70;

    streams.push({
      originX,
      originY,
      dirX,
      dirY,
      depth,
      period,
      phaseOffset,
      duty,
      travelDist,
      trailLen,
      tempBias,
    });
  }

  return streams;
}

/**
 * Pure analytical evaluation of a meteor stream at a given time (seconds),
 * matching the vertex shader timing math for deterministic unit testing.
 */
export function evaluateMeteorVisibilityAtTime(
  stream: MeteorStreamSpec,
  timeSec: number,
  aspect = 16 / 9,
): MeteorVisibilitySample {
  const rawCycle = timeSec / stream.period + stream.phaseOffset;
  const cycle = rawCycle - Math.floor(rawCycle);
  if (cycle >= stream.duty) {
    return {
      visible: false,
      progress: 0,
      envelope: 0,
      headX: stream.originX,
      headY: stream.originY,
    };
  }

  const progress = cycle / stream.duty;
  const fadeIn = smoothstep(0.0, 0.14, progress);
  const fadeOut = 1.0 - smoothstep(0.66, 1.0, progress);
  const envelope = fadeIn * fadeOut;

  // Slightly eased-out ballistic glide
  const travel = Math.pow(progress, 0.92) * stream.travelDist;
  const headX = stream.originX + (stream.dirX * travel) / aspect;
  const headY = stream.originY + stream.dirY * travel;

  return {
    visible: envelope > 0.02,
    progress,
    envelope,
    headX,
    headY,
  };
}

/**
 * Packs per-particle BufferGeometry arrays for the dedicated Meteor Shower THREE.Points system.
 */
export function buildMeteorShowerBuffers(
  streams: MeteorStreamSpec[],
  particlesPerMeteor = 112,
  seed = 202699,
): MeteorShowerBuffers {
  const rand = createMeteorPrng(seed);
  const streamCount = streams.length;
  const particleCount = streamCount * particlesPerMeteor;

  const positions = new Float32Array(particleCount * 3);
  const origins = new Float32Array(particleCount * 2);
  const directions = new Float32Array(particleCount * 2);
  const timings = new Float32Array(particleCount * 4);
  const trails = new Float32Array(particleCount * 4);
  const depths = new Float32Array(particleCount * 2);
  const phases = new Float32Array(particleCount);
  const sizes = new Float32Array(particleCount);

  let cursor = 0;

  for (let s = 0; s < streamCount; s++) {
    const stream = streams[s];
    const headCount = Math.max(8, Math.floor(particlesPerMeteor * 0.14));
    const coreTrailCount = Math.floor(particlesPerMeteor * 0.60);

    for (let p = 0; p < particlesPerMeteor; p++) {
      let trailU: number;
      let spread: number;
      let kind: number;
      let size: number;

      if (p < headCount) {
        // Blazing meteoroid head / plasma coma
        kind = 0;
        trailU = Math.pow(rand(), 1.8) * 0.055;
        spread = (rand() + rand() - 1.0) * 0.45;
        size = (1.65 + rand() * 1.85) * (0.55 + stream.depth * 0.68);
      } else if (p < headCount + coreTrailCount) {
        // Tight, razor-tapering luminous ionization streak
        kind = 1;
        const frac = (p - headCount) / Math.max(1, coreTrailCount - 1);
        // Slightly jittered stratified u along the streak for silky unbroken flow
        trailU = Math.min(1.0, Math.max(0.01, Math.pow(frac, 1.15) * 0.90 + (rand() - 0.5) * 0.018));
        spread = (rand() + rand() - 1.0) * 0.65;
        const taper = 1.0 - trailU * 0.68;
        size = (0.95 + taper * 1.45 + rand() * 0.45) * (0.52 + stream.depth * 0.62);
      } else {
        // Sparkling ablative ember wake drifting & flickering softly behind the streak
        kind = 2;
        trailU = 0.06 + Math.pow(rand(), 0.92) * 0.94;
        spread = (rand() + rand() + rand() - 1.5) * 1.45;
        size = (0.85 + Math.pow(rand(), 1.8) * 1.45) * (0.50 + stream.depth * 0.60);
      }

      origins[cursor * 2] = stream.originX;
      origins[cursor * 2 + 1] = stream.originY;

      directions[cursor * 2] = stream.dirX;
      directions[cursor * 2 + 1] = stream.dirY;

      timings[cursor * 4] = stream.period;
      timings[cursor * 4 + 1] = stream.phaseOffset;
      timings[cursor * 4 + 2] = stream.duty;
      timings[cursor * 4 + 3] = stream.travelDist;

      trails[cursor * 4] = trailU;
      trails[cursor * 4 + 1] = spread;
      trails[cursor * 4 + 2] = stream.trailLen;
      trails[cursor * 4 + 3] = kind;

      depths[cursor * 2] = stream.depth;
      depths[cursor * 2 + 1] = stream.tempBias;

      phases[cursor] = rand();
      sizes[cursor] = size;

      cursor++;
    }
  }

  return {
    particleCount,
    streamCount,
    positions,
    origins,
    directions,
    timings,
    trails,
    depths,
    phases,
    sizes,
  };
}
