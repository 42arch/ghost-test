import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeY2kDesktopLayout,
  createInitialY2kState,
  hasActiveY2kTransient,
  MAX_Y2K_PAINT_DABS,
  recordY2kClick,
  updateY2kPointer,
} from './y2kInteraction';

test('Y2K desktop layout keeps icons, Paint window, and taskbar separated without overlaps', () => {
  const layout = computeY2kDesktopLayout(1440, 900);
  assert.equal(layout.icons.length, 5);
  assert.equal(layout.paintTools.length, 10);
  assert.equal(layout.paintSwatches.length, 16);

  const lastIcon = layout.icons[layout.icons.length - 1];
  assert.ok(lastIcon.rect.y + lastIcon.rect.h < layout.taskbarY, 'Icons stay above taskbar');
  assert.ok(
    layout.paintWindowRect.x > lastIcon.rect.x + lastIcon.rect.w,
    'Paint window clears desktop icons horizontally',
  );
  assert.ok(
    layout.paintWindowRect.y + layout.paintWindowRect.h < layout.taskbarY,
    'Paint window sits cleanly above taskbar',
  );
  assert.ok(layout.paintWindowRect.y >= 130, 'Paint window stays below top-left stamp card');
});

test('Y2K interactive clicks toggle Start menu, switch Paint tools/colors, and paint pixel dabs', () => {
  const w = 1440;
  const h = 900;
  const layout = computeY2kDesktopLayout(w, h);
  let state = createInitialY2kState();

  // 1. Click Start button -> opens Start menu
  const startCx = (layout.startBtnRect.x + layout.startBtnRect.w * 0.5) / w;
  const startCy = (layout.startBtnRect.y + layout.startBtnRect.h * 0.5) / h;
  const openRes = recordY2kClick(state, startCx, startCy, w, h, 1000);
  assert.equal(openRes.kind, 'start-toggle');
  assert.equal(openRes.nextState.startMenuOpen, true);
  state = openRes.nextState;

  // 2. Click Start menu item 'journal' -> toggles mini notepad & closes Start menu
  const journalItem = layout.startMenuItems.find((m) => m.id === 'journal')!;
  const noteRes = recordY2kClick(
    state,
    (journalItem.rect.x + 20) / w,
    (journalItem.rect.y + 12) / h,
    w,
    h,
    1200,
  );
  assert.equal(noteRes.kind, 'start-menu-action');
  assert.equal(noteRes.nextState.startMenuOpen, false);
  assert.equal(noteRes.nextState.notepadOpen, true);
  state = noteRes.nextState;

  // 3. Select Spray tool (index 8) and Cyan swatch (#00FFFF)
  const sprayTool = layout.paintTools[8];
  const toolRes = recordY2kClick(
    state,
    (sprayTool.x + 10) / w,
    (sprayTool.y + 10) / h,
    w,
    h,
    1400,
  );
  assert.equal(toolRes.kind, 'tool-select');
  assert.equal(toolRes.nextState.selectedToolIndex, 8);
  state = toolRes.nextState;

  const cyanSwatch = layout.paintSwatches.find((s) => s.color === '#00FFFF')!;
  const swatchRes = recordY2kClick(
    state,
    (cyanSwatch.rect.x + 8) / w,
    (cyanSwatch.rect.y + 6) / h,
    w,
    h,
    1500,
  );
  assert.equal(swatchRes.kind, 'swatch-select');
  assert.equal(swatchRes.nextState.activeColor, '#00FFFF');
  state = swatchRes.nextState;

  // 4. Paint a dab inside Paint canvas
  const cv = layout.paintCanvasRect;
  const dabRes = recordY2kClick(
    state,
    (cv.x + cv.w * 0.5) / w,
    (cv.y + cv.h * 0.5) / h,
    w,
    h,
    1600,
  );
  assert.equal(dabRes.kind, 'paint-dab');
  assert.equal(dabRes.nextState.paintDabs.length, 1);
  assert.equal(dabRes.nextState.paintDabs[0].color, '#00FFFF');
  assert.equal(dabRes.nextState.paintDabs[0].toolIndex, 8);
  assert.equal(hasActiveY2kTransient(dabRes.nextState, 1750), true);
  assert.equal(hasActiveY2kTransient(dabRes.nextState, 3200), false);

  // 5. Pointer hover inside Paint canvas tracks normalized coordinates
  const hovered = updateY2kPointer(
    dabRes.nextState,
    (cv.x + cv.w * 0.25) / w,
    (cv.y + cv.h * 0.75) / h,
    true,
    w,
    h,
  );
  assert.ok(hovered.hoveredCanvasNorm);
  assert.ok(Math.abs(hovered.hoveredCanvasNorm!.nx - 0.25) < 0.02);

  // 6. Cap paint dabs cleanly
  let capped = hovered;
  for (let i = 0; i < MAX_Y2K_PAINT_DABS + 12; i++) {
    capped = recordY2kClick(
      capped,
      (cv.x + cv.w * 0.4) / w,
      (cv.y + cv.h * 0.4) / h,
      w,
      h,
      2000 + i,
    ).nextState;
  }
  assert.equal(capped.paintDabs.length, MAX_Y2K_PAINT_DABS);
});
