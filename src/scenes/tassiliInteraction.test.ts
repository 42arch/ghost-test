import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_TASSILI_STAMPS,
  computeEnvelopePulse,
  createInitialTassiliState,
  evaluateTassiliProximity,
  hasActiveTassiliTransient,
  isTassiliStampablePoint,
  recordTassiliClick,
  updateTassiliPointer,
} from './tassiliInteraction';

test('Tassili click stamping places cycling prehistoric motifs, respects stamp safe zones, and caps ring buffer', () => {
  let state = createInitialTassiliState();

  // Top-left archival stamp card corner & bottom control dock must be ignored
  assert.equal(isTassiliStampablePoint(0.12, 0.09), false);
  assert.equal(isTassiliStampablePoint(0.50, 0.92), false);
  assert.equal(isTassiliStampablePoint(0.55, 0.42), true);

  const ignored = recordTassiliClick(state, 0.12, 0.09, 1000);
  assert.equal(ignored.kind, 'ignored');
  assert.equal(ignored.addedStamp, null);

  // Clicking on rock wall cycles through hand, spiral, spirit, gazelle
  const kinds = [];
  for (let i = 0; i < 4; i++) {
    const res = recordTassiliClick(state, 0.36 + i * 0.08, 0.36, 1000 + i * 100);
    assert.equal(res.kind, 'stamped');
    assert.ok(res.addedStamp);
    kinds.push(res.addedStamp.kind);
    state = res.nextState;
  }
  assert.deepEqual(kinds, ['hand', 'spiral', 'spirit', 'gazelle']);

  // Clicking stone ochre mortar triggers bowl-splash rather than stamping over the bowl
  const bowlClick = recordTassiliClick(state, 0.45, 0.77, 2000);
  assert.equal(bowlClick.kind, 'bowl-splash');
  assert.equal(bowlClick.addedStamp, null);
  assert.equal(bowlClick.nextState.bowlSplashAtMs, 2000);
  state = bowlClick.nextState;

  // Clicking stone hearth triggers hearth-stoke
  const hearthClick = recordTassiliClick(state, 0.72, 0.79, 2100);
  assert.equal(hearthClick.kind, 'hearth-stoke');
  assert.equal(hearthClick.addedStamp, null);
  assert.equal(hearthClick.nextState.hearthPulseAtMs, 2100);
  state = hearthClick.nextState;

  // Ring buffer caps cleanly at MAX_TASSILI_STAMPS
  for (let i = 0; i < MAX_TASSILI_STAMPS + 5; i++) {
    const res = recordTassiliClick(state, 0.50, 0.42, 3000 + i * 50);
    state = res.nextState;
  }
  assert.equal(state.stamps.length, MAX_TASSILI_STAMPS);
  assert.ok(state.stamps[0].id > 5);
});

test('Tassili proximity detection highlights nearby rock-art motifs smoothly and resets when inactive', () => {
  const inactive = evaluateTassiliProximity({ nx: 0.835, ny: 0.55, active: false }, 1440, 900);
  assert.equal(inactive.shaman, 0);
  assert.equal(inactive.cattle, 0);

  const nearShaman = evaluateTassiliProximity({ nx: 0.835, ny: 0.55, active: true }, 1440, 900);
  assert.ok(nearShaman.shaman > 0.95);
  assert.equal(nearShaman.cattle, 0);

  const nearCattle = evaluateTassiliProximity({ nx: 0.19, ny: 0.44, active: true }, 1440, 900);
  assert.ok(nearCattle.cattle > 0.95);
  assert.equal(nearCattle.shaman, 0);

  let state = createInitialTassiliState();
  state = updateTassiliPointer(state, 0.61, 0.47, true);
  assert.equal(state.pointer.active, true);
  const clicked = recordTassiliClick(state, 0.61, 0.47, 5000);
  state = clicked.nextState;
  assert.equal(hasActiveTassiliTransient(state, 5180), true);
  assert.equal(hasActiveTassiliTransient(state, 6200), false);
  assert.ok(computeEnvelopePulse(5000, 5120, 700) > 0.8);
  assert.equal(computeEnvelopePulse(5000, 5800, 700), 0);
});
