import test from 'node:test';
import assert from 'node:assert/strict';
import { ERAS } from '../timeline/eras';
import { getPanelPostEffectKind } from './compositorEffects';

test('getPanelPostEffectKind assigns analog grain flicker to halftone and neon glow/scanlines to neon', () => {
  assert.equal(getPanelPostEffectKind(-1), 0);

  for (let i = 0; i < ERAS.length; i++) {
    const kind = getPanelPostEffectKind(i);
    if (ERAS[i].slug === 'halftone') {
      assert.equal(kind, 1, 'halftone panel must enable film grain flicker effect');
    } else if (ERAS[i].slug === 'neon') {
      assert.equal(kind, 2, 'neon panel must enable dynamic neon halo + scanlines');
    } else {
      assert.equal(kind, 0, `${ERAS[i].slug} should remain clean passthrough`);
    }
  }

  assert.equal(getPanelPostEffectKind(99), 0);
});
