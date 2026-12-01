import * as THREE from 'three';
import { ERAS } from '../timeline/eras';
import { clamp, lerp } from '../timeline/timeline';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { drawEraStampCard } from './eraPlateRenderer';
import {
  evaluateOscilloscopeChoreography,
  evaluateOscilloscopeGhostX,
} from './stage3Choreography';
import {
  computeOscilloscopeLayout,
  createInitialOscilloscopeState,
  evaluateOscilloscopeTransients,
  LISSAJOUS_RATIO_PRESETS,
  VOLTS_GAIN_PRESETS,
  type OscilloscopeJewelLamp,
  type OscilloscopeKnob,
  type OscilloscopeWaveMod,
} from './oscilloscopeInteraction';
import type { SceneModule, SceneRenderContext, WebGLSceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'oscilloscope')!;
const DEFAULT_INTERACTION = createInitialOscilloscopeState();

const CRT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const CRT_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  uniform sampler2D uTex;
  uniform vec2 uResolution;
  uniform vec4 uCrtUvRect;
  uniform vec4 uStampUvRect;
  uniform float uTime;
  uniform float uPulseFlash;
  varying vec2 vUv;

  float sdRoundedRect(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + vec2(r);
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
  }

  vec3 linearToSrgb(vec3 c) {
    vec3 clamped = max(c, vec3(0.0));
    vec3 low = clamped * 12.92;
    vec3 high = 1.055 * pow(clamped, vec3(1.0 / 2.4)) - 0.055;
    return clamp(mix(low, high, step(vec3(0.0031308), clamped)), 0.0, 1.0);
  }

  void main() {
    vec4 base = texture2D(uTex, vUv);

    // Keep top-left archival postage stamp card 100% razor-sharp in true sRGB
    bool inStamp =
      vUv.x >= uStampUvRect.x && vUv.x <= uStampUvRect.z &&
      vUv.y >= uStampUvRect.y && vUv.y <= uStampUvRect.w;
    if (inStamp) {
      gl_FragColor = vec4(linearToSrgb(base.rgb), base.a);
      return;
    }

    vec2 crtMin = uCrtUvRect.xy;
    vec2 crtMax = uCrtUvRect.zw;
    vec2 crtSize = max(crtMax - crtMin, vec2(0.001));
    vec2 crtCenter = (crtMin + crtMax) * 0.5;
    vec2 rel = (vUv - crtCenter) / (crtSize * 0.5);

    float aspect = (crtSize.x * uResolution.x) / max(1.0, crtSize.y * uResolution.y);
    float d = sdRoundedRect(vec2(rel.x * aspect, rel.y), vec2(aspect * 0.985, 0.985), 0.085);
    float insideCrt = 1.0 - smoothstep(-0.008, 0.008, d);

    if (insideCrt <= 0.001) {
      gl_FragColor = vec4(linearToSrgb(base.rgb), base.a);
      return;
    }

    // Physical optical P31 phosphor halation in linear light space
    vec2 texel = 1.0 / max(uResolution, vec2(1.0));
    vec3 bloom = vec3(0.0);
    bloom += texture2D(uTex, vUv + vec2(texel.x * 2.5, 0.0)).rgb;
    bloom += texture2D(uTex, vUv - vec2(texel.x * 2.5, 0.0)).rgb;
    bloom += texture2D(uTex, vUv + vec2(0.0, texel.y * 2.5)).rgb;
    bloom += texture2D(uTex, vUv - vec2(0.0, texel.y * 2.5)).rgb;
    bloom += texture2D(uTex, vUv + vec2(texel.x * 5.6, texel.y * 5.6)).rgb * 0.55;
    bloom += texture2D(uTex, vUv + vec2(-texel.x * 5.6, texel.y * 5.6)).rgb * 0.55;
    bloom += texture2D(uTex, vUv + vec2(texel.x * 5.6, -texel.y * 5.6)).rgb * 0.55;
    bloom += texture2D(uTex, vUv + vec2(-texel.x * 5.6, -texel.y * 5.6)).rgb * 0.55;
    bloom /= 6.2;

    float phosphorEnergy = max(0.0, bloom.g - 0.045);
    vec3 phosphorHalo = vec3(0.06, 0.72, 0.28) * phosphorEnergy * (0.42 + uPulseFlash * 0.32);

    // Subtle horizontal CRT raster scanlines + gentle phosphor refresh drift
    float scanWave = 0.965 + 0.035 * sin(vUv.y * uResolution.y * 1.15);
    float sweepY = fract(1.0 - uTime * 0.2);
    float crtNormY = clamp((vUv.y - crtMin.y) / crtSize.y, 0.0, 1.0);
    float sweepBand = exp(-pow((crtNormY - sweepY) * 14.0, 2.0)) * 0.012;

    float glassVig = 1.0 - dot(rel * vec2(0.48, 0.52), rel * vec2(0.48, 0.52)) * 0.26;
    glassVig = clamp(glassVig, 0.72, 1.0);

    vec3 crtCol = base.rgb * scanWave * glassVig + phosphorHalo;
    crtCol += vec3(0.02, 0.16, 0.07) * (sweepBand + uPulseFlash * 0.055 * (1.0 - length(rel) * 0.45));

    vec3 finalLin = mix(base.rgb, max(crtCol, vec3(0.0)), insideCrt);
    gl_FragColor = vec4(linearToSrgb(finalLin), base.a);
  }
