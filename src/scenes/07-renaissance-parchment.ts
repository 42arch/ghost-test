import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import {
  COMPASS_POS,
  evaluateRenaissanceInteractiveBoosts,
  evaluateRenaissanceParchmentChoreography,
  evaluateRenaissanceQuillState,
  POLYHEDRON_POS,
  QUILL_REST_POS,
  WAX_SEAL_POS,
  type RenaissanceInkStroke,
  type RenaissanceStampKind,
} from './renaissanceParchmentInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'renaissanceParchment')!;

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface PolyhedronModel {
  label: string;
  vertices: readonly Vec3[];
  edges: readonly [number, number][];
  faces: readonly number[][];
}

const PHI = (1 + Math.sqrt(5)) / 2;

/**
 * Computes cyclic polygon faces for convex polyhedron vertices so we can render
 * authentic Da Vinci / Luca Pacioli bistre watercolor facet shading & cross-hatching.
 */
function buildConvexFaces(
  vertices: readonly Vec3[],
  normalCandidates: readonly Vec3[],
): number[][] {
  const faces: number[][] = [];
  for (const n of normalCandidates) {
    const len = Math.hypot(n.x, n.y, n.z) || 1;
    const nx = n.x / len;
    const ny = n.y / len;
    const nz = n.z / len;

    let maxDot = -Infinity;
    const dots = vertices.map((v) => {
      const d = v.x * nx + v.y * ny + v.z * nz;
      if (d > maxDot) maxDot = d;
      return d;
    });
    const faceVerts: number[] = [];
    for (let i = 0; i < vertices.length; i++) {
      if (maxDot - dots[i] < 0.08) faceVerts.push(i);
    }
    if (faceVerts.length < 3) continue;

    // Build tangent basis around normal (nx, ny, nz) to order vertices CCW
    const ref: Vec3 = Math.abs(nx) < 0.8 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
    const tx0 = ny * ref.z - nz * ref.y;
    const ty0 = nz * ref.x - nx * ref.z;
    const tz0 = nx * ref.y - ny * ref.x;
    const tLen = Math.hypot(tx0, ty0, tz0) || 1;
    const tx = tx0 / tLen;
    const ty = ty0 / tLen;
    const tz = tz0 / tLen;
    const bx = ny * tz - nz * ty;
    const by = nz * tx - nx * tz;
    const bz = nx * ty - ny * tx;

    const cx = faceVerts.reduce((s, idx) => s + vertices[idx].x, 0) / faceVerts.length;
    const cy = faceVerts.reduce((s, idx) => s + vertices[idx].y, 0) / faceVerts.length;
    const cz = faceVerts.reduce((s, idx) => s + vertices[idx].z, 0) / faceVerts.length;

    faceVerts.sort((a, b) => {
      const da = vertices[a];
      const db = vertices[b];
      const angA = Math.atan2(
        (da.x - cx) * bx + (da.y - cy) * by + (da.z - cz) * bz,
        (da.x - cx) * tx + (da.y - cy) * ty + (da.z - cz) * tz,
      );
      const angB = Math.atan2(
        (db.x - cx) * bx + (db.y - cy) * by + (db.z - cz) * bz,
        (db.x - cx) * tx + (db.y - cy) * ty + (db.z - cz) * tz,
      );
      return angA - angB;
    });

    const key = [...faceVerts].sort((a, b) => a - b).join(',');
    if (!faces.some((f) => [...f].sort((a, b) => a - b).join(',') === key)) {
      faces.push(faceVerts);
    }
  }
  return faces;
}

const POLYHEDRA: readonly PolyhedronModel[] = (() => {
  // 0. Regular Octahedron
  const octVerts: Vec3[] = [
    { x: 1, y: 0, z: 0 },
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: -1, z: 0 },
    { x: 0, y: 0, z: 1 },
    { x: 0, y: 0, z: -1 },
  ];
  const octEdges: [number, number][] = [
    [0, 2], [0, 3], [0, 4], [0, 5],
    [1, 2], [1, 3], [1, 4], [1, 5],
    [2, 4], [4, 3], [3, 5], [5, 2],
  ];
  const octNormals: Vec3[] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) octNormals.push({ x: sx, y: sy, z: sz });
    }
  }

  // 1. Perspective Cube (Hexahedron)
  const s = 0.72;
  const cubeVerts: Vec3[] = [
    { x: -s, y: -s, z: -s },
    { x: s, y: -s, z: -s },
    { x: s, y: s, z: -s },
    { x: -s, y: s, z: -s },
    { x: -s, y: -s, z: s },
    { x: s, y: -s, z: s },
    { x: s, y: s, z: s },
    { x: -s, y: s, z: s },
  ];
  const cubeEdges: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
    [0, 6], [1, 7],
  ];
  const cubeNormals: Vec3[] = [
    { x: 1, y: 0, z: 0 }, { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 }, { x: 0, y: -1, z: 0 },
    { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: -1 },
  ];

  // 2. Cuboctahedron (Da Vinci's signature De Divina Proportione solid)
  const c = 0.72;
  const cuboVerts: Vec3[] = [
    { x: c, y: c, z: 0 }, { x: c, y: -c, z: 0 }, { x: -c, y: c, z: 0 }, { x: -c, y: -c, z: 0 },
    { x: c, y: 0, z: c }, { x: c, y: 0, z: -c }, { x: -c, y: 0, z: c }, { x: -c, y: 0, z: -c },
    { x: 0, y: c, z: c }, { x: 0, y: c, z: -c }, { x: 0, y: -c, z: c }, { x: 0, y: -c, z: -c },
  ];
  const cuboEdges: [number, number][] = [];
  for (let i = 0; i < cuboVerts.length; i++) {
    for (let j = i + 1; j < cuboVerts.length; j++) {
      const d = Math.hypot(
        cuboVerts[i].x - cuboVerts[j].x,
        cuboVerts[i].y - cuboVerts[j].y,
        cuboVerts[i].z - cuboVerts[j].z,
      );
      if (Math.abs(d - c * Math.SQRT2) < 0.08) cuboEdges.push([i, j]);
    }
  }
  const cuboNormals: Vec3[] = [...cubeNormals, ...octNormals];

  // 3. Regular Icosahedron (built directly from Golden Ratio φ)
  const norm = Math.hypot(1, PHI);
  const a = 1 / norm;
  const b = PHI / norm;
  const icoVerts: Vec3[] = [
    { x: 0, y: a, z: b }, { x: 0, y: -a, z: b }, { x: 0, y: a, z: -b }, { x: 0, y: -a, z: -b },
    { x: a, y: b, z: 0 }, { x: -a, y: b, z: 0 }, { x: a, y: -b, z: 0 }, { x: -a, y: -b, z: 0 },
    { x: b, y: 0, z: a }, { x: -b, y: 0, z: a }, { x: b, y: 0, z: -a }, { x: -b, y: 0, z: -a },
  ];
  const icoEdges: [number, number][] = [];
  for (let i = 0; i < icoVerts.length; i++) {
    for (let j = i + 1; j < icoVerts.length; j++) {
      const d = Math.hypot(
        icoVerts[i].x - icoVerts[j].x,
        icoVerts[i].y - icoVerts[j].y,
        icoVerts[i].z - icoVerts[j].z,
      );
      if (Math.abs(d - 2 * a) < 0.09) icoEdges.push([i, j]);
    }
  }
  const icoNormals: Vec3[] = [];
  for (let i = 0; i < icoVerts.length; i++) {
    for (let j = i + 1; j < icoVerts.length; j++) {
      for (let k = j + 1; k < icoVerts.length; k++) {
        const dij = Math.hypot(icoVerts[i].x - icoVerts[j].x, icoVerts[i].y - icoVerts[j].y, icoVerts[i].z - icoVerts[j].z);
        const djk = Math.hypot(icoVerts[j].x - icoVerts[k].x, icoVerts[j].y - icoVerts[k].y, icoVerts[j].z - icoVerts[k].z);
        const dik = Math.hypot(icoVerts[i].x - icoVerts[k].x, icoVerts[i].y - icoVerts[k].y, icoVerts[i].z - icoVerts[k].z);
        if (Math.abs(dij - 2 * a) < 0.09 && Math.abs(djk - 2 * a) < 0.09 && Math.abs(dik - 2 * a) < 0.09) {
          icoNormals.push({
            x: icoVerts[i].x + icoVerts[j].x + icoVerts[k].x,
            y: icoVerts[i].y + icoVerts[j].y + icoVerts[k].y,
            z: icoVerts[i].z + icoVerts[j].z + icoVerts[k].z,
          });
        }
      }
    }
  }

  return [
    {
      label: 'CUBOCTAHEDRON',
      vertices: cuboVerts,
      edges: cuboEdges,
      faces: buildConvexFaces(cuboVerts, cuboNormals),
    },
    {
      label: 'ICOSAHEDRON · φ',
      vertices: icoVerts,
      edges: icoEdges,
      faces: buildConvexFaces(icoVerts, icoNormals),
    },
    {
      label: 'OCTAHEDRON',
      vertices: octVerts,
      edges: octEdges,
      faces: buildConvexFaces(octVerts, octNormals),
    },
    {
      label: 'HEXAHEDRON',
      vertices: cubeVerts,
      edges: cubeEdges,
      faces: buildConvexFaces(cubeVerts, cubeNormals),
    },
  ];
})();

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Deterministic signed hash in [-1, 1] for jitter-free hand-drawn strokes. */
function hashSigned(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2 - 1;
}

/**
 * Draws an authentic hand-inked quill pen line with slight organic bow,
 * draftsman endpoint overrun, and a subtle split-nib echo.
 */
function sketchLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  seed: number,
  strokeStyle: string,
  lineWidth = 1.15,
  overrunPx = 1.8,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;

  const bow = hashSigned(seed) * Math.min(1.8, len * 0.018);
  const ov1 = overrunPx * (0.4 + 0.6 * Math.abs(hashSigned(seed + 3)));
  const ov2 = overrunPx * (0.4 + 0.6 * Math.abs(hashSigned(seed + 7)));
  const sx = x1 - ux * ov1;
  const sy = y1 - uy * ov1;
  const ex = x2 + ux * ov2;
  const ey = y2 + uy * ov2;
  const mx = (sx + ex) * 0.5 + nx * bow;
  const my = (sy + ey) * 0.5 + ny * bow;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(mx, my, ex, ey);
  ctx.stroke();

  // Subtle split-nib secondary ink trace
  ctx.globalAlpha *= 0.34;
  ctx.lineWidth = Math.max(0.55, lineWidth * 0.6);
  ctx.beginPath();
  ctx.moveTo(sx + nx * 0.55, sy + ny * 0.55);
  ctx.quadraticCurveTo(mx - nx * bow * 0.4, my - ny * bow * 0.4, ex - nx * 0.45, ey - ny * 0.45);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a hand-drawn double-pass iron-gall ink arc/circle (subtle pen modulation).
 */
function sketchArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAng: number,
  endAng: number,
  seed: number,
  strokeStyle: string,
  lineWidth = 1.15,
): void {
  const segs = Math.max(10, Math.round((Math.abs(endAng - startAng) * radius) / 9));
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = pass === 0 ? lineWidth : Math.max(0.55, lineWidth * 0.55);
    ctx.globalAlpha = pass === 0 ? 1 : 0.36;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const a = lerp(startAng, endAng, t);
      const wobble = hashSigned(seed + pass * 41 + i * 2.3) * Math.min(1.1, radius * 0.015);
      const r = radius + wobble + (pass === 1 ? 0.65 : 0);
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Fills the current clipped region with fine Da Vinci left-handed parallel quill hatching.
 */
function fillDiagonalHatching(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  spacing: number,
  strokeStyle: string,
  lineWidth = 0.72,
  angleRad = -0.68,
  seedBase = 17,
): void {
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const diag = Math.hypot(w, h) * 0.75;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const nx = -sin;
  const ny = cos;

  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  let idx = 0;
  for (let d = -diag; d <= diag; d += spacing) {
    const jitter = hashSigned(seedBase + idx * 3.1) * spacing * 0.12;
    const ox = cx + nx * (d + jitter);
    const oy = cy + ny * (d + jitter);
    const bow = hashSigned(seedBase + idx * 5.7) * 1.1;
    ctx.beginPath();
    ctx.moveTo(ox - cos * diag, oy - sin * diag);
    ctx.quadraticCurveTo(ox + nx * bow, oy + ny * bow, ox + cos * diag, oy + sin * diag);
    ctx.stroke();
    idx++;
  }
  ctx.restore();
}

/**
 * Draws an illuminated hand-drawn acanthus/vine corner flourish inside the codex border.
 */
function drawIlluminatedCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  flipX: 1 | -1,
  flipY: 1 | -1,
  scale: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flipX * scale, flipY * scale);

  // Delicate double-inked botanical tendril curls
  ctx.strokeStyle = 'rgba(72, 46, 24, 0.55)';
  ctx.lineWidth = 1.05;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(3, 38);
  ctx.bezierCurveTo(4, 16, 14, 6, 38, 3);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(154, 54, 34, 0.45)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(9, 28);
  ctx.bezierCurveTo(10, 13, 15, 10, 29, 9);
  ctx.stroke();

  // Hand-drawn tiny leaf sprigs & gold-leaf dot accent
  ctx.fillStyle = 'rgba(198, 146, 48, 0.58)';
  ctx.strokeStyle = 'rgba(66, 40, 22, 0.65)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(13, 8);
  ctx.quadraticCurveTo(19, 10, 17, 17);
  ctx.quadraticCurveTo(10, 16, 13, 8);
  ctx.fill();
  ctx.stroke();

  // Stippled ink dots
  ctx.fillStyle = 'rgba(72, 46, 24, 0.48)';
  for (const [dx, dy] of [[22, 13], [13, 22], [27, 8], [8, 27]]) {
    ctx.beginPath();
    ctx.arc(dx, dy, 1.05, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Draws a hand-illuminated Renaissance drop-cap initial ("L") with botanical vine filigree,
 * mottled mineral ultramarine lapis wash, and gold-leaf serif calligraphy.
 */
function drawIlluminatedDropCap(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  glow: number,
): void {
  ctx.save();
  ctx.translate(x, y);

  // Botanical margin vine tendril sprouting from the illuminated capital
  ctx.strokeStyle = 'rgba(72, 44, 24, 0.56)';
  ctx.lineWidth = 0.95;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, size * 0.25);
  ctx.bezierCurveTo(-15, size * 0.05, -14, -size * 0.24, 4, -size * 0.22);
  ctx.moveTo(-3, size * 0.78);
  ctx.bezierCurveTo(-16, size * 0.95, -10, size * 1.18, 10, size * 1.14);
  ctx.stroke();

  ctx.fillStyle = 'rgba(154, 54, 34, 0.48)';
  ctx.beginPath();
  ctx.ellipse(-10, size * 0.08, 3.2, 1.8, -0.5, 0, Math.PI * 2);
  ctx.ellipse(-10, size * 0.98, 3.2, 1.8, 0.6, 0, Math.PI * 2);
  ctx.fill();

  // Translucent ochre & ultramarine mineral wash field (not an opaque flat sticker box)
  const pad = size * 0.09;
  ctx.fillStyle = 'rgba(202, 152, 56, 0.38)';
  ctx.fillRect(0, 0, size, size);

  const lapisWash = ctx.createRadialGradient(
    size * 0.42,
    size * 0.44,
    size * 0.06,
    size * 0.5,
    size * 0.5,
    size * 0.55,
  );
  lapisWash.addColorStop(0, 'rgba(34, 68, 114, 0.86)');
  lapisWash.addColorStop(0.75, 'rgba(26, 52, 88, 0.78)');
  lapisWash.addColorStop(1, 'rgba(38, 66, 104, 0.64)');
  ctx.fillStyle = lapisWash;
  ctx.fillRect(pad, pad, size - pad * 2, size - pad * 2);

  // Fine white-ink & vermilion manuscript vine scroll inside lapis field
  ctx.strokeStyle = 'rgba(226, 134, 98, 0.62)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(size * 0.65, size * 0.36, size * 0.16, 0.2, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(size * 0.38, size * 0.7, size * 0.13, Math.PI * 0.6, Math.PI * 1.95);
  ctx.stroke();

  // Hand-ruled double sepia quill border with slight draftsman corner overruns
  sketchLine(ctx, 0, 0, size, 0, 101, 'rgba(68, 42, 22, 0.8)', 1.15, 2.2);
  sketchLine(ctx, size, 0, size, size, 102, 'rgba(68, 42, 22, 0.8)', 1.15, 2.2);
  sketchLine(ctx, size, size, 0, size, 103, 'rgba(68, 42, 22, 0.8)', 1.15, 2.2);
  sketchLine(ctx, 0, size, 0, 0, 104, 'rgba(68, 42, 22, 0.8)', 1.15, 2.2);

  // Hand-drawn gold-leaf & sepia outlined uncial "L"
  ctx.fillStyle = glow > 0.1 ? '#FAF0C2' : 'rgba(238, 200, 108, 0.92)';
  ctx.strokeStyle = 'rgba(56, 34, 18, 0.85)';
  ctx.lineWidth = 0.8;
  ctx.font = `700 ${Math.round(size * 0.62)}px Georgia, "Times New Roman", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('L', size * 0.51, size * 0.54);
  ctx.strokeText('L', size * 0.51, size * 0.54);

  ctx.restore();
}

/**
 * Draws authentic Renaissance italic mirror-script marginalia (varied ascenders, descenders,
 * word spacing, hairline upstrokes, and tiny inline geometric ratio note) in iron-gall sepia ink.
 */
function drawMirrorMarginalia(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  rows: number,
  seedOffset: number,
  rubricTitle?: string,
): void {
  ctx.save();
  let startY = y;

  if (rubricTitle) {
    ctx.fillStyle = 'rgba(148, 52, 34, 0.84)';
    ctx.font = 'italic 600 11.5px "Noto Serif SC", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(rubricTitle, x, startY);
    sketchLine(ctx, x, startY + 4, x + width * 0.78, startY + 4, seedOffset + 9, 'rgba(148, 52, 34, 0.36)', 0.8, 3);
    startY += 18;
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (let r = 0; r < rows; r++) {
    const ry = startY + r * 14.5;
    const lineEnd = x + width * (0.72 + ((r * 37 + seedOffset) % 24) * 0.01);
    let px = x;
    let charIdx = 0;

    while (px < lineEnd) {
      const wordLen = 3 + (Math.abs(Math.round(hashSigned(seedOffset + r * 31 + charIdx) * 10)) % 5);
      for (let c = 0; c < wordLen && px < lineEnd; c++) {
        const seed = seedOffset * 17 + r * 53 + charIdx * 7;
        const h = hashSigned(seed);
        const charW = 3.2 + Math.abs(h) * 2.2;
        const slant = -2.2; // Leftward Renaissance mirror-writing slant!
        const hasAsc = c === 0 || h > 0.62;
        const hasDesc = !hasAsc && h < -0.58;
        const topY = ry - (hasAsc ? 7.5 : 3.4);
        const botY = ry + (hasDesc ? 4.4 : 0.6);

        ctx.strokeStyle = `rgba(68, 42, 24, ${0.42 + Math.abs(h) * 0.24})`;
        ctx.lineWidth = c % 2 === 0 ? 1.05 : 0.72;
        ctx.beginPath();
        ctx.moveTo(px + slant, topY);
        ctx.bezierCurveTo(
          px + charW * 0.2 + slant,
          ry - 1.5,
          px + charW * 0.65,
          botY,
          px + charW,
          ry - 2.6 + hashSigned(seed + 2) * 1.4,
        );
        ctx.stroke();

        // Occasional italic loop / crossbar tick
        if (hasAsc && Math.abs(hashSigned(seed + 5)) > 0.55) {
          ctx.lineWidth = 0.65;
          ctx.beginPath();
          ctx.moveTo(px + slant - 1.5, topY + 2.2);
          ctx.lineTo(px + charW * 0.75, topY + 1.2);
          ctx.stroke();
        }
        px += charW * 0.92;
        charIdx++;
      }
      // Natural word space
      px += 4.5 + Math.abs(hashSigned(seedOffset + r * 19 + charIdx)) * 3.5;
      charIdx++;
    }
  }
  ctx.restore();
}

/**
 * Draws an authentic Leonardo da Vinci Codex Atlanticus iron-gall mechanical bevel gear study:
 * red-chalk construction pitch circles, delicate hand-sketched gear teeth, translucent sepia wash,
 * and fine 45° left-handed pen hatching (no thick cartoon borders or solid plastic fill).
 */
function drawMechanicalGear(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  teeth: number,
  angle: number,
  hovered: boolean,
  seedOffset = 0,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  const inkMain = hovered ? 'rgba(150, 52, 34, 0.88)' : 'rgba(62, 38, 22, 0.82)';
  const chalkRed = 'rgba(154, 58, 40, 0.32)';

  // Non-rotating Da Vinci drafting construction crosshairs & pitch circle in sanguigna chalk
  sketchLine(ctx, -radius * 1.22, 0, radius * 1.22, 0, 200 + seedOffset, chalkRed, 0.8, 4);
  sketchLine(ctx, 0, -radius * 1.22, 0, radius * 1.22, 201 + seedOffset, chalkRed, 0.8, 4);
  ctx.save();
  ctx.strokeStyle = chalkRed;
  ctx.lineWidth = 0.8;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.rotate(angle);

  // Build gear perimeter path
  const traceGearOuter = () => {
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.3) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.54) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.84) / teeth) * Math.PI * 2;
      const rIn = radius * 0.84;
      const rOut = radius;
      if (i === 0) ctx.moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      else ctx.lineTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn);
      ctx.lineTo(Math.cos(a1) * rOut, Math.sin(a1) * rOut);
      ctx.lineTo(Math.cos(a2) * rOut, Math.sin(a2) * rOut);
      ctx.lineTo(Math.cos(a3) * rIn, Math.sin(a3) * rIn);
    }
    ctx.closePath();
  };

  // Translucent bistre sepia watercolor wash inside rim (outer ring minus inner window)
  ctx.save();
  traceGearOuter();
  ctx.moveTo(radius * 0.65, 0);
  ctx.arc(0, 0, radius * 0.65, 0, Math.PI * 2, true);
  ctx.fillStyle = hovered ? 'rgba(182, 114, 62, 0.24)' : 'rgba(168, 128, 78, 0.22)';
  ctx.fill('evenodd');

  // Fine Da Vinci diagonal quill hatching clipped to rim & teeth
  ctx.clip('evenodd');
  fillDiagonalHatching(
    ctx,
    -radius,
    -radius,
    radius * 2,
    radius * 2,
    4.2,
    'rgba(72, 44, 24, 0.26)',
    0.7,
    -0.68 - angle,
    300 + seedOffset,
  );
  ctx.restore();

  // Hand-sketched delicate iron-gall ink contour around gear teeth & double inner rim
  ctx.strokeStyle = inkMain;
  ctx.lineWidth = 1.15;
  ctx.lineJoin = 'round';
  traceGearOuter();
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 0.7;
  ctx.scale(0.99, 1.008);
  traceGearOuter();
  ctx.stroke();
  ctx.restore();

  sketchArc(ctx, 0, 0, radius * 0.65, 0, Math.PI * 2, 320 + seedOffset, inkMain, 1.05);
  sketchArc(ctx, 0, 0, radius * 0.60, 0, Math.PI * 2, 325 + seedOffset, 'rgba(72, 44, 24, 0.4)', 0.7);

  // 4 mortise-and-tenon wooden spokes with fine woodgrain ink strokes
  for (let s = 0; s < 4; s++) {
    const sa = (s / 4) * Math.PI * 2;
    const cos = Math.cos(sa);
    const sin = Math.sin(sa);
    const px = -sin;
    const py = cos;
    const halfW = radius * 0.065;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cos * radius * 0.2 + px * halfW, sin * radius * 0.2 + py * halfW);
    ctx.lineTo(cos * radius * 0.64 + px * halfW * 0.85, sin * radius * 0.64 + py * halfW * 0.85);
    ctx.lineTo(cos * radius * 0.64 - px * halfW * 0.85, sin * radius * 0.64 - py * halfW * 0.85);
    ctx.lineTo(cos * radius * 0.2 - px * halfW, sin * radius * 0.2 - py * halfW);
    ctx.closePath();
    ctx.fillStyle = 'rgba(176, 134, 82, 0.24)';
    ctx.fill();
    ctx.restore();

    sketchLine(
      ctx,
      cos * radius * 0.2 + px * halfW,
      sin * radius * 0.2 + py * halfW,
      cos * radius * 0.65 + px * halfW * 0.85,
      sin * radius * 0.65 + py * halfW * 0.85,
      340 + s * 4 + seedOffset,
      inkMain,
      0.95,
      1.4,
    );
    sketchLine(
      ctx,
      cos * radius * 0.2 - px * halfW,
      sin * radius * 0.2 - py * halfW,
      cos * radius * 0.65 - px * halfW * 0.85,
      sin * radius * 0.65 - py * halfW * 0.85,
      341 + s * 4 + seedOffset,
      inkMain,
      0.95,
      1.4,
    );

    // Hand-inked wooden peg/pin square at rim join
    const rx = cos * radius * 0.74;
    const ry = sin * radius * 0.74;
    ctx.strokeStyle = inkMain;
    ctx.lineWidth = 0.85;
    ctx.strokeRect(rx - 1.6, ry - 1.6, 3.2, 3.2);
  }

  // Central wooden hub & axle cross-pin
  ctx.fillStyle = 'rgba(156, 114, 68, 0.24)';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.21, 0, Math.PI * 2);
  ctx.fill();
  sketchArc(ctx, 0, 0, radius * 0.21, 0, Math.PI * 2, 360 + seedOffset, inkMain, 1.1);
  sketchArc(ctx, 0, 0, radius * 0.08, 0, Math.PI * 2, 362 + seedOffset, inkMain, 0.9);

  ctx.restore();
}

/**
 * Draws a Leonardo clockwork anchor escapement & cross-hatched brass/lead pendulum
 * (pure hand-inked quill + sepia wash + contour hatching, zero plastic gradient ball).
 */
function drawClockworkPendulum(
  ctx: CanvasRenderingContext2D,
  pivotX: number,
  pivotY: number,
  length: number,
  swingRad: number,
  hovered: boolean,
): void {
  ctx.save();
  ctx.translate(pivotX, pivotY);

  const inkMain = hovered ? 'rgba(150, 52, 34, 0.9)' : 'rgba(62, 38, 22, 0.82)';

  // Faint sanguigna red-chalk swing arc & extreme-position ghosted guides
  ctx.strokeStyle = 'rgba(154, 58, 40, 0.36)';
  ctx.lineWidth = 0.85;
  ctx.setLineDash([3, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, length, Math.PI * 0.5 - 0.38, Math.PI * 0.5 + 0.38);
  ctx.stroke();
  ctx.setLineDash([]);

  // Vertical plumb reference hairline
  sketchLine(ctx, 0, -14, 0, length + 18, 410, 'rgba(154, 58, 40, 0.24)', 0.75, 2);

  ctx.rotate(swingRad);

  // Anchor escapement fork at top pivot (fine hand-inked escapement pallets)
  sketchLine(ctx, -16, -6, -11, 5, 411, inkMain, 1.15, 1.6);
  sketchLine(ctx, 16, -6, 11, 5, 412, inkMain, 1.15, 1.6);
  sketchArc(ctx, 0, 4, 17, Math.PI * 1.18, Math.PI * 1.82, 413, inkMain, 1.15);

  // Slender hand-drafted rod with subtle shadow line
  sketchLine(ctx, 0, 0, 0, length - 11, 414, inkMain, 1.25, 1.2);
  sketchLine(ctx, 2, 6, 2, length - 12, 415, 'rgba(72, 44, 24, 0.34)', 0.65, 0.5);

  // Engraved & cross-hatched pendulum bob (sepia ink wash + curved latitude hatching, NO glossy ball!)
  const bobR = 11.5;
  ctx.save();
  ctx.translate(0, length);
  ctx.fillStyle = 'rgba(186, 144, 82, 0.34)';
  ctx.beginPath();
  ctx.arc(0, 0, bobR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, bobR, 0, Math.PI * 2);
  ctx.clip();
  // Shaded right crescent wash
  ctx.fillStyle = 'rgba(104, 66, 34, 0.22)';
  ctx.beginPath();
  ctx.arc(4, 3, bobR * 0.95, 0, Math.PI * 2);
  ctx.fill();
  // Curved meridian & diagonal cross-hatching on lower-right face
  ctx.strokeStyle = 'rgba(64, 38, 22, 0.45)';
  ctx.lineWidth = 0.7;
  for (let h = -3; h <= 4; h++) {
    ctx.beginPath();
    ctx.arc(bobR * 0.35, bobR * 0.25, Math.abs(h) * 2.3 + 2.5, -0.4, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.restore();

  sketchArc(ctx, 0, 0, bobR, 0, Math.PI * 2, 416, inkMain, 1.15);
  sketchArc(ctx, 0, 0, bobR * 0.52, 0, Math.PI * 2, 417, 'rgba(72, 44, 24, 0.4)', 0.65);
  ctx.restore();

  // Top pivot pin
  ctx.fillStyle = 'rgba(62, 38, 22, 0.8)';
  ctx.beginPath();
  ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the interactive Brass Dividers Compass as an authentic hand-inked & bistre-washed
 * Renaissance caliper study with engraved hatching and steel points.
 */
function drawBrassDividersCompass(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  active: boolean,
  sweep: number,
  hovered: boolean,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  if (hovered || active || sweep > 0.02) {
    const glow = Math.max(hovered ? 0.5 : 0, active ? 0.65 : 0, sweep);
    const halo = ctx.createRadialGradient(0, 4, 8, 0, 4, 58);
    halo.addColorStop(0, `rgba(214, 166, 72, ${0.32 * glow})`);
    halo.addColorStop(1, 'rgba(214, 166, 72, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 4, 58, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(-0.22 + Math.sin(sweep * Math.PI) * 0.24);
  const spread = active ? 0.44 : 0.31 + Math.sin(sweep * Math.PI) * 0.14;
  const inkMain = hovered || active ? 'rgba(148, 52, 34, 0.9)' : 'rgba(58, 36, 20, 0.84)';

  // Soft watercolor wash shadow onto parchment (no harsh grey bar)
  ctx.save();
  ctx.translate(4, 6);
  ctx.strokeStyle = 'rgba(92, 60, 30, 0.11)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -38);
  ctx.lineTo(-Math.sin(spread) * 86, -38 + Math.cos(spread) * 86);
  ctx.moveTo(0, -38);
  ctx.lineTo(Math.sin(spread) * 86, -38 + Math.cos(spread) * 86);
  ctx.stroke();
  ctx.restore();

  // Graduated wing arc connecting legs (hand-etched tick marks)
  sketchArc(ctx, 0, -38, 44, Math.PI * 0.5 - spread - 0.14, Math.PI * 0.5 + spread + 0.14, 501, inkMain, 1.15);
  sketchArc(ctx, 0, -38, 40, Math.PI * 0.5 - spread - 0.1, Math.PI * 0.5 + spread + 0.1, 502, 'rgba(72, 44, 24, 0.45)', 0.75);
  for (let t = -3; t <= 3; t++) {
    const ta = Math.PI * 0.5 + t * 0.11;
    sketchLine(
      ctx,
      Math.cos(ta) * 40,
      -38 + Math.sin(ta) * 40,
      Math.cos(ta) * 44,
      -38 + Math.sin(ta) * 44,
      504 + t,
      inkMain,
      0.75,
      0.5,
    );
  }

  // Two chamfered brass & iron legs with sepia wash + fine cross-hatched shading
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(0, -38);
    ctx.rotate(dir * spread);

    ctx.beginPath();
    ctx.moveTo(-4.2, 0);
    ctx.lineTo(4.2, 0);
    ctx.lineTo(2.2, 62);
    ctx.lineTo(0, 88);
    ctx.lineTo(-2.2, 62);
    ctx.closePath();
    ctx.fillStyle = 'rgba(196, 152, 74, 0.34)';
    ctx.fill();

    // Shaded right facet + fine transverse engraving ticks
    ctx.fillStyle = 'rgba(98, 64, 32, 0.18)';
    ctx.beginPath();
    ctx.moveTo(0.4, 0);
    ctx.lineTo(4.2, 0);
    ctx.lineTo(2.2, 62);
    ctx.lineTo(0, 88);
    ctx.closePath();
    ctx.fill();

    // Chamfer ridge centerline
    sketchLine(ctx, 0, 8, 0, 62, 520 + dir, 'rgba(72, 44, 24, 0.45)', 0.7, 0.5);
    for (let h = 10; h < 58; h += 4.5) {
      sketchLine(ctx, 0.4, h, 3.2 - h * 0.02, h + 1.5, 530 + dir * 20 + h, 'rgba(66, 40, 22, 0.42)', 0.65, 0.3);
    }

    // Crisp outer ink outline
    sketchLine(ctx, -4.2, 0, -2.2, 62, 560 + dir, inkMain, 1.05, 1.0);
    sketchLine(ctx, 4.2, 0, 2.2, 62, 561 + dir, inkMain, 1.05, 1.0);
    sketchLine(ctx, -2.2, 62, 0, 88, 562 + dir, inkMain, 1.0, 0.6);
    sketchLine(ctx, 2.2, 62, 0, 88, 563 + dir, inkMain, 1.0, 0.6);

    // Steel tip ink shade
    ctx.fillStyle = 'rgba(66, 54, 42, 0.5)';
    ctx.beginPath();
    ctx.moveTo(-1.8, 65);
    ctx.lineTo(1.8, 65);
    ctx.lineTo(0, 88);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Pierced circular hinge head with concentric inked rings & hatched shading
  ctx.fillStyle = 'rgba(202, 158, 76, 0.38)';
  ctx.beginPath();
  ctx.arc(0, -38, 10, 0, Math.PI * 2);
  ctx.fill();
  sketchArc(ctx, 0, -38, 10, 0, Math.PI * 2, 570, inkMain, 1.15);
  sketchArc(ctx, 0, -38, 6.2, 0, Math.PI * 2, 571, 'rgba(72, 44, 24, 0.5)', 0.75);
  sketchArc(ctx, 0, -51.5, 4, 0, Math.PI * 2, 572, inkMain, 1.0);

  ctx.fillStyle = inkMain;
  ctx.beginPath();
  ctx.arc(0, -38, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Subtle italic sepia caption
  ctx.rotate(0.22);
  ctx.fillStyle = active ? 'rgba(148, 52, 34, 0.9)' : 'rgba(84, 52, 28, 0.78)';
  ctx.font = 'italic 600 11px "Noto Serif SC", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(active ? 'φ 黄金构图 · 开' : '圆规 · 点击测绘', 0, 62);

  ctx.restore();
}

/**
 * Draws the full-folio Golden-Ratio Construction Overlay when the Brass Compass is toggled on.
 */
function drawGoldenConstructionOverlay(
  ctx: CanvasRenderingContext2D,
  vitX: number,
  vitY: number,
  vitR: number,
  w: number,
  h: number,
  intensity: number,
  time: number,
): void {
  if (intensity <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = intensity;

  ctx.strokeStyle = 'rgba(176, 124, 38, 0.42)';
  ctx.lineWidth = 1.05;
  ctx.setLineDash([6, 5]);
  for (const mult of [1.28, 1.618, 2.05]) {
    ctx.beginPath();
    ctx.arc(vitX, vitY, vitR * mult, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.strokeStyle = 'rgba(154, 58, 40, 0.24)';
  ctx.lineWidth = 0.9;
  const corners: Array<[number, number]> = [
    [w * 0.06, h * 0.08],
    [w * 0.94, h * 0.08],
    [w * 0.06, h * 0.92],
    [w * 0.94, h * 0.92],
  ];
  for (const [cx, cy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(vitX, vitY);
    ctx.stroke();
  }

  const sweepAng = time * 0.55;
  ctx.strokeStyle = 'rgba(182, 128, 38, 0.52)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(vitX, vitY);
  ctx.lineTo(vitX + Math.cos(sweepAng) * vitR * 1.62, vitY + Math.sin(sweepAng) * vitR * 1.62);
  ctx.stroke();

  const rectW = vitR * 2 * 1.618;
  const rectH = vitR * 2;
  ctx.strokeStyle = 'rgba(176, 124, 38, 0.42)';
  ctx.lineWidth = 1.05;
  ctx.strokeRect(vitX - rectW * 0.5, vitY - rectH * 0.5, rectW, rectH);

  ctx.restore();
}

/**
 * Draws Leonardo da Vinci / Luca Pacioli's rotating 3D De Divina Proportione Polyhedron:
 * shaded translucent bistre facets, hand-etched cross-hatching on shadow planes,
 * fine double-inked edges with vertex overruns (no cartoon dots!), and dashed hidden edges.
 */
function drawRotatingPolyhedron(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  polyIndex: number,
  rotY: number,
  rotX: number,
  spinGlow: number,
  hovered: boolean,
): void {
  const model = POLYHEDRA[polyIndex % POLYHEDRA.length];
  ctx.save();
  ctx.translate(cx, cy);

  if (hovered || spinGlow > 0.02) {
    const glow = Math.max(hovered ? 0.45 : 0, spinGlow);
    const aura = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius * 1.32);
    aura.addColorStop(0, `rgba(218, 174, 82, ${0.28 * glow})`);
    aura.addColorStop(1, 'rgba(218, 174, 82, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint red-chalk circumsphere construction circle
  ctx.strokeStyle = 'rgba(154, 58, 40, 0.25)';
  ctx.lineWidth = 0.85;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.08, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);

  const rotated3d = model.vertices.map((v) => {
    const x1 = v.x * cosY + v.z * sinY;
    const z1 = -v.x * sinY + v.z * cosY;
    const y2 = v.y * cosX - z1 * sinX;
    const z2 = v.y * sinX + z1 * cosX;
    return { x: x1, y: y2, z: z2 };
  });

  const projected = rotated3d.map((v) => {
    const persp = 2.8 / (2.8 - v.z * 0.72);
    return {
      px: v.x * radius * persp,
      py: v.y * radius * persp,
      z: v.z,
    };
  });

  // 1. Render front-facing polyhedron facets with translucent sepia watercolor wash + pen hatching
  const lightDir = { x: -0.58, y: -0.62, z: 0.52 };
  const visibleFaces = model.faces
    .map((f, fIdx) => {
      const p0 = rotated3d[f[0]];
      const p1 = rotated3d[f[1]];
      const p2 = rotated3d[f[2]];
      const ux = p1.x - p0.x;
      const uy = p1.y - p0.y;
      const uz = p1.z - p0.z;
      const vx = p2.x - p0.x;
      const vy = p2.y - p0.y;
      const vz = p2.z - p0.z;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const cx3 = f.reduce((s, idx) => s + rotated3d[idx].x, 0) / f.length;
      const cy3 = f.reduce((s, idx) => s + rotated3d[idx].y, 0) / f.length;
      const cz3 = f.reduce((s, idx) => s + rotated3d[idx].z, 0) / f.length;
      if (nx * cx3 + ny * cy3 + nz * cz3 < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const nLen = Math.hypot(nx, ny, nz) || 1;
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
      const lDot = nx * lightDir.x + ny * lightDir.y + nz * lightDir.z;
      return { f, fIdx, avgZ: cz3, nz, lDot };
    })
    .filter((item) => item.nz > -0.05)
    .sort((a, b) => a.avgZ - b.avgZ);

  for (const face of visibleFaces) {
    const shade = Math.max(0, Math.min(1, 0.5 - face.lDot * 0.55));
    ctx.save();
    ctx.beginPath();
    face.f.forEach((vIdx, idx) => {
      const pt = projected[vIdx];
      if (idx === 0) ctx.moveTo(pt.px, pt.py);
      else ctx.lineTo(pt.px, pt.py);
    });
    ctx.closePath();

    // Warm ivory highlight on lit faces, translucent bistre sepia wash on shaded faces
    ctx.fillStyle =
      shade < 0.32
        ? `rgba(255, 249, 232, ${0.26 - shade * 0.4})`
        : `rgba(128, 86, 46, ${0.06 + (shade - 0.32) * 0.28})`;
    ctx.fill();

    // Fine hand-penned hatching inside darker facets
    if (shade > 0.36) {
      ctx.clip();
      const spacing = shade > 0.62 ? 3.8 : 5.2;
      fillDiagonalHatching(
        ctx,
        -radius * 1.1,
        -radius * 1.1,
        radius * 2.2,
        radius * 2.2,
        spacing,
        `rgba(68, 42, 24, ${0.14 + (shade - 0.36) * 0.25})`,
        0.65,
        -0.68,
        610 + face.fIdx * 13,
      );
    }
    ctx.restore();
  }

  // 2. Render wireframe edges back-to-front with draftsman line overruns & faint rear dash
  const sortedEdges = model.edges
    .map(([i, j], eIdx) => ({
      i,
      j,
      eIdx,
      avgZ: (projected[i].z + projected[j].z) * 0.5,
    }))
    .sort((a, b) => a.avgZ - b.avgZ);

  for (const edge of sortedEdges) {
    const p1 = projected[edge.i];
    const p2 = projected[edge.j];
    const frontness = Math.max(0, Math.min(1, (edge.avgZ + 1) * 0.5));
    if (frontness < 0.42) {
      ctx.save();
      ctx.strokeStyle = hovered
        ? 'rgba(148, 52, 34, 0.26)'
        : 'rgba(72, 46, 26, 0.24)';
      ctx.lineWidth = 0.75;
      ctx.setLineDash([2.5, 3]);
      ctx.beginPath();
      ctx.moveTo(p1.px, p1.py);
      ctx.lineTo(p2.px, p2.py);
      ctx.stroke();
      ctx.restore();
    } else {
      const col = hovered
        ? `rgba(148, 52, 34, ${0.42 + frontness * 0.48})`
        : `rgba(58, 36, 20, ${0.38 + frontness * 0.48})`;
      sketchLine(
        ctx,
        p1.px,
        p1.py,
        p2.px,
        p2.py,
        650 + edge.eIdx,
        col,
        0.85 + frontness * 0.5,
        2.2,
      );
    }
  }

  // Subtle italic Latin polyhedron label
  ctx.fillStyle = hovered ? 'rgba(148, 52, 34, 0.9)' : 'rgba(84, 52, 28, 0.78)';
  ctx.font = 'italic 600 10.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(model.label, 0, radius * 1.32);

  ctx.restore();
}

/**
 * Draws the embossed Crimson Wax Seal ("MD") as a hand-tinted antique carmine & sepia-etched
 * impression with organic stippled relief and woven silk bookmark tails (zero plastic gradient).
 */
function drawCrimsonWaxSeal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  burst: number,
  hovered: boolean,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const pulseScale = scale * (1 + Math.sin(burst * Math.PI) * 0.12);
  ctx.scale(pulseScale, pulseScale);

  // Twin woven silk bookmark ribbon tails with fine ink weave hatching
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.rotate(dir * 0.24);
    const traceRibbon = () => {
      ctx.beginPath();
      ctx.moveTo(-6.5, 16);
      ctx.lineTo(6.5, 16);
      ctx.lineTo(8.5, 43);
      ctx.lineTo(0, 37);
      ctx.lineTo(-8.5, 43);
      ctx.closePath();
    };
    traceRibbon();
    ctx.fillStyle = 'rgba(132, 46, 36, 0.74)';
    ctx.fill();

    ctx.save();
    ctx.clip();
    fillDiagonalHatching(ctx, -10, 14, 20, 32, 3.2, 'rgba(54, 18, 14, 0.35)', 0.65, 0.45, 700 + dir);
    ctx.restore();

    traceRibbon();
    ctx.strokeStyle = 'rgba(58, 22, 16, 0.76)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.restore();
  }

  if (burst > 0.02 || hovered) {
    const g = Math.max(burst, hovered ? 0.42 : 0);
    const halo = ctx.createRadialGradient(0, 0, 14, 0, 0, 44 + burst * 18);
    halo.addColorStop(0, `rgba(226, 182, 86, ${0.38 * g})`);
    halo.addColorStop(1, 'rgba(226, 182, 86, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 44 + burst * 18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Organic irregular hand-poured wax silhouette
  const traceWaxPool = () => {
    ctx.beginPath();
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const wobble =
        26 +
        Math.sin(i * 3.1 + 0.4) * 2.1 +
        Math.cos(i * 5.3) * 1.4 +
        hashSigned(720 + i) * 1.1;
      const px = Math.cos(a) * wobble;
      const py = Math.sin(a) * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  // Soft watercolor contact bleed under wax
  ctx.save();
  ctx.translate(2, 3);
  traceWaxPool();
  ctx.fillStyle = 'rgba(84, 42, 24, 0.16)';
  ctx.fill();
  ctx.restore();

  traceWaxPool();
  ctx.fillStyle = 'rgba(154, 50, 38, 0.86)';
  ctx.fill();

  // Clipped carmine wash & fine woodcut/etching relief hatching inside wax
  ctx.save();
  traceWaxPool();
  ctx.clip();
  const waxShade = ctx.createRadialGradient(-7, -7, 3, 2, 2, 29);
  waxShade.addColorStop(0, 'rgba(228, 124, 96, 0.28)');
  waxShade.addColorStop(0.65, 'rgba(138, 40, 30, 0.18)');
  waxShade.addColorStop(1, 'rgba(74, 18, 14, 0.48)');
  ctx.fillStyle = waxShade;
  ctx.fillRect(-30, -30, 60, 60);
  fillDiagonalHatching(ctx, -28, -28, 56, 56, 3.8, 'rgba(56, 16, 12, 0.24)', 0.62, -0.68, 740);
  ctx.restore();

  traceWaxPool();
  ctx.strokeStyle = 'rgba(58, 18, 14, 0.78)';
  ctx.lineWidth = 1.05;
  ctx.stroke();

  // Embossed stamped inner rim & stippled notch ring
  sketchArc(ctx, 0, 0, 19, 0, Math.PI * 2, 750, hovered || burst > 0.1 ? '#F2D27C' : 'rgba(232, 184, 142, 0.62)', 1.1);
  sketchArc(ctx, 0, 0, 16.5, 0, Math.PI * 2, 751, 'rgba(58, 18, 14, 0.55)', 0.75);

  // Embossed "MD" calligraphy seal impression
  ctx.fillStyle = 'rgba(246, 218, 168, 0.88)';
  ctx.font = '700 10.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('MD', 0, 1);

  if (burst > 0.05) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + burst * 0.6;
      const dist = 28 + (1 - burst) * 22;
      ctx.fillStyle = `rgba(234, 192, 92, ${burst * 0.85})`;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * dist, Math.sin(a) * dist, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Draws the hand-inked & cross-hatched octagonal inkwell resting at QUILL_REST_POS
 * and the natural feathered Goose-Quill Pen with wispy asymmetric barbs.
 */
function drawInkwellAndQuill(
  ctx: CanvasRenderingContext2D,
  wellX: number,
  wellY: number,
  quillX: number,
  quillY: number,
  scale: number,
  tiltRad: number,
  dipGlow: number,
  hovered: boolean,
  dragging: boolean,
): void {
  const inkMain = hovered || dragging ? 'rgba(148, 52, 34, 0.9)' : 'rgba(58, 36, 20, 0.84)';

  // 1. Hand-inked & hatched faceted bronze/pewter inkwell
  ctx.save();
  ctx.translate(wellX, wellY);
  ctx.scale(scale, scale);

  // Soft watercolor contact smudge on vellum
  ctx.fillStyle = 'rgba(84, 54, 28, 0.12)';
  ctx.beginPath();
  ctx.ellipse(2, 21, 22, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const tracePot = () => {
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.lineTo(12, -8);
    ctx.lineTo(18.5, 13.5);
    ctx.quadraticCurveTo(0, 22, -18.5, 13.5);
    ctx.closePath();
  };

  tracePot();
  ctx.fillStyle = 'rgba(182, 142, 78, 0.34)';
  ctx.fill();

  // Faceted sepia ink-wash + cross-hatched shading on right half of pot
  ctx.save();
  tracePot();
  ctx.clip();
  ctx.fillStyle = 'rgba(104, 68, 34, 0.22)';
  ctx.fillRect(0, -10, 22, 36);
  fillDiagonalHatching(ctx, -4, -10, 26, 35, 3.3, 'rgba(58, 36, 20, 0.36)', 0.68, -0.68, 810);
  // Subtle facet edge lines
  sketchLine(ctx, -4.5, -8, -7, 17, 811, 'rgba(64, 40, 22, 0.5)', 0.75, 0.5);
  sketchLine(ctx, 4.5, -8, 7, 17, 812, 'rgba(64, 40, 22, 0.5)', 0.75, 0.5);
  ctx.restore();

  // Crisp hand-inked outline
  sketchLine(ctx, -12, -8, -18.5, 13.5, 813, inkMain, 1.1, 1.0);
  sketchLine(ctx, 12, -8, 18.5, 13.5, 814, inkMain, 1.1, 1.0);
  sketchArc(ctx, 0, -2, 22, 0.62, Math.PI - 0.62, 815, inkMain, 1.1);

  // Lip rim & dark iron-gall ink pool
  ctx.fillStyle = 'rgba(196, 156, 86, 0.42)';
  ctx.beginPath();
  ctx.ellipse(0, -8, 12.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = inkMain;
  ctx.lineWidth = 1.05;
  ctx.stroke();

  ctx.fillStyle = 'rgba(34, 20, 12, 0.88)';
  ctx.beginPath();
  ctx.ellipse(0, -8, 8.6, 3.4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (dipGlow > 0.04) {
    ctx.strokeStyle = `rgba(218, 172, 74, ${dipGlow * 0.8})`;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.ellipse(0, -8, 13 + (1 - dipGlow) * 14, 5.5 + (1 - dipGlow) * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = hovered || dragging ? 'rgba(148, 52, 34, 0.9)' : 'rgba(84, 52, 28, 0.78)';
  ctx.font = 'italic 600 11px "Noto Serif SC", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(dragging ? '✦ 挥毫手绘中 ✦' : '鹅毛笔 · 拖拽绘稿', 0, 38);

  ctx.restore();

  // 2. Hand-drawn natural Goose-Quill Pen with wispy feather barbs (no thick cartoon outline)
  ctx.save();
  ctx.translate(quillX, quillY - (dragging ? 0 : 8 * scale));
  ctx.scale(scale, scale);

  if (hovered || dragging) {
    const nibAura = ctx.createRadialGradient(0, 0, 2, 0, 0, dragging ? 26 : 20);
    nibAura.addColorStop(0, dragging ? 'rgba(222, 176, 76, 0.44)' : 'rgba(206, 156, 58, 0.28)');
    nibAura.addColorStop(1, 'rgba(222, 176, 76, 0)');
    ctx.fillStyle = nibAura;
    ctx.beginPath();
    ctx.arc(0, 0, dragging ? 26 : 20, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.rotate(tiltRad);

  if (dragging) {
    ctx.save();
    ctx.translate(7, 10);
    ctx.strokeStyle = 'rgba(72, 46, 22, 0.13)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(6, -46, 14, -92);
    ctx.stroke();
    ctx.restore();
  }

  // Soft translucent ivory-parchment feather wash (natural plume silhouette with split notches)
  ctx.fillStyle = 'rgba(255, 250, 236, 0.72)';
  ctx.beginPath();
  ctx.moveTo(2, -22);
  ctx.bezierCurveTo(-17, -42, -15, -76, 10, -104);
  ctx.bezierCurveTo(23, -84, 21, -46, 4, -21);
  ctx.closePath();
  ctx.fill();

  // Delicate individual wispy feather barbs drawn from rachis outward (authentic quill etching)
  ctx.lineCap = 'round';
  for (let b = 0; b < 22; b++) {
    const t = b / 21;
    // Quadratic point along shaft (0,0) -> (3,-44) -> (10,-100)
    const st = 0.23 + t * 0.76;
    const mt = 1 - st;
    const sx = mt * mt * 0 + 2 * mt * st * 3 + st * st * 10;
    const sy = mt * mt * 0 + 2 * mt * st * -44 + st * st * -100;

    // Natural V-notches at two spots along vane
    const notchGap = b === 8 || b === 15 ? 0.55 : 1.0;
    const env = Math.sin(t * Math.PI) * notchGap;
    const leftLen = (5 + env * 13) * (0.88 + 0.16 * hashSigned(850 + b));
    const rightLen = (4 + env * 10) * (0.88 + 0.16 * hashSigned(880 + b));

    ctx.strokeStyle = b % 3 === 0 ? inkMain : 'rgba(74, 46, 26, 0.56)';
    ctx.lineWidth = b % 4 === 0 ? 0.95 : 0.68;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx - leftLen * 0.55, sy - 3.5, sx - leftLen, sy - 9.5);
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + rightLen * 0.55, sy - 3, sx + rightLen, sy - 8.5);
    ctx.stroke();
  }

  // Fine rachis shaft + biacca white-chalk ridge highlight
  ctx.strokeStyle = 'rgba(255, 252, 244, 0.78)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(0.8, -12);
  ctx.quadraticCurveTo(3.8, -44, 10.6, -100);
  ctx.stroke();

  sketchLine(ctx, 0, 0, 3, -44, 891, inkMain, 1.45, 0.5);
  sketchLine(ctx, 3, -44, 10, -102, 892, inkMain, 1.1, 0.8);

  // Sharpened split-quill nib dipped in iron-gall ink
  ctx.fillStyle = 'rgba(42, 24, 12, 0.88)';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(-2.6, -10);
  ctx.lineTo(2.6, -10);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(246, 232, 200, 0.6)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(0, 1);
  ctx.lineTo(0, -7);
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws the user's live iron-gall sepia calligraphy ink strokes sketched with the Goose-Quill Pen.
 */
function drawUserInkStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: readonly RenaissanceInkStroke[],
  w: number,
  h: number,
  panelOffsetX: number,
  nowMs: number,
): void {
  if (strokes.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const stroke of strokes) {
    if (stroke.points.length < 2) continue;
    const age = Math.max(0, (nowMs - stroke.createdAtMs) / 1000);
    const wetGlow = Math.max(0, 1 - age * 0.65);

    ctx.strokeStyle =
      wetGlow > 0.1
        ? `rgba(62, 34, 18, ${0.84 + wetGlow * 0.12})`
        : 'rgba(66, 40, 22, 0.78)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < stroke.points.length; i++) {
      const px = stroke.points[i].nx * w + panelOffsetX;
      const py = stroke.points[i].ny * h;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        const prev = stroke.points[i - 1];
        const prevX = prev.nx * w + panelOffsetX;
        const prevY = prev.ny * h;
        ctx.quadraticCurveTo(prevX, prevY, (prevX + px) * 0.5, (prevY + py) * 0.5);
      }
    }
    const lastPt = stroke.points[stroke.points.length - 1];
    ctx.lineTo(lastPt.nx * w + panelOffsetX, lastPt.ny * h);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(154, 58, 40, 0.24)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a sanguigna red-chalk Renaissance sketchbook marginalia stamp placed by clicking open vellum.
 */
function drawSketchStamp(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  kind: RenaissanceStampKind,
  popScale: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(popScale, popScale);
  ctx.strokeStyle = 'rgba(150, 52, 34, 0.76)';
  ctx.fillStyle = 'rgba(196, 146, 62, 0.14)';
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';

  if (kind === 'spiral') {
    ctx.beginPath();
    for (let i = 0; i <= 36; i++) {
      const t = i / 36;
      const ang = t * Math.PI * 3.4;
      const rad = 2.5 + t * 18;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (kind === 'compass-rose') {
    sketchArc(ctx, 0, 0, 15, 0, Math.PI * 2, 910, 'rgba(150, 52, 34, 0.72)', 1.0);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const len = i % 2 === 0 ? 22 : 12;
      sketchLine(ctx, 0, 0, Math.cos(a) * len, Math.sin(a) * len, 920 + i, 'rgba(150, 52, 34, 0.72)', 0.95, 1.5);
    }
  } else if (kind === 'star-poly') {
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
      const a = ((i * 2) / 5) * Math.PI * 2 - Math.PI * 0.5;
      const px = Math.cos(a) * 19;
      const py = Math.sin(a) * 19;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    sketchArc(ctx, 0, 0, 19, 0, Math.PI * 2, 930, 'rgba(150, 52, 34, 0.65)', 0.95);
  } else {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.beginPath();
      ctx.moveTo(2, 0);
      ctx.quadraticCurveTo(12, -14, 24, -6);
      ctx.quadraticCurveTo(16, 2, 12, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

/**
 * Draws the Da Vinci Vitruvian Proportions circle with hand-etched double-compass rings,
 * draftsman tangent overrun construction lines, fine astrolabe ticks, hatched Fibonacci
 * golden-ratio subdivisions, and faint sanguigna dual-pose echoes.
 */
function drawVitruvianDiagram(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  glow: number,
  hovered: boolean,
): void {
  ctx.save();
  ctx.translate(cx, cy);

  if (glow > 0.02 || hovered) {
    const gIntensity = Math.max(glow, hovered ? 0.35 : 0);
    const aura = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius * 1.28);
    aura.addColorStop(0, `rgba(232, 192, 102, ${0.24 * gIntensity})`);
    aura.addColorStop(0.65, `rgba(196, 144, 52, ${0.1 * gIntensity})`);
    aura.addColorStop(1, 'rgba(196, 144, 52, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle translucent parchment wash inside Vitruvian compass ring
  ctx.fillStyle = 'rgba(248, 238, 212, 0.18)';
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // 360° hand-inked astrolabe perimeter degree ticks
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const r0 = radius * (isMajor ? 0.96 : 0.985);
    const r1 = radius * (isMajor ? 1.045 : 1.018);
    ctx.strokeStyle = isMajor
      ? `rgba(150, 54, 36, ${0.44 + glow * 0.4})`
      : 'rgba(72, 46, 26, 0.32)';
    ctx.lineWidth = isMajor ? 1.05 : 0.65;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad) * r0, Math.sin(rad) * r0);
    ctx.lineTo(Math.cos(rad) * r1, Math.sin(rad) * r1);
    ctx.stroke();
  }

  // Hand-drafted double Vitruvian compass rings (fine quill lines, not thick uniform ring)
  const ringCol = glow > 0.15 ? 'rgba(154, 96, 28, 0.88)' : 'rgba(66, 42, 24, 0.74)';
  sketchArc(ctx, 0, 0, radius, 0, Math.PI * 2, 1001, ringCol, 1.35);
  sketchArc(ctx, 0, 0, radius * 1.046, 0, Math.PI * 2, 1002, `rgba(176, 126, 44, ${0.34 + glow * 0.48})`, 0.95 + glow * 0.6);

  // Inscribed Vitruvian square drawn with draftsman corner overruns
  const sqSide = radius * 1.66;
  const sqTop = radius - sqSide;
  const halfSq = sqSide * 0.5;
  const sqCol = 'rgba(66, 42, 24, 0.72)';
  sketchLine(ctx, -halfSq, sqTop, halfSq, sqTop, 1010, sqCol, 1.2, 8);
  sketchLine(ctx, halfSq, sqTop, halfSq, sqTop + sqSide, 1011, sqCol, 1.2, 8);
  sketchLine(ctx, halfSq, sqTop + sqSide, -halfSq, sqTop + sqSide, 1012, sqCol, 1.2, 8);
  sketchLine(ctx, -halfSq, sqTop + sqSide, -halfSq, sqTop, 1013, sqCol, 1.2, 8);

  // Leonardo cubit/palm proportional measuring scale along bottom bar
  const barY = sqTop + sqSide + 12;
  sketchLine(ctx, -halfSq, barY, halfSq, barY, 1015, 'rgba(68, 42, 24, 0.62)', 0.95, 4);
  for (let tIdx = 0; tIdx <= 8; tIdx++) {
    const tx = -halfSq + (sqSide * tIdx) / 8;
    const tickH = tIdx % 2 === 0 ? 7 : 4;
    sketchLine(ctx, tx, barY - tickH * 0.5, tx, barY + tickH * 0.5, 1020 + tIdx, 'rgba(68, 42, 24, 0.58)', 0.85, 0.8);
  }

  // Sanguigna red-chalk construction diagonals & axes
  ctx.strokeStyle = `rgba(154, 58, 40, ${0.32 + glow * 0.34})`;
  ctx.lineWidth = 0.88;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(-halfSq, sqTop);
  ctx.lineTo(halfSq, sqTop + sqSide);
  ctx.moveTo(halfSq, sqTop);
  ctx.lineTo(-halfSq, sqTop + sqSide);
  ctx.moveTo(-radius * 1.15, 0);
  ctx.lineTo(radius * 1.15, 0);
  ctx.moveTo(0, -radius * 1.15);
  ctx.lineTo(0, radius * 1.15);
  ctx.stroke();
  ctx.setLineDash([]);

  // Vitruvian dual-pose arm-reach echo arcs in red chalk during Bar-2 illumination
  if (glow > 0.12) {
    ctx.save();
    ctx.strokeStyle = `rgba(154, 58, 40, ${0.42 * glow})`;
    ctx.lineWidth = 1.15;
    ctx.setLineDash([3.5, 4]);
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * radius * 0.24, -radius * 0.08);
      ctx.lineTo(side * radius * 0.82, -radius * 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * radius * 0.24, -radius * 0.02);
      ctx.lineTo(side * sqSide * 0.49, -radius * 0.02);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Delicate etched Golden Ratio Fibonacci spiral (fine ink curve + subtle dashed under-arc)
  ctx.strokeStyle = `rgba(172, 118, 38, ${0.4 + glow * 0.52})`;
  ctx.lineWidth = 1.05 + glow * 0.65;
  ctx.beginPath();
  for (let i = 0; i <= 54; i++) {
    const t = i / 54;
    const ang = t * Math.PI * 2.6 - Math.PI * 0.5;
    const rad = radius * 0.1 * Math.pow(1.618, t * 4.4);
    const px = Math.cos(ang) * rad;
    const py = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Subtle corner shading hatch in upper-left & lower-right circle-vs-square spandrels
  ctx.save();
  ctx.strokeStyle = 'rgba(72, 44, 24, 0.22)';
  ctx.lineWidth = 0.65;
  for (let i = 0; i < 6; i++) {
    sketchLine(ctx, -halfSq + 4, sqTop + 6 + i * 5.5, -halfSq + 18 - i * 2.2, sqTop + 4, 1050 + i, 'rgba(72, 44, 24, 0.2)', 0.65, 0.4);
  }
  ctx.restore();

  // Roman proportion numeral callouts
  ctx.fillStyle = 'rgba(130, 50, 32, 0.84)';
  ctx.font = 'italic 600 12.5px "Noto Serif SC", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('φ · 1.618', 0, -radius - 22);
  ctx.fillText('I', -halfSq - 14, 4);
  ctx.fillText('V', halfSq + 14, 4);
  ctx.font = 'italic 500 10px Georgia, serif';
  ctx.fillText('PROPORTIO SPIRITUS', 0, barY + 15);

  ctx.restore();
}

/**
 * Draws Leonardo da Vinci's inked Ornithopter Flying-Machine study (Codex on the Flight of Birds):
 * translucent linen watercolor wash, fine articulated wooden spars & joint pins, sanguigna pulley
 * rigging, delicate cross-hatching along membranes, and soft watercolor shadow (no thick cartoon outline!).
 */
function drawDaVinciOrnithopter(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  wingFlapRad: number,
  flightProgress: number,
  hovered: boolean,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft watercolor sepia elevation shadow (feathered radial wash, NOT a flat dark cartoon oval)
  const liftPx = Math.sin(flightProgress * Math.PI) * 34;
  ctx.save();
  ctx.translate(8 + liftPx * 0.45, 18 + liftPx * 0.6);
  const washShadow = ctx.createRadialGradient(0, 0, 6, 0, 0, 56);
  washShadow.addColorStop(0, `rgba(94, 62, 32, ${0.15 + Math.sin(flightProgress * Math.PI) * 0.08})`);
  washShadow.addColorStop(0.65, 'rgba(94, 62, 32, 0.06)');
  washShadow.addColorStop(1, 'rgba(94, 62, 32, 0)');
  ctx.fillStyle = washShadow;
  ctx.beginPath();
  ctx.ellipse(0, 0, 58, 18, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.rotate(-0.14 - Math.sin(flightProgress * Math.PI) * 0.16);

  const ink = hovered ? 'rgba(148, 52, 34, 0.9)' : 'rgba(58, 36, 20, 0.85)';
  const chalkRed = 'rgba(154, 58, 40, 0.46)';
  const membraneWash = 'rgba(242, 224, 186, 0.42)';

  // Articulated bat-ribbed flying-machine wings
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.rotate(wingFlapRad);

    // Translucent parchment membrane wash
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.quadraticCurveTo(42, -44, 96, -24);
    ctx.quadraticCurveTo(78, -6, 70, 12);
    ctx.quadraticCurveTo(48, 2, 36, 16);
    ctx.quadraticCurveTo(20, 6, 8, 12);
    ctx.closePath();
    ctx.fillStyle = membraneWash;
    ctx.fill();

    // Clipped sepia shadow wash & diagonal quill hatching inside wing membrane
    ctx.save();
    ctx.clip();
    const wingGrad = ctx.createLinearGradient(10, -26, 70, 16);
    wingGrad.addColorStop(0, 'rgba(136, 92, 48, 0.16)');
    wingGrad.addColorStop(0.5, 'rgba(136, 92, 48, 0.03)');
    wingGrad.addColorStop(1, 'rgba(136, 92, 48, 0.12)');
    ctx.fillStyle = wingGrad;
    ctx.fillRect(0, -48, 102, 72);

    fillDiagonalHatching(ctx, 8, -42, 88, 60, 4.4, 'rgba(72, 44, 24, 0.28)', 0.65, -0.66, 1100 + side * 20);
    ctx.restore();

    // Delicate hand-inked wing leading edge & scalloped trailing edges
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -4);
    ctx.quadraticCurveTo(42, -44, 96, -24);
    ctx.quadraticCurveTo(78, -6, 70, 12);
    ctx.quadraticCurveTo(48, 2, 36, 16);
    ctx.quadraticCurveTo(20, 6, 8, 12);
    ctx.stroke();

    // Secondary double-stroke leading spar line (hand-drawn wooden spar thickness)
    ctx.strokeStyle = 'rgba(64, 38, 22, 0.65)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(8, -1.5);
    ctx.quadraticCurveTo(42, -41, 95, -23.5);
    ctx.stroke();

    // Articulated wooden spar ribs with tiny leather-joint ring ticks
    const ribs: Array<[number, number]> = [
      [96, -24],
      [70, 12],
      [36, 16],
    ];
    ribs.forEach(([rx, ry], idx) => {
      sketchLine(ctx, 10, -2, rx, ry, 1130 + side * 10 + idx, 'rgba(62, 38, 22, 0.78)', 1.0, 1.5);
      // Joint knuckle ring halfway along spar
      const jx = (10 + rx) * 0.45;
      const jy = (-2 + ry) * 0.45;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.arc(jx, jy, 2.0, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Sanguigna red-chalk pulley & lever rigging cables
    sketchLine(ctx, 46, -24, 4, -14, 1140 + side, chalkRed, 0.8, 1.2);
    sketchLine(ctx, 42, 4, 4, 14, 1141 + side, chalkRed, 0.8, 1.2);

    ctx.restore();
  }

  // Central timber fuselage cradle with woodgrain hatching
  const traceCradle = () => {
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(9.5, -4, 6.5, 22);
    ctx.lineTo(-6.5, 22);
    ctx.quadraticCurveTo(-9.5, -4, 0, -22);
    ctx.closePath();
  };
  traceCradle();
  ctx.fillStyle = 'rgba(196, 158, 98, 0.42)';
  ctx.fill();

  ctx.save();
  ctx.clip();
  fillDiagonalHatching(ctx, -10, -22, 20, 44, 3.6, 'rgba(66, 40, 22, 0.28)', 0.65, -0.68, 1160);
  ctx.restore();

  traceCradle();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.15;
  ctx.stroke();

  // Internal crank-gear & harness line inside cradle
  sketchArc(ctx, 0, 2, 4.2, 0, Math.PI * 2, 1165, ink, 0.85);
  sketchLine(ctx, 0, -18, 0, 20, 1166, 'rgba(72, 44, 24, 0.45)', 0.75, 0.5);

  // Tail rudder fan with delicate radial struts
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.lineTo(-19, 43);
  ctx.quadraticCurveTo(0, 38, 19, 43);
  ctx.closePath();
  ctx.fillStyle = membraneWash;
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.05;
  ctx.stroke();

  sketchLine(ctx, 0, 21, 0, 40, 1170, 'rgba(62, 38, 22, 0.65)', 0.8, 0.8);
  sketchLine(ctx, 0, 21, -9, 41, 1171, 'rgba(62, 38, 22, 0.65)', 0.8, 0.8);
  sketchLine(ctx, 0, 21, 9, 41, 1172, 'rgba(62, 38, 22, 0.65)', 0.8, 0.8);

  // Aerodynamic motion arcs in sanguigna red chalk when flapping mid-flight
  if (Math.abs(wingFlapRad) > 0.15) {
    ctx.strokeStyle = 'rgba(154, 58, 40, 0.45)';
    ctx.lineWidth = 0.95;
    ctx.setLineDash([3.5, 4]);
    ctx.beginPath();
    ctx.arc(-68, -10, 22, Math.PI * 0.7, Math.PI * 1.45);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(68, -10, 22, -Math.PI * 0.45, Math.PI * 0.3);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

export function createRenaissanceParchmentScene(): SceneModule {
  let grainPattern: CanvasPattern | null = null;

  return {
    era,
    init() {
      grainPattern = null;
    },
    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const {
        ctx,
        width: w,
        height: h,
        eraLocalTime,
        panelOffsetX,
        renaissanceParchmentInteraction,
      } = renderCtx;

      const unitScale = Math.min(w / 1440, h / 900);

      // 1. Warm aged Renaissance calfskin vellum codex spread
      const vellumGrad = ctx.createLinearGradient(0, 0, w, h);
      vellumGrad.addColorStop(0, '#F1E6CE');
      vellumGrad.addColorStop(0.5, '#E7D6B6');
      vellumGrad.addColorStop(1, '#D2B98D');
      ctx.fillStyle = vellumGrad;
      ctx.fillRect(0, 0, w, h);

      // Aged parchment grain & foxing texture
      if (!grainPattern) {
        grainPattern = ctx.createPattern(getMediumGrainTile('renaissanceParchment'), 'repeat');
      }
      if (grainPattern) {
        ctx.save();
        ctx.translate(panelOffsetX * 0.2, 0);
        ctx.fillStyle = grainPattern;
        ctx.fillRect(-panelOffsetX * 0.2, 0, w, h);
        ctx.restore();
      }

      // Faint drypoint ruled manuscript ledger lines & scribe prickings across the codex margins
      ctx.save();
      ctx.strokeStyle = 'rgba(118, 82, 46, 0.08)';
      ctx.fillStyle = 'rgba(110, 74, 38, 0.24)';
      ctx.lineWidth = 1;
      const margin = Math.min(w, h) * 0.044;
      for (let ly = h * 0.12; ly < h * 0.88; ly += 28 * unitScale) {
        ctx.beginPath();
        ctx.moveTo(w * 0.06, ly);
        ctx.lineTo(w * 0.94, ly);
        ctx.stroke();

        // Tiny medieval/Renaissance vellum pricking awl holes along outer margin rule
        ctx.beginPath();
        ctx.arc(margin + 14 * unitScale, ly, 0.95, 0, Math.PI * 2);
        ctx.arc(w - margin - 14 * unitScale, ly, 0.95, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Soft warm codex edge vignette + subtle vertical center folio binding crease + linen stitches
      const edgeVig = ctx.createRadialGradient(
        w * 0.5,
        h * 0.5,
        Math.min(w, h) * 0.3,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.75,
      );
      edgeVig.addColorStop(0, 'rgba(255, 250, 238, 0.14)');
      edgeVig.addColorStop(1, 'rgba(98, 66, 34, 0.3)');
      ctx.fillStyle = edgeVig;
      ctx.fillRect(0, 0, w, h);

      const spineX = w * 0.5 + panelOffsetX * 0.15;
      const crease = ctx.createLinearGradient(spineX - 38, 0, spineX + 38, 0);
      crease.addColorStop(0, 'rgba(92, 62, 32, 0)');
      crease.addColorStop(0.48, 'rgba(72, 46, 22, 0.13)');
      crease.addColorStop(0.52, 'rgba(255, 248, 230, 0.13)');
      crease.addColorStop(1, 'rgba(92, 62, 32, 0)');
      ctx.fillStyle = crease;
      ctx.fillRect(spineX - 38, 0, 76, h);

      // Subtle hand-sewn vellum codex spine stitches
      ctx.save();
      ctx.strokeStyle = 'rgba(92, 58, 30, 0.34)';
      ctx.lineWidth = 1.4;
      for (const syFrac of [0.16, 0.32, 0.68, 0.82]) {
        const sy = h * syFrac;
        ctx.beginPath();
        ctx.moveTo(spineX - 5, sy);
        ctx.lineTo(spineX + 5, sy);
        ctx.stroke();
      }
      ctx.restore();

      // Double hairline illuminated folio framing rule + 4 botanical corner flourishes + folio headers
      ctx.save();
      ctx.strokeStyle = 'rgba(92, 60, 32, 0.45)';
      ctx.lineWidth = 1.15;
      ctx.strokeRect(margin, margin, w - margin * 2, h - margin * 2);
      ctx.strokeStyle = 'rgba(182, 134, 48, 0.44)';
      ctx.lineWidth = 0.85;
      ctx.strokeRect(margin + 6, margin + 6, w - (margin + 6) * 2, h - (margin + 6) * 2);

      drawIlluminatedCorner(ctx, margin + 8, margin + 8, 1, 1, unitScale);
      drawIlluminatedCorner(ctx, w - margin - 8, margin + 8, -1, 1, unitScale);
      drawIlluminatedCorner(ctx, margin + 8, h - margin - 8, 1, -1, unitScale);
      drawIlluminatedCorner(ctx, w - margin - 8, h - margin - 8, -1, -1, unitScale);

      // Top folio running titles in Latin & archival sepia
      ctx.fillStyle = 'rgba(116, 68, 36, 0.72)';
      ctx.font = `italic 600 ${Math.round(12 * unitScale)}px Georgia, "Noto Serif SC", serif`;
      ctx.textAlign = 'center';
      ctx.fillText('FOL. VII  ·  CODEX SPIRITUS', w * 0.36 + panelOffsetX * 0.14, margin + 22 * unitScale);
      ctx.fillText('DE DIVINA PROPORTIONE  ·  ANNO MD', w * 0.74 + panelOffsetX * 0.14, margin + 22 * unitScale);
      ctx.restore();

      // 2. Evaluate Bar-2 choreography & interactive boosts
      const state = renaissanceParchmentInteraction?.state;
      const nowMs = renaissanceParchmentInteraction?.nowMs ?? 0;
      const choreo = evaluateRenaissanceParchmentChoreography(eraLocalTime);
      const boosts = evaluateRenaissanceInteractiveBoosts(state, nowMs);
      const quill = evaluateRenaissanceQuillState(state, nowMs);
      const hovered = state?.hoveredTarget ?? null;

      const effectiveVitGlow = Math.min(1.25, choreo.vitruvianGlow + boosts.goldenPulse);
      const effectiveFlight = Math.min(
        1.15,
        choreo.ornithopterFlight + boosts.ornithopterBoost * 0.85,
      );
      const effectiveFlap =
        choreo.wingFlapRad +
        (boosts.ornithopterBoost > 0.01
          ? Math.sin(nowMs * 0.028) * 0.52 * boosts.ornithopterBoost
          : 0);

      // 3. Full-folio Golden-Ratio Construction Overlay (when Brass Compass is toggled ON)
      const vitX = w * 0.5 + panelOffsetX * 0.22;
      const vitY = h * 0.52;
      const vitR = Math.min(w, h) * 0.238;
      const overlayIntensity = Math.max(
        state?.goldenOverlayActive ? 0.92 : 0,
        boosts.compassSweep * 0.85,
      );
      if (overlayIntensity > 0.01) {
        drawGoldenConstructionOverlay(
          ctx,
          vitX,
          vitY,
          vitR,
          w,
          h,
          overlayIntensity,
          eraLocalTime + nowMs * 0.001,
        );
      }

      // 4. Upper-Left Illuminated Drop-Cap "L" + Da Vinci Calligraphic Mirror-Writing Marginalia
      const capSize = 46 * unitScale;
      const margLeftX = w * 0.075 + panelOffsetX * 0.18;
      drawIlluminatedDropCap(ctx, margLeftX, h * 0.215, capSize, effectiveVitGlow);
      drawMirrorMarginalia(
        ctx,
        margLeftX + capSize + 12 * unitScale,
        h * 0.232,
        w * 0.165,
        4,
        3,
        'DE VOLATU · 飞翼手记',
      );
      drawMirrorMarginalia(ctx, margLeftX, h * 0.315, w * 0.205, 3, 11);

      // 5. Mid-Left Interactive Brass Dividers Compass
      drawBrassDividersCompass(
        ctx,
        w * COMPASS_POS.nx + panelOffsetX * 0.2,
        h * COMPASS_POS.ny,
        unitScale * 0.94,
        Boolean(state?.goldenOverlayActive),
        boosts.compassSweep,
        hovered === 'compass',
      );

      // 6. Lower-Left Hand-Inked 3-Gear Clockwork + Escapement Pendulum Study
      const gearX = w * 0.195 + panelOffsetX * 0.22;
      const gearY = h * 0.69;
      const gRadius = Math.min(w, h) * 0.076;
      const gAngle = choreo.gearAngleRad + boosts.gearBoostRad;
      const hoveredGears = hovered === 'gears';
      drawMechanicalGear(ctx, gearX, gearY, gRadius, 12, gAngle, hoveredGears, 0);
      drawMechanicalGear(
        ctx,
        gearX + gRadius * 1.44,
        gearY + gRadius * 0.36,
        gRadius * 0.62,
        8,
        -gAngle * 1.5 + 0.22,
        hoveredGears,
        10,
      );
      drawMechanicalGear(
        ctx,
        gearX + gRadius * 0.98,
        gearY - gRadius * 0.92,
        gRadius * 0.46,
        6,
        -gAngle * 2.0 + 0.4,
        hoveredGears,
        20,
      );
      const pendulumSwing =
        choreo.pendulumRad +
        (boosts.gearBoostRad > 0.05 ? Math.sin(nowMs * 0.022) * 0.26 : 0);
      drawClockworkPendulum(
        ctx,
        gearX - gRadius * 1.12,
        gearY - gRadius * 0.56,
        gRadius * 1.42,
        pendulumSwing,
        hoveredGears,
      );

      // 7. Center-Stage Vitruvian Proportions Circle & Golden-Ratio Spiral
      drawVitruvianDiagram(ctx, vitX, vitY, vitR, effectiveVitGlow, hovered === 'vitruvian');

      // 8. Lower-Right Rotating 3D De Divina Proportione Polyhedron Study + Crimson Wax Seal
      const polyX = w * POLYHEDRON_POS.nx + panelOffsetX * 0.22;
      const polyY = h * POLYHEDRON_POS.ny;
      const polyR = Math.min(w, h) * 0.074;
      const polyRotY =
        eraLocalTime * 0.62 + nowMs * 0.00045 + boosts.polyhedronSpinRad;
      const polyRotX = 0.42 + Math.sin(eraLocalTime * 0.7 + nowMs * 0.0005) * 0.24;
      drawRotatingPolyhedron(
        ctx,
        polyX,
        polyY,
        polyR,
        state?.polyhedronIndex ?? 0,
        polyRotY,
        polyRotX,
        boosts.polyhedronSpinRad > 0.05 ? 0.85 : 0,
        hovered === 'polyhedron',
      );

      drawCrimsonWaxSeal(
        ctx,
        w * WAX_SEAL_POS.nx + panelOffsetX * 0.2,
        h * WAX_SEAL_POS.ny,
        unitScale * 1.0,
        boosts.sealBurst,
        hovered === 'seal',
      );

      // 9. User-clicked open-parchment sanguigna marginalia stamps + Live Goose-Quill Ink Strokes
      if (state?.sketchStamps.length) {
        for (const stamp of state.sketchStamps) {
          const age = Math.max(0, (nowMs - stamp.createdAtMs) / 420);
          const pop = age < 1 ? 0.55 + 0.55 * Math.sin(age * Math.PI * 0.5) : 1;
          drawSketchStamp(
            ctx,
            stamp.nx * w + panelOffsetX,
            stamp.ny * h,
            stamp.kind,
            pop * unitScale,
          );
        }
      }
      if (state?.inkStrokes.length) {
        drawUserInkStrokes(ctx, state.inkStrokes, w, h, panelOffsetX, nowMs);
      }

      // 10. Upper-Right Da Vinci Ornithopter Flying-Machine Study
      const flightArcX = effectiveFlight * w * 0.13;
      const flightArcY =
        -Math.sin(Math.min(1, effectiveFlight) * Math.PI) * h * 0.12 - effectiveFlight * h * 0.04;
      const birdX = w * 0.74 + flightArcX + panelOffsetX * 0.26;
      const birdY = h * 0.32 + flightArcY;
      const birdScale = unitScale * 1.04;
      drawDaVinciOrnithopter(
        ctx,
        birdX,
        birdY,
        birdScale,
        effectiveFlap,
        Math.min(1, effectiveFlight),
        hovered === 'ornithopter',
      );

      if (effectiveFlight > 0.05) {
        ctx.save();
        ctx.strokeStyle = 'rgba(154, 58, 40, 0.4)';
        ctx.lineWidth = 1.05;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        const originX = w * 0.74 + panelOffsetX * 0.26;
        const originY = h * 0.32;
        ctx.moveTo(originX, originY);
        ctx.quadraticCurveTo(
          (originX + birdX) * 0.5,
          Math.min(originY, birdY) - 24,
          birdX,
          birdY,
        );
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      // 11. Hero Little Ghost rendered in Da Vinci iron-gall sepia quill & biacca white-chalk style
      const gx = ghost.screenX * w;
      const gy = ghost.screenY * h;
      const r = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
      const vitPose = Math.min(1, effectiveVitGlow);
      const quillX = w * quill.nx + panelOffsetX * 0.2;
      const quillY = h * quill.ny;
      const watchingQuill = quill.mode === 'dragging';

      const posedGhost: GhostState =
        vitPose > 0.02 || watchingQuill
          ? {
              ...ghost,
              lookX: watchingQuill
                ? Math.max(-0.85, Math.min(0.85, (quillX - gx) / (w * 0.28)))
                : ghost.lookX,
              lookY: watchingQuill
                ? Math.max(-0.6, Math.min(0.6, (quillY - gy) / (h * 0.28)))
                : ghost.lookY,
              tilt: ghost.tilt * (1 - vitPose * 0.7),
              leftHand: {
                ...ghost.leftHand,
                dx: lerp(ghost.leftHand.dx, ghost.leftHand.dx - 0.38, vitPose),
                dy: lerp(ghost.leftHand.dy, ghost.leftHand.dy - 0.16, vitPose),
                rotation: lerp(ghost.leftHand.rotation, -0.48, vitPose),
              },
              rightHand: {
                ...ghost.rightHand,
                dx: lerp(ghost.rightHand.dx, ghost.rightHand.dx + 0.4, vitPose),
                dy: lerp(ghost.rightHand.dy, ghost.rightHand.dy - 0.16, vitPose),
                rotation: lerp(ghost.rightHand.rotation, 0.48, vitPose),
              },
            }
          : ghost;

      drawStyledGhost(ctx, gx, gy, posedGhost, {
        radius: r,
        style: 'renaissanceParchment',
        time: eraLocalTime,
      });

      // 12. Interactive Goose-Quill Pen & Faceted Inkwell
      const wellX = w * QUILL_REST_POS.nx + panelOffsetX * 0.2;
      const wellY = h * QUILL_REST_POS.ny;
      drawInkwellAndQuill(
        ctx,
        wellX,
        wellY,
        quillX,
        quillY,
        unitScale * 0.98,
        quill.tiltRad,
        quill.dipGlow,
        hovered === 'quill',
        quill.mode === 'dragging',
      );

      // 13. Archival era stamp plate in top-left corner
      drawEraStampCard(ctx, era, w, h);
    },
    dispose() {
      grainPattern = null;
    },
  };
}
