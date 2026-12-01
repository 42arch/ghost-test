import * as THREE from 'three';
import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { drawEraStampCard } from './eraPlateRenderer';
import { evaluateLowpolyChoreography } from './stage3Choreography';
import {
  computeLowpolyCameraOffset,
  computeLowpolyHudLayout,
  createInitialLowpolyState,
  evaluateLowpolyTransientBoost,
  type LowpolyInteractionState,
  type LowpolyShadingMode,
} from './lowpolyInteraction';
import type { SceneModule, SceneRenderContext, WebGLSceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'lowpoly')!;

const OVERLAY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const OVERLAY_FRAG = /* glsl */ `
  precision highp float;
  uniform sampler2D uOverlayTex;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uOverlayTex, vUv);
    if (c.a < 0.005) discard;
    gl_FragColor = c;
  }
`;

const PLINTH_X = 1.88;
const PLINTH_Z = 0.08;

interface ShadeableEntry {
  mesh: THREE.Mesh;
  shadedMat: THREE.Material;
  wireShellMat: THREE.Material;
  normalMat: THREE.Material;
}

interface SpecimenSlot {
  pedestalX: number;
  pedestalZ: number;
  spinGroup: THREE.Group;
  innerMesh: THREE.Object3D;
  outerWire: THREE.Object3D;
}

function createCheckerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cells = 8;
  const step = 256 / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#314B7A' : '#1E3052';
      ctx.fillRect(x * step, y * step, step, step);
    }
  }
  ctx.strokeStyle = 'rgba(134, 240, 208, 0.44)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= cells; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, 256);
    ctx.moveTo(0, i * step);
    ctx.lineTo(256, i * step);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildLowPolyUtahTeapot(
  wireShellMat: THREE.Material,
  normalMat: THREE.Material,
): {
  group: THREE.Group;
  lidPivot: THREE.Group;
  coreDisc: THREE.Mesh;
  shadeables: ShadeableEntry[];
  wireMeshes: THREE.LineSegments[];
  disposables: { dispose(): void }[];
} {
  const disposables: { dispose(): void }[] = [];
  const shadeables: ShadeableEntry[] = [];
  const wireMeshes: THREE.LineSegments[] = [];
  const group = new THREE.Group();

  const potMat = new THREE.MeshLambertMaterial({
    color: 0x7cb0ea,
    flatShading: true,
  });
  const lidMat = new THREE.MeshLambertMaterial({
    color: 0x99caf8,
    flatShading: true,
  });
  const trimMat = new THREE.MeshLambertMaterial({
    color: 0x5282be,
    flatShading: true,
  });
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x8ef5d4,
    transparent: true,
    opacity: 0.56,
  });
  disposables.push(potMat, lidMat, trimMat, wireMat);

  const addFacetedPart = (geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D) => {
    disposables.push(geo);
    const mesh = new THREE.Mesh(geo, mat);
    parent.add(mesh);
    shadeables.push({
      mesh,
      shadedMat: mat,
      wireShellMat,
      normalMat,
    });
    const wireGeo = new THREE.WireframeGeometry(geo);
    disposables.push(wireGeo);
    const wire = new THREE.LineSegments(wireGeo, wireMat);
    wire.scale.setScalar(1.003);
    parent.add(wire);
    wireMeshes.push(wire);
    return mesh;
  };

  // Classic Utah Teapot lathe profile (12 radial facets)
  const bodyProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.62, 0.02),
    new THREE.Vector2(0.95, 0.28),
    new THREE.Vector2(1.04, 0.65),
    new THREE.Vector2(0.92, 1.02),
    new THREE.Vector2(0.68, 1.24),
    new THREE.Vector2(0.62, 1.28),
  ];
  const bodyGeo = new THREE.LatheGeometry(bodyProfile, 12);
  addFacetedPart(bodyGeo, potMat, group);

  // Base foot ring & top collar lip
  const footGeo = new THREE.CylinderGeometry(0.66, 0.72, 0.08, 12);
  const footMesh = addFacetedPart(footGeo, trimMat, group);
  footMesh.position.y = 0.04;

  const collarGeo = new THREE.TorusGeometry(0.63, 0.048, 5, 12);
  collarGeo.rotateX(Math.PI * 0.5);
  const collarMesh = addFacetedPart(collarGeo, trimMat, group);
  collarMesh.position.y = 1.27;

  // Inner luminous cavity core disc visible when the hinged lid opens
  const coreGeo = new THREE.CircleGeometry(0.56, 12);
  coreGeo.rotateX(-Math.PI * 0.5);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0x7effd8,
    transparent: true,
    opacity: 0.34,
  });
  const coreDisc = new THREE.Mesh(coreGeo, coreMat);
  coreDisc.position.y = 1.18;
  group.add(coreDisc);

  const coreRingGeo = new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.54, 0.54, 0.02, 12));
  const coreRing = new THREE.LineSegments(coreRingGeo, wireMat);
  coreRing.position.y = 1.21;
  group.add(coreRing);
  disposables.push(coreGeo, coreMat, coreRingGeo);

  // Sculpted S-curved Utah Teapot Spout (facing left toward approaching Little Ghost)
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.82, 0.44, 0),
    new THREE.Vector3(-1.25, 0.62, 0),
    new THREE.Vector3(-1.42, 1.08, 0),
    new THREE.Vector3(-1.58, 1.26, 0),
  ]);
  const spoutGeo = new THREE.TubeGeometry(spoutCurve, 7, 0.145, 7, false);
  addFacetedPart(spoutGeo, potMat, group);

  // Curved C-loop Handle on right side
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.84, 1.08, 0),
    new THREE.Vector3(1.42, 1.12, 0),
    new THREE.Vector3(1.45, 0.56, 0),
    new THREE.Vector3(0.92, 0.34, 0),
  ]);
  const handleGeo = new THREE.TubeGeometry(handleCurve, 8, 0.11, 6, false);
  addFacetedPart(handleGeo, potMat, group);

  // Articulated Hinged Lid Pivot (pivots up from right rim)
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0.64, 1.28, 0);
  group.add(lidPivot);

  const lidOffset = new THREE.Group();
  lidOffset.position.set(-0.64, 0, 0);
  lidPivot.add(lidOffset);

  const lidProfile = [
    new THREE.Vector2(0.66, 0.0),
    new THREE.Vector2(0.56, 0.14),
    new THREE.Vector2(0.28, 0.24),
    new THREE.Vector2(0.12, 0.26),
    new THREE.Vector2(0.18, 0.42),
    new THREE.Vector2(0.0, 0.48),
  ];
  const lidGeo = new THREE.LatheGeometry(lidProfile, 12);
  addFacetedPart(lidGeo, lidMat, lidOffset);

  return { group, lidPivot, coreDisc, shadeables, wireMeshes, disposables };
}

