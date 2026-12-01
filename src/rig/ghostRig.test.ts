import test from 'node:test';
import assert from 'node:assert/strict';
import { ERA_DURATION, ERAS, INTRO_DURATION, TOTAL_DURATION } from '../timeline/eras';
import { computeGhostWorldX, getGhostState } from './ghostRig';

test('ghost worldX is strictly non-decreasing and aligns with borders on crossing beats', () => {
  const corridorEnd = INTRO_DURATION + ERAS.length * ERA_DURATION;
  let prev = -Infinity;
  for (let t = 0; t <= corridorEnd; t += 0.2) {
    const x = computeGhostWorldX(t);
    assert.ok(x >= prev - 1e-9, `ghost worldX decreased at t=${t}`);
    prev = x;
  }

  for (let b = 0; b < ERAS.length; b++) {
    const tBorder = INTRO_DURATION + b * ERA_DURATION;
    const g = getGhostState(tBorder);
    assert.ok(Math.abs(g.worldX - b) < 1e-6, `border ${b} mismatch: ${g.worldX}`);
    assert.ok(Math.abs(g.screenX - 0.5) < 1e-6);
    assert.ok(Math.abs(g.crossingSplitRatio - 0.5) < 1e-5);
  }
});

test('ghost interactPhase peaks during Bar 2 of every era and resets during cruising', () => {
  const bar1 = getGhostState(INTRO_DURATION + 0.5); // Bar 1 of Era 1
  const bar2Peak = getGhostState(INTRO_DURATION + 3.0); // Bar 2 of Era 1
  const bar3 = getGhostState(INTRO_DURATION + 5.2); // Bar 3 of Era 1

  assert.equal(bar1.interactPhase, 0);
  assert.equal(bar2Peak.interactPhase, 1);
  assert.equal(bar3.interactPhase, 0);
  assert.ok(bar2Peak.rightHand.extension > bar1.rightHand.extension);
});

test('ghost completes a full vertical sine float cycle every 2 beats (1.0s)', () => {
  const g0 = getGhostState(8.0);
  const gHalf = getGhostState(8.5);
  const gFull = getGhostState(9.0);
  assert.ok(Math.abs(g0.floatPhase - (gFull.floatPhase - Math.PI * 2)) < 1e-6);
  assert.ok(Math.abs((gHalf.floatPhase - g0.floatPhase) - Math.PI) < 1e-6);
});

test('ghost rig returns 4 hem lobes and bounded squash/stretch across entire duration', () => {
  for (let t = 0; t <= TOTAL_DURATION; t += 1.5) {
    const g = getGhostState(t);
    assert.equal(g.hemLobes.length, 4);
    assert.ok(g.scaleX >= 0.85 && g.scaleX <= 1.2);
    assert.ok(g.scaleY >= 0.85 && g.scaleY <= 1.2);
  }
});
