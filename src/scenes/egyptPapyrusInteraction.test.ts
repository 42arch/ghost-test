import test from 'node:test';
import assert from 'node:assert/strict';
import {
  beginEgyptPapyrusPointerDown,
  createInitialEgyptPapyrusState,
  endEgyptPapyrusPointerUp,
  evaluateEgyptInteractiveBoosts,
  evaluateEgyptPapyrusChoreography,
  evaluateEgyptScepterState,
  hasActiveEgyptPapyrusTransient,
  recordEgyptPapyrusClick,
  RITUAL_CENTER_POS,
  RITUAL_DURATION_MS,
  SCEPTER_REST_POS,
  SCEPTER_RETURN_DURATION_MS,
  updateEgyptPapyrusPointer,
} from './egyptPapyrusInteraction';

test('evaluateEgyptPapyrusChoreography steals Pharaoh Nemes in Bar 1->2, poses in Bar 2, and returns it before exit', () => {
  // Bar 1: Nemes starts seated calmly on Pharaoh
  const bar1 = evaluateEgyptPapyrusChoreography(0.8);
  assert.equal(bar1.headdressPhase, 'on-pharaoh');
  assert.equal(bar1.headdressOnGhost, 0);
  assert.equal(bar1.pharaohBaldAmount, 0);
  assert.equal(bar1.egyptPoseAmount, 0);

  // Snatch transition (1.50..2.12s): Nemes flies off Pharaoh toward Ghost
  const snatching = evaluateEgyptPapyrusChoreography(1.82);
  assert.equal(snatching.headdressPhase, 'snatching');
  assert.ok(snatching.snatchT > 0.3 && snatching.snatchT < 0.75);
  assert.ok(snatching.pharaohBaldAmount > 0.9, 'Pharaoh becomes bald as headdress lifts');

  // Just caught Nemes (2.20s): Ghost wears headdress briefly with normal cute eyes before striking pose
  const justCaught = evaluateEgyptPapyrusChoreography(2.2);
  assert.equal(justCaught.headdressPhase, 'on-ghost');
  assert.equal(justCaught.headdressOnGhost, 1);
  assert.equal(justCaught.egyptPoseAmount, 0);

  // Bar 2 Peak (3.1s): Ghost wears Nemes + strikes Egyptian pose + proportion box + attendants surprised
  const bar2Peak = evaluateEgyptPapyrusChoreography(3.1);
  assert.equal(bar2Peak.headdressPhase, 'on-ghost');
  assert.equal(bar2Peak.headdressOnGhost, 1);
  assert.equal(bar2Peak.pharaohBaldAmount, 1);
  assert.ok(bar2Peak.egyptPoseAmount > 0.95);
  assert.ok(bar2Peak.proportionBoxOpacity > 0.95);
  assert.ok(bar2Peak.surpriseAmount > 0.95);

  // Polite return flight (4.12..4.90s): Nemes arcs back to Pharaoh
  const returning = evaluateEgyptPapyrusChoreography(4.5);
  assert.equal(returning.headdressPhase, 'returning');
  assert.ok(returning.returnT > 0.3 && returning.returnT < 0.75);
  assert.equal(returning.egyptPoseAmount, 0);

  // Settled back on Pharaoh before crossing into Era 04
  const returned = evaluateEgyptPapyrusChoreography(5.35);
  assert.equal(returned.headdressPhase, 'returned');
  assert.equal(returned.headdressOnGhost, 0);
  assert.equal(returned.pharaohBaldAmount, 0);
  assert.equal(returned.egyptPoseAmount, 0);
  assert.equal(returned.surpriseAmount, 0);
});

test('egyptPapyrusInteraction routes pharaoh, cartouche, attendant, and wall stamp clicks', () => {
  let state = createInitialEgyptPapyrusState();

  // Hover & click Pharaoh statue
  state = updateEgyptPapyrusPointer(state, 0.365, 0.62, true, 1440, 900, 0, 0);
  assert.equal(state.hoveredTarget, 'pharaoh');

  const pharaohClick = recordEgyptPapyrusClick(state, 0.365, 0.62, 1440, 900, 1000, 0);
  assert.equal(pharaohClick.kind, 'pharaoh');
  assert.equal(hasActiveEgyptPapyrusTransient(pharaohClick.nextState, 1200), true);
  assert.ok(evaluateEgyptInteractiveBoosts(pharaohClick.nextState, 1200).pharaohReaction > 0.7);

  // Click Royal Cartouche ("小幽灵到此一游")
  const cartoucheClick = recordEgyptPapyrusClick(
    pharaohClick.nextState,
    0.445,
    0.24,
    1440,
    900,
    2000,
    0,
  );
  assert.equal(cartoucheClick.kind, 'cartouche');
  assert.ok(evaluateEgyptInteractiveBoosts(cartoucheClick.nextState, 2100).cartoucheGlow > 0.8);

  // Click right attendant
  const attendantClick = recordEgyptPapyrusClick(
    cartoucheClick.nextState,
    0.7,
    0.66,
    1440,
    900,
    2600,
    0,
  );
  assert.equal(attendantClick.kind, 'attendant');
  assert.ok(evaluateEgyptInteractiveBoosts(attendantClick.nextState, 2700).attendantWave > 0.8);

  // Click open papyrus wall to stamp a hieroglyph
  const stampClick = recordEgyptPapyrusClick(
    attendantClick.nextState,
    0.58,
    0.44,
    1440,
    900,
    3000,
    0,
  );
  assert.equal(stampClick.kind, 'stamp');
  assert.equal(stampClick.nextState.glyphStamps.length, 1);
  assert.equal(stampClick.nextState.glyphStamps[0].kind, 'ankh');
});