function drawViewportCornerBrackets(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const m = 14;
  const len = 18;
  ctx.save();
  ctx.strokeStyle = 'rgba(138, 227, 200, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  // Top-left
  ctx.moveTo(m, m + len);
  ctx.lineTo(m, m);
  ctx.lineTo(m + len, m);
  // Top-right
  ctx.moveTo(w - m - len, m);
  ctx.lineTo(w - m, m);
  ctx.lineTo(w - m, m + len);
  // Bottom-left
  ctx.moveTo(m, h - m - len);
  ctx.lineTo(m, h - m);
  ctx.lineTo(m + len, h - m);
  // Bottom-right
  ctx.moveTo(w - m - len, h - m);
  ctx.lineTo(w - m, h - m);
  ctx.lineTo(w - m, h - m - len);
  ctx.stroke();
  ctx.restore();
}

function drawTopRightViewportControls(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  interaction: LowpolyInteractionState,
): void {
  const layout = computeLowpolyHudLayout(w, h);
  ctx.save();
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const btn of layout.modeButtons) {
    const active = interaction.shadingMode === btn.mode;
    const hovered = interaction.hoveredMode === btn.mode;
    const { x, y, w: bw, h: bh } = btn.rect;

    ctx.fillStyle = active
      ? 'rgba(99, 214, 180, 0.24)'
      : hovered
        ? 'rgba(49, 75, 122, 0.72)'
        : 'rgba(18, 30, 54, 0.68)';
    ctx.strokeStyle = active
      ? '#7EFFD8'
      : hovered
        ? 'rgba(142, 245, 212, 0.72)'
        : 'rgba(122, 178, 232, 0.36)';
    ctx.lineWidth = active ? 1.4 : 1;
    ctx.fillRect(x, y, bw, bh);
    ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);

    ctx.fillStyle = active ? '#D8FFF4' : '#9DC2E8';
    ctx.fillText(btn.label, x + bw * 0.5, y + bh * 0.5 + 0.5);
  }

  ctx.restore();
}

