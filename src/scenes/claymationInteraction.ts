/**
 * Pure choreography & interactive state machine for Era 16: Claymation Stop-Motion Theater (1990s).
 * Keeps stop-motion timing, 12fps clay-boil gag cues, studio lighting gels, clapperboard takes,
 * 35mm camera onion-skinning, sheep puppet reactions, dangling moon pendulum physics,
 * interactive plasticine clay turntable sculpting (drag-to-stretch + figurine cycling),
 * clay color palette switching, and stage clay-prop pinching 100% deterministic & unit-testable.
 */

export type ClaymationTarget =
  | 'ghost'
  | 'clapperboard'
  | 'spotlight'
  | 'camera'
  | 'sheep'
  | 'moon'
  | 'turntable'
  | 'palette'
  | 'stage';

export type ClaymationLightingMode = 'warm' | 'moonlight' | 'sunset' | 'noir';

export type ClaySculptureKind = 'mini-ghost' | 'teapot' | 'cheese' | 'cupcake';

export type ClayPropKind = 'mushroom' | 'flower' | 'star' | 'spiral' | 'heart';

export type ClaySheepExpression = 'smile' | 'surprised' | 'tongue';

export interface ClayColorSwatch {
  id: string;
  label: string;
  base: string;
  highlight: string;
  shadow: string;
}

export const CLAY_COLOR_SWATCHES: readonly ClayColorSwatch[] = [
  { id: 'terracotta', label: '赤陶红', base: '#D85E45', highlight: '#F08C72', shadow: '#8C3020' },
  { id: 'mustard', label: '奶酪黄', base: '#E6B33E', highlight: '#F8D87A', shadow: '#9B6E18' },
  { id: 'sage', label: '苔藓绿', base: '#6BA06B', highlight: '#99C993', shadow: '#3D643E' },
  { id: 'sky', label: '天青蓝', base: '#5A9AC9', highlight: '#8CC4EB', shadow: '#2F5C82' },
  { id: 'cream', label: '奶油白', base: '#F1E6CE', highlight: '#FFF9EC', shadow: '#B3A182' },
  { id: 'plum', label: '浆果紫', base: '#9B66A8', highlight: '#C292CE', shadow: '#5B3466' },
];

export const LIGHTING_CYCLE: readonly ClaymationLightingMode[] = [
  'warm',
  'moonlight',
  'sunset',
  'noir',
];

export const SCULPTURE_CYCLE: readonly ClaySculptureKind[] = [
  'mini-ghost',
  'teapot',
  'cheese',
  'cupcake',
];

export const PROP_CYCLE: readonly ClayPropKind[] = [
  'mushroom',
  'flower',
  'star',
  'spiral',
  'heart',
];

export const SHEEP_EXPRESSION_CYCLE: readonly ClaySheepExpression[] = [
  'smile',
  'surprised',
  'tongue',
];

/** Canonical normalized positions of interactive studio landmarks (w, h coordinates) */
export const CLAPPER_POS = { nx: 0.72, ny: 0.785 } as const;
export const CAMERA_POS = { nx: 0.855, ny: 0.65 } as const;
export const SHEEP_POS = { nx: 0.675, ny: 0.615 } as const;
export const TURNTABLE_POS = { nx: 0.245, ny: 0.665 } as const;
export const COTTAGE_POS = { nx: 0.44, ny: 0.545 } as const;
export const CLOUDS_POS = [
  { nx: 0.21, ny: 0.255, parallax: 0.34, scale: 0.038 },
  { nx: 0.58, ny: 0.215, parallax: 0.38, scale: 0.044 },
  { nx: 0.77, ny: 0.28, parallax: 0.32, scale: 0.032 },
] as const;
export const PALETTE_POS = { nx: 0.385, ny: 0.795 } as const;
export const MOON_POS = { nx: 0.34, ny: 0.245 } as const;
export const SPOTLIGHT_LEFT_POS = { nx: 0.31, ny: 0.115 } as const;
export const SPOTLIGHT_RIGHT_POS = { nx: 0.76, ny: 0.115 } as const;

export const MAX_CLAY_PROPS = 14;
export const CLAP_ANIM_MS = 950;
export const SHUTTER_FLASH_MS = 420;
export const SHEEP_HOP_MS = 1050;
export const MOON_SWING_MS = 2400;
export const SCULPT_SPRING_MS = 1100;
export const GHOST_RETURN_MS = 980;
export const PROP_POP_MS = 460;

/** Real-time soft plasticine deformation vector produced when the Little Ghost touches a clay object */
export interface ClayDeformFeedback {
  /** 0..1 contact compression intensity */
  contactStrength: number;
  /** Volume-conserving horizontal scale multiplier around 1.0 */
  squishX: number;
  /** Volume-conserving vertical scale multiplier around 1.0 */
  squishY: number;
  /** Directional shear/lean pushed away from the Little Ghost (-0.42..0.42) */
  leanX: number;
  /** Unit direction from object center toward the contact dent (-1..1) */
  indentDirX: number;
  indentDirY: number;
}

export interface GhostClayRecoil {
  touchingAny: boolean;
  maxStrength: number;
  squashX: number;
  squashY: number;
  leanX: number;
  indentDirX: number;
  indentDirY: number;
  contactPointNorm: { nx: number; ny: number } | null;
}

export interface GhostClayContactMap {
  turntable: ClayDeformFeedback;
  cottage: ClayDeformFeedback;
  sheep: ClayDeformFeedback;
  moon: ClayDeformFeedback & { pushSwingRad: number };
  clouds: readonly ClayDeformFeedback[];
  props: Readonly<Record<number, ClayDeformFeedback>>;
  ghostRecoil: GhostClayRecoil;
}

export interface PinchedClayProp {
  id: number;
  nx: number;
  ny: number;
  kind: ClayPropKind;
  colorIndex: number;
  rotation: number;
  scale: number;
  createdAtMs: number;
}

export interface ClaymationChoreography {
  /** Quantized 12fps integer frame counter for authentic clay-boil thumbprint shift */
  stopMotionFrame: number;
  /** 0..1 clapperboard top-arm open angle (snaps sharply to 0 at Bar-2 CLAP!) */
  clapperOpen: number;
  /** 0..1 crisp CLAP! impact puff intensity */
  clapImpact: number;
  /** 0..1 warm 35mm camera shutter flash intensity */
  shutterFlash: number;
  /** Ghost plasticine squash/stretch multipliers during Bar-2 stop-motion pose */
  ghostSquashX: number;
  ghostSquashY: number;
  /** 0..1 visibility of tiny sculpted clay beret perched on the ghost during Bar 2 */
  ghostBeretProgress: number;
  /** 0..1 woolly clay sheep hop height */
  sheepHop: number;
  /** 0..1 sheep surprised "BAA!" speech puff visibility */
  sheepBleat: number;
  /** 0..1 cheeky gloved animator fingertip peek at top truss (classic stop-motion blooper!) */
  animatorHandPeek: number;
  /** 0..1 cinema camera reel rotation angle (radians) */
  cameraReelAngle: number;
  /** Gentle ambient brass-rod sway angle for hanging crescent moon (radians) */
  moonAmbientSwing: number;
}

