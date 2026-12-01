import { ERAS } from '../timeline/eras';
import { clamp, smoothstep } from '../timeline/timeline';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawEraStampCard } from './eraPlateRenderer';
import {
  ZOETROPE_ERA_DURATION,
  ZOETROPE_ERA_START,
  computeImpactFrameIndex,
  computeRingSlotOrder,
  evaluateStaggeredPonyMotion,
  evaluateZoetropeTimer,
} from './zoetropeTimer';
import { evaluateZoetropeEffects } from './zoetropeInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'zoetrope')!;

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

/**
 * Draws an articulated bent horse leg (upper leg -> knee/hock -> cannon bone -> hoof)
 * with smooth tapering silhouette so Muybridge ponies look genuinely graceful!
 */
function drawEquineLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  kneeX: number,
  kneeY: number,
  hoofX: number,
  hoofY: number,
  upperW: number,
  lowerW: number,
): void {
  const dx1 = kneeX - hipX;
  const dy1 = kneeY - hipY;
  const len1 = Math.hypot(dx1, dy1) || 1;
  const nx1 = (-dy1 / len1) * upperW;
  const ny1 = (dx1 / len1) * upperW;

  const dx2 = hoofX - kneeX;
  const dy2 = hoofY - kneeY;
  const len2 = Math.hypot(dx2, dy2) || 1;
  const nx2 = (-dy2 / len2) * lowerW;
  const ny2 = (dx2 / len2) * lowerW;

  ctx.beginPath();
  ctx.moveTo(hipX + nx1, hipY + ny1);
  ctx.lineTo(kneeX + nx2 * 1.15, kneeY + ny2 * 1.15);
  ctx.lineTo(hoofX + nx2 * 0.72, hoofY + ny2 * 0.72);
  // Crisp angled equine hoof silhouette
  ctx.lineTo(hoofX + (dx2 / len2) * lowerW * 1.15 + nx2 * 0.9, hoofY + (dy2 / len2) * lowerW * 1.15 + ny2 * 0.9);
  ctx.lineTo(hoofX + (dx2 / len2) * lowerW * 1.15 - nx2 * 0.9, hoofY + (dy2 / len2) * lowerW * 1.15 - ny2 * 0.9);
  ctx.lineTo(hoofX - nx2 * 0.72, hoofY - ny2 * 0.72);
  ctx.lineTo(kneeX - nx2 * 1.15, kneeY - ny2 * 1.15);
  ctx.lineTo(hipX - nx1, hipY - ny1);
  ctx.closePath();
  ctx.fill();
}

/**
 * Draws an anatomically graceful Victorian Muybridge-style galloping silhouette pony:
 * rounded chest & croup, arched neck, recognizable equine muzzle & pricked ears,
 * flowing multi-strand mane & tail, saddlecloth detail, and 4 articulated galloping legs!
 *
 * Supports optional `afterimageMode` for crisp sepia chronophotography lag echoes
 * trailing behind accelerating horses during staggered ring motion.
 */
