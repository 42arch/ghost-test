import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePapercutHitTargets,
  computePapercutParallax,
  createInitialPapercutState,
  evaluatePapercutTransients,
  hasActivePapercutTransient,
  recordPapercutClick,
  updatePapercutPointer,
} from './papercutInteraction';

test('papercut pointer parallax maps normalized pointer cleanly and resets on leave', () => {
  let state = createInitialPapercutState();
  assert.deepEqual(computePapercutParallax(state), { px: 0, py: 0 });

  state = updatePapercutPointer(state, 1.0, 0.0, true, 1440, 900, 0);
  assert.deepEqual(computePapercutParallax(state), { px: 1, py: -1 });

  state = updatePapercutPointer(state, 0.5, 0.5, false, 1440, 900, 0);
  assert.deepEqual(computePapercutParallax(state), { px: 0, py: 0 });
});

test('papercut star-cord toggles lamp override & spawns origami crane flock, windmill gusts, cloud curls', () => {
  const w = 1440;
  const h = 900;
  let state = createInitialPapercutState();

  // Compute star-cord center when hovered at its rest coordinate
  const baseTargets = computePapercutHitTargets(w, h, 0, { px: 0, py: 0 });
  const cord = baseTargets.find((t) => t.id === 'star-cord')!;
  const windmill = baseTargets.find((t) => t.id === 'windmill')!;
  const cloud = baseTargets.find((t) => t.id === 'cloud')!;

  // Initially choreoGlow = 0 (unlit) -> clicking star-cord turns lamp ON and launches cranes!
  const c1 = recordPapercutClick(state, cord.cx / w, cord.cy / h, w, h, 0.1, 1000, 0);
  assert.equal(c1.kind, 'star-cord');
  assert.equal(c1.nextState.lampOverride, true);
  assert.equal(c1.nextState.craneFlocks.length, 1);
  state = c1.nextState;

  // Clicking star-cord again toggles lamp OFF
  const c2 = recordPapercutClick(state, cord.cx / w, cord.cy / h, w, h, 0.1, 1200, 0);
  assert.equal(c2.kind, 'star-cord');
  assert.equal(c2.nextState.lampOverride, false);
  state = c2.nextState;

  // Clicking windmill triggers spin gust
  const c3 = recordPapercutClick(state, windmill.cx / w, windmill.cy / h, w, h, 0.5, 1300, 0);
  assert.equal(c3.kind, 'windmill');
  state = c3.nextState;

  // Clicking cloud curls corner
  const c4 = recordPapercutClick(state, cloud.cx / w, cloud.cy / h, w, h, 0.5, 1400, 0);
  assert.equal(c4.kind, 'cloud');
  state = c4.nextState;

  const tr = evaluatePapercutTransients(state, 1600);
  assert.ok(tr.windmillAngleBoost > 0.5);
  assert.ok(tr.cloudLiftBoost > 0.3);
  assert.equal(tr.activeFlocks.length, 1);
  assert.equal(hasActivePapercutTransient(state, 1600), true);
  assert.equal(hasActivePapercutTransient(state, 6000), false);
});