export interface ClaymationInteractionState {
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  hoveredTarget: ClaymationTarget | null;
  hoveredSwatchIndex: number | null;
  /** Increments every time the user snaps the clapperboard */
  takeNumber: number;
  lastClapAtMs: number | null;
  /** Active studio lighting gel mood */
  lightingMode: ClaymationLightingMode;
  /** Authentic stop-motion onion-skinning frame ghosts toggled via the 35mm camera */
  onionSkinEnabled: boolean;
  lastCameraClickAtMs: number | null;
  /** Woolly Clay Sheep puppet state */
  sheepHopAtMs: number | null;
  sheepExpressionIndex: number;
  /** Hanging crescent moon pendulum impulse */
  moonSwingAtMs: number | null;
  moonSwingDir: number;
  /** Interactive turntable clay sculpture */
  sculptureIndex: number;
  draggingSculpture: boolean;
  dragStartX: number;
  dragStartY: number;
  /** Live plasticine stretch offset (-1..1 horizontal bend, -0.55..0.85 vertical stretch) */
  sculptStretchX: number;
  sculptStretchY: number;
  /** Released stretch snapshot for elastic plasticine spring-back */
  releaseStretchX: number;
  releaseStretchY: number;
  sculptReleasedAtMs: number | null;
  /** Interactive dragging of the Little Ghost to touch & squish clay objects live */
  draggingGhost: boolean;
  ghostDragStartX: number;
  ghostDragStartY: number;
  ghostOffsetX: number;
  ghostOffsetY: number;
  releaseGhostOffsetX: number;
  releaseGhostOffsetY: number;
  ghostReleasedAtMs: number | null;
  /** Active plasticine color swatch index (0..5) */
  activeColorIndex: number;
  /** User-pinched miniature plasticine clay props stuck onto the diorama */
  props: readonly PinchedClayProp[];
  nextPropId: number;
}

export interface ClaymationInteractiveBoosts {
  clapBurst: number;
  clapArmClosed: number;
  shutterFlash: number;
  sheepHopBoost: number;
  sheepBleatBoost: number;
  moonPendulumRad: number;
  sculptStretchX: number;
  sculptStretchY: number;
  sculptWobble: number;
  cameraSpinBoost: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic Bar-2 autonomous stop-motion choreography (12fps quantized `eraLocalTime` 0..6s).
 */
export function evaluateClaymationChoreography(eraLocalTime: number): ClaymationChoreography {
  const t = clamp(eraLocalTime, 0, 6);
  const stopMotionFrame = Math.floor(t * 12 + 1e-4);

  // Clapperboard opens expectantly (1.65..2.22s), snaps sharply shut at t=2.28s (CLAP!)
  let clapperOpen = 0.08;
  let clapImpact = 0;
  if (t >= 1.65 && t < 2.25) {
    clapperOpen = 0.08 + smoothstep(1.65, 2.15, t) * 0.88;
  } else if (t >= 2.25 && t < 2.65) {
    clapperOpen = Math.max(0, (1 - (t - 2.25) / 0.1) * 0.96);
    clapImpact = Math.max(0, 1 - (t - 2.28) / 0.36);
  } else if (t >= 2.65 && t < 3.95) {
    clapperOpen = 0.04;
  }

  // Camera shutter flashes right after CLAP! (t=2.42s) and during peak pose (t=3.35s)
  const flash1 = t >= 2.34 && t <= 2.66 ? Math.sin(((t - 2.34) / 0.32) * Math.PI) : 0;
  const flash2 = t >= 3.28 && t <= 3.58 ? Math.sin(((t - 3.28) / 0.3) * Math.PI) : 0;
  const shutterFlash = Math.max(flash1, flash2);

  // Little Ghost classic plasticine squash-and-stretch gag right after CLAP! (2.35..3.85s)
  let ghostSquashX = 1.0;
  let ghostSquashY = 1.0;
  if (t >= 2.35 && t <= 3.75) {
    const u = (t - 2.35) / 1.4;
    if (u < 0.28) {
      // Squishes wide like fresh modeling clay
      const sq = Math.sin((u / 0.28) * Math.PI * 0.5);
      ghostSquashX = 1 + sq * 0.34;
      ghostSquashY = 1 - sq * 0.28;
    } else if (u < 0.64) {
      // Pops up bouncy & tall with a clay beret!
      const pop = Math.sin(((u - 0.28) / 0.36) * Math.PI);
      ghostSquashX = 1 - pop * 0.18;
      ghostSquashY = 1 + pop * 0.24;
    } else {
      // Damped clay settle wobble
      const decay = 1 - (u - 0.64) / 0.36;
      const osc = Math.sin((u - 0.64) * Math.PI * 5) * decay * 0.09;
      ghostSquashX = 1 + osc;
      ghostSquashY = 1 - osc;
    }
  }

  // Sculpted clay beret pops onto the ghost from 2.62..4.45s
  const beretIn = smoothstep(2.58, 2.86, t);
  const beretOut = 1 - smoothstep(4.25, 4.65, t);
  const ghostBeretProgress = clamp(beretIn * beretOut, 0, 1);

  // Woolly Clay Sheep hops excitedly in Bar 2 (2.65..3.55s) and bleats "BAA!"
  let sheepHop = 0;
  let sheepBleat = 0;
  if (t >= 2.65 && t <= 3.55) {
    const u = (t - 2.65) / 0.9;
    sheepHop = Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u * 0.35);
    sheepBleat = Math.sin(clamp((u - 0.1) / 0.85, 0, 1) * Math.PI);
  }

  // Classic stop-motion blooper Easter egg: animator's gloved hand briefly peeks from top-left truss (3.55..4.15s)
  let animatorHandPeek = 0;
  if (t >= 3.52 && t <= 4.18) {
    const u = (t - 3.52) / 0.66;
    animatorHandPeek = Math.sin(u * Math.PI);
  }

  const cameraReelAngle = t * 2.6 + (t > 2.3 ? (t - 2.3) * 1.4 : 0);
  const moonAmbientSwing = Math.sin(t * 1.35) * 0.09;

  return {
    stopMotionFrame,
    clapperOpen,
    clapImpact,
    shutterFlash,
    ghostSquashX,
    ghostSquashY,
    ghostBeretProgress,
    sheepHop,
    sheepBleat,
    animatorHandPeek,
    cameraReelAngle,
    moonAmbientSwing,
  };
}

export function createInitialClaymationState(): ClaymationInteractionState {
  return {
    pointerX: 0.5,
    pointerY: 0.5,
    pointerActive: false,
    hoveredTarget: null,
    hoveredSwatchIndex: null,
    takeNumber: 1,
    lastClapAtMs: null,
    lightingMode: 'warm',
    onionSkinEnabled: false,
    lastCameraClickAtMs: null,
    sheepHopAtMs: null,
    sheepExpressionIndex: 0,
    moonSwingAtMs: null,
    moonSwingDir: 1,
    sculptureIndex: 0,
    draggingSculpture: false,
    dragStartX: 0,
    dragStartY: 0,
    sculptStretchX: 0,
    sculptStretchY: 0,
    releaseStretchX: 0,
    releaseStretchY: 0,
    sculptReleasedAtMs: null,
    draggingGhost: false,
    ghostDragStartX: 0,
    ghostDragStartY: 0,
    ghostOffsetX: 0,
    ghostOffsetY: 0,
    releaseGhostOffsetX: 0,
    releaseGhostOffsetY: 0,
    ghostReleasedAtMs: null,
    activeColorIndex: 0,
    props: [],
    nextPropId: 1,
  };
}

