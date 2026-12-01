import { clamp, lerp, smoothstep } from '../timeline/timeline';

export interface JournalVideoFragment {
  readonly id: string;
  readonly index: number;
  readonly handle: string;
  readonly title: string;
  readonly caption: string;
  readonly hashtags: string;
  readonly bgmLabel: string;
  readonly baseLikes: number;
  readonly baseComments: number;
  readonly baseBookmarks: number;
  readonly palette: {
    readonly top: string;
    readonly mid: string;
    readonly bot: string;
    readonly accent: string;
    readonly secondary: string;
    readonly glow: string;
  };
  readonly danmaku: readonly string[];
}

export const JOURNAL_VIDEO_FRAGMENTS: readonly JournalVideoFragment[] = [
  {
    id: 'konbini-midnight',
    index: 0,
    handle: '@midnight.table',
    title: '深夜街角关东煮摊',
    caption: '零点零五分路过暖灯小摊，白萝卜和竹轮在热汤里咕嘟冒着白气',
    hashtags: '#深夜食堂 #暖灯街角01 #手账碎片',
    bgmLabel: '原声 · 细雨屋檐与热汤咕嘟声',
    baseLikes: 12840,
    baseComments: 1024,
    baseBookmarks: 3420,
    palette: {
      top: '#171C3A',
      mid: '#2E234E',
      bot: '#1A1328',
      accent: '#FFB84D',
      secondary: '#38F2E6',
      glow: 'rgba(255, 184, 77, 0.45)',
    },
    danmaku: [
      '深夜碳水太治愈了！',
      '关东煮热气隔着屏幕闻到了',
      '暖帘晃动的那一下好日系',
      '零点加餐快乐谁懂啊',
      '老板再来一串魔芋丝和萝卜',
      '玻璃窗上的雾气细节绝了',
      '雨夜街角光斑氛围感拉满',
      '看完立刻想去楼下便利店',
    ],
  },
  {
    id: 'polaroid-desk',
    index: 1,
    handle: '@paper.atelier',
    title: '和纸胶带晚霞拍立得',
    caption: '快门三秒显影出橘粉色山脊晚霞，再夹一片干银杏叶进第19页',
    hashtags: '#拍立得手账 #晚霞拼贴02 #桌面时光',
    bgmLabel: '原声 · 快门咔嚓与钢笔沙沙声',
    baseLikes: 24510,
    baseComments: 1860,
    baseBookmarks: 6890,
    palette: {
      top: '#3B252E',
      mid: '#5D3642',
      bot: '#291720',
      accent: '#FF6B8B',
      secondary: '#FFE29A',
      glow: 'rgba(255, 107, 139, 0.42)',
    },
    danmaku: [
      '这个和纸胶带配色绝了',
      '拍立得显影慢慢变清晰好戳',
      '晚霞山影配新月太温柔啦',
      '银杏叶和黄铜钢笔好有质感',
      '第19页手账排版直接抄作业',
      '求问同款网格桌面垫！',
      '听着笔尖沙沙声一下静下来了',
      '每天留一张废片贴纸真浪漫',
    ],
  },
  {
    id: 'cassette-synth',
    index: 2,
    handle: '@tape.wave',
    title: '复古磁带机霓虹电台',
    caption: '把B面合成器老磁带推进随身听，双声道荧光柱随着120BPM一起跳动',
    hashtags: '#复古磁带 #合成器电台03 #霓虹声波',
    bgmLabel: '原声 · 80s Analog Synth Loop',
    baseLikes: 38900,
    baseComments: 2740,
    baseBookmarks: 9120,
    palette: {
      top: '#0E1B3A',
      mid: '#152E54',
      bot: '#091024',
      accent: '#25F4EE',
      secondary: '#FE2C55',
      glow: 'rgba(37, 244, 238, 0.48)',
    },
    danmaku: [
      '磁带卷轴转动太丝滑了吧',
      '双色霓虹频谱好有内味',
      '前奏一响DNA直接动了！',
      'SIDE A 120BPM 根本停不下来',
      '戴上耳机听低音绝绝子',
      '地平线透视网格梦回80年代',
      '这个鼓点写代码提神神器',
      '已收藏加入深夜歌单循环',
    ],
  },
  {
    id: 'rooftop-lofi',
    index: 3,
    handle: '@moonlight.sketch',
    title: '雨夜天台热茶与速写本',
    caption: '趁阵雨刚歇挂起一串暖黄小彩灯，吹着晚风给城市天际线上色',
    hashtags: '#雨夜天台 #速写片段04 #城市漫游',
    bgmLabel: '原声 · 细雨木吉他夜曲',
    baseLikes: 19320,
    baseComments: 1415,
    baseBookmarks: 5230,
    palette: {
      top: '#122236',
      mid: '#203B54',
      bot: '#0D1724',
      accent: '#7FE6FF',
      secondary: '#FFD07B',
      glow: 'rgba(127, 230, 255, 0.42)',
    },
    danmaku: [
      '雨夜串灯氛围感满分！',
      '热抹茶冒着白气也太惬意了',
      '看着窗外霓虹好想出去散步',
      '速写本被晚风吹起那下绝美',
      '天边那弯月亮好干净啊',
      '这个雨声当作白噪音正好',
      '加班回来被这一条狠狠治愈',
      '城市灯光一点点亮起来真好看',
    ],
  },
  {
    id: 'miniature-studio',
    index: 4,
    handle: '@miniature.shelf',
    title: '微缩街角书店定格片场',
    caption: '在工作台转盘点亮一比十二小书屋，每晚一盏台灯慢慢拍完十二帧故事',
    hashtags: '#微缩模型 #定格片场05 #手工日记',
    bgmLabel: '原声 · 台灯开关咔嗒节奏',
    baseLikes: 31740,
    baseComments: 2290,
    baseBookmarks: 8410,
    palette: {
      top: '#301E1A',
      mid: '#4B2E26',
      bot: '#1D110F',
      accent: '#F5B841',
      secondary: '#FF785A',
      glow: 'rgba(245, 184, 65, 0.45)',
    },
    danmaku: [
      '微缩拱门小书窗太精致了吧！',
      '12帧定格转盘很有片场感',
      '书脊颜色一根一根涂出来的吗',
      '暖黄聚光灯照下来好想住进去',
      '门口小盆栽的细节太可爱了',
      '手艺人真的很有耐心呜呜',
      '条纹遮阳棚一下就有街角味了',
      '求出一期微缩橱窗制作教程！',
    ],
  },
];


