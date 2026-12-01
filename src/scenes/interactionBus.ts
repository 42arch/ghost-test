import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';
import { resolveCompositorPanels, type TimelineEvaluation } from '../timeline/timeline';
import { getGhostState } from '../rig/ghostRig';
import {
  evaluateDevToolsChoreography,
  evaluateStainedGlassChoreography,
} from './stage2Choreography';
import {
  evaluateHalftoneChoreography,
  evaluatePapercutChoreography,
} from './stage3Choreography';
import {
  createInitialTassiliState,
  hasActiveTassiliTransient,
  recordTassiliClick,
  updateTassiliPointer,
  type TassiliInteractionState,
} from './tassiliInteraction';
import {
  createInitialClayState,
  hasActiveClayTransient,
  recordClayClick,
  updateClayPointer,
  type ClayInteractionState,
} from './clayInteraction';
import {
  beginEgyptPapyrusPointerDown,
  createInitialEgyptPapyrusState,
  endEgyptPapyrusPointerUp,
  hasActiveEgyptPapyrusTransient,
  recordEgyptPapyrusClick,
  updateEgyptPapyrusPointer,
  type EgyptPapyrusInteractionState,
} from './egyptPapyrusInteraction';
import {
  beginRenaissancePointerDown,
  createInitialRenaissanceParchmentState,
  endRenaissancePointerUp,
  hasActiveRenaissanceParchmentTransient,
  recordRenaissanceParchmentClick,
  updateRenaissanceParchmentPointer,
  type RenaissanceParchmentInteractionState,
} from './renaissanceParchmentInteraction';
import {
  beginStainedGlassPointerDown,
  createInitialStainedGlassState,
  endStainedGlassPointerUp,
  hasActiveStainedGlassTransient,
  recordStainedGlassClick,
  updateStainedGlassPointer,
  type StainedGlassInteractionState,
} from './stainedGlassInteraction';
import {
  beginEmbroideryPointerDown,
  createInitialEmbroideryState,
  endEmbroideryPointerUp,
  hasActiveEmbroideryTransient,
  recordEmbroideryClick,
  updateEmbroideryPointer,
  type EmbroideryInteractionState,
} from './embroideryInteraction';
import {
  beginZoetropePointerDown,
  createInitialZoetropeState,
  endZoetropePointerUp,
  hasActiveZoetropeTransient,
  recordZoetropeClick,
  updateZoetropePointer,
  type ZoetropeInteractionState,
} from './zoetropeInteraction';
import {
  createInitialBauhausState,
  hasActiveBauhausTransient,
  recordBauhausClick,
  updateBauhausPointer,
  type BauhausInteractionState,
} from './bauhausInteraction';
import {
  createInitialOscilloscopeState,
  hasActiveOscilloscopeTransient,
  recordOscilloscopeClick,
  updateOscilloscopePointer,
  type OscilloscopeInteractionState,
} from './oscilloscopeInteraction';
import {
  createInitialPixelGameState,
  hasActivePixelGameTransient,
  recordPixelGameClick,
  updatePixelGamePointer,
  type PixelGameInteractionState,
} from './pixelGameInteraction';
import {
  createInitialLowpolyState,
  hasActiveLowpolyTransient,
  recordLowpolyClick,
  updateLowpolyPointer,
  type LowpolyInteractionState,
} from './lowpolyInteraction';
import {
  beginClaymationPointerDown,
  createInitialClaymationState,
  endClaymationPointerUp,
  evaluateClayGhostOffset,
  hasActiveClaymationTransient,
  recordClaymationClick,
  updateClaymationPointer,
  type ClaymationInteractionState,
} from './claymationInteraction';
import {
  createInitialY2kState,
  hasActiveY2kTransient,
  recordY2kClick,
  updateY2kPointer,
  type Y2kInteractionState,
} from './y2kInteraction';
import {
  createInitialPapercutState,
  hasActivePapercutTransient,
  recordPapercutClick,
  updatePapercutPointer,
  type PapercutInteractionState,
} from './papercutInteraction';
import {
  createInitialParticlesState,
  hasActiveParticlesTransient,
  recordParticlesClick,
  setParticlesPointerDown,
  updateParticlesPointer,
  type ParticlesInteractionState,
} from './particlesInteraction';
import {
  beginDevtoolsPointerDown,
  computeDevtoolsGhostBox,
  createInitialDevtoolsState,
  endDevtoolsPointerUp,
  hasActiveDevtoolsTransient,
  updateDevtoolsPointer,
  type DevtoolsInteractionState,
} from './devtoolsInteraction';
import {
  beginCyanotypePointerDown,
  createInitialCyanotypeState,
  endCyanotypePointerUp,
  hasActiveCyanotypeTransient,
  recordCyanotypeClick,
  updateCyanotypePointer,
  type CyanotypeInteractionState,
} from './cyanotypeInteraction';
import {
  beginRubberhosePointerDown,
  createInitialRubberhoseState,
  endRubberhosePointerUp,
  hasActiveRubberhoseTransient,
  recordRubberhoseClick,
  updateRubberhosePointer,
  type RubberhoseInteractionState,
} from './rubberhoseInteraction';
import {
  beginHalftonePointerDown,
  createInitialHalftoneState,
  endHalftonePointerUp,
  hasActiveHalftoneTransient,
  recordHalftoneClick,
  updateHalftonePointer,
  type HalftoneInteractionState,
} from './halftoneInteraction';
import {
  createInitialNeonState,
  hasActiveNeonTransient,
  recordNeonClick,
  updateNeonPointer,
  type NeonInteractionState,
} from './neonInteraction';
import {
  beginTiktokPointerDown,
  createInitialTiktokState,
  endTiktokPointerUp,
  hasActiveTiktokTransient,
  recordTiktokClick,
  triggerTiktokSwipe,
  updateTiktokPointer,
  type TiktokInteractionState,
} from './tiktokInteraction';