export function hitTestClayPaletteSwatch(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
): number | null {
  const px = nx * w;
  const py = ny * h;
  const palX = w * PALETTE_POS.nx + panelOffsetX * 0.72;
  const palY = h * PALETTE_POS.ny;
  const spacing = Math.min(w, h) * 0.029;
  const hitR = Math.max(12, Math.min(w, h) * 0.017);
  const startX = palX - ((CLAY_COLOR_SWATCHES.length - 1) * spacing) * 0.5;

  for (let i = 0; i < CLAY_COLOR_SWATCHES.length; i++) {
    const sx = startX + i * spacing;
    const sy = palY + (i % 2 === 0 ? -2 : 2);
    if (Math.hypot(px - sx, py - sy) <= hitR) {
      return i;
    }
  }
  return null;
}

export function hitTestClaymationScene(
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
  ghostNx?: number,
  ghostNy?: number,
): ClaymationTarget | null {
  // Respect top-left stamp card & bottom control dock safe zones
  if ((nx < 0.27 && ny < 0.16) || ny > 0.875) {
    return null;
  }

  const px = nx * w;
  const py = ny * h;
  const minDim = Math.min(w, h);

  // 0. Little Ghost (prioritized when hovering directly over the ghost so user can grab & touch clay!)
  if (typeof ghostNx === 'number' && typeof ghostNy === 'number') {
    const gx = ghostNx * w;
    const gy = ghostNy * h;
    if (Math.hypot(px - gx, py - gy) <= minDim * 0.088) {
      return 'ghost';
    }
  }

  // 1. Overhead studio fresnel spotlights (left & right truss mounts)
  const spotLX = w * SPOTLIGHT_LEFT_POS.nx + panelOffsetX * 0.45;
  const spotLY = h * SPOTLIGHT_LEFT_POS.ny;
  const spotRX = w * SPOTLIGHT_RIGHT_POS.nx + panelOffsetX * 0.45;
  const spotRY = h * SPOTLIGHT_RIGHT_POS.ny;
  if (
    Math.hypot(px - spotLX, py - spotLY) <= minDim * 0.095 ||
    Math.hypot(px - spotRX, py - spotRY) <= minDim * 0.095
  ) {
    return 'spotlight';
  }

  // 2. Dangling brass-wire crescent moon
  const moonX = w * MOON_POS.nx + panelOffsetX * 0.55;
  const moonY = h * MOON_POS.ny;
  if (Math.hypot(px - moonX, py - moonY) <= minDim * 0.075) {
    return 'moon';
  }

  // 3. Plasticine clay color palette (foreground apron)
  if (hitTestClayPaletteSwatch(nx, ny, w, h, panelOffsetX) !== null) {
    return 'palette';
  }
  const palX = w * PALETTE_POS.nx + panelOffsetX * 0.72;
  const palY = h * PALETTE_POS.ny;
  if (Math.abs(px - palX) <= minDim * 0.12 && Math.abs(py - palY) <= minDim * 0.04) {
    return 'palette';
  }

  // 4. Stop-motion director clapperboard
  const clapX = w * CLAPPER_POS.nx + panelOffsetX * 0.72;
  const clapY = h * CLAPPER_POS.ny;
  if (Math.abs(px - clapX) <= minDim * 0.078 && Math.abs(py - clapY) <= minDim * 0.068) {
    return 'clapperboard';
  }

  // 5. 35mm Stop-Motion Cine Camera on tripod
  const camX = w * CAMERA_POS.nx + panelOffsetX * 0.78;
  const camY = h * CAMERA_POS.ny;
  if (Math.abs(px - camX) <= minDim * 0.092 && Math.abs(py - camY) <= minDim * 0.13) {
    return 'camera';
  }

  // 6. Woolly Clay Sheep Puppet
  const sheepX = w * SHEEP_POS.nx + panelOffsetX * 0.68;
  const sheepY = h * SHEEP_POS.ny;
  if (Math.hypot(px - sheepX, py - sheepY) <= minDim * 0.1) {
    return 'sheep';
  }

  // 7. Interactive Sculpting Turntable & Plasticine Figurine
  const turnX = w * TURNTABLE_POS.nx + panelOffsetX * 0.7;
  const turnY = h * TURNTABLE_POS.ny;
  if (Math.abs(px - turnX) <= minDim * 0.105 && Math.abs(py - turnY) <= minDim * 0.125) {
    return 'turntable';
  }

  // 8. Open diorama stage area (inside velvet curtains, above bottom dock)
  if (nx >= 0.1 && nx <= 0.9 && ny >= 0.24 && ny <= 0.84) {
    return 'stage';
  }

  return null;
}

export function updateClaymationPointer(
  state: ClaymationInteractionState,
  nx: number,
  ny: number,
  active: boolean,
  w: number,
  h: number,
  panelOffsetX = 0,
  ghostNx?: number,
  ghostNy?: number,
): ClaymationInteractionState {
  if (!active) {
    return {
      ...state,
      pointerActive: false,
      hoveredTarget: null,
      hoveredSwatchIndex: null,
    };
  }

  if (state.draggingGhost) {
    const dx = clamp(nx - state.ghostDragStartX, -0.44, 0.44);
    const dy = clamp(ny - state.ghostDragStartY, -0.34, 0.34);
    return {
      ...state,
      pointerX: nx,
      pointerY: ny,
      pointerActive: true,
      hoveredTarget: 'ghost',
      hoveredSwatchIndex: null,
      ghostOffsetX: dx,
      ghostOffsetY: dy,
    };
  }

  if (state.draggingSculpture) {
    const dx = clamp((nx - state.dragStartX) * 4.2, -0.95, 0.95);
    const dy = clamp((state.dragStartY - ny) * 3.8, -0.45, 0.85);
    return {
      ...state,
      pointerX: nx,
      pointerY: ny,
      pointerActive: true,
      hoveredTarget: 'turntable',
      hoveredSwatchIndex: null,
      sculptStretchX: dx,
      sculptStretchY: dy,
    };
  }

  const hoveredTarget = hitTestClaymationScene(nx, ny, w, h, panelOffsetX, ghostNx, ghostNy);
  const hoveredSwatchIndex =
    hoveredTarget === 'palette'
      ? hitTestClayPaletteSwatch(nx, ny, w, h, panelOffsetX)
      : null;

  return {
    ...state,
    pointerX: nx,
    pointerY: ny,
    pointerActive: true,
    hoveredTarget,
    hoveredSwatchIndex,
  };
}

