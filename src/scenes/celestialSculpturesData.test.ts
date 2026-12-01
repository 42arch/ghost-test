import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateMantaWingBounds,
  sampleMantaParticle,
} from './celestialSculpturesData';
import { createMeteorPrng } from './meteorShowerData';

test('evaluateMantaWingBounds shapes forward cephalic horns, scalloped body, and tapered wingtips', () => {
  const center = evaluateMantaWingBounds(0.0);
  const horn = evaluateMantaWingBounds(0.155);
  const midWing = evaluateMantaWingBounds(0.5);
  const wingTip = evaluateMantaWingBounds(0.98);

  // Cephalic horn projects strictly forward of the central brow dip
  assert.ok(horn.leadX > center.leadX + 0.025, `expected horn leadX (${horn.leadX}) > center (${center.leadX})`);
  // Leading edge sweeps gracefully back toward wingtips
  assert.ok(horn.leadX > midWing.leadX && midWing.leadX > wingTip.leadX);
  // Chord tapers smoothly toward the pointed wingtips while staying positive
  assert.ok(center.chord > midWing.chord && midWing.chord > wingTip.chord);
  assert.ok(wingTip.chord >= 0.004);
});

test('sampleMantaParticle covers all anatomical sub-parts with finite bounds', () => {
  const rand = createMeteorPrng(998877);
  const mantaKinds = new Set<number>();

  for (let i = 0; i < 400; i++) {
    const frac = i / 400;
    const mp = sampleMantaParticle(frac, rand);
    mantaKinds.add(mp.kind);

    assert.ok(Number.isFinite(mp.seedX) && Number.isFinite(mp.seedY) && mp.size > 0);
  }

  assert.deepEqual([...mantaKinds].sort(), [0, 1, 2, 3, 4]);
});
