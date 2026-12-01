import test from 'node:test';
import assert from 'node:assert/strict';
import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';
import {
  evaluateDevToolsChoreography,
  evaluateParticleFieldChoreography,
  evaluateRubberHoseChoreography,
  evaluateStainedGlassChoreography,
} from './stage2Choreography';

test('Era 04 Stained Glass tilts crystal prism onto knight, triggers squint & shield raise in Bar 2, and recovers in Bar 3', () => {
  const bar1 = evaluateStainedGlassChoreography(0.8);
  const bar2 = evaluateStainedGlassChoreography(3.1);
  const tease = evaluateStainedGlassChoreography(3.55);
  const blink = evaluateStainedGlassChoreography(4.94);
  const bar3 = evaluateStainedGlassChoreography(5.4);

  assert.equal(bar1.knightSquint, 0);
  assert.equal(bar1.shieldRaise, 0);
  assert.ok(bar2.beamTiltRad > 0.15);
  assert.ok(bar2.rainbowOnKnight > 0.8);
  assert.equal(bar2.knightSquint, 1);
  assert.ok(bar2.prismTiltRad < -0.35);
  assert.ok(bar2.prismFlash > 0.7);
  assert.ok(tease.shieldRaise > 0.85);
  assert.ok(tease.teasePulse > 0.3);
  assert.ok(tease.sweatDrop > 0.8);
  assert.ok(blink.knightBlink > 0.8);
  assert.equal(bar3.knightSquint, 0);
  assert.equal(bar3.shieldRaise, 0);
});

test('Era 10 Rubber-Hose presses lampshade in Bar 2, springs back, and bows politely in Bar 3', () => {
  const bar1 = evaluateRubberHoseChoreography(0.4);
  const pressPeak = evaluateRubberHoseChoreography(2.9);
  const bowPeak = evaluateRubberHoseChoreography(4.3);

  assert.equal(bar1.shadePress, 0);
  assert.equal(pressPeak.shadePress, 1);
  assert.ok(pressPeak.shadeSquash > 0.7);
  assert.ok(bowPeak.politeBow > 0.8);
});

test('Era 19 Particle Field perturbs along entry path, gathers into dense nebula on hover, shifts density on move, and snaps at 19->20', () => {
  const particlesIdx = ERAS.findIndex((e) => e.slug === 'particles');
  const particlesStart = INTRO_DURATION + particlesIdx * ERA_DURATION;
  const particlesExit = particlesStart + ERA_DURATION;

  const entry = evaluateParticleFieldChoreography(0.9, particlesStart + 0.9);
  const hoverNebula = evaluateParticleFieldChoreography(3.0, particlesStart + 3.0);
  const movingNebula = evaluateParticleFieldChoreography(4.35, particlesStart + 4.35);
  const snapPeak = evaluateParticleFieldChoreography(6.0, particlesExit);

  assert.ok(entry.pathWake > 0.8);
  assert.equal(entry.nebulaGather, 0);
  assert.equal(hoverNebula.nebulaGather, 1);
  assert.ok(hoverNebula.nebulaDensity > 1.15);
  assert.ok(movingNebula.pathWake > 0.8);
  assert.ok(movingNebula.nebulaDensity < hoverNebula.nebulaDensity - 0.35);
  assert.equal(snapPeak.freezeSnap, 1);
  assert.equal(snapPeak.flowSpeed, 0);
});

test('Era 20 DevTools stretches ghost tall when grabbing resize handle, springs back, and winks at viewer', () => {
  const enter = evaluateDevToolsChoreography(0.5, 0);
  const stretch = evaluateDevToolsChoreography(2.95, 0);
  const wink = evaluateDevToolsChoreography(4.15, 0);
  const settled = evaluateDevToolsChoreography(5.6, 0);

  assert.equal(enter.stretchScaleY, 1.0);
  assert.equal(stretch.grabActive, 1);
  assert.ok(stretch.stretchScaleY > 1.32);
  assert.ok(stretch.boxHeightPx > 210);
  assert.ok(wink.audienceWink > 0.9);
  assert.ok(Math.abs(settled.stretchScaleY - 1.0) < 0.02);
});