test('dragging Pharaoh Was-Scepter to center triggers Solar Ritual and automatically returns scepter to stand', () => {
  let state = createInitialEgyptPapyrusState();

  // 1. Hover over resting Was-Scepter
  state = updateEgyptPapyrusPointer(
    state,
    SCEPTER_REST_POS.nx,
    SCEPTER_REST_POS.ny,
    true,
    1440,
    900,
    0,
    1000,
  );
  assert.equal(state.hoveredTarget, 'scepter');

  // 2. Grab scepter on pointerDown
  const down = beginEgyptPapyrusPointerDown(
    state,
    SCEPTER_REST_POS.nx,
    SCEPTER_REST_POS.ny,
    1440,
    900,
    1000,
    0,
  );
  assert.equal(down.startedDrag, true);
  assert.equal(down.nextState.draggingScepter, true);

  // 3. Drag scepter to screen center ritual altar
  const dragged = updateEgyptPapyrusPointer(
    down.nextState,
    RITUAL_CENTER_POS.nx,
    RITUAL_CENTER_POS.ny,
    true,
    1440,
    900,
    0,
    1200,
  );
  const midDragEval = evaluateEgyptScepterState(dragged, 1200);
  assert.equal(midDragEval.mode, 'dragging');
  assert.equal(midDragEval.inDropZone, true);
  assert.equal(midDragEval.ghostAssistBlend, 1);

  // 4. Drop scepter at center -> launches special Solar Ritual
  const releaseTime = 1500;
  const up = endEgyptPapyrusPointerUp(dragged, releaseTime);
  assert.equal(up.triggeredRitual, true);
  assert.equal(up.nextState.draggingScepter, false);
  assert.equal(up.nextState.scepterRitualAtMs, releaseTime);

  // Trailing click right after drag release must be suppressed (no stray stamp)
  const strayClick = recordEgyptPapyrusClick(
    up.nextState,
    RITUAL_CENTER_POS.nx,
    RITUAL_CENTER_POS.ny,
    1440,
    900,
    releaseTime + 40,
    0,
  );
  assert.equal(strayClick.kind, 'ignored');

  // 5. Mid-ritual peak (releaseTime + 1200ms)
  const ritualPeak = evaluateEgyptScepterState(up.nextState, releaseTime + 1200);
  assert.equal(ritualPeak.mode, 'ritual');
  assert.ok(ritualPeak.ritualIntensity > 0.95, 'expected full ritual intensity at midpoint');
  assert.ok(Math.abs(ritualPeak.nx - RITUAL_CENTER_POS.nx) < 0.01);
  assert.equal(hasActiveEgyptPapyrusTransient(up.nextState, releaseTime + 1200), true);

  // 6. Automatic golden arc return right after ritual completes
  const returningEval = evaluateEgyptScepterState(
    up.nextState,
    releaseTime + RITUAL_DURATION_MS + SCEPTER_RETURN_DURATION_MS * 0.5,
  );
  assert.equal(returningEval.mode, 'returning');
  assert.ok(returningEval.ny < RITUAL_CENTER_POS.ny, 'expected upward arc lift during auto-return');

  // 7. Restored cleanly back to resting stand beside Pharaoh
  const restoredEval = evaluateEgyptScepterState(
    up.nextState,
    releaseTime + RITUAL_DURATION_MS + SCEPTER_RETURN_DURATION_MS + 700,
  );
  assert.equal(restoredEval.mode, 'rest');
  assert.equal(restoredEval.nx, SCEPTER_REST_POS.nx);
  assert.equal(restoredEval.ny, SCEPTER_REST_POS.ny);
  assert.equal(
    hasActiveEgyptPapyrusTransient(
      up.nextState,
      releaseTime + RITUAL_DURATION_MS + SCEPTER_RETURN_DURATION_MS + 700,
    ),
    false,
  );
});

test('dropping Pharaoh Was-Scepter outside center smoothly snaps it back without triggering ritual', () => {
  const init = createInitialEgyptPapyrusState();
  const down = beginEgyptPapyrusPointerDown(
    init,
    SCEPTER_REST_POS.nx,
    SCEPTER_REST_POS.ny,
    1440,
    900,
    1000,
    0,
  );
  const draggedOffCenter = updateEgyptPapyrusPointer(
    down.nextState,
    0.22,
    0.3,
    true,
    1440,
    900,
    0,
    1150,
  );
  const up = endEgyptPapyrusPointerUp(draggedOffCenter, 1200);
  assert.equal(up.triggeredRitual, false);
  assert.equal(up.nextState.scepterRitualAtMs, null);
  assert.equal(up.nextState.scepterReturnAtMs, 1200);

  const midSnap = evaluateEgyptScepterState(up.nextState, 1450);
  assert.equal(midSnap.mode, 'returning');

  const settled = evaluateEgyptScepterState(up.nextState, 1900);
  assert.equal(settled.mode, 'rest');
  assert.equal(settled.nx, SCEPTER_REST_POS.nx);
});