export interface SceneInteractionHub {
  tassili: TassiliInteractionState;
  clay: ClayInteractionState;
  egyptPapyrus: EgyptPapyrusInteractionState;
  stainedGlass: StainedGlassInteractionState;
  embroidery: EmbroideryInteractionState;
  renaissanceParchment: RenaissanceParchmentInteractionState;
  zoetrope: ZoetropeInteractionState;
  cyanotype: CyanotypeInteractionState;
  bauhaus: BauhausInteractionState;
  rubberhose: RubberhoseInteractionState;
  halftone: HalftoneInteractionState;
  oscilloscope: OscilloscopeInteractionState;
  neon: NeonInteractionState;
  pixel8bit: PixelGameInteractionState;
  lowpoly: LowpolyInteractionState;
  claymation: ClaymationInteractionState;
  y2k: Y2kInteractionState;
  papercut: PapercutInteractionState;
  tiktok: TiktokInteractionState;
  particles: ParticlesInteractionState;
  devtools: DevtoolsInteractionState;
}

const INTERACTIVE_SLUGS = new Set<string>([
  'tassili',
  'clay',
  'egyptPapyrus',
  'stained-glass',
  'embroidery',
  'renaissanceParchment',
  'zoetrope',
  'cyanotype',
  'bauhaus',
  'rubberhose',
  'halftone',
  'oscilloscope',
  'neon',
  'pixel8bit',
  'lowpoly',
  'claymation',
  'y2k-os',
  'papercut',
  'tiktok',
  'particles',
  'devtools',
]);

export function createInitialInteractionHub(): SceneInteractionHub {
  return {
    tassili: createInitialTassiliState(),
    clay: createInitialClayState(),
    egyptPapyrus: createInitialEgyptPapyrusState(),
    stainedGlass: createInitialStainedGlassState(),
    embroidery: createInitialEmbroideryState(),
    renaissanceParchment: createInitialRenaissanceParchmentState(),
    zoetrope: createInitialZoetropeState(),
    cyanotype: createInitialCyanotypeState(),
    bauhaus: createInitialBauhausState(),
    rubberhose: createInitialRubberhoseState(),
    halftone: createInitialHalftoneState(),
    oscilloscope: createInitialOscilloscopeState(),
    neon: createInitialNeonState(),
    pixel8bit: createInitialPixelGameState(),
    lowpoly: createInitialLowpolyState(),
    claymation: createInitialClaymationState(),
    y2k: createInitialY2kState(),
    papercut: createInitialPapercutState(),
    tiktok: createInitialTiktokState(),
    particles: createInitialParticlesState(),
    devtools: createInitialDevtoolsState(),
  };
}

export function isEraSlugInteractive(slug: string): boolean {
  return INTERACTIVE_SLUGS.has(slug);
}

export interface ActiveInteractiveEra {
  eraIndex: number;
  slug: string;
  eraLocalTime: number;
  panelOffsetNormX: number;
}

/**
 * Determines which visible era panel(s) should receive pointer/click events at the current timeline state.
 * During cross-frame splits, picks the panel containing `nx` (left of `splitX` vs right of `splitX`).
 */
export function resolveTargetInteractiveEra(
  tl: TimelineEvaluation,
  nx = 0.5,
): ActiveInteractiveEra | null {
  if (tl.introVisibility >= 0.95 || tl.outroVisibility >= 0.05) {
    return null;
  }
  const resolved = resolveCompositorPanels(tl);
  const chosenIdx =
    resolved.hasSplit && nx >= resolved.splitX
      ? resolved.rightPanelIndex
      : resolved.leftPanelIndex;

  if (chosenIdx < 0 || chosenIdx >= ERAS.length) {
    return null;
  }
  const era = ERAS[chosenIdx];
  if (!INTERACTIVE_SLUGS.has(era.slug)) {
    return null;
  }
  const eraStart = INTRO_DURATION + chosenIdx * ERA_DURATION;
  const eraLocalTime = Math.max(0, tl.clampedTime - eraStart);
  const panelOffsetNormX = chosenIdx + 0.5 - tl.cameraX;
  return {
    eraIndex: chosenIdx,
    slug: era.slug,
    eraLocalTime,
    panelOffsetNormX,
  };
}

