import type * as THREE from 'three';
import type { EraMetadata } from '../timeline/eras';
import type { TimelineEvaluation } from '../timeline/timeline';
import type { GhostState } from '../rig/ghostRig';
import type { TassiliInteractionState } from './tassiliInteraction';
import type { ClayInteractionState } from './clayInteraction';
import type { EgyptPapyrusInteractionState } from './egyptPapyrusInteraction';
import type { StainedGlassInteractionState } from './stainedGlassInteraction';
import type { EmbroideryInteractionState } from './embroideryInteraction';
import type { RenaissanceParchmentInteractionState } from './renaissanceParchmentInteraction';
import type { ZoetropeInteractionState } from './zoetropeInteraction';
import type { Y2kInteractionState } from './y2kInteraction';
import type { LowpolyInteractionState } from './lowpolyInteraction';
import type { ClaymationInteractionState } from './claymationInteraction';
import type { BauhausInteractionState } from './bauhausInteraction';
import type { OscilloscopeInteractionState } from './oscilloscopeInteraction';
import type { PixelGameInteractionState } from './pixelGameInteraction';
import type { PapercutInteractionState } from './papercutInteraction';
import type { ParticlesInteractionState } from './particlesInteraction';
import type { DevtoolsInteractionState } from './devtoolsInteraction';
import type { CyanotypeInteractionState } from './cyanotypeInteraction';
import type { RubberhoseInteractionState } from './rubberhoseInteraction';
import type { HalftoneInteractionState } from './halftoneInteraction';
import type { NeonInteractionState } from './neonInteraction';
import type { TiktokInteractionState } from './tiktokInteraction';

export interface SceneRenderContext {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  /** Time local to this era (already quantized to 12fps for Era 5 & Era 8) */
  eraLocalTime: number;
  /** Continuous global timeline evaluation */
  timeline: TimelineEvaluation;
  /** Offset of this panel relative to viewport in pixels (0 when centered) */
  panelOffsetX: number;
  /** Optional interactive hover/click state for Era 01 Tassili */
  tassiliInteraction?: {
    state: TassiliInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 02 Wet Clay Tablet */
  clayInteraction?: {
    state: ClayInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 03 Ancient Egyptian Papyrus Scroll */
  egyptPapyrusInteraction?: {
    state: EgyptPapyrusInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click/drag state for Era 04 Gothic Stained Glass */
  stainedGlassInteraction?: {
    state: StainedGlassInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click/drag state for Era 06 Suzhou Embroidery */
  embroideryInteraction?: {
    state: EmbroideryInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 07 Renaissance Parchment Codex */
  renaissanceParchmentInteraction?: {
    state: RenaissanceParchmentInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click/drag state for Era 08 Victorian Zoetrope */
  zoetropeInteraction?: {
    state: ZoetropeInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click/drag state for Era 06 Architectural Cyanotype */
  cyanotypeInteraction?: {
    state: CyanotypeInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 07 Bauhaus */
  bauhausInteraction?: {
    state: BauhausInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click/drag state for Era 08 1930s Rubber-Hose */
  rubberhoseInteraction?: {
    state: RubberhoseInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click/drag state for Era 09 CMYK Halftone Comic */
  halftoneInteraction?: {
    state: HalftoneInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 10 Analog Vector Oscilloscope */
  oscilloscopeInteraction?: {
    state: OscilloscopeInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 11 Midnight Neon */
  neonInteraction?: {
    state: NeonInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 12 8-Bit Pixel Cartridge */
  pixelGameInteraction?: {
    state: PixelGameInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 15 Lowpoly 3D Lab */
  lowpolyInteraction?: {
    state: LowpolyInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click/drag state for Era 16 Claymation Stop-Motion Theater */
  claymationInteraction?: {
    state: ClaymationInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 17 Y2K OS */
  y2kInteraction?: {
    state: Y2kInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 18 Layered Papercut Diorama */
  papercutInteraction?: {
    state: PapercutInteractionState;
    nowMs: number;
  };
  /** Optional interactive vertical drag/swipe/like state for Era 19 TikTok Feed */
  tiktokInteraction?: {
    state: TiktokInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 20 Generative Particle Field */
  particlesInteraction?: {
    state: ParticlesInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click/drag state for Era 17 Live Browser Inspector */
  devtoolsInteraction?: {
    state: DevtoolsInteractionState;
    nowMs: number;
  };
}

export interface WebGLSceneRenderContext {
  /** Shared single WebGL2 renderer owned by WebGLCompositor */
  renderer: THREE.WebGLRenderer;
  /** Pooled offscreen render target allocated for this panel slot */
  target: THREE.WebGLRenderTarget;
  /** Back-buffer 2D canvas texture for this panel slot */
  canvas2dTexture: THREE.CanvasTexture;
  /** Runs this scene's Canvas2D `render()` and uploads it to `canvas2dTexture` */
  renderCanvas2d: () => void;
  width: number;
  height: number;
  dpr: number;
  isSoftwareGl: boolean;
  eraLocalTime: number;
  timeline: TimelineEvaluation;
  panelOffsetX: number;
  /** Optional interactive state for Era 02 Wet Clay Tablet */
  clayInteraction?: {
    state: ClayInteractionState;
    nowMs: number;
  };
  /** Optional interactive state for Era 03 Gothic Stained Glass */
  stainedGlassInteraction?: {
    state: StainedGlassInteractionState;
    nowMs: number;
  };
  /** Optional interactive state for Era 04 Suzhou Embroidery */
  embroideryInteraction?: {
    state: EmbroideryInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 10 Analog Vector Oscilloscope */
  oscilloscopeInteraction?: {
    state: OscilloscopeInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 13 Lowpoly 3D Lab */
  lowpolyInteraction?: {
    state: LowpolyInteractionState;
    nowMs: number;
  };
  /** Optional interactive hover/click state for Era 16 Generative Particle Field */
  particlesInteraction?: {
    state: ParticlesInteractionState;
    nowMs: number;
  };
}

export interface SceneModule {
  readonly era: EraMetadata;
  init(): void;
  render(renderCtx: SceneRenderContext, ghost: GhostState): void;
  /**
   * Optional single-context WebGL2 render path (e.g. GLSL post-shaders, 3D meshes, GPU particles).
   * When implemented and returning a Texture, WebGLCompositor binds it directly into the
   * cross-frame stencil/mask shader without leaving the GPU.
   */
  renderWebGL?(webglCtx: WebGLSceneRenderContext, ghost: GhostState): THREE.Texture | null;
  dispose(): void;
}