export function beginClaymationPointerDown(
  state: ClaymationInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  panelOffsetX = 0,
  ghostNx?: number,
  ghostNy?: number,
): { nextState: ClaymationInteractionState; startedDrag: boolean } {
  const target = hitTestClaymationScene(nx, ny, w, h, panelOffsetX, ghostNx, ghostNy);
  if (target === 'ghost') {
    return {
      startedDrag: true,
      nextState: {
        ...state,
        pointerX: nx,
        pointerY: ny,
        pointerActive: true,
        hoveredTarget: 'ghost',
        draggingGhost: true,
        ghostDragStartX: nx - state.ghostOffsetX,
        ghostDragStartY: ny - state.ghostOffsetY,
        ghostReleasedAtMs: null,
      },
    };
  }

  if (target !== 'turntable') {
    return { nextState: state, startedDrag: false };
  }

  return {
    startedDrag: true,
    nextState: {
      ...state,
      pointerX: nx,
      pointerY: ny,
      pointerActive: true,
      hoveredTarget: 'turntable',
      draggingSculpture: true,
      dragStartX: nx,
      dragStartY: ny,
      sculptStretchX: 0,
      sculptStretchY: 0,
      sculptReleasedAtMs: null,
    },
  };
}

export function endClaymationPointerUp(
  state: ClaymationInteractionState,
  nowMs: number,
): { nextState: ClaymationInteractionState; sculpted: boolean } {
  if (state.draggingGhost) {
    const movedMag = Math.hypot(state.ghostOffsetX, state.ghostOffsetY);
    const moved = movedMag >= 0.015;
    return {
      sculpted: moved,
      nextState: {
        ...state,
        draggingGhost: false,
        releaseGhostOffsetX: state.ghostOffsetX,
        releaseGhostOffsetY: state.ghostOffsetY,
        ghostOffsetX: 0,
        ghostOffsetY: 0,
        ghostReleasedAtMs: moved ? nowMs : state.ghostReleasedAtMs,
      },
    };
  }

  if (!state.draggingSculpture) {
    return { nextState: state, sculpted: false };
  }

  const movedMag = Math.hypot(state.sculptStretchX, state.sculptStretchY);
  const sculpted = movedMag >= 0.08;

  return {
    sculpted,
    nextState: {
      ...state,
      draggingSculpture: false,
      releaseStretchX: state.sculptStretchX,
      releaseStretchY: state.sculptStretchY,
      sculptStretchX: 0,
      sculptStretchY: 0,
      sculptReleasedAtMs: sculpted ? nowMs : state.sculptReleasedAtMs,
    },
  };
}

export function recordClaymationClick(
  state: ClaymationInteractionState,
  nx: number,
  ny: number,
  w: number,
  h: number,
  nowMs: number,
  panelOffsetX = 0,
): { nextState: ClaymationInteractionState; kind: ClaymationTarget | 'ignored' } {
  const target = hitTestClaymationScene(nx, ny, w, h, panelOffsetX);
  if (!target) {
    return { nextState: state, kind: 'ignored' };
  }

  if (target === 'clapperboard') {
    return {
      kind: 'clapperboard',
      nextState: {
        ...state,
        takeNumber: state.takeNumber + 1,
        lastClapAtMs: nowMs,
      },
    };
  }

  if (target === 'spotlight') {
    const curIdx = LIGHTING_CYCLE.indexOf(state.lightingMode);
    const nextMode = LIGHTING_CYCLE[(curIdx + 1) % LIGHTING_CYCLE.length];
    return {
      kind: 'spotlight',
      nextState: {
        ...state,
        lightingMode: nextMode,
      },
    };
  }

  if (target === 'camera') {
    return {
      kind: 'camera',
      nextState: {
        ...state,
        onionSkinEnabled: !state.onionSkinEnabled,
        lastCameraClickAtMs: nowMs,
      },
    };
  }

  if (target === 'sheep') {
    return {
      kind: 'sheep',
      nextState: {
        ...state,
        sheepHopAtMs: nowMs,
        sheepExpressionIndex: (state.sheepExpressionIndex + 1) % SHEEP_EXPRESSION_CYCLE.length,
      },
    };
  }

  if (target === 'moon') {
    const moonX = MOON_POS.nx;
    const dir = nx < moonX ? 1 : -1;
    return {
      kind: 'moon',
      nextState: {
        ...state,
        moonSwingAtMs: nowMs,
        moonSwingDir: dir,
      },
    };
  }

  if (target === 'palette') {
    const swatchIdx = hitTestClayPaletteSwatch(nx, ny, w, h, panelOffsetX);
    const nextColor =
      swatchIdx !== null
        ? swatchIdx
        : (state.activeColorIndex + 1) % CLAY_COLOR_SWATCHES.length;
    return {
      kind: 'palette',
      nextState: {
        ...state,
        activeColorIndex: nextColor,
      },
    };
  }

  if (target === 'turntable') {
    // If the user just completed a drag-sculpt, don't immediately cycle figurine on mouseup click
    if (state.sculptReleasedAtMs !== null && nowMs - state.sculptReleasedAtMs < 240) {
      return { nextState: state, kind: 'ignored' };
    }
    return {
      kind: 'turntable',
      nextState: {
        ...state,
        sculptureIndex: (state.sculptureIndex + 1) % SCULPTURE_CYCLE.length,
        releaseStretchX: 0,
        releaseStretchY: 0.24,
        sculptReleasedAtMs: nowMs,
      },
    };
  }

  if (target === 'ghost') {
    return { nextState: state, kind: 'ignored' };
  }

  // Suppress accidental stage prop spawn immediately after releasing a dragged ghost
  if (state.ghostReleasedAtMs !== null && nowMs - state.ghostReleasedAtMs < 240) {
    return { nextState: state, kind: 'ignored' };
  }

  // Open stage: pinch and stick a miniature handmade clay prop onto the diorama!
  const kind = PROP_CYCLE[(state.nextPropId - 1) % PROP_CYCLE.length];
  const seed = state.nextPropId * 1.6180339;
  const newProp: PinchedClayProp = {
    id: state.nextPropId,
    nx,
    ny,
    kind,
    colorIndex: state.activeColorIndex,
    rotation: ((seed % 1) - 0.5) * 0.42,
    scale: 0.88 + ((seed * 2.3) % 0.28),
    createdAtMs: nowMs,
  };
  const nextProps = [...state.props, newProp].slice(-MAX_CLAY_PROPS);
  return {
    kind: 'stage',
    nextState: {
      ...state,
      props: nextProps,
      nextPropId: state.nextPropId + 1,
    },
  };
}