export function isTimelineStageInteractive(tl: TimelineEvaluation): boolean {
  if (tl.introVisibility >= 0.95 || tl.outroVisibility >= 0.05) {
    return false;
  }
  const leftEra = tl.leftPanelIndex >= 0 ? ERAS[tl.leftPanelIndex] : null;
  const rightEra = tl.rightPanelIndex >= 0 ? ERAS[tl.rightPanelIndex] : null;
  return Boolean(
    (leftEra && INTERACTIVE_SLUGS.has(leftEra.slug)) ||
      (rightEra && INTERACTIVE_SLUGS.has(rightEra.slug)),
  );
}

function getDevtoolsBoxForTimeline(
  hub: SceneInteractionHub,
  tl: TimelineEvaluation,
  w: number,
  h: number,
  eraLocalTime: number,
) {
  const ghost = getGhostState(tl.clampedTime, tl);
  const choreo = evaluateDevToolsChoreography(eraLocalTime, ghost.floatPhase);
  const effSx = ghost.scaleX * (hub.devtools.customScaleX ?? choreo.stretchScaleX);
  const effSy = ghost.scaleY * (hub.devtools.customScaleY ?? choreo.stretchScaleY);
  return computeDevtoolsGhostBox(w, h, ghost.screenX, ghost.screenY, effSx, effSy);
}

