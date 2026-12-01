import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ZOETROPE_PUSH_MS,
  ZOETROPE_SHUTTER_FLASH_MS,
  beginZoetropePointerDown,
  createInitialZoetropeState,
  endZoetropePointerUp,
  evaluateZoetropeEffects,
  hasActiveZoetropeTransient,
  hitTestZoetropeScene,
  recordZoetropeClick,
  updateZoetropePointer,
} from './zoetropeInteraction';

const H = 900;

test('hitTestZoetropeScene separates drum strip, top/bottom brass rims, and UI safe zones', () => {
  // Stamp card & dock excluded
  assert.equal(hitTestZoetropeScene(0.1, 0.08, H), null);
  assert.equal(hitTestZoetropeScene(0.5, 0.92, H), null);
  // Top brass rim around ny = 0.175
  assert.equal(hitTestZoetropeScene(0.5, 0.175, H), 'brass-rim');
  // Bottom brass rim around ny = 0.815
  assert.equal(hitTestZoetropeScene(0.5, 0.815, H), 'brass-rim');
  // Center viewing strip
  assert.equal(hitTestZoetropeScene(0.5, 0.5, H), 'drum');
});

test('clicking the brass rim cycles shutter modes standard -> wide -> rapid -> standard', () => {
  let state = createInitialZoetropeState();
  assert.equal(state.shutterMode, 'standard');

  const r1 = recordZoetropeClick(state, 0.5, 0.175, H, 1000);
  assert.equal(r1.kind, 'shutter-toggle');
  assert.equal(r1.nextState.shutterMode, 'wide');
  assert.equal(hasActiveZoetropeTransient(r1.nextState, 1100), true);

  const r2 = recordZoetropeClick(r1.nextState, 0.5, 0.815, H, 1800);
  assert.equal(r2.nextState.shutterMode, 'rapid');

  const r3 = recordZoetropeClick(r2.nextState, 0.5, 0.175, H, 2600);
  assert.equal(r3.nextState.shutterMode, 'standard');
  assert.equal(
    hasActiveZoetropeTransient(r3.nextState, 2600 + ZOETROPE_SHUTTER_FLASH_MS + 50),
    false,
  );
});

test('clicking drum strip imparts forward spin, push shock, recoil jitter, and preserves angle after decay', () => {
  const init = createInitialZoetropeState();
  const clicked = recordZoetropeClick(init, 0.52, 0.5, H, 2000);
  assert.equal(clicked.kind, 'drum-push');
  assert.equal(clicked.nextState.pushCount, 1);

  const early = evaluateZoetropeEffects(clicked.nextState, 2090);
  assert.ok(early.pushShock > 0.55);
  assert.ok(early.speedBoost > 0.55);
  assert.ok(Math.abs(early.extraJitterX) > 0.1 || Math.abs(early.extraJitterY) > 0.1);

  const settled = evaluateZoetropeEffects(clicked.nextState, 2000 + ZOETROPE_PUSH_MS + 100);
  assert.equal(settled.pushShock, 0);
  assert.equal(settled.extraJitterX, 0);
  // Final drum angle stays strictly ahead of initial angle (no snap-back!)
  assert.ok(settled.extraDrumAngle > early.extraDrumAngle);
  assert.equal(hasActiveZoetropeTransient(clicked.nextState, 2000 + ZOETROPE_PUSH_MS + 100), false);
});

test('dragging the drum cranks manualDrumAngle and releases flywheel momentum on pointerUp', () => {
  const down = beginZoetropePointerDown(createInitialZoetropeState(), 0.4, 0.5, H);
  assert.equal(down.startedDrag, true);

  const dragged = updateZoetropePointer(down.nextState, 0.55, 0.5, true, H);
  assert.equal(dragged.dragMoved, true);
  assert.ok(dragged.manualDrumAngle > 1.0);
  assert.ok(dragged.spinImpulseVelocity > 1.0);

  const released = endZoetropePointerUp(dragged, 4000);
  assert.equal(released.draggingDrum, false);
  assert.equal(released.pushCount, 1);
  assert.equal(hasActiveZoetropeTransient(released, 4100), true);
});
