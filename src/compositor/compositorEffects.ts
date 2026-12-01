import { ERAS } from '../timeline/eras';

/**
 * Per-panel post-processing shader effect identifier passed to WebGLCompositor:
 * - 0: None (clean passthrough)
 * - 1: Era 11 Halftone (panel index 10) — analog film grain flicker, stochastic dust specks & exposure breathing
 * - 2: Era 13 Neon (panel index 12) — dynamic anisotropic neon halo bloom, scanlines & phosphor sweep
 */
export type CompositorPostEffectKind = 0 | 1 | 2;

export function getPanelPostEffectKind(panelIndex: number): CompositorPostEffectKind {
  if (panelIndex < 0 || panelIndex >= ERAS.length) {
    return 0;
  }
  const slug = ERAS[panelIndex]?.slug;
  if (slug === 'halftone') {
    return 1;
  }
  if (slug === 'neon') {
    return 2;
  }
  return 0;
}
