import { ERAS } from '../timeline/eras';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import {
  CAMERA_POS,
  CLAPPER_POS,
  CLAY_COLOR_SWATCHES,
  CLOUDS_POS,
  COTTAGE_POS,
  evaluateClayGhostOffset,
  evaluateClaymationBoosts,
  evaluateClaymationChoreography,
  evaluateClaySceneLighting,
  evaluateGhostClayContacts,
  MOON_POS,
  PALETTE_POS,
  PROP_POP_MS,
  SCULPTURE_CYCLE,
  SHEEP_EXPRESSION_CYCLE,
  SHEEP_POS,
  SPOTLIGHT_LEFT_POS,
  SPOTLIGHT_RIGHT_POS,
  TURNTABLE_POS,
  type ClayDeformFeedback,
  type ClayLightRig,
  type ClaymationLightingMode,
  type ClaySceneLightingMap,
  type ClaySculptureKind,
  type ClaySheepExpression,
  type ClaySurfaceLightSample,
  type GhostClayContactMap,
  type PinchedClayProp,
} from './claymationInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'claymation')!;

interface LightingTheme {
  skyTop: string;
  skyMid: string;
  skyBot: string;
  hillBack: string;
  hillMid: string;
  hillFront: string;
  beamLeft: string;
  beamRight: string;
  ambientWash: string;
  windowGlow: string;
  moonGlow: string;
}

const LIGHTING_THEMES: Record<ClaymationLightingMode, LightingTheme> = {
  warm: {
    skyTop: '#2E344B',
    skyMid: '#584E68',
    skyBot: '#C48466',
    hillBack: '#4C6B59',
    hillMid: '#648C63',
    hillFront: '#7DA36B',
    beamLeft: 'rgba(255, 224, 152, 0.21)',
    beamRight: 'rgba(155, 214, 245, 0.14)',
    ambientWash: 'rgba(255, 198, 128, 0.06)',
    windowGlow: '#FFD87D',
    moonGlow: 'rgba(255, 228, 140, 0.34)',
  },
  moonlight: {
    skyTop: '#111932',
    skyMid: '#1F3159',
    skyBot: '#38517B',
    hillBack: '#263B4C',
    hillMid: '#31515E',
    hillFront: '#42696E',
    beamLeft: 'rgba(148, 206, 255, 0.22)',
    beamRight: 'rgba(182, 165, 255, 0.17)',
    ambientWash: 'rgba(72, 118, 210, 0.12)',
    windowGlow: '#FFE18A',
    moonGlow: 'rgba(182, 224, 255, 0.45)',
  },
  sunset: {
    skyTop: '#3A1E3E',
    skyMid: '#8F3C54',
    skyBot: '#E6925C',
    hillBack: '#6E454E',
    hillMid: '#8B594D',
    hillFront: '#A46E53',
    beamLeft: 'rgba(255, 166, 114, 0.24)',
    beamRight: 'rgba(248, 118, 168, 0.18)',
    ambientWash: 'rgba(242, 118, 88, 0.09)',
    windowGlow: '#FFF0B8',
    moonGlow: 'rgba(255, 204, 134, 0.36)',
  },
  noir: {
    skyTop: '#16161A',
    skyMid: '#2A2A32',
    skyBot: '#4A4950',
    hillBack: '#323238',
    hillMid: '#44444C',
    hillFront: '#5A5A62',
    beamLeft: 'rgba(248, 246, 238, 0.24)',
    beamRight: 'rgba(216, 222, 235, 0.14)',
    ambientWash: 'rgba(18, 18, 24, 0.16)',
    windowGlow: '#FFF2C8',
    moonGlow: 'rgba(242, 242, 248, 0.34)',
  },
};

/** Traces a smooth, slightly lumpy hand-pinched organic plasticine clay contour (no sterile vector circles!) */
function traceOrganicClayBlobPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  wobble = 0.068,
  steps = 24,
): void {
  const pts: Array<[number, number]> = [];
  // Deterministic gentle 12fps clay-boil jitter + hand-rolled lumpiness
  const phaseA = seed * 1.37;
  const phaseB = seed * 2.71 + 1.1;
  const phaseC = seed * 0.63 + 2.4;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const lump =
      1 +
      Math.sin(a * 3 + phaseA) * wobble * 0.52 +
      Math.cos(a * 5 - phaseB) * wobble * 0.34 +
      Math.sin(a * 2 + phaseC) * wobble * 0.3;
    pts.push([cx + Math.cos(a) * rx * lump, cy + Math.sin(a) * ry * lump]);
  }
  ctx.beginPath();
  const last = pts[pts.length - 1];
  const first = pts[0];
  ctx.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % pts.length];
    ctx.quadraticCurveTo(cur[0], cur[1], (cur[0] + next[0]) * 0.5, (cur[1] + next[1]) * 0.5);
  }
  ctx.closePath();
}

