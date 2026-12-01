/**
 * Pure deterministic parametric sculpture evaluator & particle sampler
 * for Era 16's Hero Sky-Manta (Role 5).
 */

export interface MantaWingBounds {
  leadX: number;
  trailX: number;
  chord: number;
}

/**
 * Computes the graceful swept crescent pectoral wing leading & trailing X bounds
 * (in local manta coordinates where +X is forward nose, Y is wingspan) for |s| in [0, 1].
 */
export function evaluateMantaWingBounds(absS: number): MantaWingBounds {
  const s = Math.max(0, Math.min(1, absS));

  // Sculpted forward cephalic fin horns curving gently near |s| = 0.14..0.22
  const hornPeak = Math.exp(-Math.pow((s - 0.155) / 0.052, 2)) * 0.046;
  // Slight central brow dip between the two cephalic lobes (classic manta head silhouette)
  const browDip = Math.exp(-Math.pow(s / 0.075, 2)) * 0.018;

  // Swept-back curved leading edge tapering gracefully to pointed upturned wingtips
  const leadX = 0.098 - browDip + hornPeak - Math.pow(s, 1.42) * 0.178;

  // Deeply scalloped concave trailing edge + tapered pelvic fin bulge near |s| = 0.12
  const pelvicBulge = Math.exp(-Math.pow((s - 0.11) / 0.085, 2)) * 0.032;
  const scallop = Math.sin(s * Math.PI) * 0.042;
  const trailX = -0.108 - pelvicBulge + scallop + Math.pow(s, 1.65) * 0.026;

  return {
    leadX,
    trailX: Math.min(trailX, leadX - 0.004),
    chord: Math.max(0.004, leadX - Math.min(trailX, leadX - 0.004)),
  };
}

/**
 * Samples a single Sky-Manta particle's attributes:
 * - seedX, seedY: parametric coordinates
 * - kind: 0 = velvety wing fill, 1 = luminous sculpted wing/horn outline,
 *         2 = dorsal spine & bioluminescent shoulder chevrons,
 *         3 = sinuous whip tail, 4 = delicate wingtip starlight ribbons
 * - subParam: secondary variation (e.g. rim/spine intensity or wingtip side)
 * - size: point size
 */
export function sampleMantaParticle(
  frac: number,
  rand: () => number,
): { seedX: number; seedY: number; kind: number; subParam: number; size: number } {
  if (frac < 0.36) {
    // Luminous feathered wing contour & cephalic horns (crisp graceful outline!)
    const s = (rand() * 2 - 1);
    const isLeading = rand() < 0.56;
    const edgeJitter = (rand() + rand() - 1.0) * 0.07;
    const c = isLeading ? 0.94 + edgeJitter : -0.94 + edgeJitter;
    return {
      seedX: s,
      seedY: Math.max(-1, Math.min(1, c)),
      kind: 1,
      subParam: isLeading ? 1.0 : 0.45,
      size: 1.25 + (1 - Math.abs(s) * 0.35) * 1.15 + rand() * 0.45,
    };
  }

  if (frac < 0.64) {
    // Velvety translucent pectoral wing membrane fill
    const s = (rand() * 2 - 1);
    const c = (rand() * 2 - 1);
    return {
      seedX: s,
      seedY: c,
      kind: 0,
      subParam: rand(),
      size: 0.92 + rand() * 0.95,
    };
  }

  if (frac < 0.77) {
    // Luminous central dorsal spine + symmetrical bioluminescent shoulder/gill glow bands
    const isSpine = rand() < 0.58;
    if (isSpine) {
      const along = rand() * 2 - 1;
      const lat = (rand() + rand() - 1.0) * 0.085;
      return {
        seedX: lat,
        seedY: along,
        kind: 2,
        subParam: 1.0,
        size: 1.3 + rand() * 1.1,
      };
    }
    const side = rand() < 0.5 ? -1 : 1;
    const ribIdx = Math.floor(rand() * 3);
    const t = rand();
    const s = side * (0.14 + t * 0.48);
    const c = 0.28 - ribIdx * 0.24 - t * 0.22 + (rand() - 0.5) * 0.04;
    return {
      seedX: s,
      seedY: c,
      kind: 2,
      subParam: 0.5,
      size: 1.1 + rand() * 0.95,
    };
  }

  if (frac < 0.91) {
    // Long, slender, undulating celestial whip tail
    const d = Math.pow(rand(), 0.92);
    const spread = (rand() + rand() - 1.0) * (1.0 - d * 0.65);
    return {
      seedX: spread,
      seedY: d,
      kind: 3,
      subParam: d,
      size: 1.05 + (1 - d * 0.55) * 1.1,
    };
  }

  // Delicate starlight ribbon wisps trailing off the left & right wingtips
  const side = rand() < 0.5 ? -1 : 1;
  const d = Math.pow(rand(), 0.88);
  const spread = (rand() + rand() - 1.0);
  return {
    seedX: side,
    seedY: d,
    kind: 4,
    subParam: spread,
    size: 0.9 + (1 - d * 0.5) * 1.05,
  };
}
