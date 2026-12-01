import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMeteorShowerBuffers,
  evaluateMeteorVisibilityAtTime,
  generateMeteorShowerStreams,
} from './meteorShowerData';

test('generateMeteorShowerStreams produces deterministic multi-depth radiant streams', () => {
  const streamsA = generateMeteorShowerStreams(36, 202616);
  const streamsB = generateMeteorShowerStreams(36, 202616);
  assert.deepEqual(streamsA, streamsB);
  assert.equal(streamsA.length, 36);

  const far = streamsA.filter((s) => s.depth < 0.45);
  const mid = streamsA.filter((s) => s.depth >= 0.45 && s.depth <= 0.75);
  const near = streamsA.filter((s) => s.depth > 0.75);
  assert.ok(far.length >= 12, `expected >= 12 far streams, got ${far.length}`);
  assert.ok(mid.length >= 10, `expected >= 10 mid streams, got ${mid.length}`);
  assert.ok(near.length >= 7, `expected >= 7 near streams, got ${near.length}`);

  // Near meteors should have longer average trail length and faster parallax travel than far meteors
  const avg = (arr: number[]) => arr.reduce((sum, v) => sum + v, 0) / arr.length;
  const avgFarTrail = avg(far.map((s) => s.trailLen));
  const avgNearTrail = avg(near.map((s) => s.trailLen));
  const avgFarSpeed = avg(far.map((s) => s.travelDist / (s.period * s.duty)));
  const avgNearSpeed = avg(near.map((s) => s.travelDist / (s.period * s.duty)));

  assert.ok(
    avgNearTrail > avgFarTrail * 1.4,
    `expected near trail (${avgNearTrail.toFixed(3)}) > 1.4x far trail (${avgFarTrail.toFixed(3)})`,
  );
  assert.ok(
    avgNearSpeed > avgFarSpeed * 1.3,
    `expected near speed (${avgNearSpeed.toFixed(3)}) > 1.3x far speed (${avgFarSpeed.toFixed(3)})`,
  );

  // All directions are unit vectors flowing down-left from the upper-right radiant
  for (const s of streamsA) {
    const len = Math.hypot(s.dirX, s.dirY);
    assert.ok(Math.abs(len - 1) < 1e-5, `direction not normalized: ${len}`);
    assert.ok(s.dirX < -0.5, `expected leftward dirX < -0.5, got ${s.dirX}`);
    assert.ok(s.dirY < -0.25, `expected downward dirY < -0.25, got ${s.dirY}`);
  }
});

test('meteor shower maintains steady visible meteors throughout Era 19 playback', () => {
  const streams = generateMeteorShowerStreams(36, 202616);

  for (let t = 0; t <= 6.0; t += 0.25) {
    let activeCount = 0;
    for (const s of streams) {
      const sample = evaluateMeteorVisibilityAtTime(s, t);
      if (sample.visible && sample.envelope > 0.12) {
        activeCount++;
      }
    }
    assert.ok(
      activeCount >= 5 && activeCount <= 20,
      `at t=${t.toFixed(2)}s expected 5..20 active meteors, got ${activeCount}`,
    );
  }
});

test('buildMeteorShowerBuffers packs valid finite typed arrays for head, core trail, and embers', () => {
  const streams = generateMeteorShowerStreams(36, 202616);
  const buffers = buildMeteorShowerBuffers(streams, 128, 202699);

  assert.equal(buffers.particleCount, 36 * 128);
  assert.equal(buffers.positions.length, buffers.particleCount * 3);
  assert.equal(buffers.origins.length, buffers.particleCount * 2);
  assert.equal(buffers.directions.length, buffers.particleCount * 2);
  assert.equal(buffers.timings.length, buffers.particleCount * 4);
  assert.equal(buffers.trails.length, buffers.particleCount * 4);
  assert.equal(buffers.depths.length, buffers.particleCount * 2);
  assert.equal(buffers.phases.length, buffers.particleCount);
  assert.equal(buffers.sizes.length, buffers.particleCount);

  let heads = 0;
  let coreTrails = 0;
  let embers = 0;
  for (let i = 0; i < buffers.particleCount; i++) {
    const kind = buffers.trails[i * 4 + 3];
    if (kind === 0) heads++;
    else if (kind === 1) coreTrails++;
    else if (kind === 2) embers++;
    assert.ok(Number.isFinite(buffers.sizes[i]) && buffers.sizes[i] > 0);
    assert.ok(Number.isFinite(buffers.trails[i * 4]));
  }

  assert.ok(heads > 0 && coreTrails > heads && embers > 0);
});