`;

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawScrew(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, angle: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  const g = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, radius * 0.1, 0, 0, radius);
  g.addColorStop(0, '#96A4A0');
  g.addColorStop(0.65, '#55615D');
  g.addColorStop(1, '#252C29');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(218, 232, 226, 0.25)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.rotate(angle);
  ctx.strokeStyle = '#181E1C';
  ctx.lineWidth = Math.max(1.2, radius * 0.28);
  ctx.beginPath();
  ctx.moveTo(-radius * 0.66, 0);
  ctx.lineTo(radius * 0.66, 0);
  ctx.stroke();
  ctx.restore();
}

function drawBncConnector(ctx: CanvasRenderingContext2D, cx: number, cy: number, label: string): void {
  ctx.save();
  ctx.translate(cx, cy);

  ctx.fillStyle = '#1B211F';
  ctx.beginPath();
  ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
  ctx.fill();

  const collar = ctx.createLinearGradient(-12, -12, 12, 12);
  collar.addColorStop(0, '#B2BEB9');
  collar.addColorStop(0.5, '#6B7773');
  collar.addColorStop(1, '#313936');
  ctx.fillStyle = collar;
  ctx.beginPath();
  ctx.arc(0, 0, 11.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#C8D4CF';
  ctx.fillRect(-13.5, -2, 2.8, 4);
  ctx.fillRect(10.7, -2, 2.8, 4);

  ctx.fillStyle = '#181E1C';
  ctx.beginPath();
  ctx.arc(0, 0, 7.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#D4DFDA';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 5.6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#E0B85A';
  ctx.beginPath();
  ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(210, 224, 218, 0.78)';
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 0, 24);
  ctx.restore();
}

function drawRotaryDial(
  ctx: CanvasRenderingContext2D,
  knob: OscilloscopeKnob,
  angleRad: number,
  hovered: boolean,
  activePulse: number,
  subValue?: string,
): void {
  const { cx, cy, radius: r, label, hero } = knob;
  ctx.save();

  // Radial calibration ticks around dial (-135° .. +135°)
  const tickCount = hero ? 11 : 9;
  for (let i = 0; i < tickCount; i++) {
    const frac = i / (tickCount - 1);
    const a = -Math.PI * 0.78 + frac * Math.PI * 1.56 - Math.PI * 0.5;
    const isMajor = i % 2 === 0;
    const r0 = r + 4.5;
    const r1 = r + (isMajor ? 9.5 : 7.2);
    ctx.strokeStyle =
      hovered || activePulse > 0.15
        ? `rgba(116, 255, 182, ${isMajor ? 0.9 : 0.5})`
        : isMajor
          ? 'rgba(186, 206, 198, 0.62)'
          : 'rgba(150, 170, 162, 0.34)';
    ctx.lineWidth = isMajor ? 1.4 : 1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  if (hovered || activePulse > 0.08) {
    ctx.strokeStyle = `rgba(104, 252, 172, ${hovered ? 0.72 : activePulse * 0.65})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 3.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sculpted cast drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 9;
  ctx.shadowOffsetX = 2;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#141917';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dark fluted Tektronix bakelite skirt
  ctx.fillStyle = '#1D2421';
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(176, 196, 188, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Machined brushed-silver aluminum center cap
  const capR = r * 0.68;
  const capGrad = ctx.createRadialGradient(cx - capR * 0.32, cy - capR * 0.32, capR * 0.1, cx, cy, capR);
  capGrad.addColorStop(0, '#D4DFDB');
  capGrad.addColorStop(0.55, '#96A49F');
  capGrad.addColorStop(1, '#586460');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, capR, 0, Math.PI * 2);
  ctx.fill();

  // Crisp white/phosphor pointer notch
  const pointerA = angleRad - Math.PI * 0.5;
  ctx.strokeStyle = hovered || activePulse > 0.15 ? '#88FFC0' : '#F4F9F6';
  ctx.lineWidth = hero ? 2.6 : 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + Math.cos(pointerA) * (capR * 0.15), cy + Math.sin(pointerA) * (capR * 0.15));
  ctx.lineTo(cx + Math.cos(pointerA) * (r * 0.92), cy + Math.sin(pointerA) * (r * 0.92));
  ctx.stroke();

  // Silkscreen label cleanly below dial
  ctx.fillStyle = hovered ? '#A8FFD0' : 'rgba(214, 228, 222, 0.84)';
  ctx.font = hero ? '700 9.5px "JetBrains Mono", monospace' : '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r + 17);

  if (subValue) {
    ctx.fillStyle = hovered || activePulse > 0.15 ? '#7CFFB8' : 'rgba(138, 214, 174, 0.78)';
    ctx.font = '600 8.5px "JetBrains Mono", monospace';
    ctx.fillText(subValue, cx, cy + r + 29);
  }
  ctx.restore();
}

