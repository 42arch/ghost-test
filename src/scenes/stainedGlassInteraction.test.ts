import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAINED_GLASS_CANDLE_MS,
  STAINED_GLASS_ROSE_MS,
  STAINED_GLASS_STARTLE_MS,
  beginStainedGlassPointerDown,
  createInitialStainedGlassState,
  endStainedGlassPointerUp,
  evaluateStainedGlassEffects,
  hasActiveStainedGlassTransient,
  hitTestStainedGlassScene,
  recordStainedGlassClick,
  updateStainedGlassPointer,
} from './stainedGlassInteraction';

const W = 1440;
const H = 900;

test('hitTestStainedGlassScene identifies prism, rose window, knight, candelabra, and safe zones', () => {
  // Prism resting at (0.555, 0.445)
  assert.equal(hitTestStainedGlassScene(0.555, 0.445, W, H), 'prism');
  // Rose window at (0.34, 0.175)
  assert.equal(hitTestStainedGlassScene(0.34, 0.175, W, H), 'rose');
  // Stained-glass knight at (0.72, 0.555)
  assert.equal(hitTestStainedGlassScene(0.72, 0.555, W, H), 'knight');
  // Candelabra on left around (0.155, 0.72)
  assert.equal(hitTestStainedGlassScene(0.155, 0.72, W, H), 'candelabra');
  // Stamp card safe zone ignored
  assert.equal(hitTestStainedGlassScene(0.1, 0.08, W, H), null);
});

test('clicking hanging prism toggles rainbow beam onto knight visor and triggers squint & shield raise', () => {
  const init = createInitialStainedGlassState();
  const aimed = recordStainedGlassClick(init, 0.555, 0.445, W, H, 1000);
  assert.equal(aimed.kind, 'prism');
  assert.ok(aimed.nextState.prismTiltOverride !== null);
  assert.ok(aimed.nextState.prismTiltOverride < -0.4);

  const fxAimed = evaluateStainedGlassEffects(aimed.nextState, 1050);
  assert.equal(fxAimed.hasPrismOverride, true);
  assert.ok(fxAimed.rainbowOnKnight > 0.95);
  assert.ok(fxAimed.beamTiltRad > 0.24);
  assert.ok(fxAimed.knightSquintBoost > 0.95);
  assert.ok(fxAimed.shieldRaiseBoost > 0.9);

  // Clicking crystal again swings beam back away from knight
  const prismPosX = 0.555 + Math.sin(-aimed.nextState.prismTiltOverride * 0.32) * (0.445 * H) / W;
  const prismPosY = Math.cos(-aimed.nextState.prismTiltOverride * 0.32) * 0.445;
  const lowered = recordStainedGlassClick(aimed.nextState, prismPosX, prismPosY, W, H, 1500);
  assert.equal(lowered.kind, 'prism');
  const fxLowered = evaluateStainedGlassEffects(lowered.nextState, 1600);
  assert.equal(fxLowered.rainbowOnKnight, 0);
});

test('dragging hanging prism smoothly updates live prismTiltOverride and beam angle', () => {
  const down = beginStainedGlassPointerDown(createInitialStainedGlassState(), 0.555, 0.445, W, H, 1000);
  assert.equal(down.startedDrag, true);

  // Dragging right aims prism negatively so rainbow shoots up toward knight visor
  const dragged = updateStainedGlassPointer(down.nextState, 0.62, 0.44, true, W, H);
  assert.equal(dragged.dragMoved, true);
  assert.ok(dragged.prismTiltOverride !== null && dragged.prismTiltOverride < -0.4);

  const released = endStainedGlassPointerUp(dragged, 1400);
  assert.equal(released.draggingPrism, false);
  const fx = evaluateStainedGlassEffects(released, 1450);
  assert.ok(fx.rainbowOnKnight > 0.9);
});

test('clicking rose window, candelabra, and knight trigger independent transients that expire cleanly', () => {
  let state = createInitialStainedGlassState();
  state = recordStainedGlassClick(state, 0.34, 0.175, W, H, 1000).nextState;
  state = recordStainedGlassClick(state, 0.155, 0.72, W, H, 1050).nextState;
  state = recordStainedGlassClick(state, 0.72, 0.555, W, H, 1100).nextState;

  const midFx = evaluateStainedGlassEffects(state, 1500);
  assert.ok(midFx.roseChime > 0.4);
  assert.ok(midFx.candleFlare > 0.4);
  assert.ok(midFx.knightStartle > 0.4);
  assert.equal(hasActiveStainedGlassTransient(state, 1500), true);

  const maxMs = Math.max(STAINED_GLASS_ROSE_MS, STAINED_GLASS_CANDLE_MS, STAINED_GLASS_STARTLE_MS);
  assert.equal(hasActiveStainedGlassTransient(state, 1100 + maxMs + 100), false);
});