export function evaluateClaymationBoosts(
  state: ClaymationInteractionState | undefined,
  nowMs: number,
): ClaymationInteractiveBoosts {
  if (!state) {
    return {
      clapBurst: 0,
      clapArmClosed: 0,
      shutterFlash: 0,
      sheepHopBoost: 0,
      sheepBleatBoost: 0,
      moonPendulumRad: 0,
      sculptStretchX: 0,
      sculptStretchY: 0,
      sculptWobble: 0,
      cameraSpinBoost: 0,
    };
  }

  let clapBurst = 0;
  let clapArmClosed = 0;
  let shutterFlash = 0;
  if (state.lastClapAtMs !== null) {
    const dt = nowMs - state.lastClapAtMs;
    if (dt >= 0 && dt < CLAP_ANIM_MS) {
      const u = dt / CLAP_ANIM_MS;
      clapBurst = Math.max(0, 1 - dt / 480);
      clapArmClosed = u < 0.16 ? 1 - u / 0.16 : u < 0.45 ? 1 : Math.max(0, 1 - (u - 0.45) / 0.55);
      if (dt >= 70 && dt <= 70 + SHUTTER_FLASH_MS) {
        shutterFlash = Math.max(
          shutterFlash,
          Math.sin(((dt - 70) / SHUTTER_FLASH_MS) * Math.PI),
        );
      }
    }
  }

  let cameraSpinBoost = 0;
  if (state.lastCameraClickAtMs !== null) {
    const dt = nowMs - state.lastCameraClickAtMs;
    if (dt >= 0 && dt < 900) {
      const u = dt / 900;
      cameraSpinBoost = (1 - u) * (1 - u) * 5.2;
      if (dt < SHUTTER_FLASH_MS) {
        shutterFlash = Math.max(shutterFlash, Math.sin((dt / SHUTTER_FLASH_MS) * Math.PI) * 0.82);
      }
    }
  }

  let sheepHopBoost = 0;
  let sheepBleatBoost = 0;
  if (state.sheepHopAtMs !== null) {
    const dt = nowMs - state.sheepHopAtMs;
    if (dt >= 0 && dt < SHEEP_HOP_MS) {
      const u = dt / SHEEP_HOP_MS;
      sheepHopBoost = Math.abs(Math.sin(u * Math.PI * 2)) * (1 - u * 0.4);
      sheepBleatBoost = Math.sin(u * Math.PI);
    }
  }

  let moonPendulumRad = 0;
  if (state.moonSwingAtMs !== null) {
    const dt = nowMs - state.moonSwingAtMs;
    if (dt >= 0 && dt < MOON_SWING_MS) {
      const sec = dt / 1000;
      const decay = Math.exp(-sec * 1.45);
      moonPendulumRad = Math.sin(sec * 7.2) * 0.58 * decay * state.moonSwingDir;
    }
  }

  let sculptStretchX = state.sculptStretchX;
  let sculptStretchY = state.sculptStretchY;
  let sculptWobble = 0;
  if (!state.draggingSculpture && state.sculptReleasedAtMs !== null) {
    const dt = nowMs - state.sculptReleasedAtMs;
    if (dt >= 0 && dt < SCULPT_SPRING_MS) {
      const sec = dt / 1000;
      const decay = Math.exp(-sec * 4.2);
      const spring = Math.cos(sec * 18.0) * decay;
      sculptStretchX = state.releaseStretchX * spring;
      sculptStretchY = state.releaseStretchY * spring;
      sculptWobble = Math.sin(sec * 16.0) * decay * 0.14;
    }
  }

  return {
    clapBurst,
    clapArmClosed,
    shutterFlash,
    sheepHopBoost,
    sheepBleatBoost,
    moonPendulumRad,
    sculptStretchX,
    sculptStretchY,
    sculptWobble,
    cameraSpinBoost,
  };
}

export function evaluateClayGhostOffset(
  state: ClaymationInteractionState | undefined,
  nowMs: number,
): { offsetX: number; offsetY: number } {
  if (!state) return { offsetX: 0, offsetY: 0 };
  if (state.draggingGhost) {
    return { offsetX: state.ghostOffsetX, offsetY: state.ghostOffsetY };
  }
  if (state.ghostReleasedAtMs !== null) {
    const dt = nowMs - state.ghostReleasedAtMs;
    if (dt >= 0 && dt < GHOST_RETURN_MS) {
      const sec = dt / 1000;
      const spring = Math.cos(sec * 14.5) * Math.exp(-sec * 4.4);
      return {
        offsetX: state.releaseGhostOffsetX * spring,
        offsetY: state.releaseGhostOffsetY * spring,
      };
    }
  }
  return { offsetX: 0, offsetY: 0 };
}

const NEUTRAL_DEFORM: ClayDeformFeedback = {
  contactStrength: 0,
  squishX: 1,
  squishY: 1,
  leanX: 0,
  indentDirX: 0,
  indentDirY: 0,
};

function computeClayContactDeform(
  ghostNx: number,
  ghostNy: number,
  objNx: number,
  objNy: number,
  contactRadius: number,
  maxSquish: number,
  maxLean: number,
): ClayDeformFeedback {
  // Account for typical 16:10 landscape aspect ratio so proximity circles feel isotropic on screen
  const dx = (ghostNx - objNx) * 1.45;
  const dy = ghostNy - objNy;
  const dist = Math.hypot(dx, dy);
  if (dist >= contactRadius) {
    return NEUTRAL_DEFORM;
  }

  const rawPen = clamp(1 - dist / contactRadius, 0, 1);
  // Smooth organic clay resistance curve
  const p = rawPen * rawPen * (3 - 2 * rawPen);
  const invDist = dist > 1e-4 ? 1 / dist : 1;
  // Direction from object center toward the touching Little Ghost
  const dirX = dist > 1e-4 ? dx * invDist : 0;
  const dirY = dist > 1e-4 ? dy * invDist : -1;

  // Volume-conserving plasticine squish: pressing vertically squashes wide & short;
  // pressing from the side compresses horizontally & bulges vertically!
  const axisBias = dirY * dirY - dirX * dirX; // +1 vertical press, -1 horizontal press
  const delta = p * maxSquish * (0.28 + 0.72 * axisBias);
  const squishY = clamp(1 - delta, 0.64, 1.32);
  const squishX = clamp(1 / squishY, 0.72, 1.42);
  // Object leans smoothly away from the Little Ghost's pressing side
  const leanX = clamp(-dirX * p * maxLean, -0.45, 0.45);

  return {
    contactStrength: p,
    squishX,
    squishY,
    leanX,
    indentDirX: dirX,
    indentDirY: dirY,
  };
}

/**
 * Pure real-time soft plasticine deformation solver for every clay object the Little Ghost touches.
 * Produces directional squish, volume-preserving bulge, lean-away shear, local contact dent direction,
 * and reciprocal squishy recoil on the Little Ghost itself.
 */
