import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginTiktokPointerDown,
  createInitialTiktokState,
  endTiktokPointerUp,
  evaluateTiktokPlaybackState,
  getTiktokPhoneRect,
  hitTestTiktokScene,
  JOURNAL_VIDEO_FRAGMENTS,
  recordTiktokClick,
  settleTiktokState,
  triggerTiktokSwipe,
  updateTiktokPointer,
} from './tiktokInteraction';

test('hitTestTiktokScene distinguishes feed, action buttons, navigation arrows, and outer area', () => {
  const w = 1440;
  const h = 900;
  const rect = getTiktokPhoneRect(w, h, 0);

  // Center of phone feed
  assert.equal(
    hitTestTiktokScene((rect.x + rect.w * 0.45) / w, (rect.y + rect.h * 0.5) / h, w, h),
    'feed',
  );
  // Right-side like button
  assert.equal(
    hitTestTiktokScene((rect.x + rect.w * 0.89) / w, (rect.y + rect.h * 0.59) / h, w, h),
    'like',
  );
  // Next swipe button to the right of phone bezel
  const navX = rect.x + rect.w + Math.max(28, rect.w * 0.13);
  const nextY = rect.y + rect.h * 0.55;
  assert.equal(hitTestTiktokScene(navX / w, nextY / h, w, h), 'next-btn');

  // Far left outer desk backdrop
  assert.equal(hitTestTiktokScene(0.08, 0.5, w, h), null);
});

test('dragging upward past threshold reveals next video with motion blur and settles to next fragment', () => {
  const w = 1440;
  const h = 900;
  const rect = getTiktokPhoneRect(w, h, 0);
  const startNx = (rect.x + rect.w * 0.48) / w;
  const startNy = (rect.y + rect.h * 0.65) / h;

  let st = createInitialTiktokState();
  const down = beginTiktokPointerDown(st, startNx, startNy, w, h, 1000, 0);
  assert.equal(down.startedDrag, true);
  st = down.nextState;

  // Drag upward by 28% of phone height over 80ms
  const dragNy = (rect.y + rect.h * 0.37) / h;
  st = updateTiktokPointer(st, startNx, dragNy, true, w, h, 0, 1080);
  assert.ok(st.dragOffsetNorm < -0.22);
  assert.ok(st.dragVelocity < -0.5);

  const duringDrag = evaluateTiktokPlaybackState(st, 2.0, 1080);
  assert.equal(duringDrag.currentIndex, 0);
  assert.equal(duringDrag.incomingIndex, 1);
  assert.ok(duringDrag.offsetNorm < -0.2);
  assert.ok(duringDrag.motionBlurAmount > 0.35, 'upward drag must activate directional motion blur');
  assert.equal(duringDrag.motionBlurDir, -1);

  const up = endTiktokPointerUp(st, 1090);
  assert.equal(up.committedSwipe, true);
  assert.equal(up.deltaIndex, 1);
  st = up.nextState;

  // Mid-flight snap transition still exhibits strong vertical motion blur
  const midFlight = evaluateTiktokPlaybackState(st, 2.0, 1090 + 110);
  assert.ok(midFlight.motionBlurAmount > 0.3);
  assert.ok(midFlight.offsetNorm < -0.35);

  // Settles cleanly onto fragment #1
  st = settleTiktokState(st, 1090 + 450);
  assert.equal(st.activeIndex, 1);
  assert.equal(st.transition, null);
  assert.equal(st.swipeCount, 1);
});

test('small slow drag below threshold snaps back to active fragment without switching', () => {
  const w = 1440;
  const h = 900;
  const rect = getTiktokPhoneRect(w, h, 0);
  const startNx = (rect.x + rect.w * 0.48) / w;
  const startNy = (rect.y + rect.h * 0.55) / h;

  let st = createInitialTiktokState();
  st = beginTiktokPointerDown(st, startNx, startNy, w, h, 2000, 0).nextState;
  st = updateTiktokPointer(st, startNx, (rect.y + rect.h * 0.5) / h, true, w, h, 0, 2600);
  const up = endTiktokPointerUp(st, 2610);
  assert.equal(up.committedSwipe, false);
  assert.equal(up.deltaIndex, 0);

  const settled = settleTiktokState(up.nextState, 3100);
  assert.equal(settled.activeIndex, 0);
});

