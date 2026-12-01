import * as THREE from 'three';
import { ERA_DURATION, ERAS, INTRO_DURATION, type BorderMaterialKind } from '../timeline/eras';
import {
  evaluateTimeline,
  resolveCompositorPanels,
  type TimelineEvaluation,
} from '../timeline/timeline';
import { getGhostState, type GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getWatercolorPaperTexture } from '../textures/proceduralTextures';
import { createAllScenes } from '../scenes/registry';
import type { SceneModule } from '../scenes/types';
import {
  COMPOSITOR_FRAGMENT_SHADER,
  COMPOSITOR_VERTEX_SHADER,
} from '../shaders/compositorShaders';
import {
  computeThumbnailDimensions,
  flipRgbaRowsVertically,
  getHighlightTimestamp,
} from './highlightFrames';
import { getPanelPostEffectKind } from './compositorEffects';
import {
  createInitialInteractionHub,
  handleHubClick,
  handleHubPointerDown,
  handleHubPointerLeave,
  handleHubPointerMove,
  handleHubPointerUp,
  handleHubWheel,
  hasHubActiveTransient,
  type SceneInteractionHub,
} from '../scenes/interactionBus';
import {
  applyDevtoolsPanelAction,
  type DevtoolsInteractionState,
  type DevtoolsPanelAction,
} from '../scenes/devtoolsInteraction';

const CLAY_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'clay');
const EGYPT_PAPYRUS_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'egyptPapyrus');
const STAINED_GLASS_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'stained-glass');
const EMBROIDERY_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'embroidery');
const RENAISSANCE_PARCHMENT_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'renaissanceParchment');
const ZOETROPE_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'zoetrope');
const CYANOTYPE_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'cyanotype');
const BAUHAUS_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'bauhaus');
const RUBBERHOSE_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'rubberhose');
const HALFTONE_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'halftone');
const OSCILLOSCOPE_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'oscilloscope');
const NEON_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'neon');
const PIXEL_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'pixel8bit');
const LOWPOLY_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'lowpoly');
const CLAYMATION_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'claymation');
const Y2K_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'y2k-os');
const PAPERCUT_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'papercut');
const TIKTOK_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'tiktok');
const PARTICLES_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'particles');
const DEVTOOLS_ERA_INDEX = ERAS.findIndex((e) => e.slug === 'devtools');

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function mapBorderKindToUniform(kind: BorderMaterialKind): number {
  switch (kind) {
    case 'clay':
      return 0;
    case 'lead-came':
    case 'bauhaus-bar':
    case 'y2k-bevel':
      return 1;
    case 'wood-hoop':
    case 'paper-deckle':
      return 2;
    case 'zoetrope-brass':
      return 3;
    case 'comic-gutter':
      return 4;
    case 'film-sprocket':
      return 5;
    case 'neon-tube':
      return 6;
    case 'pixel-brick':
      return 8;
    case 'sandstone':
      return 9;
    case 'papyrus-reed':
      return 10;
    case 'studio-slate':
      return 11;
    case 'gilt-vellum':
      return 12;
    case 'tiktok-bezel':
      return 13;
    case 'phosphor-bezel':
    case 'wireframe-rail':
    case 'blueprint-rule':
    case 'particle-beam':
    case 'devtools-ruler':
    default:
      return 7;
  }
}

/**
 * Renders the Intro archival watercolor paper backdrop + approaching Little Ghost
 * into the left offscreen buffer during the Intro -> Era 01 border crossing (t = 4.0..5.85s)
 * so the ghost genuinely crosses from hand-sketched journal paper into Saharan sandstone rock art!
 */
function renderIntroCorridorPanel(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  tl: TimelineEvaluation,
  ghost: GhostState,
): void {
  const paper = getWatercolorPaperTexture(512, 512, true);
  ctx.drawImage(paper, 0, 0, w, h);

  ctx.save();
  ctx.strokeStyle = 'rgba(138, 114, 86, 0.24)';
  ctx.lineWidth = 1;
  ctx.strokeRect(w * 0.04, h * 0.055, w * 0.92, h * 0.89);
  ctx.restore();

  if (ghost.visibleInCorridor) {
    const gx = ghost.screenX * w;
    const gy = ghost.screenY * h;
    const r = Math.max(42, Math.min(68, Math.min(w, h) * 0.072));
    drawStyledGhost(ctx, gx, gy, ghost, {
      radius: r,
      style: 'sketch',
      time: tl.clampedTime,
    });
  }
}