export function evaluateGhostClayContacts(
  ghostNx: number,
  ghostNy: number,
  props: readonly PinchedClayProp[] = [],
  panelOffsetNormX = 0,
): GhostClayContactMap {
  const turntable = computeClayContactDeform(
    ghostNx,
    ghostNy,
    TURNTABLE_POS.nx + panelOffsetNormX * 0.7,
    TURNTABLE_POS.ny - 0.045,
    0.2,
    0.34,
    0.36,
  );
  const cottage = computeClayContactDeform(
    ghostNx,
    ghostNy,
    COTTAGE_POS.nx + panelOffsetNormX * 0.42,
    COTTAGE_POS.ny + 0.005,
    0.11,
    0.26,
    0.26,
  );
  const sheep = computeClayContactDeform(
    ghostNx,
    ghostNy,
    SHEEP_POS.nx + panelOffsetNormX * 0.68,
    SHEEP_POS.ny - 0.01,
    0.21,
    0.32,
    0.34,
  );
  const moonBase = computeClayContactDeform(
    ghostNx,
    ghostNy,
    MOON_POS.nx + panelOffsetNormX * 0.55,
    MOON_POS.ny,
    0.18,
    0.26,
    0.25,
  );
  const moon = {
    ...moonBase,
    pushSwingRad: -moonBase.indentDirX * moonBase.contactStrength * 0.42,
  };

  const clouds = CLOUDS_POS.map((cl) =>
    computeClayContactDeform(
      ghostNx,
      ghostNy,
      cl.nx + panelOffsetNormX * cl.parallax,
      cl.ny,
      0.18,
      0.28,
      0.22,
    ),
  );

  const propDeforms: Record<number, ClayDeformFeedback> = {};
  for (const prop of props) {
    propDeforms[prop.id] = computeClayContactDeform(
      ghostNx,
      ghostNy,
      prop.nx + panelOffsetNormX * 0.65,
      prop.ny,
      0.16,
      0.34,
      0.32,
    );
  }

  // Pick strongest active clay contact to drive reciprocal squishy recoil on the Little Ghost
  const candidates: Array<{ d: ClayDeformFeedback; nx: number; ny: number }> = [
    { d: turntable, nx: TURNTABLE_POS.nx + panelOffsetNormX * 0.7, ny: TURNTABLE_POS.ny - 0.045 },
    { d: cottage, nx: COTTAGE_POS.nx + panelOffsetNormX * 0.42, ny: COTTAGE_POS.ny - 0.01 },
    { d: sheep, nx: SHEEP_POS.nx + panelOffsetNormX * 0.68, ny: SHEEP_POS.ny - 0.01 },
    { d: moon, nx: MOON_POS.nx + panelOffsetNormX * 0.55, ny: MOON_POS.ny },
    ...clouds.map((d, idx) => ({
      d,
      nx: CLOUDS_POS[idx].nx + panelOffsetNormX * CLOUDS_POS[idx].parallax,
      ny: CLOUDS_POS[idx].ny,
    })),
    ...props.map((p) => ({
      d: propDeforms[p.id] ?? NEUTRAL_DEFORM,
      nx: p.nx + panelOffsetNormX * 0.65,
      ny: p.ny,
    })),
  ];

  let strongest = candidates[0];
  for (const c of candidates) {
    if (c.d.contactStrength > strongest.d.contactStrength) {
      strongest = c;
    }
  }

  const maxStrength = strongest.d.contactStrength;
  const touchingAny = maxStrength > 0.04;
  // Reciprocal squish on the Little Ghost opposite to the object's dent direction
  const gDirX = -strongest.d.indentDirX;
  const gDirY = -strongest.d.indentDirY;
  const gAxisBias = gDirY * gDirY - gDirX * gDirX;
  const gDelta = maxStrength * 0.2 * (0.25 + 0.75 * gAxisBias);
  const ghostSquashY = clamp(1 - gDelta, 0.78, 1.2);
  const ghostSquashX = clamp(1 / ghostSquashY, 0.82, 1.26);

  const ghostRecoil: GhostClayRecoil = {
    touchingAny,
    maxStrength,
    squashX: ghostSquashX,
    squashY: ghostSquashY,
    leanX: touchingAny ? clamp(-gDirX * maxStrength * 0.18, -0.22, 0.22) : 0,
    indentDirX: gDirX,
    indentDirY: gDirY,
    contactPointNorm: touchingAny
      ? {
          nx: (ghostNx + strongest.nx) * 0.5,
          ny: (ghostNy + strongest.ny) * 0.5,
        }
      : null,
  };

  return {
    turntable,
    cottage,
    sheep,
    moon,
    clouds,
    props: propDeforms,
    ghostRecoil,
  };
}

export interface ClayLightRig {
  keyX: number;
  keyY: number;
  fillX: number;
  fillY: number;
  keyColor: string;
  fillColor: string;
  shadowTint: string;
  keyIntensity: number;
  fillIntensity: number;
  shadowStrength: number;
}

export interface ClaySurfaceLightSample {
  /** Unit vector from clay object center toward primary overhead key spotlight */
  keyDirX: number;
  keyDirY: number;
  /** Unit vector from clay object center toward secondary overhead fill spotlight */
  fillDirX: number;
  fillDirY: number;
  /** 0..1 soft occlusion shadow intensity cast by the Little Ghost onto this clay surface */
  occlusionStrength: number;
  /** -1..1 local normalized position on the clay surface where the ghost's shadow lands */
  shadowOffsetX: number;
  shadowOffsetY: number;
  /** Orientation angle (radians) of the projected soft-penumbra occlusion ellipse */
  shadowAngle: number;
  /** 1.0..1.75 penumbra spread factor (sharper close up, softer further from ghost) */
  penumbraSpread: number;
  /** 0..1 subtle warm ivory bounce light reflected from the nearby Little Ghost */
  ghostBounce: number;
}

export interface GhostFloorShadowProjection {
  keyOffsetX: number;
  keyScaleX: number;
  keyAlpha: number;
  fillOffsetX: number;
  fillScaleX: number;
  fillAlpha: number;
  heightScale: number;
}

export interface ClaySceneLightingMap {
  rig: ClayLightRig;
  ghostFloorShadow: GhostFloorShadowProjection;
  ghostSelfLight: {
    keyDirX: number;
    keyDirY: number;
    fillDirX: number;
    fillDirY: number;
    warmBias: number;
  };
  turntable: ClaySurfaceLightSample;
  cottage: ClaySurfaceLightSample;
  sheep: ClaySurfaceLightSample;
  moon: ClaySurfaceLightSample;
  clouds: readonly ClaySurfaceLightSample[];
  hills: readonly ClaySurfaceLightSample[];
  props: Readonly<Record<number, ClaySurfaceLightSample>>;
}

export function evaluateClayLightRig(
  lightingMode: ClaymationLightingMode = 'warm',
  panelOffsetNormX = 0,
): ClayLightRig {
  const keyX = SPOTLIGHT_LEFT_POS.nx + panelOffsetNormX * 0.45;
  const keyY = SPOTLIGHT_LEFT_POS.ny;
  const fillX = SPOTLIGHT_RIGHT_POS.nx + panelOffsetNormX * 0.45;
  const fillY = SPOTLIGHT_RIGHT_POS.ny;

  if (lightingMode === 'moonlight') {
    return {
      keyX,
      keyY,
      fillX,
      fillY,
      keyColor: 'rgba(176, 224, 255, 0.46)',
      fillColor: 'rgba(196, 178, 255, 0.34)',
      shadowTint: 'rgba(10, 18, 40, 0.56)',
      keyIntensity: 0.92,
      fillIntensity: 0.72,
      shadowStrength: 0.88,
    };
  }
  if (lightingMode === 'sunset') {
    return {
      keyX,
      keyY,
      fillX,
      fillY,
      keyColor: 'rgba(255, 194, 136, 0.52)',
      fillColor: 'rgba(255, 152, 196, 0.34)',
      shadowTint: 'rgba(38, 12, 22, 0.54)',
      keyIntensity: 1.0,
      fillIntensity: 0.74,
      shadowStrength: 0.9,
    };
  }
  if (lightingMode === 'noir') {
    return {
      keyX,
      keyY,
      fillX,
      fillY,
      keyColor: 'rgba(252, 250, 244, 0.56)',
      fillColor: 'rgba(202, 212, 228, 0.32)',
      shadowTint: 'rgba(8, 8, 12, 0.66)',
      keyIntensity: 1.08,
      fillIntensity: 0.56,
      shadowStrength: 1.05,
    };
  }
  return {
    keyX,
    keyY,
    fillX,
    fillY,
    keyColor: 'rgba(255, 236, 178, 0.5)',
    fillColor: 'rgba(174, 224, 252, 0.34)',
    shadowTint: 'rgba(28, 16, 10, 0.52)',
    keyIntensity: 0.96,
    fillIntensity: 0.68,
    shadowStrength: 0.86,
  };
}

