import type { GhostStyleId } from '../timeline/eras';
import type { GhostState } from './ghostRig';

export interface GhostDrawOptions {
  /** Base radius in pixels */
  radius: number;
  style: GhostStyleId;
  /** Optional scale override (e.g., for miniature previews) */
  detailScale?: number;
  /** Scene local time for subtle shimmer/stitch/glow animations */
  time: number;
  /** Optional 0..1 sine-wave horizontal CRT deflection warp (for Era 12 oscilloscope) */
  waveWarp?: number;
  /** Optional 0..1 Lissajous harmonic lock morph amount (for Era 12 oscilloscope) */
  lissajousAura?: number;
  /** Optional 0..1 wave-tuning probe hand reach amount (for Era 12 oscilloscope) */
  tweakWave?: number;
  /** Optional 0..1 Egyptian mural bent-arm pose override (hides default floating nub hands) */
  egyptPose?: number;
}

/**
 * Traces the hero Little Ghost's smooth continuous cubic-Bézier silhouette
 * with rounded head, softly tapered cloak shoulders, and 4 flowing trailing wave lobes.
 * Zero stiff zigzags or primitive cutouts.
 */
export function traceGhostBodyPath(
  ctx: CanvasRenderingContext2D,
  r: number,
  ghost: GhostState,
): void {
  const [l0, l1, l2, l3] = ghost.hemLobes;
  const trail = ghost.hemTrail * r * 0.22;

  const topY = -r * 1.12;
  const sideX = r * 0.88;
  const shoulderY = -r * 0.25;
  const hemY = r * 0.96;

  // Hem anchor points (5 peaks/valleys across 4 smooth wave lobes)
  const leftHemX = -sideX * 0.96 + trail;
  const rightHemX = sideX * 0.96 + trail * 0.7;
  const span = rightHemX - leftHemX;

  const x0 = rightHemX;
  const y0 = hemY + l3 * r * 0.11;

  const x1 = leftHemX + span * 0.75;
  const y1 = hemY + l2 * r * 0.12;

  const x2 = leftHemX + span * 0.5;
  const y2 = hemY + l1 * r * 0.13;

  const x3 = leftHemX + span * 0.25;
  const y3 = hemY + l0 * r * 0.12;

  const x4 = leftHemX;
  const y4 = hemY + l0 * r * 0.08;

  ctx.beginPath();
  // Start at top crown
  ctx.moveTo(0, topY);
  // Smooth dome right side -> flowing shoulder -> right hem corner
  ctx.bezierCurveTo(
    sideX * 0.62,
    topY,
    sideX * 1.02,
    -r * 0.68,
    sideX * 0.94,
    shoulderY,
  );
  ctx.bezierCurveTo(
    sideX * 0.9,
    r * 0.28,
    rightHemX + r * 0.08,
    r * 0.68,
    x0,
    y0,
  );

  // 4-wave silky cloth drape along bottom hem (right to left)
  const waveDepth = r * 0.2;
  ctx.bezierCurveTo(
    x0 - span * 0.07,
    y0 + waveDepth,
    x1 + span * 0.07,
    y1 + waveDepth * 0.9,
    x1,
    y1 - waveDepth * 0.22,
  );
  ctx.bezierCurveTo(
    x1 - span * 0.07,
    y1 + waveDepth * 1.05,
    x2 + span * 0.07,
    y2 + waveDepth * 1.05,
    x2,
    y2 - waveDepth * 0.28,
  );
  ctx.bezierCurveTo(
    x2 - span * 0.07,
    y2 + waveDepth * 1.0,
    x3 + span * 0.07,
    y3 + waveDepth * 1.0,
    x3,
    y3 - waveDepth * 0.24,
  );
  ctx.bezierCurveTo(
    x3 - span * 0.07,
    y3 + waveDepth * 0.9,
    x4 + span * 0.08,
    y4 + waveDepth * 0.85,
    x4,
    y4,
  );

  // Left flowing cloak back up to top crown
  ctx.bezierCurveTo(
    leftHemX - r * 0.1,
    r * 0.66,
    -sideX * 0.92,
    r * 0.25,
    -sideX * 0.94,
    shoulderY,
  );
  ctx.bezierCurveTo(
    -sideX * 1.02,
    -r * 0.68,
    -sideX * 0.62,
    topY,
    0,
    topY,
  );
  ctx.closePath();
}

/**
 * Evaluates the hero ghost silhouette as a dense sampled polyline with optional
 * horizontal analog sine-wave deflection warp (`waveWarp`) for the 1970s P31 CRT oscilloscope.
 */
function sampleOscilloscopeGhostPoints(
  r: number,
  ghost: GhostState,
  time: number,
  waveWarp: number,
): Array<[number, number]> {
  const [l0, l1, l2, l3] = ghost.hemLobes;
  const trail = ghost.hemTrail * r * 0.22;

  const topY = -r * 1.12;
  const sideX = r * 0.88;
  const shoulderY = -r * 0.25;
  const hemY = r * 0.96;

  const leftHemX = -sideX * 0.96 + trail;
  const rightHemX = sideX * 0.96 + trail * 0.7;
  const span = rightHemX - leftHemX;

  const x0 = rightHemX;
  const y0 = hemY + l3 * r * 0.11;
  const x1 = leftHemX + span * 0.75;
  const y1 = hemY + l2 * r * 0.12;
  const x2 = leftHemX + span * 0.5;
  const y2 = hemY + l1 * r * 0.13;
  const x3 = leftHemX + span * 0.25;
  const y3 = hemY + l0 * r * 0.12;
  const x4 = leftHemX;
  const y4 = hemY + l0 * r * 0.08;
  const waveDepth = r * 0.2;

  type CubicSeg = [number, number, number, number, number, number, number, number];
  const segments: CubicSeg[] = [
    [0, topY, sideX * 0.62, topY, sideX * 1.02, -r * 0.68, sideX * 0.94, shoulderY],
    [sideX * 0.94, shoulderY, sideX * 0.9, r * 0.28, rightHemX + r * 0.08, r * 0.68, x0, y0],
    [x0, y0, x0 - span * 0.07, y0 + waveDepth, x1 + span * 0.07, y1 + waveDepth * 0.9, x1, y1 - waveDepth * 0.22],
    [x1, y1 - waveDepth * 0.22, x1 - span * 0.07, y1 + waveDepth * 1.05, x2 + span * 0.07, y2 + waveDepth * 1.05, x2, y2 - waveDepth * 0.28],
    [x2, y2 - waveDepth * 0.28, x2 - span * 0.07, y2 + waveDepth * 1.0, x3 + span * 0.07, y3 + waveDepth * 1.0, x3, y3 - waveDepth * 0.24],
    [x3, y3 - waveDepth * 0.24, x3 - span * 0.07, y3 + waveDepth * 0.9, x4 + span * 0.08, y4 + waveDepth * 0.85, x4, y4],
    [x4, y4, leftHemX - r * 0.1, r * 0.66, -sideX * 0.92, r * 0.25, -sideX * 0.94, shoulderY],
    [-sideX * 0.94, shoulderY, -sideX * 1.02, -r * 0.68, -sideX * 0.62, topY, 0, topY],
  ];

  const stepsPerSeg = 10;
  const pts: Array<[number, number]> = [];
  for (const [p0x, p0y, c1x, c1y, c2x, c2y, p3x, p3y] of segments) {
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const mt = 1 - t;
      const bx =
        mt * mt * mt * p0x +
        3 * mt * mt * t * c1x +
        3 * mt * t * t * c2x +
        t * t * t * p3x;
      const by =
        mt * mt * mt * p0y +
        3 * mt * mt * t * c1y +
        3 * mt * t * t * c2y +
        t * t * t * p3y;
      const warpDx =
        waveWarp > 0.001
          ? Math.sin((by / r) * 5.2 + time * 13.0) * r * 0.24 * waveWarp
          : 0;
      pts.push([bx + warpDx, by]);
    }
  }
  return pts;
}