/**
 * Single-WebGL2 Master Compositor.
 * Owns the ONE WebGLRenderer, manages both pooled Canvas2D textures AND pooled
 * WebGLRenderTargets for GPU shader/particle/3D scenes, executes the cross-frame
 * stencil/mask shader, and handles software-WebGL pacing cleanly.
 */
export class WebGLCompositor {
  public readonly isSoftwareGl: boolean;
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly material: THREE.ShaderMaterial;
  private readonly quad: THREE.Mesh;

  private readonly leftCanvas: HTMLCanvasElement;
  private readonly leftCtx: CanvasRenderingContext2D;
  private leftTex: THREE.CanvasTexture;
  private leftRT: THREE.WebGLRenderTarget;

  private readonly rightCanvas: HTMLCanvasElement;
  private readonly rightCtx: CanvasRenderingContext2D;
  private rightTex: THREE.CanvasTexture;
  private rightRT: THREE.WebGLRenderTarget;

  // Dedicated thumbnail source buffers so background thumbnail pre-warming never mutates live left/right textures
  private readonly thumbSrcCanvas: HTMLCanvasElement;
  private readonly thumbSrcCtx: CanvasRenderingContext2D;
  private thumbSrcTex: THREE.CanvasTexture;
  private thumbSrcRT: THREE.WebGLRenderTarget;

  private readonly scenes: SceneModule[];

  // Pooled offscreen thumbnail capture buffers (zero extra WebGL contexts)
  private readonly thumbRT: THREE.WebGLRenderTarget;
  private readonly thumbCanvas: HTMLCanvasElement;
  private readonly thumbCtx: CanvasRenderingContext2D;
  private thumbPixelBuf: Uint8Array;
  private thumbFlippedBuf: Uint8ClampedArray;
  private thumbImageData: ImageData;
  private readonly thumbnailCache = new Map<number, string>();

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private disposed = false;
  private contextLost = false;
  private interactionHub: SceneInteractionHub = createInitialInteractionHub();

  // Pre-allocated scratch colors to avoid per-frame GC
  private readonly _borderColor = new THREE.Color('#7D5132');
  private readonly _rippleColor = new THREE.Color('#E8C59B');

  private readonly onContextLost = (e: Event) => {
    e.preventDefault();
    this.contextLost = true;
  };
  private readonly onContextRestored = () => {
    this.contextLost = false;
  };