function evalRayOcclusion(
  lightX: number,
  lightY: number,
  ghostX: number,
  ghostY: number,
  objX: number,
  objY: number,
  objRadius: number,
  isBackgroundLayer: boolean,
): { strength: number; offsetX: number; offsetY: number; angle: number; spread: number } {
  const aspect = 1.45;
  const loX = (objX - lightX) * aspect;
  const loY = objY - lightY;
  const loLenSq = Math.max(1e-5, loX * loX + loY * loY);
  const loLen = Math.sqrt(loLenSq);

  const lgX = (ghostX - lightX) * aspect;
  const lgY = ghostY - lightY;

  // Parametric position of ghost along ray from spotlight -> clay object
  const t = (lgX * loX + lgY * loY) / loLenSq;

  // For background clay objects (hills, cottage, clouds), ghost is physically in front of them along Z,
  // so it can cast shadows onto them across a broader ray projection window; for foreground props,
  // ghost must sit generally between the overhead lamp and the object (or right beside/above it).
  const minT = 0.14;
  const maxT = isBackgroundLayer ? 1.38 : 1.18;
  if (t < minT || t > maxT) {
    return { strength: 0, offsetX: 0, offsetY: 0, angle: Math.atan2(loY, loX), spread: 1.35 };
  }

  // Projected ray point on the light->object line closest to ghost
  const projX = lightX + ((objX - lightX) * t);
  const projY = lightY + ((objY - lightY) * t);
  const perpX = (ghostX - projX) * aspect;
  const perpY = ghostY - projY;
  const perpDist = Math.hypot(perpX, perpY);

  // Softbox penumbra cone radius expands gently with distance between ghost and target object
  const gap = Math.abs(1 - t) * loLen;
  const coneRadius = 0.068 + objRadius * 0.45 + gap * 0.1;
  if (perpDist >= coneRadius) {
    return { strength: 0, offsetX: 0, offsetY: 0, angle: Math.atan2(loY, loX), spread: 1.35 };
  }

  const radial = 1 - perpDist / coneRadius;
  const smoothRadial = radial * radial * (3 - 2 * radial);
  const depthEnvelope =
    t < 0.28
      ? smoothstep(minT, 0.28, t)
      : t > 1.02
        ? 1 - smoothstep(1.02, maxT, t)
        : 1;
  const distAtten = clamp(1.08 - gap * 1.15, 0.14, 1);
  const strength = clamp(smoothRadial * depthEnvelope * distAtten, 0, 1);

  // Where the shadow falls on the object's curved surface (shifted along the ghost-vs-ray offset)
  const normScale = Math.max(0.04, coneRadius);
  const offsetX = clamp((perpX / normScale) * 0.85, -0.95, 0.95);
  const offsetY = clamp((perpY / normScale) * 0.85, -0.95, 0.95);
  const spread = clamp(1.0 + gap * 1.1, 1.0, 1.75);

  return {
    strength,
    offsetX,
    offsetY,
    angle: Math.atan2(loY, loX),
    spread,
  };
}

/**
 * Evaluates surface-conforming micro-lighting vectors and real-time soft occlusion shadow projection
 * cast by the Little Ghost onto a single clay object from the studio's twin Fresnel spotlights.
 */
export function evaluateGhostOcclusionOnTarget(
  ghostNx: number,
  ghostNy: number,
  objNx: number,
  objNy: number,
  objRadius: number,
  rig: ClayLightRig,
  isBackgroundLayer = false,
): ClaySurfaceLightSample {
  const aspect = 1.45;
  const kdx = (rig.keyX - objNx) * aspect;
  const kdy = rig.keyY - objNy;
  const kLen = Math.max(1e-4, Math.hypot(kdx, kdy));
  const keyDirX = kdx / kLen;
  const keyDirY = kdy / kLen;

  const fdx = (rig.fillX - objNx) * aspect;
  const fdy = rig.fillY - objNy;
  const fLen = Math.max(1e-4, Math.hypot(fdx, fdy));
  const fillDirX = fdx / fLen;
  const fillDirY = fdy / fLen;

  // 1. Directional key & fill spotlight ray occlusion
  const keyOcc = evalRayOcclusion(
    rig.keyX,
    rig.keyY,
    ghostNx,
    ghostNy,
    objNx,
    objNy,
    objRadius,
    isBackgroundLayer,
  );
  const fillOcc = evalRayOcclusion(
    rig.fillX,
    rig.fillY,
    ghostNx,
    ghostNy,
    objNx,
    objNy,
    objRadius,
    isBackgroundLayer,
  );

  // 2. Close-range ambient occlusion & subtle warm clay bounce when Little Ghost glides right beside a clay object
  const gdx = (ghostNx - objNx) * aspect;
  const gdy = ghostNy - objNy;
  const gDist = Math.hypot(gdx, gdy);
  const proxRadius = objRadius + 0.175;
  let proxAO = 0;
  let proxOffX = 0;
  let proxOffY = 0;
  let ghostBounce = 0;
  if (gDist < proxRadius) {
    const u = 1 - gDist / proxRadius;
    const smoothU = u * u * (3 - 2 * u);
    proxAO = smoothU * (isBackgroundLayer ? 0.56 : 0.68);
    const inv = gDist > 1e-4 ? 1 / gDist : 1;
    proxOffX = gDist > 1e-4 ? (gdx * inv) * 0.72 : 0;
    proxOffY = gDist > 1e-4 ? (gdy * inv) * 0.72 : -0.35;
    // Slight warm ivory clay bounce when ghost sits on the spotlight-lit side of the object
    const litDot = gDist > 1e-4 ? (gdx * inv) * keyDirX + (gdy * inv) * keyDirY : 0;
    ghostBounce = clamp(smoothU * Math.max(0, litDot + 0.35) * 0.38, 0, 0.45);
  }

  // Blend directional spotlight occlusion (key weighted stronger than fill) with close ambient occlusion
  const wKey = keyOcc.strength * rig.keyIntensity * 0.92;
  const wFill = fillOcc.strength * rig.fillIntensity * 0.56;
  const wProx = proxAO * 0.72;
  const totalW = wKey + wFill + wProx;

  const occlusionStrength = clamp(
    Math.max(wKey, wFill * 0.9, wProx) * 0.78 + Math.min(0.32, (wKey + wFill + wProx) * 0.22),
    0,
    1,
  ) * rig.shadowStrength;

  let shadowOffsetX = 0;
  let shadowOffsetY = 0;
  let shadowAngle = keyOcc.angle;
  let penumbraSpread = 1.25;

  if (totalW > 1e-4) {
    shadowOffsetX = clamp(
      (keyOcc.offsetX * wKey + fillOcc.offsetX * wFill + proxOffX * wProx) / totalW,
      -0.95,
      0.95,
    );
    shadowOffsetY = clamp(
      (keyOcc.offsetY * wKey + fillOcc.offsetY * wFill + proxOffY * wProx) / totalW,
      -0.95,
      0.95,
    );
    shadowAngle = wKey >= wFill ? keyOcc.angle : fillOcc.angle;
    penumbraSpread = clamp(
      (keyOcc.spread * wKey + fillOcc.spread * wFill + 1.05 * wProx) / totalW,
      1.0,
      1.75,
    );
  }

  return {
    keyDirX,
    keyDirY,
    fillDirX,
    fillDirY,
    occlusionStrength: clamp(occlusionStrength, 0, 1),
    shadowOffsetX,
    shadowOffsetY,
    shadowAngle,
    penumbraSpread,
    ghostBounce,
  };
}

