import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeBauhausOverprintShift,
  computeBauhausPosterLayout,
  createInitialBauhausState,
  evaluateBauhausTransientBoost,
  hasActiveBauhausTransient,
  recordBauhausClick,
  updateBauhausPointer,
} from './bauhausInteraction';

test('computeBauhausPosterLayout keeps legend & grid toggle clear of top-left stamp card and bottom baseline', () => {
  const w = 1280;
  const h = 720;
  const layout = computeBauhausPosterLayout(w, h);

  assert.equal(layout.legendItems.length, 3);
  assert.ok(layout.legendItems[0].rect.y > 125, 'Legend must sit below top-left stamp card');
  assert.ok(layout.gridToggleBtn.y > layout.legendItems[2].rect.y + 12);
  assert.ok(layout.gridToggleBtn.y + layout.gridToggleBtn.h < layout.kandinskyZone.y);
});

test('clicking grid toggle flips showConstructionGrid and triggers bounded transient pulse', () => {
  const w = 1280;
  const h = 720;
  const layout = computeBauhausPosterLayout(w, h);
  let state = createInitialBauhausState();
  assert.equal(state.showConstructionGrid, false);

  const click1 = recordBauhausClick(
    state,
    (layout.gridToggleBtn.x + layout.gridToggleBtn.w * 0.5) / w,
    (layout.gridToggleBtn.y + layout.gridToggleBtn.h * 0.5) / h,
    w,
    h,
    1000,
  );
  assert.equal(click1.kind, 'toggle-grid');
  assert.equal(click1.nextState.showConstructionGrid, true);
  assert.equal(hasActiveBauhausTransient(click1.nextState, 1200), true);

  state = click1.nextState;
  const click2 = recordBauhausClick(
    state,
    (layout.gridToggleBtn.x + layout.gridToggleBtn.w * 0.5) / w,
    (layout.gridToggleBtn.y + layout.gridToggleBtn.h * 0.5) / h,
    w,
    h,
    2400,
  );
  assert.equal(click2.nextState.showConstructionGrid, false);
});

test('clicking legend forms focuses and unfocuses primary shape, and tower click cycles forms', () => {
  const w = 1280;
  const h = 720;
  const layout = computeBauhausPosterLayout(w, h);
  let state = createInitialBauhausState();

  const dreieck = layout.legendItems.find((i) => i.kind === 'dreieck')!;
  const clickLegend = recordBauhausClick(
    state,
    (dreieck.rect.x + dreieck.rect.w * 0.5) / w,
    (dreieck.rect.y + dreieck.rect.h * 0.5) / h,
    w,
    h,
    1000,
  );
  assert.equal(clickLegend.kind, 'focus-form');
  assert.equal(clickLegend.nextState.focusedForm, 'dreieck');
  state = clickLegend.nextState;

  const clickTower = recordBauhausClick(
    state,
    (layout.towerZone.x + layout.towerZone.w * 0.5) / w,
    (layout.towerZone.y + layout.towerZone.h * 0.5) / h,
    w,
    h,
    1300,
  );
  assert.equal(clickTower.kind, 'pulse-tower');
  assert.equal(clickTower.nextState.focusedForm, 'quadrat');
});

test('clicking Kandinsky target triggers spin transient that decays back to zero', () => {
  const w = 1280;
  const h = 720;
  const layout = computeBauhausPosterLayout(w, h);
  const state = createInitialBauhausState();

  const res = recordBauhausClick(
    state,
    (layout.kandinskyZone.x + layout.kandinskyZone.w * 0.5) / w,
    (layout.kandinskyZone.y + layout.kandinskyZone.h * 0.5) / h,
    w,
    h,
    1500,
  );
  assert.equal(res.kind, 'spin-kandinsky');
  assert.ok(evaluateBauhausTransientBoost(res.nextState, 1750).kandinskySpinRad > 0.1);
  assert.equal(evaluateBauhausTransientBoost(res.nextState, 3000).kandinskySpinRad, 0);
});

test('pointer hover tracks zone and bounds offset lithograph parallax shift', () => {
  const w = 1280;
  const h = 720;
  const layout = computeBauhausPosterLayout(w, h);
  let state = createInitialBauhausState();

  state = updateBauhausPointer(
    state,
    (layout.kandinskyZone.x + layout.kandinskyZone.w * 0.5) / w,
    (layout.kandinskyZone.y + layout.kandinskyZone.h * 0.5) / h,
    true,
    w,
    h,
  );
  assert.equal(state.hoveredZone, 'kandinsky');

  const shift = computeBauhausOverprintShift(state);
  assert.ok(Math.abs(shift.shiftX) <= 7);
  assert.ok(Math.abs(shift.shiftY) <= 4);

  const leftState = updateBauhausPointer(state, 0.5, 0.5, false, w, h);
  assert.deepEqual(computeBauhausOverprintShift(leftState), { shiftX: 0, shiftY: 0 });
});