export type TiktokHitTarget =
  | 'feed'
  | 'like'
  | 'comment'
  | 'bookmark'
  | 'follow'
  | 'disc'
  | 'next-btn'
  | 'prev-btn'
  | 'tab-foryou'
  | 'tab-following'
  | null;

export interface TiktokFloatingHeart {
  readonly id: number;
  /** Normalized within the 9:16 phone viewport (0..1) */
  readonly u: number;
  readonly v: number;
  readonly createdMs: number;
  readonly rot: number;
  readonly scale: number;
}

export interface TiktokSwipeTransition {
  readonly active: boolean;
  readonly fromOffsetNorm: number;
  readonly toOffsetNorm: number;
  readonly deltaIndex: number; // +1 next (swipe up), -1 prev (swipe down), 0 snap back
  readonly startMs: number;
  readonly durationMs: number;
}

export interface TiktokInteractionState {
  readonly pointerActive: boolean;
  readonly pointerX: number;
  readonly pointerY: number;
  readonly hoveredTarget: TiktokHitTarget;
  /** Active virtual journal fragment index (0..length-1) */
  readonly activeIndex: number;
  /** True once user manually dragged/clicked to take over from auto choreography */
  readonly userControlled: boolean;
  /** Pointer drag tracking inside the vertical video viewport */
  readonly draggingFeed: boolean;
  readonly dragStartNormY: number;
  readonly lastPointerNormY: number;
  readonly lastPointerMs: number;
  /** Vertical offset relative to phone viewport height (-1..+1). Negative = dragging upward to reveal next video. */
  readonly dragOffsetNorm: number;
  /** Instantaneous vertical drag speed (phone-heights / sec; negative = dragging upward). */
  readonly dragVelocity: number;
  /** Active spring/ease transition when releasing drag or clicking next/prev */
  readonly transition: TiktokSwipeTransition | null;
  /** Per-video user engagement toggles */
  readonly likedIndices: readonly number[];
  readonly bookmarkedIndices: readonly number[];
  readonly followedCreator: boolean;
  readonly showDanmaku: boolean;
  readonly discPaused: boolean;
  readonly feedTab: 'foryou' | 'following';
  readonly lastInteractionMs: number;
  readonly lastTapMs: number;
  readonly floatingHearts: readonly TiktokFloatingHeart[];
  readonly nextHeartId: number;
  readonly swipeCount: number;
}