export function handleHubPointerMove(
  hub: SceneInteractionHub,
  nx: number,
  ny: number,
  w: number,
  h: number,
  tl: TimelineEvaluation,
  nowMs = Date.now(),
): { nextHub: SceneInteractionHub; cursor: string; interactive: boolean } {
  const target = resolveTargetInteractiveEra(tl, nx);
  if (!target) {
    return { nextHub: hub, cursor: 'default', interactive: false };
  }

  const panelOffsetX = target.panelOffsetNormX * w;

  switch (target.slug) {
    case 'tassili':
      return {
        nextHub: { ...hub, tassili: updateTassiliPointer(hub.tassili, nx, ny, true) },
        cursor: 'pointer',
        interactive: true,
      };
    case 'clay': {
      const next = updateClayPointer(hub.clay, nx, ny, true, w, h, panelOffsetX);
      const cursor =
        next.hoveredTarget === 'scribe'
          ? 'pointer'
          : next.hoveredTarget === 'tablet'
            ? 'crosshair'
            : 'default';
      return {
        nextHub: { ...hub, clay: next },
        cursor,
        interactive: true,
      };
    }
    case 'egyptPapyrus': {
      const next = updateEgyptPapyrusPointer(
        hub.egyptPapyrus,
        nx,
        ny,
        true,
        w,
        h,
        panelOffsetX,
        nowMs,
      );
      const cursor = next.draggingScepter
        ? 'grabbing'
        : next.hoveredTarget === 'scepter'
          ? 'grab'
          : next.hoveredTarget === 'pharaoh' ||
              next.hoveredTarget === 'cartouche' ||
              next.hoveredTarget === 'attendant'
            ? 'pointer'
            : next.hoveredTarget === 'scroll'
              ? 'crosshair'
              : 'default';
      return {
        nextHub: { ...hub, egyptPapyrus: next },
        cursor,
        interactive: true,
      };
    }
    case 'renaissanceParchment': {
      const next = updateRenaissanceParchmentPointer(
        hub.renaissanceParchment,
        nx,
        ny,
        true,
        w,
        h,
        panelOffsetX,
        nowMs,
      );
      const cursor = next.draggingQuill
        ? 'grabbing'
        : next.hoveredTarget === 'quill'
          ? 'grab'
          : next.hoveredTarget === 'folio'
            ? 'crosshair'
            : next.hoveredTarget
              ? 'pointer'
              : 'default';
      return {
        nextHub: { ...hub, renaissanceParchment: next },
        cursor,
        interactive: true,
      };
    }
    case 'stained-glass': {
      const choreo = evaluateStainedGlassChoreography(target.eraLocalTime);
      const next = updateStainedGlassPointer(
        hub.stainedGlass,
        nx,
        ny,
        true,
        w,
        h,
        panelOffsetX,
        choreo.prismTiltRad,
      );
      const cursor = next.draggingPrism
        ? 'grabbing'
        : next.hoveredTarget === 'prism'
          ? 'grab'
          : next.hoveredTarget
            ? 'pointer'
            : 'default';
      return {
        nextHub: { ...hub, stainedGlass: next },
        cursor,
        interactive: true,
      };
    }
    case 'embroidery': {
      const next = updateEmbroideryPointer(hub.embroidery, nx, ny, true, w, h, panelOffsetX);
      const cursor = next.draggingThread
        ? 'grabbing'
        : next.hoveredTarget === 'thread'
          ? 'grab'
          : next.hoveredTarget
            ? 'pointer'
            : 'default';
      return {
        nextHub: { ...hub, embroidery: next },
        cursor,
        interactive: true,
      };
    }
    case 'zoetrope': {
      const next = updateZoetropePointer(hub.zoetrope, nx, ny, true, h);
      const cursor = next.draggingDrum
        ? 'grabbing'
        : next.hoveredTarget === 'drum'
          ? 'grab'
          : next.hoveredTarget === 'brass-rim'
            ? 'pointer'
            : 'default';
      return {
        nextHub: { ...hub, zoetrope: next },
        cursor,
        interactive: true,
      };
    }
    case 'cyanotype': {
      const next = updateCyanotypePointer(hub.cyanotype, nx, ny, true, w, h, panelOffsetX);
      const cursor = next.draggingCompass
        ? 'grabbing'
        : next.hoveredTarget === 'compass'
          ? 'grab'
          : next.hoveredTarget
            ? 'pointer'
            : 'default';
      return {
        nextHub: { ...hub, cyanotype: next },
        cursor,
        interactive: true,
      };
    }
    case 'bauhaus': {
      const next = updateBauhausPointer(
        hub.bauhaus,
        nx,
        ny,
        true,
        w,
        h,
        target.panelOffsetNormX,
      );
      return {
        nextHub: { ...hub, bauhaus: next },
        cursor: next.hoveredZone ? 'pointer' : 'default',
        interactive: true,
      };
    }
    case 'rubberhose': {
      const next = updateRubberhosePointer(hub.rubberhose, nx, ny, true, w, h, panelOffsetX);
      const cursor = next.draggingShade
        ? 'grabbing'
        : next.hoveredTarget === 'lampshade'
          ? 'grab'
          : next.hoveredTarget
            ? 'pointer'
            : 'default';
      return {
        nextHub: { ...hub, rubberhose: next },
        cursor,
        interactive: true,
      };
    }
    case 'halftone': {
      const choreo = evaluateHalftoneChoreography(target.eraLocalTime);
      const ghost = getGhostState(tl.clampedTime, tl);
      const next = updateHalftonePointer(
        hub.halftone,
        nx,
        ny,
        true,
        w,
        h,
        choreo,
        ghost.screenX,
        ghost.screenY,
        panelOffsetX,
      );
      const cursor = next.draggingExclamation
        ? 'grabbing'
        : next.hoveredTarget === 'exclamation'
          ? 'grab'
          : next.hoveredTarget
            ? 'pointer'
            : 'default';
      return {
        nextHub: { ...hub, halftone: next },
        cursor,
        interactive: true,
      };
    }
    case 'oscilloscope': {
      const next = updateOscilloscopePointer(
        hub.oscilloscope,
        nx,
        ny,
        true,
        w,
        h,
        target.panelOffsetNormX,
      );
      return {
        nextHub: { ...hub, oscilloscope: next },
        cursor: next.hoveredTarget ? 'pointer' : 'default',
        interactive: true,
      };
    }
    case 'neon': {
      const next = updateNeonPointer(hub.neon, nx, ny, true, w, h, panelOffsetX);
      return {
        nextHub: { ...hub, neon: next },
        cursor: next.hoveredTarget ? 'pointer' : 'default',
        interactive: true,
      };
    }
    case 'pixel8bit': {
      const next = updatePixelGamePointer(
        hub.pixel8bit,
        nx,
        ny,
        true,
        w,
        h,
        target.eraLocalTime,
        panelOffsetX,
      );
      return {
        nextHub: { ...hub, pixel8bit: next },
        cursor: next.hoveredTarget ? 'pointer' : 'default',
        interactive: true,
      };
    }
    case 'lowpoly': {
      const next = updateLowpolyPointer(
        hub.lowpoly,
        nx,
        ny,
        true,
        w,
        h,
        target.panelOffsetNormX,
      );
      return {
        nextHub: { ...hub, lowpoly: next },
        cursor: next.hoveredTarget ? 'pointer' : 'default',
        interactive: true,
      };
    }
    case 'claymation': {
      const ghost = getGhostState(tl.clampedTime, tl);
      const { offsetX, offsetY } = evaluateClayGhostOffset(hub.claymation, nowMs);
      const next = updateClaymationPointer(
        hub.claymation,
        nx,
        ny,
        true,
        w,
        h,
        panelOffsetX,
        ghost.screenX + offsetX,
        ghost.screenY + offsetY,
      );
      const cursor =
        next.draggingSculpture || next.draggingGhost
          ? 'grabbing'
          : next.hoveredTarget === 'turntable' || next.hoveredTarget === 'ghost'
            ? 'grab'
            : next.hoveredTarget === 'stage'
              ? 'crosshair'
              : next.hoveredTarget
                ? 'pointer'
                : 'default';
      return {
        nextHub: { ...hub, claymation: next },
        cursor,
        interactive: true,
      };
    }
    case 'y2k-os': {
      const next = updateY2kPointer(hub.y2k, nx, ny, true, w, h, target.panelOffsetNormX);
      return {
        nextHub: { ...hub, y2k: next },
        cursor: next.hoveredCanvasNorm ? 'crosshair' : next.hoveredIcon ? 'pointer' : 'default',
        interactive: true,
      };
    }
    case 'papercut': {
      const next = updatePapercutPointer(hub.papercut, nx, ny, true, w, h, panelOffsetX);
      return {
        nextHub: { ...hub, papercut: next },
        cursor: next.hoveredTarget ? 'pointer' : 'default',
        interactive: true,
      };
    }
    case 'tiktok': {
      const next = updateTiktokPointer(hub.tiktok, nx, ny, true, w, h, panelOffsetX, nowMs);
      const cursor = next.draggingFeed
        ? 'grabbing'
        : next.hoveredTarget === 'feed'
          ? 'grab'
          : next.hoveredTarget
            ? 'pointer'
            : 'default';
      return {
        nextHub: { ...hub, tiktok: next },
        cursor,
        interactive: true,
      };
    }
    case 'particles': {
      const next = updateParticlesPointer(hub.particles, nx, ny, true);
      return {
        nextHub: { ...hub, particles: next },
        cursor: next.pointerDown ? 'grabbing' : 'crosshair',
        interactive: true,
      };
    }
    case 'devtools': {
      const box = getDevtoolsBoxForTimeline(hub, tl, w, h, target.eraLocalTime);
      const next = updateDevtoolsPointer(hub.devtools, nx, ny, true, w, h, box);
      const cursor =
        next.draggingHandle || next.hoveredTarget === 'handle-se'
          ? 'nwse-resize'
          : next.hoveredTarget === 'ghost-body'
            ? 'pointer'
            : 'default';
      return {
        nextHub: { ...hub, devtools: next },
        cursor,
        interactive: true,
      };
    }
    default:
      return { nextHub: hub, cursor: 'default', interactive: false };
  }
}