function drawGallopingPony(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  scale: number,
  stridePhase: number,
  speedBoost: number,
  extraPitch = 0,
  afterimageMode = false,
): void {
  const s = scale;
  const f = Math.sin(stridePhase);
  const f2 = Math.cos(stridePhase);
  const bob = Math.sin(stridePhase * 2) * s * (0.055 + speedBoost * 0.014);
  const pitch = f * 0.085 + speedBoost * 0.055 + extraPitch;

  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(pitch);

  // Subtle ground dust puff beneath hooves (intensifies staggered with local speed boost!)
  if (!afterimageMode) {
    ctx.save();
    ctx.fillStyle = `rgba(116, 82, 42, ${0.22 + speedBoost * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(-s * 0.35, s * 0.52 - bob, s * (0.24 + speedBoost * 0.14), s * 0.055, 0, 0, Math.PI * 2);
    ctx.ellipse(s * 0.28, s * 0.53 - bob, s * (0.2 + speedBoost * 0.09), s * 0.045, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Far-side legs (slightly lighter sepia silhouette for crisp depth separation!)
  ctx.fillStyle = afterimageMode ? '#6B4A2B' : '#4B3420';
  // Far hindleg
  const farHindAng = stridePhase + 0.75;
  const fhKneeX = -s * 0.34 - Math.sin(farHindAng) * s * 0.16;
  const fhKneeY = s * 0.22 + Math.cos(farHindAng) * s * 0.06;
  const fhHoofX = fhKneeX - s * 0.1 - Math.sin(farHindAng - 0.55) * s * 0.22;
  const fhHoofY = s * 0.48 - Math.max(0, Math.cos(farHindAng)) * s * 0.12;
  drawEquineLeg(ctx, -s * 0.34, s * 0.04, fhKneeX, fhKneeY, fhHoofX, fhHoofY, s * 0.072, s * 0.032);

  // Far foreleg
  const farForeAng = stridePhase + Math.PI + 0.65;
  const ffKneeX = s * 0.28 + Math.sin(farForeAng) * s * 0.18;
  const ffKneeY = s * 0.22 - Math.max(0, -Math.cos(farForeAng)) * s * 0.07;
  const ffHoofX = ffKneeX + s * 0.06 + Math.sin(farForeAng + 0.45) * s * 0.22;
  const ffHoofY = s * 0.48 - Math.max(0, Math.cos(farForeAng)) * s * 0.14;
  drawEquineLeg(ctx, s * 0.28, s * 0.05, ffKneeX, ffKneeY, ffHoofX, ffHoofY, s * 0.066, s * 0.03);

  // Flowing multi-curved horse tail trailing in the wind
  ctx.fillStyle = afterimageMode ? '#593A1E' : '#25170D';
  ctx.beginPath();
  ctx.moveTo(-s * 0.44, -s * 0.11);
  ctx.bezierCurveTo(
    -s * 0.66,
    -s * 0.2 - f * s * 0.09,
    -s * 0.84,
    -s * 0.06 + f2 * s * 0.06,
    -s * (0.88 + speedBoost * 0.08),
    s * 0.12 + f * s * 0.08,
  );
  ctx.bezierCurveTo(
    -s * 0.74,
    s * 0.08,
    -s * 0.64,
    -s * 0.03,
    -s * 0.46,
    s * 0.03,
  );
  ctx.closePath();
  ctx.fill();

  // Main equine body: rounded hindquarters, muscular barrel, deep chest, arched neck & sculpted head!
  ctx.fillStyle = afterimageMode ? '#52341A' : '#24160C';
  ctx.beginPath();
  // Start at top of croup (rump)
  ctx.moveTo(-s * 0.36, -s * 0.16);
  // Swooping concave saddle back up to withers
  ctx.bezierCurveTo(-s * 0.16, -s * 0.12, s * 0.04, -s * 0.12, s * 0.2, -s * 0.18);
  // Proud arched equine neck crest up to poll
  ctx.bezierCurveTo(s * 0.34, -s * 0.34, s * 0.44, -s * 0.44, s * 0.56, -s * 0.45);
  // Pricked twin equine ears
  ctx.lineTo(s * 0.59, -s * 0.54);
  ctx.lineTo(s * 0.63, -s * 0.44);
  // Forehead & sculpted equine nose bridge down to rounded velvety muzzle
  ctx.bezierCurveTo(s * 0.7, -s * 0.41, s * 0.77, -s * 0.33, s * 0.81, -s * 0.25);
  ctx.bezierCurveTo(s * 0.82, -s * 0.21, s * 0.77, -s * 0.17, s * 0.72, -s * 0.18);
  // Jawline & rounded cheek back to throatlatch
  ctx.bezierCurveTo(s * 0.66, -s * 0.21, s * 0.62, -s * 0.22, s * 0.56, -s * 0.23);
  // Underside of neck curving smoothly into deep proud chest
  ctx.bezierCurveTo(s * 0.52, -s * 0.12, s * 0.46, s * 0.02, s * 0.36, s * 0.11);
  // Barrel / belly curve back to flank
  ctx.bezierCurveTo(s * 0.16, s * 0.18, -s * 0.14, s * 0.17, -s * 0.34, s * 0.12);
  // Muscular rounded hindquarters curving up to croup
  ctx.bezierCurveTo(-s * 0.49, s * 0.08, -s * 0.52, -s * 0.13, -s * 0.36, -s * 0.16);
  ctx.closePath();
  ctx.fill();
  if (afterimageMode) {
    ctx.strokeStyle = 'rgba(246, 229, 190, 0.42)';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  // Flowing windswept mane tufts along arched neck crest
  ctx.beginPath();
  ctx.moveTo(s * 0.53, -s * 0.45);
  ctx.bezierCurveTo(s * 0.42, -s * 0.49 - f * s * 0.04, s * 0.35, -s * 0.4, s * 0.28, -s * 0.37);
  ctx.bezierCurveTo(s * 0.22, -s * 0.38, s * 0.16, -s * 0.29, s * 0.12, -s * 0.18);
  ctx.lineTo(s * 0.24, -s * 0.18);
  ctx.bezierCurveTo(s * 0.36, -s * 0.31, s * 0.45, -s * 0.4, s * 0.53, -s * 0.45);
  ctx.closePath();
  ctx.fill();

  // Near-side articulated galloping legs (darker crisp foreground silhouette)
  ctx.fillStyle = afterimageMode ? '#4F341B' : '#1E120A';
  // Near hindleg
  const nhKneeX = -s * 0.36 - Math.sin(stridePhase) * s * 0.2;
  const nhKneeY = s * 0.21 + Math.cos(stridePhase) * s * 0.06;
  const nhHoofX = nhKneeX - s * 0.12 - Math.sin(stridePhase - 0.58) * s * 0.24;
  const nhHoofY = s * 0.49 - Math.max(0, Math.cos(stridePhase)) * s * 0.13;
  drawEquineLeg(ctx, -s * 0.34, s * 0.02, nhKneeX, nhKneeY, nhHoofX, nhHoofY, s * 0.082, s * 0.034);

  // Near foreleg
  const nfAng = stridePhase + Math.PI;
  const nfKneeX = s * 0.29 + Math.sin(nfAng) * s * 0.21;
  const nfKneeY = s * 0.21 - Math.max(0, -Math.cos(nfAng)) * s * 0.08;
  const nfHoofX = nfKneeX + s * 0.07 + Math.sin(nfAng + 0.52) * s * 0.25;
  const nfHoofY = s * 0.49 - Math.max(0, Math.cos(nfAng)) * s * 0.15;
  drawEquineLeg(ctx, s * 0.29, s * 0.03, nfKneeX, nfKneeY, nfHoofX, nfHoofY, s * 0.074, s * 0.032);

  if (!afterimageMode) {
    // Delicate Victorian engraved cream bridle, saddlecloth & bright equine eye!
    ctx.strokeStyle = 'rgba(242, 224, 184, 0.78)';
    ctx.lineWidth = 1.4;
    // Bridle & fluttering rein
    ctx.beginPath();
    ctx.moveTo(s * 0.62, -s * 0.4);
    ctx.lineTo(s * 0.76, -s * 0.25);
    ctx.moveTo(s * 0.75, -s * 0.24);
    ctx.quadraticCurveTo(s * 0.48, -s * 0.18 + f * s * 0.04, s * 0.18, -s * 0.15);
    ctx.stroke();

    // Scalloped Victorian equestrian saddlecloth outline on back
    ctx.fillStyle = 'rgba(156, 66, 43, 0.78)';
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, -s * 0.14);
    ctx.quadraticCurveTo(s * 0.02, -s * 0.11, s * 0.16, -s * 0.16);
    ctx.lineTo(s * 0.12, s * 0.02);
    ctx.quadraticCurveTo(0, s * 0.05, -s * 0.16, s * 0.01);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bright expressive eye highlight
    ctx.fillStyle = '#F7E7C4';
    ctx.beginPath();
    ctx.arc(s * 0.63, -s * 0.36, s * 0.022, 0, Math.PI * 2);
    ctx.fill();

    // Vintage engraved motion speed-lines behind hooves & croup when this pony accelerates!
    if (speedBoost > 0.12) {
      ctx.strokeStyle = `rgba(54, 34, 18, ${clamp(speedBoost * 0.78, 0, 0.85)})`;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(-s * 0.86, -s * 0.06);
      ctx.lineTo(-s * (1.24 + speedBoost * 0.36), -s * 0.06);
      ctx.moveTo(-s * 0.8, s * 0.18);
      ctx.lineTo(-s * (1.18 + speedBoost * 0.32), s * 0.18);
      ctx.moveTo(-s * 0.72, s * 0.41);
      ctx.lineTo(-s * (1.04 + speedBoost * 0.26), s * 0.41);
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws scrolling silhouetted Victorian park backdrop (iron railings, cypresses, pavilion arches)
 * along the zoetrope paper strip so the animated strip feels like an authentic 1870s lithograph!
 */
function drawVictorianStripBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  stripTop: number,
  stripBottom: number,
  trackY: number,
  drumAngle: number,
): void {
  const scrollFar = (drumAngle * 90) % 420;
  const scrollMid = (drumAngle * 145) % 240;

  // 1. Engraved Victorian guilloche diamond frieze bands along top & bottom of strip
  ctx.save();
  ctx.strokeStyle = 'rgba(72, 46, 22, 0.56)';
  ctx.lineWidth = 1.6;
  for (const bandY of [stripTop + 14, stripBottom - 16]) {
    ctx.beginPath();
    ctx.moveTo(-40, bandY - 5);
    ctx.lineTo(w + 40, bandY - 5);
    ctx.moveTo(-40, bandY + 5);
    ctx.lineTo(w + 40, bandY + 5);
    ctx.stroke();

    // Repeating diamond/bead litho frieze
    ctx.fillStyle = 'rgba(84, 52, 24, 0.42)';
    const friezeStep = 28;
    const fOff = (drumAngle * 155) % friezeStep;
    for (let x = -friezeStep * 2 + fOff; x < w + friezeStep * 2; x += friezeStep) {
      ctx.beginPath();
      ctx.moveTo(x, bandY - 4);
      ctx.lineTo(x + 5, bandY);
      ctx.lineTo(x, bandY + 4);
      ctx.lineTo(x - 5, bandY);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 2. Soft sunlit engraving horizontal hatching across upper strip sky
  ctx.strokeStyle = 'rgba(118, 84, 44, 0.14)';
  ctx.lineWidth = 1;
  for (let y = stripTop + 34; y < trackY - 38; y += 9) {
    ctx.beginPath();
    ctx.moveTo(-40, y);
    ctx.lineTo(w + 40, y);
    ctx.stroke();
  }

  // 3. Far scrolling Victorian park hills + silhouetted cypresses & iron gazebo domes
  ctx.fillStyle = 'rgba(128, 92, 50, 0.24)';
  ctx.beginPath();
  ctx.moveTo(-460, trackY + 48);
  for (let x = -460 + scrollFar; x < w + 460; x += 420) {
    ctx.quadraticCurveTo(x + 110, trackY - 54, x + 220, trackY + 6);
    ctx.quadraticCurveTo(x + 320, trackY - 34, x + 420, trackY + 18);
  }
  ctx.lineTo(w + 460, trackY + 48);
  ctx.closePath();
  ctx.fill();

  // Silhouetted Victorian cypress trees & distant bandstand domes
  ctx.fillStyle = 'rgba(92, 62, 32, 0.28)';
  for (let x = -460 + scrollFar; x < w + 460; x += 420) {
    for (const [ox, hTree] of [
      [88, 66],
      [112, 52],
      [330, 58],
    ]) {
      ctx.beginPath();
      ctx.ellipse(x + ox, trackY + 4 - hTree * 0.45, 9, hTree * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(x + 245, trackY - 22, 22, Math.PI, Math.PI * 2);
    ctx.lineTo(x + 267, trackY + 18);
    ctx.lineTo(x + 223, trackY + 18);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Midground scrolling Victorian wrought-iron park fence posts & top rail
  ctx.strokeStyle = 'rgba(74, 48, 24, 0.34)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-40, trackY + 12);
  ctx.lineTo(w + 40, trackY + 12);
  ctx.moveTo(-40, trackY + 34);
  ctx.lineTo(w + 40, trackY + 34);
  ctx.stroke();

  for (let x = -280 + scrollMid; x < w + 280; x += 30) {
    ctx.beginPath();
    ctx.moveTo(x, trackY + 6);
    ctx.lineTo(x, trackY + 46);
    ctx.stroke();
    ctx.fillStyle = 'rgba(74, 48, 24, 0.38)';
    ctx.beginPath();
    ctx.moveTo(x, trackY + 1);
    ctx.lineTo(x + 3, trackY + 7);
    ctx.lineTo(x - 3, trackY + 7);
    ctx.closePath();
    ctx.fill();
  }

  // 5. Galloping dirt track with pebble hatch lines
  ctx.fillStyle = 'rgba(92, 60, 28, 0.16)';
  ctx.fillRect(-40, trackY + 46, w + 80, stripBottom - 22 - (trackY + 46));
  ctx.strokeStyle = '#382516';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-40, trackY + 48);
  ctx.lineTo(w + 40, trackY + 48);
  ctx.stroke();

  ctx.restore();
}

export function createZoetropeScene(): SceneModule {
  return {
    era,
    init() {},

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      const { ctx, width: w, height: h, eraLocalTime, timeline, panelOffsetX } = renderCtx;

      // Continuous unquantized local era time drives smooth 60fps physical inertial recoil,
      // while the timer's internal optical shutter clock preserves authentic 12fps zoetrope crispness!
      const continuousLocalTime = clamp(
        timeline.clampedTime - ZOETROPE_ERA_START,
        0,
        ZOETROPE_ERA_DURATION,
      );
      const baseTimer = evaluateZoetropeTimer(continuousLocalTime);
      const zoeInter = renderCtx.zoetropeInteraction;
      const zoeFx = zoeInter ? evaluateZoetropeEffects(zoeInter.state, zoeInter.nowMs) : null;
      const timer = zoeFx
        ? {
            ...baseTimer,
            drumAngle: baseTimer.drumAngle + zoeFx.extraDrumAngle,
            shutterDrumAngle: baseTimer.shutterDrumAngle + zoeFx.extraDrumAngle,
            shutterPhase: baseTimer.shutterPhase + zoeFx.extraDrumAngle * 0.45,
            drumJitterX: baseTimer.drumJitterX + zoeFx.extraJitterX,
            drumJitterY: baseTimer.drumJitterY + zoeFx.extraJitterY,
            drumTiltJitterRad: baseTimer.drumTiltJitterRad + zoeFx.extraTiltJitterRad,
            inertiaShock: clamp(Math.max(baseTimer.inertiaShock, zoeFx.pushShock), 0, 1),
          }
        : baseTimer;

      const stripTop = h * 0.19;
      const stripBottom = h * 0.8;
      const trackY = h * 0.56;
      const drumCenterY = (stripTop + stripBottom) * 0.5;

      // Outer parlour mahogany backing stays steady behind the vibrating brass drum cylinder!
      const outerBg = ctx.createLinearGradient(0, 0, 0, h);
      outerBg.addColorStop(0, '#23160C');
      outerBg.addColorStop(0.18, '#3B2614');
      outerBg.addColorStop(0.5, '#2E1E10');
      outerBg.addColorStop(0.82, '#3B2614');
      outerBg.addColorStop(1, '#1E1209');
      ctx.fillStyle = outerBg;
      ctx.fillRect(0, 0, w, h);

      // Begin physically-coupled brass zoetrope cylinder group (receives underdamped recoil jitter!)
      ctx.save();
      ctx.translate(w * 0.5 + timer.drumJitterX, drumCenterY + timer.drumJitterY);
      ctx.rotate(timer.drumTiltJitterRad);
      ctx.translate(-w * 0.5, -drumCenterY);

      // 1. Warm Victorian Parlour & Burnished Brass Cylinder Backdrop (overbleed -44..w+44 prevents edge gaps!)
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#2B1D11');
      bg.addColorStop(0.14, '#5D4021');
      bg.addColorStop(0.2, '#E8D3A8');
      bg.addColorStop(0.5, '#F0DFBA');
      bg.addColorStop(0.78, '#D9BC89');
      bg.addColorStop(0.84, '#593D1F');
      bg.addColorStop(1, '#24170C');
      ctx.fillStyle = bg;
      ctx.fillRect(-44, -24, w + 88, h + 48);

      // Tactile antique parchment grain inside the viewing strip
      const tile = getMediumGrainTile('zoetrope');
      const pat = ctx.createPattern(tile, 'repeat');
      if (pat) {
        ctx.save();
        ctx.globalAlpha = 0.66;
        ctx.fillStyle = pat;
        ctx.fillRect(-44, stripTop, w + 88, stripBottom - stripTop);
        ctx.restore();
      }

      // Cylindrical inner drum shading (curved highlight in center, warm vignette on left/right edges)
      const cylShade = ctx.createLinearGradient(0, 0, w, 0);
      cylShade.addColorStop(0, 'rgba(42, 24, 10, 0.34)');
      cylShade.addColorStop(0.18, 'rgba(42, 24, 10, 0.04)');
      cylShade.addColorStop(0.5, 'rgba(255, 248, 226, 0.14)');
      cylShade.addColorStop(0.82, 'rgba(42, 24, 10, 0.04)');
      cylShade.addColorStop(1, 'rgba(42, 24, 10, 0.34)');
      ctx.fillStyle = cylShade;
      ctx.fillRect(-44, stripTop, w + 88, stripBottom - stripTop);

      // 2. Victorian Lithograph Strip Backdrop (Layer 1)
      drawVictorianStripBackdrop(ctx, w, stripTop, stripBottom, trackY, timer.shutterDrumAngle);

      // 3. Procession of Anatomically Sculpted Galloping Ponies with Pronounced Staggered Motion! (Layer 2)
      const ponySpacing = Math.max(245, w * 0.21);
      const ponyScale = Math.min(w, h) * 0.125;
      const numPonies = Math.ceil(w / ponySpacing) + 2;
      const travelPixels = timer.shutterDrumAngle * 165;
      const travelOffset = travelPixels % ponySpacing;
      const baseCellShift = Math.floor(travelPixels / ponySpacing);
      const ghostX = ghost.screenX * w;
      const ghostR = Math.max(46, Math.min(72, Math.min(w, h) * 0.075));
      // Anchor the staggered torque wave directly to the horse nearest the ghost's pushing hand!
      const impactOriginFrame = computeImpactFrameIndex(ghostX + ghostR * 1.35, ponySpacing);

      ctx.save();
      for (let i = -1; i < numPonies; i++) {
        const px = i * ponySpacing + travelOffset;

        // Engraved vertical litho plate divider + Roman numeral frame index anchored to master drum strip
        const divX = px - ponySpacing * 0.5;
        ctx.strokeStyle = 'rgba(84, 54, 26, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(divX, stripTop + 26);
        ctx.lineTo(divX, stripBottom - 26);
        ctx.stroke();
        ctx.setLineDash([]);

        const frameIdx = (((i - baseCellShift) % 12) + 12) % 12;
        ctx.fillStyle = 'rgba(72, 46, 22, 0.58)';
        ctx.font = 'italic 600 12px "Fraunces", Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText(`FIG. ${ROMAN_NUMERALS[frameIdx]}`, px, stripTop + 42);

        // Evaluate per-pony staggered acceleration lag radiating cleanly from the ghost's push point!
        const slotOrder = computeRingSlotOrder(frameIdx, impactOriginFrame);
        const stagger = evaluateStaggeredPonyMotion(timer, slotOrder, ponySpacing, i);
        const staggeredPx = px + stagger.lagOffsetPx;

        // Smoothly leave an open corridor slot around the Little Ghost (slightly wider on its pushing right side!)
        const rightClearanceBoost = timer.pushProgress * ponySpacing * 0.12;
        const relNominal = px - ghostX;
        const relStagger = staggeredPx - ghostX;
        const distNominal = relNominal > 0 ? Math.max(0, relNominal - rightClearanceBoost) : -relNominal;
        const distStagger = relStagger > 0 ? Math.max(0, relStagger - rightClearanceBoost) : -relStagger;
        const distToGhost = Math.min(distNominal, distStagger);
        if (distToGhost < ponySpacing * 0.38) continue;
        const ghostClearanceAlpha = smoothstep(ponySpacing * 0.38, ponySpacing * 0.52, distToGhost);

        // Subtle engraved registration lag line on the dirt track showing visual lag from frame center!
        if (Math.abs(stagger.lagOffsetPx) > 7) {
          ctx.save();
          ctx.globalAlpha = ghostClearanceAlpha * clamp(Math.abs(stagger.lagOffsetPx) / 52, 0.22, 0.72);
          ctx.strokeStyle = 'rgba(138, 72, 34, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.moveTo(staggeredPx, trackY + 52);
          ctx.lineTo(px, trackY + 52);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        // Layered Victorian Muybridge chronophotography sepia afterimage echoes (visualizing staggered lag & user spin!)
        const userSpeedBoost = zoeFx?.speedBoost ?? 0;
        const effAfterimageAlpha = clamp(
          Math.max(stagger.afterimageAlpha, userSpeedBoost * 0.78),
          0,
          1,
        );
        const effAfterimageTrailPx = Math.max(
          stagger.afterimageTrailPx,
          userSpeedBoost * 28,
        );
        if (effAfterimageAlpha > 0.05) {
          // Far trailing echo
          ctx.save();
          ctx.globalAlpha = ghostClearanceAlpha * effAfterimageAlpha * 0.26;
          drawGallopingPony(
            ctx,
            staggeredPx - effAfterimageTrailPx * 1.88,
            trackY,
            ponyScale * 0.99,
            stagger.staggeredStride - 0.74,
            Math.max(stagger.localSpeedBoost, userSpeedBoost) * 0.5,
            stagger.staggeredPitch * 0.55,
            true,
          );
          ctx.restore();

          // Near trailing echo
          ctx.save();
          ctx.globalAlpha = ghostClearanceAlpha * effAfterimageAlpha * 0.48;
          drawGallopingPony(
            ctx,
            staggeredPx - effAfterimageTrailPx,
            trackY,
            ponyScale,
            stagger.staggeredStride - 0.37,
            Math.max(stagger.localSpeedBoost, userSpeedBoost) * 0.75,
            stagger.staggeredPitch * 0.8,
            true,
          );
          ctx.restore();
        }

        // Crisp primary galloping pony silhouette at its staggered ring phase & position!
        ctx.save();
        ctx.globalAlpha = ghostClearanceAlpha;
        drawGallopingPony(
          ctx,
          staggeredPx,
          trackY,
          ponyScale,
          stagger.staggeredStride,
          Math.max(stagger.localSpeedBoost, userSpeedBoost),
          stagger.staggeredPitch,
          false,
        );
        ctx.restore();
      }
      ctx.restore();

      // 4. Hero Sepia-Silhouette Little Ghost floating in sync & pushing the brass drum wall in Bar 2!
      if (ghost.visibleInCorridor) {
        // Subtle inertial recoil push-back on ghost torso when palm strikes spinning brass wall
        const recoilShiftX = timer.handRecoilOffset * 7.5;
        const recoilShiftY = timer.drumJitterY * 0.32;
        const gx = ghostX + recoilShiftX;
        const gy = ghost.screenY * h + Math.sin(timer.shutterDrumAngle * 3.15) * 8 + recoilShiftY;

        const zoeGhost: GhostState =
          timer.pushProgress > 0.02 || Math.abs(timer.handRecoilOffset) > 0.02
            ? {
                ...ghost,
                tilt: ghost.tilt + timer.pushProgress * 0.16 - timer.handRecoilOffset * 0.11,
                expression: 'mischievous',
                rightHand: {
                  ...ghost.rightHand,
                  dx: clamp(
                    ghost.rightHand.dx + timer.pushProgress * 0.28 + timer.handRecoilOffset * 0.14,
                    0.35,
                    1.18,
                  ),
                  dy: ghost.rightHand.dy + timer.pushProgress * 0.08 + timer.handRecoilOffset * 0.05,
                  rotation: -0.25 * timer.pushProgress + timer.handRecoilOffset * 0.24,
                },
              }
            : ghost;

        drawStyledGhost(ctx, gx, gy, zoeGhost, {
          radius: ghostR,
          style: 'zoetrope',
          time: eraLocalTime,
        });

        // Push-impact optical starburst & brass-wall mechanical resonance arcs during inertial shock!
        const impactStrength = Math.max(timer.pushProgress, timer.inertiaShock);
        if (impactStrength > 0.08) {
          ctx.save();
          const ix = gx + ghostR * 1.24;
          const iy = gy + ghostR * 0.06;

          // Radial engraved starburst ticks
          if (timer.pushProgress > 0.1) {
            ctx.strokeStyle = `rgba(156, 66, 43, ${timer.pushProgress * 0.88})`;
            ctx.lineWidth = 2.6;
            for (let k = -2; k <= 2; k++) {
              const a = k * 0.32 + timer.handRecoilOffset * 0.08;
              ctx.beginPath();
              ctx.moveTo(ix + Math.cos(a) * 10, iy + Math.sin(a) * 10);
              ctx.lineTo(
                ix + Math.cos(a) * (26 + timer.pushProgress * 16 + timer.inertiaShock * 8),
                iy + Math.sin(a) * (26 + timer.pushProgress * 16 + timer.inertiaShock * 8),
              );
              ctx.stroke();
            }
          }

          // Concentric brass-wall damped vibration arcs radiating across the cylinder on impact!
          if (timer.inertiaShock > 0.05) {
            for (let ring = 0; ring < 3; ring++) {
              const wavePhase = (timer.impulseElapsed * 2.8 + ring * 0.32) % 1;
              const ringR = 18 + wavePhase * 86;
              const ringAlpha = timer.inertiaShock * (1 - wavePhase) * (0.78 - ring * 0.16);
              if (ringAlpha <= 0.02) continue;

              // Forward-propagating torque wave arc into the drum wall
              ctx.strokeStyle = `rgba(182, 108, 42, ${ringAlpha})`;
              ctx.lineWidth = 2.2 - ring * 0.45;
              ctx.beginPath();
              ctx.arc(ix, iy, ringR, -0.78, 0.78);
              ctx.stroke();

              // Crisp dark engraved resonance echo arc slightly offset by jitter polarity
              ctx.strokeStyle = `rgba(68, 42, 18, ${ringAlpha * 0.55})`;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.arc(ix + timer.drumJitterX * 0.35, iy, ringR + 4, -0.62, 0.62);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }

      // 4b. User Click-Push Optical Starburst & Brass Cylinder Resonance Arcs right at the clicked spot!
      if (zoeFx && zoeFx.pushShock > 0.04) {
        ctx.save();
        const ux = zoeFx.pushImpactNormX * w;
        const uy = zoeFx.pushImpactNormY * h;
        const shock = zoeFx.pushShock;

        // Engraved radial starburst ticks
        ctx.strokeStyle = `rgba(156, 66, 43, ${shock * 0.9})`;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2 + zoeFx.pushElapsedSec * 1.2;
          const r0 = 12 + (1 - shock) * 10;
          const r1 = 30 + shock * 24;
          ctx.beginPath();
          ctx.moveTo(ux + Math.cos(ang) * r0, uy + Math.sin(ang) * r0);
          ctx.lineTo(ux + Math.cos(ang) * r1, uy + Math.sin(ang) * r1);
          ctx.stroke();
        }

        // Concentric brass torque resonance rings
        for (let ring = 0; ring < 3; ring++) {
          const wavePhase = (zoeFx.pushElapsedSec * 2.4 + ring * 0.32) % 1;
          const ringR = 20 + wavePhase * 92;
          const ringAlpha = shock * (1 - wavePhase) * (0.82 - ring * 0.16);
          if (ringAlpha <= 0.02) continue;
          ctx.strokeStyle = `rgba(176, 98, 34, ${ringAlpha})`;
          ctx.lineWidth = 2.2 - ring * 0.45;
          ctx.beginPath();
          ctx.arc(ux, uy, ringR, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 5. Fast-Sweeping Translucent Vertical Black Optical Shutter Slits (3 interactive modes!)
      ctx.save();
      const shutterMode = zoeFx?.shutterMode ?? 'standard';
      const slitSpacing =
        shutterMode === 'wide' ? w * 0.38 : shutterMode === 'rapid' ? w * 0.145 : w * 0.25;
      const slitW =
        shutterMode === 'wide' ? w * 0.022 : shutterMode === 'rapid' ? w * 0.036 : w * 0.044;
      const slitPeakAlpha =
        shutterMode === 'wide' ? 0.26 : shutterMode === 'rapid' ? 0.62 : 0.56;
      const slitShift = (timer.shutterPhase * 195) % slitSpacing;
      for (let sx = -slitSpacing - 44 + slitShift; sx < w + slitSpacing + 44; sx += slitSpacing) {
        const slitGrad = ctx.createLinearGradient(sx, 0, sx + slitW, 0);
        slitGrad.addColorStop(0, `rgba(18, 12, 7, ${slitPeakAlpha * 0.42})`);
        slitGrad.addColorStop(0.2, `rgba(14, 9, 5, ${slitPeakAlpha})`);
        slitGrad.addColorStop(0.8, `rgba(14, 9, 5, ${slitPeakAlpha})`);
        slitGrad.addColorStop(1, `rgba(18, 12, 7, ${slitPeakAlpha * 0.42})`);
        ctx.fillStyle = slitGrad;
        ctx.fillRect(sx, stripTop, slitW, stripBottom - stripTop);
      }

      // Top & Bottom Burnished Brass Zoetrope Drum Rims with Decorative Knurling, Rivets & Impact Resonance!
      const rimFlash = Math.max(
        zoeFx?.shutterRimFlash ?? 0,
        zoeInter?.state.hoveredTarget === 'brass-rim' ? 0.35 : 0,
      );
      const drawBrassRim = (ry: number, rh: number) => {
        const brassGrad = ctx.createLinearGradient(0, ry, 0, ry + rh);
        brassGrad.addColorStop(0, '#3D2712');
        brassGrad.addColorStop(0.24, '#B98C47');
        brassGrad.addColorStop(0.48, rimFlash > 0.1 ? '#FFF0C2' : '#F2D392');
        brassGrad.addColorStop(0.76, '#9B6F32');
        brassGrad.addColorStop(1, '#3B2511');
        ctx.fillStyle = brassGrad;
        ctx.fillRect(-44, ry, w + 88, rh);

        ctx.strokeStyle = '#24160A';
        ctx.lineWidth = 2;
        ctx.strokeRect(-44, ry, w + 88, rh);

        // Specular bevel pinstripe (shimmers subtly under impact tremor or shutter mode click!)
        ctx.strokeStyle = `rgba(255, 240, 200, ${0.45 + timer.inertiaShock * 0.3 + rimFlash * 0.38})`;
        ctx.lineWidth = 1 + timer.inertiaShock * 0.7 + rimFlash * 1.1;
        ctx.beginPath();
        ctx.moveTo(-44, ry + 5);
        ctx.lineTo(w + 44, ry + 5);
        ctx.stroke();

        // Faint metallic double-struck vibration ghost line along the rim edge during high inertial shock
        if (timer.inertiaShock > 0.12) {
          ctx.strokeStyle = `rgba(242, 211, 146, ${timer.inertiaShock * 0.42})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-44, ry + rh + timer.drumJitterY * 0.55);
          ctx.lineTo(w + 44, ry + rh + timer.drumJitterY * 0.55);
          ctx.stroke();
        }

        // Brass rivets scrolling in sync with drum rotation!
        const rivetStep = 84;
        const rOff = (timer.drumAngle * 95) % rivetStep;
        for (let rx = -rivetStep - 44 + rOff; rx < w + rivetStep + 44; rx += rivetStep) {
          ctx.fillStyle = '#33200E';
          ctx.beginPath();
          ctx.arc(rx, ry + rh * 0.5, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#E5BE76';
          ctx.beginPath();
          ctx.arc(rx - 0.6, ry + rh * 0.5 - 0.6, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFF3D2';
          ctx.beginPath();
          ctx.arc(rx - 1.8, ry + rh * 0.5 - 1.8, 1.5 + timer.inertiaShock * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawBrassRim(stripTop - 26, 28);
      drawBrassRim(stripBottom - 2, 28);
      ctx.restore();

      // End physically-coupled vibrating brass drum group
      ctx.restore();

      // 6. Fixed Corner Stamp Card (anchored rock-steady so drum jitter pops visually!)
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();
    },

    dispose() {},
  };
}