export interface TiktokPhoneRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface TiktokPlaybackSnapshot {
  readonly currentIndex: number;
  readonly incomingIndex: number;
  /** Vertical displacement in [-1, 1] of currentIndex card; <0 means sliding upward to reveal next */
  readonly offsetNorm: number;
  /** 0..1 intensity of vertical directional motion blur */
  readonly motionBlurAmount: number;
  /** -1 for upward drag/swipe (next video), +1 for downward */
  readonly motionBlurDir: number;
  /** 0..1 highlight of ghost finger swipe cue during Bar 2 */
  readonly autoSwipeCue: number;
  /** 0..1 auto double-tap heart burst intensity during Bar 2 */
  readonly autoLikeBurst: number;
  readonly activeHearts: readonly TiktokFloatingHeart[];
}

export function createInitialTiktokState(): TiktokInteractionState {
  return {
    pointerActive: false,
    pointerX: 0.5,
    pointerY: 0.5,
    hoveredTarget: null,
    activeIndex: 0,
    userControlled: false,
    draggingFeed: false,
    dragStartNormY: 0.5,
    lastPointerNormY: 0.5,
    lastPointerMs: 0,
    dragOffsetNorm: 0,
    dragVelocity: 0,
    transition: null,
    likedIndices: [],
    bookmarkedIndices: [],
    followedCreator: false,
    showDanmaku: true,
    discPaused: false,
    feedTab: 'foryou',
    lastInteractionMs: -1e9,
    lastTapMs: -1e9,
    floatingHearts: [],
    nextHeartId: 1,
    swipeCount: 0,
  };
}

export function wrapVideoIndex(idx: number): number {
  const n = JOURNAL_VIDEO_FRAGMENTS.length;
  return ((idx % n) + n) % n;
}

export function getTiktokPhoneRect(w: number, h: number, panelOffsetX = 0): TiktokPhoneRect {
  const safeH = Math.max(240, h);
  const safeW = Math.max(320, w);
  const phoneH = clamp(safeH * 0.72, 220, safeH * 0.75);
  const phoneW = Math.min(safeW * 0.44, phoneH * (9 / 16));
  const actualH = phoneW * (16 / 9);
  const x = safeW * 0.5 + panelOffsetX - phoneW * 0.5;
  const y = safeH * 0.43 - actualH * 0.5;
  return { x, y, w: phoneW, h: actualH };
}

export function hitTestTiktokScene(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
): TiktokHitTarget {
  const px = nx * w;
  const py = ny * h;
  const rect = getTiktokPhoneRect(w, h, panelOffsetX);

  // Quick swipe nav buttons located just to the right of the phone bezel
  const navX = rect.x + rect.w + Math.max(28, rect.w * 0.13);
  const prevY = rect.y + rect.h * 0.43;
  const nextY = rect.y + rect.h * 0.55;
  if (Math.hypot(px - navX, py - prevY) <= 22) {
    return 'prev-btn';
  }
  if (Math.hypot(px - navX, py - nextY) <= 22) {
    return 'next-btn';
  }

  // Must be inside 9:16 phone viewport for internal controls or feed drag
  if (px < rect.x || px > rect.x + rect.w || py < rect.y || py > rect.y + rect.h) {
    return null;
  }

  const u = (px - rect.x) / rect.w;
  const v = (py - rect.y) / rect.h;

  // Top header tabs ("关注 | 推荐")
  if (v >= 0.05 && v <= 0.13) {
    if (u >= 0.28 && u <= 0.49) return 'tab-following';
    if (u > 0.49 && u <= 0.72) return 'tab-foryou';
  }

  // Right-side vertical interaction stack (avatar+, heart, comment, bookmark, disc)
  if (u >= 0.80 && u <= 0.97) {
    if (v >= 0.44 && v <= 0.545) return 'follow';
    if (v > 0.545 && v <= 0.645) return 'like';
    if (v > 0.645 && v <= 0.745) return 'comment';
    if (v > 0.745 && v <= 0.845) return 'bookmark';
    if (v > 0.855 && v <= 0.955) return 'disc';
  }

  return 'feed';
}

