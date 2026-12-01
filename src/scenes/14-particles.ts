import * as THREE from 'three';
import { ERAS } from '../timeline/eras';
import { computeGhostWorldX, type GhostState } from '../rig/ghostRig';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateParticleFieldChoreography } from './stage2Choreography';
import {
  createInitialParticlesState,
  evaluateParticlesUniforms,
} from './particlesInteraction';
import type { SceneModule, SceneRenderContext, WebGLSceneRenderContext } from './types';
import {
  PARTICLE_BACKDROP_FRAGMENT_SHADER,
  PARTICLE_FIELD_FRAGMENT_SHADER,
  PARTICLE_FIELD_VERTEX_SHADER,
} from '../shaders/particleFieldShader';
import {
  METEOR_SHOWER_FRAGMENT_SHADER,
  METEOR_SHOWER_VERTEX_SHADER,
} from '../shaders/meteorShowerShader';
import {
  buildMeteorShowerBuffers,
  generateMeteorShowerStreams,
} from './meteorShowerData';
import {
  sampleMantaParticle,
} from './celestialSculpturesData';
import {
  AMBIENT_STARDUST_FRAGMENT_SHADER,
  AMBIENT_STARDUST_VERTEX_SHADER,
} from '../shaders/ambientStardustShader';
import { buildAmbientStardustBuffers } from './ambientStardustData';

const DEFAULT_PARTICLES_INTERACTION = createInitialParticlesState();
const era = ERAS.find((e) => e.slug === 'particles')!;

const OVERLAY_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const OVERLAY_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform sampler2D uOverlayTex;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uOverlayTex, vUv);
    if (c.a < 0.005) discard;
    gl_FragColor = c;
  }
