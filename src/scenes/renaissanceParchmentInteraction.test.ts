import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginRenaissancePointerDown,
  COMPASS_POS,
  createInitialRenaissanceParchmentState,
  endRenaissancePointerUp,
  evaluateRenaissanceInteractiveBoosts,
  evaluateRenaissanceParchmentChoreography,
  evaluateRenaissanceQuillState,
  hasActiveRenaissanceParchmentTransient,
  POLYHEDRON_POS,
  QUILL_REST_POS,
  QUILL_RETURN_DURATION_MS,
  recordRenaissanceParchmentClick,
  updateRenaissanceParchmentPointer,
  WAX_SEAL_POS,
} from './renaissanceParchmentInteraction';

test('evaluateRenaissanceParchmentChoreography illuminates Vitruvian ring and launches ornithopter in Bar 2', () => {
  const bar1 = evaluateRenaissanceParchmentChoreography(0.6);
  assert.equal(bar1.vitruvianGlow, 0);
  assert.equal(bar1.ornithopterFlight, 0);

  const bar2Peak = evaluateRenaissanceParchmentChoreography(3.15);
  assert.ok(bar2Peak.vitruvianGlow > 0.9, 'expected illuminated Vitruvian circle in Bar 2');
  assert.ok(bar2Peak.ornithopterFlight > 0.25 && bar2Peak.ornithopterFlight < 0.75);

  const bar3 = evaluateRenaissanceParchmentChoreography(5.2);
  assert.equal(bar3.vitruvianGlow, 0);
  assert.equal(bar3.ornithopterFlight, 1);
});

test('renaissanceParchmentInteraction handles ornithopter launch, gear spin, and Vitruvian pulse', () => {
  let state = createInitialRenaissanceParchmentState();
  state = updateRenaissanceParchmentPointer(state, 0.74, 0.34, true, 1440, 900, 0, 0);
  assert.equal(state.hoveredTarget, 'ornithopter');

  const birdClick = recordRenaissanceParchmentClick(state, 0.74, 0.34, 1440, 900, 1000, 0);
  assert.equal(birdClick.kind, 'ornithopter');
  assert.ok(evaluateRenaissanceInteractiveBoosts(birdClick.nextState, 1800).ornithopterBoost > 0.9);

  const gearClick = recordRenaissanceParchmentClick(birdClick.nextState, 0.22, 0.68, 1440, 900, 2000, 0);
  assert.equal(gearClick.kind, 'gears');
  assert.ok(evaluateRenaissanceInteractiveBoosts(gearClick.nextState, 2600).gearBoostRad > 1.0);

  const vitClick = recordRenaissanceParchmentClick(gearClick.nextState, 0.5, 0.52, 1440, 900, 3000, 0);
  assert.equal(vitClick.kind, 'vitruvian');
  assert.equal(hasActiveRenaissanceParchmentTransient(vitClick.nextState, 3200), true);
  assert.ok(evaluateRenaissanceInteractiveBoosts(vitClick.nextState, 3200).goldenPulse > 0.7);
});

test('renaissanceParchmentInteraction handles compass overlay toggle, polyhedron cycling, wax seal, and folio stamps', () => {
  let state = createInitialRenaissanceParchmentState();

  // Click Brass Dividers Compass -> toggles full-folio golden-ratio construction overlay
  const compassOn = recordRenaissanceParchmentClick(
    state,
    COMPASS_POS.nx,
    COMPASS_POS.ny,
    1440,
    900,
    1000,
    0,
  );
  assert.equal(compassOn.kind, 'compass');
  assert.equal(compassOn.nextState.goldenOverlayActive, true);
  assert.ok(evaluateRenaissanceInteractiveBoosts(compassOn.nextState, 1100).compassSweep > 0.8);

  // Click 3D Polyhedron -> cycles solid index and triggers rapid spin flourish
  const polyClick = recordRenaissanceParchmentClick(
    compassOn.nextState,
    POLYHEDRON_POS.nx,
    POLYHEDRON_POS.ny,
    1440,
    900,
    2000,
    0,
  );
  assert.equal(polyClick.kind, 'polyhedron');
  assert.equal(polyClick.nextState.polyhedronIndex, 1);
  assert.ok(evaluateRenaissanceInteractiveBoosts(polyClick.nextState, 2400).polyhedronSpinRad > 2.0);

  // Click Crimson Wax Seal -> triggers golden dust stamp burst
  const sealClick = recordRenaissanceParchmentClick(
    polyClick.nextState,
    WAX_SEAL_POS.nx,
    WAX_SEAL_POS.ny,
    1440,
    900,
    3000,
    0,
  );
  assert.equal(sealClick.kind, 'seal');
  assert.ok(evaluateRenaissanceInteractiveBoosts(sealClick.nextState, 3150).sealBurst > 0.8);

  // Click open parchment margin -> stamps sanguigna red-chalk Da Vinci motif
  const stampClick = recordRenaissanceParchmentClick(
    sealClick.nextState,
    0.34,
    0.25,
    1440,
    900,
    4000,
    0,
  );
  assert.equal(stampClick.kind, 'stamp');
  assert.equal(stampClick.nextState.sketchStamps.length, 1);
  assert.equal(stampClick.nextState.sketchStamps[0].kind, 'spiral');
});

test('dragging the Goose-Quill sketches live iron-gall ink strokes and arcs smoothly back to the inkwell', () => {
  let state = createInitialRenaissanceParchmentState();

  const down = beginRenaissancePointerDown(
    state,
    QUILL_REST_POS.nx,
    QUILL_REST_POS.ny,
    1440,
    900,
    1000,
    0,
  );
  assert.equal(down.startedDrag, true);
  assert.equal(down.nextState.draggingQuill, true);
  assert.equal(down.nextState.inkStrokes.length, 1);
  state = down.nextState;

  // Sketch an arc across the vellum (clear of inkwell rim)
  state = updateRenaissanceParchmentPointer(state, 0.72, 0.44, true, 1440, 900, 0, 1060);
  state = updateRenaissanceParchmentPointer(state, 0.65, 0.56, true, 1440, 900, 0, 1120);
  assert.equal(state.inkStrokes[0].points.length, 2);
  assert.equal(evaluateRenaissanceQuillState(state, 1120).mode, 'dragging');

  // Release -> stroke preserved, quill arcs home, immediate trailing click suppressed
  const up = endRenaissancePointerUp(state, 1200);
  assert.equal(up.drewStroke, true);
  assert.equal(up.nextState.draggingQuill, false);
  assert.equal(up.nextState.inkStrokes.length, 1);

  const midReturn = evaluateRenaissanceQuillState(up.nextState, 1200 + QUILL_RETURN_DURATION_MS * 0.5);
  assert.equal(midReturn.mode, 'returning');
  assert.equal(hasActiveRenaissanceParchmentTransient(up.nextState, 1500), true);

  const trailingClick = recordRenaissanceParchmentClick(up.nextState, 0.65, 0.56, 1440, 900, 1260, 0);
  assert.equal(trailingClick.kind, 'ignored');

  const settled = evaluateRenaissanceQuillState(up.nextState, 1200 + QUILL_RETURN_DURATION_MS + 600);
  assert.equal(settled.mode, 'rest');
  assert.equal(settled.nx, QUILL_REST_POS.nx);
});