/**
 * Settles any completed swipe transition into a resting state.
 */
export function settleTiktokState(state: TiktokInteractionState, nowMs: number): TiktokInteractionState {
  const prunedHearts = state.floatingHearts.filter((ht) => nowMs - ht.createdMs < 950);
  if (!state.transition) {
    return prunedHearts.length === state.floatingHearts.length
      ? state
      : { ...state, floatingHearts: prunedHearts };
  }

  const elapsed = nowMs - state.transition.startMs;
  if (elapsed < state.transition.durationMs) {
    return prunedHearts.length === state.floatingHearts.length
      ? state
      : { ...state, floatingHearts: prunedHearts };
  }

  const nextActive = wrapVideoIndex(state.activeIndex + state.transition.deltaIndex);
  return {
    ...state,
    activeIndex: nextActive,
    dragOffsetNorm: 0,
    dragVelocity: 0,
    transition: null,
    floatingHearts: prunedHearts,
    swipeCount: state.transition.deltaIndex !== 0 ? state.swipeCount + 1 : state.swipeCount,
  };
}

export function updateTiktokPointer(
  state: TiktokInteractionState,
  nx: number,
  ny: number,
  pointerActive: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
  nowMs = Date.now(),
): TiktokInteractionState {
  const settled = settleTiktokState(state, nowMs);
  const rect = getTiktokPhoneRect(w, h, panelOffsetX);
  const hoveredTarget = pointerActive ? hitTestTiktokScene(nx, ny, w, h, panelOffsetX) : null;

  if (!settled.draggingFeed) {
    return {
      ...settled,
      pointerActive,
      pointerX: nx,
      pointerY: ny,
      hoveredTarget,
    };
  }

  const py = ny * h;
  const curNormY = (py - rect.y) / Math.max(1, rect.h);
  const rawDelta = curNormY - settled.dragStartNormY;
  // Slightly rubber-banded drag range [-0.95, 0.95] so adjacent card previews cleanly
  const dragOffsetNorm = clamp(rawDelta, -0.95, 0.95);
  const dtSec = Math.max(0.008, (nowMs - settled.lastPointerMs) / 1000);
  const instVel = (curNormY - settled.lastPointerNormY) / dtSec;
  // Smooth exponential velocity filter
  const dragVelocity = lerp(settled.dragVelocity, clamp(instVel, -6.5, 6.5), 0.55);

  return {
    ...settled,
    pointerActive,
    pointerX: nx,
    pointerY: ny,
    hoveredTarget,
    lastPointerNormY: curNormY,
    lastPointerMs: nowMs,
    dragOffsetNorm,
    dragVelocity,
  };
}

export function beginTiktokPointerDown(
  state: TiktokInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs = Date.now(),
  panelOffsetX = 0,
): { nextState: TiktokInteractionState; startedDrag: boolean } {
  const settled = settleTiktokState(state, nowMs);
  const target = hitTestTiktokScene(nx, ny, w, h, panelOffsetX);
  if (target !== 'feed') {
    return { nextState: settled, startedDrag: false };
  }

  const rect = getTiktokPhoneRect(w, h, panelOffsetX);
  const normY = (ny * h - rect.y) / Math.max(1, rect.h);

  return {
    nextState: {
      ...settled,
      userControlled: true,
      draggingFeed: true,
      dragStartNormY: normY,
      lastPointerNormY: normY,
      lastPointerMs: nowMs,
      dragOffsetNorm: 0,
      dragVelocity: 0,
      transition: null,
      lastInteractionMs: nowMs,
    },
    startedDrag: true,
  };
}

