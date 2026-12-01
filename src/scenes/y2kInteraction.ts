import { clamp } from '../timeline/timeline';

export type Y2kDesktopIconKind = 'computer' | 'journal' | 'folder' | 'paint' | 'trash';

export interface Y2kRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Y2kDesktopIconLayout {
  kind: Y2kDesktopIconKind;
  label: string;
  rect: Y2kRect;
}

export interface Y2kPaintDab {
  /** Normalized 0..1 position inside Paint canvas */
  nx: number;
  ny: number;
  color: string;
  toolIndex: number;
}

export interface Y2kDesktopLayout {
  taskbarY: number;
  taskbarH: number;
  startBtnRect: Y2kRect;
  startMenuRect: Y2kRect;
  startMenuItems: Array<{ id: string; label: string; rect: Y2kRect }>;
  trayRect: Y2kRect;
  icons: Y2kDesktopIconLayout[];
  paintWindowRect: Y2kRect;
  paintCanvasRect: Y2kRect;
  paintTools: Y2kRect[];
  paintSwatches: Array<{ color: string; rect: Y2kRect }>;
  notepadWindowRect: Y2kRect;
  notepadCloseRect: Y2kRect;
}

export const Y2K_PALETTE_SWATCHES: readonly string[] = [
  '#000000', '#808080', '#800000', '#808000', '#008000', '#008080', '#000080', '#800080',
  '#FFFFFF', '#C0C0C0', '#FF0000', '#FFFF00', '#00FF00', '#00FFFF', '#0000FF', '#FF00FF',
];

export const Y2K_TOOL_NAMES: readonly string[] = [
  '任意裁剪',
  '矩形选框',
  '橡皮擦',
  '颜料桶',
  '取色器',
  '放大镜',
  '铅笔',
  '画笔',
  '喷枪',
  '文字',
];

export function computeY2kDesktopLayout(w: number, h: number): Y2kDesktopLayout {
  const taskbarH = 34;
  const taskbarY = h - 144;

  const startBtnRect: Y2kRect = {
    x: 6,
    y: taskbarY + 4,
    w: 72,
    h: taskbarH - 8,
  };

  const menuW = 186;
  const menuH = 184;
  const startMenuRect: Y2kRect = {
    x: 6,
    y: taskbarY - menuH + 2,
    w: menuW,
    h: menuH,
  };

  const menuLabels = [
    { id: 'paint', label: '画图板 (Paint)' },
    { id: 'journal', label: '漫游手账.txt' },
    { id: 'ghost', label: '召唤 Ghost.exe' },
    { id: 'clear-paint', label: '重置画布草图' },
  ];
  const itemX = startMenuRect.x + 28;
  const itemW = menuW - 32;
  const itemH = 38;
  const startMenuItems = menuLabels.map((item, idx) => ({
    ...item,
    rect: {
      x: itemX,
      y: startMenuRect.y + 10 + idx * (itemH + 4),
      w: itemW,
      h: itemH,
    },
  }));

  const trayW = 138;
  const trayRect: Y2kRect = {
    x: w - trayW - 8,
    y: taskbarY + 4,
    w: trayW,
    h: taskbarH - 8,
  };

  const iconX = Math.max(32, w * 0.036);
  const firstIconY = Math.max(130, h * 0.175);
  const availIconSpan = Math.max(240, taskbarY - firstIconY - 22);
  const iconStepY = Math.min(78, Math.floor(availIconSpan / 5));

  const iconSpecs: Array<{ kind: Y2kDesktopIconKind; label: string }> = [
    { kind: 'computer', label: '我的电脑' },
    { kind: 'journal', label: '漫游手账' },
    { kind: 'folder', label: '时代素材' },
    { kind: 'paint', label: '画图板' },
    { kind: 'trash', label: '回收站' },
  ];

  const icons: Y2kDesktopIconLayout[] = iconSpecs.map((spec, idx) => ({
    kind: spec.kind,
    label: spec.label,
    rect: {
      x: iconX - 10,
      y: firstIconY + idx * iconStepY,
      w: 58,
      h: 58,
    },
  }));

  const pw = Math.min(350, Math.max(268, w * 0.258));
  const ph = Math.min(286, Math.max(224, h * 0.345));
  const px = Math.max(iconX + 78, w * 0.135);
  const py = Math.max(142, Math.min(h * 0.23, taskbarY - ph - 26));
  const paintWindowRect: Y2kRect = { x: px, y: py, w: pw, h: ph };

  const toolX = px + 8;
  const toolY = py + 52;
  const paintTools: Y2kRect[] = [];
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 2; c++) {
      paintTools.push({
        x: toolX + c * 22,
        y: toolY + r * 22,
        w: 20,
        h: 20,
      });
    }
  }

  const paintCanvasRect: Y2kRect = {
    x: px + 58,
    y: py + 52,
    w: pw - 68,
    h: ph - 114,
  };

  const palY = py + ph - 52;
  const palStartX = px + 42;
  const paintSwatches = Y2K_PALETTE_SWATCHES.map((color, idx) => {
    const col = idx % 8;
    const row = Math.floor(idx / 8);
    return {
      color,
      rect: {
        x: palStartX + col * 18,
        y: palY + row * 14,
        w: 16,
        h: 12,
      },
    };
  });

  const nw = 258;
  const nh = 136;
  const nx = Math.min(w - nw - 32, Math.max(px + pw + 18, w * 0.4));
  const ny = Math.max(46, Math.min(h * 0.12, py - 18));
  const notepadWindowRect: Y2kRect = { x: nx, y: ny, w: nw, h: nh };
  const notepadCloseRect: Y2kRect = { x: nx + nw - 23, y: ny + 6.5, w: 16, h: 16 };

  return {
    taskbarY,
    taskbarH,
    startBtnRect,
    startMenuRect,
    startMenuItems,
    trayRect,
    icons,
    paintWindowRect,
    paintCanvasRect,
    paintTools,
    paintSwatches,
    notepadWindowRect,
    notepadCloseRect,
  };
}

