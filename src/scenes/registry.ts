import { createTassiliScene } from './01-tassili';
import { createClayScene } from './02-clay';
import { createEgyptPapyrusScene } from './03-egypt-papyrus';
import { createStainedGlassScene } from './04-stained-glass';
import { createEmbroideryScene } from './05-embroidery';
import { createRenaissanceParchmentScene } from './06-renaissance-parchment';
import { createZoetropeScene } from './07-zoetrope';
import { createCyanotypeScene } from './08-cyanotype';
import { createBauhausScene } from './09-bauhaus';
import { createRubberhoseScene } from './10-rubberhose';
import { createHalftoneScene } from './11-halftone';
import { createOscilloscopeScene } from './12-oscilloscope';
import { createNeonScene } from './13-neon';
import { createPixelGameScene } from './14-pixel-game';
import { createLowpolyScene } from './15-lowpoly';
import { createClaymationScene } from './16-claymation';
import { createY2kOsScene } from './17-y2k-os';
import { createPapercutScene } from './18-papercut';
import { createParticlesScene } from './19-particles';
import { createDevtoolsScene } from './20-devtools';
import { createTiktokScene } from './21-tiktok';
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