export function endTiktokPointerUp(
  state: TiktokInteractionState,
  nowMs = Date.now(),
): { nextState: TiktokInteractionState; committedSwipe: boolean; deltaIndex: number } {
  if (!state.draggingFeed) {
    return { nextState: state, committedSwipe: false, deltaIndex: 0 };
  }

  const offset = state.dragOffsetNorm;
  const vel = state.dragVelocity;

  // Upward drag (negative offset or negative velocity) switches to NEXT video (+1)
  let deltaIndex = 0;
  let toOffsetNorm = 0;
  if (offset < -0.15 || vel < -0.52) {
    deltaIndex = 1;
    toOffsetNorm = -1.0;
  } else if (offset > 0.15 || vel > 0.52) {
    deltaIndex = -1;
    toOffsetNorm = 1.0;
  }

  // Stationary tap (negligible displacement and velocity): do not create a snap transition so click/double-tap works
  if (deltaIndex === 0 && Math.abs(offset) < 0.015 && Math.abs(vel) < 0.12) {
    return {
      nextState: {
        ...state,
        draggingFeed: false,
        dragOffsetNorm: 0,
        dragVelocity: 0,
        transition: null,
        lastInteractionMs: nowMs,
      },
      committedSwipe: false,
      deltaIndex: 0,
    };
  }

  const remaining = Math.abs(toOffsetNorm - offset);
  const durationMs = deltaIndex !== 0 ? clamp(220 + remaining * 160, 210, 380) : clamp(180 + remaining * 120, 160, 280);

  return {
    nextState: {
      ...state,
      draggingFeed: false,
      transition: {
        active: true,
        fromOffsetNorm: offset,
        toOffsetNorm,
        deltaIndex,
        startMs: nowMs,
        durationMs,
      },
      lastInteractionMs: nowMs,
    },
    committedSwipe: deltaIndex !== 0,
    deltaIndex,
  };
}

export function triggerTiktokSwipe(
  state: TiktokInteractionState,
  deltaIndex: 1 | -1,
  nowMs = Date.now(),
): TiktokInteractionState {
  const settled = settleTiktokState(state, nowMs);
  // If already mid-swipe, commit current first cleanly
  const baseIndex = settled.transition
    ? wrapVideoIndex(settled.activeIndex + settled.transition.deltaIndex)
    : settled.activeIndex;

  return {
    ...settled,
    userControlled: true,
    activeIndex: baseIndex,
    draggingFeed: false,
    dragOffsetNorm: 0,
    dragVelocity: deltaIndex === 1 ? -2.4 : 2.4,
    transition: {
      active: true,
      fromOffsetNorm: 0,
      toOffsetNorm: deltaIndex === 1 ? -1.0 : 1.0,
      deltaIndex,
      startMs: nowMs,
      durationMs: 360,
    },
    lastInteractionMs: nowMs,
  };
}

function addFloatingHeart(
  state: TiktokInteractionState,
  u: number,
  v: number,
  nowMs: number,
  ensureLikedIndex: number | null,
): TiktokInteractionState {
  const likedSet = new Set(state.likedIndices);
  if (ensureLikedIndex !== null) {
    likedSet.add(ensureLikedIndex);
  }
  const heart: TiktokFloatingHeart = {
    id: state.nextHeartId,
    u: clamp(u, 0.1, 0.9),
    v: clamp(v, 0.15, 0.88),
    createdMs: nowMs,
    rot: ((state.nextHeartId * 37) % 30 - 15) * (Math.PI / 180),
    scale: 0.9 + (state.nextHeartId % 3) * 0.16,
  };
  const activeHearts = state.floatingHearts.filter((ht) => nowMs - ht.createdMs < 950);
  return {
    ...state,
    likedIndices: Array.from(likedSet),
    floatingHearts: [...activeHearts.slice(-10), heart],
    nextHeartId: state.nextHeartId + 1,
    lastInteractionMs: nowMs,
  };
}

