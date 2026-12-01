import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLAY_SCRIBE_REACT_MS,
  CLAY_STAMP_SETTLE_MS,
  MAX_CLAY_STAMPS,
  createInitialClayState,
  evaluateClayEffects,
  evaluateClayStampProgress,
  hasActiveClayTransient,
  hitTestClayScene,
  recordClayClick,
  updateClayPointer,
} from './clayInteraction';

const W = 1440;
const H = 900;

test('hitTestClayScene distinguishes wet tablet interior, bas-relief scribe, and UI safe zones', () => {
  // Top-left stamp card safe zone ignored
  assert.equal(hitTestClayScene(0.12, 0.09, W, H).target, null);
  // Bottom playback dock safe zone ignored
  assert.equal(hitTestClayScene(0.5, 0.92, W, H).target, null);
  // Center-left wet clay slab hits tablet
  const tabletHit = hitTestClayScene(0.38, 0.48, W, H);
  assert.equal(tabletHit.target, 'tablet');
  assert.ok(tabletHit.slabNorm !== null);
  assert.ok(tabletHit.slabNorm.tx > 0.25 && tabletHit.slabNorm.tx < 0.45);
  // Lower-right bas-relief scribe stele hits scribe
  const scribeHit = hitTestClayScene(0.8, 0.62, W, H);
  assert.equal(scribeHit.target, 'scribe');
});

test('clicking wet clay cycles through 3 stamp motifs, caps ring buffer, and mildly provokes scribe', () => {
  let state = createInitialClayState();
  const r1 = recordClayClick(state, 0.35, 0.45, W, H, 1000);
  assert.equal(r1.kind, 'stamp');
  assert.equal(r1.nextState.stamps.length, 1);
  assert.equal(r1.nextState.stamps[0].kind, 'handprint');

  const r2 = recordClayClick(r1.nextState, 0.45, 0.55, W, H, 1200);
  assert.equal(r2.kind, 'stamp');
  assert.equal(r2.nextState.stamps[1].kind, 'cuneiform-star');

  const r3 = recordClayClick(r2.nextState, 0.55, 0.45, W, H, 1400);
  assert.equal(r3.kind, 'stamp');
  assert.equal(r3.nextState.stamps[2].kind, 'reed-numeral');

  // Ring buffer cap enforcement
  state = r3.nextState;
  for (let i = 0; i < MAX_CLAY_STAMPS + 5; i++) {
    state = recordClayClick(state, 0.3 + (i % 5) * 0.06, 0.42, W, H, 2000 + i * 50).nextState;
  }
  assert.equal(state.stamps.length, MAX_CLAY_STAMPS);
});

test('clicking the scribe triggers strong indignation boost & decays cleanly', () => {
  const initial = createInitialClayState();
  const res = recordClayClick(initial, 0.8, 0.62, W, H, 5000);
  assert.equal(res.kind, 'scribe');
  assert.equal(hasActiveClayTransient(res.nextState, 5100), true);

  const fxPeak = evaluateClayEffects(res.nextState, 5140);
  assert.ok(fxPeak.scribeAngerBoost > 0.85);
  assert.ok(fxPeak.shockLineAlpha > 0.85);

  const fxDone = evaluateClayEffects(res.nextState, 5000 + CLAY_SCRIBE_REACT_MS + 50);
  assert.equal(fxDone.scribeAngerBoost, 0);
  assert.equal(hasActiveClayTransient(res.nextState, 5000 + CLAY_SCRIBE_REACT_MS + 50), false);
});

test('stamp progress animates crisp press-in overshoot then settles cleanly', () => {
  const res = recordClayClick(createInitialClayState(), 0.4, 0.5, W, H, 1000);
  const stamp = res.nextState.stamps[0];
  const early = evaluateClayStampProgress(stamp, 1200);
  const settled = evaluateClayStampProgress(stamp, 1000 + CLAY_STAMP_SETTLE_MS + 10);
  assert.ok(early.pressFlash > 0.4);
  assert.ok(early.depthFactor > 0.8);
  assert.equal(settled.settle01, 1);
  assert.equal(settled.pressFlash, 0);
  assert.equal(settled.depthFactor, 1);
});

test('updateClayPointer tracks hover target and clears on leave', () => {
  const hovered = updateClayPointer(createInitialClayState(), 0.42, 0.5, true, W, H);
  assert.equal(hovered.hoveredTarget, 'tablet');
  assert.ok(hovered.hoveredSlabNorm !== null);

  const left = updateClayPointer(hovered, 0.42, 0.5, false, W, H);
  assert.equal(left.hoveredTarget, null);
  assert.equal(left.hoveredSlabNorm, null);
});
