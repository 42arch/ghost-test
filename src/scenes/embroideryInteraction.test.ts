import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EMBROIDERY_PEONY_MS,
  EMBROIDERY_TWANG_MS,
  EMBROIDERY_WILLOW_MS,
  beginEmbroideryPointerDown,
  createInitialEmbroideryState,
  endEmbroideryPointerUp,
  evaluateEmbroideryEffects,
  hasActiveEmbroideryTransient,
  hitTestEmbroideryScene,
  recordEmbroideryClick,
  updateEmbroideryPointer,
} from './embroideryInteraction';

const W = 1440;
const H = 900;

test('hitTestEmbroideryScene identifies gold wing thread, 3 peonies, willow, and safe zones', () => {
  // Crane wing gold thread anchor sits near (0.60, 0.53)
  assert.equal(hitTestEmbroideryScene(0.58, 0.52, W, H), 'thread');
  // Bottom-left peony near (0.14, 0.80)
  assert.equal(hitTestEmbroideryScene(0.14, 0.8, W, H), 'peony-0');
  // Bottom-right peony near (0.87, 0.76)
  assert.equal(hitTestEmbroideryScene(0.87, 0.76, W, H), 'peony-1');
  // Top-right peony near (0.84, 0.14)
  assert.equal(hitTestEmbroideryScene(0.84, 0.14, W, H), 'peony-2');
  // Weeping willow in upper-left near (0.28, 0.20)
  assert.equal(hitTestEmbroideryScene(0.28, 0.2, W, H), 'willow');
  // Stamp card safe zone ignored
  assert.equal(hitTestEmbroideryScene(0.1, 0.08, W, H), null);
});

test('dragging the gold thread ramps tension/pucker/crane glance, and release triggers spring-twang', () => {
  const init = createInitialEmbroideryState();
  const down = beginEmbroideryPointerDown(init, 0.58, 0.52, W, H);
  assert.equal(down.startedDrag, true);
  assert.equal(down.nextState.draggingThread, true);

  // Pull leftward toward (0.45, 0.48)
  const dragged = updateEmbroideryPointer(down.nextState, 0.45, 0.48, true, W, H);
  assert.equal(dragged.dragMoved, true);
  assert.ok(dragged.dragPullAmount > 0.6);

  const dragFx = evaluateEmbroideryEffects(dragged, 2000);
  assert.equal(dragFx.activeDrag, true);
  assert.ok(dragFx.threadTensionBoost > 0.6);
  assert.ok(dragFx.fabricPuckerBoost > 0.55);
  assert.ok(dragFx.craneGlanceBoost > 0.7);
  assert.equal(hasActiveEmbroideryTransient(dragged, 2000), false);

  // Release triggers underdamped elastic spring-twang
  const released = endEmbroideryPointerUp(dragged, 3000);
  assert.equal(released.draggingThread, false);
  assert.equal(released.pluckCount, 1);
  assert.equal(hasActiveEmbroideryTransient(released, 3045), true);

  const twangFx = evaluateEmbroideryEffects(released, 3045);
  assert.equal(twangFx.activeDrag, false);
  assert.ok(Math.abs(twangFx.threadVibrationBoost) > 0.2);
  assert.ok(twangFx.threadLooseBoost > 0.4);

  // Settles completely after EMBROIDERY_TWANG_MS
  const doneFx = evaluateEmbroideryEffects(released, 3000 + EMBROIDERY_TWANG_MS + 40);
  assert.equal(doneFx.threadVibrationBoost, 0);
  assert.equal(doneFx.fabricPuckerBoost, 0);
  assert.equal(hasActiveEmbroideryTransient(released, 3000 + EMBROIDERY_TWANG_MS + 40), false);
});

test('clicking peonies and willow triggers smooth localized pulses that expire cleanly', () => {
  const s1 = recordEmbroideryClick(createInitialEmbroideryState(), 0.14, 0.8, W, H, 1000);
  assert.equal(s1.kind, 'peony-0');
  const pMid = evaluateEmbroideryEffects(s1.nextState, 1000 + EMBROIDERY_PEONY_MS * 0.45);
  assert.ok(pMid.peonyPulses[0] > 0.65);
  assert.equal(pMid.peonyPulses[1], 0);

  const s2 = recordEmbroideryClick(s1.nextState, 0.28, 0.2, W, H, 1200);
  assert.equal(s2.kind, 'willow');
  const wEarly = evaluateEmbroideryEffects(s2.nextState, 1360);
  assert.ok(Math.abs(wEarly.willowGust) > 0.2);

  assert.equal(
    hasActiveEmbroideryTransient(s2.nextState, 1200 + EMBROIDERY_WILLOW_MS + 100),
    false,
  );
});