function drawJewelLamp(
  ctx: CanvasRenderingContext2D,
  lamp: OscilloscopeJewelLamp,
  kind: 'amber' | 'green',
  hovered: boolean,
  pulseGlow: number,
): void {
  const { cx, cy, radius: r, label } = lamp;
  ctx.save();

  // Soft optical jewel halo
  const haloR = r * (2.2 + pulseGlow * 0.9);
  const halo = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, haloR);
  if (kind === 'amber') {
    halo.addColorStop(0, 'rgba(255, 190, 74, 0.65)');
    halo.addColorStop(0.5, 'rgba(235, 138, 36, 0.24)');
    halo.addColorStop(1, 'rgba(235, 138, 36, 0)');
  } else {
    halo.addColorStop(0, `rgba(104, 255, 172, ${0.65 + pulseGlow * 0.3})`);
    halo.addColorStop(0.5, `rgba(42, 224, 124, ${0.26 + pulseGlow * 0.25})`);
    halo.addColorStop(1, 'rgba(42, 224, 124, 0)');
  }
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Machined chrome jewel bezel
  ctx.fillStyle = '#2B3330';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = hovered ? '#88FFC0' : 'rgba(196, 216, 208, 0.45)';
  ctx.lineWidth = hovered ? 1.5 : 1;
  ctx.stroke();

  // Faceted glass jewel lens
  const lens = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.1, cx, cy, r);
  if (kind === 'amber') {
    lens.addColorStop(0, '#FFF2C4');
    lens.addColorStop(0.45, '#F2A438');
    lens.addColorStop(1, '#9E5410');
  } else {
    lens.addColorStop(0, '#EAFFF4');
    lens.addColorStop(0.45, '#46F59B');
    lens.addColorStop(1, '#127A44');
  }
  ctx.fillStyle = lens;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Label cleanly underneath jewel
  ctx.fillStyle = hovered ? '#A8FFD0' : 'rgba(210, 226, 218, 0.82)';
  ctx.font = '600 8.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + r + 15);
  ctx.restore();
}

function evalWaveSample(phase: number, waveMod: OscilloscopeWaveMod, morph: number): number {
  if (waveMod === 'harmonic') {
    return Math.sin(phase) * 0.76 + Math.sin(phase * 3.0 + 0.4) * (0.24 + morph * 0.08);
  }
  if (waveMod === 'ring') {
    return Math.sin(phase) * (0.64 + 0.36 * Math.cos(phase * 2.0 + morph * 1.4));
  }
  return Math.sin(phase);
}

