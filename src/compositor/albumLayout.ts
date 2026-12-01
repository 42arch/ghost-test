export const ALBUM_GRID_COLS = 3;
export const ALBUM_GRID_ROWS = 4;
export const ALBUM_CARDS_PER_PAGE = ALBUM_GRID_COLS * ALBUM_GRID_ROWS; // 12
export const ALBUM_SPREAD_PAGES = 2;

export interface AlbumSpreadPages<T> {
  readonly leftItems: readonly T[];
  readonly rightItems: readonly T[];
  readonly leftEmptySlots: number;
  readonly rightEmptySlots: number;
}

export function splitAlbumSpread<T>(items: readonly T[]): AlbumSpreadPages<T> {
  const leftItems = items.slice(0, ALBUM_CARDS_PER_PAGE);
  const rightItems = items.slice(ALBUM_CARDS_PER_PAGE, ALBUM_CARDS_PER_PAGE * 2);
  return {
    leftItems,
    rightItems,
    leftEmptySlots: Math.max(0, ALBUM_CARDS_PER_PAGE - leftItems.length),
    rightEmptySlots: Math.max(0, ALBUM_CARDS_PER_PAGE - rightItems.length),
  };
}

export function computeOutroZoomTarget(
  side: 'left' | 'right',
  slotIndexOnPage: number,
): { translateX: number; translateY: number; targetScale: number } {
  const col = slotIndexOnPage % ALBUM_GRID_COLS;
  const row = Math.floor(slotIndexOnPage / ALBUM_GRID_COLS);

  const pageCenterX = side === 'left' ? -0.245 : 0.245;
  const localNormX = (col + 0.5) / ALBUM_GRID_COLS - 0.5;
  const spreadNormX = pageCenterX + localNormX * 0.455;

  const localNormY = (row + 0.5) / ALBUM_GRID_ROWS - 0.5;
  const spreadNormY = 0.03 + localNormY * 0.86;

  return {
    translateX: -(spreadNormX * 100),
    translateY: -(spreadNormY * 100),
    targetScale: 2.25,
  };
}
