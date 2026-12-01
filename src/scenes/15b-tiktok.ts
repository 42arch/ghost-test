import { ERAS } from '../timeline/eras';
import { clamp, lerp } from '../timeline/timeline';
import { drawStyledGhost } from '../rig/ghostRenderer';
import type { GhostState } from '../rig/ghostRig';
import { drawEraStampCard } from './eraPlateRenderer';
import {
  createInitialTiktokState,
  evaluateTiktokPlaybackState,
  getTiktokPhoneRect,
  JOURNAL_VIDEO_FRAGMENTS,
  type JournalVideoFragment,
  type TiktokInteractionState,
  type TiktokPlaybackSnapshot,
} from './tiktokInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'tiktok')!;
const DEFAULT_TIKTOK_STATE = createInitialTiktokState();

function drawHeartShape(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.36);
  ctx.bezierCurveTo(cx - size * 0.62, cy - size * 0.05, cx - size * 0.56, cy - size * 0.58, cx, cy - size * 0.24);
  ctx.bezierCurveTo(cx + size * 0.56, cy - size * 0.58, cx + size * 0.62, cy - size * 0.05, cx, cy + size * 0.36);
  ctx.closePath();
}

function formatCompactCount(n: number): string {
  if (n >= 10000) {
    return `${(n / 10000).toFixed(1)}w`;
  }
  if (n >= 1000) {
    return `${(n / 1000).toFixed(1)}k`;
  }
  return String(n);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const ch of text) {
    const test = cur + ch;
    if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
      lines.push(cur);
      cur = ch;
      if (lines.length === maxLines - 1) break;
    } else {
      cur = test;
    }
  }
  if (cur) {
    const restStart = lines.join('').length + cur.length;
    if (restStart < text.length) {
      lines.push(`${cur.slice(0, Math.max(1, cur.length - 1))}…`);
    } else {
      lines.push(cur);
    }
  }
  return lines;
}

/**
 * Renders the animated artwork for one of the 5 Virtual Journal Fragment Videos inside [0, 0, vw, vh].
 * Completely ghost-free ambient storytelling so only the outer hero Little Ghost inhabits the stage.
 */
