import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALBUM_CARDS_PER_PAGE,
  ALBUM_GRID_COLS,
  ALBUM_GRID_ROWS,
  ALBUM_SPREAD_PAGES,
  computeOutroZoomTarget,
  splitAlbumSpread,
} from './albumLayout';

test('album spread uses 2 pages with 3 columns by 4 rows (12 cards per page)', () => {
  assert.equal(ALBUM_SPREAD_PAGES, 2);
  assert.equal(ALBUM_GRID_COLS, 3);
  assert.equal(ALBUM_GRID_ROWS, 4);
  assert.equal(ALBUM_CARDS_PER_PAGE, 12);

  const items22 = Array.from({ length: 22 }, (_, i) => i + 1);
  const spread22 = splitAlbumSpread(items22);
  assert.equal(spread22.leftItems.length, 12);
  assert.equal(spread22.leftEmptySlots, 0);
  assert.equal(spread22.rightItems.length, 10);
  assert.equal(spread22.rightEmptySlots, 2);
  assert.equal(spread22.leftItems[0], 1);
  assert.equal(spread22.leftItems[11], 12);
  assert.equal(spread22.rightItems[0], 13);
  assert.equal(spread22.rightItems[9], 22);

  const items21 = Array.from({ length: 21 }, (_, i) => i + 1);
  const spread21 = splitAlbumSpread(items21);
  assert.equal(spread21.leftItems.length, 12);
  assert.equal(spread21.rightItems.length, 9);
  assert.equal(spread21.rightEmptySlots, 3);
});

test('Outro zoom target centers blank card slot 9 (right page, col 0, row 3) cleanly', () => {
  const target = computeOutroZoomTarget('right', 9);
  assert.ok(target.translateX < -5 && target.translateX > -15);
  assert.ok(target.translateY < -30 && target.translateY > -42);
  assert.ok(target.targetScale >= 2.0 && target.targetScale <= 2.5);
});
