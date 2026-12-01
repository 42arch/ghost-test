import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyNeonInteractionToChoreo,
  createInitialNeonState,
  hasActiveNeonTransient,
  hitTestNeonScene,
  recordNeonClick,
} from './neonInteraction';
import { evaluateNeonChoreography } from './stage3Choreography';

test('neon hit-testing identifies cafe-sign, left-neon, vending machine, and wet asphalt', () => {
  assert.equal(hitTestNeonScene(0.71, 0.35, 1440, 900), 'cafe-sign');
  assert.equal(hitTestNeonScene(0.09, 0.42, 1440, 900), 'left-neon');
  assert.equal(hitTestNeonScene(0.22, 0.68, 1440, 900), 'vending');
  assert.equal(hitTestNeonScene(0.55, 0.80, 1440, 900), 'asphalt');
  assert.equal(hitTestNeonScene(0.1, 0.08, 1440, 900), null);
  assert.equal(hitTestNeonScene(0.5, 0.92, 1440, 900), null);
});

test('tapping CAFE 24H signboard cycles circuit overdrive and emits spark burst', () => {
  let state = createInitialNeonState();
  const base = evaluateNeonChoreography(1.0, 66.0);

  const tap1 = recordNeonClick(state, 0.71, 0.35, 1440, 900, 1000);
  assert.equal(tap1.kind, 'cafe-sign-tap');
  assert.equal(tap1.nextState.circuitMode, 'overdrive');
  state = tap1.nextState;
  assert.equal(hasActiveNeonTransient(state, 1200), true);

  const applied = applyNeonInteractionToChoreo(base, state, 1200);
  assert.ok(applied.choreo.signBrightness >= 1.0);
  assert.ok(applied.choreo.sparkBurst > 0.5);

  const tap2 = recordNeonClick(state, 0.71, 0.35, 1440, 900, 2500);
  assert.equal(tap2.nextState.circuitMode, 'buzz');
});

test('clicking vending machine dispenses drink and wet asphalt spawns expanding puddle ripples', () => {
  let state = createInitialNeonState();
  const vend = recordNeonClick(state, 0.22, 0.68, 1440, 900, 2000);
  assert.equal(vend.kind, 'vending-dispense');
  state = vend.nextState;
  assert.equal(state.vendingCount, 1);
  assert.equal(hasActiveNeonTransient(state, 2400), true);

  const street = recordNeonClick(state, 0.6, 0.81, 1440, 900, 4000);
  assert.equal(street.kind, 'asphalt-ripple');
  assert.equal(street.nextState.puddleRipples.length, 1);
  assert.equal(hasActiveNeonTransient(street.nextState, 4300), true);
  assert.equal(hasActiveNeonTransient(street.nextState, 6500), false);
});