function tracePointLoop(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

/**
 * Draws a smooth rounded mitten-like mini ghost hand using cubic curves.
 */
function drawMiniHand(
  ctx: CanvasRenderingContext2D,
  r: number,
  dx: number,
  dy: number,
  rot: number,
  fill: string | CanvasGradient,
  stroke: string | null,
  lineWidth: number,
): void {
  ctx.save();
  ctx.translate(dx * r, dy * r);
  ctx.rotate(rot);

  const hr = r * 0.21;
  ctx.beginPath();
  ctx.moveTo(-hr * 0.9, 0);
  ctx.bezierCurveTo(-hr * 0.9, -hr * 0.85, hr * 0.95, -hr * 0.85, hr * 1.15, -hr * 0.1);
  ctx.bezierCurveTo(hr * 1.25, hr * 0.45, hr * 0.55, hr * 0.95, -hr * 0.15, hr * 0.78);
  ctx.bezierCurveTo(-hr * 0.7, hr * 0.68, -hr * 0.9, hr * 0.4, -hr * 0.9, 0);
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws the expressive bean eyes with catchlights, blink/wink, and subtle blush cheeks.
 */
function drawGhostFace(
  ctx: CanvasRenderingContext2D,
  r: number,
  ghost: GhostState,
  eyeColor: string,
  highlightColor: string,
  cheekColor: string | null,
  pieCutEyes = false,
): void {
  const gx = ghost.lookX * r * 0.13;
  const gy = ghost.lookY * r * 0.08 - r * 0.22;
  const eyeSep = r * 0.31;
  const eyeW = r * 0.125;
  const eyeH = r * 0.175;

  // Soft warm rosy cheek hints
  if (cheekColor) {
    ctx.save();
    ctx.fillStyle = cheekColor;
    ctx.beginPath();
    ctx.ellipse(gx - eyeSep * 1.45, gy + r * 0.16, r * 0.14, r * 0.085, 0, 0, Math.PI * 2);
    ctx.ellipse(gx + eyeSep * 1.45, gy + r * 0.16, r * 0.14, r * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const drawSingleEye = (cx: number, cy: number, closeAmount: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    if (closeAmount > 0.55) {
      // Happy curved closed/winking arc
      ctx.strokeStyle = eyeColor;
      ctx.lineWidth = Math.max(2, r * 0.068);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, eyeH * 0.25, eyeW * 1.15, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      const openScaleY = Math.max(0.18, 1 - closeAmount * 1.4);
      ctx.scale(1, openScaleY);
      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      if (pieCutEyes) {
        // 1930s rubber-hose pie-cut eyes
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, eyeH * 0.92, 0.25, Math.PI * 2 - 0.55);
        ctx.closePath();
      } else {
        ctx.ellipse(0, 0, eyeW, eyeH, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      // Tiny lively catchlight sparkle
      if (!pieCutEyes && openScaleY > 0.5) {
        ctx.fillStyle = highlightColor;
        ctx.beginPath();
        ctx.ellipse(-eyeW * 0.28, -eyeH * 0.34, eyeW * 0.34, eyeH * 0.28, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  };

  drawSingleEye(gx - eyeSep * 0.5 + r * 0.05, gy, ghost.blink);
  drawSingleEye(gx + eyeSep * 0.5 + r * 0.05, gy, Math.max(ghost.blink, ghost.winkRight));

  // Subtle mischievous / delighted little smile during Bar-2 or cruising
  if (ghost.expression === 'mischievous' || ghost.expression === 'delighted' || ghost.expression === 'wink') {
    ctx.save();
    ctx.strokeStyle = eyeColor;
    ctx.lineWidth = Math.max(1.5, r * 0.048);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const my = gy + r * 0.2;
    const mx = gx + r * 0.05;
    if (ghost.expression === 'mischievous') {
      ctx.moveTo(mx - r * 0.09, my);
      ctx.quadraticCurveTo(mx + r * 0.02, my + r * 0.09, mx + r * 0.12, my - r * 0.02);
    } else {
      ctx.arc(mx, my - r * 0.02, r * 0.095, 0.15 * Math.PI, 0.85 * Math.PI);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Renders the hero Little Ghost in the exact visual language of the given medium style.
 */
export function drawStyledGhost(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ghost: GhostState,
  options: GhostDrawOptions,
): void {
  const { radius: r, style, time } = options;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ghost.tilt);
  ctx.scale(ghost.scaleX, ghost.scaleY);

  // Soft ambient contact glow / drop shadow beneath ghost (medium-adaptive)
  if (
    style !== 'tassili' &&
    style !== 'renaissanceParchment' &&
    style !== 'cyanotype' &&
    style !== 'devtools' &&
    style !== 'lowpoly' &&
    style !== 'bauhaus' &&
    style !== 'oscilloscope'
  ) {
    ctx.save();
    const shadowGrad = ctx.createRadialGradient(0, r * 1.42, r * 0.1, 0, r * 1.42, r * 0.95);
    shadowGrad.addColorStop(
      0,
      style === 'neon' || style === 'particles'
        ? 'rgba(110, 236, 255, 0.22)'
        : 'rgba(20, 15, 10, 0.18)',
    );
    shadowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(0, r * 1.42, r * 0.88, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  switch (style) {
    case 'tassili': {
      // Sahara Tassili kaolin chalk & burnt-ochre rock painting ghost (dry-brush pigment embedded in sandstone)
      traceGhostBodyPath(ctx, r, ghost);
      ctx.fillStyle = 'rgba(244, 231, 203, 0.86)';
      ctx.fill();

      // Clipped dry-brush mineral chalk & ochre pigment grain inside silhouette
      ctx.save();
      traceGhostBodyPath(ctx, r, ghost);
      ctx.clip();
      let seed = 111;
      const nextRand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      const scale = r / 48;
      for (let i = 0; i < 95; i++) {
        ctx.fillStyle =
          i % 3 === 0 ? 'rgba(176, 94, 48, 0.24)' : 'rgba(255, 248, 232, 0.36)';
        const px = (nextRand() - 0.5) * r * 2.25;
        const py = (nextRand() - 0.42) * r * 2.5;
        ctx.fillRect(px, py, (3.6 + nextRand() * 4.8) * scale, (2.6 + nextRand() * 3.8) * scale);
      }
      ctx.restore();

      // Double rough burnt-ochre hand-painted contour (solid + broken dry-brush echo)
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = '#7a2b16';
      ctx.lineWidth = Math.max(3.2, r * 0.082);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(122, 43, 22, 0.44)';
      ctx.lineWidth = Math.max(1.5, r * 0.036);
      ctx.setLineDash([7 * scale, 5 * scale]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Chalk-filled hands with bold burnt-ochre outline
      drawMiniHand(
        ctx,
        r,
        ghost.leftHand.dx,
        ghost.leftHand.dy,
        ghost.leftHand.rotation,
        'rgba(244, 231, 203, 0.88)',
        '#7a2b16',
        Math.max(2.6, r * 0.064),
      );
      drawMiniHand(
        ctx,
        r,
        ghost.rightHand.dx,
        ghost.rightHand.dy,
        ghost.rightHand.rotation,
        'rgba(244, 231, 203, 0.88)',
        '#7a2b16',
        Math.max(2.6, r * 0.064),
      );
      // Matte dark mineral umber eyes (no glossy catchlight) + warm ochre-sienna cheeks
      drawGhostFace(ctx, r, ghost, '#481b0f', '#481b0f', 'rgba(180, 68, 36, 0.34)');
      break;
    }

    case 'clay': {
      // Embossed wet terracotta clay relief ghost with warm top-left highlight & bottom-right bevel shadow
      ctx.save();
      ctx.shadowColor = 'rgba(54, 29, 12, 0.45)';
      ctx.shadowBlur = r * 0.22;
      ctx.shadowOffsetX = r * 0.09;
      ctx.shadowOffsetY = r * 0.1;
      traceGhostBodyPath(ctx, r, ghost);
      const grad = ctx.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, '#E7C8A3');
      grad.addColorStop(0.55, '#CFA274');
      grad.addColorStop(1, '#9E6E44');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = 'rgba(82, 46, 22, 0.65)';
      ctx.lineWidth = Math.max(2, r * 0.045);
      ctx.stroke();

      // Inner clay rim specular & subtle damp terracotta brow highlight
      ctx.save();
      ctx.scale(0.92, 0.92);
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = 'rgba(255, 238, 214, 0.5)';
      ctx.lineWidth = Math.max(1.2, r * 0.025);
      ctx.stroke();

      const dampSheen = ctx.createRadialGradient(-r * 0.32, -r * 0.54, r * 0.04, -r * 0.24, -r * 0.45, r * 0.48);
      dampSheen.addColorStop(0, 'rgba(255, 244, 224, 0.42)');
      dampSheen.addColorStop(0.55, 'rgba(255, 236, 206, 0.14)');
      dampSheen.addColorStop(1, 'rgba(255, 236, 206, 0)');
      ctx.fillStyle = dampSheen;
      ctx.beginPath();
      ctx.ellipse(-r * 0.24, -r * 0.48, r * 0.34, r * 0.22, -0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#D9B186', '#6F4222', 2);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#E1BD94', '#6F4222', 2);
      drawGhostFace(ctx, r, ghost, '#3D2212', '#F3DFC3', 'rgba(166, 78, 46, 0.25)');
      break;
    }

    case 'egyptPapyrus': {
      // Ancient Egyptian papyrus linen-ivory spirit with comedic deadpan kohl expression (no collar)
      traceGhostBodyPath(ctx, r, ghost);
      const linen = ctx.createLinearGradient(-r * 0.85, -r, r * 0.9, r);
      linen.addColorStop(0, '#FBF4E0');
      linen.addColorStop(0.58, '#F3E4C2');
      linen.addColorStop(1, '#E1C896');
      ctx.fillStyle = linen;
      ctx.fill();

      // Subtle clipped horizontal papyrus fiber streaks
      ctx.save();
      traceGhostBodyPath(ctx, r, ghost);
      ctx.clip();

      ctx.strokeStyle = 'rgba(148, 102, 42, 0.14)';
      ctx.lineWidth = Math.max(1, r * 0.02);
      for (let fy = -r * 1.05; fy <= r * 1.05; fy += r * 0.17) {
        ctx.beginPath();
        ctx.moveTo(-r, fy);
        ctx.lineTo(r, fy);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp dark mineral-carbon mural contour
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = '#2A1B0E';
      ctx.lineWidth = Math.max(2.6, r * 0.062);
      ctx.stroke();

      // Subtle inner ochre contour echo
      ctx.save();
      ctx.scale(0.95, 0.95);
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = 'rgba(182, 128, 48, 0.34)';
      ctx.lineWidth = Math.max(1.1, r * 0.024);
      ctx.stroke();
      ctx.restore();

      const egyptPose = options.egyptPose ?? 0;
      const egyptPoseFade = Math.max(0, 1 - egyptPose * 1.4);
      if (egyptPoseFade > 0.02) {
        ctx.save();
        ctx.globalAlpha *= egyptPoseFade;
        drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#F5E7C6', '#2A1B0E', 2.2);
        drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#F8EED2', '#2A1B0E', 2.2);
        ctx.restore();
      }

      // Normal cute dot eyes by default (Bar 1 approach, catching hat, Bar 3 exit & scepter ritual),
      // switching cleanly into iconic deadpan Egyptian mural kohl eyes ONLY during the Bar-2 pose!
      const poseFaceT = Math.max(0, Math.min(1, (egyptPose - 0.12) / 0.38));
      const poseFaceAlpha = poseFaceT * poseFaceT * (3 - 2 * poseFaceT);
      const normalFaceAlpha = 1 - poseFaceAlpha;

      if (normalFaceAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha *= normalFaceAlpha;
        drawGhostFace(ctx, r, ghost, '#2A1B0E', '#FFFDF5', 'rgba(218, 114, 88, 0.24)');
        ctx.restore();
      }

      if (poseFaceAlpha > 0.02) {
        ctx.save();
        ctx.globalAlpha *= poseFaceAlpha;
        const faceX = ghost.lookX * r * 0.05;
        const faceY = ghost.lookY * r * 0.03 - r * 0.15;
        const eyeSep = r * 0.42;
        const eyeRx = r * 0.18;
        const eyeRy = r * 0.095;
        const blinkScale = Math.max(0.14, 1 - ghost.blink * 0.86);

        // Subtle warm blush hints
        ctx.fillStyle = 'rgba(210, 102, 76, 0.2)';
        ctx.beginPath();
        ctx.ellipse(faceX - eyeSep * 0.72, faceY + r * 0.15, r * 0.11, r * 0.065, 0, 0, Math.PI * 2);
        ctx.ellipse(faceX + eyeSep * 0.72, faceY + r * 0.15, r * 0.11, r * 0.065, 0, 0, Math.PI * 2);
        ctx.fill();

        for (const side of [-1, 1]) {
          const ex = faceX + side * eyeSep * 0.5;
          const ey = faceY;
          const curRy = eyeRy * blinkScale;

          // Clean white almond sclera (wide and clear like Egyptian wall fresco)
          ctx.fillStyle = '#FFFDF5';
          ctx.strokeStyle = '#1F140A';
          ctx.lineWidth = Math.max(1.8, r * 0.04);
          ctx.beginPath();
          ctx.moveTo(ex - eyeRx, ey);
          ctx.quadraticCurveTo(ex, ey - curRy * 1.4, ex + eyeRx, ey);
          ctx.quadraticCurveTo(ex, ey + curRy * 1.35, ex - eyeRx, ey);
          ctx.closePath();
          ctx.fill();

          // Centered dark kohl iris + crisp catchlight
          ctx.save();
          ctx.clip();
          ctx.fillStyle = '#1D1209';
          ctx.beginPath();
          ctx.arc(ex, ey, r * 0.066, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#FFFDF5';
          ctx.beginPath();
          ctx.arc(ex - r * 0.02, ey - r * 0.018, r * 0.02, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Crisp kohl almond rim + classic Egyptian outward eyeliner wing
          ctx.strokeStyle = '#1F140A';
          ctx.lineWidth = Math.max(1.8, r * 0.042);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(ex - eyeRx, ey);
          ctx.quadraticCurveTo(ex, ey - curRy * 1.4, ex + eyeRx, ey);
          ctx.quadraticCurveTo(ex, ey + curRy * 1.35, ex - eyeRx, ey);
          ctx.stroke();

          // Outward kohl liner tail
          ctx.beginPath();
          ctx.moveTo(ex + side * eyeRx * 0.95, ey - curRy * 0.05);
          ctx.lineTo(ex + side * (eyeRx + r * 0.13), ey - curRy * 0.14);
          ctx.stroke();

          // Clean deadpan arched Egyptian kohl eyebrows
          ctx.lineWidth = Math.max(1.7, r * 0.038);
          ctx.beginPath();
          ctx.moveTo(ex - eyeRx * 0.92, ey - r * 0.155);
          ctx.quadraticCurveTo(ex, ey - r * 0.215, ex + eyeRx * 0.96, ey - r * 0.15);
          ctx.stroke();
        }

        // Iconic deadpan horizontal mural mouth ("—") matching the video pose
        ctx.strokeStyle = '#1F140A';
        ctx.lineWidth = Math.max(1.9, r * 0.042);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(faceX - r * 0.085, faceY + r * 0.215);
        ctx.lineTo(faceX + r * 0.085, faceY + r * 0.215);
        ctx.stroke();

        ctx.restore();
      }
      break;
    }

    case 'renaissanceParchment': {
      // Da Vinci iron-gall sepia quill, biacca white chalk & sanguigna sketch ghost on calfskin vellum
      traceGhostBodyPath(ctx, r, ghost);
      const vellum = ctx.createRadialGradient(-r * 0.34, -r * 0.48, r * 0.08, r * 0.08, r * 0.05, r * 1.28);
      vellum.addColorStop(0, 'rgba(255, 250, 236, 0.84)');
      vellum.addColorStop(0.56, 'rgba(242, 228, 198, 0.68)');
      vellum.addColorStop(0.86, 'rgba(218, 192, 148, 0.56)');
      vellum.addColorStop(1, 'rgba(196, 166, 122, 0.52)');
      ctx.fillStyle = vellum;
      ctx.fill();

      // Clipped Da Vinci left-handed curved hatching, cross-hatching & biacca white-chalk highlights
      ctx.save();
      traceGhostBodyPath(ctx, r, ghost);
      ctx.clip();

      // Soft bistre wash shadow crescent along right flank & lower hem folds
      const bistreWash = ctx.createLinearGradient(-r * 0.1, -r * 0.6, r * 0.96, r * 0.9);
      bistreWash.addColorStop(0, 'rgba(132, 86, 46, 0)');
      bistreWash.addColorStop(0.55, 'rgba(132, 86, 46, 0.06)');
      bistreWash.addColorStop(1, 'rgba(110, 68, 34, 0.24)');
      ctx.fillStyle = bistreWash;
      ctx.fillRect(-r * 1.1, -r * 1.2, r * 2.2, r * 2.4);

      // Biacca (white chalk) highlight strokes on upper-left brow & crown
      ctx.strokeStyle = 'rgba(255, 252, 244, 0.58)';
      ctx.lineWidth = Math.max(1.1, r * 0.024);
      ctx.lineCap = 'round';
      for (let i = 0; i < 8; i++) {
        const y0 = -r * 0.92 + i * Math.max(3.6, r * 0.078);
        ctx.beginPath();
        ctx.moveTo(-r * 0.68 + i * r * 0.03, y0);
        ctx.quadraticCurveTo(-r * 0.42, y0 - r * 0.09, -r * 0.14 + i * r * 0.02, y0 - r * 0.16);
        ctx.stroke();
      }

      // Primary curved Da Vinci left-handed parallel quill hatching along shaded right side
      ctx.strokeStyle = 'rgba(72, 44, 24, 0.36)';
      ctx.lineWidth = Math.max(0.72, r * 0.015);
      const step = Math.max(3.4, r * 0.072);
      for (let i = 0; i < 22; i++) {
        const y0 = -r * 0.96 + i * step;
        const xStart = i < 5 ? r * (0.34 - i * 0.045) : r * (0.14 + Math.sin(i * 0.6) * 0.04);
        const spanX = r * (0.68 + ((i * 7) % 3) * 0.06);
        ctx.beginPath();
        ctx.moveTo(xStart, y0);
        ctx.quadraticCurveTo(
          xStart + spanX * 0.5,
          y0 - r * 0.16,
          xStart + spanX,
          y0 - r * 0.34,
        );
        ctx.stroke();
      }

      // Secondary diagonal cross-hatching in deep right-flank & bottom hem crease
      ctx.strokeStyle = 'rgba(66, 38, 20, 0.25)';
      ctx.lineWidth = Math.max(0.65, r * 0.013);
      for (let i = 0; i < 11; i++) {
        const y0 = -r * 0.18 + i * step * 1.08;
        ctx.beginPath();
        ctx.moveTo(r * 0.36, y0);
        ctx.quadraticCurveTo(r * 0.66, y0 + r * 0.14, r * 0.98, y0 + r * 0.24);
        ctx.stroke();
      }

      // Delicate vertical drape shading lines tucked into the 4 bottom cloak valleys
      ctx.strokeStyle = 'rgba(74, 46, 26, 0.28)';
      for (const valleyFrac of [-0.46, 0, 0.46]) {
        const vx = valleyFrac * r;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(vx + k * r * 0.045, r * 0.62);
          ctx.quadraticCurveTo(vx + k * r * 0.03, r * 0.84, vx + k * r * 0.05, r * 1.08);
          ctx.stroke();
        }
      }

      // Faint sanguigna red-chalk anatomical proportion centerline & brow-level cross-tick
      ctx.strokeStyle = 'rgba(154, 58, 40, 0.26)';
      ctx.lineWidth = Math.max(0.75, r * 0.014);
      ctx.setLineDash([3.5, 4]);
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.lineTo(0, r * 1.15);
      ctx.moveTo(-r * 0.95, -r * 0.22);
      ctx.lineTo(r * 0.95, -r * 0.22);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Delicate multi-pass iron-gall sepia quill contour (variable sketched ink, NOT a thick cartoon outline)
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = 'rgba(64, 38, 22, 0.82)';
      ctx.lineWidth = Math.max(1.2, r * 0.026);
      ctx.stroke();

      // Fine split-nib under-sketch echo slightly offset
      ctx.translate(1.1, 0.75);
      ctx.scale(0.992, 1.004);
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = 'rgba(96, 60, 34, 0.36)';
      ctx.lineWidth = Math.max(0.75, r * 0.015);
      ctx.stroke();
      ctx.restore();

      // Sketchy sanguigna chalk tangent ticks near crown & shoulders (draftsman construction marks)
      ctx.save();
      ctx.strokeStyle = 'rgba(154, 58, 40, 0.3)';
      ctx.lineWidth = Math.max(0.75, r * 0.014);
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 1.12);
      ctx.lineTo(r * 0.42, -r * 1.12);
      ctx.moveTo(-r * 0.96, -r * 0.22);
      ctx.lineTo(-r * 0.86, -r * 0.22);
      ctx.moveTo(r * 0.86, -r * 0.22);
      ctx.lineTo(r * 0.96, -r * 0.22);
      ctx.stroke();
      ctx.restore();

      // Hand-sketched pen-and-wash hands with fine sepia quill lines & shading ticks
      const drawSketchedHand = (dx: number, dy: number, rot: number, fillTone: string) => {
        drawMiniHand(ctx, r, dx, dy, rot, fillTone, 'rgba(64, 38, 22, 0.82)', Math.max(1.05, r * 0.022));
        ctx.save();
        ctx.translate(dx * r, dy * r);
        ctx.rotate(rot);
        ctx.strokeStyle = 'rgba(72, 44, 24, 0.35)';
        ctx.lineWidth = Math.max(0.65, r * 0.013);
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(-r * 0.05, k * r * 0.045);
          ctx.lineTo(r * 0.12, k * r * 0.045 - r * 0.03);
          ctx.stroke();
        }
        ctx.restore();
      };
      drawSketchedHand(ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, 'rgba(245, 232, 204, 0.78)');
      drawSketchedHand(ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, 'rgba(250, 240, 218, 0.82)');

      // Fine sanguigna red-chalk diagonal shading strokes for cheeks (replaces flat cartoon pink ovals)
      const faceX = ghost.lookX * r * 0.13;
      const faceY = ghost.lookY * r * 0.08 - r * 0.22;
      const eyeSep = r * 0.31;
      ctx.save();
      ctx.strokeStyle = 'rgba(158, 60, 42, 0.38)';
      ctx.lineWidth = Math.max(0.75, r * 0.015);
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const chX = faceX + side * eyeSep * 1.42;
        const chY = faceY + r * 0.15;
        for (let s = -2; s <= 2; s++) {
          ctx.beginPath();
          ctx.moveTo(chX + s * r * 0.026 - r * 0.03, chY + r * 0.035);
          ctx.lineTo(chX + s * r * 0.026 + r * 0.03, chY - r * 0.035);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Iron-gall sepia ink eyes with warm parchment catchlight (no flat pink cheek ovals)
      drawGhostFace(ctx, r, ghost, '#3A2314', '#F8EED8', null);
      break;
    }

    case 'stainedGlass': {
      // Translucent opalescent stained-glass ghost segmented with bold dark lead cames
      ctx.save();
      ctx.shadowColor = 'rgba(135, 220, 255, 0.45)';
      ctx.shadowBlur = r * 0.45;
      traceGhostBodyPath(ctx, r, ghost);
      const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.45, r * 0.1, 0, 0, r * 1.25);
      grad.addColorStop(0, 'rgba(255, 252, 240, 0.94)');
      grad.addColorStop(0.55, 'rgba(214, 236, 250, 0.86)');
      grad.addColorStop(1, 'rgba(154, 198, 236, 0.82)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      // Internal lead-came mosaic lines clipped to silhouette
      ctx.save();
      traceGhostBodyPath(ctx, r, ghost);
      ctx.clip();
      ctx.strokeStyle = '#181920';
      ctx.lineWidth = Math.max(2.5, r * 0.055);
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.18);
      ctx.quadraticCurveTo(0, r * 0.04, r, r * 0.24);
      ctx.moveTo(-r * 0.12, r * 0.12);
      ctx.lineTo(-r * 0.28, r * 1.15);
      ctx.moveTo(r * 0.28, r * 0.15);
      ctx.lineTo(r * 0.36, r * 1.15);
      ctx.stroke();
      ctx.restore();

      // Outer thick lead-came frame
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = '#14151B';
      ctx.lineWidth = Math.max(3.5, r * 0.085);
      ctx.stroke();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#E5F2FC', '#14151B', 3);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#F5FAFF', '#14151B', 3);
      drawGhostFace(ctx, r, ghost, '#141724', '#FFFFFF', 'rgba(229, 128, 146, 0.28)');
      break;
    }

    case 'embroidery': {
      // Suzhou silk interlocking long-and-short stitch (套针交织) ghost with braided gold couching & tack stitches
      ctx.save();
      ctx.shadowColor = 'rgba(12, 28, 24, 0.34)';
      ctx.shadowBlur = r * 0.16;
      ctx.shadowOffsetX = r * 0.05;
      ctx.shadowOffsetY = r * 0.07;
      traceGhostBodyPath(ctx, r, ghost);
      const silk = ctx.createLinearGradient(-r * 0.9, -r * 1.1, r * 0.9, r);
      silk.addColorStop(0, '#FCF8EE');
      silk.addColorStop(0.45, '#F2E8D4');
      silk.addColorStop(0.82, '#E2D2B4');
      silk.addColorStop(1, '#CEBC98');
      ctx.fillStyle = silk;
      ctx.fill();
      ctx.restore();

      // Multi-layer interlocking Suzhou long-and-short stitches (套针交织) batched into 4 crisp paths
      ctx.save();
      traceGhostBodyPath(ctx, r, ghost);
      ctx.clip();

      const stitchLen = Math.max(9, r * 0.23);
      const rowStep = Math.max(3.6, r * 0.072);
      const colStep = stitchLen * 0.8;

      const lightSegs: number[] = [];
      const midSegs: number[] = [];
      const coreSegs: number[] = [];
      const dimples: number[] = [];

      let rowIdx = 0;
      for (let y = -r * 1.16; y <= r * 1.12; y += rowStep) {
        const xOffset = (rowIdx % 2) * (colStep * 0.5) + ((rowIdx * 17) % 5) * 0.5;
        const curveTilt = (y / r) * 0.14;
        let colIdx = 0;
        for (let x = -r * 1.05 + xOffset; x <= r * 1.05; x += colStep) {
          // Uncorrelated per-stitch hash for authentic staggered silk floss variation (no banding!)
          const raw = Math.sin(rowIdx * 127.1 + colIdx * 311.7 + 19.3) * 43758.5453;
          const h01 = raw - Math.floor(raw);
          const hash = h01 * 2 - 1;
          const len = stitchLen * (0.78 + h01 * 0.34);
          const ang = 0.22 + curveTilt + (x / r) * 0.15 + hash * 0.06;
          const dx = Math.cos(ang) * len * 0.5;
          const dy = Math.sin(ang) * len * 0.5;

          dimples.push(x - dx, y - dy, x + dx, y + dy);
          if (h01 > 0.36) {
            lightSegs.push(x - dx, y - dy, x + dx, y + dy);
            if (h01 > 0.62) {
              coreSegs.push(x - dx * 0.62, y - dy * 0.62 - 0.45, x + dx * 0.62, y + dy * 0.62 - 0.45);
            }
          } else {
            midSegs.push(x - dx, y - dy, x + dx, y + dy);
          }
          colIdx++;
        }
        rowIdx++;
      }

      // Batched recessed needle-entry dimple dots
      ctx.fillStyle = 'rgba(128, 106, 74, 0.22)';
      ctx.beginPath();
      for (let i = 0; i < dimples.length; i += 2) {
        ctx.rect(dimples[i] - 0.7, dimples[i + 1] - 0.7, 1.4, 1.4);
      }
      ctx.fill();

      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.3, rowStep * 0.5);
      ctx.strokeStyle = 'rgba(232, 218, 192, 0.76)';
      ctx.beginPath();
      for (let i = 0; i < midSegs.length; i += 4) {
        ctx.moveTo(midSegs[i], midSegs[i + 1]);
        ctx.lineTo(midSegs[i + 2], midSegs[i + 3]);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 253, 247, 0.88)';
      ctx.beginPath();
      for (let i = 0; i < lightSegs.length; i += 4) {
        ctx.moveTo(lightSegs[i], lightSegs[i + 1]);
        ctx.lineTo(lightSegs[i + 2], lightSegs[i + 3]);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 255, 252, 0.65)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (let i = 0; i < coreSegs.length; i += 4) {
        ctx.moveTo(coreSegs[i], coreSegs[i + 1]);
        ctx.lineTo(coreSegs[i + 2], coreSegs[i + 3]);
      }
      ctx.stroke();

      // Layer B: Soft celadon-gold interlocking hem accent threads along bottom 4 lobes (苏绣晕色套针)
      ctx.strokeStyle = 'rgba(154, 194, 180, 0.44)';
      ctx.lineWidth = Math.max(1.2, r * 0.025);
      ctx.beginPath();
      for (let x = -r * 0.92; x <= r * 0.92; x += Math.max(3.8, r * 0.078)) {
        const wobble = Math.sin(x * 0.18) * r * 0.04;
        ctx.moveTo(x, r * 0.48 + wobble);
        ctx.lineTo(x + r * 0.05, r * 1.15);
      }
      ctx.stroke();
      ctx.restore();

      // Braided gold couching perimeter (盘金锁边): dark-gold underlay + bright twisted gold + tack stitches
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = '#8F6A2B';
      ctx.lineWidth = Math.max(3.0, r * 0.072);
      ctx.stroke();

      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = '#E6C36E';
      ctx.lineWidth = Math.max(2.0, r * 0.048);
      ctx.stroke();

      // Periodic perpendicular couching tack stitches (钉线针脚) holding the gold cord flat!
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = '#6B491A';
      ctx.lineWidth = Math.max(3.2, r * 0.076);
      ctx.setLineDash([1.6, Math.max(6.5, r * 0.14)]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Embroidered silk mini hands with interlocking stitch highlight & gold couching trim
      const drawStitchedHand = (dx: number, dy: number, rot: number) => {
        drawMiniHand(ctx, r, dx, dy, rot, '#F8F0DF', '#9C7430', 2.4);
        drawMiniHand(ctx, r, dx, dy, rot, 'rgba(255, 252, 244, 0.45)', '#E6C36E', 1.3);
        ctx.save();
        ctx.translate(dx * r, dy * r);
        ctx.rotate(rot);
        ctx.strokeStyle = 'rgba(220, 198, 156, 0.72)';
        ctx.lineWidth = 1.1;
        for (let k = -2; k <= 2; k++) {
          ctx.beginPath();
          ctx.moveTo(-r * 0.12, k * r * 0.045);
          ctx.lineTo(r * 0.13, k * r * 0.045 + r * 0.02);
          ctx.stroke();
        }
        ctx.restore();
      };
      drawStitchedHand(ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation);
      drawStitchedHand(ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation);

      // Stitched crimson-coral silk rosy cheeks (radial embroidery floss stitches)
      const faceX = ghost.lookX * r * 0.13;
      const faceY = ghost.lookY * r * 0.08 - r * 0.22;
      const cheekSep = r * 0.45;
      ctx.save();
      ctx.strokeStyle = 'rgba(196, 86, 74, 0.52)';
      ctx.lineWidth = Math.max(1.2, r * 0.024);
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        const cx = faceX + side * cheekSep + r * 0.05;
        const cy = faceY + r * 0.16;
        for (let sIdx = -2; sIdx <= 2; sIdx++) {
          const sx = cx + sIdx * r * 0.042;
          ctx.beginPath();
          ctx.moveTo(sx - r * 0.03, cy - r * 0.045);
          ctx.lineTo(sx + r * 0.03, cy + r * 0.045);
          ctx.stroke();
        }
      }
      ctx.restore();

      drawGhostFace(ctx, r, ghost, '#261E19', '#FFFDF8', null);
      break;
    }

    case 'zoetrope': {
      // Warm sepia optical silhouette ghost with antique ivory outline
      traceGhostBodyPath(ctx, r, ghost);
      ctx.fillStyle = '#2B1E14';
      ctx.fill();
      ctx.strokeStyle = '#F2DFBD';
      ctx.lineWidth = Math.max(2, r * 0.05);
      ctx.stroke();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#2B1E14', '#F2DFBD', 1.8);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#2B1E14', '#F2DFBD', 1.8);
      drawGhostFace(ctx, r, ghost, '#F6E8CC', '#FFFFFF', null);
      break;
    }

    case 'cyanotype': {
      // Prussian blue architectural section drawing with dashed white outline & dimension arrows
      traceGhostBodyPath(ctx, r, ghost);
      ctx.fillStyle = 'rgba(232, 245, 255, 0.14)';
      ctx.fill();

      // Section hatch lines
      ctx.save();
      traceGhostBodyPath(ctx, r, ghost);
      ctx.clip();
      ctx.strokeStyle = 'rgba(224, 242, 255, 0.28)';
      ctx.lineWidth = 1;
      for (let d = -r * 2.4; d < r * 2.4; d += 8) {
        ctx.beginPath();
        ctx.moveTo(d, -r * 1.4);
        ctx.lineTo(d + r * 1.6, r * 1.4);
        ctx.stroke();
      }
      ctx.restore();

      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = '#EDF6FE';
      ctx.lineWidth = Math.max(2, r * 0.045);
      ctx.setLineDash([r * 0.16, r * 0.08]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Live H: dimension line on the right side
      const hCm = Math.round(42 + ghost.interactPhase * 16 + Math.sin(time * 9) * ghost.interactPhase * 3);
      ctx.strokeStyle = 'rgba(220, 240, 255, 0.8)';
      ctx.lineWidth = 1.2;
      const dimX = r * 1.28;
      ctx.beginPath();
      ctx.moveTo(dimX, -r * 1.1);
      ctx.lineTo(dimX, r * 1.0);
      ctx.moveTo(dimX - 5, -r * 1.1);
      ctx.lineTo(dimX + 5, -r * 1.1);
      ctx.moveTo(dimX - 5, r * 1.0);
      ctx.lineTo(dimX + 5, r * 1.0);
      ctx.stroke();
      ctx.fillStyle = '#EDF6FE';
      ctx.font = `500 ${Math.max(10, Math.round(r * 0.23))}px "JetBrains Mono", monospace`;
      ctx.fillText(`H: ${hCm}cm`, dimX + 7, 4);

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, 'rgba(232,245,255,0.2)', '#EDF6FE', 1.6);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, 'rgba(232,245,255,0.2)', '#EDF6FE', 1.6);
      drawGhostFace(ctx, r, ghost, '#F4FAFF', '#1B4978', null);
      break;
    }

    case 'bauhaus': {
      // Refined minimalist constructivist dome + geometric balance
      traceGhostBodyPath(ctx, r, ghost);
      ctx.fillStyle = '#F9F5EB';
      ctx.fill();
      ctx.strokeStyle = '#1B1A18';
      ctx.lineWidth = Math.max(2.6, r * 0.058);
      ctx.stroke();

      // Primary-color bauhaus accent arc inside lower hem
      ctx.save();
      traceGhostBodyPath(ctx, r, ghost);
      ctx.clip();
      ctx.fillStyle = '#DFA72A';
      ctx.beginPath();
      ctx.arc(-r * 0.48, r * 0.68, r * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#C7382B', '#1B1A18', 2.2);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#224C85', '#1B1A18', 2.2);
      drawGhostFace(ctx, r, ghost, '#1A1917', '#FFFFFF', null);
      break;
    }

    case 'rubberhose': {
      // 1930s monochrome ink cel with pie-cut eyes and thick brush ink line
      traceGhostBodyPath(ctx, r, ghost);
      const cel = ctx.createRadialGradient(-r * 0.25, -r * 0.35, r * 0.1, 0, 0, r * 1.2);
      cel.addColorStop(0, '#F5F0E3');
      cel.addColorStop(0.75, '#E4DCC8');
      cel.addColorStop(1, '#CFC5AE');
      ctx.fillStyle = cel;
      ctx.fill();
      ctx.strokeStyle = '#191714';
      ctx.lineWidth = Math.max(3.2, r * 0.08);
      ctx.stroke();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#F5F0E3', '#191714', 2.6);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#F5F0E3', '#191714', 2.6);
      drawGhostFace(ctx, r, ghost, '#191714', '#F5F0E3', null, true);
      break;
    }

    case 'halftone': {
      // 1960s CMYK comic print ghost with bold black ink line + cyan dot shading
      traceGhostBodyPath(ctx, r, ghost);
      ctx.fillStyle = '#FFFDF7';
      ctx.fill();

      ctx.save();
      traceGhostBodyPath(ctx, r, ghost);
      ctx.clip();
      ctx.fillStyle = 'rgba(43, 125, 168, 0.34)';
      for (let y = -r * 0.1; y < r * 1.2; y += 7) {
        for (let x = -r; x < r; x += 7) {
          if (x + y * 0.35 > -r * 0.1) {
            ctx.beginPath();
            ctx.arc(x, y, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = '#141312';
      ctx.lineWidth = Math.max(3.2, r * 0.08);
      ctx.stroke();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#FFFDF7', '#141312', 2.6);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#FFFDF7', '#141312', 2.6);
      drawGhostFace(ctx, r, ghost, '#141312', '#FFFFFF', 'rgba(212, 72, 59, 0.32)');
      break;
    }

    case 'oscilloscope': {
      // P31 phosphor green CRT vector ghost that smoothly morphs into a 3:4 Lissajous vortex at Bar-2 lock
      const warp = options.waveWarp ?? 0;
      const lissAmt = Math.max(0, Math.min(1, options.lissajousAura ?? 0));
      const tweakWave = Math.max(0, Math.min(1, options.tweakWave ?? 0));
      const smooth01 = (e0: number, e1: number, v: number) => {
        const t = Math.max(0, Math.min(1, (v - e0) / Math.max(1e-5, e1 - e0)));
        return t * t * (3 - 2 * t);
      };

      // Smooth organic crossfade between vector ghost outline (+ probe hand) and pure swirling 3:4 Lissajous knot
      const bodyAlpha = 1 - smooth01(0.16, 0.48, lissAmt);
      const knotAlpha = smooth01(0.14, 0.48, lissAmt);
      const strokeScale = Math.max(0.85, r / 46);

      // Stage A: Classic P31 emerald vector ghost silhouette + glowing electron probe hand
      if (bodyAlpha > 0.01) {
        const pts = sampleOscilloscopeGhostPoints(r, ghost, time, warp * 0.65);
        const warpAtY = (yPx: number) =>
          warp > 0.001 ? Math.sin((yPx / r) * 5.2 + time * 13.0) * r * 0.16 * warp : 0;

        ctx.save();
        ctx.globalAlpha *= bodyAlpha;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = '#3dff8b';
        ctx.shadowBlur = 18 + lissAmt * 14;

        // Wide emerald phosphor afterglow contour + faint phosphor body fill
        tracePointLoop(ctx, pts);
        ctx.strokeStyle = 'rgba(61, 255, 139, 0.28)';
        ctx.lineWidth = 8.0 * strokeScale;
        ctx.stroke();

        ctx.fillStyle = 'rgba(42, 220, 120, 0.12)';
        ctx.fill();

        // Crisp luminous vector core stroke
        ctx.shadowBlur = 8;
        ctx.strokeStyle = '#a8ffc8';
        ctx.lineWidth = 2.6 * strokeScale;
        ctx.stroke();

        // Fine white-hot electron beam filament
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(232, 255, 242, 0.85)';
        ctx.lineWidth = 1.0 * strokeScale;
        ctx.stroke();

        // Traveling electron head bead tracing the vector silhouette
        if (pts.length > 0) {
          const beamIdx = Math.floor((time * 42) % pts.length);
          const [bx, by] = pts[beamIdx];
          ctx.shadowColor = '#7CFFB8';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(bx, by, 3.0 * strokeScale, 0, Math.PI * 2);
          ctx.fill();
        }

        // Extending P31 vector probe hand with glowing electron tip dot when tuning the wave
        if (tweakWave > 0.05) {
          const reach = tweakWave;
          const tipX = r * 1.38 + reach * (r * 0.78);
          const tipY = r * 0.04;
          ctx.shadowColor = '#3dff8b';
          ctx.shadowBlur = 12;
          ctx.strokeStyle = '#8cffba';
          ctx.lineWidth = 2.6 * strokeScale;
          ctx.beginPath();
          ctx.moveTo(r * 0.85, tipY);
          ctx.quadraticCurveTo(r * 1.18 + reach * (r * 0.44), -r * 0.13, tipX, tipY);
          ctx.stroke();

          ctx.fillStyle = '#dcffe8';
          ctx.beginPath();
          ctx.arc(tipX, tipY, 4.3 * strokeScale, 0, Math.PI * 2);
          ctx.fill();
        }

        // Luminous vector eyes (no blush, pure P31 CRT aesthetic)
        const faceWarpDx = warpAtY(-r * 0.22);
        ctx.save();
        ctx.translate(faceWarpDx, 0);
        ctx.shadowColor = '#3dff8b';
        ctx.shadowBlur = 10;
        drawGhostFace(ctx, r, ghost, '#baffd4', '#ffffff', null);
        ctx.restore();
        ctx.restore();
      }

      // Stage B: Peak Bar-2 morph — Little Ghost becomes a swirling 3:4 P31 Lissajous knot with peeking eyes!
      if (knotAlpha > 0.01) {
        const radScale = r * (1.10 + lissAmt * 0.16);
        const steps = 150;

        ctx.save();
        ctx.globalAlpha *= knotAlpha;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.shadowColor = '#3dff8b';
        ctx.shadowBlur = 18 + lissAmt * 14;

        const traceGhostLissajous = () => {
          ctx.beginPath();
          for (let i = 0; i <= steps; i++) {
            const a = (i / steps) * Math.PI * 2;
            const lx = Math.sin(a * 3 + time * 7.5) * radScale;
            const ly = Math.sin(a * 4 + time * 5.2) * (radScale * 0.94);
            if (i === 0) ctx.moveTo(lx, ly);
            else ctx.lineTo(lx, ly);
          }
        };

        // Wide emerald phosphor afterglow halo
        traceGhostLissajous();
        ctx.strokeStyle = 'rgba(61, 255, 139, 0.30)';
        ctx.lineWidth = 7.4 * strokeScale;
        ctx.stroke();

        // Incandescent inner vector beam
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#b4ffd0';
        ctx.lineWidth = 2.6 * strokeScale;
        ctx.stroke();

        // Crisp white-hot core highlight
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(238, 255, 245, 0.78)';
        ctx.lineWidth = 1.05 * strokeScale;
        ctx.stroke();

        // Bright white scanning electron spot racing around the ghost's Lissajous loop
        const headA = (time * 4.8) % (Math.PI * 2);
        const hx = Math.sin(headA * 3 + time * 7.5) * radScale;
        const hy = Math.sin(headA * 4 + time * 5.2) * (radScale * 0.94);
        ctx.shadowColor = '#8cffba';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(hx, hy, 4.6 * strokeScale, 0, Math.PI * 2);
        ctx.fill();

        // Two adorable glowing white-green bean dot eyes peeking from inside the Lissajous vortex
        const eyeOffsetX = ghost.lookX * r * 0.08;
        const eyeOffsetY = ghost.lookY * r * 0.05;
        ctx.shadowColor = '#3dff8b';
        ctx.shadowBlur = 9;
        ctx.fillStyle = '#dcffe8';
        ctx.beginPath();
        ctx.arc(-r * 0.24 + eyeOffsetX, -r * 0.19 + eyeOffsetY, 3.8 * strokeScale, 0, Math.PI * 2);
        ctx.arc(r * 0.24 + eyeOffsetX, -r * 0.19 + eyeOffsetY, 3.8 * strokeScale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }

    case 'neon': {
      // 1980s bent cyan-white glass neon tube ghost with multi-layered bloom
      ctx.save();
      ctx.shadowColor = '#3BEAF4';
      ctx.shadowBlur = r * 0.55;
      traceGhostBodyPath(ctx, r, ghost);
      ctx.fillStyle = 'rgba(72, 235, 245, 0.10)';
      ctx.fill();
      ctx.strokeStyle = '#52EFF8';
      ctx.lineWidth = Math.max(4.5, r * 0.11);
      ctx.stroke();

      // Hot white inner glass core
      ctx.shadowBlur = r * 0.18;
      ctx.strokeStyle = '#EEFFFF';
      ctx.lineWidth = Math.max(1.8, r * 0.045);
      ctx.stroke();
      ctx.restore();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, 'rgba(82,239,248,0.2)', '#A8FBFF', 2.6);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, 'rgba(82,239,248,0.2)', '#A8FBFF', 2.6);
      drawGhostFace(ctx, r, ghost, '#E9FEFF', '#FFFFFF', null);
      break;
    }

    case 'pixel8bit': {
      // 1980s NES / Famicom crisp integer-snapped pixel sprite ghost
      const px = Math.max(2, Math.round(r / 9));
      const prevSmooth = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;

      const fillPix = (gx: number, gy: number, gw: number, gh: number, col: string) => {
        ctx.fillStyle = col;
        ctx.fillRect(Math.round(gx * px), Math.round(gy * px), Math.round(gw * px), Math.round(gh * px));
      };

      // Animated 3-lobe stepped pixel hem teeth along bottom (rows y = 6..7)
      const stepPhase = Math.floor(time * 6) % 2;
      const hemCols: [number, number, number][] =
        stepPhase === 0
          ? [
              [-8, 4, 2],
              [-2, 4, 2],
              [4, 4, 2],
            ]
          : [
              [-8, 3, 2],
              [-2, 5, 2],
              [5, 3, 2],
            ];

      // 1) Paint ALL 1-block dark pixel outline (#18182C) first so lobes fuse seamlessly
      fillPix(-3, -10, 6, 1.1, '#18182C');
      fillPix(-5, -9, 10, 1.1, '#18182C');
      fillPix(-6, -8, 12, 1.1, '#18182C');
      fillPix(-7, -7, 14, 1.1, '#18182C');
      fillPix(-8, -6, 16, 2.2, '#18182C');
      fillPix(-9, -4, 18, 11, '#18182C');
      for (const [hx, hw, hh] of hemCols) {
        fillPix(hx - 1, 6, hw + 2, hh + 1, '#18182C');
      }

      // 2) Paint pure pixel ivory-white body interior as merged solid blocks + hem lobes
      fillPix(-3, -9, 6, 1.15, '#FFFDF5');
      fillPix(-5, -8, 10, 1.15, '#FFFDF5');
      fillPix(-6, -7, 12, 1.15, '#FFFDF5');
      fillPix(-7, -6, 14, 2.15, '#FFFDF5');
      fillPix(-8, -4, 16, 10, '#FFFDF5');
      for (const [hx, hw, hh] of hemCols) {
        fillPix(hx, 5.8, hw, hh + 0.2, '#FFFDF5');
      }

      // 3) 8-bit cyan-sky right/bottom cel pixel shading band
      fillPix(5, -6, 2, 2.1, '#B4DCF8');
      fillPix(6, -4, 2, 10, '#B4DCF8');
      fillPix(-7, 5, 13, 1, '#D8EEFC');
      fillPix(-4, -8, 4, 1, '#FFFFFF');
      fillPix(-6, -7, 2, 2, '#FFFFFF');

      // 4) Blocky pixel hands tracking ghost.leftHand / ghost.rightHand
      const drawPixelHand = (dx: number, dy: number) => {
        const hx = Math.round((dx * r) / px);
        const hy = Math.round((dy * r) / px);
        fillPix(hx - 2, hy - 2, 4, 4, '#18182C');
        fillPix(hx - 1, hy - 1, 2, 2, '#FFFDF5');
      };
      drawPixelHand(ghost.leftHand.dx, ghost.leftHand.dy);
      drawPixelHand(ghost.rightHand.dx, ghost.rightHand.dy);

      // 5) Crisp 8-bit pixel face (eyes, specular glint, rosy cheeks & mouth)
      const lx = Math.round(ghost.lookX * 1);
      const ly = Math.round(ghost.lookY * 1);
      const happyEyes = ghost.expression === 'delighted' || ghost.blink > 0.55;
      if (happyEyes) {
        // Classic happy pixel ^ ^ arcs
        fillPix(-5 + lx, -2 + ly, 3, 1, '#18182C');
        fillPix(-6 + lx, -1 + ly, 1, 1, '#18182C');
        fillPix(-2 + lx, -1 + ly, 1, 1, '#18182C');

        fillPix(2 + lx, -2 + ly, 3, 1, '#18182C');
        fillPix(1 + lx, -1 + ly, 1, 1, '#18182C');
        fillPix(5 + lx, -1 + ly, 1, 1, '#18182C');
      } else {
        // Tall 2x3 pixel eyes with 1x1 white catchlight
        fillPix(-4 + lx, -3 + ly, 2, 3, '#18182C');
        fillPix(2 + lx, -3 + ly, 2, 3, '#18182C');
        fillPix(-4 + lx, -3 + ly, 1, 1, '#FFFFFF');
        fillPix(2 + lx, -3 + ly, 1, 1, '#FFFFFF');
      }

      // Rosy 2x1 coral pixel cheeks
      fillPix(-6 + lx, 1 + ly, 2, 1, '#FA7B84');
      fillPix(4 + lx, 1 + ly, 2, 1, '#FA7B84');

      // Tiny pixel smile / surprised "o"
      if (ghost.expression === 'delighted' || ghost.expression === 'curious') {
        fillPix(-1 + lx, 1 + ly, 2, 1, '#18182C');
        fillPix(0 + lx, 2 + ly, 1, 1, '#18182C');
      } else {
        fillPix(-1 + lx, 1 + ly, 2, 1, '#18182C');
      }

      ctx.imageSmoothingEnabled = prevSmooth;
      break;
    }

    case 'lowpoly': {
      // 1990s faceted Gouraud-shaded low-poly mesh ghost with crisp pearlescent ice-white facets
      const facets: { pts: [number, number][]; shade: string }[] = [
        { pts: [[0, -1.1], [-0.55, -0.78], [0, -0.38]], shade: '#FFFFFF' },
        { pts: [[0, -1.1], [0.55, -0.78], [0, -0.38]], shade: '#DCEEFF' },
        { pts: [[-0.55, -0.78], [-0.9, -0.15], [0, -0.38]], shade: '#F0F8FF' },
        { pts: [[0.55, -0.78], [0.9, -0.15], [0, -0.38]], shade: '#BCDDFB' },
        { pts: [[-0.9, -0.15], [-0.85, 0.82], [-0.28, 0.45]], shade: '#D6ECFF' },
        { pts: [[-0.9, -0.15], [0, -0.38], [-0.28, 0.45]], shade: '#F5FAFF' },
        { pts: [[0, -0.38], [0.28, 0.45], [-0.28, 0.45]], shade: '#E2F2FF' },
        { pts: [[0, -0.38], [0.9, -0.15], [0.28, 0.45]], shade: '#A7D0F6' },
        { pts: [[0.9, -0.15], [0.85, 0.82], [0.28, 0.45]], shade: '#8ABCEB' },
        { pts: [[-0.85, 0.82], [-0.28, 0.45], [-0.36, 0.96]], shade: '#C4E2FC' },
        { pts: [[-0.28, 0.45], [0.28, 0.45], [0, 0.92]], shade: '#CEE7FD' },
        { pts: [[0.28, 0.45], [0.85, 0.82], [0.36, 0.96]], shade: '#7BAEE0' },
      ];
      for (const f of facets) {
        ctx.beginPath();
        ctx.moveTo(f.pts[0][0] * r, f.pts[0][1] * r);
        ctx.lineTo(f.pts[1][0] * r, f.pts[1][1] * r);
        ctx.lineTo(f.pts[2][0] * r, f.pts[2][1] * r);
        ctx.closePath();
        ctx.fillStyle = f.shade;
        ctx.fill();
        ctx.strokeStyle = 'rgba(136, 248, 214, 0.82)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#E6F4FF', '#88F8D6', 1.35);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#F5FAFF', '#88F8D6', 1.35);
      drawGhostFace(ctx, r, ghost, '#142034', '#FFFFFF', 'rgba(130, 232, 212, 0.28)');
      break;
    }

    case 'y2k': {
      // 2000s classic beveled icon / glossy UI spirit with crisp 1px dark pixel outline
      traceGhostBodyPath(ctx, r, ghost);
      const grad = ctx.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.55, '#E2E9F2');
      grad.addColorStop(1, '#B8C4D4');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.strokeStyle = '#1E2A44';
      ctx.lineWidth = Math.max(2.2, r * 0.055);
      ctx.stroke();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#F2F6FA', '#1E2A44', 2);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#F2F6FA', '#1E2A44', 2);
      drawGhostFace(ctx, r, ghost, '#18243E', '#FFFFFF', 'rgba(232, 128, 148, 0.28)');
      break;
    }

    case 'papercut': {
      // 2010s multi-layered thick cream cotton paper cutout casting soft warm drop shadow
      ctx.save();
      ctx.shadowColor = 'rgba(66, 48, 34, 0.34)';
      ctx.shadowBlur = r * 0.3;
      ctx.shadowOffsetX = r * 0.14;
      ctx.shadowOffsetY = r * 0.16;
      traceGhostBodyPath(ctx, r, ghost);
      const paper = ctx.createLinearGradient(-r * 0.8, -r, r * 0.8, r);
      paper.addColorStop(0, '#FCF8F1');
      paper.addColorStop(1, '#EBE1D3');
      ctx.fillStyle = paper;
      ctx.fill();
      ctx.restore();

      // Subtle paper thickness bevel edge
      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = 'rgba(255, 253, 249, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#F7F0E4', 'rgba(130,108,88,0.35)', 1.2);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#FAF4EA', 'rgba(130,108,88,0.35)', 1.2);
      drawGhostFace(ctx, r, ghost, '#46382E', '#FFFDF8', 'rgba(206, 138, 120, 0.32)');
      break;
    }

    case 'claymation': {
      // 1990s stop-motion plasticine clay puppet: ZERO ink outlines!
      // Relies on 3D softbox volumetric shading, subsurface warm terminator, cool bounce rim light,
      // genuine concave thumb dents, recessed eye sockets, glossy clay bead eyes, and 12fps clay boil.
      const frameTick = Math.floor(time * 12);
      ctx.save();

      // Subtle 12fps hand-pinched clay-boil squash/asymmetry
      const boilX = 1 + Math.sin(frameTick * 2.13) * 0.017;
      const boilY = 1 + Math.cos(frameTick * 1.71) * 0.017;
      ctx.scale(boilX, boilY);

      // Soft ambient shadow halo right beneath hem so clay feels physically suspended in studio air
      ctx.save();
      ctx.shadowColor = 'rgba(26, 16, 10, 0.28)';
      ctx.shadowBlur = r * 0.24;
      ctx.shadowOffsetX = r * 0.08;
      ctx.shadowOffsetY = r * 0.12;
      traceGhostBodyPath(ctx, r, ghost);
      const clayGrad = ctx.createRadialGradient(-r * 0.34, -r * 0.44, r * 0.06, r * 0.06, r * 0.06, r * 1.32);
      clayGrad.addColorStop(0, '#FFFDF7');
      clayGrad.addColorStop(0.32, '#F7EEDB');
      clayGrad.addColorStop(0.66, '#E4D0AE'); // warm saturated plasticine subsurface terminator
      clayGrad.addColorStop(0.9, '#B99C76');
      clayGrad.addColorStop(1, '#9A7D5B');
      ctx.fillStyle = clayGrad;
      ctx.fill();
      ctx.restore();

      // Clipped 3D plasticine surface lighting, subsurface bounce, concave thumb dents & clay micro-lint
      ctx.save();
      traceGhostBodyPath(ctx, r, ghost);
      ctx.clip();

      // Broad, diffused matte-wax softbox keylight glow (upper-left)
      const waxGlow = ctx.createRadialGradient(-r * 0.36, -r * 0.52, 0, -r * 0.3, -r * 0.44, r * 0.62);
      waxGlow.addColorStop(0, 'rgba(255, 255, 250, 0.56)');
      waxGlow.addColorStop(0.5, 'rgba(255, 250, 238, 0.18)');
      waxGlow.addColorStop(1, 'rgba(255, 250, 238, 0)');
      ctx.fillStyle = waxGlow;
      ctx.beginPath();
      ctx.ellipse(-r * 0.32, -r * 0.46, r * 0.58, r * 0.46, -0.35, 0, Math.PI * 2);
      ctx.fill();

      // Warm underside stage bounce light along bottom hem folds
      const hemBounce = ctx.createLinearGradient(0, r * 0.45, 0, r * 1.15);
      hemBounce.addColorStop(0, 'rgba(130, 86, 48, 0)');
      hemBounce.addColorStop(0.65, 'rgba(122, 82, 48, 0.16)');
      hemBounce.addColorStop(1, 'rgba(222, 178, 128, 0.24)');
      ctx.fillStyle = hemBounce;
      ctx.fillRect(-r * 1.2, r * 0.42, r * 2.4, r * 0.85);

      // Soft cool overhead fill rim-light hugging the right edge (replaces cartoon ink outline!)
      ctx.strokeStyle = 'rgba(182, 224, 248, 0.34)';
      ctx.lineWidth = r * 0.14;
      ctx.beginPath();
      ctx.arc(r * 0.04, -r * 0.04, r * 0.88, -0.82, 0.96);
      ctx.stroke();

      // Soft warm rim on top-left edge for tactile 3D thickness
      ctx.strokeStyle = 'rgba(255, 252, 242, 0.32)';
      ctx.lineWidth = r * 0.08;
      ctx.beginPath();
      ctx.arc(-r * 0.02, -r * 0.12, r * 0.9, Math.PI * 1.05, Math.PI * 1.68);
      ctx.stroke();

      // Fine organic plasticine surface undulations (subtle alternating raised bumps & shallow dimples)
      const bumps: [number, number, number, number, boolean][] = [
        [-r * 0.42, -r * 0.62, r * 0.14, r * 0.1, false],
        [r * 0.12, -r * 0.72, r * 0.13, r * 0.09, true],
        [-r * 0.56, r * 0.12, r * 0.15, r * 0.11, true],
        [r * 0.54, r * 0.18, r * 0.14, r * 0.1, false],
        [-r * 0.04, r * 0.58, r * 0.16, r * 0.1, true],
        [r * 0.42, r * 0.64, r * 0.12, r * 0.09, false],
      ];
      for (let b = 0; b < bumps.length; b++) {
        const [bx, by, brx, bry, concave] = bumps[b];
        const bg = ctx.createLinearGradient(bx - brx, by - bry, bx + brx, by + bry);
        if (concave) {
          bg.addColorStop(0, 'rgba(96, 66, 36, 0.15)');
          bg.addColorStop(0.55, 'rgba(116, 82, 48, 0.02)');
          bg.addColorStop(1, 'rgba(255, 252, 240, 0.22)');
        } else {
          bg.addColorStop(0, 'rgba(255, 252, 240, 0.22)');
          bg.addColorStop(0.55, 'rgba(130, 96, 62, 0.02)');
          bg.addColorStop(1, 'rgba(92, 62, 34, 0.14)');
        }
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.ellipse(bx, by, brx, bry, b * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Subtle concave shaded thumb dents + crisp 5-loop embossed fingerprint impressions (shifting at 12fps!)
      const dents: [number, number, number, number, number][] = [
        [r * 0.34, -r * 0.38, r * 0.21, r * 0.15, 0.42],
        [-r * 0.28, r * 0.36, r * 0.23, r * 0.16, -0.46],
        [r * 0.25, r * 0.48, r * 0.2, r * 0.14, 0.72],
      ];
      for (let d = 0; d < dents.length; d++) {
        const [dx, dy, drx, dry, baseRot] = dents[d];
        const jRot = baseRot + Math.sin(frameTick * 1.7 + d * 2.3) * 0.26;
        ctx.save();
        ctx.translate(dx, dy);
        ctx.rotate(jRot);

        // Soft concave bowl shading: gentle warm clay shadow -> bright sunlit raking lip
        const dentGrad = ctx.createLinearGradient(-drx, -dry, drx, dry);
        dentGrad.addColorStop(0, 'rgba(118, 86, 54, 0.15)');
        dentGrad.addColorStop(0.52, 'rgba(132, 98, 64, 0.03)');
        dentGrad.addColorStop(1, 'rgba(255, 253, 245, 0.3)');
        ctx.fillStyle = dentGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, drx, dry, 0, 0, Math.PI * 2);
        ctx.fill();

        // Delicate 5-ridge embossed fingerprint loop arcs (recessed warm groove + sunlit ivory ridge)
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(0.65, r * 0.014);
        for (let ring = 1; ring <= 5; ring++) {
          const frac = 0.19 * ring;
          ctx.strokeStyle = 'rgba(112, 82, 52, 0.13)';
          ctx.beginPath();
          ctx.ellipse(0, 0, drx * frac, dry * frac, 0.14, -0.55, Math.PI * 1.28);
          ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 253, 246, 0.26)';
          ctx.beginPath();
          ctx.ellipse(0.65, 0.65, drx * frac, dry * frac, 0.14, -0.45, Math.PI * 1.2);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Authentic matte studio clay micro-specks / wax dust flecks
      const specks: [number, number, number][] = [
        [-r * 0.45, -r * 0.1, 1.3],
        [r * 0.48, r * 0.18, 1.1],
        [-r * 0.1, r * 0.66, 1.4],
        [r * 0.15, -r * 0.68, 1.1],
        [-r * 0.52, r * 0.52, 1.0],
        [r * 0.44, -r * 0.05, 0.95],
      ];
      for (let sp = 0; sp < specks.length; sp++) {
        const [sx, sy, sr] = specks[sp];
        ctx.fillStyle = sp % 2 === 0 ? 'rgba(110, 78, 48, 0.18)' : 'rgba(255, 250, 236, 0.32)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Plump hand-rolled plasticine clay mini-hands (3D volumetric shading, ZERO black ink outline!)
      const drawClayHand = (dx: number, dy: number, rot: number, isRight: boolean) => {
        ctx.save();
        ctx.translate(dx * r, dy * r);
        ctx.rotate(rot);
        const hr = r * 0.22;
        // Soft AO shadow where clay arm presses against body
        ctx.fillStyle = 'rgba(66, 42, 24, 0.24)';
        ctx.beginPath();
        ctx.ellipse(isRight ? -hr * 0.25 : hr * 0.25, hr * 0.24, hr * 0.95, hr * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();

        const hGrad = ctx.createRadialGradient(-hr * 0.25, -hr * 0.32, hr * 0.08, 0, 0, hr * 1.25);
        hGrad.addColorStop(0, '#FFFDF7');
        hGrad.addColorStop(0.52, isRight ? '#F3E6CE' : '#ECDEC3');
        hGrad.addColorStop(1, '#AE926C');
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, hr * 1.05, hr * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };
      drawClayHand(ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, false);
      drawClayHand(ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, true);

      // Sculpted clay face: recessed eye sockets, pressed glossy black clay beads,
      // squashed pink plasticine cheek pellets, and a carved toothpick smile groove!
      const fx = ghost.lookX * r * 0.13;
      const fy = ghost.lookY * r * 0.08 - r * 0.21;
      const eyeSep = r * 0.3;
      const eyeW = r * 0.125;
      const eyeH = r * 0.165;

      // Squashed 3D rosy plasticine cheek pellets pressed onto the clay surface
      for (const dir of [-1, 1]) {
        const cx = fx + dir * eyeSep * 1.46;
        const cy = fy + r * 0.18;
        // Tiny contact shadow directly beneath the raised clay cheek pellet
        ctx.fillStyle = 'rgba(92, 46, 36, 0.26)';
        ctx.beginPath();
        ctx.ellipse(cx + r * 0.015, cy + r * 0.032, r * 0.145, r * 0.095, dir * 0.08, 0, Math.PI * 2);
        ctx.fill();
        // Plump matte-pink plasticine pellet
        const cGrad = ctx.createRadialGradient(cx - r * 0.04, cy - r * 0.04, r * 0.01, cx, cy, r * 0.16);
        cGrad.addColorStop(0, '#F8B1A6');
        cGrad.addColorStop(0.58, '#E07C72');
        cGrad.addColorStop(1, '#B4544C');
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, r * 0.14, r * 0.09, dir * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }

      const leftClose = ghost.blink;
      const rightClose = ghost.expression === 'wink' ? 1 : ghost.blink;
      for (const [ex, closeAmt] of [
        [fx - eyeSep, leftClose],
        [fx + eyeSep, rightClose],
      ] as [number, number][]) {
        ctx.save();
        ctx.translate(ex, fy);

        // Gently indented clay eye socket (dark top-left wall, warm lit bottom-right rim)
        const sockGrad = ctx.createLinearGradient(-eyeW * 1.3, -eyeH * 1.2, eyeW * 1.3, eyeH * 1.2);
        sockGrad.addColorStop(0, 'rgba(98, 68, 40, 0.3)');
        sockGrad.addColorStop(0.55, 'rgba(130, 96, 60, 0.04)');
        sockGrad.addColorStop(1, 'rgba(255, 250, 236, 0.34)');
        ctx.fillStyle = sockGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, eyeW * 1.48, eyeH * 1.28, 0, 0, Math.PI * 2);
        ctx.fill();

        if (closeAmt > 0.55) {
          // Carved happy clay wink/blink crease (dark indent + bright lower lip)
          ctx.lineCap = 'round';
          ctx.strokeStyle = 'rgba(255, 250, 236, 0.5)';
          ctx.lineWidth = Math.max(2.2, r * 0.068);
          ctx.beginPath();
          ctx.arc(0, eyeH * 0.34, eyeW * 1.08, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();

          ctx.strokeStyle = '#332219';
          ctx.lineWidth = Math.max(2, r * 0.062);
          ctx.beginPath();
          ctx.arc(0, eyeH * 0.26, eyeW * 1.08, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();
        } else {
          const openScaleY = Math.max(0.22, 1 - closeAmt * 1.35);
          ctx.scale(1, openScaleY);
          // Pressed 3D glossy obsidian clay bead eye
          const beadGrad = ctx.createRadialGradient(-eyeW * 0.3, -eyeH * 0.34, eyeW * 0.08, 0, 0, eyeH * 1.18);
          beadGrad.addColorStop(0, '#5A504B');
          beadGrad.addColorStop(0.32, '#221C1A');
          beadGrad.addColorStop(0.84, '#120E0D');
          beadGrad.addColorStop(1, '#362D29'); // subtle lower bounce light on glossy clay bead
          ctx.fillStyle = beadGrad;
          ctx.beginPath();
          ctx.ellipse(0, 0, eyeW * 1.05, eyeH * 1.02, 0, 0, Math.PI * 2);
          ctx.fill();

          if (openScaleY > 0.45) {
            // Primary studio softbox rectangular/oval reflection + tiny secondary bounce speck
            ctx.fillStyle = 'rgba(255, 252, 245, 0.94)';
            ctx.beginPath();
            ctx.ellipse(-eyeW * 0.28, -eyeH * 0.34, eyeW * 0.34, eyeH * 0.25, -0.32, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(214, 238, 255, 0.62)';
            ctx.beginPath();
            ctx.arc(eyeW * 0.3, eyeH * 0.34, eyeW * 0.14, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Carved wooden-tool smile groove (recessed dark line + bright lower lip highlight)
      ctx.save();
      ctx.lineCap = 'round';
      const mouthY = fy + r * 0.2;
      if (ghost.expression === 'delighted') {
        // Pressed dark clay mouth cavity + raised bright lower lip
        ctx.fillStyle = '#4B2822';
        ctx.beginPath();
        ctx.ellipse(fx, mouthY + r * 0.04, r * 0.11, r * 0.125, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#D96D68';
        ctx.beginPath();
        ctx.ellipse(fx, mouthY + r * 0.1, r * 0.068, r * 0.048, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 250, 236, 0.45)';
        ctx.lineWidth = Math.max(1.4, r * 0.036);
        ctx.beginPath();
        ctx.arc(fx, mouthY + r * 0.055, r * 0.12, 0.2 * Math.PI, 0.8 * Math.PI);
        ctx.stroke();
      } else {
        const smileSpan = ghost.expression === 'mischievous' ? 0.22 : 0.28;
        // Bright lower lip ridge first
        ctx.strokeStyle = 'rgba(255, 250, 236, 0.55)';
        ctx.lineWidth = Math.max(1.8, r * 0.05);
        ctx.beginPath();
        ctx.arc(fx, mouthY + r * 0.02, r * 0.145, smileSpan * Math.PI, (1 - smileSpan) * Math.PI);
        ctx.stroke();
        // Dark recessed clay groove on top
        ctx.strokeStyle = '#3F2A1D';
        ctx.lineWidth = Math.max(1.6, r * 0.045);
        ctx.beginPath();
        ctx.arc(fx, mouthY, r * 0.145, smileSpan * Math.PI, (1 - smileSpan) * Math.PI);
        ctx.stroke();
      }
      ctx.restore();

      ctx.restore();
      break;
    }

    case 'tiktok': {
      // 2020s vertical short-video luminous avatar with cyan (#25F4EE) & rose (#FE2C55) chromatic rim aura
      ctx.save();
      ctx.globalAlpha *= 0.45;
      ctx.save();
      ctx.translate(-r * 0.06, -r * 0.02);
      traceGhostBodyPath(ctx, r, ghost);
      ctx.fillStyle = '#25F4EE';
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(r * 0.06, r * 0.02);
      traceGhostBodyPath(ctx, r, ghost);
      ctx.fillStyle = '#FE2C55';
      ctx.fill();
      ctx.restore();
      ctx.restore();

      ctx.save();
      ctx.shadowColor = 'rgba(37, 244, 238, 0.45)';
      ctx.shadowBlur = r * 0.35;
      traceGhostBodyPath(ctx, r, ghost);
      const grad = ctx.createRadialGradient(-r * 0.24, -r * 0.36, r * 0.08, 0, 0, r * 1.25);
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.7, '#F2F7FF');
      grad.addColorStop(1, '#D7E6FA');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = 'rgba(22, 24, 38, 0.65)';
      ctx.lineWidth = Math.max(1.8, r * 0.045);
      ctx.stroke();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#FFFFFF', '#25F4EE', 1.8);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#FFFFFF', '#FE2C55', 1.8);
      drawGhostFace(ctx, r, ghost, '#181A24', '#FFFFFF', 'rgba(254, 44, 85, 0.35)');
      break;
    }

    case 'particles': {
      // 2020s luminous curl-noise particle swarm forming a soft ethereal spirit silhouette
      const glow = ctx.createRadialGradient(0, -r * 0.1, r * 0.08, 0, 0, r * 1.35);
      glow.addColorStop(0, 'rgba(182, 232, 255, 0.55)');
      glow.addColorStop(0.5, 'rgba(116, 178, 245, 0.22)');
      glow.addColorStop(1, 'rgba(92, 130, 230, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.35, 0, Math.PI * 2);
      ctx.fill();

      // Swirl of 44 luminous particles hugging the silhouette
      for (let i = 0; i < 44; i++) {
        const angle = (i / 44) * Math.PI * 2 + time * 1.1;
        const ring = i % 3 === 0 ? 0.92 : i % 3 === 1 ? 0.62 : 0.36;
        const px = Math.cos(angle) * r * 0.85 * ring;
        const py = Math.sin(angle) * r * 1.02 * ring + Math.sin(time * 3 + i) * 3;
        const pr = (i % 4 === 0 ? 2.8 : 1.7) * (0.85 + 0.25 * Math.sin(time * 4 + i));
        ctx.fillStyle = i % 5 === 0 ? '#F4C57A' : i % 2 === 0 ? '#9CE4FF' : '#D9B6FF';
        ctx.beginPath();
        ctx.arc(px, py, pr, 0, Math.PI * 2);
        ctx.fill();
      }
      drawGhostFace(ctx, r, ghost, '#F4FAFF', '#FFFFFF', null);
      break;
    }

    case 'devtools': {
      // Live Browser Inspector: translucent glass spirit + crisp cyan CSS box model + bezier handles
      traceGhostBodyPath(ctx, r, ghost);
      const grad = ctx.createRadialGradient(-r * 0.2, -r * 0.35, r * 0.1, 0, 0, r * 1.15);
      grad.addColorStop(0, 'rgba(240, 250, 255, 0.95)');
      grad.addColorStop(0.75, 'rgba(204, 236, 250, 0.84)');
      grad.addColorStop(1, 'rgba(148, 212, 242, 0.72)');
      ctx.fillStyle = grad;
      ctx.fill();

      // Dashed cyan CSS bounding box + corner resize handles
      const bx = -r * 1.04;
      const by = -r * 1.18;
      const bw = r * 2.08;
      const bh = r * 2.24;
      ctx.strokeStyle = '#52CCF0';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([5, 4]);
      ctx.strokeRect(bx, by, bw, bh);
      ctx.setLineDash([]);

      // 4 corner control handles
      const corners: [number, number][] = [
        [bx, by],
        [bx + bw, by],
        [bx, by + bh],
        [bx + bw, by + bh],
      ];
      for (const [hx, hy] of corners) {
        ctx.fillStyle = '#181E28';
        ctx.strokeStyle = '#52CCF0';
        ctx.lineWidth = 1.5;
        ctx.fillRect(hx - 4, hy - 4, 8, 8);
        ctx.strokeRect(hx - 4, hy - 4, 8, 8);
      }

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, '#E4F6FD', '#52CCF0', 1.6);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, '#E4F6FD', '#52CCF0', 1.6);
      drawGhostFace(ctx, r, ghost, '#162130', '#FFFFFF', 'rgba(92, 206, 240, 0.28)');
      break;
    }

    case 'sketch':
    default: {
      // Classic translucent warm-ivory storybook ghost with subsurface soft glow
      ctx.save();
      ctx.shadowColor = 'rgba(182, 208, 224, 0.45)';
      ctx.shadowBlur = r * 0.35;
      traceGhostBodyPath(ctx, r, ghost);
      const grad = ctx.createRadialGradient(-r * 0.26, -r * 0.45, r * 0.08, 0, 0, r * 1.25);
      grad.addColorStop(0, 'rgba(255, 254, 250, 0.96)');
      grad.addColorStop(0.65, 'rgba(244, 241, 233, 0.9)');
      grad.addColorStop(1, 'rgba(218, 224, 232, 0.84)');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();

      traceGhostBodyPath(ctx, r, ghost);
      ctx.strokeStyle = 'rgba(72, 66, 58, 0.55)';
      ctx.lineWidth = Math.max(1.8, r * 0.042);
      ctx.stroke();

      drawMiniHand(ctx, r, ghost.leftHand.dx, ghost.leftHand.dy, ghost.leftHand.rotation, 'rgba(252,250,245,0.92)', 'rgba(72,66,58,0.45)', 1.5);
      drawMiniHand(ctx, r, ghost.rightHand.dx, ghost.rightHand.dy, ghost.rightHand.rotation, 'rgba(252,250,245,0.92)', 'rgba(72,66,58,0.45)', 1.5);
      drawGhostFace(ctx, r, ghost, '#292521', '#FFFFFF', 'rgba(222, 134, 126, 0.28)');
      break;
    }
  }

  ctx.restore();
}