test('clicking next/prev and double-tapping feed cycle fragments and spawn floating hearts', () => {
  const w = 1440;
  const h = 900;
  const rect = getTiktokPhoneRect(w, h, 0);
  let st = createInitialTiktokState();

  const navX = (rect.x + rect.w + Math.max(28, rect.w * 0.13)) / w;
  const nextY = (rect.y + rect.h * 0.55) / h;

  // Cycle through all fragments cleanly
  for (let i = 0; i < JOURNAL_VIDEO_FRAGMENTS.length; i++) {
    const res = recordTiktokClick(st, navX, nextY, w, h, 1000 + i * 600, 0);
    assert.equal(res.kind, 'swiped');
    st = settleTiktokState(res.nextState, 1000 + i * 600 + 500);
  }
  assert.equal(st.activeIndex, 0, 'cyclic feed wraps seamlessly back to 0');

  // Trigger manual swipe back (-1)
  st = triggerTiktokSwipe(st, -1, 5000);
  st = settleTiktokState(st, 5500);
  assert.equal(st.activeIndex, JOURNAL_VIDEO_FRAGMENTS.length - 1);

  // Double-tap on feed spawns floating heart and marks fragment liked
  const tapX = (rect.x + rect.w * 0.45) / w;
  const tapY = (rect.y + rect.h * 0.48) / h;
  st = recordTiktokClick(st, tapX, tapY, w, h, 6000, 0).nextState;
  const tap2 = recordTiktokClick(st, tapX, tapY, w, h, 6160, 0);
  assert.equal(tap2.kind, 'liked');
  assert.equal(tap2.nextState.floatingHearts.length, 1);
  assert.equal(tap2.nextState.likedIndices.includes(st.activeIndex), true);
});

test('automated Bar-2 choreography swipes upward with motion blur from fragment 0 to fragment 1', () => {
  const st = createInitialTiktokState();
  const before = evaluateTiktokPlaybackState(st, 1.5, 1000);
  assert.equal(before.currentIndex, 0);
  assert.equal(before.offsetNorm, 0);
  assert.equal(before.motionBlurAmount, 0);

  const midSwipe = evaluateTiktokPlaybackState(st, 3.05, 1000);
  assert.equal(midSwipe.currentIndex, 0);
  assert.equal(midSwipe.incomingIndex, 1);
  assert.ok(midSwipe.offsetNorm < -0.25 && midSwipe.offsetNorm > -0.75);
  assert.ok(midSwipe.motionBlurAmount > 0.75);

  const after = evaluateTiktokPlaybackState(st, 4.1, 1000);
  assert.equal(after.currentIndex, 1);
  assert.equal(after.offsetNorm, 0);
  assert.equal(after.motionBlurAmount, 0);
});

test('stationary pointerdown -> pointerup -> click double-tap sequence spawns heart without triggering snap transition', () => {
  const w = 1440;
  const h = 900;
  const rect = getTiktokPhoneRect(w, h, 0);
  const tapX = (rect.x + rect.w * 0.48) / w;
  const tapY = (rect.y + rect.h * 0.52) / h;

  let st = createInitialTiktokState();
  // First tap
  st = beginTiktokPointerDown(st, tapX, tapY, w, h, 1000, 0).nextState;
  const up1 = endTiktokPointerUp(st, 1040);
  assert.equal(up1.nextState.transition, null);
  st = recordTiktokClick(up1.nextState, tapX, tapY, w, h, 1045, 0).nextState;

  // Second tap within double-tap window
  st = beginTiktokPointerDown(st, tapX, tapY, w, h, 1180, 0).nextState;
  const up2 = endTiktokPointerUp(st, 1210);
  assert.equal(up2.nextState.transition, null);
  const click2 = recordTiktokClick(up2.nextState, tapX, tapY, w, h, 1215, 0);
  assert.equal(click2.kind, 'liked');
  assert.equal(click2.nextState.floatingHearts.length, 1);
});

test('all video fragments provide rich multi-line danmaku comments (>= 7 lines)', () => {
  assert.equal(JOURNAL_VIDEO_FRAGMENTS.length, 5);
  for (const frag of JOURNAL_VIDEO_FRAGMENTS) {
    assert.ok(frag.danmaku.length >= 7, `${frag.id} should have >= 7 danmaku lines`);
  }
});