export function recordTiktokClick(
  state: TiktokInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs = Date.now(),
  panelOffsetX = 0,
): { nextState: TiktokInteractionState; kind: 'swiped' | 'liked' | 'toggled' | 'ignored' } {
  const settled = settleTiktokState(state, nowMs);
  const target = hitTestTiktokScene(nx, ny, w, h, panelOffsetX);
  if (!target) {
    return { nextState: settled, kind: 'ignored' };
  }

  const activeVid = settled.activeIndex;
  const rect = getTiktokPhoneRect(w, h, panelOffsetX);
  const u = (nx * w - rect.x) / Math.max(1, rect.w);
  const v = (ny * h - rect.y) / Math.max(1, rect.h);

  switch (target) {
    case 'next-btn':
      return {
        nextState: triggerTiktokSwipe(settled, 1, nowMs),
        kind: 'swiped',
      };
    case 'prev-btn':
      return {
        nextState: triggerTiktokSwipe(settled, -1, nowMs),
        kind: 'swiped',
      };
    case 'like': {
      const hasLiked = settled.likedIndices.includes(activeVid);
      if (hasLiked) {
        return {
          nextState: {
            ...settled,
            likedIndices: settled.likedIndices.filter((i) => i !== activeVid),
            lastInteractionMs: nowMs,
          },
          kind: 'toggled',
        };
      }
      return {
        nextState: addFloatingHeart(settled, 0.86, 0.58, nowMs, activeVid),
        kind: 'liked',
      };
    }
    case 'bookmark': {
      const has = settled.bookmarkedIndices.includes(activeVid);
      return {
        nextState: {
          ...settled,
          bookmarkedIndices: has
            ? settled.bookmarkedIndices.filter((i) => i !== activeVid)
            : [...settled.bookmarkedIndices, activeVid],
          lastInteractionMs: nowMs,
        },
        kind: 'toggled',
      };
    }
    case 'follow':
      return {
        nextState: {
          ...settled,
          followedCreator: !settled.followedCreator,
          lastInteractionMs: nowMs,
        },
        kind: 'toggled',
      };
    case 'comment':
      return {
        nextState: {
          ...settled,
          showDanmaku: !settled.showDanmaku,
          lastInteractionMs: nowMs,
        },
        kind: 'toggled',
      };
    case 'disc':
      return {
        nextState: {
          ...settled,
          discPaused: !settled.discPaused,
          lastInteractionMs: nowMs,
        },
        kind: 'toggled',
      };
    case 'tab-foryou':
      return {
        nextState: { ...settled, feedTab: 'foryou', lastInteractionMs: nowMs },
        kind: 'toggled',
      };
    case 'tab-following':
      return {
        nextState: { ...settled, feedTab: 'following', lastInteractionMs: nowMs },
        kind: 'toggled',
      };
    case 'feed': {
      // Double-tap anywhere on feed likes & spawns floating heart!
      if (settled.transition || Math.abs(settled.dragOffsetNorm) > 0.03) {
        return { nextState: settled, kind: 'ignored' };
      }
      const isDoubleTap = nowMs - settled.lastTapMs < 360;
      if (isDoubleTap) {
        return {
          nextState: addFloatingHeart({ ...settled, lastTapMs: -1e9 }, u, v, nowMs, activeVid),
          kind: 'liked',
        };
      }
      return {
        nextState: { ...settled, lastTapMs: nowMs },
        kind: 'toggled',
      };
    }
    default:
      return { nextState: settled, kind: 'ignored' };
  }
}

export function hasActiveTiktokTransient(state: TiktokInteractionState, nowMs = Date.now()): boolean {
  if (state.draggingFeed) return true;
  if (state.transition && nowMs - state.transition.startMs < state.transition.durationMs + 40) {
    return true;
  }
  return state.floatingHearts.some((ht) => nowMs - ht.createdMs < 950);
}

/**
 * Computes the combined playback state of the TikTok vertical feed:
 * - Before user takeover (`!state.userControlled`), executes Bar-2 choreography:
 *   ghost double-taps for hearts (~2.15s) then swipes upward (~2.65..3.45s) with
 *   a smooth dynamic vertical motion blur transitioning from Fragment #01 -> Fragment #02!
 * - Once user drags or clicks next/prev, reflects live drag offset, spring snap transition,
 *   and speed/displacement-driven directional vertical motion blur.
 */
