import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyRubberhoseInteractionToChoreo,
  beginRubberhosePointerDown,
  createInitialRubberhoseState,
  endRubberhosePointerUp,
  hasActiveRubberhoseTransient,
  hitTestRubberhoseScene,
  recordRubberhoseClick,
  updateRubberhosePointer,
} from './rubberhoseInteraction';
import { evaluateRubberHoseChoreography } from './stage2Choreography';

test('rubberhose hit-testing distinguishes lampshade, crescent moon, and hydrant', () => {
  assert.equal(hitTestRubberhoseScene(0.685, 0.36, 1440, 900), 'lampshade');
  assert.equal(hitTestRubberhoseScene(0.78, 0.19, 1440, 900), 'moon');
  assert.equal(hitTestRubberhoseScene(0.19, 0.74, 1440, 900), 'hydrant');
  assert.equal(hitTestRubberhoseScene(0.08, 0.08, 1440, 900), null);
  assert.equal(hitTestRubberhoseScene(0.5, 0.92, 1440, 900), null);
});

test('lampshade drag squashes hat and release springs cleanly with finite transient', () => {
  let state = createInitialRubberhoseState();
  const down = beginRubberhosePointerDown(state, 0.685, 0.35, 1440, 900);
  assert.equal(down.startedDrag, true);

  state = updateRubberhosePointer(down.nextState, 0.71, 0.43, true, 1440, 900);
  assert.equal(state.dragMoved, true);
  assert.ok(state.manualShadePress > 0.4);
  // Static held drag should NOT loop transient frames
  assert.equal(hasActiveRubberhoseTransient(state, 1000), false);

  const base = evaluateRubberHoseChoreography(0.5);
  const whileDragged = applyRubberhoseInteractionToChoreo(base, state, 1000);
  assert.ok(whileDragged.choreo.shadePress > 0.4);
  assert.ok(whileDragged.choreo.shadeSquash > 0.3);

  const up = endRubberhosePointerUp(state, 1200);
  assert.equal(up.draggingShade, false);
  assert.equal(hasActiveRubberhoseTransient(up, 1300), true);
  assert.equal(hasActiveRubberhoseTransient(up, 3000), false);
});

test('clicking moon triggers wink and clicking hydrant triggers cartoon spout', () => {
  let state = createInitialRubberhoseState();
  const moonClick = recordRubberhoseClick(state, 0.78, 0.19, 1440, 900, 2000);
  assert.equal(moonClick.kind, 'moon-wink');
  state = moonClick.nextState;
  assert.equal(hasActiveRubberhoseTransient(state, 2250), true);

  const base = evaluateRubberHoseChoreography(1.0);
  const moonApplied = applyRubberhoseInteractionToChoreo(base, state, 2350);
  assert.ok(moonApplied.effects.moonWink > 0.4);
  assert.ok(moonApplied.effects.starPop > 0.3);

  const hydrantClick = recordRubberhoseClick(state, 0.19, 0.74, 1440, 900, 5000);
  assert.equal(hydrantClick.kind, 'hydrant-spout');
  const hydrantApplied = applyRubberhoseInteractionToChoreo(base, hydrantClick.nextState, 5300);
  assert.ok(hydrantApplied.effects.hydrantSpout > 0.1);
});
