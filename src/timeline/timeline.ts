import {
  ERA_DURATION,
  ERAS,
  INTRO_DURATION,
  OUTRO_DURATION,
  SEGMENTS,
  TOTAL_DURATION,
  type BorderMaterialKind,
  type EraMetadata,
  type SegmentMetadata,
  type SpecialTransitionKind,
} from './eras';

export const BPM = 120;
export const BEAT_DURATION = 60 / BPM; // 0.5s
export const BAR_DURATION = BEAT_DURATION * 4; // 2.0s
export const CROSSING_HALF_WINDOW = 0.85; // seconds on either side of border crossing

export interface CrossingState {
  active: boolean;
  /** Border index: 0 = Intro->Era1, 1 = Era1->Era2, ..., 20 = Era20->Era21 */
  borderIndex: number;
  borderWorldX: number;
  /** Screen X (0..1) where the physical border line currently sits */
  borderScreenX: number;
  /** -1 before crossing, 0 exactly centered on border at downbeat, +1 after crossing */
  signedProgress: number;
  /** 0..1 wave expansion right after hitting the border downbeat */
  rippleProgress: number;
  /** 0..1 intensity of crossing sparkles / refraction */
  sparkIntensity: number;
  /** Material of the dividing frame */
  borderMaterial: BorderMaterialKind;
  /** Left panel index (-1 = Intro, 0..20 = Era 1..21) */
  leftPanelIndex: number;
  /** Right panel index (0..20 = Era 1..21) */
  rightPanelIndex: number;
  specialTransition: SpecialTransitionKind;
}

export interface OutroChoreographyState {
  active: boolean;
  /** 0..1 across entire 10s Outro */
  progress: number;
  /** 0..1 pull-out from Era 21 into full two-page (3×4 per page) album */
  pullOut: number;
  /** 0..1 zoom focus into blank souvenir postcard #22 */
  zoomToSouvenir: number;
  /** 0..1 shutter flash burst intensity on strong beats */
  flashIntensity: number;
  /** 1..3 which shutter click has fired */
  flashCount: number;
  /** Subtitle 1 opacity ("到此为止，它已经悄悄逛完了 21 个时代。") */
  subtitle1Opacity: number;
  /** Subtitle 2 opacity ("至于下一站去哪，小幽灵本人拒绝剧透。") */
  subtitle2Opacity: number;
  /** 0..1 final-beat peek + wave + dash across blank postcard #22 */
  ghostPeekProgress: number;
  /** 0..1 pale-blue ghost silhouette postmark reveal */
  postmarkOpacity: number;
}

export interface TimelineEvaluation {
  time: number;
  clampedTime: number;
  normalizedProgress: number;
  beatFloat: number;
  beatIndex: number;
  barIndex: number;
  /** 0..1 within current beat */
  beatPhase: number;
  /** 0..1 sharp decaying impulse on each beat */
  beatPulse: number;
  /** 0..1 sharp decaying impulse on every bar downbeat (every 2.0s) */
  downbeatPulse: number;
  segment: SegmentMetadata;
  segmentIndex: number;
  localTime: number;
  localProgress: number;
  /** 0, 1, or 2 inside an era segment (Bar 1 enter, Bar 2 interact, Bar 3 exit) */
  barInEra: number;
  /** Continuous world X of the camera center (-0.5 = Intro center, k+0.5 = Era k+1 center) */
  cameraX: number;
  /** Subtle zoom multiplier (1.0 normal, gentle push-in on border crossing) */
  cameraZoom: number;
  /** Active crossing information if within border transition window */
  crossing: CrossingState;
  /** Era panel indices visible on left & right of screen */
  leftPanelIndex: number;
  rightPanelIndex: number;
  /** Screen X (0..1) of the seam separating leftPanelIndex and rightPanelIndex */
  seamScreenX: number;
  /** Quantized time for 12fps eras (Era 7 Zoetrope, Era 10 Rubber-Hose, Era 16 Claymation), continuous otherwise */
  quantizedEraLocalTime: number;
  /** Intro overlay opacity (1 during Intro, fades cleanly as clay frame sweeps across) */
  introVisibility: number;
  /** Outro overlay opacity (ramps smoothly into stamp album) */
  outroVisibility: number;
  outro: OutroChoreographyState;
}

