import { createTassiliScene } from './01-tassili';
import { createClayScene } from './01-clay';
import { createEgyptPapyrusScene } from './03-egypt-papyrus';
import { createStainedGlassScene } from './02-stained-glass';
import { createEmbroideryScene } from './03-embroidery';
import { createRenaissanceParchmentScene } from './07-renaissance-parchment';
import { createZoetropeScene } from './05-zoetrope';
import { createCyanotypeScene } from './06-cyanotype';
import { createBauhausScene } from './07-bauhaus';
import { createRubberhoseScene } from './08-rubberhose';
import { createHalftoneScene } from './09-halftone';
import { createOscilloscopeScene } from './09b-oscilloscope';
import { createNeonScene } from './10-neon';
import { createPixelGameScene } from './10b-pixel-game';
import { createLowpolyScene } from './11-lowpoly';
import { createClaymationScene } from './13b-claymation';
import { createY2kOsScene } from './12-y2k-os';
import { createPapercutScene } from './13-papercut';
import { createTiktokScene } from './15b-tiktok';
import { createParticlesScene } from './14-particles';
import { createDevtoolsScene } from './15-devtools';
import type { SceneModule } from './types';

export function createAllScenes(): SceneModule[] {
  const scenes: SceneModule[] = [
    createTassiliScene(),
    createClayScene(),
    createEgyptPapyrusScene(),
    createStainedGlassScene(),
    createEmbroideryScene(),
    createRenaissanceParchmentScene(),
    createZoetropeScene(),
    createCyanotypeScene(),
    createBauhausScene(),
    createRubberhoseScene(),
    createHalftoneScene(),
    createOscilloscopeScene(),
    createNeonScene(),
    createPixelGameScene(),
    createLowpolyScene(),
    createClaymationScene(),
    createY2kOsScene(),
    createPapercutScene(),
    createParticlesScene(),
    createDevtoolsScene(),
    createTiktokScene(),
  ];
  for (const s of scenes) {
    s.init();
  }
  return scenes;
}
