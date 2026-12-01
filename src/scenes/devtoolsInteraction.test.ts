import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDevtoolsPanelAction,
  beginDevtoolsPointerDown,
  computeDevtoolsGhostBox,
  createInitialDevtoolsState,
  endDevtoolsPointerUp,
  evaluateDevtoolsTransients,
  hasActiveDevtoolsTransient,
  updateDevtoolsPointer,
} from './devtoolsInteraction';

test('devtools handle drag stretches ghost scaleX/scaleY within safe bounds and releases cleanly', () => {
  const w = 1440;
  const h = 900;
  let state = createInitialDevtoolsState();
  const box = computeDevtoolsGhostBox(w, h, 0.42, 0.5, 1.0, 1.0);

  // Pointer down directly on bottom-right resize handle
  const down = beginDevtoolsPointerDown(
    state,
    box.boxRight / w,
    box.boxBottom / h,
    w,
    h,
    box,
    1000,
  );
  assert.equal(down.startedDrag, true);
  assert.equal(down.nextState.draggingHandle, true);
  state = down.nextState;

  // Drag outward & downward
  state = updateDevtoolsPointer(
    state,
    (box.boxRight + 40) / w,
    (box.boxBottom + 70) / h,
    true,
    w,
    h,
    box,
  );
  assert.ok(state.customScaleX !== null && state.customScaleX > 1.05);
  assert.ok(state.customScaleY !== null && state.customScaleY > 1.15);

  // Release handle
  state = endDevtoolsPointerUp(state);
  assert.equal(state.draggingHandle, false);
});

test('devtools panel actions cycle CSS overrides, toggle wireframe/box-model, wink, and reset', () => {
  let state = createInitialDevtoolsState();
  state = applyDevtoolsPanelAction(state, { type: 'cycle-scale' }, 1000);
  assert.equal(state.customScaleY, 1.32);

  state = applyDevtoolsPanelAction(state, { type: 'cycle-color' }, 1100);
  assert.equal(state.colorThemeIndex, 1);

  state = applyDevtoolsPanelAction(state, { type: 'cycle-opacity' }, 1200);
  assert.equal(state.opacityPresetIndex, 1);

  state = applyDevtoolsPanelAction(state, { type: 'toggle-wireframe' }, 1300);
  assert.equal(state.wireframeMode, true);

  state = applyDevtoolsPanelAction(state, { type: 'toggle-box-model' }, 1400);
  assert.equal(state.showBoxModel, false);

  state = applyDevtoolsPanelAction(state, { type: 'trigger-wink' }, 1500);
  const tr = evaluateDevtoolsTransients(state, 1900);
  assert.ok(tr.winkAmount > 0.6);
  assert.equal(hasActiveDevtoolsTransient(state, 1900), true);

  state = applyDevtoolsPanelAction(state, { type: 'reset' }, 2000);
  assert.equal(state.customScaleY, null);
  assert.equal(state.colorThemeIndex, 0);
  assert.equal(state.wireframeMode, false);
  assert.equal(state.showBoxModel, true);
});

test('devtools ghost position is not clamped by right-side inspector drawer boundary', () => {
  const w = 1440;
  const h = 900;
  const box = computeDevtoolsGhostBox(w, h, 0.85, 0.5, 1.0, 1.0);
  assert.ok(box.cx > box.viewportRight);
  assert.equal(Math.round(box.cx), Math.round(0.85 * w));
});