export interface ResolvedCompositorPanels {
  hasSplit: boolean;
  /** Panel rendered into uTexLeft (or full-screen primary panel when hasSplit is false) */
  leftPanelIndex: number;
  /** Panel rendered into uTexRight (equals leftPanelIndex when hasSplit is false) */
  rightPanelIndex: number;
  /** 0..1 split coordinate when hasSplit is true; 1.5 when displaying leftPanelIndex full-screen */
  splitX: number;
  /** Era index whose border material/palette styles the dividing frame */
  borderEraIndex: number;
  /** Smooth 0..1 edge fade so the physical border & shadow never pop in/out at screen edges */
  borderVisibility: number;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function quantizeTime(t: number, fps: number | null): number {
  if (!fps || fps <= 0) return t;
  return Math.floor(t * fps) / fps;
}

export function formatTimecode(seconds: number): string {
  const safe = clamp(seconds, 0, TOTAL_DURATION);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function getSegmentAtTime(t: number): SegmentMetadata {
  const clamped = clamp(t, 0, TOTAL_DURATION);
  if (clamped < INTRO_DURATION) return SEGMENTS[0];
  const outroStart = INTRO_DURATION + ERAS.length * ERA_DURATION;
  if (clamped >= outroStart) return SEGMENTS[SEGMENTS.length - 1];
  const eraIdx = Math.min(ERAS.length - 1, Math.floor((clamped - INTRO_DURATION) / ERA_DURATION));
  return SEGMENTS[eraIdx + 1];
}

/**
 * Computes the continuous, C1-smooth camera center X across the entire corridor:
 * - Intro center sits at x = -0.5.
 * - Era k (0..20) center sits at x = k + 0.5.
 * - At every crossing instant t_border = 5 + k*6, cameraX passes cleanly through x = k,
 *   putting the physical border seam at screen center (0.5) right on the strong beat!
 * - During Bar 2 of each era, camera rests steadily at k + 0.5 for clear gag staging.
 */
export function computeCameraX(t: number): number {
  const clamped = clamp(t, 0, TOTAL_DURATION);
  const corridorEnd = INTRO_DURATION + ERAS.length * ERA_DURATION; // 131.0s

  // Border 0 is at t = 5.0 (x = 0.0). Camera pans from -0.5 to 0.0 over [4.0, 5.0].
  if (clamped < INTRO_DURATION - 1.0) {
    return -0.5;
  }
  if (clamped < INTRO_DURATION) {
    const u = smoothstep(INTRO_DURATION - 1.0, INTRO_DURATION, clamped);
    return lerp(-0.5, 0.0, u);
  }

  if (clamped >= corridorEnd) {
    return ERAS.length - 0.5;
  }

  const rel = clamped - INTRO_DURATION;
  const k = Math.min(ERAS.length - 1, Math.floor(rel / ERA_DURATION));
  const localT = rel - k * ERA_DURATION; // 0..6

  // First 1.0s of era: pan from k -> k + 0.5 (completing the crossing glide)
  if (localT < 1.0) {
    const u = smoothstep(0.0, 1.0, localT);
    return lerp(k, k + 0.5, u);
  }
  // Middle 4.0s of era (1.0..5.0): steady framed composition for Bar 2 gag
  if (localT <= 5.0) {
    return k + 0.5;
  }
  // Final 1.0s of era (5.0..6.0): pan from k + 0.5 -> k + 1.0 (except final Era 21 exits to Outro)
  if (k === ERAS.length - 1) {
    return k + 0.5;
  }
  const u = smoothstep(5.0, 6.0, localT);
  return lerp(k + 0.5, k + 1.0, u);
}

function evaluateOutro(t: number): OutroChoreographyState {
  const outroStart = INTRO_DURATION + ERAS.length * ERA_DURATION; // 131.0s
  if (t < outroStart - 0.5) {
    return {
      active: false,
      progress: 0,
      pullOut: 0,
      zoomToSouvenir: 0,
      flashIntensity: 0,
      flashCount: 0,
      subtitle1Opacity: 0,
      subtitle2Opacity: 0,
      ghostPeekProgress: 0,
      postmarkOpacity: 0,
    };
  }

  const local = clamp(t - outroStart, 0, OUTRO_DURATION); // 0..10s
  const progress = local / OUTRO_DURATION;

  // 0..1.2s: pull-out from final Era 21 into open two-page (3×4 per page) album spread
  const pullOut = smootherstep(0.0, 1.2, local);

  // 0.3..2.8s: Subtitle 1 ("到此为止，它已经悄悄逛完了 21 个时代。")
  const sub1In = smoothstep(0.25, 0.75, local);
  const sub1Out = 1 - smoothstep(2.4, 2.95, local);
  const subtitle1Opacity = clamp(sub1In * sub1Out, 0, 1);

  // 2.6..5.0s: Zoom smoothly into blank souvenir postcard #22
  const zoomToSouvenir = smootherstep(2.6, 5.0, local);

  // Shutter flashes on strong beats during zoom-in: 3.5s, 4.5s, 5.5s
  const flashTimes = [3.5, 4.5, 5.5];
  let flashIntensity = 0;
  let flashCount = 0;
  for (const ft of flashTimes) {
    if (local >= ft) {
      flashCount++;
      const dt = local - ft;
      if (dt >= 0 && dt < 0.42) {
        flashIntensity = Math.max(flashIntensity, Math.exp(-dt * 11.0));
      }
    }
  }

  // 5.8..10.0s: Subtitle 2 ("至于下一站去哪，小幽灵本人拒绝剧透。") lingers through final beat & postmark
  const subtitle2Opacity = smoothstep(5.8, 6.35, local);

  // 8.5..9.7s: Final beat — ghost peeks out behind souvenir postcard #22 border, waves, dashes across
  const ghostPeekProgress = clamp((local - 8.5) / 1.2, 0, 1);

  // 9.25..10.0s: Pale-blue ghost silhouette postmark stamped in center of postcard #22
  const postmarkOpacity = smoothstep(9.2, 9.6, local);

  return {
    active: t >= outroStart - 0.5,
    progress,
    pullOut,
    zoomToSouvenir,
    flashIntensity,
    flashCount,
    subtitle1Opacity,
    subtitle2Opacity,
    ghostPeekProgress,
    postmarkOpacity,
  };
}

export function evaluateTimeline(time: number): TimelineEvaluation {
  const clampedTime = clamp(time, 0, TOTAL_DURATION);
  const normalizedProgress = clampedTime / TOTAL_DURATION;

  const beatFloat = clampedTime / BEAT_DURATION;
  const beatIndex = Math.floor(beatFloat);
  const barIndex = Math.floor(clampedTime / BAR_DURATION);
  const beatPhase = beatFloat - beatIndex;
  const beatPulse = Math.exp(-beatPhase * 6.5);
  const barPhase = (clampedTime % BAR_DURATION) / BAR_DURATION;
  const downbeatPulse = Math.exp(-barPhase * 7.5);

  const segment = getSegmentAtTime(clampedTime);
  const localTime = clampedTime - segment.startTime;
  const localProgress = segment.duration > 0 ? clamp(localTime / segment.duration, 0, 1) : 0;
  const barInEra = segment.kind === 'era' ? Math.min(2, Math.floor(localTime / BAR_DURATION)) : 0;

  const cameraX = computeCameraX(clampedTime);

  // Determine which two adjacent panels occupy the viewport [cameraX - 0.5, cameraX + 0.5]
  // Panel -1 = Intro [-1, 0], Panel k (0..20) = Era k+1 [k, k+1]
  const leftEdge = cameraX - 0.5;
  const leftPanelIndex = Math.max(-1, Math.min(ERAS.length - 1, Math.floor(leftEdge + 1e-6)));
  const rightPanelIndex = Math.min(ERAS.length - 1, leftPanelIndex + 1);
  const seamWorldX = leftPanelIndex + 1;
  const seamScreenX = clamp(0.5 + (seamWorldX - cameraX), 0, 1);

  // Check nearest border crossing (borderIndex 0 at t=5, ..., borderIndex 20 at t=125)
  let nearestBorderIndex = -1;
  let nearestDist = Infinity;
  for (let b = 0; b < ERAS.length; b++) {
    const tBorder = INTRO_DURATION + b * ERA_DURATION;
    const d = Math.abs(clampedTime - tBorder);
    if (d < nearestDist) {
      nearestDist = d;
      nearestBorderIndex = b;
    }
  }

  let crossing: CrossingState;
  let cameraZoom = 1.0;

  if (nearestBorderIndex >= 0 && nearestDist <= CROSSING_HALF_WINDOW) {
    const tBorder = INTRO_DURATION + nearestBorderIndex * ERA_DURATION;
    const signedProgress = clamp((clampedTime - tBorder) / CROSSING_HALF_WINDOW, -1, 1);
    const borderWorldX = nearestBorderIndex;
    const borderScreenX = 0.5 + (borderWorldX - cameraX);

    // Ripple fires right as the ghost hits the border downbeat (tBorder - 0.08 .. tBorder + 0.65)
    const rippleProgress = clamp((clampedTime - (tBorder - 0.06)) / 0.72, 0, 1);
    const sparkIntensity = Math.exp(-Math.pow((clampedTime - tBorder) / 0.24, 2));

    // Gentle downbeat zoom push-in at crossing moment
    cameraZoom = 1.0 + 0.042 * Math.exp(-Math.pow((clampedTime - tBorder) / 0.34, 2));

    const enteringEra: EraMetadata = ERAS[nearestBorderIndex];
    const exitingEra: EraMetadata | null = nearestBorderIndex > 0 ? ERAS[nearestBorderIndex - 1] : null;
    const specialTransition: SpecialTransitionKind = exitingEra ? exitingEra.specialExitTransition : 'none';

    crossing = {
      active: true,
      borderIndex: nearestBorderIndex,
      borderWorldX,
      borderScreenX,
      signedProgress,
      rippleProgress,
      sparkIntensity,
      borderMaterial: enteringEra.borderMaterial,
      leftPanelIndex: nearestBorderIndex - 1,
      rightPanelIndex: nearestBorderIndex,
      specialTransition,
    };
  } else {
    crossing = {
      active: false,
      borderIndex: -1,
      borderWorldX: -10,
      borderScreenX: -1,
      signedProgress: 0,
      rippleProgress: 0,
      sparkIntensity: 0,
      borderMaterial: 'clay',
      leftPanelIndex,
      rightPanelIndex,
      specialTransition: 'none',
    };
  }

  const fpsCap = segment.era?.fpsCap ?? null;
  const quantizedEraLocalTime = segment.kind === 'era' ? quantizeTime(localTime, fpsCap) : localTime;

  // Intro visibility: full during Intro, smoothly exits as camera pans into Era 01 (4.0..5.85s)
  const introVisibility = clampedTime < INTRO_DURATION + 0.9 ? 1 - smoothstep(INTRO_DURATION, INTRO_DURATION + 0.85, clampedTime) : 0;

  // Outro visibility: smoothly enters around t = 130.65..131.45s
  const outroStart = INTRO_DURATION + ERAS.length * ERA_DURATION;
  const outroVisibility = smoothstep(outroStart - 0.35, outroStart + 0.45, clampedTime);
  const outro = evaluateOutro(clampedTime);

  return {
    time,
    clampedTime,
    normalizedProgress,
    beatFloat,
    beatIndex,
    barIndex,
    beatPhase,
    beatPulse,
    downbeatPulse,
    segment,
    segmentIndex: segment.segmentIndex,
    localTime,
    localProgress,
    barInEra,
    cameraX,
    cameraZoom,
    crossing,
    leftPanelIndex,
    rightPanelIndex,
    seamScreenX,
    quantizedEraLocalTime,
    introVisibility,
    outroVisibility,
    outro,
  };
}

/**
 * Resolves the exact panel textures, split X, and smooth border visibility for the master compositor.
 * Critically, when the seam finishes sweeping off the left edge (seamScreenX <= EDGE_EPS),
 * the entering `rightPanelIndex` occupies 99.9%+ of the viewport and MUST become the sole
 * full-screen panel rather than falling back to `leftPanelIndex` (which previously caused a
 * 1-2 frame full-screen flash of the exiting scene at the end of every entrance).
 */
export function resolveCompositorPanels(tl: TimelineEvaluation): ResolvedCompositorPanels {
  const leftIdx = tl.leftPanelIndex;
  const rightIdx = tl.rightPanelIndex;
  const seam = tl.seamScreenX;
  const EDGE_EPS = 0.001;
  const borderEraIndex = Math.max(0, Math.min(ERAS.length - 1, rightIdx));

  if (leftIdx === rightIdx || seam >= 1 - EDGE_EPS) {
    return {
      hasSplit: false,
      leftPanelIndex: leftIdx,
      rightPanelIndex: leftIdx,
      splitX: 1.5,
      borderEraIndex,
      borderVisibility: 0,
    };
  }

  if (seam <= EDGE_EPS) {
    return {
      hasSplit: false,
      leftPanelIndex: rightIdx,
      rightPanelIndex: rightIdx,
      splitX: 1.5,
      borderEraIndex,
      borderVisibility: 0,
    };
  }

  const borderVisibility = smoothstep(0.0, 0.025, seam) * (1 - smoothstep(0.975, 1.0, seam));
  return {
    hasSplit: true,
    leftPanelIndex: leftIdx,
    rightPanelIndex: rightIdx,
    splitX: seam,
    borderEraIndex,
    borderVisibility,
  };
}
