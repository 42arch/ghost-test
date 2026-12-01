/**
 * Pure deterministic generator & drift evaluator for Era 19's sparse deep-space
 * floating ambient stardust particle system (slow, disordered outward drift toward screen edges).
 */

import { createMeteorPrng } from './meteorShowerData';

export interface AmbientStardustBuffers {
  particleCount: number;
  positions: Float32Array;
  origins: Float32Array;    // vec2: (spawnX, spawnY) in NDC interior
  driftMeta: Float32Array;  // vec4: (driftDirX, driftDirY, driftDist, speedHz)
  wanderMeta: Float32Array; // vec4: (freqX, freqY, amp, phaseOffset)
  visualMeta: Float32Array; // vec3: (depth 0.22..1.0, tempBias 0..1, sizePx)
}

export interface StardustDriftSample {
  x: number;
  y: number;
  radialDist: number;
  envelope: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Analytical drift evaluator matching the vertex shader so unit tests can verify
 * slow outward expansion toward screen edges + organic disordered wander.
 */
export function evaluateStardustDrift(
  originX: number,
  originY: number,
  driftDirX: number,
  driftDirY: number,
  driftDist: number,
  freqX: number,
  freqY: number,
  wanderAmp: number,
  phaseOffset: number,
  lifeProgress: number,
  timeSec: number,
  aspect = 16 / 9,
): StardustDriftSample {
  const p = Math.max(0, Math.min(1, lifeProgress));
  const fadeIn = smoothstep(0.0, 0.20, p);
  const fadeOut = 1.0 - smoothstep(0.76, 1.0, p);
  const envelope = fadeIn * fadeOut;

  // Gently accelerating perspective push outward toward the screen edges
  const push = Math.pow(p, 1.08) * driftDist;

  // Low-frequency non-repeating meandering wander for natural zero-gravity disorder
  const phi = phaseOffset * Math.PI * 2;
  const wx = (Math.sin(timeSec * freqX + phi) * 0.62 + Math.cos(timeSec * (freqY * 0.71) - phi * 1.3) * 0.38) * wanderAmp;
  const wy = (Math.cos(timeSec * freqY + phi * 1.7) * 0.62 - Math.sin(timeSec * (freqX * 0.67) + phi * 0.9) * 0.38) * wanderAmp;

  const x = originX + (driftDirX * push + wx) / aspect;
  const y = originY + driftDirY * push + wy;
  return {
    x,
    y,
    radialDist: Math.hypot(x * aspect, y),
    envelope,
  };
}

/**
 * Builds deterministic GPU attribute buffers for ~280 sparse, delicate floating stardust motes
 * spanning far, mid, and near cosmic depth strata.
 */
export function buildAmbientStardustBuffers(
  particleCount = 280,
  seed = 202642,
): AmbientStardustBuffers {
  const rand = createMeteorPrng(seed);

  const positions = new Float32Array(particleCount * 3);
  const origins = new Float32Array(particleCount * 2);
  const driftMeta = new Float32Array(particleCount * 4);
  const wanderMeta = new Float32Array(particleCount * 4);
  const visualMeta = new Float32Array(particleCount * 3);

  for (let i = 0; i < particleCount; i++) {
    // 3 subtle depth strata: 45% distant pinpoint dust, 37% mid-space motes, 18% nearer soft bokeh specks
    const tierFrac = i / Math.max(1, particleCount);
    let depth: number;
    if (tierFrac < 0.45) {
      depth = 0.22 + rand() * 0.22; // 0.22..0.44 (far)
    } else if (tierFrac < 0.82) {
      depth = 0.46 + rand() * 0.28; // 0.46..0.74 (mid)
    } else {
      depth = 0.76 + rand() * 0.24; // 0.76..1.00 (near)
    }

    // Stratified golden-angle polar spawn across interior-to-mid canvas so motes drift naturally toward all 4 edges
    const baseAngle = i * 2.399963229728653 + (rand() - 0.5) * 0.42;
    const spawnRad = 0.08 + Math.pow(rand(), 0.78) * 0.78;
    const spawnX = Math.cos(baseAngle) * spawnRad * 1.05;
    const spawnY = Math.sin(baseAngle) * spawnRad * 0.88;

    // Outward direction roughly away from center, perturbed randomly by +-28 deg for disordered cosmic float
    const outAngle = Math.atan2(spawnY, spawnX * 1.4) + (rand() - 0.5) * 0.96;
    const driftDirX = Math.cos(outAngle);
    const driftDirY = Math.sin(outAngle);

    // Slow, serene outward drift scaled by depth (far = barely creeping, near = gentle perspective glide)
    const driftDist = (0.28 + depth * 0.44 + rand() * 0.12);
    const speedHz = 0.024 + depth * 0.028 + rand() * 0.012; // ~16s..41s serene lifecycle

    // Organic low-frequency wander frequencies & amplitude
    const freqX = 0.22 + rand() * 0.42;
    const freqY = 0.20 + rand() * 0.40;
    const wanderAmp = (0.022 + rand() * 0.042) * (0.55 + depth * 0.55);
    const phaseOffset = rand();

    // Fine, restrained dust sizes (1.0px far micro-specks .. 2.7px soft near bokeh motes)
    const tempBias = rand();
    const sizePx = 0.95 + Math.pow(depth, 1.15) * 1.45 + Math.pow(rand(), 2.0) * 0.65;

    origins[i * 2] = spawnX;
    origins[i * 2 + 1] = spawnY;

    driftMeta[i * 4] = driftDirX;
    driftMeta[i * 4 + 1] = driftDirY;
    driftMeta[i * 4 + 2] = driftDist;
    driftMeta[i * 4 + 3] = speedHz;

    wanderMeta[i * 4] = freqX;
    wanderMeta[i * 4 + 1] = freqY;
    wanderMeta[i * 4 + 2] = wanderAmp;
    wanderMeta[i * 4 + 3] = phaseOffset;

    visualMeta[i * 3] = depth;
    visualMeta[i * 3 + 1] = tempBias;
    visualMeta[i * 3 + 2] = sizePx;
  }

  return {
    particleCount,
    positions,
    origins,
    driftMeta,
    wanderMeta,
    visualMeta,
  };
}