/** Draws a real 3D concave thumb indentation in clay: dark upper-left inner wall, lit lower-right lip + 5 crisp embossed fingerprint ridges */
function drawThumbprintWhorl(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rad: number,
  frameSeed: number,
  alpha = 0.18,
): void {
  if (rad < 2) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(((frameSeed * 1.43) % 6.28) * 0.35 + 0.3);

  const rx = rad * 1.1;
  const ry = rad * 0.76;
  // Concave shaded thumb dent (dark top-left inner wall -> soft sunlit bottom-right inner rim)
  const dentGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
  dentGrad.addColorStop(0, `rgba(42, 24, 12, ${Math.min(0.36, alpha * 1.65)})`);
  dentGrad.addColorStop(0.48, `rgba(68, 42, 20, ${alpha * 0.28})`);
  dentGrad.addColorStop(1, `rgba(255, 250, 236, ${Math.min(0.42, alpha * 1.85)})`);
  ctx.fillStyle = dentGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5 tactile pressed fingerprint micro-ridge pairs (dark recessed groove + bright sunlit raised ridge)
  ctx.lineWidth = Math.max(0.65, rad * 0.048);
  ctx.lineCap = 'round';
  const rings = rad >= 10 ? 5 : 3;
  for (let i = 1; i <= rings; i++) {
    const t = i / (rings + 0.45);
    const r = rad * (0.16 + t * 0.84);
    const startA = -0.55 + (i % 2) * 0.14;
    const endA = Math.PI * (1.18 + (i % 2) * 0.12);
    const ox = (i % 2 === 0 ? 0.35 : -0.25) * (rad * 0.03);
    const oy = (i - rings * 0.5) * (rad * 0.015);

    ctx.strokeStyle = `rgba(48, 28, 14, ${Math.min(0.34, alpha * (0.95 - t * 0.25))})`;
    ctx.beginPath();
    ctx.ellipse(ox, oy, r * 1.08, r * 0.7, 0.14, startA, endA);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 251, 238, ${Math.min(0.38, alpha * (1.08 - t * 0.25))})`;
    ctx.beginPath();
    ctx.ellipse(ox + 0.75, oy + 0.75, r * 1.08, r * 0.7, 0.14, startA + 0.08, endA - 0.06);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws subtle hand-molded clay micro-undulations (alternating tiny raised bumps, shallow dimples & spatula smoothing marks) inside an already-clipped clay silhouette */
function drawClayMicroUndulations(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  strength = 1,
): void {
  const minR = Math.min(rx, ry);
  if (minR < 7) return;
  ctx.save();

  const count = minR >= 26 ? 6 : 4;
  for (let i = 0; i < count; i++) {
    const h1 = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
    const u = h1 - Math.floor(h1);
    const h2 = Math.sin(seed * 39.346 + i * 11.135) * 24634.6345;
    const v = h2 - Math.floor(h2);
    const ang = u * Math.PI * 2;
    const dist = 0.22 + v * 0.5;
    const bx = cx + Math.cos(ang) * rx * dist;
    const by = cy + Math.sin(ang) * ry * dist;
    const br = minR * (0.14 + (i % 3) * 0.055);
    const isRaised = i % 2 === 0;

    // Raised micro-bump: lit top-left -> soft dark bottom-right; shallow dimple: inverted!
    const grad = isRaised
      ? ctx.createLinearGradient(bx - br, by - br, bx + br, by + br)
      : ctx.createLinearGradient(bx + br, by + br, bx - br, by - br);
    grad.addColorStop(0, `rgba(255, 250, 236, ${0.14 * strength})`);
    grad.addColorStop(0.5, 'rgba(128, 96, 68, 0)');
    grad.addColorStop(1, `rgba(42, 24, 12, ${0.13 * strength})`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(bx, by, br * 1.15, br * 0.78, ang * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle curved thumb-smoothing striation grooves across broader clay patches
  if (minR >= 18) {
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.75, minR * 0.028);
    const sx = cx - rx * 0.25;
    const sy = cy + ry * 0.16;
    ctx.strokeStyle = `rgba(48, 28, 14, ${0.09 * strength})`;
    ctx.beginPath();
    ctx.arc(sx, sy, minR * 0.42, -0.6, 0.85);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 251, 238, ${0.11 * strength})`;
    ctx.beginPath();
    ctx.arc(sx + 0.9, sy + 0.9, minR * 0.42, -0.55, 0.8);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws a real-time soft plasticine indentation dimple & subtle clay-squeeze crease arcs where the Little Ghost presses into an object */
function drawClayContactIndent(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  deform?: ClayDeformFeedback,
): void {
  if (!deform || deform.contactStrength <= 0.06) return;
  const s = deform.contactStrength;
  const ix = cx + deform.indentDirX * rx * 0.56;
  const iy = cy + deform.indentDirY * ry * 0.56;
  const rot = Math.atan2(deform.indentDirY, deform.indentDirX);
  const dentDepthR = Math.max(5, Math.min(rx, ry) * (0.28 + s * 0.22));
  const dentWideR = Math.max(8, Math.min(rx, ry) * (0.44 + s * 0.28));

  ctx.save();
  ctx.translate(ix, iy);
  ctx.rotate(rot);

  // Soft pressed-in concave shadow cavity facing the ghost's touch
  const dentGrad = ctx.createRadialGradient(
    dentDepthR * 0.22,
    0,
    dentDepthR * 0.08,
    -dentDepthR * 0.15,
    0,
    dentWideR,
  );
  dentGrad.addColorStop(0, `rgba(34, 18, 10, ${Math.min(0.46, 0.18 + s * 0.34)})`);
  dentGrad.addColorStop(0.58, `rgba(54, 30, 16, ${Math.min(0.24, s * 0.24)})`);
  dentGrad.addColorStop(1, 'rgba(54, 30, 16, 0)');
  ctx.fillStyle = dentGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, dentDepthR, dentWideR, 0, 0, Math.PI * 2);
  ctx.fill();

  // Squeezed-out sunlit plasticine lip ridge bulging just behind the pressed-in dimple
  ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(255, 250, 236, ${Math.min(0.46, s * 0.48)})`;
  ctx.lineWidth = Math.max(1.4, dentDepthR * 0.18);
  ctx.beginPath();
  ctx.ellipse(-dentDepthR * 0.22, 0, dentDepthR * 0.72, dentWideR * 0.88, 0, Math.PI * 0.62, Math.PI * 1.38);
  ctx.stroke();

  // 2 subtle tactile clay-squeeze crease lines radiating from the indentation
  ctx.strokeStyle = `rgba(48, 26, 12, ${Math.min(0.32, s * 0.34)})`;
  ctx.lineWidth = Math.max(0.9, dentDepthR * 0.08);
  for (const offset of [-0.46, 0.46]) {
    ctx.beginPath();
    ctx.moveTo(-dentDepthR * 0.15, dentWideR * offset);
    ctx.quadraticCurveTo(
      -dentDepthR * 0.62,
      dentWideR * offset * 1.25,
      -dentDepthR * 1.05,
      dentWideR * offset * 1.15,
    );
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Renders surface-conforming miniature dynamic micro-lighting (key sheen, opposing fill rim-light,
 * subtle ivory clay bounce, and soft-penumbra ghost occlusion shadow) clipped inside a clay object's 3D silhouette.
 */
function drawClaySurfaceMicroLighting(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  light?: ClaySurfaceLightSample,
  rig?: ClayLightRig,
  intensity = 1,
): void {
  if (!light || !rig) return;
  const maxR = Math.max(rx, ry);
  const minR = Math.min(rx, ry);
  if (maxR < 5) return;

  ctx.save();

  // 1. Dynamic grazing key-light sheen facing the active studio Fresnel lamp (dims naturally when occluded!)
  const litFactor = Math.max(0.22, 1 - light.occlusionStrength * 0.68);
  const kx = cx + light.keyDirX * rx * 0.44;
  const ky = cy + light.keyDirY * ry * 0.44;
  const keyGrad = ctx.createRadialGradient(kx, ky, 0, kx, ky, maxR * 0.92);
  keyGrad.addColorStop(0, rig.keyColor);
  keyGrad.addColorStop(0.55, 'rgba(255, 250, 236, 0.06)');
  keyGrad.addColorStop(1, 'rgba(255, 250, 236, 0)');
  ctx.globalAlpha = 0.46 * rig.keyIntensity * litFactor * intensity;
  ctx.fillStyle = keyGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx * 1.04, ry * 1.04, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Curved fill-spotlight contour rim-light hugging the exact surface edge facing the secondary lamp
  if (minR >= 8) {
    const fillAngle = Math.atan2(light.fillDirY, light.fillDirX);
    ctx.globalAlpha = 0.42 * rig.fillIntensity * intensity;
    ctx.strokeStyle = rig.fillColor;
    ctx.lineWidth = Math.max(1.4, minR * 0.14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.93, ry * 0.93, 0, fillAngle - 0.62, fillAngle + 0.62);
    ctx.stroke();
  }

  // 3. Whisper of warm ivory bounce light reflected from the nearby Little Ghost onto adjacent clay cheeks
  if (light.ghostBounce > 0.04) {
    const bx = cx + light.shadowOffsetX * rx * 0.46;
    const by = cy + light.shadowOffsetY * ry * 0.46;
    const bGrad = ctx.createRadialGradient(bx, by, 0, bx, by, maxR * 0.78);
    bGrad.addColorStop(0, `rgba(255, 248, 228, ${light.ghostBounce * 0.42 * intensity})`);
    bGrad.addColorStop(1, 'rgba(255, 248, 228, 0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.ellipse(bx, by, rx * 0.85, ry * 0.85, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Real-time soft-penumbra occlusion shadow projected by the Little Ghost onto this curved clay surface!
  if (light.occlusionStrength > 0.025) {
    const occ = light.occlusionStrength * intensity;
    const sx = cx + light.shadowOffsetX * rx * 0.56;
    const sy = cy + light.shadowOffsetY * ry * 0.56;
    const spread = light.penumbraSpread;
    const radX = rx * (0.64 + occ * 0.34) * spread;
    const radY = ry * (0.52 + occ * 0.3) * spread;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(light.shadowAngle);
    ctx.globalAlpha = Math.min(0.82, occ * 0.86);

    // Outer soft studio Fresnel penumbra shadow
    const penGrad = ctx.createRadialGradient(0, 0, Math.min(radX, radY) * 0.12, 0, 0, Math.max(radX, radY));
    penGrad.addColorStop(0, rig.shadowTint);
    penGrad.addColorStop(0.58, rig.shadowTint.replace(/0\.\d+\)$/, '0.24)'));
    penGrad.addColorStop(1, 'rgba(12, 8, 6, 0)');
    ctx.fillStyle = penGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, radX, radY, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner tighter umbra core for authentic miniature stop-motion depth
    const umbraGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(radX, radY) * 0.54);
    umbraGrad.addColorStop(0, rig.shadowTint);
    umbraGrad.addColorStop(1, 'rgba(12, 8, 6, 0)');
    ctx.globalAlpha = Math.min(0.62, occ * 0.58);
    ctx.fillStyle = umbraGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, radX * 0.56, radY * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/** Draws a tactile, outline-free hand-rolled 3D plasticine clay lump with waxy softbox light, rim bounce & thumb dent */
function drawClayBall(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  base: string,
  highlight: string,
  shadow: string,
  frameSeed: number,
  options?: {
    castShadow?: boolean;
    wobble?: number;
    rimColor?: string;
    surfaceLight?: ClaySurfaceLightSample;
    lightRig?: ClayLightRig;
  },
): void {
  const wobble = options?.wobble ?? 0.068;
  ctx.save();

  // Optional soft contact AO shadow cast behind/beneath this pressed clay lump
  if (options?.castShadow) {
    ctx.fillStyle = 'rgba(22, 13, 8, 0.28)';
    traceOrganicClayBlobPath(ctx, x + rx * 0.08, y + ry * 0.14, rx * 1.02, ry * 0.96, frameSeed + 1, wobble * 0.7, 18);
    ctx.fill();
  }

  // Organic lumpy silhouette filled with multi-stop waxy subsurface plasticine shading (ZERO ink outline!)
  traceOrganicClayBlobPath(ctx, x, y, rx, ry, frameSeed, wobble, 22);
  const maxR = Math.max(rx, ry);
  const grad = ctx.createRadialGradient(
    x - rx * 0.32,
    y - ry * 0.36,
    Math.min(rx, ry) * 0.06,
    x + rx * 0.08,
    y + ry * 0.08,
    maxR * 1.18,
  );
  grad.addColorStop(0, highlight);
  grad.addColorStop(0.46, base);
  grad.addColorStop(0.86, shadow);
  grad.addColorStop(1, shadow);
  ctx.fillStyle = grad;
  ctx.fill();

  // Clip surface details cleanly inside the lumpy clay contour
  ctx.save();
  traceOrganicClayBlobPath(ctx, x, y, rx, ry, frameSeed, wobble, 22);
  ctx.clip();

  // Broad, soft matte-wax softbox sheen (never sharp vector plastic!)
  const sheenGrad = ctx.createRadialGradient(
    x - rx * 0.32,
    y - ry * 0.36,
    0,
    x - rx * 0.28,
    y - ry * 0.32,
    maxR * 0.56,
  );
  sheenGrad.addColorStop(0, 'rgba(255, 253, 246, 0.44)');
  sheenGrad.addColorStop(0.55, 'rgba(255, 250, 240, 0.14)');
  sheenGrad.addColorStop(1, 'rgba(255, 250, 240, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.beginPath();
  ctx.ellipse(x - rx * 0.28, y - ry * 0.32, rx * 0.54, ry * 0.42, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Subtle reflected studio rim-light along bottom-right shadow edge for true 3D clay separation
  ctx.strokeStyle = options?.rimColor ?? 'rgba(195, 222, 245, 0.26)';
  ctx.lineWidth = Math.max(1.5, Math.min(rx, ry) * 0.18);
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.04, y + ry * 0.04, rx * 0.96, ry * 0.96, 0, 0.15, Math.PI * 0.72);
  ctx.stroke();

  // Real concave thumb dent with micro-fingerprint ridges + fine organic surface undulations
  if (Math.min(rx, ry) >= 6) {
    drawThumbprintWhorl(ctx, x + rx * 0.18, y + ry * 0.12, Math.min(rx, ry) * 0.46, frameSeed, 0.17);
  }
  if (maxR >= 11) {
    drawClayMicroUndulations(ctx, x, y, rx, ry, frameSeed, 0.92);
  }

  // Tiny matte plasticine clay dust specks
  if (maxR >= 10) {
    ctx.fillStyle = 'rgba(54, 34, 18, 0.16)';
    ctx.beginPath();
    ctx.arc(x - rx * 0.38, y + ry * 0.26, 1.0, 0, Math.PI * 2);
    ctx.arc(x + rx * 0.36, y - ry * 0.22, 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Surface-conforming micro dynamic lighting & ghost occlusion shadow clipped cleanly inside this clay lump
  if (options?.surfaceLight && options?.lightRig) {
    drawClaySurfaceMicroLighting(ctx, x, y, rx, ry, options.surfaceLight, options.lightRig, 0.92);
  }
  ctx.restore();
  ctx.restore();
}

/** Draws a chunky sculpted 5-point pinched plasticine clay star (soft rounded tips, 3D thickness, zero ink outline) */
function drawSculptedClayStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  base: string,
  highlight: string,
  shadow: string,
  frameSeed: number,
): void {
  const traceRoundedStar = (ox: number, oy: number, rad: number) => {
    const pts: Array<[number, number]> = [];
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const dist = i % 2 === 0 ? rad : rad * 0.52;
      pts.push([ox + Math.cos(a) * dist, oy + Math.sin(a) * dist]);
    }
    ctx.beginPath();
    const last = pts[pts.length - 1];
    const first = pts[0];
    ctx.moveTo((last[0] + first[0]) * 0.5, (last[1] + first[1]) * 0.5);
    for (let i = 0; i < pts.length; i++) {
      const cur = pts[i];
      const next = pts[(i + 1) % pts.length];
      ctx.quadraticCurveTo(cur[0], cur[1], (cur[0] + next[0]) * 0.5, (cur[1] + next[1]) * 0.5);
    }
    ctx.closePath();
  };

  ctx.save();
  // Cookie-cutter slab thickness shadow edge offset slightly down-right
  ctx.fillStyle = shadow;
  traceRoundedStar(cx + r * 0.1, cy + r * 0.13, r);
  ctx.fill();

  // Plump sculpted front clay star face
  const grad = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.32, r * 0.08, cx, cy, r * 1.15);
  grad.addColorStop(0, highlight);
  grad.addColorStop(0.55, base);
  grad.addColorStop(1, shadow);
  ctx.fillStyle = grad;
  traceRoundedStar(cx, cy, r);
  ctx.fill();

  ctx.save();
  traceRoundedStar(cx, cy, r);
  ctx.clip();
  if (r >= 9) {
    drawThumbprintWhorl(ctx, cx + r * 0.06, cy + r * 0.08, r * 0.36, frameSeed, 0.15);
  }
  ctx.restore();
  ctx.restore();
}

/** Draws the painted hillside diorama backdrop with crooked sculpted clay cottage & hanging wired clay clouds */
function drawMiniatureBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: LightingTheme,
  frameSeed: number,
  panX: number,
  contacts?: GhostClayContactMap,
  sceneLight?: ClaySceneLightingMap,
  ghostNx = 0.5,
): void {
  const stageTop = h * 0.12;
  const horizonY = h * 0.64;

  // 1. Matte painted cardboard cyclorama sky backdrop
  const skyGrad = ctx.createLinearGradient(0, stageTop, 0, horizonY);
  skyGrad.addColorStop(0, theme.skyTop);
  skyGrad.addColorStop(0.55, theme.skyMid);
  skyGrad.addColorStop(1, theme.skyBot);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, horizonY + h * 0.06);

  // Tiny painted backdrop stars & miniature clay pinhead dots
  ctx.save();
  for (let i = 0; i < 28; i++) {
    const sx = ((i * 197.3 + 41) % 82) * 0.01 * w + w * 0.09 + panX * 0.16;
    const sy = stageTop + ((i * 89.7 + 19) % 34) * 0.01 * h;
    const twinkle = 0.45 + 0.55 * Math.sin(frameSeed * 0.55 + i * 1.7);
    ctx.fillStyle = `rgba(255, 246, 214, ${0.35 + twinkle * 0.45})`;
    const r = i % 4 === 0 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 2. Hanging hand-pinched plasticine clay clouds suspended on thin nylon strings from overhead truss
  for (let c = 0; c < CLOUDS_POS.length; c++) {
    const spec = CLOUDS_POS[c];
    const clX = w * spec.nx + panX * spec.parallax;
    const clY = h * spec.ny;
    const clS = Math.min(w, h) * spec.scale;
    const clDeform = contacts?.clouds[c];
    const clLight = sceneLight?.clouds[c];
    const pushX = (clDeform?.leanX ?? 0) * clS * 0.85;
    const sway = Math.sin(frameSeed * 0.25 + c * 2.1) * 2.5 + pushX;

    ctx.save();
    // Thin nylon suspension wire (angles smoothly when cloud is nudged by the Little Ghost!)
    ctx.strokeStyle = 'rgba(235, 232, 224, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(clX, h * 0.08);
    ctx.lineTo(clX + sway, clY - clS * 0.52);
    ctx.stroke();

    // Real-time soft clay squish & lean-away when touched by the Little Ghost
    ctx.translate(clX + sway, clY);
    if (clDeform && clDeform.contactStrength > 0.01) {
      ctx.transform(clDeform.squishX, 0, clDeform.leanX * 0.65, clDeform.squishY, 0, 0);
    }

    // Sculpted overlapping lumpy plasticine cloud balls with inter-ball AO shadows + dynamic micro-lighting!
    const puffs: [number, number, number][] = [
      [-0.82, 0.12, 0.64],
      [0.92, 0.14, 0.58],
      [-0.26, -0.2, 0.84],
      [0.44, -0.1, 0.78],
      [0.08, 0.14, 0.68],
    ];
    for (let p = 0; p < puffs.length; p++) {
      const [ox, oy, sr] = puffs[p];
      drawClayBall(
        ctx,
        ox * clS,
        oy * clS,
        clS * sr,
        clS * sr * 0.78,
        '#ECE4D3',
        '#FFFDF8',
        '#A79C8A',
        frameSeed + c * 11 + p * 5,
        {
          castShadow: p >= 2,
          wobble: 0.085,
          rimColor: 'rgba(182, 214, 240, 0.28)',
          surfaceLight: clLight,
          lightRig: sceneLight?.rig,
        },
      );
    }
    drawClayContactIndent(ctx, 0, 0, clS * 1.15, clS * 0.72, clDeform);
    ctx.restore();
  }

  // 3. Thick hand-molded layered plasticine rolling hills with sunlit beveled top crests & clay tufts!
  const drawClayHill = (
    yBase: number,
    amp: number,
    phase: number,
    topLitColor: string,
    bodyColor: string,
    deepShadowColor: string,
    parallax: number,
    seed: number,
    addFoliage: boolean,
    hillIndex: number,
  ) => {
    const hillYAt = (x: number) => {
      const nx = (x - panX * parallax) / w;
      return (
        yBase -
        Math.sin(nx * Math.PI * 2.1 + phase) * amp -
        Math.cos(nx * Math.PI * 4.3 + phase * 0.7) * (amp * 0.25) -
        Math.sin(nx * Math.PI * 11 + seed) * 2.2 // subtle hand-molded clay hill bumpiness
      );
    };

    ctx.save();
    // Soft shadow cast downward onto the hill behind it
    ctx.shadowColor = 'rgba(14, 18, 12, 0.38)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = -4;

    ctx.beginPath();
    ctx.moveTo(-40, h * 0.76);
    for (let x = -40; x <= w + 40; x += 18) {
      ctx.lineTo(x, hillYAt(x));
    }
    ctx.lineTo(w + 40, h * 0.76);
    ctx.closePath();

    // Sculpted vertical matte-plasticine slab gradient (thick rounded sunlit clay crest -> deep moss base)
    const hGrad = ctx.createLinearGradient(0, yBase - amp * 1.25, 0, h * 0.72);
    hGrad.addColorStop(0, topLitColor);
    hGrad.addColorStop(0.24, bodyColor);
    hGrad.addColorStop(1, deepShadowColor);
    ctx.fillStyle = hGrad;
    ctx.fill();

    // Clipped subtle hand-pressed clay hill surface undulations & broad thumb smoothing dimples
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.clip();
    for (let u = 0; u < 6; u++) {
      const ux = w * (0.14 + u * 0.145) + panX * parallax * 0.85;
      const uy = hillYAt(ux) + 22 + (u % 2) * 16;
      const ur = Math.min(w, h) * (0.032 + (u % 3) * 0.008);
      drawClayMicroUndulations(ctx, ux, uy, ur * 1.4, ur * 0.72, seed * 7 + u * 5, 0.85);
      if (u % 2 === 0) {
        drawThumbprintWhorl(ctx, ux + ur * 0.35, uy + 4, ur * 0.52, seed + u * 3, 0.11);
      }
    }

    // Contour-hugging dynamic ghost occlusion shadow cast across the curved green clay hillside!
    const hillLight = sceneLight?.hills[hillIndex];
    if (hillLight && sceneLight && hillLight.occlusionStrength > 0.025) {
      const projX = w * (ghostNx + sceneLight.ghostFloorShadow.keyOffsetX * (0.42 + hillIndex * 0.16));
      const projY = hillYAt(projX) + (hillIndex === 0 ? 18 : 26);
      const slopeAng = Math.atan2(hillYAt(projX + 24) - hillYAt(projX - 24), 48);
      const shW = Math.min(w, h) * (0.095 + hillIndex * 0.018) * hillLight.penumbraSpread;
      const shH = shW * 0.42;
      ctx.save();
      ctx.translate(projX, projY);
      ctx.rotate(slopeAng);
      ctx.globalAlpha = Math.min(0.46, hillLight.occlusionStrength * (0.34 + hillIndex * 0.08));
      const hillOccGrad = ctx.createRadialGradient(0, 0, shH * 0.15, 0, 0, shW);
      hillOccGrad.addColorStop(0, sceneLight.rig.shadowTint);
      hillOccGrad.addColorStop(0.65, sceneLight.rig.shadowTint.replace(/0\.\d+\)$/, '0.18)'));
      hillOccGrad.addColorStop(1, 'rgba(10, 12, 8, 0)');
      ctx.fillStyle = hillOccGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, shW, shH, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Thick rounded hand-rolled clay upper bevel catchlight along the hill ridge
    ctx.save();
    ctx.beginPath();
    for (let x = -40; x <= w + 40; x += 18) {
      const y = hillYAt(x) + 3.2;
      if (x === -40) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = 'rgba(235, 245, 198, 0.22)';
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Miniature sculpted clay bushes & pressed plasticine wildflower dots nestled on the hill
    if (addFoliage) {
      const bushPositions = [0.18, 0.31, 0.67, 0.81];
      for (let b = 0; b < bushPositions.length; b++) {
        const bx = w * bushPositions[b] + panX * parallax * 0.9;
        const by = hillYAt(bx) + 6;
        const br = Math.min(w, h) * (0.015 + (b % 2) * 0.004);
        drawClayBall(ctx, bx - br * 0.8, by + br * 0.25, br * 0.82, br * 0.68, '#4F7740', '#7BA55E', '#2A4222', seed + b * 7, { castShadow: true, wobble: 0.1 });
        drawClayBall(ctx, bx + br * 0.75, by + br * 0.28, br * 0.76, br * 0.62, '#4A6F3B', '#739A58', '#253C1E', seed + b * 7 + 3, { castShadow: true, wobble: 0.1 });
        drawClayBall(ctx, bx, by - br * 0.12, br, br * 0.8, '#5E8A49', '#8EB96D', '#2F4D26', seed + b * 7 + 5, { castShadow: true, wobble: 0.09 });
      }
      // Tiny colorful pressed clay dot wildflowers along the green plasticine hill
      const flowerColors: [string, string, string][] = [
        ['#F2C54C', '#FFF2A8', '#AE7A1C'],
        ['#E06C62', '#FFA89E', '#8F322B'],
        ['#FFF6E2', '#FFFFFF', '#B5A892'],
      ];
      for (let f = 0; f < 9; f++) {
        const fx = w * (0.16 + f * 0.078) + panX * parallax * 0.92;
        const fy = hillYAt(fx) + 12 + (f % 3) * 8;
        const [fb, fh, fs] = flowerColors[f % flowerColors.length];
        drawClayBall(ctx, fx, fy, 3.8, 3.4, fb, fh, fs, seed + f * 13, { castShadow: true, wobble: 0.08 });
      }
    }
    ctx.restore();
  };

  drawClayHill(h * 0.565, h * 0.068, 0.6, '#506B47', theme.hillBack, '#1E2D1C', 0.24, 3, false, 0);
  drawClayHill(h * 0.615, h * 0.056, 2.2, '#62844C', theme.hillMid, '#253920', 0.36, 9, true, 1);

  // 4. Crooked Aardman-style hand-sculpted plasticine clay cottage perched on the mid-left hill! (ZERO ink outlines!)
  const cotX = w * COTTAGE_POS.nx + panX * 0.42;
  const cotY = h * COTTAGE_POS.ny;
  const cs = Math.min(w, h) * 0.064;
  const cotDeform = contacts?.cottage;
  ctx.save();
  ctx.translate(cotX, cotY + cs * 0.58);
  if (cotDeform && cotDeform.contactStrength > 0.01) {
    ctx.transform(cotDeform.squishX, 0, cotDeform.leanX, cotDeform.squishY, 0, 0);
  }
  ctx.translate(0, -cs * 0.58);
  ctx.rotate(-0.035);

  // Soft ground contact shadow pressed into the clay hill
  ctx.fillStyle = 'rgba(18, 22, 12, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cs * 0.08, cs * 0.62, cs * 1.02, cs * 0.26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chunky hand-rolled brick-red plasticine chimney + pinched lip collar + lumpy cotton-clay smoke puffs
  ctx.save();
  const chimGrad = ctx.createLinearGradient(cs * 0.32, 0, cs * 0.68, 0);
  chimGrad.addColorStop(0, '#E37A58');
  chimGrad.addColorStop(0.55, '#BF4E34');
  chimGrad.addColorStop(1, '#78281A');
  ctx.fillStyle = chimGrad;
  ctx.beginPath();
  ctx.roundRect(cs * 0.35, -cs * 1.14, cs * 0.3, cs * 0.64, 5);
  ctx.fill();
  // Pinched rolled clay lip collar at chimney top
  drawClayBall(ctx, cs * 0.5, -cs * 1.14, cs * 0.2, cs * 0.08, '#C9563B', '#EC8868', '#7B2B1C', frameSeed + 21, { castShadow: true, wobble: 0.09 });
  ctx.restore();

  for (let s = 0; s < 3; s++) {
    const puffPhase = (frameSeed * 0.08 + s * 0.33) % 1;
    const sx = cs * 0.52 + Math.sin(puffPhase * 5 + s) * cs * 0.14 + puffPhase * cs * 0.35;
    const sy = -cs * 1.28 - puffPhase * cs * 0.95;
    const sr = cs * (0.15 + puffPhase * 0.15);
    ctx.globalAlpha = (1 - puffPhase) * 0.84;
    drawClayBall(ctx, sx, sy, sr, sr * 0.86, '#EFE9DC', '#FFFFFF', '#A9A091', frameSeed + s * 4, { wobble: 0.1 });
  }
  ctx.globalAlpha = 1;

  // Plump hand-molded creamy-beige clay cottage walls (bulging lumpy silhouette, ZERO cartoon outline!)
  const traceWall = () => {
    ctx.beginPath();
    ctx.moveTo(-cs * 0.72, cs * 0.58);
    ctx.bezierCurveTo(-cs * 0.82, cs * 0.22, -cs * 0.78, -cs * 0.14, -cs * 0.66, -cs * 0.36);
    ctx.quadraticCurveTo(0, -cs * 0.42, cs * 0.68, -cs * 0.34);
    ctx.bezierCurveTo(cs * 0.8, -cs * 0.08, cs * 0.82, cs * 0.26, cs * 0.72, cs * 0.58);
    ctx.quadraticCurveTo(0, cs * 0.66, -cs * 0.72, cs * 0.58);
    ctx.closePath();
  };
  const wallGrad = ctx.createLinearGradient(-cs * 0.78, -cs * 0.2, cs * 0.78, cs * 0.4);
  wallGrad.addColorStop(0, '#FFF5E0');
  wallGrad.addColorStop(0.45, '#EBD6B3');
  wallGrad.addColorStop(0.84, '#C4A882');
  wallGrad.addColorStop(1, '#9E825E');
  ctx.fillStyle = wallGrad;
  traceWall();
  ctx.fill();

  // Wall surface details clipped inside clay cottage walls: roof-eave overhang AO shadow + concave thumb dent
  ctx.save();
  traceWall();
  ctx.clip();
  // Deep soft shadow cast directly under overhanging terracotta clay roof!
  const eaveShadow = ctx.createLinearGradient(0, -cs * 0.38, 0, -cs * 0.08);
  eaveShadow.addColorStop(0, 'rgba(54, 24, 14, 0.44)');
  eaveShadow.addColorStop(1, 'rgba(54, 24, 14, 0)');
  ctx.fillStyle = eaveShadow;
  ctx.fillRect(-cs, -cs * 0.42, cs * 2, cs * 0.36);
  drawClayMicroUndulations(ctx, 0, cs * 0.12, cs * 0.7, cs * 0.44, frameSeed + 41, 0.95);
  drawThumbprintWhorl(ctx, -cs * 0.52, cs * 0.38, cs * 0.22, frameSeed + 9, 0.18);
  drawClayContactIndent(ctx, 0, cs * 0.1, cs * 0.72, cs * 0.52, cotDeform);
  drawClaySurfaceMicroLighting(ctx, 0, cs * 0.12, cs * 0.76, cs * 0.52, sceneLight?.cottage, sceneLight?.rig, 1.05);
  ctx.restore();

  // Recessed glowing tungsten cottage window framed in thick pressed walnut-clay strips (ZERO black ink!)
  ctx.save();
  // Soft shadow cast by raised clay window frame onto wall
  ctx.fillStyle = 'rgba(52, 30, 16, 0.32)';
  ctx.beginPath();
  ctx.roundRect(-cs * 0.48, -cs * 0.09, cs * 0.44, cs * 0.43, 6);
  ctx.fill();
  // Thick pressed wooden-clay outer frame
  const wfGrad = ctx.createLinearGradient(-cs * 0.5, -cs * 0.12, -cs * 0.08, cs * 0.32);
  wfGrad.addColorStop(0, '#9B653C');
  wfGrad.addColorStop(1, '#5A341B');
  ctx.fillStyle = wfGrad;
  ctx.beginPath();
  ctx.roundRect(-cs * 0.49, -cs * 0.12, cs * 0.43, cs * 0.41, 5);
  ctx.fill();
  // Warm illuminated interior pane
  ctx.save();
  ctx.shadowColor = theme.windowGlow;
  ctx.shadowBlur = 14;
  ctx.fillStyle = theme.windowGlow;
  ctx.beginPath();
  ctx.roundRect(-cs * 0.43, -cs * 0.06, cs * 0.31, cs * 0.29, 3);
  ctx.fill();
  ctx.restore();
  // Hand-rolled clay mullion crossbars
  ctx.strokeStyle = '#754626';
  ctx.lineWidth = Math.max(2.4, cs * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-cs * 0.275, -cs * 0.06);
  ctx.lineTo(-cs * 0.275, cs * 0.23);
  ctx.moveTo(-cs * 0.43, cs * 0.085);
  ctx.lineTo(-cs * 0.12, cs * 0.085);
  ctx.stroke();
  // Little pinched clay windowsill ledge underneath
  drawClayBall(ctx, -cs * 0.275, cs * 0.3, cs * 0.26, cs * 0.055, '#B68A5C', '#DEC096', '#6D4828', frameSeed + 15, { castShadow: true, wobble: 0.06 });
  ctx.restore();

  // Pressed arched walnut-clay cottage door with carved plank grooves + golden clay bead doorknob
  ctx.save();
  // Door contact shadow
  ctx.fillStyle = 'rgba(42, 22, 12, 0.32)';
  ctx.beginPath();
  ctx.moveTo(cs * 0.14, cs * 0.6);
  ctx.lineTo(cs * 0.14, cs * 0.08);
  ctx.arc(cs * 0.31, cs * 0.08, cs * 0.18, Math.PI, 0);
  ctx.lineTo(cs * 0.49, cs * 0.6);
  ctx.closePath();
  ctx.fill();

  const doorGrad = ctx.createLinearGradient(cs * 0.1, 0, cs * 0.48, 0);
  doorGrad.addColorStop(0, '#9E6139');
  doorGrad.addColorStop(0.55, '#784425');
  doorGrad.addColorStop(1, '#4C2814');
  ctx.fillStyle = doorGrad;
  ctx.beginPath();
  ctx.moveTo(cs * 0.11, cs * 0.59);
  ctx.lineTo(cs * 0.11, cs * 0.06);
  ctx.arc(cs * 0.29, cs * 0.06, cs * 0.18, Math.PI, 0);
  ctx.lineTo(cs * 0.47, cs * 0.59);
  ctx.closePath();
  ctx.fill();
  // Carved vertical clay plank grooves (dark line + light lip)
  ctx.lineWidth = 1.1;
  for (const gx of [cs * 0.23, cs * 0.35]) {
    ctx.strokeStyle = 'rgba(42, 18, 8, 0.45)';
    ctx.beginPath();
    ctx.moveTo(gx, -cs * 0.08);
    ctx.lineTo(gx, cs * 0.57);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(220, 165, 118, 0.28)';
    ctx.beginPath();
    ctx.moveTo(gx + 1.2, -cs * 0.08);
    ctx.lineTo(gx + 1.2, cs * 0.57);
    ctx.stroke();
  }
  // Plump golden plasticine doorknob bead
  drawClayBall(ctx, cs * 0.39, cs * 0.32, cs * 0.055, cs * 0.055, '#EDC04E', '#FFF3A8', '#996A18', frameSeed + 18, { castShadow: true, wobble: 0.04 });
  ctx.restore();

  // Thick sculpted overhanging terracotta clay roof with scalloped hand-pinched clay roof shingles!
  const traceRoof = () => {
    ctx.beginPath();
    ctx.moveTo(-cs * 0.98, -cs * 0.22);
    ctx.bezierCurveTo(-cs * 0.62, -cs * 0.82, -cs * 0.24, -cs * 1.06, 0, -cs * 1.06);
    ctx.bezierCurveTo(cs * 0.26, -cs * 1.06, cs * 0.66, -cs * 0.8, cs * 1.0, -cs * 0.2);
    ctx.quadraticCurveTo(0, -cs * 0.34, -cs * 0.98, -cs * 0.22);
    ctx.closePath();
  };
  // Thick roof underside slab edge
  ctx.save();
  ctx.translate(0, cs * 0.055);
  ctx.fillStyle = '#6E2016';
  traceRoof();
  ctx.fill();
  ctx.restore();

  const roofGrad = ctx.createRadialGradient(-cs * 0.28, -cs * 0.82, cs * 0.08, cs * 0.06, -cs * 0.5, cs * 1.15);
  roofGrad.addColorStop(0, '#F08866');
  roofGrad.addColorStop(0.42, '#CF543B');
  roofGrad.addColorStop(0.85, '#993322');
  roofGrad.addColorStop(1, '#752317');
  ctx.fillStyle = roofGrad;
  traceRoof();
  ctx.fill();

  // Individual pressed clay roof-shingle scallops along the eave + concave thumb dents!
  ctx.save();
  traceRoof();
  ctx.clip();
  for (let sh = -3; sh <= 3; sh++) {
    drawClayBall(
      ctx,
      sh * cs * 0.27,
      -cs * 0.28 + Math.abs(sh) * cs * 0.025,
      cs * 0.17,
      cs * 0.13,
      '#C94D35',
      '#EA7D5C',
      '#7E261A',
      frameSeed + 31 + sh * 3,
      { castShadow: true, wobble: 0.08 },
    );
  }
  drawClayMicroUndulations(ctx, 0, -cs * 0.56, cs * 0.78, cs * 0.38, frameSeed + 53, 1.0);
  drawThumbprintWhorl(ctx, -cs * 0.22, -cs * 0.62, cs * 0.25, frameSeed + 13, 0.2);
  drawThumbprintWhorl(ctx, cs * 0.26, -cs * 0.52, cs * 0.22, frameSeed + 17, 0.17);
  drawClayContactIndent(ctx, 0, -cs * 0.56, cs * 0.85, cs * 0.44, cotDeform);
  drawClaySurfaceMicroLighting(ctx, 0, -cs * 0.58, cs * 0.96, cs * 0.48, sceneLight?.cottage, sceneLight?.rig, 1.12);
  ctx.restore();
  ctx.restore();

  // Front sculpted plasticine hill
  drawClayHill(h * 0.655, h * 0.042, 3.8, '#739954', theme.hillFront, '#2A4322', 0.48, 17, false, 2);

  // Chunky hand-rolled clay picket fence along the right hill crest (ZERO dark outlines!)
  ctx.save();
  // Hand-rolled clay rail log
  const railGrad = ctx.createLinearGradient(0, h * 0.602, 0, h * 0.618);
  railGrad.addColorStop(0, '#E3C49A');
  railGrad.addColorStop(0.55, '#BD986B');
  railGrad.addColorStop(1, '#7C5B38');
  ctx.strokeStyle = railGrad;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.552 + panX * 0.48, h * 0.608);
  ctx.quadraticCurveTo(w * 0.65 + panX * 0.48, h * 0.614, w * 0.748 + panX * 0.48, h * 0.611);
  ctx.stroke();

  for (let i = 0; i < 6; i++) {
    const fx = w * (0.56 + i * 0.036) + panX * 0.48;
    const fy = h * 0.618 + Math.sin(i * 0.7) * 4;
    // Soft ground shadow
    ctx.fillStyle = 'rgba(20, 28, 14, 0.3)';
    ctx.beginPath();
    ctx.ellipse(fx + 2, fy + 4, 5.5, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Chunky sculpted clay post
    const postGrad = ctx.createLinearGradient(fx - 4, 0, fx + 4, 0);
    postGrad.addColorStop(0, '#EAD0A8');
    postGrad.addColorStop(0.55, '#C4A073');
    postGrad.addColorStop(1, '#7F5D3A');
    ctx.fillStyle = postGrad;
    ctx.beginPath();
    ctx.roundRect(fx - 3.8, fy - 17, 7.6, 22, 3.8);
    ctx.fill();
  }
  ctx.restore();
}

/** Draws the clickable dangling 3D cookie-cutter yellow plasticine crescent moon & pinched clay stars */
function drawDanglingMoon(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  panelOffsetX: number,
  swingAngle: number,
  theme: LightingTheme,
  hovered: boolean,
  frameSeed: number,
  contactDeform?: ClayDeformFeedback,
  surfaceLight?: ClaySurfaceLightSample,
  lightRig?: ClayLightRig,
): void {
  const pivotX = w * MOON_POS.nx + panelOffsetX * 0.55;
  const pivotY = h * 0.075;
  const rodLen = h * (MOON_POS.ny - 0.075);
  const r = Math.min(w, h) * 0.045;

  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(swingAngle);

  // Brass suspension rod connecting down into top rim of crescent moon
  ctx.strokeStyle = hovered ? '#FFE394' : '#C8A55B';
  ctx.lineWidth = hovered ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, rodLen - r * 0.92);
  ctx.stroke();

  // Miniature brass eyelet ring embedded into top rim of clay moon
  ctx.strokeStyle = '#D8B25C';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, rodLen - r * 0.94, 4, 0, Math.PI * 2);
  ctx.stroke();

  // Soft warm glow behind moon
  ctx.save();
  ctx.translate(0, rodLen);
  if (contactDeform && contactDeform.contactStrength > 0.01) {
    ctx.transform(contactDeform.squishX, 0, contactDeform.leanX * 0.55, contactDeform.squishY, 0, 0);
  }
  const glow = ctx.createRadialGradient(-r * 0.15, 0, r * 0.2, 0, 0, r * (hovered ? 2.4 : 1.8));
  glow.addColorStop(0, theme.moonGlow);
  glow.addColorStop(1, 'rgba(255, 224, 140, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
  ctx.fill();

  // True geometric storybook crescent moon path helper
  const tilt = -0.18;
  const offsetDist = r * 0.5;
  const rInner = r * 0.86;
  const cx = Math.cos(tilt) * offsetDist;
  const cy = Math.sin(tilt) * offsetDist;
  const cosAlpha = (r * r + offsetDist * offsetDist - rInner * rInner) / (2 * r * offsetDist);
  const alpha = Math.acos(Math.max(-1, Math.min(1, cosAlpha)));
  const topAngle = tilt - alpha;
  const botAngle = tilt + alpha;
  const pTopX = Math.cos(topAngle) * r;
  const pTopY = Math.sin(topAngle) * r;
  const pBotX = Math.cos(botAngle) * r;
  const pBotY = Math.sin(botAngle) * r;
  const innerTopAngle = Math.atan2(pTopY - cy, pTopX - cx);
  const innerBotAngle = Math.atan2(pBotY - cy, pBotX - cx);

  const traceCrescent = (ox: number, oy: number) => {
    ctx.beginPath();
    ctx.arc(ox, oy, r, botAngle, topAngle + Math.PI * 2, false);
    ctx.arc(ox + cx, oy + cy, rInner, innerTopAngle, innerBotAngle, true);
    ctx.closePath();
  };

  // Thick 3D cookie-cutter plasticine clay slab depth rim (offset slightly down-right, ZERO black ink outline!)
  ctx.fillStyle = '#9D6A15';
  traceCrescent(r * 0.08, r * 0.11);
  ctx.fill();

  // Plump sculpted waxy-golden plasticine front crescent face
  const mGrad = ctx.createRadialGradient(-r * 0.55, -r * 0.32, r * 0.06, -r * 0.15, 0, r * 1.18);
  mGrad.addColorStop(0, '#FFF8C8');
  mGrad.addColorStop(0.45, '#F3CA58');
  mGrad.addColorStop(0.84, '#CE9424');
  mGrad.addColorStop(1, '#A67016');
  ctx.fillStyle = mGrad;
  traceCrescent(0, 0);
  ctx.fill();

  // Clipped clay surface sculpting: soft waxy glow, inner bevel rim, sculpted concave clay craters & carved smile!
  ctx.save();
  traceCrescent(0, 0);
  ctx.clip();

  // Subtle sunlit rounded bevel highlight along upper-left edge
  ctx.strokeStyle = 'rgba(255, 252, 230, 0.42)';
  ctx.lineWidth = r * 0.14;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.94, Math.PI * 0.85, Math.PI * 1.65);
  ctx.stroke();

  // Fine organic plasticine surface undulations + concave sculpted moon craters / thumb dents
  drawClayMicroUndulations(ctx, -r * 0.32, 0, r * 0.72, r * 0.88, frameSeed + 61, 1.0);
  drawThumbprintWhorl(ctx, -r * 0.5, -r * 0.48, r * 0.24, frameSeed + 2, 0.2);
  drawThumbprintWhorl(ctx, -r * 0.48, r * 0.44, r * 0.26, frameSeed + 5, 0.21);
  drawThumbprintWhorl(ctx, -r * 0.12, r * 0.72, r * 0.18, frameSeed + 9, 0.18);
  drawClayContactIndent(ctx, -r * 0.28, 0, r * 0.78, r * 0.92, contactDeform);
  drawClaySurfaceMicroLighting(ctx, -r * 0.26, 0, r * 0.86, r * 0.96, surfaceLight, lightRig, 0.95);

  // Carved toothpick sleepy eye & gentle smile (bright lower ridge + dark carved groove)
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255, 252, 224, 0.55)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(-r * 0.56, -r * 0.01, r * 0.11, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#5B3A10';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-r * 0.56, -r * 0.04, r * 0.11, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 252, 224, 0.48)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-r * 0.46, r * 0.16, r * 0.08, 0.15 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();
  ctx.strokeStyle = '#5B3A10';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(-r * 0.46, r * 0.14, r * 0.08, 0.15 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  // Plump squashed rosy plasticine cheek pellet
  drawClayBall(ctx, -r * 0.64, r * 0.11, r * 0.1, r * 0.075, '#E37A68', '#FBB2A4', '#AC493B', frameSeed + 12, { castShadow: true, wobble: 0.06 });
  ctx.restore();

  // Two tiny hanging wire pinched golden clay stars beside the moon
  for (const [ox, oy, sr, stSeed] of [
    [-r * 1.45, -r * 0.25, r * 0.28, 3],
    [r * 1.28, r * 0.35, r * 0.24, 7],
  ]) {
    ctx.strokeStyle = 'rgba(215, 185, 110, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ox, -rodLen * 0.42);
    ctx.lineTo(ox, oy - sr * 0.6);
    ctx.stroke();
    drawSculptedClayStar(ctx, ox, oy, sr, '#F2C752', '#FFF6BE', '#AA7418', frameSeed + stSeed);
  }

  ctx.restore();
  ctx.restore();
}

/** Draws the drilled wooden pegboard stop-motion stage deck + blocking tape marks + sculptor tools */
function drawStopMotionStageFloor(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  panelOffsetX: number,
): void {
  const floorTop = h * 0.655;
  const apronY = h * 0.845;

  // Perspective wooden stop-motion tie-down workbench stage deck
  const deckGrad = ctx.createLinearGradient(0, floorTop, 0, apronY);
  deckGrad.addColorStop(0, '#8A6747');
  deckGrad.addColorStop(0.45, '#A7815A');
  deckGrad.addColorStop(1, '#755336');
  ctx.fillStyle = deckGrad;
  ctx.fillRect(0, floorTop, w, apronY - floorTop);

  // Subtle plywood grain lines
  ctx.save();
  ctx.strokeStyle = 'rgba(54, 34, 18, 0.12)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 10; i++) {
    const y = floorTop + (i / 10) * (apronY - floorTop);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Authentic stop-motion tie-down peg holes in subtle perspective rows
  const rows = 4;
  const cols = 13;
  for (let r = 0; r < rows; r++) {
    const t = (r + 0.45) / rows;
    const py = floorTop + t * (apronY - floorTop - 10);
    const spread = 0.84 + t * 0.24;
    for (let c = 0; c < cols; c++) {
      const u = c / (cols - 1) - 0.5;
      const px = w * 0.5 + u * w * spread + panelOffsetX * (0.55 + t * 0.25);
      const rad = 2.1 + t * 1.4;
      ctx.fillStyle = 'rgba(38, 24, 14, 0.46)';
      ctx.beginPath();
      ctx.ellipse(px, py, rad * 1.35, rad * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(240, 214, 178, 0.18)';
      ctx.beginPath();
      ctx.ellipse(px, py + 0.8, rad * 1.1, rad * 0.38, 0, 0, Math.PI);
      ctx.fill();
    }
  }

  // Colored studio gaffer-tape blocking T-marks ("A", "B") on the stage floor
  const marks = [
    { x: w * 0.49 + panelOffsetX * 0.65, y: h * 0.725, col: '#E8B838', label: 'A' },
    { x: w * 0.62 + panelOffsetX * 0.68, y: h * 0.715, col: '#D85A4A', label: 'B' },
  ];
  for (const m of marks) {
    ctx.fillStyle = m.col;
    ctx.globalAlpha = 0.78;
    ctx.fillRect(m.x - 14, m.y - 2.2, 28, 4.4);
    ctx.fillRect(m.x - 2.4, m.y - 2.2, 4.8, 12);
    ctx.globalAlpha = 0.85;
    ctx.font = 'bold 9px monospace';
    ctx.fillStyle = '#2B1B10';
    ctx.fillText(m.label, m.x + 8, m.y + 11);
  }
  ctx.globalAlpha = 1;

  // Front wooden proscenium apron edge & warm recessed tungsten footlights
  const apronGrad = ctx.createLinearGradient(0, apronY, 0, h);
  apronGrad.addColorStop(0, '#4E3422');
  apronGrad.addColorStop(0.2, '#352216');
  apronGrad.addColorStop(1, '#1C120C');
  ctx.fillStyle = apronGrad;
  ctx.fillRect(0, apronY, w, h - apronY);

  // Brass lip molding
  ctx.fillStyle = '#C99E54';
  ctx.fillRect(0, apronY - 2.5, w, 3.5);

  // 5 warm brass-hooded footlight shells along the stage lip
  for (let i = 0; i < 5; i++) {
    const lx = w * (0.19 + i * 0.155) + panelOffsetX * 0.75;
    const ly = apronY - 2;
    const glow = ctx.createRadialGradient(lx, ly - 10, 2, lx, ly - 18, 46);
    glow.addColorStop(0, 'rgba(255, 224, 152, 0.34)');
    glow.addColorStop(1, 'rgba(255, 210, 128, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly - 14, 46, 0, Math.PI * 2);
    ctx.fill();

    // Brass shell hood
    ctx.fillStyle = '#B8893D';
    ctx.strokeStyle = '#3B2410';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(lx, ly, 11, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Sculptor's wooden clay-carving tool resting casually near center-left apron
  const toolX = w * 0.54 + panelOffsetX * 0.72;
  const toolY = h * 0.805;
  ctx.save();
  ctx.translate(toolX, toolY);
  ctx.rotate(-0.12);
  ctx.fillStyle = '#CFA16B';
  ctx.strokeStyle = '#4B2F18';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.roundRect(-34, -3.2, 68, 6.4, 3);
  ctx.fill();
  ctx.stroke();
  // Wire carving loop end
  ctx.strokeStyle = '#C6CBD2';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.ellipse(39, 0, 7, 4.2, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

/** Draws the interactive wooden sculptor's turntable & stretchable/cyclable plasticine clay figurine */
function drawSculptingTurntable(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  panelOffsetX: number,
  sculptureKind: ClaySculptureKind,
  colorIndex: number,
  stretchX: number,
  stretchY: number,
  wobble: number,
  hovered: boolean,
  dragging: boolean,
  frameSeed: number,
  contactDeform?: ClayDeformFeedback,
  surfaceLight?: ClaySurfaceLightSample,
  lightRig?: ClayLightRig,
): void {
  const cx = w * TURNTABLE_POS.nx + panelOffsetX * 0.7;
  const cy = h * TURNTABLE_POS.ny;
  const s = Math.min(w, h) * 0.068;
  const swatch = CLAY_COLOR_SWATCHES[colorIndex] ?? CLAY_COLOR_SWATCHES[0];

  ctx.save();
  ctx.translate(cx, cy);

  // Turntable ground shadow
  ctx.fillStyle = 'rgba(26, 16, 10, 0.34)';
  ctx.beginPath();
  ctx.ellipse(4, s * 0.76, s * 1.15, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();

  // Heavy cast-iron pedestal base
  ctx.fillStyle = '#3B3D44';
  ctx.strokeStyle = '#1B1C20';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.68, s * 0.72, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillRect(-s * 0.24, s * 0.34, s * 0.48, s * 0.34);

  // Turned wooden banding wheel top plate
  ctx.fillStyle = '#9E7448';
  ctx.beginPath();
  ctx.ellipse(0, s * 0.38, s * 1.04, s * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hovered || dragging ? '#F8D47C' : '#4C3018';
  ctx.lineWidth = hovered || dragging ? 2.4 : 1.7;
  ctx.stroke();

  const plateTop = ctx.createRadialGradient(-s * 0.25, s * 0.22, s * 0.1, 0, s * 0.31, s * 1.05);
  plateTop.addColorStop(0, '#E3BE8B');
  plateTop.addColorStop(0.7, '#BE915E');
  plateTop.addColorStop(1, '#8C6238');
  ctx.fillStyle = plateTop;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.31, s * 1.02, s * 0.29, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5C3B1E';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Engraved concentric centering rings on sculpting wheel
  ctx.strokeStyle = 'rgba(84, 52, 24, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(0, s * 0.31, s * 0.66, s * 0.18, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Soft dark contact AO shadow ring on the wooden wheel directly under the squished clay base
  ctx.fillStyle = 'rgba(32, 18, 10, 0.38)';
  ctx.beginPath();
  ctx.ellipse(2, s * 0.28, s * 0.58, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Elastic plasticine clay figurine anchored at turntable center (0, s*0.26)
  ctx.save();
  ctx.translate(0, s * 0.26);
  const baseScaleY = Math.max(0.58, 1 + stretchY * 0.58 + wobble);
  const baseScaleX = Math.max(0.65, 1 / Math.sqrt(baseScaleY) + Math.abs(stretchX) * 0.08);
  const cSquishX = contactDeform?.squishX ?? 1;
  const cSquishY = contactDeform?.squishY ?? 1;
  const cLeanX = contactDeform?.leanX ?? 0;
  const scaleY = Math.max(0.54, baseScaleY * cSquishY);
  const scaleX = Math.max(0.62, baseScaleX * cSquishX);
  const skewX = stretchX * 0.44 + wobble * 0.35 + cLeanX;
  ctx.transform(scaleX, 0, skewX, scaleY, 0, 0);

  if (sculptureKind === 'mini-ghost') {
    // Adorable hand-pinched sculpted plasticine mini-ghost in active clay color (ZERO black ink outlines!)
    const traceMiniGhost = () => {
      ctx.beginPath();
      ctx.moveTo(-s * 0.54, s * 0.02);
      ctx.bezierCurveTo(-s * 0.58, -s * 0.62, -s * 0.4, -s * 1.08, 0, -s * 1.07);
      ctx.bezierCurveTo(s * 0.41, -s * 1.06, s * 0.58, -s * 0.62, s * 0.54, s * 0.02);
      ctx.quadraticCurveTo(s * 0.3, s * 0.12, s * 0.16, -s * 0.01);
      ctx.quadraticCurveTo(0, s * 0.11, -s * 0.16, -s * 0.01);
      ctx.quadraticCurveTo(-s * 0.34, s * 0.12, -s * 0.54, s * 0.02);
      ctx.closePath();
    };
    const gGrad = ctx.createRadialGradient(-s * 0.24, -s * 0.72, s * 0.06, s * 0.06, -s * 0.4, s * 0.92);
    gGrad.addColorStop(0, swatch.highlight);
    gGrad.addColorStop(0.48, swatch.base);
    gGrad.addColorStop(0.92, swatch.shadow);
    gGrad.addColorStop(1, swatch.shadow);
    ctx.fillStyle = gGrad;
    traceMiniGhost();
    ctx.fill();

    ctx.save();
    traceMiniGhost();
    ctx.clip();
    // Soft matte-wax softbox glow + cool right bounce rim light
    const wax = ctx.createRadialGradient(-s * 0.24, -s * 0.74, 0, -s * 0.2, -s * 0.66, s * 0.46);
    wax.addColorStop(0, 'rgba(255, 252, 244, 0.42)');
    wax.addColorStop(1, 'rgba(255, 252, 244, 0)');
    ctx.fillStyle = wax;
    ctx.beginPath();
    ctx.ellipse(-s * 0.2, -s * 0.66, s * 0.42, s * 0.34, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(195, 224, 248, 0.28)';
    ctx.lineWidth = s * 0.12;
    ctx.beginPath();
    ctx.arc(s * 0.06, -s * 0.46, s * 0.54, -0.75, 0.85);
    ctx.stroke();
    // Subtle surface undulations + concave thumb dents + dynamic micro-lighting & ghost occlusion!
    drawClayMicroUndulations(ctx, 0, -s * 0.48, s * 0.5, s * 0.5, frameSeed + 71, 1.0);
    drawThumbprintWhorl(ctx, s * 0.24, -s * 0.26, s * 0.22, frameSeed + 2, 0.2);
    drawThumbprintWhorl(ctx, -s * 0.22, -s * 0.2, s * 0.19, frameSeed + 5, 0.17);
    drawClaySurfaceMicroLighting(ctx, 0, -s * 0.52, s * 0.58, s * 0.58, surfaceLight, lightRig, 1.12);
    ctx.restore();

    // Recessed eye sockets + pressed glossy obsidian clay bead eyes
    for (const ex of [-s * 0.16, s * 0.16]) {
      const sock = ctx.createLinearGradient(ex - s * 0.12, -s * 0.72, ex + s * 0.12, -s * 0.52);
      sock.addColorStop(0, 'rgba(42, 16, 10, 0.35)');
      sock.addColorStop(1, 'rgba(255, 244, 228, 0.28)');
      ctx.fillStyle = sock;
      ctx.beginPath();
      ctx.arc(ex, -s * 0.62, s * 0.11, 0, Math.PI * 2);
      ctx.fill();

      const bead = ctx.createRadialGradient(ex - s * 0.03, -s * 0.65, s * 0.01, ex, -s * 0.62, s * 0.09);
      bead.addColorStop(0, '#554B46');
      bead.addColorStop(0.4, '#1B1614');
      bead.addColorStop(1, '#0F0C0B');
      ctx.fillStyle = bead;
      ctx.beginPath();
      ctx.arc(ex, -s * 0.62, s * 0.082, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 252, 244, 0.94)';
      ctx.beginPath();
      ctx.arc(ex - s * 0.025, -s * 0.65, s * 0.028, 0, Math.PI * 2);
      ctx.fill();
    }
    // Carved smile groove (lit bottom lip + dark recessed crease)
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 244, 226, 0.42)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, -s * 0.46, s * 0.11, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.strokeStyle = '#331A10';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -s * 0.48, s * 0.11, 0.2, Math.PI - 0.2);
    ctx.stroke();
  } else if (sculptureKind === 'teapot') {
    // Whimsical chunky Aardman hand-rolled clay teapot (3D shaded spout & handle, ZERO black ink!)
    // Thick rolled-clay handle behind body
    ctx.lineCap = 'round';
    ctx.strokeStyle = swatch.shadow;
    ctx.lineWidth = s * 0.17;
    ctx.beginPath();
    ctx.arc(-s * 0.48, -s * 0.44, s * 0.24, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = swatch.base;
    ctx.lineWidth = s * 0.11;
    ctx.beginPath();
    ctx.arc(-s * 0.49, -s * 0.46, s * 0.24, Math.PI * 0.58, Math.PI * 1.45);
    ctx.stroke();

    // Thick hand-rolled clay spout with top sheen
    ctx.strokeStyle = swatch.shadow;
    ctx.lineWidth = s * 0.2;
    ctx.beginPath();
    ctx.moveTo(s * 0.42, -s * 0.34);
    ctx.quadraticCurveTo(s * 0.78, -s * 0.48, s * 0.72, -s * 0.76);
    ctx.stroke();
    ctx.strokeStyle = swatch.base;
    ctx.lineWidth = s * 0.13;
    ctx.beginPath();
    ctx.moveTo(s * 0.41, -s * 0.36);
    ctx.quadraticCurveTo(s * 0.75, -s * 0.5, s * 0.7, -s * 0.76);
    ctx.stroke();
    ctx.strokeStyle = swatch.highlight;
    ctx.lineWidth = s * 0.045;
    ctx.beginPath();
    ctx.moveTo(s * 0.44, -s * 0.39);
    ctx.quadraticCurveTo(s * 0.71, -s * 0.52, s * 0.68, -s * 0.74);
    ctx.stroke();

    // Plump lumpy clay pot body
    drawClayBall(ctx, 0, -s * 0.42, s * 0.55, s * 0.45, swatch.base, swatch.highlight, swatch.shadow, frameSeed, {
      wobble: 0.075,
      surfaceLight,
      lightRig,
    });
    // Indented lid crease + pinched cream clay lid knob with cast shadow
    ctx.strokeStyle = 'rgba(38, 18, 10, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.74, s * 0.32, s * 0.09, 0, 0, Math.PI);
    ctx.stroke();
    drawClayBall(ctx, 0, -s * 0.88, s * 0.19, s * 0.15, '#F3E4C8', '#FFFDF5', '#AA9675', frameSeed + 4, {
      castShadow: true,
      wobble: 0.08,
      surfaceLight,
      lightRig,
    });
  } else if (sculptureKind === 'cheese') {
    // Classic Wallace & Gromit sculpted rounded-edge Wensleydale plasticine cheese wedge (ZERO black outlines!)
    const frontGrad = ctx.createLinearGradient(-s * 0.62, -s * 0.5, s * 0.62, 0);
    frontGrad.addColorStop(0, '#F6CE58');
    frontGrad.addColorStop(0.6, '#E2AA30');
    frontGrad.addColorStop(1, '#AE7716');
    ctx.fillStyle = frontGrad;
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, -s * 0.02);
    ctx.quadraticCurveTo(0, s * 0.06, s * 0.6, -s * 0.02);
    ctx.quadraticCurveTo(s * 0.65, -s * 0.28, s * 0.6, -s * 0.54);
    ctx.lineTo(-s * 0.62, -s * 0.3);
    ctx.closePath();
    ctx.fill();

    // Plump sunlit beveled top cheese slab
    const topGrad = ctx.createLinearGradient(-s * 0.5, -s * 0.9, s * 0.5, -s * 0.35);
    topGrad.addColorStop(0, '#FFF4B4');
    topGrad.addColorStop(0.55, '#F8D468');
    topGrad.addColorStop(1, '#DC9F2B');
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.moveTo(-s * 0.62, -s * 0.3);
    ctx.quadraticCurveTo(s * 0.04, -s * 0.4, s * 0.6, -s * 0.54);
    ctx.quadraticCurveTo(s * 0.36, -s * 0.78, s * 0.12, -s * 0.92);
    ctx.quadraticCurveTo(-s * 0.28, -s * 0.64, -s * 0.62, -s * 0.3);
    ctx.closePath();
    ctx.fill();

    // True concave shaded Swiss-cheese craters (dark top rim, lit lower rim!)
    for (const [hx, hy, hr] of [
      [-s * 0.22, -s * 0.16, s * 0.11],
      [s * 0.26, -s * 0.28, s * 0.135],
      [s * 0.04, -s * 0.62, s * 0.095],
      [-s * 0.16, -s * 0.48, s * 0.075],
    ]) {
      const cGrad = ctx.createLinearGradient(hx - hr, hy - hr, hx + hr, hy + hr);
      cGrad.addColorStop(0, '#8E5B10');
      cGrad.addColorStop(0.58, '#C88D22');
      cGrad.addColorStop(1, '#FCE08A');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.ellipse(hx, hy, hr, hr * 0.86, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    drawThumbprintWhorl(ctx, s * 0.42, -s * 0.14, s * 0.18, frameSeed + 8, 0.18);
  } else {
    // Handmade sculpted clay cupcake: ribbed terracotta-clay wrapper, chunky swirled frosting mounds & glossy clay cherry
    const cupGrad = ctx.createLinearGradient(-s * 0.5, 0, s * 0.5, 0);
    cupGrad.addColorStop(0, '#D99E6B');
    cupGrad.addColorStop(0.55, '#B27242');
    cupGrad.addColorStop(1, '#754422');
    ctx.fillStyle = cupGrad;
    ctx.beginPath();
    ctx.moveTo(-s * 0.38, 0);
    ctx.lineTo(-s * 0.51, -s * 0.44);
    ctx.lineTo(s * 0.51, -s * 0.44);
    ctx.lineTo(s * 0.38, 0);
    ctx.closePath();
    ctx.fill();
    // Carved vertical fluted wrapper clay ribs
    for (let rib = -3; rib <= 3; rib++) {
      const tx = rib * s * 0.125;
      const bx = rib * s * 0.095;
      ctx.strokeStyle = 'rgba(64, 34, 14, 0.32)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(tx, -s * 0.42);
      ctx.lineTo(bx, -s * 0.02);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(245, 206, 162, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tx + 1.6, -s * 0.42);
      ctx.lineTo(bx + 1.4, -s * 0.02);
      ctx.stroke();
    }
    drawClayBall(ctx, 0, -s * 0.52, s * 0.56, s * 0.29, swatch.base, swatch.highlight, swatch.shadow, frameSeed, {
      castShadow: true,
      wobble: 0.08,
      surfaceLight,
      lightRig,
    });
    drawClayBall(ctx, 0, -s * 0.74, s * 0.38, s * 0.23, swatch.base, swatch.highlight, swatch.shadow, frameSeed + 3, {
      castShadow: true,
      wobble: 0.08,
      surfaceLight,
      lightRig,
    });
    drawClayBall(ctx, 0, -s * 0.96, s * 0.15, s * 0.15, '#D63838', '#FF9A8E', '#751515', frameSeed + 6, {
      castShadow: true,
      wobble: 0.05,
      surfaceLight,
      lightRig,
    });
    // Tiny pinched green plasticine cherry stem
    ctx.strokeStyle = '#538340';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.08);
    ctx.quadraticCurveTo(s * 0.08, -s * 1.24, s * 0.18, -s * 1.2);
    ctx.stroke();
  }

  // Real-time pressed clay indentation & squeeze crease when the Little Ghost touches the turntable sculpture
  drawClayContactIndent(ctx, 0, -s * 0.52, s * 0.58, s * 0.52, contactDeform);
  ctx.restore();

  // Subtle interactive ring hint when hovered or actively dragging
  if (hovered || dragging) {
    ctx.save();
    ctx.strokeStyle = dragging ? 'rgba(255, 224, 130, 0.9)' : 'rgba(255, 232, 168, 0.62)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(0, -s * 0.18, s * 1.15, s * 0.95, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/** Draws the foreground wooden clay-palette board with 6 freshly-pinched matte plasticine lumps in carved wells */
function drawClayPalette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  panelOffsetX: number,
  activeColorIndex: number,
  hoveredSwatchIndex: number | null,
  hoveredPalette: boolean,
  frameSeed: number,
): void {
  const cx = w * PALETTE_POS.nx + panelOffsetX * 0.72;
  const cy = h * PALETTE_POS.ny;
  const minDim = Math.min(w, h);
  const spacing = minDim * 0.029;
  const boardW = spacing * CLAY_COLOR_SWATCHES.length + minDim * 0.032;
  const boardH = minDim * 0.045;

  ctx.save();
  // Board cast shadow
  ctx.fillStyle = 'rgba(20, 12, 8, 0.36)';
  ctx.beginPath();
  ctx.roundRect(cx - boardW * 0.5 + 3, cy - boardH * 0.5 + 4, boardW, boardH, 9);
  ctx.fill();

  // Warm beveled beechwood sculpting palette tray
  const woodGrad = ctx.createLinearGradient(0, cy - boardH * 0.5, 0, cy + boardH * 0.5);
  woodGrad.addColorStop(0, '#CFA674');
  woodGrad.addColorStop(0.55, '#B68C5C');
  woodGrad.addColorStop(1, '#8E673D');
  ctx.fillStyle = woodGrad;
  ctx.strokeStyle = hoveredPalette ? '#F5D27E' : '#5A3A1E';
  ctx.lineWidth = hoveredPalette ? 2.1 : 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - boardW * 0.5, cy - boardH * 0.5, boardW, boardH, 9);
  ctx.fill();
  ctx.stroke();

  const startX = cx - ((CLAY_COLOR_SWATCHES.length - 1) * spacing) * 0.5;
  const baseR = minDim * 0.0124;
  for (let i = 0; i < CLAY_COLOR_SWATCHES.length; i++) {
    const sw = CLAY_COLOR_SWATCHES[i];
    const sx = startX + i * spacing;
    const isSelected = i === activeColorIndex;
    const isHov = i === hoveredSwatchIndex;
    const sy = cy + (i % 2 === 0 ? -1.5 : 1.5) - (isSelected ? 3.5 : isHov ? 2 : 0);
    const r = baseR * (isSelected ? 1.24 : isHov ? 1.12 : 1.0);

    // Carved wooden well recess + soft contact shadow beneath each plasticine lump
    ctx.fillStyle = 'rgba(62, 36, 16, 0.36)';
    ctx.beginPath();
    ctx.ellipse(sx + 1, cy + 2.5, baseR * 1.15, baseR * 0.82, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isSelected) {
      ctx.strokeStyle = '#FFF0B8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 3.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawClayBall(ctx, sx, sy, r * 1.06, r * 0.9, sw.base, sw.highlight, sw.shadow, frameSeed + i * 7, {
      castShadow: true,
      wobble: 0.1,
    });
  }
  ctx.restore();
}

/** Draws the adorable hand-sculpted Aardman-style Woolly Plasticine Clay Sheep puppet (ZERO black outlines!) */
function drawClaySheepPuppet(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  panelOffsetX: number,
  hop: number,
  bleat: number,
  expression: ClaySheepExpression,
  hovered: boolean,
  frameSeed: number,
  onionGhostAlpha = 0,
  onionTint = '',
  contactDeform?: ClayDeformFeedback,
  surfaceLight?: ClaySurfaceLightSample,
  lightRig?: ClayLightRig,
): void {
  const cx = w * SHEEP_POS.nx + panelOffsetX * 0.68;
  const baseY = h * SHEEP_POS.ny;
  const s = Math.min(w, h) * 0.062;
  const jumpY = -hop * s * 0.72;
  const squashX = (1 - hop * 0.08) * (contactDeform?.squishX ?? 1);
  const squashY = (1 + hop * 0.1) * (contactDeform?.squishY ?? 1);
  const leanX = contactDeform?.leanX ?? 0;

  ctx.save();
  ctx.translate(cx, baseY);

  // Ground contact shadow (shrinks when sheep hops, widens slightly when squished!)
  if (onionGhostAlpha <= 0) {
    ctx.fillStyle = `rgba(22, 13, 8, ${0.38 - hop * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(
      3 + leanX * s * 0.25,
      s * 0.88,
      s * (0.98 - hop * 0.2) * (contactDeform?.squishX ?? 1),
      s * 0.25,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // Anchor deformation at the sheep's grounded feet so clay squish & lean feel physically planted
  ctx.translate(0, s * 0.82 + jumpY);
  ctx.transform(squashX, 0, leanX, squashY, 0, 0);
  ctx.translate(0, -s * 0.82);

  if (onionGhostAlpha > 0) {
    ctx.globalAlpha = onionGhostAlpha;
  }

  // Four hand-rolled cylindrical dark espresso-clay sausage legs with studio keylight + tiny brass tie-down pins
  const legSwing = Math.sin(hop * Math.PI * 2) * 0.22;
  for (const [lx, phase] of [
    [-s * 0.44, 1],
    [-s * 0.16, -1],
    [s * 0.18, 1],
    [s * 0.44, -1],
  ]) {
    ctx.save();
    ctx.translate(lx, s * 0.32);
    ctx.rotate(legSwing * phase);
    if (onionTint) {
      ctx.fillStyle = onionTint;
    } else {
      const legGrad = ctx.createLinearGradient(-s * 0.1, 0, s * 0.1, 0);
      legGrad.addColorStop(0, '#5E4D45');
      legGrad.addColorStop(0.45, '#352A26');
      legGrad.addColorStop(1, '#1A1311');
      ctx.fillStyle = legGrad;
    }
    ctx.beginPath();
    ctx.roundRect(-s * 0.095, 0, s * 0.19, s * 0.54, s * 0.09);
    ctx.fill();
    // Little brass tie-down foot rivet
    if (!onionTint) {
      ctx.fillStyle = '#D9B25E';
      ctx.beginPath();
      ctx.arc(0, s * 0.49, s * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Fluffy Aardman clay wool body composed of 10 overlapping lumpy ivory-cream plasticine pellets with inter-ball AO shadows!
  const woolPuffs: [number, number, number][] = [
    [-s * 0.56, -s * 0.04, s * 0.34],
    [s * 0.52, -s * 0.04, s * 0.33],
    [-s * 0.34, -s * 0.28, s * 0.36],
    [s * 0.04, -s * 0.34, s * 0.38],
    [s * 0.38, -s * 0.22, s * 0.34],
    [-s * 0.36, s * 0.16, s * 0.34],
    [s * 0.32, s * 0.16, s * 0.34],
    [-s * 0.04, s * 0.2, s * 0.36],
    [-s * 0.14, -s * 0.06, s * 0.35],
    [s * 0.18, -s * 0.04, s * 0.34],
  ];
  const cStr = contactDeform?.contactStrength ?? 0;
  const cDirX = contactDeform?.indentDirX ?? 0;
  const cDirY = contactDeform?.indentDirY ?? 0;
  for (let i = 0; i < woolPuffs.length; i++) {
    let [wx, wy, wr] = woolPuffs[i];
    // Physically push wool clay puffs inward on the touched side when the Little Ghost presses against the sheep!
    if (cStr > 0.04) {
      const puffLen = Math.max(1e-4, Math.hypot(wx, wy));
      const align = (wx / puffLen) * cDirX + (wy / puffLen) * cDirY;
      if (align > 0.15) {
        const push = align * cStr * s * 0.22;
        wx -= cDirX * push;
        wy -= cDirY * push;
        wr *= 1 - align * cStr * 0.12;
      }
    }
    if (onionTint) {
      ctx.fillStyle = onionTint;
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawClayBall(
        ctx,
        wx,
        wy,
        wr,
        wr * 0.91,
        '#EFE6D2',
        '#FFFDF7',
        '#B3A286',
        frameSeed + i * 5,
        {
          castShadow: i >= 2,
          wobble: 0.09,
          rimColor: 'rgba(186, 218, 244, 0.28)',
          surfaceLight,
          lightRig,
        },
      );
    }
  }
  if (!onionTint) {
    drawClayContactIndent(ctx, 0, -s * 0.04, s * 0.78, s * 0.52, contactDeform);
    if (surfaceLight && lightRig && surfaceLight.occlusionStrength > 0.025) {
      // Soft macro wool-fleece occlusion wrap across the sheep's curved rounded body
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(-s * 0.02, -s * 0.04, s * 0.86, s * 0.62, 0, 0, Math.PI * 2);
      ctx.clip();
      drawClaySurfaceMicroLighting(ctx, -s * 0.02, -s * 0.04, s * 0.86, s * 0.62, surfaceLight, lightRig, 0.78);
      ctx.restore();
    }
  }

  // Sculpted matte espresso-clay sheep head (angled playfully toward the Little Ghost!)
  const hx = -s * 0.6;
  const hy = -s * 0.22;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(-0.08 - hop * 0.12);

  // Soft cast shadow of head onto wool body behind it
  if (!onionTint) {
    ctx.fillStyle = 'rgba(42, 28, 16, 0.28)';
    ctx.beginPath();
    ctx.ellipse(s * 0.14, s * 0.08, s * 0.34, s * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wiggling pinched floppy clay ears with 3D matte shading
  const earWiggle = Math.sin(frameSeed * 0.65) * 0.08 + hop * 0.35;
  for (const [ex, dir] of [
    [-s * 0.28, -1],
    [s * 0.28, 1],
  ]) {
    ctx.save();
    ctx.translate(ex, -s * 0.18);
    ctx.rotate(dir * (0.55 - earWiggle));
    if (onionTint) {
      ctx.fillStyle = onionTint;
      ctx.beginPath();
      ctx.ellipse(dir * s * 0.16, 0, s * 0.24, s * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawClayBall(ctx, dir * s * 0.16, 0, s * 0.25, s * 0.115, '#3E312C', '#69564E', '#1E1614', frameSeed + dir * 4, {
        castShadow: true,
        wobble: 0.07,
      });
    }
    ctx.restore();
  }

  // Sculpted espresso-clay head oval
  if (onionTint) {
    ctx.fillStyle = onionTint;
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.34, s * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawClayBall(ctx, 0, 0, s * 0.35, s * 0.43, '#43352F', '#745F56', '#1F1613', frameSeed + 11, {
      wobble: 0.055,
      rimColor: 'rgba(182, 214, 240, 0.34)',
      surfaceLight,
      lightRig,
    });
    // Plump lumpy wool crown puffs pressed onto top of sheep forehead with AO shadow
    drawClayBall(ctx, -s * 0.1, -s * 0.38, s * 0.19, s * 0.15, '#F5ECE0', '#FFFFFF', '#B7A78D', frameSeed + 14, {
      castShadow: true,
      wobble: 0.09,
      surfaceLight,
      lightRig,
    });
    drawClayBall(ctx, s * 0.11, -s * 0.35, s * 0.17, s * 0.14, '#EFE6D3', '#FFFDF6', '#B3A286', frameSeed + 16, {
      castShadow: true,
      wobble: 0.09,
      surfaceLight,
      lightRig,
    });

    // Big signature Aardman 3D spherical white plasticine eyeballs (shaded spheres, ZERO black outline!)
    for (const [ex, pxOff] of [
      [-s * 0.115, -s * 0.02],
      [s * 0.115, -s * 0.02],
    ]) {
      // Soft eye-socket contact shadow on dark clay face
      ctx.fillStyle = 'rgba(12, 8, 6, 0.42)';
      ctx.beginPath();
      ctx.ellipse(ex + s * 0.015, -s * 0.07, s * 0.125, s * 0.145, 0, 0, Math.PI * 2);
      ctx.fill();
      // 3D shaded white plasticine eyeball
      const eyeGrad = ctx.createRadialGradient(ex - s * 0.04, -s * 0.14, s * 0.01, ex, -s * 0.09, s * 0.15);
      eyeGrad.addColorStop(0, '#FFFFFF');
      eyeGrad.addColorStop(0.62, '#F4EDE0');
      eyeGrad.addColorStop(1, '#B8AE9E');
      ctx.fillStyle = eyeGrad;
      ctx.beginPath();
      ctx.ellipse(ex, -s * 0.09, s * 0.12, s * 0.138, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy pressed obsidian pupil bead + dual softbox catchlights
      ctx.fillStyle = '#151110';
      ctx.beginPath();
      ctx.arc(ex + pxOff, -s * 0.09, s * 0.056, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(ex + pxOff - s * 0.022, -s * 0.115, s * 0.022, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(210, 236, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(ex + pxOff + s * 0.02, -s * 0.068, s * 0.011, 0, Math.PI * 2);
      ctx.fill();
    }

    // Replaceable sculpted plasticine mouth pieces!
    ctx.lineCap = 'round';
    if (expression === 'surprised' || bleat > 0.35) {
      // Pressed dark mouth cavity with raised pink plasticine lip rim
      drawClayBall(ctx, 0, s * 0.18, s * 0.105, s * 0.13, '#D66960', '#F59E94', '#7F2E28', frameSeed + 19, { castShadow: true, wobble: 0.06 });
      ctx.fillStyle = '#2A1412';
      ctx.beginPath();
      ctx.ellipse(0, s * 0.18, s * 0.062, s * 0.084, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (expression === 'tongue') {
      ctx.strokeStyle = '#EFE4D3';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, s * 0.12, s * 0.14, 0.15, Math.PI - 0.15);
      ctx.stroke();
      drawClayBall(ctx, s * 0.04, s * 0.25, s * 0.08, s * 0.1, '#E8767A', '#FFB1B4', '#A23E43', frameSeed + 22, { castShadow: true, wobble: 0.06 });
    } else {
      // Soft cream clay smile cord pressed onto muzzle
      ctx.strokeStyle = 'rgba(18, 11, 8, 0.4)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, s * 0.135, s * 0.14, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.strokeStyle = '#F5EBDC';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, s * 0.12, s * 0.14, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Handmade thick sculpted ivory clay "BAA!" plaque when hopping/bleating (ZERO cartoon black border!)
  if (onionGhostAlpha <= 0 && bleat > 0.05) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, bleat * 1.2);
    const bx = -s * 0.92;
    const by = -s * (0.98 + bleat * 0.18);
    // Beveled clay slab depth
    ctx.fillStyle = '#AD9B7E';
    ctx.beginPath();
    ctx.roundRect(bx - s * 0.44 + 2.5, by - s * 0.24 + 3.5, s * 0.88, s * 0.44, s * 0.22);
    ctx.fill();
    const plGrad = ctx.createLinearGradient(bx, by - s * 0.24, bx, by + s * 0.22);
    plGrad.addColorStop(0, '#FFFDF6');
    plGrad.addColorStop(1, '#E7DAC2');
    ctx.fillStyle = plGrad;
    ctx.beginPath();
    ctx.roundRect(bx - s * 0.44, by - s * 0.24, s * 0.88, s * 0.44, s * 0.22);
    ctx.fill();
    ctx.fillStyle = '#4A2E1A';
    ctx.font = `bold ${Math.round(s * 0.24)}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('BAA!', bx, by + 1);
    ctx.restore();
  }

  // Hover soft spotlight halo
  if (onionGhostAlpha <= 0 && hovered) {
    ctx.strokeStyle = 'rgba(255, 232, 168, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.ellipse(-s * 0.1, 0, s * 1.05, s * 0.78, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/** Draws the interactive hinged Stop-Motion Director Clapperboard */
function drawClapperboard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  panelOffsetX: number,
  openAmount: number,
  clapImpact: number,
  takeNumber: number,
  stopMotionFrame: number,
  hovered: boolean,
): void {
  const cx = w * CLAPPER_POS.nx + panelOffsetX * 0.72;
  const cy = h * CLAPPER_POS.ny;
  const bw = Math.min(w, h) * 0.125;
  const bh = bw * 0.74;
  const barH = bh * 0.23;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.06);

  // Cast shadow on stage floor
  ctx.fillStyle = 'rgba(18, 12, 8, 0.42)';
  ctx.beginPath();
  ctx.ellipse(4, bh * 0.56, bw * 0.56, bh * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Slate body
  ctx.fillStyle = '#202126';
  ctx.strokeStyle = hovered ? '#FAD87E' : '#EAE3D2';
  ctx.lineWidth = hovered ? 2.4 : 1.6;
  ctx.beginPath();
  ctx.roundRect(-bw * 0.5, -bh * 0.5 + barH, bw, bh - barH, 4);
  ctx.fill();
  ctx.stroke();

  // Chalk rule grid & crisp stop-motion production markings
  ctx.strokeStyle = 'rgba(244, 238, 224, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-bw * 0.44, -bh * 0.5 + barH + (bh - barH) * 0.45);
  ctx.lineTo(bw * 0.44, -bh * 0.5 + barH + (bh - barH) * 0.45);
  ctx.moveTo(0, -bh * 0.5 + barH + 2);
  ctx.lineTo(0, -bh * 0.5 + barH + (bh - barH) * 0.45);
  ctx.stroke();

  ctx.fillStyle = '#F7F1E2';
  ctx.font = `bold ${Math.max(8, Math.round(bw * 0.088))}px monospace`;
  ctx.textAlign = 'left';
  ctx.fillText('SC 16', -bw * 0.42, -bh * 0.5 + barH + (bh - barH) * 0.3);
  ctx.fillStyle = '#F7CA63';
  ctx.fillText(
    `TK ${takeNumber.toString().padStart(2, '0')}`,
    bw * 0.06,
    -bh * 0.5 + barH + (bh - barH) * 0.3,
  );
  ctx.fillStyle = '#D9D3C4';
  ctx.font = `${Math.max(7.5, Math.round(bw * 0.076))}px monospace`;
  ctx.fillText(
    `12FPS · F${(stopMotionFrame % 99).toString().padStart(2, '0')}`,
    -bw * 0.42,
    -bh * 0.5 + barH + (bh - barH) * 0.78,
  );

  // Lower fixed striped rail
  const drawStripedBar = (y: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(-bw * 0.5, y, bw, barH * 0.5);
    ctx.clip();
    ctx.fillStyle = '#F7F3E8';
    ctx.fillRect(-bw * 0.5, y, bw, barH * 0.5);
    ctx.fillStyle = '#1D1D22';
    const stripeW = bw * 0.16;
    for (let sx = -bw * 0.7; sx < bw * 0.7; sx += stripeW * 2) {
      ctx.beginPath();
      ctx.moveTo(sx, y + barH * 0.5);
      ctx.lineTo(sx + stripeW * 0.6, y);
      ctx.lineTo(sx + stripeW * 1.5, y);
      ctx.lineTo(sx + stripeW * 0.9, y + barH * 0.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  drawStripedBar(-bh * 0.5 + barH * 0.52);

  // Upper hinged clapstick arm rotating cleanly around left brass rivet
  ctx.save();
  ctx.translate(-bw * 0.5, -bh * 0.5 + barH * 0.52);
  ctx.rotate(-openAmount * 0.58);
  ctx.translate(bw * 0.5, -(-bh * 0.5 + barH * 0.52));
  drawStripedBar(-bh * 0.5);
  ctx.strokeStyle = '#18181C';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, barH * 0.5);
  ctx.restore();

  // Brass hinge bolt
  ctx.fillStyle = '#E5BE64';
  ctx.beginPath();
  ctx.arc(-bw * 0.44, -bh * 0.5 + barH * 0.55, 3, 0, Math.PI * 2);
  ctx.fill();

  // Crisp CLAP! radial comic burst sparks on snap impact
  if (clapImpact > 0.04) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, clapImpact * 1.2);
    ctx.strokeStyle = '#FFE48C';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const rad = bw * (0.28 + (1 - clapImpact) * 0.34);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.75;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * rad * 0.55, -bh * 0.48 + Math.sin(a) * rad * 0.55);
      ctx.lineTo(Math.cos(a) * rad, -bh * 0.48 + Math.sin(a) * rad);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFF0B2';
    ctx.font = `bold ${Math.round(bw * 0.14)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('CLAP!', bw * 0.08, -bh * 0.68 - (1 - clapImpact) * 10);
    ctx.restore();
  }

  ctx.restore();
}

/** Draws the clickable 35mm Stop-Motion Cine Camera on a wooden tripod (toggles Onion-Skin mode!) */
function drawStopMotionCamera(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  panelOffsetX: number,
  reelAngle: number,
  shutterFlash: number,
  onionSkinEnabled: boolean,
  hovered: boolean,
  frameSeed: number,
): void {
  const cx = w * CAMERA_POS.nx + panelOffsetX * 0.78;
  const cy = h * CAMERA_POS.ny;
  const s = Math.min(w, h) * 0.056;

  ctx.save();
  ctx.translate(cx, cy);

  // Wooden tripod legs extending to stage floor
  ctx.strokeStyle = '#6B482B';
  ctx.lineWidth = Math.max(3.2, s * 0.1);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, s * 0.42);
  ctx.lineTo(-s * 0.88, s * 2.55);
  ctx.moveTo(0, s * 0.42);
  ctx.lineTo(s * 0.12, s * 2.65);
  ctx.moveTo(0, s * 0.42);
  ctx.lineTo(s * 0.92, s * 2.48);
  ctx.stroke();

  // Brass tripod head collar
  ctx.fillStyle = '#C99F52';
  ctx.fillRect(-s * 0.28, s * 0.34, s * 0.56, s * 0.18);

  // Twin rotating 35mm Mickey-ear film magazines on top!
  for (const [rx, ry] of [
    [-s * 0.34, -s * 0.64],
    [s * 0.36, -s * 0.64],
  ]) {
    ctx.save();
    ctx.translate(rx, ry);
    ctx.fillStyle = '#2B2E36';
    ctx.strokeStyle = hovered ? '#F6D37C' : '#15161A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spinning brass reel spokes
    ctx.rotate(reelAngle);
    ctx.strokeStyle = '#D2B274';
    ctx.lineWidth = 2;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = '#E6C67D';
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Matte-black & gunmetal camera body
  ctx.fillStyle = '#24272F';
  ctx.strokeStyle = hovered ? '#FAD882' : '#4C5261';
  ctx.lineWidth = hovered ? 2.3 : 1.7;
  ctx.beginPath();
  ctx.roundRect(-s * 0.72, -s * 0.32, s * 1.44, s * 0.72, 6);
  ctx.fill();
  ctx.stroke();

  // Brass matte-box lens hood pointing left toward the Little Ghost & Sheep
  ctx.fillStyle = '#181A20';
  ctx.strokeStyle = '#C9A154';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-s * 0.72, -s * 0.16);
  ctx.lineTo(-s * 1.18, -s * 0.32);
  ctx.lineTo(-s * 1.18, s * 0.34);
  ctx.lineTo(-s * 0.72, s * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing cyan glass lens reflection
  ctx.fillStyle = 'rgba(130, 215, 255, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-s * 1.12, 0, s * 0.08, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Blinking red REC tally lamp (steady bright when recording/onion-skin active)
  const recOn = onionSkinEnabled || frameSeed % 6 < 4;
  ctx.save();
  if (recOn) {
    ctx.shadowColor = '#FF3B30';
    ctx.shadowBlur = 10;
  }
  ctx.fillStyle = recOn ? '#FF453A' : '#5E201E';
  ctx.beginPath();
  ctx.arc(-s * 0.44, -s * 0.12, s * 0.085, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Tiny side indicator plate showing 12FPS or ONION SKIN status
  ctx.fillStyle = onionSkinEnabled ? '#244A5C' : '#181B22';
  ctx.fillRect(-s * 0.22, -s * 0.12, s * 0.78, s * 0.34);
  ctx.fillStyle = onionSkinEnabled ? '#7EE8FF' : '#D8C7A2';
  ctx.font = `bold ${Math.max(7.5, Math.round(s * 0.16))}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(onionSkinEnabled ? 'ONION' : '35MM', s * 0.17, s * 0.06);

  // Warm conical exposure flash burst right out of the camera lens!
  if (shutterFlash > 0.02) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.85, shutterFlash * 0.9);
    const fGrad = ctx.createRadialGradient(-s * 1.2, 0, 4, -s * 2.4, 0, s * 4.5);
    fGrad.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
    fGrad.addColorStop(0.4, 'rgba(255, 236, 178, 0.42)');
    fGrad.addColorStop(1, 'rgba(255, 224, 140, 0)');
    ctx.fillStyle = fGrad;
    ctx.beginPath();
    ctx.moveTo(-s * 1.18, -s * 0.26);
    ctx.lineTo(-s * 6.2, -s * 2.9);
    ctx.lineTo(-s * 6.2, s * 2.9);
    ctx.lineTo(-s * 1.18, s * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

/** Draws a user-pinched handmade miniature clay prop stuck onto the diorama */
function drawPinchedClayProp(
  ctx: CanvasRenderingContext2D,
  prop: PinchedClayProp,
  w: number,
  h: number,
  panelOffsetX: number,
  nowMs: number,
  frameSeed: number,
  contactDeform?: ClayDeformFeedback,
  surfaceLight?: ClaySurfaceLightSample,
  lightRig?: ClayLightRig,
): void {
  const px = prop.nx * w + panelOffsetX * 0.65;
  const py = prop.ny * h;
  const swatch = CLAY_COLOR_SWATCHES[prop.colorIndex] ?? CLAY_COLOR_SWATCHES[0];
  const age = Math.max(0, nowMs - prop.createdAtMs);
  const pop =
    age < PROP_POP_MS
      ? 1 + Math.sin((age / PROP_POP_MS) * Math.PI * 1.5) * 0.28 * (1 - age / PROP_POP_MS)
      : 1;
  const r = Math.min(w, h) * 0.019 * prop.scale * pop;

  ctx.save();
  ctx.translate(px, py);
  if (contactDeform && contactDeform.contactStrength > 0.01) {
    ctx.transform(contactDeform.squishX, 0, contactDeform.leanX, contactDeform.squishY, 0, 0);
  }
  ctx.rotate(prop.rotation);

  // Soft cast shadow behind stuck clay piece
  ctx.fillStyle = 'rgba(26, 16, 10, 0.26)';
  ctx.beginPath();
  ctx.ellipse(2, r * 0.65, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();

  if (prop.kind === 'mushroom') {
    // Lumpy sculpted cream clay stalk + chunky toadstool cap with raised 3D cream clay dots!
    drawClayBall(ctx, 0, r * 0.22, r * 0.44, r * 0.56, '#F1E6CE', '#FFFDF5', '#A89575', frameSeed + prop.id, { castShadow: true, wobble: 0.08 });
    drawClayBall(ctx, 0, -r * 0.28, r * 0.94, r * 0.58, swatch.base, swatch.highlight, swatch.shadow, frameSeed + prop.id + 3, { castShadow: true, wobble: 0.09 });
    for (const [dx, dy, dr] of [
      [-r * 0.38, -r * 0.34, r * 0.18],
      [r * 0.24, -r * 0.44, r * 0.2],
      [r * 0.42, -r * 0.16, r * 0.14],
    ]) {
      drawClayBall(ctx, dx, dy, dr, dr * 0.86, '#FAF1DD', '#FFFFFF', '#BEB098', frameSeed + prop.id + 7, { castShadow: true, wobble: 0.06 });
    }
  } else if (prop.kind === 'flower') {
    for (let p = 0; p < 5; p++) {
      const a = (p * Math.PI * 2) / 5;
      drawClayBall(
        ctx,
        Math.cos(a) * r * 0.56,
        Math.sin(a) * r * 0.56,
        r * 0.42,
        r * 0.42,
        swatch.base,
        swatch.highlight,
        swatch.shadow,
        frameSeed + p * 3,
        { castShadow: true, wobble: 0.09 },
      );
    }
    drawClayBall(ctx, 0, 0, r * 0.36, r * 0.36, '#F5CB54', '#FFF2A6', '#AE7B1E', frameSeed, { castShadow: true, wobble: 0.07 });
  } else if (prop.kind === 'star') {
    drawSculptedClayStar(ctx, 0, 0, r * 1.06, swatch.base, swatch.highlight, swatch.shadow, frameSeed + prop.id);
  } else if (prop.kind === 'spiral') {
    // Hand-rolled 3D clay coil snail shell
    ctx.strokeStyle = swatch.shadow;
    ctx.lineWidth = r * 0.48;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 4.2; a += 0.25) {
      const rad = (a / (Math.PI * 4.2)) * r * 0.88;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.strokeStyle = swatch.base;
    ctx.lineWidth = r * 0.34;
    ctx.stroke();
    ctx.strokeStyle = swatch.highlight;
    ctx.lineWidth = r * 0.12;
    ctx.stroke();
  } else {
    // Seamless plump pinched clay heart with 3D shading + thumb dent
    const hGrad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.1, 0, r * 0.1, r * 1.15);
    hGrad.addColorStop(0, swatch.highlight);
    hGrad.addColorStop(0.55, swatch.base);
    hGrad.addColorStop(1, swatch.shadow);
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(0, r * 0.84);
    ctx.bezierCurveTo(-r * 0.98, r * 0.3, -r * 0.96, -r * 0.56, -r * 0.42, -r * 0.62);
    ctx.bezierCurveTo(-r * 0.14, -r * 0.65, 0, -r * 0.36, 0, -r * 0.24);
    ctx.bezierCurveTo(0, -r * 0.36, r * 0.14, -r * 0.65, r * 0.42, -r * 0.62);
    ctx.bezierCurveTo(r * 0.96, -r * 0.56, r * 0.98, r * 0.3, 0, r * 0.84);
    ctx.closePath();
    ctx.fill();
    drawThumbprintWhorl(ctx, -r * 0.18, -r * 0.08, r * 0.34, frameSeed + prop.id, 0.2);
  }

  drawClayContactIndent(ctx, 0, 0, r * 0.86, r * 0.78, contactDeform);
  if (surfaceLight && lightRig) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.02, 0, Math.PI * 2);
    ctx.clip();
    drawClaySurfaceMicroLighting(ctx, 0, 0, r * 0.96, r * 0.9, surfaceLight, lightRig, 0.85);
    ctx.restore();
  }
  ctx.restore();
}

/** Draws the overhead aluminum lighting truss, twin clickable fresnel spotlights, and volumetric gel cones */
function drawOverheadStudioLighting(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  panelOffsetX: number,
  theme: LightingTheme,
  hoveredSpotlight: boolean,
  animatorHandPeek: number,
): void {
  const trussY = h * 0.068;

  // 1. Volumetric theater spotlight cones cast downward onto the miniature set
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const spotLX = w * SPOTLIGHT_LEFT_POS.nx + panelOffsetX * 0.45;
  const spotLY = h * SPOTLIGHT_LEFT_POS.ny;
  const spotRX = w * SPOTLIGHT_RIGHT_POS.nx + panelOffsetX * 0.45;
  const spotRY = h * SPOTLIGHT_RIGHT_POS.ny;

  const drawBeam = (sx: number, sy: number, tx: number, spread: number, col: string) => {
    const grad = ctx.createLinearGradient(sx, sy, tx, h * 0.86);
    grad.addColorStop(0, col);
    grad.addColorStop(0.75, col.replace(/0\.\d+\)$/, '0.05)'));
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy + 12);
    ctx.lineTo(sx + 12, sy + 12);
    ctx.lineTo(tx + spread, h * 0.88);
    ctx.lineTo(tx - spread, h * 0.88);
    ctx.closePath();
    ctx.fill();
  };

  drawBeam(spotLX, spotLY, w * 0.46 + panelOffsetX * 0.55, w * 0.25, theme.beamLeft);
  drawBeam(spotRX, spotRY, w * 0.56 + panelOffsetX * 0.55, w * 0.24, theme.beamRight);
  ctx.restore();

  // 2. Classic Stop-Motion Behind-the-Scenes Easter Egg: White Cotton Animator Glove peeking down from top truss!
  if (animatorHandPeek > 0.02) {
    ctx.save();
    const handX = w * 0.48 + panelOffsetX * 0.5;
    const handY = h * (-0.02 + animatorHandPeek * 0.165);
    const s = Math.min(w, h) / 900;
    ctx.translate(handX, handY);
    ctx.rotate(0.16);
    ctx.scale(s, s);

    // Charcoal studio sweater sleeve + ribbed cuff reaching from above the frame
    ctx.fillStyle = '#2B303B';
    ctx.strokeStyle = '#181B22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-24, -125, 48, 72, 6);
    ctx.fill();
    ctx.stroke();
    // Ribbed cuff texture lines
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.4;
    for (let cx = -16; cx <= 16; cx += 8) {
      ctx.beginPath();
      ctx.moveTo(cx, -68);
      ctx.lineTo(cx, -54);
      ctx.stroke();
    }

    // White cotton stop-motion archival glove (wrist + palm + thumb + 4 sculpted fingers)
    const gloveGrad = ctx.createLinearGradient(-28, -50, 32, 34);
    gloveGrad.addColorStop(0, '#FCF8EE');
    gloveGrad.addColorStop(0.65, '#ECE4D3');
    gloveGrad.addColorStop(1, '#CFC5B1');
    ctx.fillStyle = gloveGrad;
    ctx.strokeStyle = '#3B342C';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Glove cuff flare & palm
    ctx.beginPath();
    ctx.moveTo(-21, -55);
    ctx.lineTo(21, -55);
    ctx.quadraticCurveTo(25, -36, 23, -16);
    // Outstretched thumb on the right side
    ctx.quadraticCurveTo(36, -12, 41, 2);
    ctx.quadraticCurveTo(43, 12, 34, 14);
    ctx.quadraticCurveTo(26, 13, 20, 3);
    // Right palm edge down to index base
    ctx.lineTo(18, 12);
    // Left palm edge back up to wrist
    ctx.lineTo(-22, 10);
    ctx.quadraticCurveTo(-25, -24, -21, -55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Four distinct gloved fingers reaching playfully down (pinky, ring, middle, pointing index)
    const fingers: Array<{ x: number; y: number; len: number; w: number; ang: number }> = [
      { x: -18, y: 6, len: 24, w: 5.4, ang: 0.16 }, // pinky
      { x: -7, y: 8, len: 31, w: 5.8, ang: 0.06 },  // ring
      { x: 5, y: 9, len: 34, w: 6.0, ang: -0.02 },  // middle
      { x: 16, y: 8, len: 39, w: 5.9, ang: -0.14 }, // pointing index reaching toward ghost
    ];
    for (const f of fingers) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.ang);
      ctx.fillStyle = gloveGrad;
      ctx.beginPath();
      ctx.roundRect(-f.w, -4, f.w * 2, f.len, f.w);
      ctx.fill();
      ctx.stroke();
      // Subtle knuckle fold crease
      ctx.strokeStyle = 'rgba(72, 62, 50, 0.34)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-f.w * 0.55, f.len * 0.42);
      ctx.lineTo(f.w * 0.55, f.len * 0.42);
      ctx.stroke();
      ctx.restore();
    }

    // Classic 3 stitched dress/cotton glove darts on the back of the hand
    ctx.strokeStyle = 'rgba(85, 74, 62, 0.38)';
    ctx.lineWidth = 1.4;
    for (const [xTop, xBot] of [
      [-10, -13],
      [0, 0],
      [10, 12],
    ]) {
      ctx.beginPath();
      ctx.moveTo(xTop, -38);
      ctx.lineTo(xBot, -10);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Overhead steel studio lighting truss bar
  ctx.save();
  ctx.fillStyle = '#1E2026';
  ctx.fillRect(0, 0, w, trussY);
  ctx.strokeStyle = '#535866';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(0, trussY - 12);
  ctx.lineTo(w, trussY - 12);
  ctx.moveTo(0, trussY);
  ctx.lineTo(w, trussY);
  for (let x = 0; x < w; x += 36) {
    ctx.moveTo(x, trussY - 12);
    ctx.lineTo(x + 18, trussY);
    ctx.lineTo(x + 36, trussY - 12);
  }
  ctx.stroke();

  // 4. Twin clickable Fresnel studio lamps with barn-doors
  const drawLamp = (lx: number, ly: number, aimAngle: number, bulbCol: string) => {
    ctx.save();
    ctx.translate(lx, ly);
    // Mounting yoke bracket
    ctx.strokeStyle = hoveredSpotlight ? '#FAD67A' : '#7E8494';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -ly + trussY - 4);
    ctx.lineTo(0, -8);
    ctx.stroke();

    ctx.rotate(aimAngle);
    // Lamp housing
    ctx.fillStyle = '#262932';
    ctx.strokeStyle = hoveredSpotlight ? '#F8D47C' : '#5D6373';
    ctx.lineWidth = hoveredSpotlight ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.roundRect(-18, -14, 36, 26, 5);
    ctx.fill();
    ctx.stroke();

    // Barn-door flaps
    ctx.fillStyle = '#1B1D24';
    ctx.beginPath();
    ctx.moveTo(-16, 12);
    ctx.lineTo(-27, 25);
    ctx.lineTo(-10, 14);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, 12);
    ctx.lineTo(27, 25);
    ctx.lineTo(10, 14);
    ctx.closePath();
    ctx.fill();

    // Glowing Fresnel lens glass
    ctx.save();
    ctx.shadowColor = bulbCol;
    ctx.shadowBlur = 14;
    ctx.fillStyle = bulbCol;
    ctx.beginPath();
    ctx.ellipse(0, 12, 13, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  };

  drawLamp(spotLX, spotLY, -0.34, '#FFE7A0');
  drawLamp(spotRX, spotRY, 0.34, '#D9F0FF');
  ctx.restore();
}

/** Draws lush crimson velvet proscenium curtains + braided gold tie-backs framing the miniature theater */
function drawVelvetProsceniumCurtains(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const curtainW = Math.min(w * 0.115, 148);

  const drawSideCurtain = (isRight: boolean) => {
    ctx.save();
    const xEdge = isRight ? w : 0;
    const dir = isRight ? -1 : 1;

    const grad = ctx.createLinearGradient(xEdge, 0, xEdge + dir * curtainW, 0);
    grad.addColorStop(0, '#4E111B');
    grad.addColorStop(0.35, '#8A202E');
    grad.addColorStop(0.62, '#621420');
    grad.addColorStop(0.84, '#9B2838');
    grad.addColorStop(1, '#58111B');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(xEdge, 0);
    ctx.lineTo(xEdge + dir * curtainW * 1.02, 0);
    // Graceful theatrical cinched waist curve at 56% height
    ctx.bezierCurveTo(
      xEdge + dir * curtainW * 0.94,
      h * 0.28,
      xEdge + dir * curtainW * 0.52,
      h * 0.48,
      xEdge + dir * curtainW * 0.58,
      h * 0.58,
    );
    ctx.bezierCurveTo(
      xEdge + dir * curtainW * 0.72,
      h * 0.74,
      xEdge + dir * curtainW * 0.86,
      h * 0.88,
      xEdge + dir * curtainW * 0.78,
      h,
    );
    ctx.lineTo(xEdge, h);
    ctx.closePath();
    ctx.fill();

    // Soft velvet drapery fold shadow lines
    ctx.strokeStyle = 'rgba(34, 6, 10, 0.38)';
    ctx.lineWidth = 3;
    for (let f = 1; f <= 3; f++) {
      const fx = xEdge + dir * curtainW * (0.22 * f);
      ctx.beginPath();
      ctx.moveTo(fx, 0);
      ctx.quadraticCurveTo(xEdge + dir * curtainW * (0.14 * f + 0.1), h * 0.56, fx * 0.92 + xEdge * 0.08, h);
      ctx.stroke();
    }

    // Braided gold tie-back cord + hanging tassel at waist
    const tieY = h * 0.57;
    ctx.strokeStyle = '#E0B454';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(xEdge, tieY - 12);
    ctx.quadraticCurveTo(xEdge + dir * curtainW * 0.44, tieY + 6, xEdge + dir * curtainW * 0.59, tieY);
    ctx.stroke();

    // Gold tassel knot
    const tx = xEdge + dir * curtainW * 0.57;
    ctx.fillStyle = '#F2CA6B';
    ctx.beginPath();
    ctx.arc(tx, tieY + 2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(tx - 4, tieY + 7);
    ctx.lineTo(tx + 4, tieY + 7);
    ctx.lineTo(tx + 6.5, tieY + 25);
    ctx.lineTo(tx - 6.5, tieY + 25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSideCurtain(false);
  drawSideCurtain(true);

  // Scalloped top crimson velvet pelmet valance with gold fringe trim
  ctx.save();
  const scallops = 9;
  const sw = w / scallops;
  const pelmetY = h * 0.055;
  ctx.fillStyle = '#7C1A28';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, pelmetY);
  for (let i = scallops - 1; i >= 0; i--) {
    ctx.quadraticCurveTo(i * sw + sw * 0.5, pelmetY + 24, i * sw, pelmetY);
  }
  ctx.closePath();
  ctx.fill();

  // Gold bullion fringe border along scallops
  ctx.strokeStyle = '#DFB353';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, pelmetY);
  for (let i = 0; i < scallops; i++) {
    ctx.quadraticCurveTo(i * sw + sw * 0.5, pelmetY + 24, (i + 1) * sw, pelmetY);
  }
  ctx.stroke();
  ctx.restore();
}

/** Draws a jaunty hand-pinched crimson plasticine beret with cast head shadow & sculpted stem nub */
function drawClayGhostBeret(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  r: number,
  scaleY: number,
  progress: number,
  frameSeed: number,
): void {
  if (progress <= 0.02) return;
  ctx.save();
  const dropY = (1 - progress) * -r * 0.85;
  ctx.translate(gx + r * 0.07, gy - r * 1.02 * scaleY + dropY);
  ctx.rotate(0.14);
  ctx.scale(progress, progress);

  // Soft contact AO shadow cast by beret brim onto the cream plasticine ghost's head
  ctx.fillStyle = 'rgba(72, 34, 24, 0.34)';
  ctx.beginPath();
  ctx.ellipse(r * 0.02, r * 0.14, r * 0.58, r * 0.16, 0, 0, Math.PI * 2);
  ctx.fill();

  // Plump lumpy hand-pinched crimson plasticine beret dome (ZERO black ink outline!)
  drawClayBall(ctx, 0, -r * 0.04, r * 0.64, r * 0.28, '#CC3E36', '#F48274', '#741C19', frameSeed + 19, {
    wobble: 0.078,
    rimColor: 'rgba(195, 224, 248, 0.28)',
  });

  // Little pinched crimson clay stem nub sitting in a tiny dimple on top of beret
  ctx.fillStyle = 'rgba(64, 14, 12, 0.38)';
  ctx.beginPath();
  ctx.ellipse(r * 0.02, -r * 0.24, r * 0.11, r * 0.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8F2420';
  ctx.lineWidth = Math.max(3.4, r * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.24);
  ctx.quadraticCurveTo(r * 0.08, -r * 0.44, r * 0.18, -r * 0.38);
  ctx.stroke();
  ctx.strokeStyle = '#E86E62';
  ctx.lineWidth = Math.max(1.4, r * 0.036);
  ctx.beginPath();
  ctx.moveTo(-r * 0.01, -r * 0.26);
  ctx.quadraticCurveTo(r * 0.06, -r * 0.43, r * 0.15, -r * 0.39);
  ctx.stroke();
  ctx.restore();
}

export function createClaymationScene(): SceneModule {
  let grainPattern: CanvasPattern | null = null;

  return {
    era,
    init() {
      grainPattern = null;
    },
    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, claymationInteraction } =
        renderCtx;
      const nowMs = claymationInteraction?.nowMs ?? 0;
      const state = claymationInteraction?.state;

      const choreo = evaluateClaymationChoreography(eraLocalTime);
      const boosts = evaluateClaymationBoosts(state, nowMs);
      const lightingMode = state?.lightingMode ?? 'warm';
      const theme = LIGHTING_THEMES[lightingMode];
      const frameSeed = choreo.stopMotionFrame;

      // Evaluate interactive ghost drag/spring-back offset + real-time soft clay contact deformation + dynamic micro-lighting & occlusion!
      const ghostOffset = evaluateClayGhostOffset(state, nowMs);
      const effGhostNx = ghost.screenX + ghostOffset.offsetX;
      const effGhostNy = ghost.screenY + ghostOffset.offsetY;
      const panelOffsetNormX = panelOffsetX / Math.max(1, w);
      const contacts = evaluateGhostClayContacts(
        effGhostNx,
        effGhostNy,
        state?.props ?? [],
        panelOffsetNormX,
      );
      const sceneLight = evaluateClaySceneLighting(
        effGhostNx,
        effGhostNy,
        lightingMode,
        state?.props ?? [],
        panelOffsetNormX,
      );

      // 1. Hand-painted miniature hillside cottage diorama backdrop (with live cloud/cottage deformation + dynamic lighting & ghost occlusion!)
      drawMiniatureBackdrop(ctx, w, h, theme, frameSeed, panelOffsetX, contacts, sceneLight, effGhostNx);

      // 2. Clickable dangling brass-wire yellow clay crescent moon (swings, squishes & catches studio light/occlusion!)
      drawDanglingMoon(
        ctx,
        w,
        h,
        panelOffsetX,
        choreo.moonAmbientSwing + boosts.moonPendulumRad + contacts.moon.pushSwingRad,
        theme,
        state?.hoveredTarget === 'moon',
        frameSeed,
        contacts.moon,
        sceneLight.moon,
        sceneLight.rig,
      );

      // 3. Drilled wooden stop-motion pegboard stage deck + footlights + tools
      drawStopMotionStageFloor(ctx, w, h, panelOffsetX);

      // 4. User-pinched miniature clay props stuck onto the diorama (squish, dent & receive ghost occlusion shadows!)
      if (state && state.props.length > 0) {
        for (const prop of state.props) {
          drawPinchedClayProp(
            ctx,
            prop,
            w,
            h,
            panelOffsetX,
            nowMs,
            frameSeed,
            contacts.props[prop.id],
            sceneLight.props[prop.id],
            sceneLight.rig,
          );
        }
      }

      // 5. Interactive wooden sculpting turntable + stretchable clay figurine (combines user drag + ghost touch + dynamic micro-lighting!)
      const sculptureKind = SCULPTURE_CYCLE[state?.sculptureIndex ?? 0] ?? 'mini-ghost';
      drawSculptingTurntable(
        ctx,
        w,
        h,
        panelOffsetX,
        sculptureKind,
        state?.activeColorIndex ?? 0,
        boosts.sculptStretchX,
        boosts.sculptStretchY,
        boosts.sculptWobble,
        state?.hoveredTarget === 'turntable',
        Boolean(state?.draggingSculpture),
        frameSeed,
        contacts.turntable,
        sceneLight.turntable,
        sceneLight.rig,
      );

      // 6. Woolly Plasticine Clay Sheep Puppet (with optional Onion-Skin trails + squishy ghost contact + live surface occlusion!)
      const totalSheepHop = Math.min(1.25, choreo.sheepHop + boosts.sheepHopBoost);
      const totalSheepBleat = Math.min(
        1,
        Math.max(choreo.sheepBleat, boosts.sheepBleatBoost, contacts.sheep.contactStrength * 0.85),
      );
      const sheepExpr: ClaySheepExpression =
        SHEEP_EXPRESSION_CYCLE[state?.sheepExpressionIndex ?? 0] ?? 'smile';

      if (state?.onionSkinEnabled) {
        // Authentic stop-motion animator cyan previous-frame & magenta next-frame onion skins!
        drawClaySheepPuppet(
          ctx,
          w,
          h,
          panelOffsetX - 18,
          Math.max(0, totalSheepHop - 0.16),
          0,
          sheepExpr,
          false,
          frameSeed - 1,
          0.26,
          '#4AD8F5',
          contacts.sheep,
        );
        drawClaySheepPuppet(
          ctx,
          w,
          h,
          panelOffsetX + 16,
          totalSheepHop + 0.12,
          0,
          sheepExpr,
          false,
          frameSeed + 1,
          0.22,
          '#F274B8',
          contacts.sheep,
        );
      }

      drawClaySheepPuppet(
        ctx,
        w,
        h,
        panelOffsetX,
        totalSheepHop,
        totalSheepBleat,
        sheepExpr,
        state?.hoveredTarget === 'sheep',
        frameSeed,
        0,
        '',
        contacts.sheep,
        sceneLight.sheep,
        sceneLight.rig,
      );

      // 7. Plasticine Little Ghost (with 12fps clay boil, Bar-2 squash-stretch, interactive drag-to-squish, reciprocal recoil, dynamic lighting, and clay beret!)
      const gx = effGhostNx * w;
      const gy = effGhostNy * h;
      const ghostR = Math.min(w, h) * 0.068;
      const recoil = contacts.ghostRecoil;
      const effScaleX = ghost.scaleX * choreo.ghostSquashX * recoil.squashX;
      const effScaleY = ghost.scaleY * choreo.ghostSquashY * recoil.squashY;

      // Dual-Fresnel theatrical cross-shadows + soft contact shadow projected onto the wooden pegboard stage floor!
      const fs = sceneLight.ghostFloorShadow;
      const floorY = h * 0.725;
      const baseShadowRx = ghostR * 0.94 * choreo.ghostSquashX * recoil.squashX;
      const baseShadowRy = ghostR * 0.22 * fs.heightScale;

      ctx.save();
      // Primary cast shadow projected away from the left warm Fresnel lamp
      const keyShX = gx + fs.keyOffsetX * w;
      const keyShRx = baseShadowRx * fs.keyScaleX;
      const keyShGrad = ctx.createRadialGradient(keyShX, floorY, baseShadowRy * 0.25, keyShX, floorY, keyShRx);
      keyShGrad.addColorStop(0, `rgba(22, 12, 7, ${fs.keyAlpha.toFixed(3)})`);
      keyShGrad.addColorStop(0.65, `rgba(22, 12, 7, ${(fs.keyAlpha * 0.45).toFixed(3)})`);
      keyShGrad.addColorStop(1, 'rgba(22, 12, 7, 0)');
      ctx.fillStyle = keyShGrad;
      ctx.beginPath();
      ctx.ellipse(keyShX, floorY, keyShRx, baseShadowRy * 1.15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Secondary softer cross-shadow projected away from the right cool Fresnel lamp
      const fillShX = gx + fs.fillOffsetX * w;
      const fillShRx = baseShadowRx * fs.fillScaleX;
      const fillShGrad = ctx.createRadialGradient(fillShX, floorY, baseShadowRy * 0.2, fillShX, floorY, fillShRx);
      fillShGrad.addColorStop(0, `rgba(18, 12, 10, ${fs.fillAlpha.toFixed(3)})`);
      fillShGrad.addColorStop(0.65, `rgba(18, 12, 10, ${(fs.fillAlpha * 0.42).toFixed(3)})`);
      fillShGrad.addColorStop(1, 'rgba(18, 12, 10, 0)');
      ctx.fillStyle = fillShGrad;
      ctx.beginPath();
      ctx.ellipse(fillShX, floorY, fillShRx, baseShadowRy * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tighter ambient occlusion core directly underneath the ghost
      ctx.fillStyle = `rgba(24, 14, 8, ${(0.22 * fs.heightScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(gx, floorY, baseShadowRx * 0.62 * fs.heightScale, baseShadowRy * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle feathered volumetric shadow shafts strictly behind the Little Ghost connecting its silhouette to the dual floor shadows
      const drawBehindBeamShadow = (targetX: number, targetRx: number, peakAlpha: number) => {
        if (peakAlpha < 0.008) return;
        const topY = gy + ghostR * 0.22;
        if (floorY <= topY + 6) return;
        ctx.save();
        ctx.globalAlpha = Math.min(0.45, peakAlpha * 1.9);
        const shaftGrad = ctx.createLinearGradient(gx, topY, targetX, floorY);
        shaftGrad.addColorStop(0, 'rgba(20, 12, 8, 0)');
        shaftGrad.addColorStop(0.28, sceneLight.rig.shadowTint);
        shaftGrad.addColorStop(0.82, sceneLight.rig.shadowTint);
        shaftGrad.addColorStop(1, 'rgba(20, 12, 8, 0)');
        ctx.fillStyle = shaftGrad;
        ctx.beginPath();
        ctx.moveTo(gx - ghostR * 0.62, topY);
        ctx.lineTo(gx + ghostR * 0.62, topY);
        ctx.lineTo(targetX + targetRx * 0.72, floorY);
        ctx.lineTo(targetX - targetRx * 0.72, floorY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      };
      drawBehindBeamShadow(keyShX, keyShRx, 0.085 * sceneLight.rig.shadowStrength * fs.heightScale);
      drawBehindBeamShadow(fillShX, fillShRx, 0.048 * sceneLight.rig.shadowStrength * fs.heightScale);
      ctx.restore();

      if (state?.onionSkinEnabled) {
        // Translucent cyan (prev frame) and rose (next frame) onion-skin silhouettes
        for (const [dx, dy, tint] of [
          [-26, -5, 'rgba(72, 222, 255, 0.28)'],
          [24, 4, 'rgba(255, 118, 186, 0.24)'],
        ] as const) {
          ctx.save();
          ctx.translate(gx + dx, gy + dy);
          ctx.scale(effScaleX, effScaleY);
          ctx.fillStyle = tint;
          ctx.beginPath();
          ctx.arc(0, -ghostR * 0.12, ghostR * 0.85, Math.PI, 0);
          ctx.lineTo(ghostR * 0.85, ghostR * 0.78);
          ctx.lineTo(-ghostR * 0.85, ghostR * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      const clayGhostState: GhostState = {
        ...ghost,
        scaleX: effScaleX,
        scaleY: effScaleY,
        // Quantize floatPhase to 12fps stop-motion steps so the clay-boil thumbprints tick crisply!
        floatPhase: Math.floor(eraLocalTime * 12) * 0.45,
        expression:
          recoil.touchingAny || state?.draggingGhost
            ? 'delighted'
            : choreo.ghostBeretProgress > 0.25
              ? 'mischievous'
              : choreo.clapImpact > 0.2
                ? 'delighted'
                : ghost.expression,
      };

      ctx.save();
      ctx.translate(gx, gy);
      if (Math.abs(recoil.leanX) > 0.005) {
        ctx.transform(1, 0, recoil.leanX, 1, 0, 0);
      }
      ctx.translate(-gx, -gy);

      drawStyledGhost(ctx, gx, gy, clayGhostState, {
        style: 'claymation',
        radius: ghostR,
        time: Math.floor(eraLocalTime * 12) / 12,
      });

      // Dynamic studio-gel micro keylight & rim-light response on the Little Ghost as it moves beneath the twin lamps
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(effScaleX, effScaleY);
      const gl = sceneLight.ghostSelfLight;
      const gKeyX = gl.keyDirX * ghostR * 0.44;
      const gKeyY = gl.keyDirY * ghostR * 0.48 - ghostR * 0.1;
      const gSheen = ctx.createRadialGradient(gKeyX, gKeyY, 0, gKeyX, gKeyY, ghostR * 0.88);
      gSheen.addColorStop(0, sceneLight.rig.keyColor);
      gSheen.addColorStop(1, 'rgba(255, 250, 236, 0)');
      ctx.globalAlpha = 0.22 + gl.warmBias * 0.12;
      ctx.fillStyle = gSheen;
      ctx.beginPath();
      ctx.ellipse(0, -ghostR * 0.04, ghostR * 0.84, ghostR * 0.88, 0, 0, Math.PI * 2);
      ctx.fill();

      const gFillAngle = Math.atan2(gl.fillDirY, gl.fillDirX);
      ctx.globalAlpha = 0.26 + (1 - gl.warmBias) * 0.16;
      ctx.strokeStyle = sceneLight.rig.fillColor;
      ctx.lineWidth = ghostR * 0.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -ghostR * 0.08, ghostR * 0.8, gFillAngle - 0.56, gFillAngle + 0.56);
      ctx.stroke();
      ctx.restore();

      // Jaunty sculpted crimson plasticine beret perched on the ghost during Bar 2
      drawClayGhostBeret(ctx, gx, gy, ghostR, clayGhostState.scaleY, choreo.ghostBeretProgress, frameSeed);
      ctx.restore();

      // Subtle soft-clay contact squeeze seam & elastic ripple at the exact ghost-to-clay touch point
      if (recoil.touchingAny && recoil.contactPointNorm) {
        const cpx = recoil.contactPointNorm.nx * w;
        const cpy = recoil.contactPointNorm.ny * h;
        const csRad = ghostR * (0.34 + recoil.maxStrength * 0.3);
        const touchAngle = Math.atan2(recoil.indentDirY, recoil.indentDirX);
        ctx.save();
        ctx.translate(cpx, cpy);
        ctx.rotate(touchAngle);
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(255, 248, 224, ${Math.min(0.62, recoil.maxStrength * 0.65)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, csRad, -0.78, 0.78);
        ctx.stroke();
        ctx.strokeStyle = `rgba(62, 34, 18, ${Math.min(0.32, recoil.maxStrength * 0.34)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-2.2, 0, csRad * 0.82, -0.68, 0.68);
        ctx.stroke();
        ctx.restore();
      }

      // Subtle dashed interactive grab halo when hovering or actively dragging the Little Ghost
      if (state?.hoveredTarget === 'ghost' || state?.draggingGhost) {
        ctx.save();
        ctx.strokeStyle = state?.draggingGhost
          ? 'rgba(255, 224, 130, 0.85)'
          : 'rgba(255, 236, 178, 0.58)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(gx, gy - ghostR * 0.04, ghostR * 1.15, ghostR * 1.15, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 8. Foreground interactive clay color palette, director clapperboard, and 35mm stop-motion cine camera
      drawClayPalette(
        ctx,
        w,
        h,
        panelOffsetX,
        state?.activeColorIndex ?? 0,
        state?.hoveredSwatchIndex ?? null,
        state?.hoveredTarget === 'palette',
        frameSeed,
      );

      const effectiveClapperOpen =
        boosts.clapArmClosed > 0.01
          ? (1 - boosts.clapArmClosed) * 0.65
          : choreo.clapperOpen;
      const effectiveClapImpact = Math.max(choreo.clapImpact, boosts.clapBurst);
      drawClapperboard(
        ctx,
        w,
        h,
        panelOffsetX,
        effectiveClapperOpen,
        effectiveClapImpact,
        state?.takeNumber ?? 1,
        frameSeed,
        state?.hoveredTarget === 'clapperboard',
      );

      const totalShutterFlash = Math.min(1, Math.max(choreo.shutterFlash, boosts.shutterFlash));
      drawStopMotionCamera(
        ctx,
        w,
        h,
        panelOffsetX,
        choreo.cameraReelAngle + boosts.cameraSpinBoost,
        totalShutterFlash,
        Boolean(state?.onionSkinEnabled),
        state?.hoveredTarget === 'camera',
        frameSeed,
      );

      // 9. Overhead lighting truss, fresnel studio lamps, gel beams, and animator hand Easter egg
      drawOverheadStudioLighting(
        ctx,
        w,
        h,
        panelOffsetX,
        theme,
        state?.hoveredTarget === 'spotlight',
        choreo.animatorHandPeek,
      );

      // 10. Plush crimson velvet proscenium curtains framing left/right/top edges
      drawVelvetProsceniumCurtains(ctx, w, h);

      // 11. Subtle ambient studio gel wash & procedural tactile plasticine micro-grain
      ctx.save();
      ctx.fillStyle = theme.ambientWash;
      ctx.fillRect(0, 0, w, h);

      if (!grainPattern) {
        grainPattern = ctx.createPattern(getMediumGrainTile('claymation'), 'repeat');
      }
      if (grainPattern) {
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = grainPattern;
        ctx.fillRect(0, 0, w, h);
      }
      ctx.restore();

      // 12. Warm 35mm stop-motion shutter exposure flash pulse across the frame
      if (totalShutterFlash > 0.02) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 248, 224, ${totalShutterFlash * 0.22})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }

      // 13. Vintage corner studio vignette
      const vig = ctx.createRadialGradient(
        w * 0.5,
        h * 0.48,
        Math.min(w, h) * 0.34,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72,
      );
      vig.addColorStop(0, 'rgba(18, 10, 6, 0)');
      vig.addColorStop(1, 'rgba(18, 10, 6, 0.38)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      // 14. Top-left archival Era Stamp Card
      drawEraStampCard(ctx, era, w, h);
    },
    dispose() {
      grainPattern = null;
    },
  };
}
