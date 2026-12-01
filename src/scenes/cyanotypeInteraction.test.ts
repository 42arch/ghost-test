import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyCyanotypeInteractionToChoreo,
  beginCyanotypePointerDown,
  createInitialCyanotypeState,
  endCyanotypePointerUp,
  hasActiveCyanotypeTransient,
  hitTestCyanotypeScene,
  recordCyanotypeClick,
  updateCyanotypePointer,
} from './cyanotypeInteraction';
import { evaluateCyanotypeChoreography } from './stage3Choreography';

test('cyanotype hit-testing identifies compass stage, hall floorplan, and elevation while masking UI zones', () => {
  assert.equal(hitTestCyanotypeScene(0.475, 0.445, 1440, 900), 'compass');
  assert.equal(hitTestCyanotypeScene(0.185, 0.56, 1440, 900), 'floorplan');
  assert.equal(hitTestCyanotypeScene(0.785, 0.56, 1440, 900), 'elevation');
  assert.equal(hitTestCyanotypeScene(0.1, 0.08, 1440, 900), null);
  assert.equal(hitTestCyanotypeScene(0.5, 0.92, 1440, 900), null);
});

test('dragging compass scrubs sweep angle & radiusScale, never holding static transient', () => {
  let state = createInitialCyanotypeState();
  const down = beginCyanotypePointerDown(state, 0.475, 0.36, 1440, 900);
  assert.equal(down.startedDrag, true);
  state = updateCyanotypePointer(down.nextState, 0.59, 0.445, true, 1440, 900);
  assert.equal(state.dragMoved, true);
  assert.ok(state.manualOrbitAngleRad !== null);
  // Static held drag should NOT return true for hasActiveCyanotypeTransient
  assert.equal(hasActiveCyanotypeTransient(state, 1000), false);

  const up = endCyanotypePointerUp(state, 1200);
  assert.equal(up.draggingCompass, false);
  assert.equal(hasActiveCyanotypeTransient(up, 1300), true);
  assert.equal(hasActiveCyanotypeTransient(up, 3000), false);

  const base = evaluateCyanotypeChoreography(1.0);
  const applied = applyCyanotypeInteractionToChoreo(base, up, 1250);
  assert.ok(applied.choreo.sweepProgress > 0.05);
  assert.ok(applied.effects.compassFlash > 0.5);
});

test('clicking elevation triggers datum glow wave and floorplan toggles inspection highlight', () => {
  let state = createInitialCyanotypeState();
  const elevClick = recordCyanotypeClick(state, 0.785, 0.55, 1440, 900, 2000);
  assert.equal(elevClick.kind, 'elevation-wave');
  state = elevClick.nextState;
  assert.equal(hasActiveCyanotypeTransient(state, 2200), true);

  const base = evaluateCyanotypeChoreography(0.2);
  const appliedElev = applyCyanotypeInteractionToChoreo(base, state, 2350);
  assert.ok(appliedElev.effects.elevationWave > 0);
  assert.ok(appliedElev.choreo.elevationDatums.some((d) => d.glow > 0.2));

  const planClick = recordCyanotypeClick(state, 0.185, 0.56, 1440, 900, 4000);
  assert.equal(planClick.kind, 'floorplan-toggle');
  assert.equal(planClick.nextState.planHighlightActive, true);
  const appliedPlan = applyCyanotypeInteractionToChoreo(base, planClick.nextState, 4100);
  assert.equal(appliedPlan.effects.planHighlight, 1);
});
