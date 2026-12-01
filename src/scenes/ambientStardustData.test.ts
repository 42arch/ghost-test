import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAmbientStardustBuffers,
  evaluateStardustDrift,
} from './ambientStardustData';

test('buildAmbientStardustBuffers creates sparse, deterministic multi-depth stardust attributes', () => {
  const bufA = buildAmbientStardustBuffers(280, 202642);
  const bufB = buildAmbientStardustBuffers(280, 202642);
  assert.deepEqual(bufA, bufB);
  assert.equal(bufA.particleCount, 280);
  assert.equal(bufA.origins.length, 280 * 2);
  assert.equal(bufA.driftMeta.length, 280 * 4);
  assert.equal(bufA.wanderMeta.length, 280 * 4);
  assert.equal(bufA.visualMeta.length, 280 * 3);

  let farCount = 0;
  let midCount = 0;
  let nearCount = 0;
  for (let i = 0; i < 280; i++) {
    const depth = bufA.visualMeta[i * 3];
    const size = bufA.visualMeta[i * 3 + 2];
    const speedHz = bufA.driftMeta[i * 4 + 3];
    assert.ok(Number.isFinite(depth) && depth >= 0.22 && depth <= 1.0);
    assert.ok(Number.isFinite(size) && size >= 0.9 && size <= 3.2);
    assert.ok(speedHz > 0.015 && speedHz < 0.08, `speed should be serene, got ${speedHz}`);

    if (depth < 0.45) farCount++;
    else if (depth <= 0.75) midCount++;
    else nearCount++;
  }

  assert.ok(farCount >= 100 && midCount >= 80 && nearCount >= 40);
});

test('ambient stardust drifts slowly outward toward screen edges with organic disordered wander', () => {
  const buf = buildAmbientStardustBuffers(280, 202642);
  let outwardIncreasedCount = 0;
  let nonRadialDisorderCount = 0;

  for (let i = 0; i < buf.particleCount; i++) {
    const ox = buf.origins[i * 2];
    const oy = buf.origins[i * 2 + 1];
    const dx = buf.driftMeta[i * 4];
    const dy = buf.driftMeta[i * 4 + 1];
    const dist = buf.driftMeta[i * 4 + 2];
    const fx = buf.wanderMeta[i * 4];
    const fy = buf.wanderMeta[i * 4 + 1];
    const amp = buf.wanderMeta[i * 4 + 2];
    const phase = buf.wanderMeta[i * 4 + 3];

    const early = evaluateStardustDrift(ox, oy, dx, dy, dist, fx, fy, amp, phase, 0.12, 1.0);
    const late = evaluateStardustDrift(ox, oy, dx, dy, dist, fx, fy, amp, phase, 0.82, 12.0);
    const edgeStart = evaluateStardustDrift(ox, oy, dx, dy, dist, fx, fy, amp, phase, 0.0, 0.0);
    const edgeEnd = evaluateStardustDrift(ox, oy, dx, dy, dist, fx, fy, amp, phase, 1.0, 20.0);

    assert.equal(edgeStart.envelope, 0);
    assert.equal(edgeEnd.envelope, 0);
    assert.ok(early.envelope > 0.2 && late.envelope > 0.2);

    if (late.radialDist > early.radialDist + 0.05) {
      outwardIncreasedCount++;
    }

    // Measure lateral angular deviation from pure radial ray to confirm organic disorder
    const moveX = (late.x - early.x) * (16 / 9);
    const moveY = late.y - early.y;
    const moveLen = Math.hypot(moveX, moveY) || 1;
    const radLen = Math.hypot(ox * (16 / 9), oy) || 1;
    const cross = Math.abs((ox * (16 / 9) * moveY - oy * moveX) / (radLen * moveLen));
    if (cross > 0.06) {
      nonRadialDisorderCount++;
    }
  }

  assert.ok(
    outwardIncreasedCount > buf.particleCount * 0.85,
    `expected >85% of motes drifting outward, got ${outwardIncreasedCount}/${buf.particleCount}`,
  );
  assert.ok(
    nonRadialDisorderCount > buf.particleCount * 0.70,
    `expected >70% of motes with disordered non-collinear drift, got ${nonRadialDisorderCount}/${buf.particleCount}`,
  );
});
