import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePixelGameHitLayout,
  createInitialPixelGameState,
  evaluatePixelGameTransients,
  hasActivePixelGameTransient,
  recordPixelGameClick,
  updatePixelGamePointer,
} from './pixelGameInteraction';

test('pixel8bit interaction hits hero ? block, bonus ? block, pipe, chestnut, and flagpole accurately', () => {
  const w = 1440;
  const h = 900;
  const lt = 2.0;
  const layout = computePixelGameHitLayout(w, h, lt, 0);

  let state = createInitialPixelGameState();

  // Click center of hero "?" block
  const heroCx = (layout.heroQRect.x + layout.heroQRect.w * 0.5) / w;
  const heroCy = (layout.heroQRect.y + layout.heroQRect.h * 0.5) / h;
  const r1 = recordPixelGameClick(state, heroCx, heroCy, w, h, lt, 1000, 0);
  assert.equal(r1.kind, 'hero-q');
  assert.equal(r1.nextState.extraScore, 100);
  assert.equal(r1.nextState.extraCoins, 1);
  assert.equal(r1.nextState.bursts.length, 1);
  state = r1.nextState;

  // Click center of bonus "?" block
  const bonusCx = (layout.bonusQRect.x + layout.bonusQRect.w * 0.5) / w;
  const bonusCy = (layout.bonusQRect.y + layout.bonusQRect.h * 0.5) / h;
  const r2 = recordPixelGameClick(state, bonusCx, bonusCy, w, h, lt, 1100, 0);
  assert.equal(r2.kind, 'bonus-q');
  assert.equal(r2.nextState.extraScore, 300);
  assert.equal(r2.nextState.extraCoins, 2);
  state = r2.nextState;

  // Click warp pipe
  const pipeCx = (layout.pipeRect.x + layout.pipeRect.w * 0.5) / w;
  const pipeCy = (layout.pipeRect.y + layout.pipeRect.h * 0.5) / h;
  const r3 = recordPixelGameClick(state, pipeCx, pipeCy, w, h, lt, 1200, 0);
  assert.equal(r3.kind, 'pipe');
  state = r3.nextState;

  // Click chestnut critter
  const nutCx = (layout.chestnutRect.x + layout.chestnutRect.w * 0.5) / w;
  const nutCy = (layout.chestnutRect.y + layout.chestnutRect.h * 0.5) / h;
  const r4 = recordPixelGameClick(state, nutCx, nutCy, w, h, lt, 1300, 0);
  assert.equal(r4.kind, 'chestnut');
  assert.equal(r4.nextState.extraScore, 500);
  state = r4.nextState;

  // Verify live transients right after clicks, and clean decay afterward
  const live = evaluatePixelGameTransients(state, 1400);
  assert.ok(live.bursts.length === 2);
  assert.ok(live.pipeSproutBoost > 0);
  assert.ok(live.chestnutSquish > 0.5);
  assert.equal(hasActivePixelGameTransient(state, 1400), true);
  assert.equal(hasActivePixelGameTransient(state, 5000), false);
});

test('pixel8bit pointer hover detects interactive props and clears on leave', () => {
  const w = 1280;
  const h = 720;
  const layout = computePixelGameHitLayout(w, h, 2.5, 0);
  const flagCx = (layout.flagpoleRect.x + layout.flagpoleRect.w * 0.5) / w;
  const flagCy = (layout.flagpoleRect.y + layout.flagpoleRect.h * 0.5) / h;

  let state = createInitialPixelGameState();
  state = updatePixelGamePointer(state, flagCx, flagCy, true, w, h, 2.5, 0);
  assert.equal(state.hoveredTarget, 'flagpole');

  state = updatePixelGamePointer(state, 0.5, 0.5, false, w, h, 2.5, 0);
  assert.equal(state.hoveredTarget, null);
  assert.equal(state.pointerActive, false);
});