export function handleHubPointerDown(
  hub: SceneInteractionHub,
  nx: number,
  ny: number,
  w: number,
  h: number,
  tl: TimelineEvaluation,
  nowMs: number,
): { nextHub: SceneInteractionHub; changed: boolean; dragging: boolean } {
  const target = resolveTargetInteractiveEra(tl, nx);
  if (!target) {
    return { nextHub: hub, changed: false, dragging: false };
  }

  const panelOffsetX = target.panelOffsetNormX * w;

  if (target.slug === 'egyptPapyrus') {
    const outcome = beginEgyptPapyrusPointerDown(
      hub.egyptPapyrus,
      nx,
      ny,
      w,
      h,
      nowMs,
      panelOffsetX,
    );
    return {
      nextHub: { ...hub, egyptPapyrus: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'renaissanceParchment') {
    const outcome = beginRenaissancePointerDown(
      hub.renaissanceParchment,
      nx,
      ny,
      w,
      h,
      nowMs,
      panelOffsetX,
    );
    return {
      nextHub: { ...hub, renaissanceParchment: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'stained-glass') {
    const choreo = evaluateStainedGlassChoreography(target.eraLocalTime);
    const outcome = beginStainedGlassPointerDown(
      hub.stainedGlass,
      nx,
      ny,
      w,
      h,
      nowMs,
      panelOffsetX,
      choreo.prismTiltRad,
    );
    return {
      nextHub: { ...hub, stainedGlass: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'embroidery') {
    const outcome = beginEmbroideryPointerDown(hub.embroidery, nx, ny, w, h, panelOffsetX);
    return {
      nextHub: { ...hub, embroidery: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'zoetrope') {
    const outcome = beginZoetropePointerDown(hub.zoetrope, nx, ny, h);
    return {
      nextHub: { ...hub, zoetrope: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'cyanotype') {
    const outcome = beginCyanotypePointerDown(hub.cyanotype, nx, ny, w, h, panelOffsetX);
    return {
      nextHub: { ...hub, cyanotype: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'rubberhose') {
    const outcome = beginRubberhosePointerDown(hub.rubberhose, nx, ny, w, h, panelOffsetX);
    return {
      nextHub: { ...hub, rubberhose: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'halftone') {
    const choreo = evaluateHalftoneChoreography(target.eraLocalTime);
    const ghost = getGhostState(tl.clampedTime, tl);
    const outcome = beginHalftonePointerDown(
      hub.halftone,
      nx,
      ny,
      w,
      h,
      choreo,
      ghost.screenX,
      ghost.screenY,
      panelOffsetX,
    );
    return {
      nextHub: { ...hub, halftone: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'claymation') {
    const ghost = getGhostState(tl.clampedTime, tl);
    const { offsetX, offsetY } = evaluateClayGhostOffset(hub.claymation, nowMs);
    const outcome = beginClaymationPointerDown(
      hub.claymation,
      nx,
      ny,
      w,
      h,
      panelOffsetX,
      ghost.screenX + offsetX,
      ghost.screenY + offsetY,
    );
    return {
      nextHub: { ...hub, claymation: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'tiktok') {
    const outcome = beginTiktokPointerDown(hub.tiktok, nx, ny, w, h, nowMs, panelOffsetX);
    return {
      nextHub: { ...hub, tiktok: outcome.nextState },
      changed: outcome.startedDrag,
      dragging: outcome.startedDrag,
    };
  }

  if (target.slug === 'particles') {
    return {
      nextHub: {
        ...hub,
        particles: setParticlesPointerDown(hub.particles, nx, ny, true),
      },
      changed: true,
      dragging: true,
    };
  }

  if (target.slug === 'devtools') {
    const box = getDevtoolsBoxForTimeline(hub, tl, w, h, target.eraLocalTime);
    const outcome = beginDevtoolsPointerDown(hub.devtools, nx, ny, w, h, box, nowMs);
    return {
      nextHub: { ...hub, devtools: outcome.nextState },
      changed: outcome.startedDrag || outcome.winked,
      dragging: outcome.startedDrag,
    };
  }

  return { nextHub: hub, changed: false, dragging: false };
}

export function handleHubPointerUp(
  hub: SceneInteractionHub,
  nowMs = Date.now(),
): { nextHub: SceneInteractionHub; changed: boolean; playSfx?: boolean } {
  const wasScepterDragging = hub.egyptPapyrus.draggingScepter;
  const wasQuillDragging = hub.renaissanceParchment.draggingQuill;
  const wasPrismDragging = hub.stainedGlass.draggingPrism;
  const wasThreadDragging = hub.embroidery.draggingThread;
  const wasDrumDragging = hub.zoetrope.draggingDrum;
  const wasCompassDragging = hub.cyanotype.draggingCompass;
  const wasShadeDragging = hub.rubberhose.draggingShade;
  const wasExclamationDragging = hub.halftone.draggingExclamation;
  const wasSculptureDragging = hub.claymation.draggingSculpture || hub.claymation.draggingGhost;
  const wasTiktokDragging = hub.tiktok.draggingFeed;
  const wasParticlesDown = hub.particles.pointerDown;
  const wasDevtoolsDragging = hub.devtools.draggingHandle;
  if (
    !wasScepterDragging &&
    !wasQuillDragging &&
    !wasPrismDragging &&
    !wasThreadDragging &&
    !wasDrumDragging &&
    !wasCompassDragging &&
    !wasShadeDragging &&
    !wasExclamationDragging &&
    !wasSculptureDragging &&
    !wasTiktokDragging &&
    !wasParticlesDown &&
    !wasDevtoolsDragging
  ) {
    return { nextHub: hub, changed: false };
  }
  const egyptOutcome = wasScepterDragging
    ? endEgyptPapyrusPointerUp(hub.egyptPapyrus, nowMs)
    : null;
  const renaissanceOutcome = wasQuillDragging
    ? endRenaissancePointerUp(hub.renaissanceParchment, nowMs)
    : null;
  const claymationOutcome = wasSculptureDragging
    ? endClaymationPointerUp(hub.claymation, nowMs)
    : null;
  const tiktokOutcome = wasTiktokDragging ? endTiktokPointerUp(hub.tiktok, nowMs) : null;
  return {
    nextHub: {
      ...hub,
      egyptPapyrus: egyptOutcome ? egyptOutcome.nextState : hub.egyptPapyrus,
      renaissanceParchment: renaissanceOutcome
        ? renaissanceOutcome.nextState
        : hub.renaissanceParchment,
      stainedGlass: wasPrismDragging
        ? endStainedGlassPointerUp(hub.stainedGlass, nowMs)
        : hub.stainedGlass,
      embroidery: wasThreadDragging
        ? endEmbroideryPointerUp(hub.embroidery, nowMs)
        : hub.embroidery,
      zoetrope: wasDrumDragging
        ? endZoetropePointerUp(hub.zoetrope, nowMs)
        : hub.zoetrope,
      cyanotype: wasCompassDragging
        ? endCyanotypePointerUp(hub.cyanotype, nowMs)
        : hub.cyanotype,
      rubberhose: wasShadeDragging
        ? endRubberhosePointerUp(hub.rubberhose, nowMs)
        : hub.rubberhose,
      halftone: wasExclamationDragging
        ? endHalftonePointerUp(hub.halftone, nowMs)
        : hub.halftone,
      claymation: claymationOutcome ? claymationOutcome.nextState : hub.claymation,
      tiktok: tiktokOutcome ? tiktokOutcome.nextState : hub.tiktok,
      particles: wasParticlesDown
        ? setParticlesPointerDown(hub.particles, hub.particles.pointerX, hub.particles.pointerY, false)
        : hub.particles,
      devtools: wasDevtoolsDragging ? endDevtoolsPointerUp(hub.devtools) : hub.devtools,
    },
    changed: true,
    playSfx: Boolean(
      egyptOutcome?.triggeredRitual ||
        renaissanceOutcome?.drewStroke ||
        claymationOutcome?.sculpted ||
        tiktokOutcome?.committedSwipe,
    ),
  };
}

export function handleHubPointerLeave(
  hub: SceneInteractionHub,
  w: number,
  h: number,
  tl: TimelineEvaluation,
): SceneInteractionHub {
  const dummyBox = computeDevtoolsGhostBox(w || 1280, h || 720, 0.5, 0.5, 1, 1);
  const dummyHalftone = evaluateHalftoneChoreography(0);
  return {
    tassili: updateTassiliPointer(hub.tassili, 0.5, 0.5, false),
    clay: updateClayPointer(hub.clay, 0.5, 0.5, false, w, h, 0),
    egyptPapyrus: updateEgyptPapyrusPointer(hub.egyptPapyrus, 0.5, 0.5, false, w, h, 0),
    stainedGlass: updateStainedGlassPointer(hub.stainedGlass, 0.5, 0.5, false, w, h, 0),
    embroidery: updateEmbroideryPointer(hub.embroidery, 0.5, 0.5, false, w, h, 0),
    renaissanceParchment: updateRenaissanceParchmentPointer(
      hub.renaissanceParchment,
      0.5,
      0.5,
      false,
      w,
      h,
      0,
    ),
    zoetrope: updateZoetropePointer(hub.zoetrope, 0.5, 0.5, false, h),
    cyanotype: updateCyanotypePointer(hub.cyanotype, 0.5, 0.5, false, w, h, 0),
    bauhaus: updateBauhausPointer(hub.bauhaus, 0.5, 0.5, false, w, h, 0),
    rubberhose: updateRubberhosePointer(hub.rubberhose, 0.5, 0.5, false, w, h, 0),
    halftone: updateHalftonePointer(hub.halftone, 0.5, 0.5, false, w, h, dummyHalftone, 0.5, 0.5, 0),
    oscilloscope: updateOscilloscopePointer(hub.oscilloscope, 0.5, 0.5, false, w, h, 0),
    neon: updateNeonPointer(hub.neon, 0.5, 0.5, false, w, h, 0),
    pixel8bit: updatePixelGamePointer(hub.pixel8bit, 0.5, 0.5, false, w, h, 0, 0),
    lowpoly: updateLowpolyPointer(hub.lowpoly, 0.5, 0.5, false, w, h, 0),
    claymation: updateClaymationPointer(hub.claymation, 0.5, 0.5, false, w, h, 0),
    y2k: updateY2kPointer(hub.y2k, 0.5, 0.5, false, w, h, 0),
    papercut: updatePapercutPointer(hub.papercut, 0.5, 0.5, false, w, h, 0),
    tiktok: updateTiktokPointer(hub.tiktok, 0.5, 0.5, false, w, h, 0),
    particles: updateParticlesPointer(hub.particles, 0.5, 0.5, false),
    devtools: updateDevtoolsPointer(
      hub.devtools,
      0.5,
      0.5,
      false,
      w,
      h,
      tl ? dummyBox : dummyBox,
    ),
  };
}

export function handleHubClick(
  hub: SceneInteractionHub,
  nx: number,
  ny: number,
  w: number,
  h: number,
  tl: TimelineEvaluation,
  nowMs: number,
): { nextHub: SceneInteractionHub; changed: boolean } {
  const target = resolveTargetInteractiveEra(tl, nx);
  if (!target) {
    return { nextHub: hub, changed: false };
  }
  const panelOffsetX = target.panelOffsetNormX * w;

  switch (target.slug) {
    case 'tassili': {
      const wallOffsetNorm = (0.5 - tl.cameraX) * 0.42;
      const outcome = recordTassiliClick(hub.tassili, nx - wallOffsetNorm, ny, nowMs);
      return {
        nextHub: { ...hub, tassili: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'clay': {
      const outcome = recordClayClick(hub.clay, nx, ny, w, h, nowMs, panelOffsetX);
      return {
        nextHub: { ...hub, clay: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'egyptPapyrus': {
      const outcome = recordEgyptPapyrusClick(
        hub.egyptPapyrus,
        nx,
        ny,
        w,
        h,
        nowMs,
        panelOffsetX,
      );
      return {
        nextHub: { ...hub, egyptPapyrus: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'renaissanceParchment': {
      const outcome = recordRenaissanceParchmentClick(
        hub.renaissanceParchment,
        nx,
        ny,
        w,
        h,
        nowMs,
        panelOffsetX,
      );
      return {
        nextHub: { ...hub, renaissanceParchment: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'stained-glass': {
      const choreo = evaluateStainedGlassChoreography(target.eraLocalTime);
      const outcome = recordStainedGlassClick(
        hub.stainedGlass,
        nx,
        ny,
        w,
        h,
        nowMs,
        panelOffsetX,
        choreo.prismTiltRad,
      );
      return {
        nextHub: { ...hub, stainedGlass: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'embroidery': {
      const outcome = recordEmbroideryClick(hub.embroidery, nx, ny, w, h, nowMs, panelOffsetX);
      return {
        nextHub: { ...hub, embroidery: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'zoetrope': {
      const outcome = recordZoetropeClick(hub.zoetrope, nx, ny, h, nowMs);
      return {
        nextHub: { ...hub, zoetrope: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'cyanotype': {
      const outcome = recordCyanotypeClick(hub.cyanotype, nx, ny, w, h, nowMs, panelOffsetX);
      return {
        nextHub: { ...hub, cyanotype: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'bauhaus': {
      const outcome = recordBauhausClick(
        hub.bauhaus,
        nx,
        ny,
        w,
        h,
        nowMs,
        target.panelOffsetNormX,
      );
      return {
        nextHub: { ...hub, bauhaus: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'rubberhose': {
      const outcome = recordRubberhoseClick(hub.rubberhose, nx, ny, w, h, nowMs, panelOffsetX);
      return {
        nextHub: { ...hub, rubberhose: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'halftone': {
      const choreo = evaluateHalftoneChoreography(target.eraLocalTime);
      const ghost = getGhostState(tl.clampedTime, tl);
      const outcome = recordHalftoneClick(
        hub.halftone,
        nx,
        ny,
        w,
        h,
        choreo,
        ghost.screenX,
        ghost.screenY,
        nowMs,
        panelOffsetX,
      );
      return {
        nextHub: { ...hub, halftone: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'oscilloscope': {
      const outcome = recordOscilloscopeClick(
        hub.oscilloscope,
        nx,
        ny,
        w,
        h,
        nowMs,
        target.panelOffsetNormX,
      );
      return {
        nextHub: { ...hub, oscilloscope: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'neon': {
      const outcome = recordNeonClick(hub.neon, nx, ny, w, h, nowMs, panelOffsetX);
      return {
        nextHub: { ...hub, neon: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'pixel8bit': {
      const outcome = recordPixelGameClick(
        hub.pixel8bit,
        nx,
        ny,
        w,
        h,
        target.eraLocalTime,
        nowMs,
        panelOffsetX,
      );
      return {
        nextHub: { ...hub, pixel8bit: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'lowpoly': {
      const outcome = recordLowpolyClick(
        hub.lowpoly,
        nx,
        ny,
        w,
        h,
        nowMs,
        target.panelOffsetNormX,
      );
      return {
        nextHub: { ...hub, lowpoly: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'claymation': {
      const outcome = recordClaymationClick(
        hub.claymation,
        nx,
        ny,
        w,
        h,
        nowMs,
        panelOffsetX,
      );
      return {
        nextHub: { ...hub, claymation: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'y2k-os': {
      const outcome = recordY2kClick(
        hub.y2k,
        nx,
        ny,
        w,
        h,
        nowMs,
        target.panelOffsetNormX,
      );
      return {
        nextHub: { ...hub, y2k: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'papercut': {
      const choreo = evaluatePapercutChoreography(target.eraLocalTime);
      const outcome = recordPapercutClick(
        hub.papercut,
        nx,
        ny,
        w,
        h,
        choreo.lightboxGlow,
        nowMs,
        panelOffsetX,
      );
      return {
        nextHub: { ...hub, papercut: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'tiktok': {
      const outcome = recordTiktokClick(hub.tiktok, nx, ny, w, h, nowMs, panelOffsetX);
      return {
        nextHub: { ...hub, tiktok: outcome.nextState },
        changed: outcome.kind !== 'ignored',
      };
    }
    case 'particles': {
      const outcome = recordParticlesClick(hub.particles, nx, ny, nowMs);
      return {
        nextHub: { ...hub, particles: outcome.nextState },
        changed: true,
      };
    }
    case 'devtools':
      // Devtools clicks/drags are handled immediately on pointerDown
      return { nextHub: hub, changed: false };
    default:
      return { nextHub: hub, changed: false };
  }
}

export function handleHubWheel(
  hub: SceneInteractionHub,
  deltaY: number,
  nx: number,
  tl: TimelineEvaluation,
  nowMs: number,
): { nextHub: SceneInteractionHub; changed: boolean } {
  const target = resolveTargetInteractiveEra(tl, nx);
  if (!target || target.slug !== 'tiktok' || Math.abs(deltaY) < 8) {
    return { nextHub: hub, changed: false };
  }
  // Throttle rapid trackpad inertial wheel ticks so each flick switches cleanly by 1 video
  if (nowMs - hub.tiktok.lastInteractionMs < 320) {
    return { nextHub: hub, changed: false };
  }
  const dir: 1 | -1 = deltaY > 0 ? 1 : -1;
  return {
    nextHub: {
      ...hub,
      tiktok: triggerTiktokSwipe(hub.tiktok, dir, nowMs),
    },
    changed: true,
  };
}

export function hasHubActiveTransient(hub: SceneInteractionHub, nowMs: number): boolean {
  return (
    hasActiveTassiliTransient(hub.tassili, nowMs) ||
    hasActiveClayTransient(hub.clay, nowMs) ||
    hasActiveEgyptPapyrusTransient(hub.egyptPapyrus, nowMs) ||
    hasActiveStainedGlassTransient(hub.stainedGlass, nowMs) ||
    hasActiveEmbroideryTransient(hub.embroidery, nowMs) ||
    hasActiveRenaissanceParchmentTransient(hub.renaissanceParchment, nowMs) ||
    hasActiveZoetropeTransient(hub.zoetrope, nowMs) ||
    hasActiveCyanotypeTransient(hub.cyanotype, nowMs) ||
    hasActiveBauhausTransient(hub.bauhaus, nowMs) ||
    hasActiveRubberhoseTransient(hub.rubberhose, nowMs) ||
    hasActiveHalftoneTransient(hub.halftone, nowMs) ||
    hasActiveOscilloscopeTransient(hub.oscilloscope, nowMs) ||
    hasActiveNeonTransient(hub.neon, nowMs) ||
    hasActivePixelGameTransient(hub.pixel8bit, nowMs) ||
    hasActiveLowpolyTransient(hub.lowpoly, nowMs) ||
    hasActiveClaymationTransient(hub.claymation, nowMs) ||
    hasActiveY2kTransient(hub.y2k, nowMs) ||
    hasActivePapercutTransient(hub.papercut, nowMs) ||
    hasActiveTiktokTransient(hub.tiktok, nowMs) ||
    hasActiveParticlesTransient(hub.particles, nowMs) ||
    hasActiveDevtoolsTransient(hub.devtools, nowMs)
  );
}
