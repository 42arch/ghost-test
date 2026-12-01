import test from 'node:test';
import assert from 'node:assert/strict';
import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';
import { evaluateTimeline } from '../timeline/timeline';
import {
  computeThumbnailDimensions,
  flipRgbaRowsVertically,
  getHighlightTimestamp,
  HIGHLIGHT_TIMESTAMPS,
} from './highlightFrames';

test('all 21 highlight timestamps land inside Bar 2 without an active border split', () => {
  assert.equal(HIGHLIGHT_TIMESTAMPS.length, ERAS.length);

  for (let i = 0; i < ERAS.length; i++) {
    const t = getHighlightTimestamp(i);
    const eraStart = INTRO_DURATION + i * ERA_DURATION;
    assert.ok(t >= eraStart + 2.0 && t <= eraStart + 4.0, `Era ${i + 1} highlight ${t}s must be inside Bar 2`);

    const tl = evaluateTimeline(t);
    assert.equal(tl.segmentIndex, i + 1, `Era ${i + 1} highlight should evaluate to segment ${i + 1}`);
    assert.equal(tl.barInEra, 1, `Era ${i + 1} highlight should sit in Bar 2 (index 1)`);
    assert.equal(tl.crossing.active, false, `Era ${i + 1} highlight should not have an active crossing`);
    assert.equal(tl.leftPanelIndex, i);
    assert.equal(tl.seamScreenX, 1);
  }
});

test('computeThumbnailDimensions preserves reasonable stamp aspect', () => {
  const hd = computeThumbnailDimensions(1440, 900, 360);
  assert.equal(hd.width, 360);
  assert.equal(hd.height, 225);

  const wide = computeThumbnailDimensions(1920, 1080, 360);
  assert.equal(wide.width, 360);
  assert.equal(wide.height, 203);
});

test('flipRgbaRowsVertically swaps bottom-up WebGL rows into top-down Canvas2D order', () => {
  const src = new Uint8Array([
    10, 20, 30, 255, 40, 50, 60, 255, // bottom row (y=0 in GL)
    70, 80, 90, 255, 100, 110, 120, 255, // top row (y=1 in GL)
  ]);
  const flipped = flipRgbaRowsVertically(src, 2, 2);
  assert.deepEqual(
    Array.from(flipped),
    [
      70, 80, 90, 255, 100, 110, 120, 255,
      10, 20, 30, 255, 40, 50, 60, 255,
    ],
  );
});
