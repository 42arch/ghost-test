/**
 * Offscreen procedural texture generator (100% deterministic, zero external assets).
 * Provides archival watercolor journal paper, silk weave, clay relief grain,
 * cyanotype wash, cardstock fibers, and halftone matrices.
 */

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const textureCache = new Map<string, HTMLCanvasElement>();

function createCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Generates a warm archival cotton watercolor paper texture with organic fibers,
 * micro-speckling, subtle tonal clouds, and optional central binding crease.
 */
export function getWatercolorPaperTexture(width = 512, height = 512, withCrease = false): HTMLCanvasElement {
  const key = `watercolor-${width}x${height}-${withCrease ? 'crease' : 'plain'}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(20260401);

  // Warm cream base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, width, height);
  baseGrad.addColorStop(0, '#F7F1E4');
  baseGrad.addColorStop(0.5, '#F3EBD9');
  baseGrad.addColorStop(1, '#EDE2CC');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft watercolor wash mottling
  for (let i = 0; i < 28; i++) {
    const cx = rand() * width;
    const cy = rand() * height;
    const r = (0.12 + rand() * 0.25) * Math.max(width, height);
    const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
    const warm = rand() > 0.5;
    g.addColorStop(0, warm ? 'rgba(214, 193, 158, 0.09)' : 'rgba(255, 252, 245, 0.11)');
    g.addColorStop(1, 'rgba(243, 235, 217, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, width, height);
  }

  // Fine cold-press paper grain
  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * 14;
    data[i] = Math.min(255, Math.max(0, data[i] + n));
    data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n * 0.95));
    data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n * 0.85));
  }
  ctx.putImageData(img, 0, 0);

  // Delicate cotton pulp fibers
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 240; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const len = 4 + rand() * 14;
    const ang = rand() * Math.PI * 2;
    const cpx = x + Math.cos(ang + 0.5) * len * 0.5;
    const cpy = y + Math.sin(ang + 0.5) * len * 0.5;
    const ex = x + Math.cos(ang) * len;
    const ey = y + Math.sin(ang) * len;
    ctx.strokeStyle =
      rand() > 0.45 ? 'rgba(138, 114, 86, 0.085)' : 'rgba(255, 253, 248, 0.16)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cpx, cpy, ex, ey);
    ctx.stroke();
  }

  // Optional central book-binding fold shadow
  if (withCrease) {
    const mid = width * 0.5;
    const crease = ctx.createLinearGradient(mid - 36, 0, mid + 36, 0);
    crease.addColorStop(0, 'rgba(92, 69, 44, 0)');
    crease.addColorStop(0.38, 'rgba(92, 69, 44, 0.065)');
    crease.addColorStop(0.49, 'rgba(66, 48, 30, 0.16)');
    crease.addColorStop(0.51, 'rgba(255, 250, 240, 0.14)');
    crease.addColorStop(0.65, 'rgba(92, 69, 44, 0.045)');
    crease.addColorStop(1, 'rgba(92, 69, 44, 0)');
    ctx.fillStyle = crease;
    ctx.fillRect(mid - 36, 0, 72, height);
  }

  // Warm archival edge vignette
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.34,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.72,
  );
  vig.addColorStop(0, 'rgba(125, 96, 62, 0)');
  vig.addColorStop(1, 'rgba(116, 86, 52, 0.18)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  textureCache.set(key, canvas);
  return canvas;
}

/**
 * Generates a tileable medium-specific tactile texture overlay (256x256)
 * so every era panel exhibits material grain instead of flat fills.
 */
export function getMediumGrainTile(kind: string): HTMLCanvasElement {
  const key = `grain-${kind}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const size = 256;
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d')!;
  let seed = 1337;
  for (let i = 0; i < kind.length; i++) {
    seed = (seed * 31 + kind.charCodeAt(i)) >>> 0;
  }
  const rand = mulberry32(seed);

  if (kind === 'embroidery') {
    // Silk satin directional sheen weave
    for (let y = 0; y < size; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, y, size, 1.5);
    }
    for (let x = 0; x < size; x += 4) {
      ctx.fillStyle = 'rgba(255,244,214,0.028)';
      ctx.fillRect(x, 0, 1, size);
    }
  } else if (kind === 'halftone' || kind === 'bauhaus') {
    // Crisp halftone / letterpress paper grain + angled dot matrix
    const step = kind === 'halftone' ? 10 : 14;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const offsetX = (Math.floor(y / step) % 2) * (step * 0.5);
        ctx.fillStyle = kind === 'halftone' ? 'rgba(30,24,18,0.065)' : 'rgba(40,34,26,0.045)';
        ctx.beginPath();
        ctx.arc((x + offsetX) % size, y, kind === 'halftone' ? 1.55 : 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === 'cyanotype' || kind === 'devtools') {
    // Subtle precision engineering / pixel grid
    const step = kind === 'cyanotype' ? 32 : 24;
    ctx.strokeStyle =
      kind === 'cyanotype' ? 'rgba(220, 238, 255, 0.085)' : 'rgba(92, 200, 235, 0.055)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i + 0.5, 0);
      ctx.lineTo(i + 0.5, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i + 0.5);
      ctx.lineTo(size, i + 0.5);
      ctx.stroke();
    }
  } else if (kind === 'tassili') {
    // Stratified Saharan sandstone pores, quartz sparkles, and iron-oxide ochre mottling
    for (let y = 0; y < size; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(92, 42, 22, 0.045)' : 'rgba(245, 214, 168, 0.035)';
      ctx.fillRect(0, y, size, 2 + (y % 3 === 0 ? 1 : 0));
    }
    for (let i = 0; i < 820; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.7 + rand() * 2.1;
      const tone = rand();
      ctx.fillStyle =
        tone > 0.62
          ? 'rgba(78, 36, 18, 0.085)'
          : tone > 0.25
            ? 'rgba(176, 84, 46, 0.055)'
            : 'rgba(255, 238, 206, 0.065)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'egyptPapyrus') {
    // Crisp horizontal and vertical cross-laminated Nile papyrus reed strips with organic flecks
    for (let y = 0; y < size; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(138, 92, 32, 0.055)' : 'rgba(255, 240, 198, 0.045)';
      ctx.fillRect(0, y, size, 3.5);
      ctx.fillStyle = 'rgba(104, 68, 22, 0.04)';
      ctx.fillRect(0, y + 6, size, 1);
    }
    for (let x = 0; x < size; x += 14) {
      ctx.fillStyle = x % 28 === 0 ? 'rgba(128, 86, 28, 0.035)' : 'rgba(255, 245, 210, 0.03)';
      ctx.fillRect(x, 0, 2, size);
    }
    for (let i = 0; i < 420; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(102, 62, 18, 0.065)' : 'rgba(255, 246, 215, 0.065)';
      ctx.fillRect(x, y, 1.5 + rand() * 3.5, 1.1);
    }
  } else if (kind === 'renaissanceParchment') {
    // Warm aged calfskin vellum mottling, subtle iron-gall foxing, and faint drafting pricking dots
    for (let i = 0; i < 24; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rad = 18 + rand() * 44;
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
      g.addColorStop(0, rand() > 0.5 ? 'rgba(148, 108, 62, 0.05)' : 'rgba(255, 248, 230, 0.055)');
      g.addColorStop(1, 'rgba(220, 198, 160, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
    for (let i = 0; i < 460; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.5 + rand() * 1.4;
      ctx.fillStyle = rand() > 0.72 ? 'rgba(110, 72, 34, 0.07)' : 'rgba(255, 250, 236, 0.055)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'claymation') {
    // Tactile plasticine clay surface: micro-undulation dimples (lit top-left / shaded bottom-right),
    // faint pressed fingerprint ridge whorls, subtle spatula smoothing strokes, and matte studio flecks
    for (let i = 0; i < 64; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const rad = 5 + rand() * 15;
      // Alternating subtle concave micro-dimple & raised tiny clay bump
      const concave = i % 2 === 0;
      const g = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
      if (concave) {
        g.addColorStop(0, 'rgba(62, 38, 22, 0.085)');
        g.addColorStop(0.5, 'rgba(92, 62, 38, 0.015)');
        g.addColorStop(1, 'rgba(255, 250, 238, 0.09)');
      } else {
        g.addColorStop(0, 'rgba(255, 250, 238, 0.085)');
        g.addColorStop(0.5, 'rgba(140, 108, 76, 0.015)');
        g.addColorStop(1, 'rgba(58, 36, 20, 0.08)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad, rad * (0.65 + rand() * 0.35), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine pressed fingerprint ridge micro-whorls scattered organically across the tile
    ctx.lineCap = 'round';
    for (let w = 0; w < 9; w++) {
      const wx = rand() * size;
      const wy = rand() * size;
      const rot = rand() * Math.PI * 2;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(rot);
      for (let r = 1; r <= 4; r++) {
        ctx.strokeStyle = 'rgba(64, 40, 22, 0.065)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 3.8, r * 2.4, 0.15, -0.5, Math.PI * 1.25);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 250, 238, 0.075)';
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.ellipse(0.6, 0.6, r * 3.8, r * 2.4, 0.15, -0.4, Math.PI * 1.15);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Subtle wooden-tool / thumb smoothing striations
    for (let s = 0; s < 22; s++) {
      const x1 = rand() * size;
      const y1 = rand() * size;
      const len = 14 + rand() * 28;
      const ang = (rand() - 0.5) * 0.7;
      ctx.strokeStyle = s % 2 === 0 ? 'rgba(68, 44, 24, 0.045)' : 'rgba(255, 250, 236, 0.05)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(
        x1 + Math.cos(ang) * len * 0.5,
        y1 + Math.sin(ang) * len * 0.5 + 3,
        x1 + Math.cos(ang) * len,
        y1 + Math.sin(ang) * len,
      );
      ctx.stroke();
    }

    // Fine matte wax & studio micro-lint pores
    for (let i = 0; i < 340; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 250, 240, 0.075)' : 'rgba(54, 34, 20, 0.07)';
      ctx.beginPath();
      ctx.arc(x, y, 0.55 + rand() * 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'clay' || kind === 'papercut') {
    // Tactile mineral pores / cotton cardstock fibers
    for (let i = 0; i < 600; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 1.9;
      ctx.fillStyle =
        rand() > 0.5 ? 'rgba(48, 28, 14, 0.06)' : 'rgba(255, 246, 232, 0.06)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // General organic fine film/etching grain
    for (let i = 0; i < 900; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }

  textureCache.set(key, canvas);
  return canvas;
}

export function getWatercolorPaperDataUrl(withCrease = false): string {
  const c = getWatercolorPaperTexture(512, 512, withCrease);
  return c.toDataURL('image/png');
}