  private createPanelTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  private createPanelRenderTarget(w: number, h: number): THREE.WebGLRenderTarget {
    const rt = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      depthBuffer: true,
      stencilBuffer: false,
    });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    return rt;
  }

  constructor(container: HTMLElement) {
    this.container = container;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x181512, 1);

    const canvas = this.renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('data-testid', 'main-webgl-canvas');
    canvas.addEventListener('webglcontextlost', this.onContextLost, false);
    canvas.addEventListener('webglcontextrestored', this.onContextRestored, false);
    this.container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // Dual reusable offscreen panel canvases + pooled WebGLRenderTargets
    this.leftCanvas = document.createElement('canvas');
    this.leftCtx = this.leftCanvas.getContext('2d')!;
    this.leftTex = this.createPanelTexture(this.leftCanvas);
    this.leftRT = this.createPanelRenderTarget(960, 540);

    this.rightCanvas = document.createElement('canvas');
    this.rightCtx = this.rightCanvas.getContext('2d')!;
    this.rightTex = this.createPanelTexture(this.rightCanvas);
    this.rightRT = this.createPanelRenderTarget(960, 540);

    this.thumbSrcCanvas = document.createElement('canvas');
    this.thumbSrcCtx = this.thumbSrcCanvas.getContext('2d')!;
    this.thumbSrcTex = this.createPanelTexture(this.thumbSrcCanvas);
    this.thumbSrcRT = this.createPanelRenderTarget(960, 540);

    // Pooled thumbnail render target & readback buffers
    const initThumb = computeThumbnailDimensions(1440, 900, 360);
    this.thumbRT = this.createPanelRenderTarget(initThumb.width, initThumb.height);
    this.thumbCanvas = document.createElement('canvas');
    this.thumbCanvas.width = initThumb.width;
    this.thumbCanvas.height = initThumb.height;
    this.thumbCtx = this.thumbCanvas.getContext('2d')!;
    this.thumbPixelBuf = new Uint8Array(initThumb.width * initThumb.height * 4);
    this.thumbFlippedBuf = new Uint8ClampedArray(initThumb.width * initThumb.height * 4);
    this.thumbImageData = this.thumbCtx.createImageData(initThumb.width, initThumb.height);

    this.material = new THREE.ShaderMaterial({
      vertexShader: COMPOSITOR_VERTEX_SHADER,
      fragmentShader: COMPOSITOR_FRAGMENT_SHADER,
      uniforms: {
        uTexLeft: { value: this.leftTex },
        uTexRight: { value: this.rightTex },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uTime: { value: 0 },
        uSplitX: { value: 1.5 },
        uZoom: { value: 1.0 },
        uGhostPos: { value: new THREE.Vector2(0.5, 0.5) },
        uRippleProgress: { value: 0 },
        uSparkIntensity: { value: 0 },
        uBorderColor: { value: this._borderColor },
        uRippleColor: { value: this._rippleColor },
        uBorderKind: { value: 0 },
        uSpecialMode: { value: 0 },
        uHasBorder: { value: 0 },
        uLeftEffect: { value: 0 },
        uRightEffect: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });

    const geo = new THREE.PlaneGeometry(2, 2);
    this.quad = new THREE.Mesh(geo, this.material);
    this.scene.add(this.quad);

    this.scenes = createAllScenes();
    this.resize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public resize(cssWidth: number, cssHeight: number): void {
    const w = Math.max(320, Math.floor(cssWidth));
    const h = Math.max(240, Math.floor(cssHeight));
    const dpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);

    this.width = w;
    this.height = h;
    this.dpr = dpr;

    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);

    // Offscreen resolution scales cleanly (0.8x on software WebGL for crispness + speed, up to 1.5x on GPU)
    const scale = this.isSoftwareGl ? 0.8 : Math.min(dpr, 1.5);
    const bufW = Math.max(320, Math.round(w * scale));
    const bufH = Math.max(240, Math.round(h * scale));

    if (this.leftCanvas.width !== bufW || this.leftCanvas.height !== bufH) {
      this.leftCanvas.width = bufW;
      this.leftCanvas.height = bufH;
      this.rightCanvas.width = bufW;
      this.rightCanvas.height = bufH;
      this.thumbSrcCanvas.width = bufW;
      this.thumbSrcCanvas.height = bufH;

      this.leftTex.dispose();
      this.rightTex.dispose();
      this.thumbSrcTex.dispose();
      this.leftTex = this.createPanelTexture(this.leftCanvas);
      this.rightTex = this.createPanelTexture(this.rightCanvas);
      this.thumbSrcTex = this.createPanelTexture(this.thumbSrcCanvas);

      this.leftRT.setSize(bufW, bufH);
      this.rightRT.setSize(bufW, bufH);
      this.thumbSrcRT.setSize(bufW, bufH);

      this.material.uniforms.uTexLeft.value = this.leftTex;
      this.material.uniforms.uTexRight.value = this.rightTex;
    }

    this.material.uniforms.uResolution.value.set(w * dpr, h * dpr);
  }

  private renderPanelToTexture(
    panelIndex: number,
    slot: 'left' | 'right' | 'thumb',
    tl: TimelineEvaluation,
    ghost: GhostState,
    includeLiveInteraction = true,
  ): THREE.Texture {
    const canvas =
      slot === 'left' ? this.leftCanvas : slot === 'right' ? this.rightCanvas : this.thumbSrcCanvas;
    const ctx = slot === 'left' ? this.leftCtx : slot === 'right' ? this.rightCtx : this.thumbSrcCtx;
    const canvasTex =
      slot === 'left' ? this.leftTex : slot === 'right' ? this.rightTex : this.thumbSrcTex;
    const rt = slot === 'left' ? this.leftRT : slot === 'right' ? this.rightRT : this.thumbSrcRT;

    const bufW = canvas.width;
    const bufH = canvas.height;
    const scaleX = bufW / this.width;
    const scaleY = bufH / this.height;

    if (panelIndex < 0) {
      ctx.save();
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      renderIntroCorridorPanel(ctx, this.width, this.height, tl, ghost);
      ctx.restore();
      canvasTex.needsUpdate = true;
      return canvasTex;
    }

    const clampedIdx = Math.max(0, Math.min(this.scenes.length - 1, panelIndex));
    const sceneModule = this.scenes[clampedIdx];
    const eraStart = INTRO_DURATION + clampedIdx * ERA_DURATION;
    const rawEraLocal = Math.max(0, tl.clampedTime - eraStart);
    const fps = sceneModule.era.fpsCap;
    const eraLocalTime = fps ? Math.floor(rawEraLocal * fps) / fps : rawEraLocal;
    const panelCenterWorldX = clampedIdx + 0.5;
    const panelOffsetX = (panelCenterWorldX - tl.cameraX) * this.width;

    const nowMs = performance.now();
    const clayInteractivePayload =
      includeLiveInteraction && clampedIdx === CLAY_ERA_INDEX
        ? { state: this.interactionHub.clay, nowMs }
        : undefined;
    const stainedGlassInteractivePayload =
      includeLiveInteraction && clampedIdx === STAINED_GLASS_ERA_INDEX
        ? { state: this.interactionHub.stainedGlass, nowMs }
        : undefined;
    const embroideryInteractivePayload =
      includeLiveInteraction && clampedIdx === EMBROIDERY_ERA_INDEX
        ? { state: this.interactionHub.embroidery, nowMs }
        : undefined;
    const zoetropeInteractivePayload =
      includeLiveInteraction && clampedIdx === ZOETROPE_ERA_INDEX
        ? { state: this.interactionHub.zoetrope, nowMs }
        : undefined;
    const oscilloscopeInteractivePayload =
      includeLiveInteraction && clampedIdx === OSCILLOSCOPE_ERA_INDEX
        ? { state: this.interactionHub.oscilloscope, nowMs }
        : undefined;
    const lowpolyInteractivePayload =
      includeLiveInteraction && clampedIdx === LOWPOLY_ERA_INDEX
        ? { state: this.interactionHub.lowpoly, nowMs }
        : undefined;
    const particlesInteractivePayload =
      includeLiveInteraction && clampedIdx === PARTICLES_ERA_INDEX
        ? { state: this.interactionHub.particles, nowMs }
        : undefined;

    const renderCanvas2d = () => {
      ctx.save();
      ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
      ctx.clearRect(0, 0, this.width, this.height);
      sceneModule.render(
        {
          ctx,
          width: this.width,
          height: this.height,
          dpr: this.dpr,
          eraLocalTime,
          timeline: tl,
          panelOffsetX,
          tassiliInteraction:
            includeLiveInteraction && clampedIdx === 0
              ? { state: this.interactionHub.tassili, nowMs }
              : undefined,
          clayInteraction: clayInteractivePayload,
          egyptPapyrusInteraction:
            includeLiveInteraction && clampedIdx === EGYPT_PAPYRUS_ERA_INDEX
              ? { state: this.interactionHub.egyptPapyrus, nowMs }
              : undefined,
          stainedGlassInteraction: stainedGlassInteractivePayload,
          embroideryInteraction: embroideryInteractivePayload,
          renaissanceParchmentInteraction:
            includeLiveInteraction && clampedIdx === RENAISSANCE_PARCHMENT_ERA_INDEX
              ? { state: this.interactionHub.renaissanceParchment, nowMs }
              : undefined,
          zoetropeInteraction: zoetropeInteractivePayload,
          cyanotypeInteraction:
            includeLiveInteraction && clampedIdx === CYANOTYPE_ERA_INDEX
              ? { state: this.interactionHub.cyanotype, nowMs }
              : undefined,
          bauhausInteraction:
            includeLiveInteraction && clampedIdx === BAUHAUS_ERA_INDEX
              ? { state: this.interactionHub.bauhaus, nowMs }
              : undefined,
          rubberhoseInteraction:
            includeLiveInteraction && clampedIdx === RUBBERHOSE_ERA_INDEX
              ? { state: this.interactionHub.rubberhose, nowMs }
              : undefined,
          halftoneInteraction:
            includeLiveInteraction && clampedIdx === HALFTONE_ERA_INDEX
              ? { state: this.interactionHub.halftone, nowMs }
              : undefined,
          oscilloscopeInteraction: oscilloscopeInteractivePayload,
          neonInteraction:
            includeLiveInteraction && clampedIdx === NEON_ERA_INDEX
              ? { state: this.interactionHub.neon, nowMs }
              : undefined,
          pixelGameInteraction:
            includeLiveInteraction && clampedIdx === PIXEL_ERA_INDEX
              ? { state: this.interactionHub.pixel8bit, nowMs }
              : undefined,
          lowpolyInteraction: lowpolyInteractivePayload,
          claymationInteraction:
            includeLiveInteraction && clampedIdx === CLAYMATION_ERA_INDEX
              ? { state: this.interactionHub.claymation, nowMs }
              : undefined,
          y2kInteraction:
            includeLiveInteraction && clampedIdx === Y2K_ERA_INDEX
              ? { state: this.interactionHub.y2k, nowMs }
              : undefined,
          papercutInteraction:
            includeLiveInteraction && clampedIdx === PAPERCUT_ERA_INDEX
              ? { state: this.interactionHub.papercut, nowMs }
              : undefined,
          tiktokInteraction:
            includeLiveInteraction && clampedIdx === TIKTOK_ERA_INDEX
              ? { state: this.interactionHub.tiktok, nowMs }
              : undefined,
          particlesInteraction: particlesInteractivePayload,
          devtoolsInteraction:
            includeLiveInteraction && clampedIdx === DEVTOOLS_ERA_INDEX
              ? { state: this.interactionHub.devtools, nowMs }
              : undefined,
        },
        ghost,
      );
      ctx.restore();
      canvasTex.needsUpdate = true;
    };

    if (sceneModule.renderWebGL) {
      const gpuTex = sceneModule.renderWebGL(
        {
          renderer: this.renderer,
          target: rt,
          canvas2dTexture: canvasTex,
          renderCanvas2d,
          width: this.width,
          height: this.height,
          dpr: this.dpr,
          isSoftwareGl: this.isSoftwareGl,
          eraLocalTime,
          timeline: tl,
          panelOffsetX,
          clayInteraction: clayInteractivePayload,
          stainedGlassInteraction: stainedGlassInteractivePayload,
          embroideryInteraction: embroideryInteractivePayload,
          oscilloscopeInteraction: oscilloscopeInteractivePayload,
          lowpolyInteraction: lowpolyInteractivePayload,
          particlesInteraction: particlesInteractivePayload,
        },
        ghost,
      );
      // Restore main screen render target after offscreen GPU pass
      this.renderer.setRenderTarget(null);
      if (gpuTex) {
        return gpuTex;
      }
    }

    renderCanvas2d();
    return canvasTex;
  }

  public renderAt(time: number): { timeline: TimelineEvaluation; ghost: GhostState } {
    const tl = evaluateTimeline(time);
    const ghost = getGhostState(time, tl);

    if (this.disposed || this.contextLost) {
      return { timeline: tl, ghost };
    }

    if (tl.outroVisibility >= 0.995) {
      return { timeline: tl, ghost };
    }

    const resolved = resolveCompositorPanels(tl);

    const texLeft = this.renderPanelToTexture(resolved.leftPanelIndex, 'left', tl, ghost);
    const texRight = resolved.hasSplit
      ? this.renderPanelToTexture(resolved.rightPanelIndex, 'right', tl, ghost)
      : texLeft;

    const u = this.material.uniforms;
    u.uTexLeft.value = texLeft;
    u.uTexRight.value = texRight;
    u.uTime.value = tl.clampedTime;
    u.uSplitX.value = resolved.splitX;
    u.uZoom.value = tl.cameraZoom;
    u.uGhostPos.value.set(ghost.screenX, 1.0 - ghost.screenY);
    u.uRippleProgress.value = tl.crossing.active ? tl.crossing.rippleProgress : 0;
    u.uSparkIntensity.value = tl.crossing.active ? tl.crossing.sparkIntensity : 0;
    u.uHasBorder.value = resolved.borderVisibility;

    const borderEra = ERAS[resolved.borderEraIndex];
    this._borderColor.set(borderEra.palette.borderColor);
    this._rippleColor.set(borderEra.palette.rippleColor);
    u.uBorderKind.value = mapBorderKindToUniform(borderEra.borderMaterial);
    u.uSpecialMode.value =
      tl.crossing.specialTransition === 'neon-to-wireframe'
        ? 1
        : tl.crossing.specialTransition === 'particles-to-css'
          ? 2
          : 0;
    u.uLeftEffect.value = getPanelPostEffectKind(resolved.leftPanelIndex);
    u.uRightEffect.value = resolved.hasSplit
      ? getPanelPostEffectKind(resolved.rightPanelIndex)
      : u.uLeftEffect.value;

    this.renderer.setRenderTarget(null);
    this.renderer.render(this.scene, this.camera);
    return { timeline: tl, ghost };
  }

  public afterDraw(cb: () => void): () => void {
    if (!this.isSoftwareGl || this.disposed) {
      const id = requestAnimationFrame(cb);
      return () => cancelAnimationFrame(id);
    }

    let timerId = 0;
    let cancelled = false;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();

    const poll = () => {
      if (cancelled || this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        timerId = window.setTimeout(() => {
          if (!cancelled && !this.disposed) cb();
        }, 55);
      }
    };

    timerId = window.setTimeout(poll, 6);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }

  /**
   * Captures a real rendered Bar-2 highlight snapshot for era `eraIndex` (0..15)
   * using the single existing WebGLRenderer and a pooled offscreen render target.
   */
  public captureEraThumbnail(eraIndex: number): string | null {
    const clampedIdx = Math.max(0, Math.min(this.scenes.length - 1, Math.floor(eraIndex)));
    const cached = this.thumbnailCache.get(clampedIdx);
    if (cached) return cached;
    if (this.disposed || this.contextLost) return null;

    const { width: tw, height: th } = computeThumbnailDimensions(this.width, this.height, 360);
    if (this.thumbCanvas.width !== tw || this.thumbCanvas.height !== th) {
      this.thumbRT.setSize(tw, th);
      this.thumbCanvas.width = tw;
      this.thumbCanvas.height = th;
      this.thumbPixelBuf = new Uint8Array(tw * th * 4);
      this.thumbFlippedBuf = new Uint8ClampedArray(tw * th * 4);
      this.thumbImageData = this.thumbCtx.createImageData(tw, th);
    }

    const highlightTime = getHighlightTimestamp(clampedIdx);
    const tl = evaluateTimeline(highlightTime);
    const ghost = getGhostState(highlightTime, tl);
    const tex = this.renderPanelToTexture(clampedIdx, 'thumb', tl, ghost, false);

    const u = this.material.uniforms;
    const prevTexLeft = u.uTexLeft.value;
    const prevTexRight = u.uTexRight.value;
    const prevSplitX = u.uSplitX.value;
    const prevZoom = u.uZoom.value;
    const prevHasBorder = u.uHasBorder.value;
    const prevRipple = u.uRippleProgress.value;
    const prevSpark = u.uSparkIntensity.value;
    const prevSpecial = u.uSpecialMode.value;
    const prevLeftEffect = u.uLeftEffect.value;
    const prevRightEffect = u.uRightEffect.value;
    const prevResX = u.uResolution.value.x;
    const prevResY = u.uResolution.value.y;

    const thumbEffect = getPanelPostEffectKind(clampedIdx);
    u.uTexLeft.value = tex;
    u.uTexRight.value = tex;
    u.uSplitX.value = 1.5;
    u.uZoom.value = 1.0;
    u.uHasBorder.value = 0.0;
    u.uRippleProgress.value = 0.0;
    u.uSparkIntensity.value = 0.0;
    u.uSpecialMode.value = 0.0;
    u.uLeftEffect.value = thumbEffect;
    u.uRightEffect.value = thumbEffect;
    u.uResolution.value.set(tw, th);

    this.renderer.setRenderTarget(this.thumbRT);
    this.renderer.render(this.scene, this.camera);
    this.renderer.readRenderTargetPixels(this.thumbRT, 0, 0, tw, th, this.thumbPixelBuf);
    this.renderer.setRenderTarget(null);

    // Restore compositor uniforms cleanly
    u.uTexLeft.value = prevTexLeft;
    u.uTexRight.value = prevTexRight;
    u.uSplitX.value = prevSplitX;
    u.uZoom.value = prevZoom;
    u.uHasBorder.value = prevHasBorder;
    u.uRippleProgress.value = prevRipple;
    u.uSparkIntensity.value = prevSpark;
    u.uSpecialMode.value = prevSpecial;
    u.uLeftEffect.value = prevLeftEffect;
    u.uRightEffect.value = prevRightEffect;
    u.uResolution.value.set(prevResX, prevResY);

    flipRgbaRowsVertically(this.thumbPixelBuf, tw, th, this.thumbFlippedBuf);
    this.thumbImageData.data.set(this.thumbFlippedBuf);
    this.thumbCtx.putImageData(this.thumbImageData, 0, 0);

    const dataUrl = this.thumbCanvas.toDataURL('image/jpeg', 0.9);
    this.thumbnailCache.set(clampedIdx, dataUrl);
    return dataUrl;
  }

  public getCachedThumbnails(): (string | null)[] {
    return this.scenes.map((_, idx) => this.thumbnailCache.get(idx) ?? null);
  }

  public handlePointerMove(
    nx: number,
    ny: number,
    time: number,
  ): { cursor: string; interactive: boolean; devtoolsChanged: boolean } {
    const tl = evaluateTimeline(time);
    const prevDevtools = this.interactionHub.devtools;
    const outcome = handleHubPointerMove(
      this.interactionHub,
      nx,
      ny,
      this.width,
      this.height,
      tl,
      performance.now(),
    );
    this.interactionHub = outcome.nextHub;
    return {
      cursor: outcome.cursor,
      interactive: outcome.interactive,
      devtoolsChanged: this.interactionHub.devtools !== prevDevtools,
    };
  }

  public handlePointerDown(
    nx: number,
    ny: number,
    time: number,
  ): { changed: boolean; dragging: boolean; devtoolsChanged: boolean } {
    const tl = evaluateTimeline(time);
    const prevDevtools = this.interactionHub.devtools;
    const outcome = handleHubPointerDown(
      this.interactionHub,
      nx,
      ny,
      this.width,
      this.height,
      tl,
      performance.now(),
    );
    this.interactionHub = outcome.nextHub;
    return {
      changed: outcome.changed,
      dragging: outcome.dragging,
      devtoolsChanged: this.interactionHub.devtools !== prevDevtools,
    };
  }

  public handlePointerUp(): { changed: boolean; devtoolsChanged: boolean; playSfx: boolean } {
    const prevDevtools = this.interactionHub.devtools;
    const outcome = handleHubPointerUp(this.interactionHub, performance.now());
    this.interactionHub = outcome.nextHub;
    return {
      changed: outcome.changed,
      devtoolsChanged: this.interactionHub.devtools !== prevDevtools,
      playSfx: Boolean(outcome.playSfx),
    };
  }

  public handlePointerLeave(time: number): void {
    const tl = evaluateTimeline(time);
    this.interactionHub = handleHubPointerLeave(this.interactionHub, this.width, this.height, tl);
  }

  public handleClick(nx: number, ny: number, time: number): boolean {
    const tl = evaluateTimeline(time);
    const outcome = handleHubClick(
      this.interactionHub,
      nx,
      ny,
      this.width,
      this.height,
      tl,
      performance.now(),
    );
    this.interactionHub = outcome.nextHub;
    return outcome.changed;
  }

  public handleWheel(deltaY: number, nx: number, time: number): boolean {
    const tl = evaluateTimeline(time);
    const outcome = handleHubWheel(
      this.interactionHub,
      deltaY,
      nx,
      tl,
      performance.now(),
    );
    this.interactionHub = outcome.nextHub;
    return outcome.changed;
  }

  public hasActiveTransient(): boolean {
    return hasHubActiveTransient(this.interactionHub, performance.now());
  }

  public getDevtoolsState(): DevtoolsInteractionState {
    return this.interactionHub.devtools;
  }

  public applyDevtoolsAction(action: DevtoolsPanelAction): DevtoolsInteractionState {
    const next = applyDevtoolsPanelAction(this.interactionHub.devtools, action, performance.now());
    this.interactionHub = {
      ...this.interactionHub,
      devtools: next,
    };
    return next;
  }

  public dispose(): void {
    this.disposed = true;
    for (const s of this.scenes) {
      s.dispose();
    }
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this.onContextLost);
    canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.quad.geometry.dispose();
    this.material.dispose();
    this.leftTex.dispose();
    this.rightTex.dispose();
    this.thumbSrcTex.dispose();
    this.leftRT.dispose();
    this.rightRT.dispose();
    this.thumbSrcRT.dispose();
    this.thumbRT.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
