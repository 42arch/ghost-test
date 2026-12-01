import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';

/**
 * Curated Bar-2 gag peak timestamps (in global film seconds) for each of the 16 eras.
 * Each timestamp sits inside Bar 2 ([eraStart + 2.0, eraStart + 4.0]) where cameraX
 * rests squarely on the era center (no border split) and the medium-specific gag peaks.
 */
export const HIGHLIGHT_BAR2_OFFSETS: readonly number[] = [
  3.15, // 01 Tassili: cave-art mini-ghost mural completed, gazelle & shaman alive with wonder
  3.15, // 02 Clay: wet handprints stamped, scribe shaking stylus
  3.15, // 03 Egypt Papyrus: Egyptian pose + golden-lapis scarab rolling blazing solar disc
  3.15, // 04 Stained Glass: rainbow beam nudged onto knight visor, > < squint
  2.75, // 05 Embroidery: golden thread tugged loose & curled, crane glancing
  3.15, // 06 Renaissance Parchment: Vitruvian ring illuminated + Da Vinci ornithopter taking flight
  2.70, // 07 Zoetrope: pushing spinning brass rim amid galloping ponies
  3.15, // 08 Cyanotype: compass & straightedge 360° orbit mid-sweep (~225°)
  2.80, // 09 Bauhaus: tower tilted dramatically, yellow sphere rolling
  2.95, // 10 Rubber-Hose: pressing streetlamp shade down gently
  3.10, // 11 Halftone: stealing red "!" across comic gutter
  3.15, // 12 Oscilloscope: twisting FREQ knob while Lissajous & vector ghost ripple in sine waves
  3.35, // 13 Neon: CAFE · 24H illuminated steadily after double-tap
  3.02, // 14 8-Bit Pixel: bumping "?" block & popping spinning coin +100
  3.15, // 15 Low-Poly: lifting Utah teapot lid with triangle wireframe steam
  3.10, // 16 Claymation: clapperboard clap + clay ghost in crimson beret + woolly clay sheep hopping
  2.95, // 17 Y2K OS: cascading classic dialog echo trail
  3.25, // 18 Papercut: lifting paper cloud corner to peek
  3.05, // 19 Particles: grand swirling luminous curl-noise vortex
  2.95, // 20 DevTools: pulling bottom-right CSS resize handle tall
  3.05, // 21 TikTok: upward swipe with directional motion blur switching journal fragments
];

export const HIGHLIGHT_TIMESTAMPS: readonly number[] = ERAS.map(
  (_era, idx) => INTRO_DURATION + idx * ERA_DURATION + HIGHLIGHT_BAR2_OFFSETS[idx],
);

export function getHighlightTimestamp(eraIndex: number): number {
  const clamped = Math.max(0, Math.min(ERAS.length - 1, Math.floor(eraIndex)));
  return HIGHLIGHT_TIMESTAMPS[clamped];
}

export function computeThumbnailDimensions(
  viewportWidth: number,
  viewportHeight: number,
  targetWidth = 360,
): { width: number; height: number } {
  const safeW = Math.max(320, viewportWidth);
  const safeH = Math.max(240, viewportHeight);
  const aspect = safeW / safeH;
  // Clamp thumbnail aspect cleanly near 16:9 / 16:10 so stamps never distort wildly
  const clampedAspect = Math.max(1.45, Math.min(1.9, aspect));
  const width = Math.max(160, Math.round(targetWidth));
  const height = Math.max(90, Math.round(width / clampedAspect));
  return { width, height };
}

/**
 * WebGL readRenderTargetPixels returns rows bottom-to-top; Canvas2D ImageData expects top-to-bottom.
 */
export function flipRgbaRowsVertically(
  src: Uint8Array,
  width: number,
  height: number,
  dst?: Uint8ClampedArray,
): Uint8ClampedArray {
  const rowBytes = width * 4;
  const out = dst && dst.length === width * height * 4 ? dst : new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const srcOffset = (height - 1 - y) * rowBytes;
    const dstOffset = y * rowBytes;
    out.set(src.subarray(srcOffset, srcOffset + rowBytes), dstOffset);
  }
  return out;
}
