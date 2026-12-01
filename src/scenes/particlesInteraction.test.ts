import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialParticlesState,
  evaluateParticlesUniforms,
  hasActiveParticlesTransient,
  recordParticlesClick,
  setParticlesPointerDown,
  updateParticlesPointer,
} from './particlesInteraction';

test('particles interaction tracks pointer NDC, hold amplification, and click pulse/mode toggle', () => {
  let state = createInitialParticlesState();
  const u0 = evaluateParticlesUniforms(state, 1000);
  assert.equal(u0.pointerStrength, 0);
  assert.equal(u0.pointerModeSign, 1);

  state = updateParticlesPointer(state, 0.75, 0.25, true);
  const uHover = evaluateParticlesUniforms(state, 1000);
  assert.ok(Math.abs(uHover.pointerNdcX - 0.5) < 1e-6);
  assert.ok(Math.abs(uHover.pointerNdcY - 0.5) < 1e-6);
  assert.ok(uHover.pointerStrength > 0.5);

  state = setParticlesPointerDown(state, 0.75, 0.25, true);
  const uHold = evaluateParticlesUniforms(state, 1000);
  assert.ok(uHold.pointerStrength > uHover.pointerStrength);
  assert.equal(hasActiveParticlesTransient(state, 1000), true);

  state = setParticlesPointerDown(state, 0.75, 0.25, false);
  const click = recordParticlesClick(state, 0.4, 0.6, 2000);
  assert.equal(click.nextState.mode, 'repel');
  assert.equal(hasActiveParticlesTransient(click.nextState, 2300), true);
  const uPulse = evaluateParticlesUniforms(click.nextState, 2300);
  assert.equal(uPulse.pointerModeSign, -1);
  assert.ok(uPulse.pulseAmp > 0.2);

  assert.equal(hasActiveParticlesTransient(click.nextState, 4000), false);
});