function renderJournalVideoCard(
  ctx: CanvasRenderingContext2D,
  frag: JournalVideoFragment,
  vw: number,
  vh: number,
  t: number,
  state: TiktokInteractionState,
  showHud: boolean,
): void {
  ctx.save();

  // 1. Rich vertical video background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, vh);
  bg.addColorStop(0, frag.palette.top);
  bg.addColorStop(0.55, frag.palette.mid);
  bg.addColorStop(1, frag.palette.bot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, vw, vh);

  // Ambient spotlight halo inside the vertical video
  const glow = ctx.createRadialGradient(vw * 0.5, vh * 0.42, vw * 0.06, vw * 0.5, vh * 0.42, vw * 0.78);
  glow.addColorStop(0, frag.palette.glow);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, vw, vh);

  // 2. Fragment-specific animated mini-world illustration (ghost-free)
  if (frag.id === 'konbini-midnight') {
    // Rainy street bokeh & warm glowing corner oden / convenience shop window
    for (let i = 0; i < 16; i++) {
      const bx = ((i * 73 + 20) % 100) * 0.01 * vw;
      const by = ((i * 59 + 14) % 45) * 0.01 * vh + Math.sin(t * 1.6 + i) * 4;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 198, 102, 0.22)' : 'rgba(56, 242, 230, 0.18)';
      ctx.beginPath();
      ctx.arc(bx, by, 7 + (i % 4) * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Storefront awning + illuminated signage band
    ctx.fillStyle = '#1E2542';
    ctx.beginPath();
    ctx.roundRect(vw * 0.09, vh * 0.21, vw * 0.82, vh * 0.43, 12);
    ctx.fill();
    ctx.fillStyle = '#38F2E6';
    ctx.fillRect(vw * 0.09, vh * 0.21, vw * 0.82, 7);
    ctx.fillStyle = '#FF7E38';
    ctx.fillRect(vw * 0.09, vh * 0.21 + 7, vw * 0.82, 6);
    ctx.fillStyle = '#FAF5E8';
    ctx.fillRect(vw * 0.09, vh * 0.21 + 13, vw * 0.82, 5);

    // Warm interior window glow
    const winGrad = ctx.createLinearGradient(0, vh * 0.25, 0, vh * 0.62);
    winGrad.addColorStop(0, 'rgba(255, 224, 152, 0.92)');
    winGrad.addColorStop(1, 'rgba(255, 170, 82, 0.74)');
    ctx.fillStyle = winGrad;
    ctx.beginPath();
    ctx.roundRect(vw * 0.13, vh * 0.255, vw * 0.74, vh * 0.355, 8);
    ctx.fill();

    // Gently swaying traditional noren curtains along upper window
    for (let n = 0; n < 3; n++) {
      const sway = Math.sin(t * 2.1 + n * 0.7) * 3.2;
      const nx0 = vw * (0.145 + n * 0.165);
      ctx.fillStyle = n % 2 === 0 ? '#24345C' : '#2D416E';
      ctx.beginPath();
      ctx.moveTo(nx0, vh * 0.255);
      ctx.lineTo(nx0 + vw * 0.145, vh * 0.255);
      ctx.lineTo(nx0 + vw * 0.145 + sway, vh * 0.365);
      ctx.lineTo(nx0 + sway, vh * 0.365);
      ctx.closePath();
      ctx.fill();
    }

    // Hanging warm paper lantern on right eaves
    ctx.save();
    ctx.translate(vw * 0.76, vh * 0.26);
    ctx.rotate(Math.sin(t * 2.3) * 0.06);
    ctx.strokeStyle = '#3B2820';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, vh * 0.04);
    ctx.stroke();
    ctx.fillStyle = '#FF5C39';
    ctx.beginPath();
    ctx.ellipse(0, vh * 0.085, vw * 0.055, vh * 0.048, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2A1D18';
    ctx.fillRect(-vw * 0.025, vh * 0.036, vw * 0.05, 4);
    ctx.fillRect(-vw * 0.025, vh * 0.13, vw * 0.05, 4);
    ctx.restore();

    // Wooden counter & steaming terracotta oden bowl
    ctx.fillStyle = '#5C3828';
    ctx.fillRect(vw * 0.13, vh * 0.54, vw * 0.74, vh * 0.07);
    ctx.fillStyle = '#D96443';
    ctx.beginPath();
    ctx.roundRect(vw * 0.36, vh * 0.455, vw * 0.32, vh * 0.095, [4, 4, 18, 18]);
    ctx.fill();
    ctx.fillStyle = '#FFE3A8';
    ctx.fillRect(vw * 0.37, vh * 0.452, vw * 0.3, 6);

    // Oden skewers (daikon, konnyaku, egg, fishcake) peeking out
    ctx.strokeStyle = '#D8A26A';
    ctx.lineWidth = 2;
    for (let s = 0; s < 3; s++) {
      const sx = vw * (0.43 + s * 0.08);
      ctx.beginPath();
      ctx.moveTo(sx, vh * 0.455);
      ctx.lineTo(sx + (s - 1) * 8, vh * 0.385);
      ctx.stroke();
      ctx.fillStyle = s === 0 ? '#FFF2D6' : s === 1 ? '#8C7A72' : '#F3A65B';
      ctx.beginPath();
      ctx.arc(sx + (s - 1) * 4, vh * 0.422, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Curling steam ribbons rising from hot broth
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.72)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let wv = 0; wv < 4; wv++) {
      const baseX = vw * (0.41 + wv * 0.065);
      const lift = ((t * 18 + wv * 11) % 32);
      const alpha = 1 - lift / 32;
      ctx.globalAlpha = alpha * 0.75;
      ctx.beginPath();
      ctx.moveTo(baseX, vh * 0.43 - lift * 0.5);
      ctx.quadraticCurveTo(
        baseX + Math.sin(t * 4 + wv) * 7,
        vh * 0.39 - lift * 0.7,
        baseX - Math.sin(t * 3.5 + wv) * 5,
        vh * 0.35 - lift,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Shelf bottles inside warm shop window
    for (let b = 0; b < 4; b++) {
      ctx.fillStyle = b % 2 === 0 ? '#FF6B6B' : '#4ECDC4';
      ctx.beginPath();
      ctx.roundRect(vw * (0.17 + b * 0.042), vh * 0.485, vw * 0.028, vh * 0.055, 2);
      ctx.fill();
    }

    // Top vlog stamp sticker
    ctx.save();
    ctx.translate(vw * 0.5, vh * 0.132);
    ctx.rotate(-0.04);
    ctx.fillStyle = 'rgba(255, 184, 77, 0.94)';
    ctx.beginPath();
    ctx.roundRect(-vw * 0.28, -14, vw * 0.56, 26, 6);
    ctx.fill();
    ctx.fillStyle = '#1D140A';
    ctx.font = `700 ${Math.round(vw * 0.044)}px "Noto Sans SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('00:05 深夜手账补给站', 0, 0);
    ctx.restore();
  } else if (frag.id === 'polaroid-desk') {
    // Subtle craft cutting-mat grid lines on desk background
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 226, 154, 0.09)';
    ctx.lineWidth = 1;
    for (let gx = 0; gx < vw; gx += vw * 0.1) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, vh);
      ctx.stroke();
    }
    for (let gy = 0; gy < vh; gy += vw * 0.1) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(vw, gy);
      ctx.stroke();
    }
    ctx.restore();

    // Pastel washi tape strips & developing sunset Polaroid photo on warm craft desk
    ctx.save();
    ctx.translate(vw * 0.48, vh * 0.42);
    ctx.rotate(-0.06 + Math.sin(t * 1.4) * 0.015);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#FBF7EE';
    ctx.beginPath();
    ctx.roundRect(-vw * 0.31, -vw * 0.36, vw * 0.62, vw * 0.76, 6);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(vw * 0.48, vh * 0.42);
    ctx.rotate(-0.06 + Math.sin(t * 1.4) * 0.015);

    // Photo window developing sunset twilight ridge + crescent moon + lake reflection
    const dev = 0.72 + 0.28 * Math.sin(t * 1.5);
    const photoW = vw * 0.50;
    const photoH = vw * 0.50;
    const photoX = -photoW * 0.5;
    const photoY = -vw * 0.30;

    ctx.fillStyle = '#241726';
    ctx.fillRect(photoX, photoY, photoW, photoH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(photoX, photoY, photoW, photoH);
    ctx.clip();
    ctx.globalAlpha = dev;

    const skyGrad = ctx.createLinearGradient(0, photoY, 0, photoY + photoH);
    skyGrad.addColorStop(0, '#5A366A');
    skyGrad.addColorStop(0.5, '#FF8AA1');
    skyGrad.addColorStop(0.76, '#FFE0A3');
    skyGrad.addColorStop(1, '#3D2E54');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(photoX, photoY, photoW, photoH);

    // Glowing setting sun orb & crescent moon
    ctx.fillStyle = 'rgba(255, 240, 198, 0.88)';
    ctx.beginPath();
    ctx.arc(photoX + photoW * 0.68, photoY + photoH * 0.30, photoW * 0.10, 0, Math.PI * 2);
    ctx.fill();

    // Distant twilight mountain silhouettes
    ctx.fillStyle = '#53355E';
    ctx.beginPath();
    ctx.moveTo(photoX, photoY + photoH * 0.72);
    ctx.lineTo(photoX + photoW * 0.28, photoY + photoH * 0.46);
    ctx.lineTo(photoX + photoW * 0.56, photoY + photoH * 0.62);
    ctx.lineTo(photoX + photoW * 0.84, photoY + photoH * 0.42);
    ctx.lineTo(photoX + photoW, photoY + photoH * 0.66);
    ctx.lineTo(photoX + photoW, photoY + photoH);
    ctx.lineTo(photoX, photoY + photoH);
    ctx.closePath();
    ctx.fill();

    // Calm shimmering lake water ripples in foreground
    ctx.fillStyle = 'rgba(42, 26, 56, 0.72)';
    ctx.fillRect(photoX, photoY + photoH * 0.72, photoW, photoH * 0.28);
    ctx.fillStyle = 'rgba(255, 224, 168, 0.55)';
    for (let r = 0; r < 5; r++) {
      const rw = photoW * (0.28 - r * 0.04);
      const ry = photoY + photoH * (0.76 + r * 0.045);
      const rx = photoX + photoW * 0.68 - rw * 0.5 + Math.sin(t * 2 + r) * 3;
      ctx.fillRect(rx, ry, rw, 2.2);
    }
    ctx.restore();

    // Handwritten Polaroid caption
    ctx.fillStyle = '#4B323C';
    ctx.font = `600 ${Math.round(vw * 0.044)}px "Noto Serif SC", serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Page 19 · 晚霞显影', 0, vw * 0.31);

    // Decorative diagonal washi tape strips holding Polaroid corners
    ctx.fillStyle = 'rgba(255, 214, 118, 0.88)';
    ctx.save();
    ctx.translate(-vw * 0.25, -vw * 0.33);
    ctx.rotate(-0.42);
    ctx.fillRect(-26, -8, 52, 16);
    ctx.restore();

    ctx.fillStyle = 'rgba(130, 232, 224, 0.84)';
    ctx.save();
    ctx.translate(vw * 0.25, -vw * 0.33);
    ctx.rotate(0.42);
    ctx.fillRect(-26, -8, 52, 16);
    ctx.restore();

    // Pressed golden ginkgo leaf tucked onto lower-left frame corner
    ctx.save();
    ctx.translate(-vw * 0.24, vw * 0.29);
    ctx.rotate(-0.35 + Math.sin(t * 1.2) * 0.03);
    ctx.fillStyle = '#F3C14B';
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.quadraticCurveTo(-18, -8, -14, -18);
    ctx.quadraticCurveTo(0, -24, 14, -18);
    ctx.quadraticCurveTo(18, -8, 0, 12);
    ctx.fill();
    ctx.strokeStyle = '#B88424';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(0, 22);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    // Resting brass fountain pen along right margin
    ctx.save();
    ctx.translate(vw * 0.77, vh * 0.56);
    ctx.rotate(0.38);
    ctx.fillStyle = '#2B2129';
    ctx.beginPath();
    ctx.roundRect(-5, -vw * 0.14, 10, vw * 0.26, 4);
    ctx.fill();
    ctx.fillStyle = '#E8BE68';
    ctx.beginPath();
    ctx.moveTo(-4, -vw * 0.14);
    ctx.lineTo(4, -vw * 0.14);
    ctx.lineTo(0, -vw * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (frag.id === 'cassette-synth') {
    // Perspective neon synthwave grid + spinning dual-reel cassette + audio spectrum visualizer
    ctx.save();
    ctx.strokeStyle = 'rgba(37, 244, 238, 0.28)';
    ctx.lineWidth = 1;
    const hz = vh * 0.56;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(vw * 0.5 + i * 16, hz);
      ctx.lineTo(vw * 0.5 + i * 74, vh * 0.84);
      ctx.stroke();
    }
    for (let r = 0; r < 6; r++) {
      const py = hz + Math.pow(r / 5, 1.6) * (vh * 0.28);
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(vw, py);
      ctx.stroke();
    }

    // Animated neon audio spectrum equalizer bars behind/above cassette
    const barCount = 16;
    const eqW = vw * 0.76;
    const barSlot = eqW / barCount;
    for (let b = 0; b < barCount; b++) {
      const pulse = 0.28 + 0.72 * Math.abs(Math.sin(t * 5.2 + b * 0.55) * Math.cos(t * 2.7 - b * 0.35));
      const bh = vh * 0.14 * pulse;
      const bx = vw * 0.12 + b * barSlot;
      const by = vh * 0.31 - bh;
      const barGrad = ctx.createLinearGradient(0, by, 0, vh * 0.31);
      barGrad.addColorStop(0, '#FE2C55');
      barGrad.addColorStop(0.55, '#FFE26A');
      barGrad.addColorStop(1, '#25F4EE');
      ctx.fillStyle = barGrad;
      ctx.beginPath();
      ctx.roundRect(bx + 1.5, by, barSlot - 3, bh, 2);
      ctx.fill();
    }

    // Retro Audio Cassette Shell
    const casW = vw * 0.66;
    const casH = vw * 0.41;
    const casX = vw * 0.5 - casW * 0.5;
    const casY = vh * 0.36;
    ctx.shadowColor = 'rgba(37, 244, 238, 0.35)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#181E34';
    ctx.strokeStyle = '#25F4EE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(casX, casY, casW, casH, 10);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Colorful cassette label sticker
    ctx.fillStyle = '#FAF3E4';
    ctx.beginPath();
    ctx.roundRect(casX + casW * 0.08, casY + casH * 0.12, casW * 0.84, casH * 0.62, 5);
    ctx.fill();
    ctx.fillStyle = '#FE2C55';
    ctx.fillRect(casX + casW * 0.08, casY + casH * 0.12, casW * 0.84, casH * 0.16);
    ctx.fillStyle = '#FFE26A';
    ctx.fillRect(casX + casW * 0.08, casY + casH * 0.28, casW * 0.84, casH * 0.08);

    // Label typography
    ctx.fillStyle = '#14192B';
    ctx.font = `700 ${Math.round(vw * 0.036)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('SIDE A · 120 BPM', vw * 0.5, casY + casH * 0.23);

    // Dark window for dual spinning tape spools
    ctx.fillStyle = '#141828';
    ctx.beginPath();
    ctx.roundRect(casX + casW * 0.18, casY + casH * 0.42, casW * 0.64, casH * 0.26, 6);
    ctx.fill();

    for (const sx of [casX + casW * 0.32, casX + casW * 0.68]) {
      const sy = casY + casH * 0.55;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(t * 2.8);
      ctx.fillStyle = '#F7EFE0';
      ctx.beginPath();
      ctx.arc(0, 0, casH * 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#141828';
      for (let tooth = 0; tooth < 6; tooth++) {
        ctx.save();
        ctx.rotate((tooth * Math.PI) / 3);
        ctx.fillRect(-1.5, -casH * 0.085, 3, 4);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, casH * 0.04, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Bottom trapezoid tape housing
    ctx.fillStyle = '#232B49';
    ctx.beginPath();
    ctx.moveTo(casX + casW * 0.24, casY + casH);
    ctx.lineTo(casX + casW * 0.30, casY + casH * 0.80);
    ctx.lineTo(casX + casW * 0.70, casY + casH * 0.80);
    ctx.lineTo(casX + casW * 0.76, casY + casH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (frag.id === 'rooftop-lofi') {
    // Twinkling city skyline silhouette + crescent moon + swaying fairy lights + matcha mug & sketchbook
    ctx.fillStyle = '#FEF4C8';
    ctx.beginPath();
    ctx.arc(vw * 0.74, vh * 0.20, vw * 0.082, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = frag.palette.top;
    ctx.beginPath();
    ctx.arc(vw * 0.77, vh * 0.185, vw * 0.070, 0, Math.PI * 2);
    ctx.fill();

    // City skyline buildings
    const bHeights = [0.15, 0.22, 0.13, 0.26, 0.18, 0.21, 0.14];
    const bw = vw / bHeights.length;
    bHeights.forEach((bh, idx) => {
      const bx = idx * bw;
      const by = vh * 0.58 - bh * vh;
      ctx.fillStyle = '#09101D';
      ctx.fillRect(bx, by, bw + 1, vh * 0.28);
      ctx.fillStyle = 'rgba(255, 224, 138, 0.52)';
      for (let wy = by + 10; wy < vh * 0.56; wy += 15) {
        if ((idx + wy) % 3 !== 0) {
          ctx.fillRect(bx + 6, wy, 5, 6);
        }
      }
    });

    // Warm swaying string lights across rooftop
    ctx.strokeStyle = 'rgba(255, 232, 182, 0.52)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, vh * 0.25);
    ctx.quadraticCurveTo(vw * 0.5, vh * 0.32 + Math.sin(t * 2) * 4, vw, vh * 0.26);
    ctx.stroke();
    for (let l = 1; l <= 7; l++) {
      const u = l / 8;
      const lx = u * vw;
      const ly = lerp(vh * 0.25, vh * 0.26, u) + 4 * u * (1 - u) * (vh * 0.07 + Math.sin(t * 2) * 4);
      ctx.fillStyle = l % 2 === 0 ? '#FFD07B' : '#7FE6FF';
      ctx.beginPath();
      ctx.arc(lx, ly + 4, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Rain streaks
    ctx.strokeStyle = 'rgba(182, 232, 255, 0.25)';
    ctx.lineWidth = 1.1;
    for (let r = 0; r < 18; r++) {
      const rx = ((r * 67 + t * 40) % (vw + 30)) - 15;
      const ry = (r * 97 + t * 280) % vh;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 18);
      ctx.stroke();
    }

    // Rooftop table ledge + open fluttering sketchbook + steaming ceramic matcha mug
    ctx.fillStyle = '#182436';
    ctx.fillRect(0, vh * 0.56, vw, vh * 0.12);

    // Open watercolor sketchbook with breeze-rippled page
    ctx.save();
    ctx.translate(vw * 0.38, vh * 0.56);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#F7F1E3';
    ctx.beginPath();
    ctx.roundRect(-vw * 0.22, -vw * 0.09, vw * 0.22, vw * 0.16, 3);
    ctx.roundRect(0, -vw * 0.09, vw * 0.22, vw * 0.16, 3);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 74, 58, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -vw * 0.09);
    ctx.lineTo(0, vw * 0.07);
    ctx.stroke();
    // Little pastel skyline sketch inside right page
    ctx.fillStyle = '#7FD1D8';
    ctx.fillRect(vw * 0.03, -vw * 0.04, vw * 0.14, vw * 0.05);
    ctx.fillStyle = '#FFBE78';
    ctx.beginPath();
    ctx.arc(vw * 0.13, -vw * 0.055, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Ceramic matcha mug + curling steam
    ctx.fillStyle = '#E8EFE6';
    ctx.beginPath();
    ctx.roundRect(vw * 0.63, vh * 0.475, vw * 0.14, vh * 0.095, [3, 3, 10, 10]);
    ctx.fill();
    ctx.strokeStyle = '#E8EFE6';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(vw * 0.77, vh * 0.52, vw * 0.028, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#7FA86A';
    ctx.beginPath();
    ctx.ellipse(vw * 0.70, vh * 0.478, vw * 0.062, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(220, 246, 255, 0.65)';
    ctx.lineWidth = 1.8;
    for (let s = 0; s < 2; s++) {
      const sy = Math.sin(t * 3.5 + s * 1.9) * 4;
      ctx.beginPath();
      ctx.moveTo(vw * (0.68 + s * 0.045), vh * 0.462);
      ctx.quadraticCurveTo(vw * (0.66 + s * 0.05), vh * 0.42 + sy, vw * (0.70 + s * 0.045), vh * 0.38);
      ctx.stroke();
    }
  } else {
    // Miniature corner bookshop diorama on stop-motion workbench turntable + REC 12FPS viewfinder
    ctx.fillStyle = '#2B1B17';
    ctx.fillRect(0, vh * 0.57, vw, vh * 0.43);

    // Warm overhead spotlight cone
    const cone = ctx.createRadialGradient(vw * 0.5, vh * 0.18, 6, vw * 0.5, vh * 0.47, vw * 0.56);
    cone.addColorStop(0, 'rgba(255, 224, 150, 0.38)');
    cone.addColorStop(1, 'rgba(255, 224, 150, 0)');
    ctx.fillStyle = cone;
    ctx.fillRect(0, 0, vw, vh);

    // Wooden turntable disc with subtle rotation ticks
    ctx.fillStyle = '#9C7C5C';
    ctx.beginPath();
    ctx.ellipse(vw * 0.5, vh * 0.57, vw * 0.29, vh * 0.028, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#72563C';
    ctx.fillRect(vw * 0.21, vh * 0.57, vw * 0.58, vh * 0.014);

    // Miniature 1:12 corner bookshop facade swaying gently in stop-motion 12fps increments
    const stepT = Math.floor(t * 12) / 12;
    const sway = Math.sin(stepT * 1.8) * vw * 0.012;
    const shopW = vw * 0.38;
    const shopH = vh * 0.24;
    const shopX = vw * 0.5 - shopW * 0.5 + sway;
    const shopY = vh * 0.57 - shopH;

    // Warm brick-cream miniature wall
    ctx.fillStyle = '#D9B68C';
    ctx.beginPath();
    ctx.roundRect(shopX, shopY, shopW, shopH, [8, 8, 2, 2]);
    ctx.fill();

    // Pitched slate roof cornice
    ctx.fillStyle = '#4A312C';
    ctx.beginPath();
    ctx.moveTo(shopX - 8, shopY + 4);
    ctx.lineTo(vw * 0.5 + sway, shopY - vh * 0.045);
    ctx.lineTo(shopX + shopW + 8, shopY + 4);
    ctx.closePath();
    ctx.fill();

    // Glowing miniature arched shop window revealing tiny colorful book stacks
    const winX = shopX + shopW * 0.14;
    const winY = shopY + shopH * 0.24;
    const winW = shopW * 0.46;
    const winH = shopH * 0.48;
    ctx.fillStyle = '#FFE4A3';
    ctx.beginPath();
    ctx.roundRect(winX, winY, winW, winH, [winW * 0.45, winW * 0.45, 3, 3]);
    ctx.fill();

    const bookColors = ['#D9534F', '#4E8D7C', '#E09F3E', '#5B7DB1', '#C85C8E'];
    for (let b = 0; b < 5; b++) {
      ctx.fillStyle = bookColors[b];
      ctx.fillRect(winX + 5 + b * (winW * 0.16), winY + winH * 0.45, winW * 0.12, winH * 0.5);
    }

    // Striped miniature canvas awning over window
    for (let stp = 0; stp < 5; stp++) {
      ctx.fillStyle = stp % 2 === 0 ? '#C94C38' : '#FAF3E4';
      const awX = shopX + shopW * 0.1 + stp * (shopW * 0.16);
      ctx.fillRect(awX, shopY + shopH * 0.12, shopW * 0.16, shopH * 0.11);
    }

    // Wooden shop door + tiny potted fern beside steps
    ctx.fillStyle = '#6C422B';
    ctx.beginPath();
    ctx.roundRect(shopX + shopW * 0.67, shopY + shopH * 0.34, shopW * 0.22, shopH * 0.66, [3, 3, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#F5B841';
    ctx.beginPath();
    ctx.arc(shopX + shopW * 0.72, shopY + shopH * 0.68, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Potted miniature plant
    ctx.fillStyle = '#C45B3F';
    ctx.fillRect(shopX + shopW * 0.06, shopY + shopH * 0.86, 12, 10);
    ctx.fillStyle = '#5FA36E';
    ctx.beginPath();
    ctx.arc(shopX + shopW * 0.06 + 6, shopY + shopH * 0.82, 7, 0, Math.PI * 2);
    ctx.fill();

    // REC ● viewfinder frame inside the studio video
    ctx.strokeStyle = 'rgba(255, 245, 225, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vw * 0.08, vh * 0.17, vw * 0.84, vh * 0.46);
    if (Math.sin(t * 5) > -0.2) {
      ctx.fillStyle = '#FE2C55';
      ctx.beginPath();
      ctx.arc(vw * 0.14, vh * 0.21, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FAF3E6';
    ctx.font = `700 ${Math.round(vw * 0.036)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.fillText('REC · 12FPS MINIATURE', vw * 0.18, vh * 0.215);
  }

  // 3. Soft dark gradient scrim at bottom & top so TikTok overlay text ALWAYS hits WCAG contrast
  const topScrim = ctx.createLinearGradient(0, 0, 0, vh * 0.2);
  topScrim.addColorStop(0, 'rgba(0, 0, 0, 0.58)');
  topScrim.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, vw, vh * 0.2);

  const botScrim = ctx.createLinearGradient(0, vh * 0.56, 0, vh);
  botScrim.addColorStop(0, 'rgba(0, 0, 0, 0)');
  botScrim.addColorStop(0.55, 'rgba(0, 0, 0, 0.62)');
  botScrim.addColorStop(1, 'rgba(0, 0, 0, 0.88)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, vh * 0.56, vw, vh * 0.44);

  if (!showHud) {
    ctx.restore();
    return;
  }

  // 4. Higher-density floating danmaku bullet comments across 6 staggered lanes (clean unboxed text)
  if (state.showDanmaku) {
    ctx.save();
    ctx.font = `600 ${Math.round(vw * 0.034)}px "Noto Sans SC", sans-serif`;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = 5;
    ctx.shadowOffsetY = 1;
    const laneCount = 6;
    const danmakuColors = [
      'rgba(248, 250, 255, 0.92)',
      'rgba(255, 229, 153, 0.94)',
      'rgba(155, 246, 240, 0.92)',
      'rgba(255, 198, 214, 0.92)',
    ];
    frag.danmaku.forEach((line, idx) => {
      const lane = idx % laneCount;
      const speed = 26 + (idx % 4) * 6 + (lane % 2) * 4;
      const travelW = vw * 2.15;
      const dx = vw * 0.98 - ((t * speed + idx * vw * 0.27) % travelW);
      const dy = vh * (0.175 + lane * 0.043);
      ctx.fillStyle = danmakuColors[idx % danmakuColors.length];
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, dx, dy);
    });
    ctx.restore();
  }

  // 5. Right-side TikTok Vertical Engagement Stack (Avatar+, Heart, Comment, Bookmark, Vinyl Disc)
  const colX = vw * 0.89;
  const isLiked = state.likedIndices.includes(frag.index);
  const isBookmarked = state.bookmarkedIndices.includes(frag.index);

  // Avatar + Follow badge (clean camera-lens / sparkle creator emblem, no duplicate ghost)
  const avY = vh * 0.495;
  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(colX, avY, vw * 0.068, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = frag.palette.mid;
  ctx.beginPath();
  ctx.arc(colX, avY, vw * 0.061, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = frag.palette.secondary;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(colX, avY, vw * 0.032, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = frag.palette.accent;
  ctx.beginPath();
  ctx.arc(colX, avY, vw * 0.015, 0, Math.PI * 2);
  ctx.fill();
  // Follow '+' badge
  ctx.fillStyle = state.followedCreator ? '#25F4EE' : '#FE2C55';
  ctx.beginPath();
  ctx.arc(colX, avY + vw * 0.066, vw * 0.025, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = state.followedCreator ? '#0E141C' : '#FFFFFF';
  ctx.font = `700 ${Math.round(vw * 0.038)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(state.followedCreator ? '✓' : '+', colX, avY + vw * 0.067);
  ctx.restore();

  // Heart Like Button
  const heartY = vh * 0.595;
  ctx.save();
  ctx.fillStyle = isLiked ? '#FE2C55' : 'rgba(255, 255, 255, 0.94)';
  drawHeartShape(ctx, colX, heartY, vw * 0.088);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 ${Math.round(vw * 0.033)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(formatCompactCount(frag.baseLikes + (isLiked ? 1 : 0)), colX, heartY + vw * 0.072);
  ctx.restore();

  // Comment Bubble Button
  const cmtY = vh * 0.695;
  ctx.save();
  ctx.fillStyle = state.showDanmaku ? '#25F4EE' : 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.arc(colX, cmtY - vw * 0.008, vw * 0.044, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(colX - vw * 0.032, cmtY + vw * 0.02);
  ctx.lineTo(colX - vw * 0.042, cmtY + vw * 0.045);
  ctx.lineTo(colX - vw * 0.006, cmtY + vw * 0.03);
  ctx.closePath();
  ctx.fill();
  // Three chat dots
  ctx.fillStyle = '#181A24';
  for (const dx of [-1, 0, 1]) {
    ctx.beginPath();
    ctx.arc(colX + dx * vw * 0.015, cmtY - vw * 0.008, vw * 0.0055, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 ${Math.round(vw * 0.033)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(formatCompactCount(frag.baseComments), colX, cmtY + vw * 0.072);
  ctx.restore();

  // Bookmark Star Button
  const bmY = vh * 0.795;
  ctx.save();
  ctx.fillStyle = isBookmarked ? '#FFD04D' : 'rgba(255, 255, 255, 0.94)';
  ctx.beginPath();
  ctx.roundRect(colX - vw * 0.036, bmY - vw * 0.044, vw * 0.072, vw * 0.088, 3);
  ctx.fill();
  ctx.fillStyle = frag.palette.bot;
  ctx.beginPath();
  ctx.moveTo(colX - vw * 0.036, bmY + vw * 0.046);
  ctx.lineTo(colX, bmY + vw * 0.016);
  ctx.lineTo(colX + vw * 0.036, bmY + vw * 0.046);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 ${Math.round(vw * 0.033)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'center';
  ctx.fillText(formatCompactCount(frag.baseBookmarks + (isBookmarked ? 1 : 0)), colX, bmY + vw * 0.072);
  ctx.restore();

  // Spinning Vinyl Audio Record Disc
  const discY = vh * 0.902;
  ctx.save();
  ctx.translate(colX, discY);
  const spinAngle = state.discPaused ? 0 : t * 2.4;
  ctx.rotate(spinAngle);
  ctx.fillStyle = '#181920';
  ctx.beginPath();
  ctx.arc(0, 0, vw * 0.056, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, vw * 0.042, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = frag.palette.accent;
  ctx.beginPath();
  ctx.arc(0, 0, vw * 0.022, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.arc(0, 0, vw * 0.007, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Bottom-Left Author Handle, Title, Caption, Hashtags, and Audio Marquee (strictly bounded left of action column)
  const textX = vw * 0.058;
  const maxTextW = vw * 0.66;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.round(vw * 0.040)}px "Noto Sans SC", sans-serif`;
  ctx.fillText(frag.handle, textX, vh * 0.768);

  ctx.fillStyle = '#FFE8A8';
  ctx.font = `600 ${Math.round(vw * 0.036)}px "Noto Sans SC", sans-serif`;
  ctx.fillText(frag.title, textX, vh * 0.806);

  ctx.fillStyle = 'rgba(244, 246, 252, 0.90)';
  ctx.font = `400 ${Math.round(vw * 0.034)}px "Noto Sans SC", sans-serif`;
  const lines = wrapTextLines(ctx, frag.caption, maxTextW, 2);
  lines.forEach((ln, idx) => {
    ctx.fillText(ln, textX, vh * 0.844 + idx * (vw * 0.046));
  });

  ctx.fillStyle = '#9BF6F0';
  ctx.font = `600 ${Math.round(vw * 0.032)}px "Noto Sans SC", sans-serif`;
  ctx.fillText(frag.hashtags, textX, vh * 0.916);

  // Music note & BGM track label
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `500 ${Math.round(vw * 0.031)}px "Noto Sans SC", sans-serif`;
  ctx.fillText(`♪  ${frag.bgmLabel}`, textX, vh * 0.952);
  ctx.restore();

  // 7. Bottom Video Loop Playback Scrubber Bar
  const loopProg = (t * 0.22) % 1;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, vh - 3.5, vw, 3.5);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, vh - 3.5, vw * loopProg, 3.5);

  ctx.restore();
}

/**
 * Draws the TikTok vertical feed stack (outgoing + incoming cards) with true
 * 1D vertical directional motion blur and chromatic velocity fringe when swiping upward!
 */
function renderFeedStackWithMotionBlur(
  ctx: CanvasRenderingContext2D,
  feedCanvas: HTMLCanvasElement,
  feedCtx: CanvasRenderingContext2D,
  rect: { x: number; y: number; w: number; h: number },
  snap: TiktokPlaybackSnapshot,
  t: number,
  state: TiktokInteractionState,
  nowMs: number,
): void {
  const vw = Math.max(180, Math.round(rect.w));
  const vh = Math.max(320, Math.round(rect.h));
  if (feedCanvas.width !== vw || feedCanvas.height !== vh) {
    feedCanvas.width = vw;
    feedCanvas.height = vh;
  }

  const curFrag = JOURNAL_VIDEO_FRAGMENTS[snap.currentIndex];
  const incFrag = JOURNAL_VIDEO_FRAGMENTS[snap.incomingIndex];
  const offY = snap.offsetNorm * vh;

  const drawCardsInto = (targetCtx: CanvasRenderingContext2D, w: number, h: number, shouldClear: boolean) => {
    if (shouldClear) {
      targetCtx.clearRect(0, 0, w, h);
    }
    // Outgoing current fragment
    targetCtx.save();
    targetCtx.translate(0, offY);
    renderJournalVideoCard(targetCtx, curFrag, w, h, t, state, true);
    targetCtx.restore();

    // Incoming next/prev fragment right beneath (when dragging up, offY < 0 -> y = vh + offY)
    if (Math.abs(snap.offsetNorm) > 0.002) {
      const incY = snap.offsetNorm <= 0 ? h + offY : -h + offY;
      targetCtx.save();
      targetCtx.translate(0, incY);
      renderJournalVideoCard(targetCtx, incFrag, w, h, t, state, true);
      targetCtx.restore();
    }
  };

  const blur = clamp(snap.motionBlurAmount, 0, 1);

  ctx.save();
  // Clip cleanly inside rounded smartphone inner screen
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 24);
  ctx.clip();

  if (blur <= 0.02) {
    ctx.save();
    ctx.translate(rect.x, rect.y);
    drawCardsInto(ctx, rect.w, rect.h, false);
    ctx.restore();
  } else {
    // Render crisp stacked cards into pooled offscreen buffer once, then apply multi-tap vertical directional smear!
    drawCardsInto(feedCtx, vw, vh, true);

    // Subtle kinetic vertical stretch during fast swipe
    const stretchY = 1 + blur * 0.032;
    const stretchX = 1 - blur * 0.012;
    const cx = rect.x + rect.w * 0.5;
    const cy = rect.y + rect.h * 0.5;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(stretchX, stretchY);
    ctx.translate(-cx, -cy);

    // Max vertical smear travel in pixels (dense 15-tap continuous optical streak, zero stair-stepping)
    const maxSmearPx = rect.h * (0.022 + blur * 0.052);
    const dir = snap.motionBlurDir; // -1 when swiping upward

    const tapCount = 15;
    const taps: Array<[number, number]> = [];
    let weightSum = 0;
    for (let i = 0; i < tapCount; i++) {
      const k = (i / (tapCount - 1)) * 2 - 1; // -1 .. +1
      const wgt = Math.exp(-k * k * 2.2);
      taps.push([k, wgt]);
      weightSum += wgt;
    }

    ctx.fillStyle = '#090A10';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

    for (const [k, wgt] of taps) {
      ctx.globalAlpha = (wgt / weightSum) * 1.35;
      const dy = k * maxSmearPx * (dir < 0 ? -1 : 1);
      ctx.drawImage(feedCanvas, rect.x, rect.y + dy, rect.w, rect.h);
    }

    // Subtle TikTok chromatic velocity split along vertical motion vector
    ctx.globalAlpha = blur * 0.14;
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(feedCanvas, rect.x - 2 * blur, rect.y + dir * maxSmearPx * 0.35, rect.w, rect.h);
    ctx.drawImage(feedCanvas, rect.x + 2 * blur, rect.y - dir * maxSmearPx * 0.35, rect.w, rect.h);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();

    // High-speed vertical directional light-streak ribbons across the screen during transition
    ctx.save();
    const streakCount = 14;
    for (let s = 0; s < streakCount; s++) {
      const sx = rect.x + ((s * 53 + 17) % 92) * 0.01 * rect.w + rect.w * 0.04;
      const sy = rect.y + ((s * 79 + Math.abs(snap.offsetNorm) * 400) % 80) * 0.01 * rect.h;
      const len = rect.h * (0.14 + (s % 4) * 0.07) * blur;
      const sGrad = ctx.createLinearGradient(sx, sy, sx, sy + len);
      sGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      sGrad.addColorStop(0.5, s % 3 === 0 ? `rgba(37, 244, 238, ${0.32 * blur})` : s % 3 === 1 ? `rgba(254, 44, 85, ${0.28 * blur})` : `rgba(255, 255, 255, ${0.26 * blur})`);
      sGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = sGrad;
      ctx.lineWidth = 1.6 + (s % 2);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx, sy + len);
      ctx.stroke();
    }

    // Crisp seam divider glow between outgoing and incoming video cards
    if (Math.abs(snap.offsetNorm) > 0.02) {
      const seamY = snap.offsetNorm <= 0 ? rect.y + rect.h + offY : rect.y + offY;
      const seamGrad = ctx.createLinearGradient(0, seamY - 18, 0, seamY + 18);
      seamGrad.addColorStop(0, 'rgba(8, 9, 14, 0)');
      seamGrad.addColorStop(0.5, `rgba(10, 12, 20, ${(0.72 * blur).toFixed(2)})`);
      seamGrad.addColorStop(1, 'rgba(8, 9, 14, 0)');
      ctx.fillStyle = seamGrad;
      ctx.fillRect(rect.x, seamY - 18, rect.w, 36);
    }
    ctx.restore();
  }

  // Top smartphone status bar + "关注 | 推荐" header overlay
  ctx.save();
  ctx.fillStyle = '#07080D';
  // Dynamic island pill
  ctx.beginPath();
  ctx.roundRect(rect.x + rect.w * 0.36, rect.y + 8, rect.w * 0.28, 15, 8);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.font = `600 ${Math.round(rect.w * 0.036)}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('9:41', rect.x + rect.w * 0.08, rect.y + 16);
  ctx.textAlign = 'right';
  ctx.fillText('5G', rect.x + rect.w * 0.91, rect.y + 16);

  // "关注 | 推荐" tabs
  const tabY = rect.y + rect.h * 0.082;
  const isForYou = state.feedTab === 'foryou';
  ctx.font = `600 ${Math.round(rect.w * 0.044)}px "Noto Sans SC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = !isForYou ? '#FFFFFF' : 'rgba(255, 255, 255, 0.56)';
  ctx.fillText('关注', rect.x + rect.w * 0.39, tabY);
  ctx.fillStyle = isForYou ? '#FFFFFF' : 'rgba(255, 255, 255, 0.56)';
  ctx.fillText('推荐', rect.x + rect.w * 0.61, tabY);
  // Active tab underline
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(
    rect.x + rect.w * (isForYou ? 0.575 : 0.355),
    tabY + 11,
    rect.w * 0.07,
    2.5,
    1.5,
  );
  ctx.fill();
  ctx.restore();

  // Floating double-tap hearts inside the phone screen
  for (const ht of snap.activeHearts) {
    const age = clamp((nowMs - ht.createdMs) / 950, 0, 1);
    const hx = rect.x + ht.u * rect.w;
    const hy = rect.y + ht.v * rect.h - age * 58;
    const popScale = age < 0.18 ? lerp(0.4, 1.25, age / 0.18) : lerp(1.25, 1.0, (age - 0.18) / 0.82);
    const alpha = age < 0.6 ? 1 : 1 - (age - 0.6) / 0.4;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ht.rot);
    ctx.scale(popScale * ht.scale, popScale * ht.scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#FE2C55';
    drawHeartShape(ctx, 0, 0, 34);
    ctx.fill();
    ctx.restore();
  }

  // Bar-2 auto double-tap hearts when ghost taps during playback
  if (snap.autoLikeBurst > 0.05) {
    ctx.save();
    const u = snap.autoLikeBurst;
    ctx.translate(rect.x + rect.w * 0.52, rect.y + rect.h * 0.48 - u * 44);
    ctx.scale(0.85 + u * 0.35, 0.85 + u * 0.35);
    ctx.globalAlpha = Math.sin(u * Math.PI);
    ctx.fillStyle = '#FE2C55';
    drawHeartShape(ctx, 0, 0, 40);
    ctx.fill();
    ctx.restore();
  }

  // Swipe cue ripple when ghost prepares to flick upward during Bar 2
  if (snap.autoSwipeCue > 0.05) {
    const cueY = rect.y + rect.h * lerp(0.68, 0.38, snap.autoSwipeCue);
    const cueX = rect.x + rect.w * 0.5;
    ctx.save();
    ctx.globalAlpha = Math.sin(snap.autoSwipeCue * Math.PI) * 0.72;
    ctx.strokeStyle = '#25F4EE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cueX, cueY, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.beginPath();
    ctx.arc(cueX, cueY, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

export function createTiktokScene(): SceneModule {
  let feedCanvas: HTMLCanvasElement | null = null;
  let feedCtx: CanvasRenderingContext2D | null = null;

  return {
    era,
    init() {
      if (typeof document !== 'undefined') {
        feedCanvas = document.createElement('canvas');
        feedCtx = feedCanvas.getContext('2d');
      }
    },

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX } = renderCtx;
      const interaction = renderCtx.tiktokInteraction?.state ?? DEFAULT_TIKTOK_STATE;
      const nowMs = renderCtx.tiktokInteraction?.nowMs ?? performance.now();

      const snap = evaluateTiktokPlaybackState(interaction, eraLocalTime, nowMs);
      const activeFrag = JOURNAL_VIDEO_FRAGMENTS[snap.currentIndex];
      const nextFrag = JOURNAL_VIDEO_FRAGMENTS[snap.incomingIndex];
      const blend = clamp(Math.abs(snap.offsetNorm), 0, 1);

      // 1. Deep dark studio backdrop with reactive ambient glow echoing the active short video
      const bgGrad = ctx.createRadialGradient(
        w * 0.5 + panelOffsetX * 0.35,
        h * 0.45,
        Math.min(w, h) * 0.08,
        w * 0.5 + panelOffsetX * 0.35,
        h * 0.5,
        Math.max(w, h) * 0.82,
      );
      bgGrad.addColorStop(0, '#181B2A');
      bgGrad.addColorStop(1, '#090A10');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Soft ambient chromatic left (cyan) and right (rose/video) glow bleeds flanking the smartphone viewport
      ctx.save();
      ctx.translate(panelOffsetX * 0.45, 0);
      const glowSource = blend > 0.5 ? nextFrag.palette.accent : activeFrag.palette.accent;
      const leftAmbient = ctx.createRadialGradient(w * 0.24, h * 0.48, 20, w * 0.24, h * 0.48, w * 0.38);
      leftAmbient.addColorStop(0, 'rgba(37, 244, 238, 0.14)');
      leftAmbient.addColorStop(0.45, 'rgba(37, 244, 238, 0.05)');
      leftAmbient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = leftAmbient;
      ctx.fillRect(0, 0, w, h);

      const rightAmbient = ctx.createRadialGradient(w * 0.76, h * 0.50, 20, w * 0.76, h * 0.50, w * 0.38);
      rightAmbient.addColorStop(0, `${glowSource}26`);
      rightAmbient.addColorStop(0.42, 'rgba(254, 44, 85, 0.09)');
      rightAmbient.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rightAmbient;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      const rect = getTiktokPhoneRect(w, h, panelOffsetX);

      // 3. Sleek Smartphone Glass Bezel & Cast Shadow
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
      ctx.shadowBlur = 42;
      ctx.shadowOffsetY = 18;
      ctx.fillStyle = '#141722';
      ctx.beginPath();
      ctx.roundRect(rect.x - 8, rect.y - 8, rect.w + 16, rect.h + 16, 32);
      ctx.fill();
      ctx.restore();

      // Chromatic cyan/rose rim sheen along the titanium phone frame
      ctx.save();
      const rimGrad = ctx.createLinearGradient(rect.x - 8, rect.y, rect.x + rect.w + 8, rect.y + rect.h);
      rimGrad.addColorStop(0, 'rgba(37, 244, 238, 0.52)');
      rimGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
      rimGrad.addColorStop(1, 'rgba(254, 44, 85, 0.52)');
      ctx.strokeStyle = rimGrad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(rect.x - 7, rect.y - 7, rect.w + 14, rect.h + 14, 31);
      ctx.stroke();
      ctx.restore();

      // 4. Inner 9:16 Vertical Feed Stack with Directional Vertical Motion Blur
      if (feedCanvas && feedCtx) {
        renderFeedStackWithMotionBlur(
          ctx,
          feedCanvas,
          feedCtx,
          rect,
          snap,
          eraLocalTime,
          interaction,
          nowMs,
        );
      }

      // 5. Little Ghost crossing from the left border seam & reacting inside the TikTok frame (chromatic TikTok aura!)
      if (ghost.visibleInCorridor) {
        const gx = ghost.screenX * w;
        // Ghost drifts slightly higher inside the feed so it doesn't block the bottom captions
        const gy = ghost.screenY * h - h * 0.04;
        const gr = Math.max(34, Math.min(54, rect.w * 0.15));
        drawStyledGhost(ctx, gx, gy, ghost, {
          radius: gr,
          style: 'tiktok',
          time: eraLocalTime,
        });
      }

      // 6. Right-side Minimal External Swipe Navigation Buttons (no side explanatory text)
      const navX = rect.x + rect.w + Math.max(28, rect.w * 0.13);
      const prevY = rect.y + rect.h * 0.43;
      const nextY = rect.y + rect.h * 0.55;
      if (navX + 36 < w) {
        for (const [btnY, label, targetName] of [
          [prevY, '↓', 'prev-btn'],
          [nextY, '↑', 'next-btn'],
        ] as const) {
          const hovered = interaction.hoveredTarget === targetName;
          ctx.save();
          ctx.fillStyle = hovered ? 'rgba(37, 244, 238, 0.22)' : 'rgba(255, 255, 255, 0.08)';
          ctx.strokeStyle = hovered ? '#25F4EE' : 'rgba(255, 255, 255, 0.24)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(navX, btnY, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = hovered ? '#FFFFFF' : 'rgba(255, 255, 255, 0.84)';
          ctx.font = '700 16px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, navX, btnY + 1);
          ctx.restore();
        }
      }

      // 7. Corner Era Postage Stamp Card anchored to left margin
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    dispose() {
      feedCanvas = null;
      feedCtx = null;
    },
  };
}
