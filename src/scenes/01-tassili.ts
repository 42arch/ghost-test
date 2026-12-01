import { ERAS } from '../timeline/eras';
import { clamp, smoothstep } from '../timeline/timeline';
import type { GhostState } from '../rig/ghostRig';
import { drawStyledGhost } from '../rig/ghostRenderer';
import { drawEraStampCard } from './eraPlateRenderer';
import {
  computeEnvelopePulse,
  evaluateTassiliProximity,
  type TassiliMotifHighlight,
  type TassiliPigmentVariant,
  type TassiliUserStamp,
} from './tassiliInteraction';
import type { SceneModule, SceneRenderContext } from './types';

const era = ERAS.find((e) => e.slug === 'tassili')!;

const REF_W = 1920;
const REF_H = 1080;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeOffscreen(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function resolvePigmentColors(variant: TassiliPigmentVariant): {
  mist: string;
  line: string;
  fill: string;
  dust: string;
} {
  if (variant === 'kaolin') {
    return {
      mist: 'rgba(242, 228, 198, 0.34)',
      line: '#EFE0C4',
      fill: '#F4E8D0',
      dust: 'rgba(248, 238, 214, 0.78)',
    };
  }
  if (variant === 'gold') {
    return {
      mist: 'rgba(214, 146, 58, 0.38)',
      line: '#D89A42',
      fill: '#ECC27A',
      dust: 'rgba(246, 204, 128, 0.78)',
    };
  }
  return {
    mist: 'rgba(152, 52, 26, 0.42)',
    line: '#8B321A',
    fill: '#A84224',
    dust: 'rgba(214, 96, 56, 0.80)',
  };
}

/**
 * Geological branching rock fissure helper: recessed dark umber core, ambient crevice shadow,
 * raking upper-left sunlight bevel highlight, spalled triangular chips & recursive hairline branches.
 */
function drawDendriticCrack(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  angle: number,
  length: number,
  width: number,
  depth: number,
  rand: () => number,
  alphaScale = 1.0,
): void {
  if (depth < 0 || length < 14 || width < 0.35) return;
  const segs = Math.max(4, Math.floor(length / (18 + rand() * 14)));
  const pts: Array<[number, number]> = [[x0, y0]];
  let cx = x0;
  let cy = y0;
  let ang = angle;
  for (let i = 1; i <= segs; i++) {
    ang += (rand() - 0.5) * 0.52;
    const step = (length / segs) * (0.75 + rand() * 0.5);
    cx += Math.cos(ang) * step;
    cy += Math.sin(ang) * step;
    pts.push([cx, cy]);
  }

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'bevel';

  // Soft ambient crevice shadow along deeper cracks
  if (width > 1.5) {
    ctx.strokeStyle = `rgba(54, 24, 10, ${0.14 * alphaScale})`;
    ctx.lineWidth = width * 2.9;
    ctx.beginPath();
    pts.forEach(([px, py], i) =>
      i === 0 ? ctx.moveTo(px - 0.8, py - 0.6) : ctx.lineTo(px - 0.8, py - 0.6),
    );
    ctx.stroke();
  }

  // Raking sunlight warm sandstone bevel highlight (offset +1.5px lower-right)
  ctx.strokeStyle = `rgba(255, 226, 178, ${(0.24 + Math.min(0.18, width * 0.06)) * alphaScale})`;
  ctx.lineWidth = Math.max(0.8, width * 0.92);
  ctx.beginPath();
  pts.forEach(([px, py], i) =>
    i === 0 ? ctx.moveTo(px + 1.5, py + 1.35) : ctx.lineTo(px + 1.5, py + 1.35),
  );
  ctx.stroke();

  // Recessed dark fissure core (tapered segment by segment for authentic rock fracture)
  for (let i = 0; i < pts.length - 1; i++) {
    const frac = 1 - (i / pts.length) * 0.68;
    ctx.strokeStyle = `rgba(42, 18, 8, ${(0.34 + frac * 0.34) * alphaScale})`;
    ctx.lineWidth = Math.max(0.45, width * frac);
    ctx.beginPath();
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
    ctx.stroke();
  }

  // Occasional tiny spalled rock chip / triangular flake at crack kink
  if (width > 1.3 && pts.length > 3) {
    const k = 1 + Math.floor(rand() * (pts.length - 2));
    const [kx, ky] = pts[k];
    const chipR = 3.5 + rand() * 5.5;
    ctx.fillStyle = `rgba(48, 22, 10, ${0.28 * alphaScale})`;
    ctx.beginPath();
    ctx.moveTo(kx, ky);
    ctx.lineTo(kx + (rand() - 0.2) * chipR * 1.4, ky + (rand() - 0.5) * chipR);
    ctx.lineTo(kx + (rand() - 0.5) * chipR, ky + chipR * 0.9);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Spawn secondary & tertiary hairline branch fractures
  if (depth > 0) {
    const branchCount = depth >= 2 ? 2 + Math.floor(rand() * 2) : 1 + Math.floor(rand() * 2);
    for (let b = 0; b < branchCount; b++) {
      const idx = 1 + Math.floor(rand() * Math.max(1, pts.length - 2));
      const [bx, by] = pts[idx];
      const side = rand() > 0.5 ? 1 : -1;
      const bAng = ang + side * (0.35 + rand() * 0.85);
      drawDendriticCrack(
        ctx,
        bx,
        by,
        bAng,
        length * (0.34 + rand() * 0.32),
        width * (0.52 + rand() * 0.16),
        depth - 1,
        rand,
        alphaScale * 0.86,
      );
    }
  }
}

/**
 * Seamless 512×512 Sahara Tassili weathered desert sandstone tile:
 * wrapped mineral mottling, sedimentary striations, quartz/iron-oxide grit,
 * 3D raking-light micro-pits, wind-scoured pores, and seamless micro-crazing hairline fissures.
 */
function bakeSandstoneTile(): HTMLCanvasElement {
  const S = 512;
  const c = makeOffscreen(S, S);
  const g = c.getContext('2d')!;
  const rand = seededRand(303);

  g.fillStyle = '#c48d56';
  g.fillRect(0, 0, S, S);

  // Seamless wrapped radial mineral mottling (iron-oxide, buff ochre, desert varnish, silt)
  const wrapBlob = (x: number, y: number, r: number, color: string) => {
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const bx = x + ox;
        const by = y + oy;
        if (bx + r < 0 || bx - r > S || by + r < 0 || by - r > S) continue;
        const gr = g.createRadialGradient(bx, by, r * 0.08, bx, by, r);
        gr.addColorStop(0, color);
        gr.addColorStop(1, 'rgba(196, 141, 86, 0)');
        g.fillStyle = gr;
        g.fillRect(bx - r, by - r, r * 2, r * 2);
      }
    }
  };
  const blotchColors = [
    'rgba(156, 86, 42, 0.16)',
    'rgba(232, 188, 134, 0.16)',
    'rgba(96, 50, 24, 0.14)',
    'rgba(182, 108, 54, 0.15)',
    'rgba(244, 212, 166, 0.12)',
  ];
  for (let i = 0; i < 42; i++) {
    wrapBlob(rand() * S, rand() * S, 28 + rand() * 76, blotchColors[i % blotchColors.length]);
  }

  // Discontinuous organic sedimentary mineral striations (wrapped seamlessly in X)
  for (let i = 0; i < 36; i++) {
    const y0 = rand() * S;
    const xStart = rand() * S;
    const segLen = 90 + rand() * 210;
    const h = 3 + rand() * 9;
    const shade = rand();
    const col =
      shade > 0.62
        ? 'rgba(148, 82, 38, 0.11)'
        : shade > 0.3
          ? 'rgba(234, 194, 140, 0.10)'
          : 'rgba(84, 42, 18, 0.10)';
    for (let ox = -S; ox <= S; ox += S) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(xStart + ox, y0);
      const steps = 6;
      for (let k = 1; k <= steps; k++) {
        const px = xStart + ox + (segLen * k) / steps;
        const py = y0 + Math.sin(k * 1.1 + i) * 3.5 + (k % 2 === 0 ? 1.2 : -1.2);
        g.lineTo(px, py);
      }
      g.lineTo(xStart + ox + segLen, y0 + h);
      for (let k = steps - 1; k >= 0; k--) {
        const px = xStart + ox + (segLen * k) / steps;
        g.lineTo(px, y0 + h + Math.cos(k * 1.3 + i) * 2.5);
      }
      g.closePath();
      g.fill();
    }
  }

  // Fine weathered sandstone quartz & iron-oxide grit (multi-scale tactile grain)
  for (let i = 0; i < 5600; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const sz = 0.8 + rand() * 1.9;
    const t = rand();
    g.fillStyle =
      t < 0.34
        ? 'rgba(64, 30, 14, 0.21)'
        : t < 0.68
          ? 'rgba(246, 214, 168, 0.19)'
          : t < 0.88
            ? 'rgba(138, 58, 28, 0.17)'
            : 'rgba(255, 238, 206, 0.24)';
    g.fillRect(x, y, sz, sz);
  }

  // 3D raking-light micro-pits (dark recess + warm sunlit lower-right rim highlight)
  for (let i = 0; i < 1350; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const pw = 1.2 + rand() * 2.4;
    const ph = 1.0 + rand() * 1.8;
    g.fillStyle = `rgba(52, 24, 10, ${0.14 + rand() * 0.18})`;
    g.fillRect(x, y, pw, ph);
    g.fillStyle = `rgba(252, 222, 178, ${0.13 + rand() * 0.15})`;
    g.fillRect((x + 1.2) % S, (y + 1.1) % S, pw * 0.85, ph * 0.8);
  }

  // Wind-scoured sandstone pores & small weathered craters (wrapped cleanly)
  for (let i = 0; i < 165; i++) {
    const x = rand() * S;
    const y = rand() * S;
    const rx = 2.2 + rand() * 5.2;
    const ry = 1.3 + rand() * 2.8;
    const ang = (rand() - 0.5) * 0.65;
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        const px = x + ox;
        const py = y + oy;
        if (px + rx + 4 < 0 || px - rx - 4 > S || py + ry + 4 < 0 || py - ry - 4 > S) continue;
        g.fillStyle = 'rgba(248, 214, 166, 0.18)';
        g.beginPath();
        g.ellipse(px + 1.3, py + 1.2, rx, ry, ang, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(64, 30, 14, 0.22)';
        g.beginPath();
        g.ellipse(px, py, rx * 0.92, ry * 0.88, ang, 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  // Seamless micro-crazing hairline fissures across the tile
  for (let i = 0; i < 22; i++) {
    const pts: Array<[number, number]> = [];
    let cx = rand() * S;
    let cy = rand() * S;
    let dir = rand() * Math.PI * 2;
    const segs = 5 + Math.floor(rand() * 5);
    pts.push([cx, cy]);
    for (let k = 0; k < segs; k++) {
      dir += (rand() - 0.5) * 1.15;
      const step = 8 + rand() * 18;
      cx += Math.cos(dir) * step;
      cy += Math.sin(dir) * step;
      pts.push([cx, cy]);
    }
    const lw = 0.55 + rand() * 0.75;
    for (let ox = -S; ox <= S; ox += S) {
      for (let oy = -S; oy <= S; oy += S) {
        g.strokeStyle = 'rgba(252, 224, 178, 0.16)';
        g.lineWidth = lw + 0.5;
        g.beginPath();
        pts.forEach(([px, py], idx) => {
          if (idx === 0) g.moveTo(px + ox + 1.1, py + oy + 1.0);
          else g.lineTo(px + ox + 1.1, py + oy + 1.0);
        });
        g.stroke();

        g.strokeStyle = 'rgba(54, 24, 10, 0.28)';
        g.lineWidth = lw;
        g.beginPath();
        pts.forEach(([px, py], idx) => {
          if (idx === 0) g.moveTo(px + ox, py + oy);
          else g.lineTo(px + ox, py + oy);
        });
        g.stroke();
      }
    }
  }

  return c;
}

/**
 * Pre-baked full-canvas Sahara Tassili Sandstone Cliff & Petroglyph Wall (rendered in 1920×1080 space).
 */
function bakeSaharaWall(sandstoneTile: HTMLCanvasElement): HTMLCanvasElement {
  const c = makeOffscreen(REF_W, REF_H);
  const ctx = c.getContext('2d')!;
  const rand = seededRand(1001);

  const pat = ctx.createPattern(sandstoneTile, 'repeat');
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, REF_W, REF_H);
  }

  // Large-scale desert mineral patina & iron-oxide desert varnish washes
  const mineralZones: Array<[number, number, number, string]> = [
    [340, 210, 420, 'rgba(255, 224, 174, 0.24)'],
    [1020, 420, 560, 'rgba(232, 176, 114, 0.16)'],
    [1680, 220, 460, 'rgba(92, 42, 18, 0.28)'],
    [1520, 840, 520, 'rgba(72, 32, 14, 0.34)'],
    [180, 860, 440, 'rgba(84, 38, 16, 0.30)'],
    [860, 120, 380, 'rgba(110, 52, 24, 0.22)'],
  ];
  for (const [mx, my, mr, col] of mineralZones) {
    const gr = ctx.createRadialGradient(mx, my, 20, mx, my, mr);
    gr.addColorStop(0, col);
    gr.addColorStop(1, 'rgba(196, 141, 86, 0)');
    ctx.fillStyle = gr;
    ctx.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
  }

  // Organic desert-varnish mineral seepage stains (soft feathered vertical washes, zero sharp borders)
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const sx = 90 + rand() * (REF_W - 180);
    const sy = -20 + rand() * 140;
    const rx = 24 + rand() * 54;
    const ry = 120 + rand() * 220;
    const dark = i % 3 !== 0;
    ctx.save();
    ctx.translate(sx, sy + ry * 0.55);
    ctx.scale(1, ry / rx);
    const rg = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    rg.addColorStop(0, dark ? 'rgba(78, 36, 16, 0.11)' : 'rgba(248, 220, 174, 0.09)');
    rg.addColorStop(0.55, dark ? 'rgba(92, 44, 20, 0.05)' : 'rgba(238, 204, 154, 0.04)');
    rg.addColorStop(1, 'rgba(120, 64, 32, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Sculpted stepped sandstone strata ledges (tapered seamlessly at interior ends)
  const drawRockLedge = (
    xStart: number,
    xEnd: number,
    yBase: number,
    tilt: number,
    shadowDepth: number,
    flipLight: boolean,
  ) => {
    const pts: Array<[number, number]> = [];
    const steps = Math.max(10, Math.floor((xEnd - xStart) / 44));
    let yCur = yBase;
    for (let k = 0; k <= steps; k++) {
      const px = xStart + ((xEnd - xStart) * k) / steps;
      yCur += tilt * (44 / 100) + (rand() - 0.5) * 13;
      const jag = (k % 3 === 0 ? 6.5 : -3.8) * (0.4 + rand() * 0.8);
      pts.push([px, yCur + jag]);
    }
    const taperAt = (t: number) => {
      const leftFade = xStart <= 2 ? 1 : smoothstep(0, 0.22, t);
      const rightFade = xEnd >= REF_W - 2 ? 1 : 1 - smoothstep(0.78, 1, t);
      return leftFade * rightFade;
    };

    ctx.save();
    ctx.beginPath();
    pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    for (let i = pts.length - 1; i >= 0; i--) {
      const t = i / (pts.length - 1);
      const d = shadowDepth * taperAt(t);
      ctx.lineTo(pts[i][0], pts[i][1] + d);
    }
    ctx.closePath();
    const sg = ctx.createLinearGradient(0, yBase - 12, 0, yBase + shadowDepth + 32);
    sg.addColorStop(0, flipLight ? 'rgba(255, 224, 174, 0.16)' : 'rgba(54, 24, 10, 0.26)');
    sg.addColorStop(0.55, flipLight ? 'rgba(240, 198, 142, 0.05)' : 'rgba(66, 30, 13, 0.09)');
    sg.addColorStop(1, 'rgba(66, 30, 13, 0)');
    ctx.fillStyle = sg;
    ctx.fill();

    ctx.lineCap = 'round';
    for (let i = 0; i < pts.length - 1; i++) {
      const tMid = (i + 0.5) / (pts.length - 1);
      const wFade = taperAt(tMid);
      if (wFade < 0.04) continue;
      ctx.strokeStyle = `rgba(255, 228, 180, ${0.28 * wFade})`;
      ctx.lineWidth = 1.9 * (0.45 + 0.55 * wFade);
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1] + 1.8);
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1] + 1.8);
      ctx.stroke();

      ctx.strokeStyle = `rgba(50, 22, 9, ${0.42 * wFade})`;
      ctx.lineWidth = 2.3 * (0.45 + 0.55 * wFade);
      ctx.beginPath();
      ctx.moveTo(pts[i][0], pts[i][1]);
      ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
      ctx.stroke();
    }
    ctx.restore();
  };

  // Organic discontinuous sedimentary ledges framing the central frieze
  drawRockLedge(0, 740, 168, 4.5, 40, false);
  drawRockLedge(940, REF_W, 196, -3.2, 44, false);
  drawRockLedge(0, 420, 468, -2.5, 26, false);
  drawRockLedge(1460, REF_W, 430, 3.8, 32, false);
  drawRockLedge(60, 1180, 818, 2.2, 48, false);
  drawRockLedge(1120, REF_W, 856, -3.6, 52, false);

  // Spalled/flaked angular sandstone slabs in outer corners for tactile 3D relief
  const slabs: Array<Array<[number, number]>> = [
    [
      [0, 0],
      [310, 0],
      [268, 86],
      [190, 128],
      [76, 146],
      [0, 180],
    ],
    [
      [1640, 0],
      [REF_W, 0],
      [REF_W, 250],
      [1815, 212],
      [1740, 138],
      [1668, 72],
    ],
    [
      [0, 850],
      [180, 882],
      [295, 960],
      [340, REF_H],
      [0, REF_H],
    ],
    [
      [1610, 910],
      [1765, 868],
      [REF_W, 830],
      [REF_W, REF_H],
      [1540, REF_H],
    ],
  ];
  for (const poly of slabs) {
    ctx.save();
    ctx.beginPath();
    poly.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    ctx.fillStyle = 'rgba(66, 30, 14, 0.24)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 216, 164, 0.22)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Honeycomb tafoni weathering pockets (clustered wind-eroded hollows on outer cliff flanks)
  const tafoniClusters: Array<[number, number, number, number, number]> = [
    [155, 360, 115, 78, 22],
    [1745, 365, 130, 95, 26],
    [1785, 695, 110, 82, 20],
    [120, 745, 105, 70, 18],
    [810, 130, 140, 48, 16],
    [1240, 950, 160, 56, 20],
  ];
  for (const [cx, cy, spreadX, spreadY, count] of tafoniClusters) {
    for (let i = 0; i < count; i++) {
      const px = cx + (rand() - 0.5) * spreadX * 2;
      const py = cy + (rand() - 0.5) * spreadY * 2;
      const rx = 4 + rand() * 11;
      const ry = 2.6 + rand() * 6.5;
      const ang = (rand() - 0.5) * 0.7;
      ctx.fillStyle = 'rgba(252, 218, 166, 0.20)';
      ctx.beginPath();
      ctx.ellipse(px + 1.8, py + 1.6, rx * 1.05, ry * 1.05, ang, 0, Math.PI * 2);
      ctx.fill();

      const pg = ctx.createRadialGradient(px - rx * 0.2, py - ry * 0.2, 1, px, py, rx * 1.1);
      pg.addColorStop(0, 'rgba(44, 19, 8, 0.42)');
      pg.addColorStop(0.75, 'rgba(72, 34, 15, 0.22)');
      pg.addColorStop(1, 'rgba(72, 34, 15, 0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Rich dendritic sandstone rock cracking network (primary deep crevices + spiderweb hairline branches)
  const crackSeeds: Array<[number, number, number, number, number, number]> = [
    [145, 0, 1.18, 290, 2.7, 2],
    [490, 0, 1.38, 240, 2.2, 2],
    [865, 0, 1.68, 210, 2.0, 2],
    [1365, 0, 1.92, 265, 2.5, 2],
    [1760, 0, 2.15, 310, 2.8, 2],
    [0, 310, 0.24, 340, 2.4, 2],
    [0, 620, -0.18, 285, 2.1, 2],
    [REF_W, 290, 2.88, 350, 2.5, 2],
    [REF_W, 560, 3.32, 320, 2.3, 2],
    [REF_W, 790, 2.95, 290, 2.4, 2],
    [340, 445, 0.48, 195, 1.5, 2],
    [635, 340, 0.92, 185, 1.4, 2],
    [1235, 325, 2.25, 215, 1.5, 2],
    [1470, 470, 1.35, 190, 1.4, 2],
    [270, REF_H, -1.25, 230, 2.5, 2],
    [780, REF_H, -1.55, 195, 2.1, 2],
    [1440, REF_H, -1.85, 245, 2.5, 2],
  ];
  for (const [sx, sy, ang, len, lw, d] of crackSeeds) {
    drawDendriticCrack(ctx, sx, sy, ang, len, lw, d, rand, 1.0);
  }

  // Raking golden desert sunlight from upper-left & warm cave shadow on lower-right
  const sunGrad = ctx.createRadialGradient(540, 250, 80, 960, 540, 1300);
  sunGrad.addColorStop(0, 'rgba(255, 226, 174, 0.30)');
  sunGrad.addColorStop(0.5, 'rgba(202, 134, 74, 0.06)');
  sunGrad.addColorStop(1, 'rgba(54, 24, 10, 0.56)');
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, REF_W, REF_H);

  // Ancient faded prehistoric handprints, Tassili sun-spirals & tiny weathered gazelles in far background
  ctx.save();
  ctx.globalAlpha = 0.21;
  const drawSpiral = (sx: number, sy: number, rad: number) => {
    ctx.strokeStyle = '#6d2514';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 6; a += 0.2) {
      const r = (a / (Math.PI * 6)) * rad;
      const px = sx + Math.cos(a) * r;
      const py = sy + Math.sin(a) * r;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  };
  drawSpiral(240, 285, 56);
  drawSpiral(1620, 290, 64);
  drawSpiral(1490, 820, 44);

  const drawHand = (hx: number, hy: number, sc: number, rot: number) => {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(rot);
    ctx.scale(sc, sc);
    ctx.fillStyle = '#8b321a';
    ctx.beginPath();
    ctx.ellipse(0, 12, 18, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    const fingers: Array<[number, number, number]> = [
      [-16, -8, -0.35],
      [-8, -22, -0.14],
      [1, -26, 0.02],
      [10, -22, 0.16],
      [19, -8, 0.42],
    ];
    for (const [fx, fy, fr] of fingers) {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(fr);
      ctx.beginPath();
      ctx.roundRect(-4, -18, 8, 24, 4);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };
  drawHand(355, 245, 0.9, -0.2);
  drawHand(415, 275, 0.8, 0.18);
  drawHand(1510, 230, 0.95, -0.12);

  const drawFadedGazelle = (gx: number, gy: number, sc: number) => {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.scale(sc, sc);
    ctx.fillStyle = '#752915';
    ctx.strokeStyle = '#752915';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 0, 24, 8, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(18, -4);
    ctx.lineTo(31, -22);
    ctx.lineTo(40, -20);
    ctx.moveTo(31, -22);
    ctx.quadraticCurveTo(22, -38, 12, -39);
    ctx.moveTo(-16, 4);
    ctx.lineTo(-34, 22);
    ctx.moveTo(-10, 5);
    ctx.lineTo(-22, 26);
    ctx.moveTo(14, 3);
    ctx.lineTo(30, 20);
    ctx.moveTo(18, 2);
    ctx.lineTo(36, 12);
    ctx.stroke();
    ctx.restore();
  };
  drawFadedGazelle(690, 265, 0.95);
  drawFadedGazelle(785, 245, 0.78);
  ctx.restore();

  // Subtle rocky ledge floor band at bottom
  const floorGrad = ctx.createLinearGradient(0, 790, 0, REF_H);
  floorGrad.addColorStop(0, 'rgba(92, 46, 22, 0)');
  floorGrad.addColorStop(0.45, 'rgba(82, 40, 18, 0.34)');
  floorGrad.addColorStop(1, 'rgba(44, 20, 9, 0.70)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 790, REF_W, REF_H - 790);

  // Extra fine surface mineral dust & crisp pitted weathering speckles across the full cliff
  for (let i = 0; i < 1600; i++) {
    const sx = rand() * REF_W;
    const sy = rand() * REF_H;
    const s = 1 + rand() * 2.3;
    const pick = rand();
    ctx.fillStyle =
      pick < 0.42
        ? 'rgba(48, 21, 9, 0.22)'
        : pick < 0.78
          ? 'rgba(255, 228, 184, 0.20)'
          : 'rgba(136, 56, 26, 0.16)';
    ctx.fillRect(sx, sy, s, s);
  }

  return c;
}

/**
 * Pre-baked translucent foreground stone-erosion overlay (1920×1080).
 * Drawn OVER the Tassili paintings & ghost so pigments sit authentically embedded in weathered cracked rock!
 */
function bakeSaharaErosionOverlay(): HTMLCanvasElement {
  const c = makeOffscreen(REF_W, REF_H);
  const ctx = c.getContext('2d')!;
  const rand = seededRand(1099);

  // Delicate cross-cutting hairline rock cracks grazing across the painted frieze
  const overlayCracks: Array<[number, number, number, number, number, number]> = [
    [430, 520, 0.62, 210, 1.35, 1],
    [755, 495, 1.32, 235, 1.25, 1],
    [1065, 515, 0.78, 240, 1.4, 2],
    [1325, 540, 2.28, 195, 1.3, 1],
    [1540, 485, 1.72, 225, 1.35, 1],
    [265, 575, 0.45, 170, 1.15, 1],
  ];
  for (const [sx, sy, ang, len, lw, d] of overlayCracks) {
    drawDendriticCrack(ctx, sx, sy, ang, len, lw, d, rand, 0.56);
  }

  // Micro-flaking sandstone tooth showing through aged ochre & kaolin pigments (dry-rock erosion)
  for (let i = 0; i < 3400; i++) {
    const px = 120 + rand() * (REF_W - 240);
    const py = 260 + rand() * (REF_H - 360);
    const w = 0.9 + rand() * 2.1;
    const h = 0.8 + rand() * 1.7;
    const r = rand();
    if (r < 0.48) {
      ctx.fillStyle = `rgba(202, 146, 88, ${0.14 + rand() * 0.14})`;
    } else if (r < 0.78) {
      ctx.fillStyle = `rgba(54, 24, 10, ${0.11 + rand() * 0.12})`;
    } else {
      ctx.fillStyle = `rgba(255, 232, 192, ${0.12 + rand() * 0.12})`;
    }
    ctx.fillRect(px, py, w, h);
  }

  // Scattered tiny weathered flaking patches along the painted band
  for (let i = 0; i < 64; i++) {
    const px = 180 + rand() * (REF_W - 360);
    const py = 410 + rand() * 420;
    const rx = 2.5 + rand() * 7.5;
    const ry = 1.6 + rand() * 4.2;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(196, 140, 84, 0.16)' : 'rgba(72, 34, 14, 0.10)';
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

/**
 * Draws a museum-grade sculptural polychrome Tassili cattle bull (Bovidian period):
 * mineral iron-oxide gradient body, articulated knee/hoof legs, kaolin chalk flank patches,
 * dry-ochre hide stippling, sweeping lyre horns, startled eye & airborne chalk-dust hoof puffs.
 */
function drawTassiliBull(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sc: number,
  facing: 1 | -1,
  jumpH: number,
  headTilt: number,
  isLead: boolean,
  hoverGlow = 0,
): void {
  ctx.save();
  ctx.translate(x, y - jumpH);
  ctx.scale(facing * sc, sc);
  ctx.rotate(-jumpH * 0.0022);

  if (hoverGlow > 0.05) {
    const hg = ctx.createRadialGradient(0, 0, 12, 0, 0, 96);
    hg.addColorStop(0, `rgba(255, 224, 166, ${hoverGlow * 0.22})`);
    hg.addColorStop(1, 'rgba(255, 224, 166, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.ellipse(0, 0, 96, 62, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft feathered sandstone chalk-dust puffs & tiny mineral dust flecks under startled hooves
  if (jumpH > 6) {
    ctx.save();
    ctx.translate(0, jumpH);
    const puffAlpha = clamp(jumpH / 52, 0, 1) * 0.42;
    const puffs: Array<[number, number, number]> = [
      [-44, 64, 20 + jumpH * 0.16],
      [0, 67, 24 + jumpH * 0.18],
      [44, 63, 18 + jumpH * 0.15],
    ];
    for (const [px, py, pr] of puffs) {
      const dg = ctx.createRadialGradient(px, py, pr * 0.12, px, py, pr);
      dg.addColorStop(0, `rgba(248, 232, 200, ${puffAlpha})`);
      dg.addColorStop(0.6, `rgba(232, 196, 148, ${puffAlpha * 0.45})`);
      dg.addColorStop(1, 'rgba(232, 196, 148, 0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(px, py, pr * 1.15, pr * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(250, 234, 204, ${puffAlpha * 1.1})`;
    for (let k = 0; k < 7; k++) {
      const fx = -52 + k * 18 + Math.sin(k * 2.1) * 6;
      const fy = 58 - (k % 3) * 7 - jumpH * 0.08;
      ctx.fillRect(fx, fy, 2.6, 2.2);
    }
    ctx.restore();
  }

  // Mineral red-ochre pigment body (subtle iron-oxide tonal shading, weathered rock-art opacity)
  const bodyGrad = ctx.createLinearGradient(-66, -34, 66, 30);
  if (isLead) {
    bodyGrad.addColorStop(0, 'rgba(138, 46, 22, 0.90)');
    bodyGrad.addColorStop(0.55, 'rgba(154, 56, 26, 0.88)');
    bodyGrad.addColorStop(1, 'rgba(112, 34, 16, 0.92)');
  } else {
    bodyGrad.addColorStop(0, 'rgba(124, 42, 22, 0.86)');
    bodyGrad.addColorStop(0.55, 'rgba(136, 49, 25, 0.84)');
    bodyGrad.addColorStop(1, 'rgba(100, 32, 16, 0.88)');
  }
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = 'rgba(72, 22, 10, 0.78)';
  ctx.lineWidth = 2.6;

  // Sculptural articulated legs with knee joint & cloven hooves
  const kick = jumpH * 0.009;
  const drawLeg = (lx: number, ly: number, ang: number, isRear: boolean) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(isRear ? -8 : -6, -4);
    ctx.lineTo(isRear ? 8 : 6, -4);
    ctx.quadraticCurveTo(isRear ? 5 : 4, 22, 3.2, 34);
    ctx.lineTo(2.4, 58);
    ctx.lineTo(5.2, 63);
    ctx.lineTo(-3.5, 63);
    ctx.lineTo(-2.6, 57);
    ctx.lineTo(-3.5, 32);
    ctx.quadraticCurveTo(isRear ? -7 : -5, 16, isRear ? -8 : -6, -4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawLeg(-48, 12, 0.12 + kick, true);
  drawLeg(-32, 14, -0.06 + kick * 0.7, true);
  drawLeg(36, 13, -0.14 - kick, false);
  drawLeg(50, 12, 0.08 - kick * 0.8, false);

  // Swishing tail with tufted tip
  ctx.strokeStyle = 'rgba(104, 34, 16, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-63, -8);
  ctx.quadraticCurveTo(-84, 6 - jumpH * 0.2, -78, 34 - jumpH * 0.3);
  ctx.stroke();
  ctx.fillStyle = 'rgba(92, 28, 13, 0.86)';
  ctx.beginPath();
  ctx.ellipse(-78, 37 - jumpH * 0.3, 4.2, 7.5, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // Torso (graceful Tassili hourglass curve with subtle shoulder hump & muscular rump)
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = 'rgba(72, 22, 10, 0.78)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-64, -14);
  ctx.bezierCurveTo(-44, -29, -12, -26, 18, -32);
  ctx.bezierCurveTo(38, -36, 56, -28, 63, -17);
  ctx.bezierCurveTo(73, 2, 62, 26, 36, 24);
  ctx.bezierCurveTo(6, 19, -24, 24, -56, 22);
  ctx.bezierCurveTo(-73, 18, -75, -2, -64, -14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Clipped dry-brush mineral pigment stippling & organic kaolin chalk hide patches
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(244, 230, 198, 0.72)';
  ctx.beginPath();
  ctx.moveTo(-38, -14);
  ctx.bezierCurveTo(-22, -24, 4, -20, 8, -4);
  ctx.bezierCurveTo(10, 12, -16, 16, -34, 8);
  ctx.bezierCurveTo(-44, 2, -46, -8, -38, -14);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(16, -6);
  ctx.bezierCurveTo(30, -14, 46, -4, 44, 10);
  ctx.bezierCurveTo(40, 18, 22, 16, 14, 6);
  ctx.closePath();
  ctx.fill();

  const stipRand = seededRand(isLead ? 771 : 779);
  for (let i = 0; i < 48; i++) {
    const sx = -68 + stipRand() * 136;
    const sy = -34 + stipRand() * 58;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(210, 152, 92, 0.28)' : 'rgba(68, 22, 10, 0.22)';
    ctx.fillRect(sx, sy, 2.2 + stipRand() * 3.4, 1.8 + stipRand() * 2.6);
  }
  ctx.restore();

  // Neck, dewlap, ear, head & sweeping lyre horns
  ctx.save();
  ctx.translate(58, -14);
  ctx.rotate(headTilt);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-8, 17);
  ctx.quadraticCurveTo(9, -15, 25, -29);
  ctx.lineTo(45, -18);
  ctx.lineTo(40, -7);
  ctx.quadraticCurveTo(22, 2, 16, 14);
  ctx.quadraticCurveTo(10, 23, 5, 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Small pointed ear
  ctx.beginPath();
  ctx.moveTo(18, -22);
  ctx.lineTo(10, -29);
  ctx.lineTo(20, -27);
  ctx.closePath();
  ctx.fill();

  // Iconic curved Tassili lyre horns (chalk core + burnt-ochre shadow rim)
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(90, 32, 15, 0.62)';
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.moveTo(22, -26);
  ctx.bezierCurveTo(16, -64, 42, -88, 62, -74);
  ctx.moveTo(28, -24);
  ctx.bezierCurveTo(38, -56, 62, -72, 74, -56);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(244, 229, 196, 0.90)';
  ctx.lineWidth = 4.8;
  ctx.beginPath();
  ctx.moveTo(22, -26);
  ctx.bezierCurveTo(16, -64, 42, -88, 62, -74);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(28, -24);
  ctx.bezierCurveTo(38, -56, 62, -72, 74, -56);
  ctx.stroke();

  // Startled eye dot if jumping
  if (jumpH > 5) {
    ctx.fillStyle = '#fff5dc';
    ctx.beginPath();
    ctx.arc(30, -17, 4.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3b1208';
    ctx.beginPath();
    ctx.arc(31, -17, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

/**
 * Draws a sculptural Tassili pastoralist herder (ostrich-plume headdress, woven quiver,
 * flint-tipped spear, hunting bow & primitive chalk "?" when startled by the ghost).
 */
function drawTassiliHerder(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sc: number,
  confused: number,
  localT: number,
  hoverGlow = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(sc, sc);

  if (hoverGlow > 0.05) {
    const hg = ctx.createRadialGradient(0, -18, 10, 0, -18, 112);
    hg.addColorStop(0, `rgba(255, 224, 166, ${hoverGlow * 0.24})`);
    hg.addColorStop(1, 'rgba(255, 224, 166, 0)');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(0, -18, 112, 0, Math.PI * 2);
    ctx.fill();
  }

  const react = clamp(Math.max(confused, hoverGlow * 0.72), 0, 1);
  const headAngle = react * Math.sin(localT * 6) * 0.24;
  const armLift = react * 0.62;

  const ochreDark = 'rgba(104, 33, 17, 0.90)';
  const ochreOutline = 'rgba(72, 21, 10, 0.78)';
  ctx.fillStyle = ochreDark;
  ctx.strokeStyle = ochreOutline;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Woven quiver slung diagonally across back
  ctx.save();
  ctx.rotate(-0.42);
  ctx.fillStyle = 'rgba(136, 54, 24, 0.84)';
  ctx.fillRect(-16, -34, 8, 36);
  ctx.strokeStyle = 'rgba(242, 226, 194, 0.72)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-14, -34);
  ctx.lineTo(-16, -45);
  ctx.moveTo(-10, -34);
  ctx.lineTo(-10, -46);
  ctx.stroke();
  ctx.restore();

  // Sculptural anatomical Tassili legs
  ctx.fillStyle = ochreDark;
  ctx.beginPath();
  ctx.moveTo(-10, 12);
  ctx.quadraticCurveTo(-24, 36, -24, 62);
  ctx.quadraticCurveTo(-24, 82, -16, 106);
  ctx.lineTo(-26, 110);
  ctx.lineTo(-12, 111);
  ctx.quadraticCurveTo(-13, 84, -14, 62);
  ctx.quadraticCurveTo(-8, 38, -1, 14);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(2, 13);
  ctx.quadraticCurveTo(18, 36, 26, 62);
  ctx.quadraticCurveTo(34, 84, 34, 106);
  ctx.lineTo(44, 109);
  ctx.lineTo(29, 110);
  ctx.quadraticCurveTo(22, 84, 17, 63);
  ctx.quadraticCurveTo(10, 39, 11, 14);
  ctx.closePath();
  ctx.fill();

  // Tapered athletic torso with broad Tassili shoulders & chalk ceremonial waistcloth + sash
  ctx.beginPath();
  ctx.moveTo(-18, -42);
  ctx.quadraticCurveTo(1, -46, 20, -42);
  ctx.quadraticCurveTo(14, -14, 10, 16);
  ctx.lineTo(-11, 16);
  ctx.quadraticCurveTo(-14, -14, -18, -42);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(244, 231, 204, 0.82)';
  ctx.fillRect(-13, 5, 26, 11);
  ctx.strokeStyle = 'rgba(244, 231, 204, 0.72)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-10, 16);
  ctx.lineTo(-15, 29);
  ctx.moveTo(9, 16);
  ctx.lineTo(13, 27);
  ctx.moveTo(-13, -32);
  ctx.lineTo(14, -28);
  ctx.stroke();

  // Head in Tassili profile with ceremonial ostrich-plume headdress
  ctx.save();
  ctx.translate(2, -57);
  ctx.rotate(headAngle);
  ctx.fillStyle = ochreDark;
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 14.5, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-11, -3);
  ctx.lineTo(-16, 3);
  ctx.lineTo(-9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 229, 196, 0.86)';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-12, -5);
  ctx.quadraticCurveTo(0, -9, 12, -5);
  ctx.moveTo(-3, -12);
  ctx.quadraticCurveTo(-18, -36, -28, -25);
  ctx.moveTo(4, -12);
  ctx.quadraticCurveTo(0, -42, 16, -37);
  ctx.stroke();
  ctx.restore();

  // Raised spear arm + long prehistoric spear with lashed leaf-shaped flint tip
  ctx.save();
  ctx.translate(15, -35);
  ctx.rotate(-0.3 - armLift);
  ctx.fillStyle = ochreDark;
  ctx.beginPath();
  ctx.moveTo(-3, -4);
  ctx.lineTo(35, -29);
  ctx.lineTo(56, -48);
  ctx.lineTo(59, -43);
  ctx.lineTo(38, -21);
  ctx.lineTo(2, 5);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(70, 21, 10, 0.90)';
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(20, 48);
  ctx.lineTo(74, -112);
  ctx.stroke();
  ctx.fillStyle = 'rgba(239, 224, 190, 0.92)';
  ctx.beginPath();
  ctx.moveTo(74, -112);
  ctx.lineTo(85, -140);
  ctx.lineTo(66, -124);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 226, 188, 0.78)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(69, -108);
  ctx.lineTo(78, -111);
  ctx.stroke();
  ctx.restore();

  // Left arm holding curved hunting bow with taut sinew bowstring
  const bowLift = react * -14;
  ctx.fillStyle = ochreDark;
  ctx.beginPath();
  ctx.moveTo(-14, -37);
  ctx.lineTo(-43, -19 + bowLift);
  ctx.lineTo(-40, -13 + bowLift);
  ctx.lineTo(-12, -29);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(82, 24, 12, 0.88)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(-50, -16 + bowLift, 34, -1.2, 1.2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240, 222, 188, 0.56)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-50 + Math.cos(-1.2) * 34, -16 + bowLift + Math.sin(-1.2) * 34);
  ctx.lineTo(-50 + Math.cos(1.2) * 34, -16 + bowLift + Math.sin(1.2) * 34);
  ctx.stroke();

  // Primitive rock-art "?" symbol when confused
  if (confused > 0.2) {
    ctx.save();
    ctx.globalAlpha = confused;
    ctx.translate(14, -114 - Math.sin(localT * 8) * 5);
    ctx.strokeStyle = '#f6e7c6';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, -12, 11, Math.PI, Math.PI * 0.25, false);
    ctx.lineTo(0, 4);
    ctx.stroke();
    ctx.fillStyle = '#f6e7c6';
    ctx.beginPath();
    ctx.arc(0, 14, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawBlownHandStencil(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rotation: number,
  alpha: number,
  variant: TassiliPigmentVariant = 'ochre',
): void {
  if (alpha <= 0.01) return;
  const colors = resolvePigmentColors(variant);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  const mist = ctx.createRadialGradient(0, -6, 6, 0, -6, 42);
  mist.addColorStop(0, colors.mist);
  mist.addColorStop(0.55, colors.mist);
  mist.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mist;
  ctx.beginPath();
  ctx.arc(0, -6, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(232, 189, 138, 0.72)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 11.5, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  const fingers: Array<[number, number, number, number, number]> = [
    [-13, -1, -0.58, 3.6, 11],
    [-7.5, -15, -0.18, 3.4, 15],
    [-0.5, -18, 0.0, 3.6, 17],
    [6.5, -16, 0.18, 3.4, 15],
    [12, -10, 0.42, 3.0, 12],
  ];
  for (const [fx, fy, frot, frx, fry] of fingers) {
    ctx.beginPath();
    ctx.ellipse(fx, fy, frx, fry, frot, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawUserCaveStamp(
  ctx: CanvasRenderingContext2D,
  stamp: TassiliUserStamp,
  w: number,
  h: number,
  baseScale: number,
  nowMs: number,
): void {
  const x = stamp.nx * w;
  const y = stamp.ny * h;
  const puff = computeEnvelopePulse(stamp.createdAtMs, nowMs, 680);
  const popScale = stamp.scale * baseScale * (1 + puff * 0.18);
  const colors = resolvePigmentColors(stamp.colorVariant);

  ctx.save();
  if (puff > 0.02) {
    ctx.save();
    ctx.translate(x, y);
    const ringR = (22 + (1 - puff) * 34) * baseScale;
    ctx.strokeStyle = colors.dust;
    ctx.globalAlpha = puff * 0.82;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + stamp.rotation;
      const dist = ringR * 1.05;
      ctx.fillStyle = colors.dust;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, 2.5 * puff + 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (stamp.kind === 'hand') {
    drawBlownHandStencil(ctx, x, y, popScale * 0.92, stamp.rotation, 0.88, stamp.colorVariant);
    ctx.restore();
    return;
  }

  ctx.translate(x, y);
  ctx.rotate(stamp.rotation);
  ctx.scale(popScale, popScale);
  ctx.globalAlpha = 0.86;

  if (stamp.kind === 'spiral') {
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 4.0; a += 0.22) {
      const rad = (a / (Math.PI * 4.0)) * 22;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (a === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (stamp.kind === 'spirit') {
    ctx.fillStyle = colors.fill;
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.bezierCurveTo(12, -18, 15, -8, 14, 4);
    ctx.lineTo(13, 15);
    ctx.quadraticCurveTo(6, 19, 0, 14);
    ctx.quadraticCurveTo(-6, 19, -13, 15);
    ctx.lineTo(-14, 4);
    ctx.bezierCurveTo(-15, -8, -12, -18, 0, -18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#481b0f';
    ctx.beginPath();
    ctx.arc(-4.5, -5, 1.9, 0, Math.PI * 2);
    ctx.arc(4.5, -5, 1.9, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = colors.line;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.quadraticCurveTo(0, -6, 14, 2);
    ctx.lineTo(18, -10);
    ctx.moveTo(18, -10);
    ctx.quadraticCurveTo(8, -20, 1, -17);
    ctx.moveTo(-12, 4);
    ctx.lineTo(-20, 16);
    ctx.moveTo(10, 3);
    ctx.lineTo(18, 15);
    ctx.stroke();
  }

  ctx.restore();
}

function drawInteractiveTorchlight(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  nx: number,
  ny: number,
  highlights: TassiliMotifHighlight,
): void {
  const px = nx * w;
  const py = ny * h;
  const maxHover = Math.max(
    highlights.cattle,
    highlights.gazelle,
    highlights.shaman,
    highlights.spiral,
    highlights.bowl,
    highlights.hearth,
    highlights.mural,
    highlights.dancer,
  );
  const rad = Math.min(w, h) * (0.20 + maxHover * 0.05);

  ctx.save();
  const torch = ctx.createRadialGradient(px, py, 4, px, py, rad);
  torch.addColorStop(0, `rgba(255, 224, 158, ${0.20 + maxHover * 0.09})`);
  torch.addColorStop(0.45, 'rgba(242, 174, 96, 0.08)');
  torch.addColorStop(1, 'rgba(242, 174, 96, 0)');
  ctx.fillStyle = torch;
  ctx.beginPath();
  ctx.arc(px, py, rad, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createTassiliScene(): SceneModule {
  let saharaWallCanvas: HTMLCanvasElement | null = null;
  let saharaErosionCanvas: HTMLCanvasElement | null = null;

  const ensureBakedAssets = () => {
    if (saharaWallCanvas && saharaErosionCanvas) return;
    const tile = bakeSandstoneTile();
    saharaWallCanvas = bakeSaharaWall(tile);
    saharaErosionCanvas = bakeSaharaErosionOverlay();
  };

  return {
    era,
    init() {
      if (typeof document !== 'undefined') {
        ensureBakedAssets();
      }
    },

    render(renderCtx: SceneRenderContext, ghost: GhostState) {
      ensureBakedAssets();
      const { ctx, width: w, height: h, eraLocalTime, panelOffsetX, tassiliInteraction } = renderCtx;

      const interactionState = tassiliInteraction?.state;
      const nowMs = tassiliInteraction?.nowMs ?? 0;
      const pointer = interactionState?.pointer ?? { nx: 0.5, ny: 0.5, active: false };
      const highlights = evaluateTassiliProximity(pointer, w, h);
      const bowlSplashPulse = interactionState
        ? computeEnvelopePulse(interactionState.bowlSplashAtMs, nowMs, 700)
        : 0;
      const hearthStokePulse = interactionState
        ? computeEnvelopePulse(interactionState.hearthPulseAtMs, nowMs, 720)
        : 0;

      // Scale factor mapping reference 1920×1080 proportions cleanly onto current viewport
      const sx = w / REF_W;
      const sy = h / REF_H;
      const uniScale = Math.min(sx, sy);

      // Reference Era 1 choreography: Ghost pokes the lead bull's curved horn at eraLocalTime ≈ 2.62s!
      const pokeTime = eraLocalTime - 2.62;
      const startled =
        pokeTime > 0 ? Math.exp(-pokeTime * 1.15) * Math.abs(Math.sin(pokeTime * 6.5)) : 0;
      const clickStartle = Math.max(bowlSplashPulse, hearthStokePulse) * 34;
      const herdJump =
        (pokeTime > 0 && pokeTime < 2.2
          ? Math.max(0, Math.sin(clamp(pokeTime / 0.55, 0, 1) * Math.PI)) * 68 + startled * 26
          : 0) + clickStartle;
      const secondaryJump =
        (pokeTime > 0.14 && pokeTime < 2.3
          ? Math.max(0, Math.sin(clamp((pokeTime - 0.14) / 0.52, 0, 1) * Math.PI)) * 52
          : 0) +
        clickStartle * 0.65;
      const confused =
        smoothstep(2.75, 3.15, eraLocalTime) * (1 - smoothstep(4.9, 5.6, eraLocalTime));
      const handReach =
        smoothstep(2.15, 2.58, eraLocalTime) * (1 - smoothstep(2.85, 3.35, eraLocalTime));

      ctx.save();

      // Layer 1: Pre-baked Tassili sandstone cliff wall (strata ledges, dendritic cracks, tafoni pores & micro-pits)
      if (saharaWallCanvas) {
        ctx.drawImage(saharaWallCanvas, 0, 0, w, h);
      }

      // Layer 2: Polychrome cattle herd & prehistoric pastoralists painted onto the sandstone wall
      ctx.save();
      ctx.translate(panelOffsetX * 0.42, 0);

      // Subtle vertical elevation lift (-0.035h) keeps hooves cleanly above the floating bottom ControlBar
      const yLift = -h * 0.035;
      const bullHover = Math.max(highlights.cattle, highlights.mural);
      const herderHover = highlights.shaman;

      drawTassiliBull(
        ctx,
        455 * sx,
        650 * sy + yLift,
        0.86 * uniScale,
        1,
        secondaryJump * 0.85 * uniScale,
        -secondaryJump * 0.006,
        false,
        bullHover * 0.5,
      );
      drawTassiliBull(
        ctx,
        710 * sx,
        685 * sy + yLift,
        0.96 * uniScale,
        1,
        secondaryJump * 1.05 * uniScale,
        -secondaryJump * 0.008,
        false,
        bullHover * 0.6,
      );
      // Lead bull right where Little Ghost pokes the curved Tassili lyre horn!
      const leadBullX = 1110 * sx;
      const leadBullY = 625 * sy + yLift;
      drawTassiliBull(
        ctx,
        leadBullX,
        leadBullY,
        1.24 * uniScale,
        -1,
        herdJump * uniScale,
        herdJump * 0.007,
        true,
        bullHover,
      );
      drawTassiliBull(
        ctx,
        1345 * sx,
        725 * sy + yLift,
        0.92 * uniScale,
        -1,
        secondaryJump * 0.9 * uniScale,
        secondaryJump * 0.005,
        false,
        bullHover * 0.5,
      );

      // Prehistoric pastoralists looking confused with raised flint-tipped spear & bow
      drawTassiliHerder(
        ctx,
        1525 * sx,
        635 * sy + yLift,
        1.12 * uniScale,
        confused,
        eraLocalTime,
        herderHover,
      );
      drawTassiliHerder(
        ctx,
        290 * sx,
        695 * sy + yLift,
        0.88 * uniScale,
        confused * 0.6,
        eraLocalTime + 0.4,
        highlights.cattle * 0.4,
      );

      // Horn-poke chalk spark lines right on beat!
      if (pokeTime > -0.05 && pokeTime < 0.55) {
        const sp = 1 - clamp(Math.abs(pokeTime - 0.14) / 0.35, 0, 1);
        ctx.save();
        ctx.translate(1018 * sx, 526 * sy + yLift - herdJump * 0.45 * uniScale);
        ctx.scale(uniScale, uniScale);
        ctx.strokeStyle = `rgba(255, 242, 206, ${sp * 0.9})`;
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        for (let i = 0; i < 6; i++) {
          const a = -2.2 + i * 0.52;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
          ctx.lineTo(Math.cos(a) * (32 + sp * 18), Math.sin(a) * (32 + sp * 18));
          ctx.stroke();
        }
        ctx.restore();
      }

      // User-clicked prehistoric cave stamps & glyphs on the rock wall
      if (interactionState && interactionState.stamps.length > 0) {
        const stampBaseScale = Math.min(w, h) / 760;
        for (const stamp of interactionState.stamps) {
          drawUserCaveStamp(ctx, stamp, w, h, stampBaseScale, nowMs);
        }
      }

      ctx.restore(); // end parallax frieze

      // Interactive warm stone-lamp torchlight following cursor across sandstone wall
      if (pointer.active) {
        drawInteractiveTorchlight(ctx, w, h, pointer.nx, pointer.ny, highlights);
      }

      // Layer 3: Hero Little Ghost rendered in Tassili chalk & burnt-ochre pigment!
      if (ghost.visibleInCorridor) {
        const baseX = ghost.screenX * w;
        const baseY = ghost.screenY * h;
        // Guide Little Ghost cleanly beside the lead bull's lyre horn tip so its extended hand pokes the horn without covering the bull's head
        const pokeApproach =
          smoothstep(1.75, 2.48, eraLocalTime) * (1 - smoothstep(3.35, 4.15, eraLocalTime));
        const targetX = 885 * sx + panelOffsetX * 0.42;
        const targetY = 475 * sy + yLift;
        const gx = baseX + (targetX - baseX) * pokeApproach * 0.85;
        const gy = baseY + (targetY - baseY) * pokeApproach * 0.72;

        const r = Math.max(40, Math.min(64, Math.min(w, h) * 0.064));
        const animGhost: GhostState = {
          ...ghost,
          tilt: ghost.tilt + handReach * 0.14,
          lookX: ghost.lookX + handReach * 0.45,
          rightHand: {
            dx: ghost.rightHand.dx + handReach * 0.62,
            dy: ghost.rightHand.dy - handReach * 0.14,
            rotation: ghost.rightHand.rotation - handReach * 0.42,
            extension: ghost.rightHand.extension + handReach * 0.55,
          },
          expression:
            pokeTime > 0 && pokeTime < 1.35
              ? 'delighted'
              : handReach > 0.2
                ? 'mischievous'
                : ghost.expression,
        };

        drawStyledGhost(ctx, gx, gy, animGhost, {
          radius: r,
          style: 'tassili',
          time: eraLocalTime,
        });
      }

      // Layer 4: Pre-baked stone-erosion & hairline crack overlay uniting pigment into weathered sandstone
      if (saharaErosionCanvas) {
        ctx.drawImage(saharaErosionCanvas, 0, 0, w, h);
      }

      // Warm drifting desert sunlit dust motes (foreground atmosphere)
      ctx.save();
      for (let i = 0; i < 18; i++) {
        const dx = (((i * 197 + eraLocalTime * (18 + (i % 4) * 7)) % (REF_W + 80)) - 40) * sx;
        const dy = (140 + ((i * 89) % 740) + Math.sin(eraLocalTime * 1.6 + i) * 18) * sy;
        ctx.fillStyle = 'rgba(255, 232, 186, 0.24)';
        ctx.beginPath();
        ctx.arc(dx, dy, (2 + (i % 3) * 1.4) * uniScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Corner archival postage stamp card anchored cleanly on top (outside rock erosion overlay)
      ctx.save();
      ctx.translate(panelOffsetX, 0);
      drawEraStampCard(ctx, era, w, h);
      ctx.restore();

      ctx.restore();
    },

    dispose() {
      saharaWallCanvas = null;
      saharaErosionCanvas = null;
    },
  };
}