function drawTopViewMiniMap(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  teapotRotY: number,
  ghost: GhostState,
  specimenHighlightIndex: number,
): void {
  const layout = computeLowpolyHudLayout(w, h);
  const { x, y, w: bw, h: bh } = layout.topViewRect;

  ctx.save();
  ctx.fillStyle = 'rgba(13, 22, 42, 0.76)';
  ctx.strokeStyle = 'rgba(126, 242, 206, 0.42)';
  ctx.lineWidth = 1;
  ctx.fillRect(x, y, bw, bh);
  ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1);

  // Mini header strip
  ctx.fillStyle = 'rgba(42, 68, 112, 0.58)';
  ctx.fillRect(x + 1, y + 1, bw - 2, 16);
  ctx.fillStyle = 'rgba(154, 244, 218, 0.88)';
  ctx.font = '600 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText('TOP VIEW (ORTHO)', x + 6, y + 12);

  // Inner viewport grid
  const gx = x + 6;
  const gy = y + 20;
  const gw = bw - 12;
  const gh = bh - 25;

  ctx.beginPath();
  ctx.rect(gx, gy, gw, gh);
  ctx.clip();

  ctx.strokeStyle = 'rgba(126, 242, 206, 0.14)';
  ctx.lineWidth = 0.75;
  for (let c = 1; c < 6; c++) {
    const lx = gx + (gw * c) / 6;
    ctx.moveTo(lx, gy);
    ctx.lineTo(lx, gy + gh);
  }
  for (let r = 1; r < 4; r++) {
    const ly = gy + (gh * r) / 4;
    ctx.moveTo(gx, ly);
    ctx.lineTo(gx + gw, ly);
  }
  ctx.stroke();

  // Map 3D world (x in -4..4, z in -3.5..2.5) to mini-map coords
  const mapPt = (wx: number, wz: number): [number, number] => [
    gx + ((wx + 4.1) / 8.2) * gw,
    gy + ((wz + 3.4) / 5.8) * gh,
  ];

  // Left 3 specimen pedestals
  const specs: [number, number][] = [
    [-3.15, -2.05],
    [-2.32, -2.38],
    [-1.48, -1.92],
  ];
  specs.forEach(([sx, sz], idx) => {
    const [px, pz] = mapPt(sx, sz);
    ctx.strokeStyle = idx === specimenHighlightIndex ? '#FFE188' : 'rgba(121, 184, 255, 0.65)';
    ctx.lineWidth = idx === specimenHighlightIndex ? 1.4 : 0.9;
    ctx.beginPath();
    ctx.arc(px, pz, 4.2, 0, Math.PI * 2);
    ctx.stroke();
  });

  // Octagonal plinth + Utah Teapot top-down wireframe outline
  const [tx, tz] = mapPt(PLINTH_X, PLINTH_Z);
  ctx.strokeStyle = 'rgba(136, 248, 214, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const ox = tx + Math.cos(a) * 14.5;
    const oy = tz + Math.sin(a) * 14.5;
    if (i === 0) ctx.moveTo(ox, oy);
    else ctx.lineTo(ox, oy);
  }
  ctx.closePath();
  ctx.stroke();

  // Rotating teapot body + spout + handle top projection
  ctx.save();
  ctx.translate(tx, tz);
  ctx.rotate(-teapotRotY);
  ctx.strokeStyle = '#94FFE0';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, 8.2, 0, Math.PI * 2);
  ctx.stroke();
  // Spout (left) + Handle (right)
  ctx.beginPath();
  ctx.moveTo(-8.2, 0);
  ctx.lineTo(-14.2, 0);
  ctx.moveTo(8.2, 0);
  ctx.lineTo(13.2, 0);
  ctx.stroke();
  ctx.restore();

  // Little Ghost live top-down dot marker
  if (ghost.visibleInCorridor) {
    const ghostWorldX = (ghost.screenX - 0.5) * 6.4;
    const [gpx, gpz] = mapPt(ghostWorldX, 0.55);
    ctx.fillStyle = '#E8F7FF';
    ctx.strokeStyle = '#7EFFD8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(gpx, gpz, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function createLowpolyScene(): SceneModule {
  let scene3d: THREE.Scene | null = null;
  let cam3d: THREE.PerspectiveCamera | null = null;
  let teapotGroup: THREE.Group | null = null;
  let lidPivot: THREE.Group | null = null;
  let teapotCoreDisc: THREE.Mesh | null = null;
  let teapotCage: THREE.LineSegments | null = null;
  let cageMat: THREE.LineBasicMaterial | null = null;
  let specimenMarker: THREE.LineSegments | null = null;
  let pointLightGizmo: THREE.Group | null = null;
  let pointLightObj: THREE.PointLight | null = null;
  let steamPuffs: THREE.LineSegments[] = [];
  let bgDeco: THREE.Object3D[] = [];
  let specimenSlots: SpecimenSlot[] = [];
  let shadeables: ShadeableEntry[] = [];
  let teapotWireMeshes: THREE.LineSegments[] = [];
  let activeShadingMode: LowpolyShadingMode = 'shaded';

  let overlayScene: THREE.Scene | null = null;
  let overlayCam: THREE.OrthographicCamera | null = null;
  let overlayMat: THREE.ShaderMaterial | null = null;

  const disposables: { dispose(): void }[] = [];

  const applyShadingMode = (mode: LowpolyShadingMode) => {
    if (activeShadingMode === mode) return;
    activeShadingMode = mode;
    for (const entry of shadeables) {
      entry.mesh.material =
        mode === 'wireframe'
          ? entry.wireShellMat
          : mode === 'normals'
            ? entry.normalMat
            : entry.shadedMat;
    }
    for (const w of teapotWireMeshes) {
      const m = w.material as THREE.LineBasicMaterial;
      m.opacity = mode === 'wireframe' ? 0.94 : mode === 'normals' ? 0.28 : 0.56;
    }
  };

  const ensureWebGL = () => {
    if (scene3d) return;

    scene3d = new THREE.Scene();
    scene3d.background = new THREE.Color(0x1c2c4d);
    scene3d.fog = new THREE.Fog(0x1c2c4d, 9.2, 24);

    cam3d = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 42);
    cam3d.position.set(0, 2.35, 6.4);
    cam3d.lookAt(0.2, 0.95, 0);

    // Classic 1990s bright 3-point studio lighting + warm movable point-light gizmo
    const ambient = new THREE.AmbientLight(0x9ec0f0, 1.1);
    const keyLight = new THREE.DirectionalLight(0xfff6e5, 1.78);
    keyLight.position.set(-4.5, 7.5, 5.5);
    const rimLight = new THREE.DirectionalLight(0x76f2d0, 1.25);
    rimLight.position.set(5.0, 3.5, -3.5);
    pointLightObj = new THREE.PointLight(0xffd27d, 1.4, 9.5);
    pointLightObj.position.set(0.75, 2.55, 0.85);
    scene3d.add(ambient, keyLight, rimLight, pointLightObj);

    // Shared mode materials for Utah Teapot & Specimens
    const wireShellMat = new THREE.MeshBasicMaterial({
      color: 0x0f1d38,
      transparent: true,
      opacity: 0.42,
    });
    const normalMat = new THREE.MeshNormalMaterial({
      flatShading: true,
    });
    disposables.push(wireShellMat, normalMat);

    // Retro Perspective Checkerboard Floor Plane
    const checkerTex = createCheckerTexture();
    const floorGeo = new THREE.PlaneGeometry(28, 28);
    const floorMat = new THREE.MeshLambertMaterial({ map: checkerTex });
    disposables.push(checkerTex, floorGeo, floorMat);
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.y = -0.35;
    scene3d.add(floor);

    // Distant 1990s Low-Poly Wireframe Horizon Peaks framing the back studio edge
    const horizonWireMat = new THREE.LineBasicMaterial({
      color: 0x5ca4e6,
      transparent: true,
      opacity: 0.34,
    });
    const horizonFillMat = new THREE.MeshBasicMaterial({
      color: 0x162440,
      transparent: true,
      opacity: 0.55,
    });
    disposables.push(horizonWireMat, horizonFillMat);

    const peakSpecs: Array<{ x: number; z: number; r: number; h: number; seg: number; rot: number }> = [
      { x: -7.2, z: -10.8, r: 2.3, h: 3.1, seg: 5, rot: 0.3 },
      { x: -4.6, z: -11.4, r: 2.7, h: 3.8, seg: 6, rot: 0.9 },
      { x: -1.8, z: -12.0, r: 2.2, h: 2.6, seg: 4, rot: 0.5 },
      { x: 1.1, z: -11.2, r: 2.9, h: 4.1, seg: 5, rot: 0.1 },
      { x: 4.2, z: -11.6, r: 2.5, h: 3.4, seg: 6, rot: 1.1 },
      { x: 6.9, z: -10.4, r: 2.2, h: 2.9, seg: 5, rot: 0.4 },
    ];
    for (const p of peakSpecs) {
      const peakGeo = new THREE.ConeGeometry(p.r, p.h, p.seg);
      const peakWireGeo = new THREE.WireframeGeometry(peakGeo);
      const peakMesh = new THREE.Mesh(peakGeo, horizonFillMat);
      const peakWire = new THREE.LineSegments(peakWireGeo, horizonWireMat);
      const py = -0.35 + p.h * 0.5;
      peakMesh.position.set(p.x, py, p.z);
      peakMesh.rotation.y = p.rot;
      peakWire.position.copy(peakMesh.position);
      peakWire.rotation.y = p.rot;
      peakWire.scale.setScalar(1.004);
      scene3d.add(peakMesh, peakWire);
      disposables.push(peakGeo, peakWireGeo);
    }

    // Classic 1990s 3D Viewport RGB Coordinate Axes Helper on the lab floor
    const axes = new THREE.AxesHelper(1.52);
    axes.position.set(-2.72, -0.32, 0.92);
    scene3d.add(axes);
    disposables.push(axes.geometry, axes.material as THREE.Material);

    // Sculpted Low-Poly Octagonal 3D Display Pedestal + Ground Contact Shadow + Floor CAD Reticle
    const plinthMat = new THREE.MeshLambertMaterial({ color: 0x3b598a, flatShading: true });
    const plinthCapMat = new THREE.MeshLambertMaterial({ color: 0x5275ad, flatShading: true });
    const plinthWireMat = new THREE.LineBasicMaterial({ color: 0x8ef5d4, transparent: true, opacity: 0.46 });

    const contactGeo = new THREE.CircleGeometry(1.36, 8);
    contactGeo.rotateX(-Math.PI * 0.5);
    contactGeo.rotateY(Math.PI / 8);
    const contactMat = new THREE.MeshBasicMaterial({
      color: 0x0b1326,
      transparent: true,
      opacity: 0.46,
    });
    const contactDisc = new THREE.Mesh(contactGeo, contactMat);
    contactDisc.position.set(PLINTH_X, -0.344, PLINTH_Z);
    scene3d.add(contactDisc);

    const reticleGeo = new THREE.RingGeometry(1.28, 1.35, 24);
    reticleGeo.rotateX(-Math.PI * 0.5);
    const reticleMat = new THREE.MeshBasicMaterial({
      color: 0x7ef2ce,
      transparent: true,
      opacity: 0.42,
    });
    const reticle = new THREE.Mesh(reticleGeo, reticleMat);
    reticle.position.set(PLINTH_X, -0.341, PLINTH_Z);
    scene3d.add(reticle);

    const baseStepGeo = new THREE.CylinderGeometry(1.16, 1.28, 0.11, 8);
    const baseStep = new THREE.Mesh(baseStepGeo, plinthMat);
    baseStep.position.set(PLINTH_X, -0.295, PLINTH_Z);
    scene3d.add(baseStep);

    const plinthBodyGeo = new THREE.CylinderGeometry(0.96, 1.12, 0.34, 8);
    const plinthBody = new THREE.Mesh(plinthBodyGeo, plinthCapMat);
    plinthBody.position.set(PLINTH_X, -0.07, PLINTH_Z);
    scene3d.add(plinthBody);

    const plinthWireGeo = new THREE.WireframeGeometry(plinthBodyGeo);
    const plinthWire = new THREE.LineSegments(plinthWireGeo, plinthWireMat);
    plinthWire.position.copy(plinthBody.position);
    plinthWire.scale.setScalar(1.004);
    scene3d.add(plinthWire);

    // CAD Wireframe Bounding Cage + 8 Glowing Corner Vertex Handle Cubes
    const cageW = 2.92;
    const cageH = 1.86;
    const cageD = 1.98;
    const cageBoxGeo = new THREE.BoxGeometry(cageW, cageH, cageD);
    const cageGeo = new THREE.EdgesGeometry(cageBoxGeo);
    cageMat = new THREE.LineBasicMaterial({ color: 0x7ef2ce, transparent: true, opacity: 0.28 });
    teapotCage = new THREE.LineSegments(cageGeo, cageMat);
    teapotCage.position.set(PLINTH_X, 1.05, PLINTH_Z);
    scene3d.add(teapotCage);

    const cornerGeo = new THREE.BoxGeometry(0.085, 0.085, 0.085);
    const cornerMat = new THREE.MeshBasicMaterial({ color: 0x94ffe0 });
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const handle = new THREE.Mesh(cornerGeo, cornerMat);
          handle.position.set((sx * cageW) * 0.5, (sy * cageH) * 0.5, (sz * cageD) * 0.5);
          teapotCage.add(handle);
        }
      }
    }

    disposables.push(
      plinthMat,
      plinthCapMat,
      plinthWireMat,
      contactGeo,
      contactMat,
      reticleGeo,
      reticleMat,
      baseStepGeo,
      plinthBodyGeo,
      plinthWireGeo,
      cageBoxGeo,
      cageGeo,
      cageMat,
      cornerGeo,
      cornerMat,
    );

    // Hero 3D Low-Poly Utah Teapot elevated cleanly on the octagonal lab pedestal
    const built = buildLowPolyUtahTeapot(wireShellMat, normalMat);
    teapotGroup = built.group;
    lidPivot = built.lidPivot;
    teapotCoreDisc = built.coreDisc;
    shadeables.push(...built.shadeables);
    teapotWireMeshes.push(...built.wireMeshes);
    disposables.push(...built.disposables);
    teapotGroup.position.set(PLINTH_X, 0.1, PLINTH_Z);
    teapotGroup.scale.setScalar(0.88);
    scene3d.add(teapotGroup);

    // Left-Back Shader Comparison Benchmark Cluster (Phong Sphere, Dual-Shell Gem, Calibration Cone)
    const specColGeo = new THREE.CylinderGeometry(0.42, 0.52, 0.44, 8);
    const specColWireGeo = new THREE.WireframeGeometry(specColGeo);
    const specRimGeo = new THREE.RingGeometry(0.46, 0.54, 16);
    specRimGeo.rotateX(-Math.PI * 0.5);
    disposables.push(specColGeo, specColWireGeo, specRimGeo);

    const phongSphereGeo = new THREE.IcosahedronGeometry(0.35, 1);
    const phongSphereMat = new THREE.MeshPhongMaterial({
      color: 0x3f88e8,
      specular: 0xc2fff0,
      shininess: 95,
      flatShading: true,
    });
    const gemGeo = new THREE.OctahedronGeometry(0.38, 0);
    const gemMat = new THREE.MeshLambertMaterial({ color: 0xe68a5c, flatShading: true });
    const gemWireGeo = new THREE.WireframeGeometry(new THREE.OctahedronGeometry(0.46, 0));
    const gemWireMat = new THREE.LineBasicMaterial({ color: 0x94ffe0, transparent: true, opacity: 0.72 });
    const coneGeo = new THREE.ConeGeometry(0.33, 0.64, 7);
    const coneMat = new THREE.MeshLambertMaterial({ color: 0x4cc49c, flatShading: true });
    const coneWireGeo = new THREE.WireframeGeometry(coneGeo);
    const sphereWireGeo = new THREE.WireframeGeometry(phongSphereGeo);

    disposables.push(
      phongSphereGeo,
      phongSphereMat,
      gemGeo,
      gemMat,
      gemWireGeo,
      gemWireMat,
      coneGeo,
      coneMat,
      coneWireGeo,
      sphereWireGeo,
    );

    const specimenConfigs: Array<{
      x: number;
      z: number;
      geo: THREE.BufferGeometry;
      mat: THREE.Material;
      wireGeo: THREE.BufferGeometry;
      yOffset: number;
    }> = [
      { x: -3.15, z: -2.05, geo: phongSphereGeo, mat: phongSphereMat, wireGeo: sphereWireGeo, yOffset: 0.48 },
      { x: -2.32, z: -2.38, geo: gemGeo, mat: gemMat, wireGeo: gemWireGeo, yOffset: 0.54 },
      { x: -1.48, z: -1.92, geo: coneGeo, mat: coneMat, wireGeo: coneWireGeo, yOffset: 0.46 },
    ];

    specimenSlots = specimenConfigs.map((cfg) => {
      const colMesh = new THREE.Mesh(specColGeo, plinthMat);
      colMesh.position.set(cfg.x, -0.13, cfg.z);
      const colWire = new THREE.LineSegments(specColWireGeo, plinthWireMat);
      colWire.position.copy(colMesh.position);
      colWire.scale.setScalar(1.004);
      const rimMesh = new THREE.Mesh(specRimGeo, contactMat);
      rimMesh.position.set(cfg.x, -0.343, cfg.z);
      scene3d!.add(colMesh, colWire, rimMesh);

      const spinGroup = new THREE.Group();
      spinGroup.position.set(cfg.x, cfg.yOffset, cfg.z);
      scene3d!.add(spinGroup);

      const innerMesh = new THREE.Mesh(cfg.geo, cfg.mat);
      const outerWire = new THREE.LineSegments(cfg.wireGeo, gemWireMat);
      outerWire.scale.setScalar(1.006);
      spinGroup.add(innerMesh, outerWire);

      shadeables.push({
        mesh: innerMesh,
        shadedMat: cfg.mat,
        wireShellMat,
        normalMat,
      });
      teapotWireMeshes.push(outerWire);

      return {
        pedestalX: cfg.x,
        pedestalZ: cfg.z,
        spinGroup,
        innerMesh,
        outerWire,
      };
    });

    // Active Specimen Selection Bracket hovering over the chosen specimen
    const markerGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.86, 0.86, 0.86));
    const markerMat = new THREE.LineBasicMaterial({ color: 0xffe082, transparent: true, opacity: 0.78 });
    specimenMarker = new THREE.LineSegments(markerGeo, markerMat);
    specimenMarker.position.set(specimenConfigs[0].x, specimenConfigs[0].yOffset, specimenConfigs[0].z);
    scene3d.add(specimenMarker);
    disposables.push(markerGeo, markerMat);

    // Floating Point-Light Wireframe Octahedron Gizmo + Gimbal Ring + Faint Light-Ray Lines
    pointLightGizmo = new THREE.Group();
    pointLightGizmo.position.set(0.75, 2.55, 0.85);
    const bulbGeo = new THREE.OctahedronGeometry(0.16, 0);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe394 });
    const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
    const bulbWireGeo = new THREE.WireframeGeometry(new THREE.OctahedronGeometry(0.24, 0));
    const bulbWireMat = new THREE.LineBasicMaterial({ color: 0xffd268, transparent: true, opacity: 0.85 });
    const bulbWire = new THREE.LineSegments(bulbWireGeo, bulbWireMat);

    const gimbalGeo = new THREE.TorusGeometry(0.3, 0.014, 4, 16);
    const gimbalMat = new THREE.MeshBasicMaterial({ color: 0x8ef5d4, transparent: true, opacity: 0.65 });
    const gimbalRing = new THREE.Mesh(gimbalGeo, gimbalMat);

    const rayPts = new Float32Array([
      0, -0.18, 0, 0.9, -1.6, -0.5,
      -0.14, -0.14, 0, 0.35, -1.5, -0.7,
      0.14, -0.14, 0, 1.35, -1.45, -0.4,
    ]);
    const rayGeo = new THREE.BufferGeometry();
    rayGeo.setAttribute('position', new THREE.BufferAttribute(rayPts, 3));
    const rayMat = new THREE.LineBasicMaterial({ color: 0xffe49e, transparent: true, opacity: 0.28 });
    const rays = new THREE.LineSegments(rayGeo, rayMat);

    pointLightGizmo.add(bulbMesh, bulbWire, gimbalRing, rays);
    scene3d.add(pointLightGizmo);
    disposables.push(bulbGeo, bulbMat, bulbWireGeo, bulbWireMat, gimbalGeo, gimbalMat, rayGeo, rayMat);

    // 28 Rising Wireframe-Triangle Steam Puffs inside Teapot Mouth
    const puffGeo = new THREE.WireframeGeometry(new THREE.TetrahedronGeometry(0.26, 0));
    const puffMat = new THREE.LineBasicMaterial({
      color: 0x94ffe0,
      transparent: true,
      opacity: 0.94,
    });
    disposables.push(puffGeo, puffMat);

    steamPuffs = [];
    for (let i = 0; i < 28; i++) {
      const seg = new THREE.LineSegments(puffGeo, puffMat);
      seg.visible = false;
      scene3d.add(seg);
      steamPuffs.push(seg);
    }

    // Classic 1990s 3D Lab Floating Background Primitives (wireframe icosahedron + faceted torus + ring)
    const icoGeo = new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.76, 0));
    const icoMat = new THREE.LineBasicMaterial({ color: 0x78c8f5, transparent: true, opacity: 0.65 });
    const ico = new THREE.LineSegments(icoGeo, icoMat);
    ico.position.set(-2.95, 2.38, -2.7);
    scene3d.add(ico);

    const torusGeo = new THREE.TorusGeometry(0.56, 0.2, 6, 10);
    const torusMat = new THREE.MeshLambertMaterial({ color: 0x6298d6, flatShading: true });
    const torus = new THREE.Mesh(torusGeo, torusMat);
    torus.position.set(3.45, 2.65, -2.95);
    const torusWireGeo = new THREE.WireframeGeometry(torusGeo);
    const torusWire = new THREE.LineSegments(torusWireGeo, icoMat);
    torusWire.scale.setScalar(1.005);
    torus.add(torusWire);
    scene3d.add(torus);
    shadeables.push({
      mesh: torus,
      shadedMat: torusMat,
      wireShellMat,
      normalMat,
    });
    teapotWireMeshes.push(torusWire);

    bgDeco = [ico, torus];
    disposables.push(icoGeo, icoMat, torusGeo, torusMat, torusWireGeo);

    // 2D Overlay Composite Pass (for faceted Little Ghost + Stamp Card + Viewport HUD)
    overlayScene = new THREE.Scene();
    overlayCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    overlayMat = new THREE.ShaderMaterial({
      vertexShader: OVERLAY_VERT,
      fragmentShader: OVERLAY_FRAG,
      uniforms: { uOverlayTex: { value: null } },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(quadGeo, overlayMat);
    overlayScene.add(quad);
    disposables.push(quadGeo, overlayMat);
  };

  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, lowpolyInteraction } = renderCtx;
      const choreo = evaluateLowpolyChoreography(eraLocalTime);
      const interaction = lowpolyInteraction?.state ?? createInitialLowpolyState();
      const nowMs = lowpolyInteraction?.nowMs ?? 0;
      const boost = evaluateLowpolyTransientBoost(interaction, nowMs);
      const lidLift = Math.min(1.18, choreo.lidLift + boost.lidBounce * 0.85);
      const teapotRotY = -0.35 + Math.sin(choreo.teapotSpin) * 0.16;

      // Transparent canvas so the real Three.js 3D Gouraud scene shows right underneath
      ctx.clearRect(0, 0, w, h);

      ctx.save();
      ctx.translate(panelOffsetX, 0);

      // Crisp camera viewfinder corner brackets + Top-Right Interactive Shading Mode Bar
      drawViewportCornerBrackets(ctx, w, h);
      drawTopRightViewportControls(ctx, w, h, interaction);

      // Subtle CAD Axis Origin Tag near the 3D AxesHelper
      const axX = w * 0.155;
      const axY = h * 0.775;
      ctx.textAlign = 'left';
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.fillStyle = '#FF6F7D';
      ctx.fillText('+X', axX + 50, axY + 6);
      ctx.fillStyle = '#88F8D6';
      ctx.fillText('+Y', axX - 10, axY - 56);
      ctx.fillStyle = '#79B8FF';
      ctx.fillText('+Z', axX - 34, axY + 24);

      // Compact Bottom-Right Orthographic TOP VIEW Mini-Viewport
      drawTopViewMiniMap(ctx, w, h, teapotRotY, ghost, interaction.specimenHighlightIndex);

      ctx.restore();

      // Hero Low-Poly Faceted Little Ghost reaching out to lift the Utah teapot lid
      if (ghost.visibleInCorridor) {
        const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.076));
        const ghostX = ghost.screenX * w;
        const ghostY = ghost.screenY * h;

        // Grounded 1990s octagonal floor shadow + subtle wireframe selection ring under ghost
        ctx.save();
        ctx.translate(ghostX, h * 0.71);
        ctx.fillStyle = 'rgba(12, 20, 40, 0.38)';
        ctx.beginPath();
        ctx.ellipse(0, 0, ghostR * 0.78, ghostR * 0.22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(136, 248, 214, 0.36)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        const lpGhost: GhostState =
          lidLift > 0.02
            ? {
                ...ghost,
                expression: 'delighted',
                lookX: 0.72,
                rightHand: {
                  ...ghost.rightHand,
                  dx: Math.min(1.22, ghost.rightHand.dx + lidLift * 0.28),
                  dy: ghost.rightHand.dy - lidLift * 0.34,
                  rotation: -0.45 * lidLift,
                },
              }
            : ghost;

        drawStyledGhost(ctx, ghostX, ghostY, lpGhost, {
          radius: ghostR,
          style: 'lowpoly',
          time: eraLocalTime,
        });
      }

      // Corner Stamp Card
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    renderWebGL(webglCtx: WebGLSceneRenderContext): THREE.Texture | null {
      ensureWebGL();
      if (!scene3d || !cam3d || !teapotGroup || !lidPivot || !overlayScene || !overlayCam || !overlayMat) {
        return null;
      }

      const interaction = webglCtx.lowpolyInteraction?.state ?? createInitialLowpolyState();
      const nowMs = webglCtx.lowpolyInteraction?.nowMs ?? 0;
      applyShadingMode(interaction.shadingMode);

      webglCtx.renderCanvas2d();

      const t = webglCtx.eraLocalTime;
      const choreo = evaluateLowpolyChoreography(t);
      const boost = evaluateLowpolyTransientBoost(interaction, nowMs);
      const lidLift = Math.min(1.18, choreo.lidLift + boost.lidBounce * 0.85);
      const steamIntensity = Math.min(1.35, choreo.steamIntensity + boost.steamBoost * 1.1);

      // Sync perspective aspect + corridor scroll + subtle interactive pointer orbit parallax
      const aspect = webglCtx.width / Math.max(1, webglCtx.height);
      if (Math.abs(cam3d.aspect - aspect) > 0.005) {
        cam3d.aspect = aspect;
        cam3d.updateProjectionMatrix();
      }
      const panShift = (webglCtx.panelOffsetX / Math.max(1, webglCtx.width)) * 4.5;
      const camOffset = computeLowpolyCameraOffset(interaction);
      cam3d.position.set(
        -panShift * 0.65 + camOffset.yawOffset * 1.6,
        2.35 + camOffset.pitchOffset * 1.1,
        6.4,
      );
      cam3d.lookAt(0.2 - panShift * 0.45, 0.95, 0);

      // Animate 3D Utah Teapot & hinged lid lift + inner luminous cavity disc
      teapotGroup.rotation.y = -0.35 + Math.sin(choreo.teapotSpin) * 0.16;
      lidPivot.rotation.z = -lidLift * 0.92;
      lidPivot.position.y = 1.28 + lidLift * 0.12;
      if (teapotCoreDisc) {
        const coreMat = teapotCoreDisc.material as THREE.MeshBasicMaterial;
        coreMat.opacity = 0.22 + Math.min(0.65, lidLift * 0.52);
      }

      // Bounding cage highlight feedback on hover or click pulse
      if (cageMat && teapotCage) {
        const targetHighlight = interaction.hoveredTarget === 'teapot' ? 0.56 : 0.28;
        cageMat.opacity = Math.min(0.95, targetHighlight + boost.cagePulse * 0.55);
      }

      // Spin left benchmark specimen primitives & move selection marker
      specimenSlots.forEach((slot, idx) => {
        slot.spinGroup.rotation.y = t * (0.48 + idx * 0.14);
        slot.outerWire.rotation.x = t * (0.28 + idx * 0.1);
      });
      if (specimenMarker && specimenSlots[interaction.specimenHighlightIndex]) {
        const activeSlot = specimenSlots[interaction.specimenHighlightIndex];
        specimenMarker.position.set(
          activeSlot.pedestalX,
          activeSlot.spinGroup.position.y + Math.sin(t * 2.4) * 0.04,
          activeSlot.pedestalZ,
        );
        specimenMarker.rotation.y = t * 0.75;
      }

      // Orbit & bob the floating Point-Light Wireframe Gizmo
      if (pointLightGizmo && pointLightObj) {
        const gx = 0.78 + Math.cos(t * 0.85) * 0.26;
        const gy = 2.55 + Math.sin(t * 1.6) * 0.12;
        const gz = 0.82 + Math.sin(t * 0.85) * 0.22;
        pointLightGizmo.position.set(gx, gy, gz);
        pointLightGizmo.rotation.y = t * 0.65;
        pointLightObj.position.set(gx, gy, gz);
      }

      // Animate rising & spinning 3D wireframe triangle steam puffs
      for (let i = 0; i < steamPuffs.length; i++) {
        const puff = steamPuffs[i];
        if (steamIntensity <= 0.02) {
          puff.visible = false;
          continue;
        }
        puff.visible = true;
        const cycle = (t * 0.92 + i / steamPuffs.length) % 1;
        const spread = 0.18 + cycle * 0.96;
        const ang = i * 2.15 + t * 1.55;
        puff.position.set(
          teapotGroup.position.x + Math.cos(ang) * spread * 0.58,
          teapotGroup.position.y + 1.14 + cycle * 1.86,
          teapotGroup.position.z + Math.sin(ang) * spread * 0.5,
        );
        const s = (0.28 + Math.sin(cycle * Math.PI) * 0.98) * steamIntensity;
        puff.scale.setScalar(Math.max(0.01, s));
        puff.rotation.set(t * 2.2 + i, t * 1.7 + i * 0.7, t * 1.3);
      }

      // Spin background floating retro 3D lab primitives
      if (bgDeco[0]) {
        bgDeco[0].rotation.set(t * 0.4, t * 0.6, 0);
      }
      if (bgDeco[1]) {
        bgDeco[1].rotation.set(t * 0.5, t * 0.35, 0.4);
      }

      // Render 3D scene into pooled render target
      const prevAutoClear = webglCtx.renderer.autoClear;
      webglCtx.renderer.setRenderTarget(webglCtx.target);
      webglCtx.renderer.autoClear = true;
      webglCtx.renderer.render(scene3d, cam3d);

      // Composite transparent 2D ghost + stamp card + viewport HUD cleanly on top
      overlayMat.uniforms.uOverlayTex.value = webglCtx.canvas2dTexture;
      webglCtx.renderer.autoClear = false;
      webglCtx.renderer.render(overlayScene, overlayCam);
      webglCtx.renderer.autoClear = prevAutoClear;

      return webglCtx.target.texture;
    },

    dispose() {
      for (const d of disposables) {
        d.dispose();
      }
      disposables.length = 0;
      scene3d = null;
      cam3d = null;
      teapotGroup = null;
      lidPivot = null;
      teapotCoreDisc = null;
      teapotCage = null;
      cageMat = null;
      specimenMarker = null;
      pointLightGizmo = null;
      pointLightObj = null;
      steamPuffs = [];
      bgDeco = [];
      specimenSlots = [];
      shadeables = [];
      teapotWireMeshes = [];
      activeShadingMode = 'shaded';
      overlayScene = null;
      overlayCam = null;
      overlayMat = null;
    },
  };
}