export function pointInRect(px: number, py: number, rect: Y2kRect): boolean {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

export interface Y2kInteractionState {
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  selectedIcon: Y2kDesktopIconKind | null;
  hoveredIcon: Y2kDesktopIconKind | null;
  startMenuOpen: boolean;
  notepadOpen: boolean;
  selectedToolIndex: number;
  activeColor: string;
  paintDabs: Y2kPaintDab[];
  hoveredCanvasNorm: { nx: number; ny: number } | null;
  modemBurstAtMs: number;
  ghostPingAtMs: number;
  lastClickFeedbackAtMs: number;
}

export const MAX_Y2K_PAINT_DABS = 140;

export function createInitialY2kState(): Y2kInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    selectedIcon: 'paint',
    hoveredIcon: null,
    startMenuOpen: false,
    notepadOpen: false,
    selectedToolIndex: 7, // Paintbrush
    activeColor: '#D4483B',
    paintDabs: [],
    hoveredCanvasNorm: null,
    modemBurstAtMs: -10000,
    ghostPingAtMs: -10000,
    lastClickFeedbackAtMs: -10000,
  };
}

export function updateY2kPointer(
  state: Y2kInteractionState,
  nx: number,
  ny: number,
  active: boolean,
  width: number,
  height: number,
  panelOffsetNormX = 0,
): Y2kInteractionState {
  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  if (!active || width <= 0 || height <= 0) {
    return {
      ...state,
      pointerX: cx,
      pointerY: cy,
      pointerActive: false,
      hoveredIcon: null,
      hoveredCanvasNorm: null,
    };
  }

  const px = (cx - panelOffsetNormX * 0.72) * width;
  const py = cy * height;
  const layout = computeY2kDesktopLayout(width, height);

  let hoveredIcon: Y2kDesktopIconKind | null = null;
  for (const icon of layout.icons) {
    if (pointInRect(px, py, icon.rect)) {
      hoveredIcon = icon.kind;
      break;
    }
  }

  let hoveredCanvasNorm: { nx: number; ny: number } | null = null;
  const cv = layout.paintCanvasRect;
  if (pointInRect(px, py, { x: cv.x + 3, y: cv.y + 3, w: cv.w - 6, h: cv.h - 6 })) {
    hoveredCanvasNorm = {
      nx: clamp((px - cv.x) / cv.w, 0, 1),
      ny: clamp((py - cv.y) / cv.h, 0, 1),
    };
  }

  return {
    ...state,
    pointerX: cx,
    pointerY: cy,
    pointerActive: true,
    hoveredIcon,
    hoveredCanvasNorm,
  };
}

export type Y2kClickActionKind =
  | 'start-toggle'
  | 'start-menu-action'
  | 'icon-select'
  | 'tool-select'
  | 'swatch-select'
  | 'paint-dab'
  | 'tray-ping'
  | 'dismiss-menu'
  | 'ignored';