export function evaluateTiktokPlaybackState(
  state: TiktokInteractionState,
  eraLocalTime: number,
  nowMs: number,
): TiktokPlaybackSnapshot {
  const lt = clamp(eraLocalTime, 0, 6.0);
  const activeHearts = state.floatingHearts.filter((ht) => nowMs - ht.createdMs < 950);

  // Automatic Bar-2 choreography when user hasn't taken manual control
  if (!state.userControlled && !state.draggingFeed && !state.transition) {
    // Double-tap heart burst around lt = 2.05..2.75
    const autoLikeBurst = clamp(
      smoothstep(1.95, 2.15, lt) * (1 - smoothstep(2.65, 3.0, lt)),
      0,
      1,
    );

    // Ghost upward swipe transition from Fragment #01 -> Fragment #02 during lt = 2.65..3.45s
    const swipeStart = 2.65;
    const swipeEnd = 3.45;
    if (lt < swipeStart) {
      const cue = smoothstep(2.25, 2.65, lt);
      return {
        currentIndex: 0,
        incomingIndex: 1,
        offsetNorm: 0,
        motionBlurAmount: 0,
        motionBlurDir: -1,
        autoSwipeCue: cue,
        autoLikeBurst,
        activeHearts,
      };
    }
    if (lt < swipeEnd) {
      const u = (lt - swipeStart) / (swipeEnd - swipeStart);
      // Cubic ease-in-out with snappy middle velocity -> peaks directional motion blur at u=0.5!
      const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      const bell = Math.sin(u * Math.PI);
      return {
        currentIndex: 0,
        incomingIndex: 1,
        offsetNorm: -eased,
        motionBlurAmount: clamp(Math.pow(bell, 0.82) * 0.95, 0, 1),
        motionBlurDir: -1,
        autoSwipeCue: 1 - smoothstep(0.65, 1.0, u),
        autoLikeBurst,
        activeHearts,
      };
    }
    return {
      currentIndex: 1,
      incomingIndex: 2,
      offsetNorm: 0,
      motionBlurAmount: 0,
      motionBlurDir: -1,
      autoSwipeCue: 0,
      autoLikeBurst: 0,
      activeHearts,
    };
  }

  // Interactive manual drag / spring transition path
  if (state.draggingFeed) {
    const off = state.dragOffsetNorm;
    const dir = off <= 0 ? -1 : 1;
    const incomingIndex = wrapVideoIndex(state.activeIndex + (off <= 0 ? 1 : -1));
    // Blur responds strongly to upward drag speed AND subtle smear while pulling away from rest
    const speedBlur = clamp((Math.abs(state.dragVelocity) - 0.18) / 2.2, 0, 0.95);
    const pullBlur = clamp(Math.abs(off) * 0.42, 0, 0.36);
    const motionBlurAmount = clamp(Math.max(speedBlur, pullBlur), 0, 1);
    return {
      currentIndex: state.activeIndex,
      incomingIndex,
      offsetNorm: off,
      motionBlurAmount,
      motionBlurDir: dir,
      autoSwipeCue: 0,
      autoLikeBurst: 0,
      activeHearts,
    };
  }

  if (state.transition && state.transition.active) {
    const tr = state.transition;
    const u = clamp((nowMs - tr.startMs) / Math.max(1, tr.durationMs), 0, 1);
    // Quintic ease-out for snappy TikTok magnetic snap
    const eased = 1 - Math.pow(1 - u, 4);
    const offsetNorm = lerp(tr.fromOffsetNorm, tr.toOffsetNorm, eased);
    // Derivative proxy for directional motion blur during snap flight
    const velocityBell = Math.sin(u * Math.PI) * (tr.deltaIndex !== 0 ? 1 : 0.45);
    const travelDist = Math.abs(tr.toOffsetNorm - tr.fromOffsetNorm);
    const motionBlurAmount = clamp(velocityBell * (0.42 + travelDist * 0.65), 0, 1);
    const dir = tr.toOffsetNorm <= tr.fromOffsetNorm ? -1 : 1;
    const incomingIndex =
      tr.deltaIndex !== 0
        ? wrapVideoIndex(state.activeIndex + tr.deltaIndex)
        : wrapVideoIndex(state.activeIndex + (offsetNorm <= 0 ? 1 : -1));

    if (u >= 1) {
      const settledIdx = wrapVideoIndex(state.activeIndex + tr.deltaIndex);
      return {
        currentIndex: settledIdx,
        incomingIndex: wrapVideoIndex(settledIdx + 1),
        offsetNorm: 0,
        motionBlurAmount: 0,
        motionBlurDir: -1,
        autoSwipeCue: 0,
        autoLikeBurst: 0,
        activeHearts,
      };
    }

    return {
      currentIndex: state.activeIndex,
      incomingIndex,
      offsetNorm,
      motionBlurAmount,
      motionBlurDir: dir,
      autoSwipeCue: 0,
      autoLikeBurst: 0,
      activeHearts,
    };
  }

  return {
    currentIndex: state.activeIndex,
    incomingIndex: wrapVideoIndex(state.activeIndex + 1),
    offsetNorm: 0,
    motionBlurAmount: 0,
    motionBlurDir: -1,
    autoSwipeCue: 0,
    autoLikeBurst: 0,
    activeHearts,
  };
}
