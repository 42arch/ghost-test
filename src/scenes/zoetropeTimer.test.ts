import test from 'node:test';
import assert from 'node:assert/strict';
import { SEGMENTS } from '../timeline/eras';
import {
  ZOETROPE_ERA_DURATION,
  ZOETROPE_ERA_START,
  ZOETROPE_PUSH_IMPACT_TIME,
  computeImpactFrameIndex,
  computeRingSlotOrder,
  evaluateStaggeredPonyMotion,
  evaluateZoetropeTimer,
} from './zoetropeTimer';

test('ZOETROPE_ERA_START stays dynamically synchronized with the zoetrope segment in SEGMENTS', () => {
  const seg = SEGMENTS.find((s) => s.era?.slug === 'zoetrope');
  assert.ok(seg, 'Expected zoetrope segment to exist in SEGMENTS');
  assert.equal(ZOETROPE_ERA_START, seg.startTime);
  assert.equal(ZOETROPE_ERA_DURATION, seg.duration);

  const early = evaluateZoetropeTimer(seg.startTime + 1.0 - ZOETROPE_ERA_START);
  const mid = evaluateZoetropeTimer(seg.startTime + 2.65 - ZOETROPE_ERA_START);
  const late = evaluateZoetropeTimer(seg.startTime + 4.3 - ZOETROPE_ERA_START);
  assert.ok(early.drumAngle > 2.0, `Expected spinning drum angle at +1.0s, got ${early.drumAngle}`);
  assert.ok(mid.drumAngle > early.drumAngle + 3.0);
  assert.ok(mid.impulseActive, 'Expected ghost push recoil to fire during Bar 2 of Scene 4');
  assert.ok(late.drumAngle > mid.drumAngle + 3.0);
});

test('Zoetrope timer stays calm with zero inertial jitter and zero herd stagger before push impact', () => {
  const calm = evaluateZoetropeTimer(1.2);
  assert.equal(calm.impulseActive, false);
  assert.equal(calm.impulseElapsed, 0);
  assert.equal(calm.drumJitterX, 0);
  assert.equal(calm.drumJitterY, 0);
  assert.equal(calm.drumTiltJitterRad, 0);
  assert.equal(calm.handRecoilOffset, 0);
  assert.equal(calm.inertiaShock, 0);
  assert.equal(calm.speedBoost, 0);

  const slot0 = evaluateStaggeredPonyMotion(calm, 0, 300);
  const slot5 = evaluateStaggeredPonyMotion(calm, 5, 300);
  assert.equal(slot0.lagOffsetAngle, 0);
  assert.equal(slot5.lagOffsetAngle, 0);
  assert.equal(slot5.afterimageAlpha, 0);
});

test('Zoetrope push impact triggers underdamped inertial jitter that oscillates in sign and decays smoothly', () => {
  // Sample densely across the first ~0.7s after impact to verify polarity reversals & envelope decay
  const samples = [];
  for (let i = 1; i <= 35; i++) {
    samples.push(evaluateZoetropeTimer(ZOETROPE_PUSH_IMPACT_TIME + i * 0.02));
  }

  let positivePeak = 0;
  let negativePeak = 0;
  let signChanges = 0;
  let prevSign = 0;

  for (const s of samples) {
    assert.equal(s.impulseActive, true);
    if (s.drumJitterX > positivePeak) positivePeak = s.drumJitterX;
    if (s.drumJitterX < negativePeak) negativePeak = s.drumJitterX;
    const curSign = Math.sign(s.drumJitterX);
    if (curSign !== 0 && prevSign !== 0 && curSign !== prevSign) {
      signChanges++;
    }
    if (curSign !== 0) prevSign = curSign;
  }

  // Must visibly kick both ways (underdamped harmonic recoil)
  assert.ok(positivePeak > 6.0, `Expected positive jitter peak > 6px, got ${positivePeak}`);
  assert.ok(negativePeak < -4.0, `Expected negative jitter peak < -4px, got ${negativePeak}`);
  assert.ok(signChanges >= 3, `Expected >= 3 underdamped oscillation sign reversals, got ${signChanges}`);

  // Envelope must decay monotonically from early impact to late damping tail
  const earlyImpact = evaluateZoetropeTimer(ZOETROPE_PUSH_IMPACT_TIME + 0.08);
  const midDecay = evaluateZoetropeTimer(ZOETROPE_PUSH_IMPACT_TIME + 0.55);
  const settled = evaluateZoetropeTimer(4.6);

  assert.ok(earlyImpact.inertiaShock > 0.7);
  assert.ok(midDecay.inertiaShock < earlyImpact.inertiaShock * 0.45);
  assert.equal(settled.impulseActive, false);
  assert.equal(settled.drumJitterX, 0);
  assert.equal(settled.inertiaShock, 0);
});

test('Staggered motion lags progressively around the pony ring during acceleration and converges cleanly after', () => {
  const surgeTimer = evaluateZoetropeTimer(2.92);
  assert.ok(surgeTimer.speedBoost > 0.75);
  assert.ok(surgeTimer.angularVelocity > 4.2);

  const lead = evaluateStaggeredPonyMotion(surgeTimer, 0, 300);
  const mid = evaluateStaggeredPonyMotion(surgeTimer, 2, 300);
  const far = evaluateStaggeredPonyMotion(surgeTimer, 5, 300);

  // Leading pony surges immediately while further ring slots visibly lag behind
  assert.ok(Math.abs(lead.lagOffsetAngle) < 0.05);
  assert.ok(mid.lagOffsetAngle < -0.3, `Expected mid slot lag < -0.3 rad, got ${mid.lagOffsetAngle}`);
  assert.ok(far.lagOffsetAngle < mid.lagOffsetAngle - 0.35, `Expected far slot to lag further than mid slot`);
  assert.ok(far.lagOffsetPx < mid.lagOffsetPx - 14, `Expected visible pixel stagger across herd`);
  assert.ok(far.afterimageAlpha > 0.65, `Expected chronophotography afterimage trail during stagger surge`);
  assert.ok(far.staggeredStride < lead.staggeredStride - 1.8);

  // Once settled at t = 4.75s, all slots smoothly catch back up to uniform spacing!
  const settledTimer = evaluateZoetropeTimer(4.75);
  const settledLead = evaluateStaggeredPonyMotion(settledTimer, 0, 300);
  const settledFar = evaluateStaggeredPonyMotion(settledTimer, 5, 300);
  assert.ok(Math.abs(settledLead.lagOffsetAngle) < 0.01);
  assert.ok(Math.abs(settledFar.lagOffsetAngle) < 0.04, `Expected settled lag < 0.04, got ${settledFar.lagOffsetAngle}`);
  assert.ok(settledFar.afterimageAlpha < 0.1);
});

test('Circular ring slot order and push impact frame index wrap cleanly around the 12-frame strip', () => {
  assert.equal(computeRingSlotOrder(3, 3, 12), 0);
  assert.equal(computeRingSlotOrder(4, 3, 12), 1);
  assert.equal(computeRingSlotOrder(2, 3, 12), 1);
  assert.equal(computeRingSlotOrder(9, 3, 12), 6);
  assert.equal(computeRingSlotOrder(11, 1, 12), 2);

  const origin = computeImpactFrameIndex(680, 270, 12);
  assert.ok(Number.isInteger(origin) && origin >= 0 && origin < 12);
  const nextOrigin = computeImpactFrameIndex(680 + 270, 270, 12);
  assert.equal(computeRingSlotOrder(nextOrigin, origin, 12), 1);
});