export function recordY2kClick(
  state: Y2kInteractionState,
  nx: number,
  ny: number,
  width: number,
  height: number,
  nowMs: number,
  panelOffsetNormX = 0,
): { nextState: Y2kInteractionState; kind: Y2kClickActionKind } {
  if (width <= 0 || height <= 0) {
    return { nextState: state, kind: 'ignored' };
  }

  const cx = clamp(nx, 0, 1);
  const cy = clamp(ny, 0, 1);
  const px = (cx - panelOffsetNormX * 0.72) * width;
  const py = cy * height;
  const layout = computeY2kDesktopLayout(width, height);

  // 1. Start button toggle
  if (pointInRect(px, py, layout.startBtnRect)) {
    return {
      nextState: {
        ...state,
        startMenuOpen: !state.startMenuOpen,
        lastClickFeedbackAtMs: nowMs,
      },
      kind: 'start-toggle',
    };
  }

  // 2. Open Start Menu item selection
  if (state.startMenuOpen) {
    for (const item of layout.startMenuItems) {
      if (pointInRect(px, py, item.rect)) {
        if (item.id === 'journal') {
          return {
            nextState: {
              ...state,
              startMenuOpen: false,
              notepadOpen: !state.notepadOpen,
              selectedIcon: 'journal',
              lastClickFeedbackAtMs: nowMs,
            },
            kind: 'start-menu-action',
          };
        }
        if (item.id === 'clear-paint') {
          return {
            nextState: {
              ...state,
              startMenuOpen: false,
              paintDabs: [],
              selectedIcon: 'paint',
              lastClickFeedbackAtMs: nowMs,
            },
            kind: 'start-menu-action',
          };
        }
        if (item.id === 'ghost') {
          return {
            nextState: {
              ...state,
              startMenuOpen: false,
              ghostPingAtMs: nowMs,
              lastClickFeedbackAtMs: nowMs,
            },
            kind: 'start-menu-action',
          };
        }
        return {
          nextState: {
            ...state,
            startMenuOpen: false,
            selectedIcon: 'paint',
            lastClickFeedbackAtMs: nowMs,
          },
          kind: 'start-menu-action',
        };
      }
    }

    if (!pointInRect(px, py, layout.startMenuRect)) {
      return {
        nextState: {
          ...state,
          startMenuOpen: false,
        },
        kind: 'dismiss-menu',
      };
    }
    return { nextState: state, kind: 'ignored' };
  }

  // 3. System Tray click (modem activity & clock ping)
  if (pointInRect(px, py, layout.trayRect)) {
    return {
      nextState: {
        ...state,
        modemBurstAtMs: nowMs,
        lastClickFeedbackAtMs: nowMs,
      },
      kind: 'tray-ping',
    };
  }

  // 3.5. Close button on optional Notepad window
  if (state.notepadOpen && pointInRect(px, py, layout.notepadCloseRect)) {
    return {
      nextState: {
        ...state,
        notepadOpen: false,
        lastClickFeedbackAtMs: nowMs,
      },
      kind: 'icon-select',
    };
  }

  // 4. Desktop Icon click (selects icon; clicking 'journal' toggles mini notepad)
  for (const icon of layout.icons) {
    if (pointInRect(px, py, icon.rect)) {
      const toggleNote = icon.kind === 'journal' && state.selectedIcon === 'journal';
      return {
        nextState: {
          ...state,
          selectedIcon: icon.kind,
          notepadOpen: toggleNote ? !state.notepadOpen : state.notepadOpen,
          lastClickFeedbackAtMs: nowMs,
        },
        kind: 'icon-select',
      };
    }
  }

  // 5. Paint Tool Button click
  for (let i = 0; i < layout.paintTools.length; i++) {
    if (pointInRect(px, py, layout.paintTools[i])) {
      return {
        nextState: {
          ...state,
          selectedToolIndex: i,
          lastClickFeedbackAtMs: nowMs,
        },
        kind: 'tool-select',
      };
    }
  }

  // 6. Paint Color Swatch click
  for (const sw of layout.paintSwatches) {
    if (pointInRect(px, py, sw.rect)) {
      return {
        nextState: {
          ...state,
          activeColor: sw.color,
          lastClickFeedbackAtMs: nowMs,
        },
        kind: 'swatch-select',
      };
    }
  }

  // 7. Paint Canvas click -> drop a crisp pixel dab/spray/eraser stroke!
  const cv = layout.paintCanvasRect;
  if (pointInRect(px, py, { x: cv.x + 3, y: cv.y + 3, w: cv.w - 6, h: cv.h - 6 })) {
    const dab: Y2kPaintDab = {
      nx: clamp((px - cv.x) / cv.w, 0.03, 0.97),
      ny: clamp((py - cv.y) / cv.h, 0.04, 0.96),
      color: state.selectedToolIndex === 2 ? '#FFFFFF' : state.activeColor,
      toolIndex: state.selectedToolIndex,
    };
    const nextDabs = [...state.paintDabs, dab];
    if (nextDabs.length > MAX_Y2K_PAINT_DABS) {
      nextDabs.splice(0, nextDabs.length - MAX_Y2K_PAINT_DABS);
    }
    return {
      nextState: {
        ...state,
        paintDabs: nextDabs,
        hoveredCanvasNorm: { nx: dab.nx, ny: dab.ny },
        lastClickFeedbackAtMs: nowMs,
      },
      kind: 'paint-dab',
    };
  }

  return { nextState: state, kind: 'ignored' };
}

export function hasActiveY2kTransient(
  state: Y2kInteractionState,
  nowMs: number,
  windowMs = 900,
): boolean {
  const checks = [state.modemBurstAtMs, state.ghostPingAtMs, state.lastClickFeedbackAtMs];
  return checks.some((ts) => ts >= 0 && nowMs >= ts && nowMs - ts < windowMs);
}
