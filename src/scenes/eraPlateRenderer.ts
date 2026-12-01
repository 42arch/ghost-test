import type { EraMetadata } from '../timeline/eras';
import { getMediumGrainTile } from '../textures/proceduralTextures';
import { drawStyledGhost } from '../rig/ghostRenderer';
import type { GhostState } from '../rig/ghostRig';
import type { SceneRenderContext } from './types';

/**
 * Draws the era's tactile corner postage stamp / circular postmark title card
 * with adaptive palette, Chinese name, English name, and year.
 */
export function drawEraStampCard(
  ctx: CanvasRenderingContext2D,
  era: EraMetadata,
  width: number,
  height: number,
): void {
  if (era.ghostStyle === 'pixel8bit') {
    drawPixel8BitStampCard(ctx, era, width, height);
    return;
  }

  const { palette } = era;
  const padX = Math.max(24, width * 0.032);
  const padY = Math.max(22, height * 0.036);
  const cardW = Math.min(312, Math.max(248, width * 0.23));
  const cardH = 88;

  ctx.save();
  ctx.translate(padX, padY);

  // Subtle paper drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.26)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;

  // Perforated stamp outer body
  ctx.fillStyle = palette.stampBg;
  ctx.beginPath();
  ctx.roundRect(0, 0, cardW, cardH, 3);
  ctx.fill();
  ctx.restore();

  // Crisp perforated teeth notch accents along top & bottom edges
  ctx.save();
  ctx.fillStyle = palette.bgDeep;
  const step = 12;
  for (let x = 8; x < cardW - 4; x += step) {
    ctx.beginPath();
    ctx.arc(x, 0, 2.5, 0, Math.PI * 2);
    ctx.arc(x, cardH, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let y = 10; y < cardH - 4; y += step) {
    ctx.beginPath();
    ctx.arc(0, y, 2.5, 0, Math.PI * 2);
    ctx.arc(cardW, y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Subtle crisp outer rim so dark-mode stamps stand out cleanly against deep backgrounds
  ctx.strokeStyle = palette.stampInk;
  ctx.globalAlpha = 0.18;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(0.5, 0.5, cardW - 1, cardH - 1, 3);
  ctx.stroke();

  // Inner editorial hairline frame
  ctx.strokeStyle = palette.stampInk;
  ctx.globalAlpha = 0.34;
  ctx.lineWidth = 1;
  ctx.strokeRect(8.5, 8.5, cardW - 17, cardH - 17);
  ctx.globalAlpha = 1;

  // Era index + year row (clean unboxed metadata)
  ctx.fillStyle = palette.stampInk;
  ctx.globalAlpha = 0.84;
  ctx.font = '500 11px "JetBrains Mono", monospace';
  const numStr = `NO.${era.index.toString().padStart(2, '0')}`;
  ctx.fillText(`${numStr}  ·  ${era.yearLabel}  ·  ${era.mediumLabel}`, 16, 26);

  // Chinese title in refined editorial serif
  ctx.globalAlpha = 1;
  ctx.font = '600 19px "Noto Serif SC", "Songti SC", Georgia, serif';
  ctx.fillText(era.zhName, 16, 52);

  // English subtitle
  ctx.globalAlpha = 0.82;
  ctx.font = 'italic 400 11.5px "Fraunces", Georgia, serif';
  ctx.fillText(era.enName, 16, 71);

  // Subtle circular cancellation postmark on right side of stamp
  ctx.save();
  ctx.translate(cardW - 34, cardH * 0.52);
  ctx.rotate(-0.18);
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.stroke();

  // Wavy cancellation lines
  ctx.beginPath();
  for (let row = -6; row <= 6; row += 6) {
    ctx.moveTo(-28, row);
    ctx.quadraticCurveTo(-20, row - 3, -12, row);
  }
  ctx.stroke();

  ctx.fillStyle = palette.accent;
  ctx.font = '600 9px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(era.index.toString().padStart(2, '0'), 0, 3);
  ctx.restore();

  ctx.restore();
}

/**
 * Draws an authentic 8-bit pixel-art postage stamp & stepped pixel postmark title card
 * for Era 14 (no smooth arcs, no rounded corners, no blurry shadows).
 */
function drawPixel8BitStampCard(
  ctx: CanvasRenderingContext2D,
  era: EraMetadata,
  width: number,
  height: number,
): void {
  const p = 3; // crisp 3x3px NES-scale logical pixel grid
  const padX = Math.round(Math.max(24, width * 0.032));
  const padY = Math.round(Math.max(22, height * 0.036));
  const cols = Math.min(106, Math.max(86, Math.round((width * 0.228) / p)));
  const rows = 30; // 90px tall
  const cardW = cols * p;
  const cardH = rows * p;

  const block = (gx: number, gy: number, gw: number, gh: number, col: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(gx * p), Math.round(gy * p), Math.round(gw * p), Math.round(gh * p));
  };

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(padX, padY);

  // 1. Hard stepped pixel drop shadow (classic 8-bit shadow, zero blur)
  ctx.fillStyle = 'rgba(14, 24, 68, 0.58)';
  ctx.fillRect(2 * p, 2 * p, cardW, cardH);

  // 2. Stepped pixel stamp perforations around all 4 edges (warm cream teeth + dark ink outline)
  for (let x = 1; x < cols - 1; x += 3) {
    // Top & bottom perforated paper tabs
    block(x, 0, 2, 1, '#0E1228');
    block(x, 1, 2, 1, '#FAF0CE');
    block(x, rows - 1, 2, 1, '#0E1228');
    block(x, rows - 2, 2, 1, '#FAF0CE');
  }
  for (let y = 2; y < rows - 2; y += 3) {
    // Left & right perforated paper tabs
    block(0, y, 1, 2, '#0E1228');
    block(1, y, 1, 2, '#FAF0CE');
    block(cols - 1, y, 1, 2, '#0E1228');
    block(cols - 2, y, 1, 2, '#FAF0CE');
  }

  // 3. Outer dark cartridge rim + cream paper inner frame + midnight navy body
  block(1, 1, cols - 2, rows - 2, '#0E1228');
  block(2, 2, cols - 4, rows - 4, '#FAF0CE');
  block(3, 3, cols - 6, rows - 6, '#0E1228');
  block(4, 4, cols - 8, rows - 8, '#171E3E');

  // 4. Inner 8-bit beveled pixel frame (gold top/left highlight, deep slate-blue bottom/right)
  block(4, 4, cols - 8, 1, '#FCC438');
  block(4, 4, 1, rows - 8, '#FCC438');
  block(4, rows - 5, cols - 8, 1, '#B86A14');
  block(cols - 5, 4, 1, rows - 8, '#B86A14');

  // Corner 1-pixel golden rivets tucked cleanly into frame corners
  block(5, 5, 1, 1, '#FFF4B8');
  block(cols - 6, 5, 1, 1, '#FFF4B8');
  block(5, rows - 6, 1, 1, '#FFF4B8');
  block(cols - 6, rows - 6, 1, 1, '#FFF4B8');

  // Subtle retro header pixel divider band inside the stamp
  block(7, 11.5, cols - 27, 1, '#2B3970');

  // 5. Crisp 8-bit pixel badge "[10]" + metadata line
  block(8, 6, 7, 4, '#EC4028');
  block(8, 6, 7, 1, '#FF8B6B');
  ctx.fillStyle = '#FFFDF5';
  ctx.font = '700 9.5px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(era.index.toString().padStart(2, '0'), Math.round(11.5 * p), Math.round(8.2 * p));

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = '700 10.5px "JetBrains Mono", monospace';
  const metaText = `${era.yearLabel} · ${era.mediumLabel}`;
  ctx.fillStyle = '#090C1C';
  ctx.fillText(metaText, 17 * p + 2, 10 * p + 2);
  ctx.fillStyle = '#7CE6FF';
  ctx.fillText(metaText, 17 * p, 10 * p);

  // 6. Main title with hard 2px pixel drop shadow
  ctx.font = '700 18px "Noto Sans SC", "PingFang SC", sans-serif';
  ctx.fillStyle = '#090C1C';
  ctx.fillText(era.zhName, 8 * p + 2, 18.5 * p + 2);
  ctx.fillStyle = '#FCE084';
  ctx.fillText(era.zhName, 8 * p, 18.5 * p);

  // 7. English cartridge subtitle in pixel uppercase
  ctx.font = '700 10px "JetBrains Mono", monospace';
  const enUpper = era.enName.toUpperCase();
  ctx.fillStyle = '#090C1C';
  ctx.fillText(enUpper, 8 * p + 2, 24.0 * p + 2);
  ctx.fillStyle = '#B8DCFF';
  ctx.fillText(enUpper, 8 * p, 24.0 * p);

  // 8. 8-Bit Stepped Pixel Postmark Stamp (right side: octagonal pixel ring + zigzag pixel bars)
  const pmCx = cols - 12;
  const pmCy = 15;
  ctx.save();
  ctx.globalAlpha = 0.88;

  // Stepped pixel circle (radius ~6 grid blocks)
  const ringPixels: Array<[number, number]> = [
    [-2, -6], [-1, -6], [0, -6], [1, -6], [2, -6],
    [-4, -5], [-3, -5], [3, -5], [4, -5],
    [-5, -4], [-5, -3], [5, -4], [5, -3],
    [-6, -2], [-6, -1], [-6, 0], [-6, 1], [-6, 2],
    [6, -2], [6, -1], [6, 0], [6, 1], [6, 2],
    [-5, 3], [-5, 4], [5, 3], [5, 4],
    [-4, 5], [-3, 5], [3, 5], [4, 5],
    [-2, 6], [-1, 6], [0, 6], [1, 6], [2, 6],
  ];
  for (const [rx, ry] of ringPixels) {
    block(pmCx + rx, pmCy + ry, 1, 1, '#F25A38');
  }

  // Stepped inner dotted pixel ring (radius ~4)
  for (const [rx, ry] of [
    [-2, -4], [0, -4], [2, -4],
    [-4, -2], [4, -2],
    [-4, 0], [4, 0],
    [-4, 2], [4, 2],
    [-2, 4], [0, 4], [2, 4],
  ]) {
    block(pmCx + rx, pmCy + ry, 1, 1, '#FCC438');
  }

  // 3 stepped square-wave cancellation pixel bars extending left of the postmark
  for (const rowOff of [-3, 0, 3]) {
    for (let stepX = 0; stepX < 6; stepX++) {
      const waveY = stepX % 2 === 0 ? 0 : -1;
      block(pmCx - 7 - stepX, pmCy + rowOff + waveY, 1, 1, '#F25A38');
    }
  }

  // Mini 8-bit pixel star / coin spark right inside the postmark center
  block(pmCx, pmCy - 2, 1, 5, '#FCE084');
  block(pmCx - 2, pmCy, 5, 1, '#FCE084');
  block(pmCx - 1, pmCy - 1, 3, 3, '#FFF8D0');
  block(pmCx, pmCy, 1, 1, '#F25A38');

  ctx.restore();
  ctx.restore();
}

/**
 * Draws an architectural / media-specific curated Stage-1 midground composition
 * so every single era already feels like an authentic, atmospheric museum specimen plate
 * with 3 depth layers (textured backdrop + curated motif + floating atmosphere + ghost).
 */
function drawEraAtmosphericMotif(
  ctx: CanvasRenderingContext2D,
  era: EraMetadata,
  w: number,
  h: number,
  t: number,
  interactPhase: number,
): void {
  const { palette } = era;
  const cx = w * 0.64;
  const cy = h * 0.52;
  const scale = Math.min(w, h) * 0.34;

  ctx.save();

  // Soft dramatic rim/stage glow behind the midground motif
  const stageGlow = ctx.createRadialGradient(cx, cy, scale * 0.08, cx, cy, scale * 1.75);
  stageGlow.addColorStop(0, `${palette.accent}42`);
  stageGlow.addColorStop(0.5, `${palette.primary}38`);
  stageGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = stageGlow;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural framing arches / rules unique per medium family
  ctx.strokeStyle = palette.secondary;
  ctx.globalAlpha = 0.42;
  ctx.lineWidth = 2;

  if (era.index === 2) {
    // Gothic pointed lancet arches with jewel-toned translucent glass panes
    for (let i = -1; i <= 1; i++) {
      const ax = w * (0.5 + i * 0.25);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ax - scale * 0.34, h * 0.92);
      ctx.lineTo(ax - scale * 0.34, h * 0.42);
      ctx.quadraticCurveTo(ax - scale * 0.34, h * 0.14, ax, h * 0.08);
      ctx.quadraticCurveTo(ax + scale * 0.34, h * 0.14, ax + scale * 0.34, h * 0.42);
      ctx.lineTo(ax + scale * 0.34, h * 0.92);
      ctx.closePath();
      ctx.fillStyle = i === 0 ? 'rgba(148, 34, 58, 0.32)' : 'rgba(38, 92, 168, 0.36)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(227, 169, 59, 0.48)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    }
    // Diagonal sunlit caustic beam across cathedral glass
    const beam = ctx.createLinearGradient(w * 0.15, h * 0.1, w * 0.85, h * 0.88);
    beam.addColorStop(0, 'rgba(255, 218, 128, 0.16)');
    beam.addColorStop(0.5, 'rgba(116, 206, 255, 0.18)');
    beam.addColorStop(1, 'rgba(224, 96, 134, 0.12)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, 0);
    ctx.lineTo(w * 0.42, 0);
    ctx.lineTo(w * 0.86, h);
    ctx.lineTo(w * 0.56, h);
    ctx.closePath();
    ctx.fill();
  } else if (era.index === 4) {
    // Celestial meridian & ecliptic arcs
    ctx.beginPath();
    ctx.arc(w * 0.55, h * 0.52, scale * 1.15, 0, Math.PI * 2);
    ctx.arc(w * 0.55, h * 0.52, scale * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2 + t * 0.03;
      ctx.beginPath();
      ctx.moveTo(w * 0.55 + Math.cos(ang) * scale * 0.4, h * 0.52 + Math.sin(ang) * scale * 0.4);
      ctx.lineTo(w * 0.55 + Math.cos(ang) * scale * 1.25, h * 0.52 + Math.sin(ang) * scale * 1.25);
      ctx.stroke();
    }
  } else if (era.index === 6 || era.index === 15) {
    // Architectural compass arcs / viewport ruler ticks
    ctx.beginPath();
    ctx.arc(cx, cy, scale * 0.86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(w * 0.12, cy);
    ctx.lineTo(w * 0.88, cy);
    ctx.moveTo(cx, h * 0.14);
    ctx.lineTo(cx, h * 0.86);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (era.index === 11) {
    // Perspective retro checkerboard floor lines
    const horizonY = h * 0.6;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    for (let i = -8; i <= 8; i++) {
      ctx.moveTo(w * 0.5 + i * 34, horizonY);
      ctx.lineTo(w * 0.5 + i * 190, h);
    }
    for (let r = 1; r <= 6; r++) {
      const y = horizonY + Math.pow(r / 6, 1.75) * (h - horizonY);
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  } else {
    // Curated museum folio framing lines & concentric medallion
    ctx.strokeRect(w * 0.06, h * 0.12, w * 0.88, h * 0.76);
    ctx.beginPath();
    ctx.arc(cx, cy, scale * 0.72, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Interactive target medallion that responds gently during Bar 2 (interactPhase > 0)
  const reactScale = 1 + interactPhase * 0.12 * Math.sin(t * 7);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(reactScale, reactScale);
  ctx.globalAlpha = 0.34 + interactPhase * 0.42;
  ctx.strokeStyle = palette.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, scale * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  if (interactPhase > 0.05) {
    // Expanding interaction resonance rings
    for (let ring = 0; ring < 2; ring++) {
      const p = (t * 0.8 + ring * 0.5) % 1;
      ctx.globalAlpha = (1 - p) * interactPhase * 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, scale * (0.34 + p * 0.42), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();

  // Layer 3: Gentle ambient floating atmospheric motes (keeps every frame alive)
  ctx.globalAlpha = 1;
  for (let i = 0; i < 18; i++) {
    const seed = era.index * 97 + i * 31;
    const mx = ((Math.sin(seed * 1.7) * 0.5 + 0.5) * w + t * (10 + (i % 5) * 4)) % w;
    const my =
      ((Math.cos(seed * 2.3) * 0.5 + 0.5) * h + Math.sin(t * 1.4 + seed) * 14 + h) % h;
    const mr = 1.2 + (i % 3) * 0.9;
    ctx.fillStyle = i % 2 === 0 ? palette.accent : palette.ink;
    ctx.globalAlpha = 0.16 + 0.16 * Math.sin(t * 2.4 + i);
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders a complete Stage-1 Era Plate (rich textured backdrop + architectural depth layer +
 * adaptive stamp title card + styled Little Ghost + quiet archival plate caption).
 */
export function renderStage1EraPlate(
  era: EraMetadata,
  renderCtx: SceneRenderContext,
  ghost: GhostState,
): void {
  const { ctx, width: w, height: h, eraLocalTime, panelOffsetX } = renderCtx;
  const { palette } = era;

  // 1. Rich multi-stop backdrop gradient (never flat default fills)
  const bgGrad = ctx.createRadialGradient(
    w * 0.52 + panelOffsetX * 0.35,
    h * 0.45,
    Math.min(w, h) * 0.08,
    w * 0.5 + panelOffsetX * 0.35,
    h * 0.5,
    Math.max(w, h) * 0.82,
  );
  bgGrad.addColorStop(0, palette.bg);
  bgGrad.addColorStop(1, palette.bgDeep);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // 2. Medium-specific procedural tactile grain tile (parallaxed gently with camera)
  const tile = getMediumGrainTile(era.ghostStyle);
  const pattern = ctx.createPattern(tile, 'repeat');
  if (pattern) {
    ctx.save();
    ctx.translate(panelOffsetX * 0.5, 0);
    ctx.fillStyle = pattern;
    ctx.fillRect(-panelOffsetX * 0.5 - w, 0, w * 3, h);
    ctx.restore();
  }

  // 3. Curated architectural midground & ambient living particles scrolled smoothly with panel
  ctx.save();
  ctx.translate(panelOffsetX * 0.45, 0);
  drawEraAtmosphericMotif(ctx, era, w, h, eraLocalTime, ghost.interactPhase);
  ctx.restore();

  // 4. Hero Little Ghost rendered in THIS era's medium style at its viewport screen coordinate
  if (ghost.visibleInCorridor) {
    const ghostX = ghost.screenX * w;
    const ghostY = ghost.screenY * h;
    const ghostRadius = Math.max(42, Math.min(68, Math.min(w, h) * 0.072));
    drawStyledGhost(ctx, ghostX, ghostY, ghost, {
      radius: ghostRadius,
      style: era.ghostStyle,
      time: eraLocalTime,
    });
  }

  // 5. Corner Postage Stamp / Postmark Title Card anchored to the panel's left margin
  ctx.save();
  ctx.translate(panelOffsetX, 0);
  drawEraStampCard(ctx, era, w, h);
  ctx.restore();

  // 7. Soft atmospheric edge vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.36, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.20)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
}