/**
 * Evaluates the complete per-frame miniature stop-motion micro-lighting and ghost occlusion map
 * for every sculpted clay element across the stage, hills, cottage, clouds, moon, props, and floor.
 */
export function evaluateClaySceneLighting(
  ghostNx: number,
  ghostNy: number,
  lightingMode: ClaymationLightingMode = 'warm',
  props: readonly PinchedClayProp[] = [],
  panelOffsetNormX = 0,
): ClaySceneLightingMap {
  const rig = evaluateClayLightRig(lightingMode, panelOffsetNormX);

  // Ghost's own dynamic key/fill lighting vectors (shifts as ghost glides between warm left & cool right Fresnel lamps)
  const gkdx = (rig.keyX - ghostNx) * 1.45;
  const gkdy = rig.keyY - ghostNy;
  const gkLen = Math.max(1e-4, Math.hypot(gkdx, gkdy));
  const gfdx = (rig.fillX - ghostNx) * 1.45;
  const gfdy = rig.fillY - ghostNy;
  const gfLen = Math.max(1e-4, Math.hypot(gfdx, gfdy));
  const warmBias = clamp(1 - (ghostNx - rig.keyX) / Math.max(0.1, rig.fillX - rig.keyX), 0, 1);

  // Dual-spotlight projected floor shadows beneath the Little Ghost on the stage deck (y = 0.725)
  const floorNy = 0.725;
  const heightAboveFloor = clamp(floorNy - ghostNy, 0.04, 0.6);
  const heightScale = clamp(1.08 - heightAboveFloor * 0.9, 0.45, 1.06);
  const keySpanY = Math.max(0.14, ghostNy - rig.keyY);
  const fillSpanY = Math.max(0.14, ghostNy - rig.fillY);
  const keyOffsetX = clamp(((ghostNx - rig.keyX) / keySpanY) * heightAboveFloor * 0.24, -0.095, 0.095);
  const fillOffsetX = clamp(((ghostNx - rig.fillX) / fillSpanY) * heightAboveFloor * 0.24, -0.095, 0.095);

  const ghostFloorShadow: GhostFloorShadowProjection = {
    keyOffsetX,
    keyScaleX: clamp(1.08 + Math.abs(keyOffsetX) * 2.6, 1.04, 1.44) * heightScale,
    keyAlpha: clamp(0.3 * rig.shadowStrength * heightScale, 0.09, 0.38),
    fillOffsetX,
    fillScaleX: clamp(1.04 + Math.abs(fillOffsetX) * 2.2, 1.0, 1.36) * heightScale,
    fillAlpha: clamp(0.18 * rig.shadowStrength * heightScale, 0.06, 0.24),
    heightScale,
  };

  const turntable = evaluateGhostOcclusionOnTarget(
    ghostNx,
    ghostNy,
    TURNTABLE_POS.nx + panelOffsetNormX * 0.7,
    TURNTABLE_POS.ny - 0.04,
    0.09,
    rig,
    false,
  );
  const cottage = evaluateGhostOcclusionOnTarget(
    ghostNx,
    ghostNy,
    COTTAGE_POS.nx + panelOffsetNormX * 0.42,
    COTTAGE_POS.ny,
    0.1,
    rig,
    true,
  );
  const sheep = evaluateGhostOcclusionOnTarget(
    ghostNx,
    ghostNy,
    SHEEP_POS.nx + panelOffsetNormX * 0.68,
    SHEEP_POS.ny - 0.01,
    0.095,
    rig,
    false,
  );
  const moon = evaluateGhostOcclusionOnTarget(
    ghostNx,
    ghostNy,
    MOON_POS.nx + panelOffsetNormX * 0.55,
    MOON_POS.ny,
    0.075,
    rig,
    true,
  );

  const clouds = CLOUDS_POS.map((cl) =>
    evaluateGhostOcclusionOnTarget(
      ghostNx,
      ghostNy,
      cl.nx + panelOffsetNormX * cl.parallax,
      cl.ny,
      0.08,
      rig,
      true,
    ),
  );

  // 3 rolling sculpted plasticine hill layers evaluated right near the ghost's horizontal projection
  const hillYs = [0.565, 0.615, 0.655] as const;
  const hills = hillYs.map((hy) =>
    evaluateGhostOcclusionOnTarget(
      ghostNx,
      ghostNy,
      clamp(ghostNx + keyOffsetX * 0.55, 0.14, 0.86),
      hy,
      0.13,
      rig,
      true,
    ),
  );

  const propLights: Record<number, ClaySurfaceLightSample> = {};
  for (const prop of props) {
    propLights[prop.id] = evaluateGhostOcclusionOnTarget(
      ghostNx,
      ghostNy,
      prop.nx + panelOffsetNormX * 0.65,
      prop.ny,
      0.06,
      rig,
      false,
    );
  }

  return {
    rig,
    ghostFloorShadow,
    ghostSelfLight: {
      keyDirX: gkdx / gkLen,
      keyDirY: gkdy / gkLen,
      fillDirX: gfdx / gfLen,
      fillDirY: gfdy / gfLen,
      warmBias,
    },
    turntable,
    cottage,
    sheep,
    moon,
    clouds,
    hills,
    props: propLights,
  };
}

export function hasActiveClaymationTransient(
  state: ClaymationInteractionState,
  nowMs: number,
): boolean {
  if (state.draggingSculpture || state.draggingGhost) return true;
  if (state.lastClapAtMs !== null && nowMs - state.lastClapAtMs < CLAP_ANIM_MS) return true;
  if (state.lastCameraClickAtMs !== null && nowMs - state.lastCameraClickAtMs < 900) return true;
  if (state.sheepHopAtMs !== null && nowMs - state.sheepHopAtMs < SHEEP_HOP_MS) return true;
  if (state.moonSwingAtMs !== null && nowMs - state.moonSwingAtMs < MOON_SWING_MS) return true;
  if (state.sculptReleasedAtMs !== null && nowMs - state.sculptReleasedAtMs < SCULPT_SPRING_MS) {
    return true;
  }
  if (state.ghostReleasedAtMs !== null && nowMs - state.ghostReleasedAtMs < GHOST_RETURN_MS) {
    return true;
  }
  return state.props.some((p) => nowMs - p.createdAtMs < PROP_POP_MS);
}
