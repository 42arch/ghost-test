import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyHalftoneInteractionToChoreo,
  beginHalftonePointerDown,
  computeHalftoneLayout,
  createInitialHalftoneState,
  endHalftonePointerUp,
  hasActiveHalftoneTransient,
  hitTestHalftoneScene,
  recordHalftoneClick,
  updateHalftonePointer,
} from './halftoneInteraction';
import { evaluateHalftoneChoreography } from './stage3Choreography';

test('halftone hit-testing detects giant exclamation mark, taxi cab, banker lamp, and detective', () => {
  const choreo = evaluateHalftoneChoreography(0.5); // exclamation at homeEx position in right panel
  const state = createInitialHalftoneState();
  const layout = computeHalftoneLayout(1440, 900, 0);

  assert.equal(
    hitTestHalftoneScene(layout.homeExX / 1440, layout.homeExY / 900, 1440, 900, choreo, state, 0.25, 0.5),
    'exclamation',
  );
  assert.equal(
    hitTestHalftoneScene(layout.cabX / 1440, layout.cabY / 900, 1440, 900, choreo, state, 0.25, 0.5),
    'taxi',
  );
  assert.equal(
    hitTestHalftoneScene(layout.lampX / 1440, (layout.lampY + 10) / 900, 1440, 900, choreo, state, 0.25, 0.5),
    'lamp',
  );
  assert.equal(hitTestHalftoneScene(0.1, 0.08, 1440, 900, choreo, state, 0.25, 0.5), null);
});

test('dragging giant red "!" across gutter moves customExPos and keeps detective confused', () => {
  const choreo = evaluateHalftoneChoreography(0.5);
  const layout = computeHalftoneLayout(1440, 900, 0);
  let state = createInitialHalftoneState();

  const down = beginHalftonePointerDown(
    state,
    layout.homeExX / 1440,
    layout.homeExY / 900,
    1440,
    900,
    choreo,
    0.25,
    0.5,
  );
  assert.equal(down.startedDrag, true);

  state = updateHalftonePointer(down.nextState, 0.42, 0.4, true, 1440, 900, choreo, 0.25, 0.5);
  assert.equal(state.dragMoved, true);
  assert.equal(hasActiveHalftoneTransient(state, 1000), false);

  const up = endHalftonePointerUp(state, 1200);
  assert.equal(up.draggingExclamation, false);
  assert.equal(up.sfxLabel, 'YOINK!');
  assert.equal(hasActiveHalftoneTransient(up, 1300), true);

  const applied = applyHalftoneInteractionToChoreo(choreo, up, 1440, 900, 1300);
  assert.ok(applied.effects.customExPos !== null);
  assert.ok(applied.choreo.detectiveConfusion > 0.7);
});

test('clicking taxi honks and clicking exclamation toggles YOINK!/WHOOPS!', () => {
  const choreo = evaluateHalftoneChoreography(0.5);
  const layout = computeHalftoneLayout(1440, 900, 0);
  let state = createInitialHalftoneState();

  const taxiClick = recordHalftoneClick(
    state,
    layout.cabX / 1440,
    layout.cabY / 900,
    1440,
    900,
    choreo,
    0.25,
    0.5,
    1000,
  );
  assert.equal(taxiClick.kind, 'taxi-honk');
  state = taxiClick.nextState;
  assert.equal(hasActiveHalftoneTransient(state, 1200), true);

  const exClick1 = recordHalftoneClick(
    state,
    layout.homeExX / 1440,
    layout.homeExY / 900,
    1440,
    900,
    choreo,
    0.25,
    0.5,
    3000,
  );
  assert.equal(exClick1.kind, 'exclamation-toggle');
  assert.equal(exClick1.nextState.stolenOverride, true);
  assert.equal(exClick1.nextState.sfxLabel, 'YOINK!');
});
