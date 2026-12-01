import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeLowpolyCameraOffset,
  computeLowpolyHudLayout,
  createInitialLowpolyState,
  evaluateLowpolyTransientBoost,
  hasActiveLowpolyTransient,
  recordLowpolyClick,
  updateLowpolyPointer,
} from './lowpolyInteraction';

test('computeLowpolyHudLayout keeps mode buttons clear of top-left stamp card and topView above control bar', () => {
  const w = 1280;
  const h = 720;
  const layout = computeLowpolyHudLayout(w, h);

  assert.equal(layout.modeButtons.length, 3);
  for (const btn of layout.modeButtons) {
    assert.ok(btn.rect.x >= 360, 'Mode buttons must stay right of top-left stamp card');
    assert.ok(btn.rect.x + btn.rect.w <= w - 20);
  }
  assert.ok(layout.topViewRect.y + layout.topViewRect.h <= h - 128, 'TOP VIEW inset must stay above ControlBar');
  assert.ok(layout.topViewRect.x >= w - 200);
});

test('clicking shading mode buttons switches active shading mode cleanly', () => {
  const w = 1280;
  const h = 720;
  const layout = computeLowpolyHudLayout(w, h);
  let state = createInitialLowpolyState();
  assert.equal(state.shadingMode, 'shaded');

  const wireBtn = layout.modeButtons.find((b) => b.mode === 'wireframe')!;
  const clickWire = recordLowpolyClick(
    state,
    (wireBtn.rect.x + wireBtn.rect.w * 0.5) / w,
    (wireBtn.rect.y + wireBtn.rect.h * 0.5) / h,
    w,
    h,
    1000,
  );
  assert.equal(clickWire.kind, 'mode-change');
  assert.equal(clickWire.nextState.shadingMode, 'wireframe');
  state = clickWire.nextState;

  const normBtn = layout.modeButtons.find((b) => b.mode === 'normals')!;
  const clickNorm = recordLowpolyClick(
    state,
    (normBtn.rect.x + normBtn.rect.w * 0.5) / w,
    (normBtn.rect.y + normBtn.rect.h * 0.5) / h,
    w,
    h,
    1200,
  );
  assert.equal(clickNorm.kind, 'mode-change');
  assert.equal(clickNorm.nextState.shadingMode, 'normals');
});

test('clicking Utah teapot triggers steam burst & lid bounce with bounded transient decay', () => {
  const w = 1280;
  const h = 720;
  const layout = computeLowpolyHudLayout(w, h);
  const state = createInitialLowpolyState();

  const res = recordLowpolyClick(
    state,
    (layout.teapotZone.x + layout.teapotZone.w * 0.5) / w,
    (layout.teapotZone.y + layout.teapotZone.h * 0.5) / h,
    w,
    h,
    2000,
  );
  assert.equal(res.kind, 'teapot-burst');
  assert.equal(hasActiveLowpolyTransient(res.nextState, 2200), true);

  const mid = evaluateLowpolyTransientBoost(res.nextState, 2350);
  assert.ok(mid.steamBoost > 0.5);
  assert.ok(mid.lidBounce > 0.2);

  const expired = evaluateLowpolyTransientBoost(res.nextState, 4000);
  assert.equal(expired.steamBoost, 0);
  assert.equal(expired.lidBounce, 0);
  assert.equal(hasActiveLowpolyTransient(res.nextState, 4000), false);
});

test('clicking specimen zone cycles highlighted benchmark primitive', () => {
  const w = 1280;
  const h = 720;
  const layout = computeLowpolyHudLayout(w, h);
  let state = createInitialLowpolyState();

  for (let i = 1; i <= 3; i++) {
    const res = recordLowpolyClick(
      state,
      (layout.specimenZone.x + layout.specimenZone.w * 0.5) / w,
      (layout.specimenZone.y + layout.specimenZone.h * 0.5) / h,
      w,
      h,
      1000 + i * 200,
    );
    assert.equal(res.kind, 'specimen-cycle');
    assert.equal(res.nextState.specimenHighlightIndex, i % 3);
    state = res.nextState;
  }
});

test('pointer hover tracks target and bounds subtle camera parallax offsets', () => {
  const w = 1280;
  const h = 720;
  const layout = computeLowpolyHudLayout(w, h);
  let state = createInitialLowpolyState();

  state = updateLowpolyPointer(
    state,
    (layout.teapotZone.x + layout.teapotZone.w * 0.5) / w,
    (layout.teapotZone.y + layout.teapotZone.h * 0.5) / h,
    true,
    w,
    h,
  );
  assert.equal(state.hoveredTarget, 'teapot');

  const off = computeLowpolyCameraOffset(state);
  assert.ok(Math.abs(off.yawOffset) <= 0.28);
  assert.ok(Math.abs(off.pitchOffset) <= 0.14);

  const inactive = updateLowpolyPointer(state, 0.5, 0.5, false, w, h);
  assert.deepEqual(computeLowpolyCameraOffset(inactive), { yawOffset: 0, pitchOffset: 0 });
});