function smoothstep01(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Computes the reference dual-harmonic sweeping P31 CRT sine wave vertical offset at CRT-relative dx.
 */
function evalReferenceCarrierOffset(
  dx: number,
  crtW: number,
  crtH: number,
  time: number,
  tweakWave: number,
  lissLock: number,
  waveMod: OscilloscopeWaveMod,
  gain: number,
  phaseStep: number,
): number {
  const normScale = 1364 / Math.max(1, crtW);
  const baseFreq = (0.011 + tweakWave * 0.006) * normScale;
  const amp = crtH * (0.078 + tweakWave * 0.052) * gain;
  const secondaryAmp = crtH * 0.028 * tweakWave * gain;
  const primaryPhase = dx * baseFreq - time * 5.2 + (phaseStep - 1) * 0.55;
  const u = clamp(dx / Math.max(1, crtW), 0, 1);
  // Gentle feather only at the far 3% edges so trace enters/exits bezel smoothly
  const edgeFade = smoothstep01(0, 0.03, u) * smoothstep01(0, 0.03, 1 - u);
  return (
    (evalWaveSample(primaryPhase, waveMod, lissLock) * amp +
      Math.sin(dx * baseFreq * 2.5 + time * 3.1) * secondaryAmp) *
    (0.35 + 0.65 * edgeFade)
  );
}

function strokePhosphorTrace(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  beamHeads: number[],
  intensity = 1.0,
  widthScale = 1.0,
): void {
  if (pts.length < 2) return;

  const tracePath = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i][0], pts[i][1]);
    }
  };

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Pass 1: Wide outer P31 emerald phosphor halo
  ctx.shadowColor = '#20E882';
  ctx.shadowBlur = 17 * widthScale;
  ctx.strokeStyle = `rgba(34, 232, 130, ${clamp(0.34 * intensity, 0, 0.78)})`;
  ctx.lineWidth = 6.4 * widthScale;
  tracePath();
  ctx.stroke();

  // Pass 2: Vivid mid P31 phosphor green beam
  ctx.shadowBlur = 7 * widthScale;
  ctx.strokeStyle = `rgba(92, 252, 168, ${clamp(0.92 * intensity, 0, 1)})`;
  ctx.lineWidth = 2.5 * widthScale;
  tracePath();
  ctx.stroke();

  // Pass 3: White-hot electron beam core
  ctx.shadowBlur = 0;
  ctx.strokeStyle = `rgba(236, 255, 245, ${clamp(0.96 * intensity, 0, 1)})`;
  ctx.lineWidth = 1.2 * widthScale;
  tracePath();
  ctx.stroke();

  // Traveling bright phosphor beam beads
  for (const frac of beamHeads) {
    const idx = Math.floor(clamp(frac, 0, 0.999) * (pts.length - 1));
    const [hx, hy] = pts[idx];
    ctx.shadowColor = '#98FFC8';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#F6FFFA';
    ctx.beginPath();
    ctx.arc(hx, hy, 3.4 * widthScale, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function createOscilloscopeScene(): SceneModule {
  let glScene: THREE.Scene | null = null;
  let glCamera: THREE.OrthographicCamera | null = null;
  let crtMat: THREE.ShaderMaterial | null = null;
  let crtMesh: THREE.Mesh | null = null;

  const ensureWebGL = () => {
    if (glScene) return;
    glScene = new THREE.Scene();
    glCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1);

    crtMat = new THREE.ShaderMaterial({
      vertexShader: CRT_VERTEX_SHADER,
      fragmentShader: CRT_FRAGMENT_SHADER,
      uniforms: {
        uTex: { value: null },
        uResolution: { value: new THREE.Vector2(1280, 720) },
        uCrtUvRect: { value: new THREE.Vector4(0.02, 0.16, 0.76, 0.96) },
        uStampUvRect: { value: new THREE.Vector4(0.0, 0.82, 0.28, 1.0) },
        uTime: { value: 0 },
        uPulseFlash: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    crtMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), crtMat);
    glScene.add(crtMesh);
  };

  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, oscilloscopeInteraction } = renderCtx;
      const choreo = evaluateOscilloscopeChoreography(eraLocalTime);
      const interaction = oscilloscopeInteraction?.state ?? DEFAULT_INTERACTION;
      const nowMs = oscilloscopeInteraction?.nowMs ?? 0;
      const transients = oscilloscopeInteraction
        ? evaluateOscilloscopeTransients(interaction, nowMs)
        : { knobPulse: 0, beamPulse: 0, warpBoost: 0 };

      const layout = computeOscilloscopeLayout(w, h);
      const { crtRect, panelRect, knobs, powerLamp, syncLamp, bncY } = layout;

      // 1. Warm Tektronix 545 matte olive-charcoal aluminum chassis backdrop
      const chassisGrad = ctx.createLinearGradient(0, 0, w, h);
      chassisGrad.addColorStop(0, '#2E3633');
      chassisGrad.addColorStop(0.5, '#252D2A');
      chassisGrad.addColorStop(1, '#1C2220');
      ctx.fillStyle = chassisGrad;
      ctx.fillRect(0, 0, w, h);

      // Fine horizontal brushed-metal chassis grain
      ctx.save();
      ctx.fillStyle = 'rgba(216, 232, 224, 0.024)';
      for (let y = 2; y < h; y += 4) {
        ctx.fillRect(0, y, w, 1);
      }
      ctx.restore();

      // Instrument housing & CRT move smoothly with panelOffsetX
      ctx.save();
      ctx.translate(panelOffsetX, 0);

      // 2. Sculpted Tektronix CRT Outer Molding Rim & Dark Rubber Hood Bezel
      const outerRimPad = 14;
      drawRoundedRectPath(
        ctx,
        crtRect.x - outerRimPad * 0.5,
        crtRect.y - outerRimPad * 0.5,
        crtRect.w + outerRimPad,
        crtRect.h + outerRimPad,
        22,
      );
      const hoodGrad = ctx.createLinearGradient(crtRect.x, crtRect.y, crtRect.x, crtRect.y + crtRect.h);
      hoodGrad.addColorStop(0, '#1B221F');
      hoodGrad.addColorStop(0.5, '#121815');
      hoodGrad.addColorStop(1, '#0B0F0D');
      ctx.fillStyle = hoodGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(154, 174, 166, 0.34)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Deep forest-emerald P31 phosphor CRT glass cavity (clipped)
      ctx.save();
      drawRoundedRectPath(ctx, crtRect.x, crtRect.y, crtRect.w, crtRect.h, 16);
      const crtBg = ctx.createRadialGradient(
        crtRect.x + crtRect.w * 0.52,
        crtRect.y + crtRect.h * 0.50,
        Math.min(crtRect.w, crtRect.h) * 0.08,
        crtRect.x + crtRect.w * 0.5,
        crtRect.y + crtRect.h * 0.5,
        Math.max(crtRect.w, crtRect.h) * 0.78,
      );
      crtBg.addColorStop(0, '#092B19');
      crtBg.addColorStop(0.62, '#051A0F');
      crtBg.addColorStop(1, '#020E08');
      ctx.fillStyle = crtBg;
      ctx.fill();
      ctx.clip();

      // 3. Illuminated 10×8 Graticule Grid + Full-Span Center Axis Precision Hash Ticks
      const cols = 10;
      const rows = 8;
      const cellW = crtRect.w / cols;
      const cellH = crtRect.h / rows;
      const midX = crtRect.x + crtRect.w * 0.5;
      const midY = crtRect.y + crtRect.h * 0.52;

      ctx.strokeStyle = 'rgba(64, 192, 122, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let c = 1; c < cols; c++) {
        const gx = Math.round(crtRect.x + c * cellW) + 0.5;
        ctx.moveTo(gx, crtRect.y);
        ctx.lineTo(gx, crtRect.y + crtRect.h);
      }
      for (let rIdx = 1; rIdx < rows; rIdx++) {
        const gy = Math.round(crtRect.y + rIdx * cellH) + 0.5;
        ctx.moveTo(crtRect.x, gy);
        ctx.lineTo(crtRect.x + crtRect.w, gy);
      }
      ctx.stroke();

      // Brighter central X & Y crosshair axes + 0.2-division hash ticks
      ctx.strokeStyle = 'rgba(104, 232, 162, 0.46)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(crtRect.x, midY);
      ctx.lineTo(crtRect.x + crtRect.w, midY);
      ctx.moveTo(midX, crtRect.y);
      ctx.lineTo(midX, crtRect.y + crtRect.h);

      const subStepX = cellW / 5;
      for (let x = crtRect.x + subStepX; x < crtRect.x + crtRect.w; x += subStepX) {
        ctx.moveTo(x, midY - 4.5);
        ctx.lineTo(x, midY + 4.5);
      }
      const subStepY = cellH / 5;
      for (let y = crtRect.y + subStepY; y < crtRect.y + crtRect.h; y += subStepY) {
        ctx.moveTo(midX - 4.5, y);
        ctx.lineTo(midX + 4.5, y);
      }
      ctx.stroke();

      // Subtle curved CRT upper-left specular glass reflection sheen (from reference bakeOscilloscopeCRT)
      const glassSheen = ctx.createLinearGradient(
        crtRect.x,
        crtRect.y,
        crtRect.x + crtRect.w * 0.48,
        crtRect.y + crtRect.h * 0.46,
      );
      glassSheen.addColorStop(0, 'rgba(210, 255, 232, 0.075)');
      glassSheen.addColorStop(0.55, 'rgba(210, 255, 232, 0.018)');
      glassSheen.addColorStop(1, 'rgba(210, 255, 232, 0)');
      ctx.fillStyle = glassSheen;
      ctx.fillRect(crtRect.x, crtRect.y, crtRect.w * 0.65, crtRect.h * 0.55);

      // 4. Live P31 Phosphor Dual-Harmonic Sweeping Wave & Grand Right-Center Lissajous Vortex
      const voltsPreset = VOLTS_GAIN_PRESETS[interaction.voltsIndex];
      const preset = LISSAJOUS_RATIO_PRESETS[interaction.freqPresetIndex];
      const tweakWave = clamp(Math.max(choreo.vortexResonance, transients.warpBoost * 0.8), 0, 1);
      const lissLock = clamp(Math.max(choreo.ghostLissajousAura, transients.warpBoost * 0.92), 0, 1);
      const pulseBoost = Math.max(choreo.stabilizePulse, transients.beamPulse);
      const gain = voltsPreset.gain;

      const pointerPhaseShift =
        interaction.pointerActive && interaction.hoveredTarget === 'crt'
          ? (interaction.pointerX - 0.5) * 1.35
          : 0;

      // Reference continuous dual-axis phase drift so the 3:4 Lissajous breathes as an open woven diamond crown
      const phaseShift =
        eraLocalTime * (2.2 + lissLock * 3.8) +
        (interaction.phaseStep - 1) * (Math.PI / 4) +
        pointerPhaseShift;

      // Default preset smoothly locks 3:2 -> 3:4 during Bar-2 resonance; user-selected presets use their exact ratio
      const useAuto34Lock = interaction.freqPresetIndex === 0;
      const ratioBlend = useAuto34Lock ? smoothstep01(0.06, 0.42, lissLock) : 0;
      const activeRatioA = useAuto34Lock ? 3 : preset.fx;
      const activeRatioB = useAuto34Lock ? (lissLock > 0.2 ? 4 : 2) : preset.fy;

      // Grand Lissajous Vortex coordinates (right-center of CRT with crisp bridge gap beside morphed ghost)
      const lissCx = crtRect.x + crtRect.w * 0.735;
      const lissCy = midY;
      const vortexScale = (1.0 + lissLock * 0.13 + pulseBoost * 0.05) * gain;
      const lissRx = Math.min(crtRect.w * 0.148, crtRect.h * 0.242) * vortexScale;
      const lissRy = lissRx * 0.96;

      if (interaction.viewMode === 'xy') {
        // A. Full-width dual-harmonic sweeping P31 phosphor carrier sine wave
        const waveSteps = 220;
        const carrierPts: Array<[number, number]> = [];
        for (let i = 0; i <= waveSteps; i++) {
          const u = i / waveSteps;
          const dx = u * (crtRect.w - 28);
          const x = crtRect.x + 14 + dx;
          const dy = evalReferenceCarrierOffset(
            dx,
            crtRect.w - 28,
            crtRect.h,
            eraLocalTime,
            tweakWave,
            lissLock,
            interaction.waveMod,
            gain,
            interaction.phaseStep,
          );
          carrierPts.push([x, midY + dy]);
        }

        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = '#3dff8b';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = 'rgba(61, 255, 139, 0.24)';
        ctx.lineWidth = 7.4;
        ctx.beginPath();
        ctx.moveTo(carrierPts[0][0], carrierPts[0][1]);
        for (let i = 1; i < carrierPts.length; i++) ctx.lineTo(carrierPts[i][0], carrierPts[i][1]);
        ctx.stroke();

        ctx.shadowBlur = 7;
        ctx.strokeStyle = 'rgba(156, 255, 198, 0.90)';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(232, 255, 242, 0.72)';
        ctx.lineWidth = 1.0;
        ctx.stroke();
        ctx.restore();

        // B. Grand right-center Lissajous harmonic ring with persistence glow & 2 white scanning electron dots
        const evalVortexPoint = (a: number, pShift: number): [number, number] => {
          if (useAuto34Lock) {
            const x3 = evalWaveSample(a * 3 + pShift, interaction.waveMod, lissLock);
            const y2 = evalWaveSample(a * 2 + pShift * 0.65, interaction.waveMod, lissLock);
            const y4 = evalWaveSample(a * 4 + pShift * 0.65, interaction.waveMod, lissLock);
            return [lissCx + x3 * lissRx, lissCy + lerp(y2, y4, ratioBlend) * lissRy];
          }
          const sx = evalWaveSample(a * preset.fx + pShift, interaction.waveMod, lissLock);
          const sy = evalWaveSample(a * preset.fy + pShift * 0.65, interaction.waveMod, lissLock);
          return [lissCx + sx * lissRx, lissCy + sy * lissRy];
        };

        const steps = 260;
        const traceVortex = (pShift: number) => {
          ctx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const [vx, vy] = evalVortexPoint(a, pShift);
            if (i === 0) ctx.moveTo(vx, vy);
            else ctx.lineTo(vx, vy);
          }
        };

        ctx.save();
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = '#3dff8b';
        ctx.shadowBlur = 22 + lissLock * 10;

        // Subtle persistence phosphor echo trail
        traceVortex(phaseShift - 0.14);
        ctx.strokeStyle = `rgba(61, 255, 139, ${0.12 + lissLock * 0.08})`;
        ctx.lineWidth = 5.5;
        ctx.stroke();

        // Wide emerald persistence halo
        traceVortex(phaseShift);
        ctx.strokeStyle = `rgba(61, 255, 139, ${0.26 + lissLock * 0.18})`;
        ctx.lineWidth = 9.0;
        ctx.stroke();

        // Bright incandescent electron beam core
        ctx.shadowBlur = 11;
        ctx.strokeStyle = '#c2ffd8';
        ctx.lineWidth = 2.6;
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(242, 255, 248, 0.82)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // Two bright white scanning electron dots orbiting PI apart along the grand Lissajous
        ctx.shadowColor = '#8cffba';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ffffff';
        for (let d = 0; d < 2; d++) {
          const ha = (eraLocalTime * 3.8 + d * Math.PI) % (Math.PI * 2);
          const [hx, hy] = evalVortexPoint(ha, phaseShift);
          ctx.beginPath();
          ctx.arc(hx, hy, 4.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else {
        // DUAL TRACE mode (toggled via TIME/DIV dial): CH1 + CH2 split + compact right-bottom XY monitor
        const traceSteps = 180;
        const ch1Y = crtRect.y + crtRect.h * 0.35;
        const ch2Y = crtRect.y + crtRect.h * 0.71;
        const amp = crtRect.h * (0.105 + pulseBoost * 0.025) * gain;

        const ch1Pts: Array<[number, number]> = [];
        const ch2Pts: Array<[number, number]> = [];
        for (let i = 0; i <= traceSteps; i++) {
          const u = i / traceSteps;
          const x = crtRect.x + 18 + u * (crtRect.w - 36);
          const ph1 = u * Math.PI * 2 * activeRatioA - eraLocalTime * 3.8;
          const ph2 = u * Math.PI * 2 * activeRatioB - eraLocalTime * 3.8 + phaseShift * 0.25;
          ch1Pts.push([x, ch1Y + evalWaveSample(ph1, interaction.waveMod, lissLock) * amp]);
          ch2Pts.push([x, ch2Y + evalWaveSample(ph2, interaction.waveMod, lissLock) * amp]);
        }
        strokePhosphorTrace(ctx, ch1Pts, [(eraLocalTime * 0.75) % 1], 1.0, 0.94);
        strokePhosphorTrace(ctx, ch2Pts, [(eraLocalTime * 0.75 + 0.5) % 1], 0.88, 0.9);

        // Compact XY monitor inset on lower-left
        const insetR = Math.min(crtRect.w, crtRect.h) * 0.105;
        const insetCx = crtRect.x + insetR + 28;
        const insetCy = crtRect.y + crtRect.h - insetR - 36;
        const insetPts: Array<[number, number]> = [];
        for (let i = 0; i <= 140; i++) {
          const theta = (i / 140) * Math.PI * 2;
          const sx = evalWaveSample(theta * activeRatioA + phaseShift, interaction.waveMod, lissLock);
          const sy = evalWaveSample(theta * activeRatioB + phaseShift * 0.65, interaction.waveMod, lissLock);
          insetPts.push([insetCx + sx * insetR, insetCy + sy * insetR]);
        }
        strokePhosphorTrace(ctx, insetPts, [], 0.74, 0.62);
      }

      // Expanding harmonic sync ring on X-Y SYNC click or Bar-3 lock pulse
      if (pulseBoost > 0.04) {
        const ringR = (1 - pulseBoost * 0.75) * Math.min(crtRect.w, crtRect.h) * 0.38 + 26;
        ctx.save();
        ctx.strokeStyle = `rgba(142, 255, 198, ${pulseBoost * 0.62})`;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(lissCx, lissCy, ringR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Clean tabular CRT engraved readouts (top-right, bottom-left, & bottom-right live mode telemetry!)
      ctx.fillStyle = 'rgba(132, 245, 186, 0.78)';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText('TEK-545 VECTOR LAB  ·  1970s', crtRect.x + crtRect.w - 16, crtRect.y + 24);

      ctx.fillStyle = 'rgba(116, 224, 166, 0.64)';
      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      const modSuffix = interaction.waveMod === 'sine' ? 'P31 PHOSPHOR' : `${interaction.waveMod.toUpperCase()} MOD`;
      ctx.fillText(
        `CH1 ${voltsPreset.label}/DIV   TIME 50us   ${modSuffix}`,
        crtRect.x + 16,
        crtRect.y + crtRect.h - 14,
      );

      // Bottom-right live mode status telemetry (matching reference renderEra15_Oscilloscope)
      ctx.textAlign = 'right';
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      if (interaction.viewMode === 'dual') {
        ctx.fillStyle = '#a8ffd0';
        ctx.fillText('MODE: DUAL CH1/CH2  [ACTIVE]', crtRect.x + crtRect.w - 16, crtRect.y + crtRect.h - 14);
      } else if (lissLock > 0.2) {
        ctx.fillStyle = '#a8ffd0';
        ctx.fillText(
          `MODE: X-Y LISSAJOUS ${activeRatioA}:${activeRatioB}  [LOCKED]`,
          crtRect.x + crtRect.w - 16,
          crtRect.y + crtRect.h - 14,
        );
      } else {
        ctx.fillStyle = 'rgba(116, 255, 178, 0.72)';
        ctx.fillText('MODE: CH1 SINE SWEEP  [READY]', crtRect.x + crtRect.w - 16, crtRect.y + crtRect.h - 14);
      }

      // Recessed inner CRT glass shadow rim
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.lineWidth = 8;
      drawRoundedRectPath(ctx, crtRect.x, crtRect.y, crtRect.w, crtRect.h, 16);
      ctx.stroke();
      ctx.restore(); // end CRT clip

      // 5. Right-Side Tektronix 545-G Analog Faceplate (2×2 + 1 Hero Dial + Jewel Lamps + BNC Jacks)
      drawRoundedRectPath(ctx, panelRect.x, panelRect.y, panelRect.w, panelRect.h, 8);
      const panelGrad = ctx.createLinearGradient(panelRect.x, panelRect.y, panelRect.x + panelRect.w, panelRect.y + panelRect.h);
      panelGrad.addColorStop(0, '#333C39');
      panelGrad.addColorStop(0.55, '#29312E');
      panelGrad.addColorStop(1, '#1F2623');
      ctx.fillStyle = panelGrad;
      ctx.fill();
      ctx.strokeStyle = 'rgba(182, 200, 192, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // 4 slotted corner machine screws
      drawScrew(ctx, panelRect.x + 13, panelRect.y + 13, 4.4, 0.6);
      drawScrew(ctx, panelRect.x + panelRect.w - 13, panelRect.y + 13, 4.4, 2.0);
      drawScrew(ctx, panelRect.x + 13, panelRect.y + panelRect.h - 13, 4.4, 2.3);
      drawScrew(ctx, panelRect.x + panelRect.w - 13, panelRect.y + panelRect.h - 13, 4.4, 0.8);

      // Recessed dark silkscreen nameplate bar
      const plateX = panelRect.x + 16;
      const plateY = panelRect.y + 24;
      const plateW = panelRect.w - 32;
      const plateH = 28;
      ctx.fillStyle = '#171D1B';
      drawRoundedRectPath(ctx, plateX, plateY, plateW, plateH, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(176, 198, 188, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#E6EFEA';
      ctx.font = '700 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MODEL 545-G  OSCILLOSCOPE', panelRect.x + panelRect.w * 0.5, plateY + plateH * 0.5 + 0.5);
      ctx.textBaseline = 'alphabetic';

      // 5 Interactive Machined Aluminum Rotary Dials
      const [voltsKnob, timeKnob, phaseKnob, modKnob, freqKnob] = knobs;
      const voltsAngle = -Math.PI * 0.55 + (interaction.voltsIndex / 2) * Math.PI * 1.1;
      const timeAngle = interaction.viewMode === 'xy' ? -Math.PI * 0.38 : Math.PI * 0.42;
      const phaseAngle = -Math.PI * 0.72 + (interaction.phaseStep / 7) * Math.PI * 1.44;
      const modIdx = interaction.waveMod === 'sine' ? 0 : interaction.waveMod === 'harmonic' ? 1 : 2;
      const modAngle = -Math.PI * 0.55 + (modIdx / 2) * Math.PI * 1.1;
      const freqFrac = interaction.freqPresetIndex / Math.max(1, LISSAJOUS_RATIO_PRESETS.length - 1);
      const freqAngle = -Math.PI * 0.65 + freqFrac * Math.PI * 1.3 + choreo.lissajousMorph * 0.35;

      drawRotaryDial(
        ctx,
        voltsKnob,
        voltsAngle,
        interaction.hoveredTarget === 'volts',
        transients.knobPulse * 0.5,
        voltsPreset.label,
      );
      drawRotaryDial(
        ctx,
        timeKnob,
        timeAngle,
        interaction.hoveredTarget === 'time',
        transients.knobPulse * 0.5,
        interaction.viewMode === 'xy' ? 'X-Y' : 'DUAL',
      );
      drawRotaryDial(
        ctx,
        phaseKnob,
        phaseAngle,
        interaction.hoveredTarget === 'phase',
        transients.knobPulse * 0.5,
        `${interaction.phaseStep * 45}°`,
      );
      drawRotaryDial(
        ctx,
        modKnob,
        modAngle,
        interaction.hoveredTarget === 'mod',
        transients.knobPulse * 0.5,
        interaction.waveMod.toUpperCase(),
      );
      drawRotaryDial(
        ctx,
        freqKnob,
        freqAngle,
        interaction.hoveredTarget === 'freq',
        Math.max(transients.knobPulse, choreo.vortexResonance * 0.55),
        preset.label,
      );

      // Dual Glass Pilot Jewel Lamps (POWER amber + clickable X-Y SYNC emerald)
      drawJewelLamp(ctx, powerLamp, 'amber', false, 0);
      drawJewelLamp(
        ctx,
        syncLamp,
        'green',
        interaction.hoveredTarget === 'sync',
        Math.max(pulseBoost, lissLock * 0.85),
      );

      // Bottom BNC Coaxial Jacks
      drawBncConnector(ctx, panelRect.x + panelRect.w * 0.29, bncY, 'CH1 INPUT');
      drawBncConnector(ctx, panelRect.x + panelRect.w * 0.71, bncY, 'X-Y PROBE');

      ctx.restore(); // end panelOffsetX housing transform

      // 6. Hero Vector P31 Phosphor Little Ghost — smoothly gliding along CRT wave & morphing into 3:4 Lissajous knot
      if (ghost.visibleInCorridor) {
        const smoothScreenX = evaluateOscilloscopeGhostX(eraLocalTime, ghost.screenX);
        const gx = smoothScreenX * w;
        const r = Math.max(40, Math.min(58, Math.min(w, h) * 0.062));

        // Gently ride the sweeping P31 carrier wave height inside the CRT
        const waveDx = clamp(gx - (panelOffsetX + crtRect.x + 14), 0, Math.max(1, crtRect.w - 28));
        const carrierY =
          midY +
          evalReferenceCarrierOffset(
            waveDx,
            crtRect.w - 28,
            crtRect.h,
            eraLocalTime,
            tweakWave,
            lissLock,
            interaction.waveMod,
            gain * 0.55,
            interaction.phaseStep,
          );
        const baseGy = ghost.screenY * h;
        const gy = lerp(baseGy, carrierY, 0.52 * (0.4 + 0.6 * tweakWave));

        // Curved dashed P31 vector bridge arc linking ghost and right-center grand Lissajous ring
        const bridgeAlpha = clamp(Math.max(choreo.couplingArcAlpha, tweakWave > 0.15 ? tweakWave : 0), 0, 1);
        if (interaction.viewMode === 'xy' && bridgeAlpha > 0.08) {
          const vortexWorldX = panelOffsetX + lissCx;
          const startX = gx + r * 1.12;
          const startY = gy;
          const endX = vortexWorldX - lissRx * 0.88;
          const endY = lissCy;

          if (endX > startX + 6) {
            ctx.save();
            ctx.globalAlpha = 0.62 * bridgeAlpha;
            ctx.strokeStyle = '#7effb4';
            ctx.lineWidth = 2.0;
            ctx.setLineDash([8, 6]);
            ctx.lineDashOffset = -eraLocalTime * 24;
            ctx.beginPath();
            ctx.moveTo(startX, startY);
            ctx.quadraticCurveTo(
              (startX + endX) * 0.5,
              Math.min(startY, endY) - 30,
              endX,
              endY,
            );
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }
        }

        // Expressive curiosity/delight as ghost harmonizes with the Lissajous vortex
        const resonatedGhost: GhostState =
          tweakWave > 0.05
            ? {
                ...ghost,
                lookX: lerp(ghost.lookX, 0.72, tweakWave),
                lookY: lerp(ghost.lookY, 0.04, tweakWave),
                expression: lissLock > 0.45 ? 'delighted' : 'curious',
              }
            : ghost;

        const totalWarp = clamp(
          Math.max(choreo.ghostWaveWarp, transients.warpBoost * 0.85),
          0,
          1,
        );

        drawStyledGhost(ctx, gx, gy, resonatedGhost, {
          radius: r,
          style: 'oscilloscope',
          time: eraLocalTime,
          waveWarp: totalWarp,
          lissajousAura: lissLock,
          tweakWave,
        });
      }

      // 7. Corner Archival Postage Stamp Title Card (anchored to panel)
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    renderWebGL(webglCtx: WebGLSceneRenderContext): THREE.Texture | null {
      ensureWebGL();
      if (!glScene || !glCamera || !crtMat) return null;

      webglCtx.renderCanvas2d();

      const { width: w, height: h, panelOffsetX, eraLocalTime, oscilloscopeInteraction } = webglCtx;
      const layout = computeOscilloscopeLayout(w, h);
      const { crtRect } = layout;

      const choreo = evaluateOscilloscopeChoreography(eraLocalTime);
      const transients = oscilloscopeInteraction
        ? evaluateOscilloscopeTransients(oscilloscopeInteraction.state, oscilloscopeInteraction.nowMs)
        : { knobPulse: 0, beamPulse: 0, warpBoost: 0 };

      const uvX0 = (crtRect.x + panelOffsetX) / Math.max(1, w);
      const uvX1 = (crtRect.x + crtRect.w + panelOffsetX) / Math.max(1, w);
      const uvY0 = 1.0 - (crtRect.y + crtRect.h) / Math.max(1, h);
      const uvY1 = 1.0 - crtRect.y / Math.max(1, h);

      // Keep top-left stamp card 100% outside CRT scanlines/halation
      const stampPadX = Math.max(24, w * 0.032);
      const stampPadY = Math.max(22, h * 0.036);
      const stampW = Math.min(312, Math.max(248, w * 0.23));
      const stampH = 88;
      const sx0 = (stampPadX + panelOffsetX - 2) / Math.max(1, w);
      const sx1 = (stampPadX + stampW + panelOffsetX + 2) / Math.max(1, w);
      const sy0 = 1.0 - (stampPadY + stampH + 2) / Math.max(1, h);
      const sy1 = 1.0 - (stampPadY - 2) / Math.max(1, h);

      crtMat.uniforms.uTex.value = webglCtx.canvas2dTexture;
      crtMat.uniforms.uResolution.value.set(w * webglCtx.dpr, h * webglCtx.dpr);
      crtMat.uniforms.uCrtUvRect.value.set(uvX0, uvY0, uvX1, uvY1);
      crtMat.uniforms.uStampUvRect.value.set(sx0, sy0, sx1, sy1);
      crtMat.uniforms.uTime.value = eraLocalTime;
      crtMat.uniforms.uPulseFlash.value = Math.max(choreo.stabilizePulse, transients.beamPulse);

      webglCtx.renderer.setRenderTarget(webglCtx.target);
      webglCtx.renderer.clear();
      webglCtx.renderer.render(glScene, glCamera);
      return webglCtx.target.texture;
    },

    dispose() {
      crtMesh?.geometry.dispose();
      crtMat?.dispose();
      glScene = null;
      glCamera = null;
      crtMat = null;
      crtMesh = null;
    },
  };
}