`;

/** Deterministic PRNG for repeatable GPU particle initialization */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a point inside the hero Little Ghost's soft teardrop cloak silhouette
 * (in height-normalized NDC coordinates, centered at 0,0, no hard outline!).
 */
function sampleGhostSwarmPoint(rand: () => number, edgeBias: boolean): [number, number] {
  for (let attempt = 0; attempt < 28; attempt++) {
    const x = (rand() * 2 - 1) * 0.145;
    const y = (rand() * 2 - 1) * 0.175;
    if (y >= -0.02) {
      const rx = 0.128;
      const ry = 0.146;
      const d = (x * x) / (rx * rx) + ((y - 0.02) * (y - 0.02)) / (ry * ry);
      if (d <= 1.0 && (!edgeBias || d >= 0.42)) {
        return [x, y];
      }
    } else {
      // Softly widening trailing hem with 4 unmistakable wave lobes
      const lobeWave = Math.sin((x / 0.13) * Math.PI * 3.5) * 0.022;
      const bottomY = -0.158 + lobeWave;
      if (Math.abs(x) <= 0.136 && y >= bottomY) {
        if (!edgeBias || Math.abs(x) >= 0.075 || y <= bottomY + 0.042) {
          return [x, y];
        }
      }
    }
  }
  return [0, 0];
}

/**
 * Generates a crisp target coordinate along the CSS Box-Model dashed perimeter,
 * 4 corner resize handle squares, and crosshair guidelines matching Era 15's ghost box!
 */
function sampleCssBoxSnapTarget(idx: number, total: number, rand: () => number): [number, number] {
  const halfW = 0.162;
  const halfH = 0.184;
  const frac = idx / Math.max(1, total);

  // 22% of snap particles form the 4 razor-sharp corner square resize handles
  if (frac < 0.22) {
    const corner = idx % 4;
    const cx = corner % 2 === 0 ? -halfW : halfW;
    const cy = corner < 2 ? halfH : -halfH;
    const hs = 0.016;
    // Cluster tightly on the square border
    const edge = idx % 4;
    const u = rand() * 2 - 1;
    if (edge === 0) return [cx + u * hs, cy + hs];
    if (edge === 1) return [cx + u * hs, cy - hs];
    if (edge === 2) return [cx + hs, cy + u * hs];
    return [cx - hs, cy + u * hs];
  }

  // 14% form subtle outer dashed margin lines & cubic-bezier hem tangent nodes
  if (frac < 0.36) {
    const outerW = halfW * 1.24;
    const outerH = halfH * 1.2;
    const side = idx % 4;
    // Dashed grouping along perimeter
    const dashStep = Math.floor(rand() * 14);
    const u = -1 + ((dashStep + rand() * 0.55) / 14) * 2;
    if (side === 0) return [u * outerW, outerH];
    if (side === 1) return [u * outerW, -outerH];
    if (side === 2) return [outerW, u * outerH];
    return [-outerW, u * outerH];
  }

  // Remaining 64% snap razor-tight onto the primary dashed cyan CSS bounding box
  const side = idx % 4;
  const numDashes = 11;
  const dashIdx = Math.floor(rand() * numDashes);
  const u = -1 + ((dashIdx + rand() * 0.62) / numDashes) * 2;
  const jitter = (rand() - 0.5) * 0.003;
  if (side === 0) return [u * halfW, halfH + jitter];
  if (side === 1) return [u * halfW, -halfH + jitter];
  if (side === 2) return [halfW + jitter, u * halfH];
  return [-halfW + jitter, u * halfH];
}

export function createParticlesScene(): SceneModule {
  let glScene: THREE.Scene | null = null;
  let glCamera: THREE.OrthographicCamera | null = null;

  let bgMat: THREE.ShaderMaterial | null = null;
  let bgMesh: THREE.Mesh | null = null;

  let stardustGeo: THREE.BufferGeometry | null = null;
  let stardustMat: THREE.ShaderMaterial | null = null;
  let stardustPoints: THREE.Points | null = null;

  let meteorGeo: THREE.BufferGeometry | null = null;
  let meteorMat: THREE.ShaderMaterial | null = null;
  let meteorPoints: THREE.Points | null = null;

  let pointsGeo: THREE.BufferGeometry | null = null;
  let pointsMat: THREE.ShaderMaterial | null = null;
  let pointsObj: THREE.Points | null = null;

  let overlayMat: THREE.ShaderMaterial | null = null;
  let overlayMesh: THREE.Mesh | null = null;

  const ensureWebGL = (isSoftwareGl: boolean) => {
    if (glScene) return;

    glScene = new THREE.Scene();
    glCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);

    // 1. Deep Cosmic Nebula Backdrop Quad
    bgMat = new THREE.ShaderMaterial({
      vertexShader: OVERLAY_VERTEX_SHADER,
      fragmentShader: PARTICLE_BACKDROP_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uGhostNdc: { value: new THREE.Vector2(0, 0) },
        uVortex: { value: 0 },
        uNebulaGather: { value: 0 },
        uNebulaDensity: { value: 1 },
        uFreezeSnap: { value: 0 },
        uAspect: { value: 16 / 9 },
        uPointerNdc: { value: new THREE.Vector2(0, 0) },
        uPointerStrength: { value: 0 },
        uPointerMode: { value: 1 },
        uPulseNdc: { value: new THREE.Vector2(0, 0) },
        uPulseProgress: { value: 0 },
        uPulseAmp: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bgMat);
    bgMesh.renderOrder = 0;
    glScene.add(bgMesh);

    // 1a. Sparse Deep-Space Floating Stardust (drifting slowly & organically outward toward screen edges)
    const stardustBuffers = buildAmbientStardustBuffers(280, 202642);
    stardustGeo = new THREE.BufferGeometry();
    stardustGeo.setAttribute('position', new THREE.BufferAttribute(stardustBuffers.positions, 3));
    stardustGeo.setAttribute('aDustOrigin', new THREE.BufferAttribute(stardustBuffers.origins, 2));
    stardustGeo.setAttribute('aDriftMeta', new THREE.BufferAttribute(stardustBuffers.driftMeta, 4));
    stardustGeo.setAttribute('aWanderMeta', new THREE.BufferAttribute(stardustBuffers.wanderMeta, 4));
    stardustGeo.setAttribute('aVisualMeta', new THREE.BufferAttribute(stardustBuffers.visualMeta, 3));

    stardustMat = new THREE.ShaderMaterial({
      vertexShader: AMBIENT_STARDUST_VERTEX_SHADER,
      fragmentShader: AMBIENT_STARDUST_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uAspect: { value: 16 / 9 },
        uGhostNdc: { value: new THREE.Vector2(0, 0) },
        uFreezeSnap: { value: 0 },
        uPixelRatio: { value: 1 },
        uPointerNdc: { value: new THREE.Vector2(0, 0) },
        uPointerStrength: { value: 0 },
        uPointerMode: { value: 1 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    stardustPoints = new THREE.Points(stardustGeo, stardustMat);
    stardustPoints.frustumCulled = false;
    stardustPoints.renderOrder = 1;
    glScene.add(stardustPoints);

    // 1b. Dedicated Multi-Depth Meteor Shower Particle System (renders across deep sky behind foreground sculptures)
    const meteorStreams = generateMeteorShowerStreams(36, 202616);
    const meteorBuffers = buildMeteorShowerBuffers(meteorStreams, 128, 202699);

    meteorGeo = new THREE.BufferGeometry();
    meteorGeo.setAttribute('position', new THREE.BufferAttribute(meteorBuffers.positions, 3));
    meteorGeo.setAttribute('aMeteorOrigin', new THREE.BufferAttribute(meteorBuffers.origins, 2));
    meteorGeo.setAttribute('aMeteorDir', new THREE.BufferAttribute(meteorBuffers.directions, 2));
    meteorGeo.setAttribute('aMeteorTiming', new THREE.BufferAttribute(meteorBuffers.timings, 4));
    meteorGeo.setAttribute('aMeteorTrail', new THREE.BufferAttribute(meteorBuffers.trails, 4));
    meteorGeo.setAttribute('aMeteorDepth', new THREE.BufferAttribute(meteorBuffers.depths, 2));
    meteorGeo.setAttribute('aMeteorPhase', new THREE.BufferAttribute(meteorBuffers.phases, 1));
    meteorGeo.setAttribute('aMeteorSize', new THREE.BufferAttribute(meteorBuffers.sizes, 1));

    meteorMat = new THREE.ShaderMaterial({
      vertexShader: METEOR_SHOWER_VERTEX_SHADER,
      fragmentShader: METEOR_SHOWER_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uAspect: { value: 16 / 9 },
        uGhostNdc: { value: new THREE.Vector2(0, 0) },
        uFreezeSnap: { value: 0 },
        uPixelRatio: { value: 1 },
        uPointerNdc: { value: new THREE.Vector2(0, 0) },
        uPointerStrength: { value: 0 },
        uPointerMode: { value: 1 },
        uPulseNdc: { value: new THREE.Vector2(0, 0) },
        uPulseProgress: { value: 0 },
        uPulseAmp: { value: 0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    meteorPoints = new THREE.Points(meteorGeo, meteorMat);
    meteorPoints.frustumCulled = false;
    meteorPoints.renderOrder = 2;
    glScene.add(meteorPoints);

    // 2. High-density Micro-Stardust & Sculpted Particle Forms (THREE.Points)
    const totalCount = isSoftwareGl ? 19000 : 50000;
    const swarmCount = Math.floor(totalCount * 0.13);
    const snapCount = Math.floor(totalCount * 0.10);
    const planetCount = Math.floor(totalCount * 0.15);
    const jellyCount = Math.floor(totalCount * 0.14);
    const mantaCount = Math.floor(totalCount * 0.10);
    const novaCount = Math.floor(totalCount * 0.028);
    const streamCount =
      totalCount -
      swarmCount -
      snapCount -
      planetCount -
      jellyCount -
      mantaCount -
      novaCount;

    const positions = new Float32Array(totalCount * 3);
    const seeds = new Float32Array(totalCount * 2);
    const nebulaSeeds = new Float32Array(totalCount * 2);
    const ribbonWeights = new Float32Array(totalCount);
    const lifeParams = new Float32Array(totalCount * 2);
    const snapTargets = new Float32Array(totalCount * 2);
    const phases = new Float32Array(totalCount);
    const roles = new Float32Array(totalCount);
    const sizes = new Float32Array(totalCount);

    const rand = mulberry32(202514);

    // 5 sweeping full-bleed silk flow-curtain bands (golden-ratio vertical rhythm across 16:9 frame)
    const ribbonCenters = [-0.60, -0.29, -0.01, 0.28, 0.58];
    const ribbonWidths = [0.096, 0.074, 0.068, 0.074, 0.098];

    // Populate stochastic particle lifecycle & full-bleed luminous silk-current coordinates
    for (let i = 0; i < totalCount; i++) {
      // Independent lifecycle offset (0..1) and lifetime speed (0.15..0.52 Hz)
      lifeParams[i * 2] = rand();
      lifeParams[i * 2 + 1] = 0.15 + Math.pow(rand(), 1.35) * 0.37;

      const u = (rand() * 2 - 1) * 1.32;
      const isSilkRibbon = rand() < 0.76;
      if (isSilkRibbon) {
        const bandIdx = i % ribbonCenters.length;
        // 3-tap Irwin-Hall Gaussian cross-section for velvety, woven-silk luminous filaments
        const gauss = (rand() + rand() + rand() - 1.5) * 0.68;
        const y = ribbonCenters[bandIdx] + gauss * ribbonWidths[bandIdx];
        const coreProximity = Math.max(0, 1 - Math.abs(gauss) * 0.82);
        nebulaSeeds[i * 2] = u;
        nebulaSeeds[i * 2 + 1] = y;
        ribbonWeights[i] = 0.48 + coreProximity * 0.52;
      } else {
        // Deep-field ambient cosmic stardust keeping the full 16:9 frame serene and atmospheric
        nebulaSeeds[i * 2] = u;
        nebulaSeeds[i * 2 + 1] = (rand() * 2 - 1) * 1.04;
        ribbonWeights[i] = 0.08 + rand() * 0.16;
      }
    }

    let cursor = 0;

    // Role 0: Chaotic Curl-Noise Stream Stardust (rearranges into dynamic spiral nebula on hover)
    for (let i = 0; i < streamCount; i++) {
      const sx = (rand() * 2 - 1) * 1.24;
      const ribbonIdx = i % 14;
      const isStream = rand() < 0.62;
      const baseLaneY = ((ribbonIdx / 13) * 2 - 1) * 0.84;
      const waveY = Math.sin(sx * 2.1 + ribbonIdx * 0.75) * 0.18;
      const sy = isStream
        ? baseLaneY + waveY + (rand() - 0.5) * 0.12
        : (rand() * 2 - 1) * 1.08;

      seeds[cursor * 2] = sx;
      seeds[cursor * 2 + 1] = sy;

      const gx = Math.round(sx * 10) / 10;
      const gy = Math.round(sy * 6) / 6;
      snapTargets[cursor * 2] = gx - sx * 0.25;
      snapTargets[cursor * 2 + 1] = gy - sy * 0.25;

      phases[cursor] = isStream ? (ribbonIdx % 5) * 0.2 + rand() * 0.15 : rand();
      roles[cursor] = 0;
      // Rich power-law size randomness: fine micro-dust (0.9px) + sparkling 4-pt constellation stars (up to 4.1px)
      sizes[cursor] = 0.9 + Math.pow(rand(), 2.3) * 3.2;
      cursor++;
    }

    // Role 1: Silk-Fine Borderless Little Ghost Spirit Mist (60% feathered contour + 40% airy interior)
    for (let i = 0; i < swarmCount; i++) {
      const edgeBias = i % 100 < 60;
      const [gx, gy] = sampleGhostSwarmPoint(rand, edgeBias);
      seeds[cursor * 2] = gx;
      seeds[cursor * 2 + 1] = gy;
      snapTargets[cursor * 2] = gx;
      snapTargets[cursor * 2 + 1] = gy;
      phases[cursor] = rand();
      roles[cursor] = 1;
      sizes[cursor] = edgeBias ? 1.15 + rand() * 1.1 : 0.95 + rand() * 0.95;
      cursor++;
    }

    // Role 2: CSS Box-Model Snap Particles (braided in flow during Era 14, snap crisp on 14->15!)
    for (let i = 0; i < snapCount; i++) {
      const sx = (rand() * 2 - 1) * 1.18;
      const lane = i % 6;
      seeds[cursor * 2] = sx;
      seeds[cursor * 2 + 1] = ((lane / 5) * 2 - 1) * 0.65 + Math.sin(sx * 2.0 + lane) * 0.14 + (rand() - 0.5) * 0.05;

      const [tx, ty] = sampleCssBoxSnapTarget(i, snapCount, rand);
      snapTargets[cursor * 2] = tx;
      snapTargets[cursor * 2 + 1] = ty;

      phases[cursor] = rand();
      roles[cursor] = 2;
      sizes[cursor] = 1.25 + rand() * 1.1;
      cursor++;
    }

    // Role 3: Concrete Shape A — Tilted 3D Ringed Planet, Cassini Rings & Orbiting Moonlet (Left Cosmos)
    for (let i = 0; i < planetCount; i++) {
      const frac = i / Math.max(1, planetCount);
      const theta = rand() * Math.PI * 2;
      if (frac < 0.05) {
        // Tiny luminous golden moonlet orbiting outside the rings
        const lat = Math.asin(rand() * 2 - 1) / Math.PI;
        seeds[cursor * 2] = theta;
        seeds[cursor * 2 + 1] = lat - 2.0; // strictly < -1.4 sentinel for moonlet
        sizes[cursor] = 1.18 + rand() * 1.05;
      } else if (frac < 0.44) {
        // Sphere with subtle rim concentration for cleaner planetary disc
        const rim = rand() < 0.32;
        const lat = rim ? (rand() < 0.5 ? 1 : -1) * (0.04 + rand() * 0.18) : Math.asin(rand() * 2 - 1) / Math.PI;
        seeds[cursor * 2] = theta;
        seeds[cursor * 2 + 1] = lat - 0.5; // [-1.0, -0.001]
        sizes[cursor] = rim ? 1.3 + rand() * 1.05 : 1.1 + rand() * 1.05;
      } else {
        // Two distinct concentric planetary rings with crisp Cassini division gap & edge shimmer
        const innerRing = rand() < 0.46;
        const ringEdge = rand() < 0.35;
        const ringRad = innerRing
          ? (ringEdge ? 0.252 + (rand() - 0.5) * 0.014 : 0.195 + rand() * 0.062)
          : (ringEdge ? 0.372 + (rand() - 0.5) * 0.016 : 0.285 + rand() * 0.092);
        seeds[cursor * 2] = theta;
        seeds[cursor * 2 + 1] = ringRad; // strictly > 0
        sizes[cursor] = ringEdge ? 1.25 + rand() * 1.1 : 1.0 + rand() * 1.05;
      }
      snapTargets[cursor * 2] = 0;
      snapTargets[cursor * 2 + 1] = 0;
      phases[cursor] = rand();
      roles[cursor] = 3;
      cursor++;
    }

    // Role 4: Concrete Shape B — Bioluminescent Particle Star-Jellyfish (Right Cosmos)
    for (let i = 0; i < jellyCount; i++) {
      const isBell = i < jellyCount * 0.52;
      if (isBell) {
        // Concentrate slightly more particles along the dome silhouette & glowing scalloped rim
        const rimBias = rand() < 0.42;
        const u = (rand() * 2 - 1);
        const v = rimBias ? rand() * 0.18 : Math.pow(rand(), 0.72);
        seeds[cursor * 2] = u;
        seeds[cursor * 2 + 1] = v; // >= 0
        sizes[cursor] = rimBias ? 1.2 + rand() * 1.0 : 0.95 + rand() * 0.95;
      } else {
        // 7 graceful undulating tentacles
        const strandIdx = i % 7;
        const anchorX = ((strandIdx / 6) * 2 - 1) * 0.82;
        const depth = Math.pow(rand(), 0.85); // 0..1 down tentacle
        seeds[cursor * 2] = anchorX + (rand() - 0.5) * 0.035;
        seeds[cursor * 2 + 1] = -0.005 - depth * 0.995; // strictly < 0
        sizes[cursor] = 1.0 + (1 - depth) * 1.05;
      }
      snapTargets[cursor * 2] = 0;
      snapTargets[cursor * 2 + 1] = 0;
      phases[cursor] = rand();
      roles[cursor] = 4;
      cursor++;
    }

    // Role 5: Majestic Celestial Sky-Manta (Upper-Right Cosmos — dedicated bioluminescent silhouette & wingtip trails)
    for (let i = 0; i < mantaCount; i++) {
      const frac = i / Math.max(1, mantaCount);
      const mp = sampleMantaParticle(frac, rand);
      seeds[cursor * 2] = mp.seedX;
      seeds[cursor * 2 + 1] = mp.seedY;
      nebulaSeeds[cursor * 2] = mp.kind;
      nebulaSeeds[cursor * 2 + 1] = mp.subParam;
      snapTargets[cursor * 2] = 0;
      snapTargets[cursor * 2 + 1] = 0;
      phases[cursor] = rand();
      roles[cursor] = 5;
      sizes[cursor] = mp.size;
      cursor++;
    }

    // Role 6: Single Pair of Sculpted Diffraction-Spike Nova Stars + Dotted Constellation Link (Lower-Left Cosmos)
    for (let i = 0; i < novaCount; i++) {
      const frac = i / Math.max(1, novaCount);
      if (frac < 0.84) {
        const starIdx = i % 2;
        const partRoll = rand();
        if (partRoll < 0.26) {
          // Luminous circular core halo
          const ang = rand() * Math.PI * 2;
          const rad = Math.pow(rand(), 1.35);
          seeds[cursor * 2] = Math.cos(ang) * rad;
          seeds[cursor * 2 + 1] = Math.sin(ang) * rad;
          nebulaSeeds[cursor * 2] = 2.0; // nova core
          nebulaSeeds[cursor * 2 + 1] = starIdx;
          sizes[cursor] = 1.2 + rand() * 1.35;
        } else if (partRoll < 0.80) {
          // Vertical or horizontal diffraction spike
          const isVert = rand() < 0.5;
          const along = (rand() < 0.5 ? 1 : -1) * Math.pow(rand(), 1.38);
          const perp = (rand() - 0.5) * 2.0;
          seeds[cursor * 2] = along;
          seeds[cursor * 2 + 1] = perp;
          nebulaSeeds[cursor * 2] = isVert ? 3.0 : 4.0;
          nebulaSeeds[cursor * 2 + 1] = starIdx;
          sizes[cursor] = 1.05 + (1 - Math.abs(along)) * 1.2;
        } else {
          // Diagonal 45-degree inner diamond rays
          const isDiagB = rand() < 0.5;
          const along = (rand() < 0.5 ? 1 : -1) * Math.pow(rand(), 1.25);
          const perp = (rand() - 0.5) * 2.0;
          seeds[cursor * 2] = along;
          seeds[cursor * 2 + 1] = perp;
          nebulaSeeds[cursor * 2] = isDiagB ? 5.0 : 6.0;
          nebulaSeeds[cursor * 2 + 1] = starIdx;
          sizes[cursor] = 0.95 + (1 - Math.abs(along)) * 0.95;
        }
      } else {
        // Delicate dotted constellation bridge linking Star 0 <-> Star 1
        const t = 0.18 + rand() * 0.64;
        seeds[cursor * 2] = t;
        seeds[cursor * 2 + 1] = (rand() - 0.5) * 2.0;
        nebulaSeeds[cursor * 2] = 7.0;
        nebulaSeeds[cursor * 2 + 1] = 0;
        sizes[cursor] = 0.9 + rand() * 0.95;
      }
      snapTargets[cursor * 2] = 0;
      snapTargets[cursor * 2 + 1] = 0;
      phases[cursor] = rand();
      roles[cursor] = 6;
      cursor++;
    }

    pointsGeo = new THREE.BufferGeometry();
    pointsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pointsGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 2));
    pointsGeo.setAttribute('aNebulaSeed', new THREE.BufferAttribute(nebulaSeeds, 2));
    pointsGeo.setAttribute('aRibbon', new THREE.BufferAttribute(ribbonWeights, 1));
    pointsGeo.setAttribute('aLife', new THREE.BufferAttribute(lifeParams, 2));
    pointsGeo.setAttribute('aSnapTarget', new THREE.BufferAttribute(snapTargets, 2));
    pointsGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    pointsGeo.setAttribute('aRole', new THREE.BufferAttribute(roles, 1));
    pointsGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    pointsMat = new THREE.ShaderMaterial({
      vertexShader: PARTICLE_FIELD_VERTEX_SHADER,
      fragmentShader: PARTICLE_FIELD_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
        uAspect: { value: 16 / 9 },
        uGhostNdc: { value: new THREE.Vector2(0, 0) },
        uGhostVel: { value: new THREE.Vector2(0.2, 0) },
        uHandNdc: { value: new THREE.Vector2(0, 0) },
        uPathWake: { value: 0 },
        uNebulaGather: { value: 0 },
        uNebulaDensity: { value: 1 },
        uVortex: { value: 0 },
        uFreezeSnap: { value: 0 },
        uPixelRatio: { value: 1 },
        uPointerNdc: { value: new THREE.Vector2(0, 0) },
        uPointerStrength: { value: 0 },
        uPointerMode: { value: 1 },
        uPulseNdc: { value: new THREE.Vector2(0, 0) },
        uPulseProgress: { value: 0 },
        uPulseAmp: { value: 0 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    pointsObj = new THREE.Points(pointsGeo, pointsMat);
    pointsObj.frustumCulled = false;
    pointsObj.renderOrder = 3;
    glScene.add(pointsObj);

    // 3. Crisp Transparent 2D Overlay Quad (Ghost ethereal eyes, luminous hand arc, Era 14 stamp card)
    overlayMat = new THREE.ShaderMaterial({
      vertexShader: OVERLAY_VERTEX_SHADER,
      fragmentShader: OVERLAY_FRAGMENT_SHADER,
      uniforms: {
        uOverlayTex: { value: null },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    overlayMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), overlayMat);
    overlayMesh.renderOrder = 4;
    glScene.add(overlayMesh);
  };

  return {
    era,
    init() {},

    /**
     * Renders ONLY the crisp transparent overlay elements (ethereal glowing eyes for the borderless
     * particle ghost, Bar-2 hand-wave swirl halo, and Era 14 stamp card) so the GPU Curl-Noise
     * particle flow field shines uninterrupted underneath.
     */
    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, timeline, panelOffsetX } = renderCtx;
      const choreo = evaluateParticleFieldChoreography(eraLocalTime, timeline.clampedTime);

      ctx.clearRect(0, 0, w, h);

      if (ghost.visibleInCorridor) {
        const gx = ghost.screenX * w;
        const gy = ghost.screenY * h;
        const r = Math.max(46, Math.min(72, Math.min(w, h) * 0.076));

        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(ghost.tilt);

        // Expressive bean eyes floating clearly inside the SDF stardust spirit!
        const ex = ghost.lookX * r * 0.13;
        const ey = ghost.lookY * r * 0.08 - r * 0.22;
        const eyeSep = r * 0.33;
        const eyeW = r * 0.135;
        const eyeH = r * 0.185;

        ctx.save();
        for (const dir of [-1, 1]) {
          const cx = ex + dir * eyeSep * 0.5 + r * 0.05;
          const close = dir === 1 ? Math.max(ghost.blink, ghost.winkRight) : ghost.blink;
          ctx.save();
          ctx.translate(cx, ey);
          if (close > 0.55) {
            ctx.strokeStyle = '#0D1730';
            ctx.lineWidth = Math.max(3.2, r * 0.08);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.arc(0, eyeH * 0.22, eyeW * 1.15, Math.PI * 1.12, Math.PI * 1.88);
            ctx.stroke();
          } else {
            ctx.scale(1, Math.max(0.2, 1 - close * 1.4));
            ctx.shadowColor = '#7BD8FF';
            ctx.shadowBlur = 10;
            ctx.fillStyle = '#0C1429';
            ctx.beginPath();
            ctx.ellipse(0, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowBlur = 0;
            ctx.strokeStyle = '#A8ECFF';
            ctx.lineWidth = 1.6;
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.ellipse(-eyeW * 0.28, -eyeH * 0.34, eyeW * 0.36, eyeH * 0.3, -0.3, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Subtle joyful smile inside the glowing nebula face
        if (choreo.nebulaGather > 0.2 || choreo.vortexStrength > 0.2) {
          const smileVis = Math.max(choreo.nebulaGather, choreo.vortexStrength);
          ctx.strokeStyle = `rgba(12, 20, 41, ${0.85 * smileVis})`;
          ctx.lineWidth = Math.max(2.2, r * 0.055);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(ex + r * 0.05, ey + r * 0.19, r * 0.1, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }
        ctx.restore();

        // During 14->15 freeze-snap, display faint crisp cyan vector reticle locking onto the snapped box!
        if (choreo.freezeSnap > 0.25) {
          const snapA = (choreo.freezeSnap - 0.25) / 0.75;
          const bx = -r * 1.06;
          const by = -r * 1.18;
          const bw = r * 2.12;
          const bh = r * 2.36;

          ctx.strokeStyle = `rgba(82, 204, 240, ${snapA * 0.88})`;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(bx, by, bw, bh);
          ctx.setLineDash([]);

          ctx.fillStyle = `rgba(82, 204, 240, ${snapA * 0.92})`;
          ctx.font = '500 10.5px "JetBrains Mono", monospace';
          ctx.fillText('snap: particle → css-box', bx, by - 9);
        }

        ctx.restore();
      }

      // Subtle celestial cursor resonance ring & expanding click shockwave ripple
      const pInteract = renderCtx.particlesInteraction?.state;
      const pNow2d = renderCtx.particlesInteraction?.nowMs ?? 0;
      if (pInteract && choreo.freezeSnap < 0.5) {
        const pUni2d = evaluateParticlesUniforms(pInteract, pNow2d);
        const isAttract = pInteract.mode === 'attract';

        if (pUni2d.pulseAmp > 0.02) {
          const rx = pInteract.pulseX * w;
          const ry = pInteract.pulseY * h;
          const rippleR = Math.max(12, pUni2d.pulseProgress * Math.min(w, h) * 0.54);
          ctx.save();
          ctx.globalAlpha = pUni2d.pulseAmp * 0.65;
          ctx.strokeStyle = isAttract ? '#8BE4FF' : '#FFD496';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(rx, ry, rippleR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = pUni2d.pulseAmp * 0.28;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(rx, ry, rippleR * 0.94, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        if (pInteract.pointerActive) {
          const px = pInteract.pointerX * w;
          const py = pInteract.pointerY * h;
          const ringR = pInteract.pointerDown ? 28 : 20;
          ctx.save();
          ctx.translate(px, py);
          ctx.strokeStyle = isAttract
            ? 'rgba(136, 224, 255, 0.64)'
            : 'rgba(250, 206, 138, 0.68)';
          ctx.lineWidth = pInteract.pointerDown ? 1.9 : 1.3;
          ctx.setLineDash(isAttract ? [5, 4] : [2, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, ringR, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          // Tiny central 4-point star glint
          ctx.fillStyle = isAttract ? '#C8F4FF' : '#FFE8B8';
          ctx.beginPath();
          ctx.arc(0, 0, pInteract.pointerDown ? 3.4 : 2.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Corner Postage Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    renderWebGL(webglCtx: WebGLSceneRenderContext, ghost: GhostState): THREE.Texture | null {
      ensureWebGL(webglCtx.isSoftwareGl);
      if (!glScene || !glCamera || !bgMat || !stardustMat || !meteorMat || !pointsMat || !overlayMat) return null;

      webglCtx.renderCanvas2d();

      const choreo = evaluateParticleFieldChoreography(
        webglCtx.eraLocalTime,
        webglCtx.timeline.clampedTime,
      );

      const aspect = webglCtx.width / Math.max(1, webglCtx.height);
      const ghostNdcX = ghost.screenX * 2 - 1;
      const ghostNdcY = (1 - ghost.screenY) * 2 - 1;

      const handNdcX =
        ghostNdcX + ((0.14 + Math.cos(choreo.swirlPhase) * 0.08 * choreo.vortexStrength) / aspect);
      const handNdcY = ghostNdcY + Math.sin(choreo.swirlPhase) * 0.09 * choreo.vortexStrength;

      const t = webglCtx.timeline.clampedTime;
      const dtProbe = 0.04;
      const vxWorld = (computeGhostWorldX(t + dtProbe) - computeGhostWorldX(Math.max(0, t - dtProbe))) / (dtProbe * 2);
      const vxAspect = vxWorld * 2.0 * aspect;
      const vyAspect = -Math.cos(t * Math.PI * 2.0) * 0.14;

      const pState = webglCtx.particlesInteraction?.state ?? DEFAULT_PARTICLES_INTERACTION;
      const pNow = webglCtx.particlesInteraction?.nowMs ?? 0;
      const pUni = evaluateParticlesUniforms(pState, pNow);

      bgMat.uniforms.uTime.value = webglCtx.eraLocalTime;
      bgMat.uniforms.uGhostNdc.value.set(ghostNdcX, ghostNdcY);
      bgMat.uniforms.uVortex.value = choreo.vortexStrength;
      bgMat.uniforms.uNebulaGather.value = choreo.nebulaGather;
      bgMat.uniforms.uNebulaDensity.value = choreo.nebulaDensity;
      bgMat.uniforms.uFreezeSnap.value = choreo.freezeSnap;
      bgMat.uniforms.uAspect.value = aspect;
      bgMat.uniforms.uPointerNdc.value.set(pUni.pointerNdcX, pUni.pointerNdcY);
      bgMat.uniforms.uPointerStrength.value = pUni.pointerStrength;
      bgMat.uniforms.uPointerMode.value = pUni.pointerModeSign;
      bgMat.uniforms.uPulseNdc.value.set(pUni.pulseNdcX, pUni.pulseNdcY);
      bgMat.uniforms.uPulseProgress.value = pUni.pulseProgress;
      bgMat.uniforms.uPulseAmp.value = pUni.pulseAmp;

      const pixelRatio = Math.min(webglCtx.dpr, 1.5);

      stardustMat.uniforms.uTime.value = webglCtx.eraLocalTime;
      stardustMat.uniforms.uAspect.value = aspect;
      stardustMat.uniforms.uGhostNdc.value.set(ghostNdcX, ghostNdcY);
      stardustMat.uniforms.uFreezeSnap.value = choreo.freezeSnap;
      stardustMat.uniforms.uPixelRatio.value = pixelRatio;
      stardustMat.uniforms.uPointerNdc.value.set(pUni.pointerNdcX, pUni.pointerNdcY);
      stardustMat.uniforms.uPointerStrength.value = pUni.pointerStrength;
      stardustMat.uniforms.uPointerMode.value = pUni.pointerModeSign;

      meteorMat.uniforms.uTime.value = webglCtx.eraLocalTime;
      meteorMat.uniforms.uAspect.value = aspect;
      meteorMat.uniforms.uGhostNdc.value.set(ghostNdcX, ghostNdcY);
      meteorMat.uniforms.uFreezeSnap.value = choreo.freezeSnap;
      meteorMat.uniforms.uPixelRatio.value = pixelRatio;
      meteorMat.uniforms.uPointerNdc.value.set(pUni.pointerNdcX, pUni.pointerNdcY);
      meteorMat.uniforms.uPointerStrength.value = pUni.pointerStrength;
      meteorMat.uniforms.uPointerMode.value = pUni.pointerModeSign;
      meteorMat.uniforms.uPulseNdc.value.set(pUni.pulseNdcX, pUni.pulseNdcY);
      meteorMat.uniforms.uPulseProgress.value = pUni.pulseProgress;
      meteorMat.uniforms.uPulseAmp.value = pUni.pulseAmp;

      pointsMat.uniforms.uTime.value = webglCtx.eraLocalTime;
      pointsMat.uniforms.uAspect.value = aspect;
      pointsMat.uniforms.uGhostNdc.value.set(ghostNdcX, ghostNdcY);
      pointsMat.uniforms.uGhostVel.value.set(vxAspect, vyAspect);
      pointsMat.uniforms.uHandNdc.value.set(handNdcX, handNdcY);
      pointsMat.uniforms.uPathWake.value = choreo.pathWake;
      pointsMat.uniforms.uNebulaGather.value = choreo.nebulaGather;
      pointsMat.uniforms.uNebulaDensity.value = choreo.nebulaDensity;
      pointsMat.uniforms.uVortex.value = choreo.vortexStrength;
      pointsMat.uniforms.uFreezeSnap.value = choreo.freezeSnap;
      pointsMat.uniforms.uPixelRatio.value = pixelRatio;
      pointsMat.uniforms.uPointerNdc.value.set(pUni.pointerNdcX, pUni.pointerNdcY);
      pointsMat.uniforms.uPointerStrength.value = pUni.pointerStrength;
      pointsMat.uniforms.uPointerMode.value = pUni.pointerModeSign;
      pointsMat.uniforms.uPulseNdc.value.set(pUni.pulseNdcX, pUni.pulseNdcY);
      pointsMat.uniforms.uPulseProgress.value = pUni.pulseProgress;
      pointsMat.uniforms.uPulseAmp.value = pUni.pulseAmp;

      overlayMat.uniforms.uOverlayTex.value = webglCtx.canvas2dTexture;

      webglCtx.renderer.setRenderTarget(webglCtx.target);
      webglCtx.renderer.clear();
      webglCtx.renderer.render(glScene, glCamera);
      return webglCtx.target.texture;
    },

    dispose() {
      bgMesh?.geometry.dispose();
      bgMat?.dispose();
      stardustGeo?.dispose();
      stardustMat?.dispose();
      meteorGeo?.dispose();
      meteorMat?.dispose();
      pointsGeo?.dispose();
      pointsMat?.dispose();
      overlayMesh?.geometry.dispose();
      overlayMat?.dispose();
      glScene = null;
      glCamera = null;
      bgMat = null;
      bgMesh = null;
      stardustGeo = null;
      stardustMat = null;
      stardustPoints = null;
      meteorGeo = null;
      meteorMat = null;
      meteorPoints = null;
      pointsGeo = null;
      pointsMat = null;
      pointsObj = null;
      overlayMat = null;
      overlayMesh = null;
    },
  };
}
