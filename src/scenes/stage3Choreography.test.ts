import test from 'node:test';
import assert from 'node:assert/strict';
import { ERA_DURATION, ERAS, INTRO_DURATION } from '../timeline/eras';
import { getGhostState } from '../rig/ghostRig';
import {
  evaluateBauhausChoreography,
  evaluateClayChoreography,
  evaluateCyanotypeChoreography,
  evaluateEmbroideryChoreography,
  evaluateHalftoneChoreography,
  evaluateLowpolyChoreography,
  evaluateNeonChoreography,
  evaluateOscilloscopeChoreography,
  evaluateOscilloscopeGhostX,
  evaluatePapercutChoreography,
  evaluatePixelGameChoreography,
  evaluateTassiliChoreography,
  evaluateY2kChoreography,
  evaluateZoetropeChoreography,
} from './stage3Choreography';

test('Era 01 Tassili dips ochre pigment, stamps a hand stencil, permanently paints a mini-ghost mural, and animates gallery life', () => {
  const early = evaluateTassiliChoreography(0.9);
  const dip = evaluateTassiliChoreography(1.92);
  const painting = evaluateTassiliChoreography(2.6);
  const highlight = evaluateTassiliChoreography(3.15);
  const settled = evaluateTassiliChoreography(5.7);

  assert.equal(early.paintProgress, 0);
  assert.equal(early.stencilStampProgress, 0);
  assert.equal(early.muralBounce, 0);
  assert.equal(early.shamanWonder, 0);

  assert.ok(dip.dipPigment > 0.75, `Expected dipPigment > 0.75, got ${dip.dipPigment}`);
  assert.equal(painting.stencilStampProgress, 1);
  assert.ok(painting.paintProgress > 0.4 && painting.paintProgress < 0.85);
  assert.ok(painting.ochreGlow > 0.8);

  assert.equal(highlight.paintProgress, 1, 'Expected permanent mural fully painted by 3.15s highlight');
  assert.ok(highlight.shamanWonder > 0.9, `Expected shamanWonder > 0.9 at 3.15s, got ${highlight.shamanWonder}`);
  assert.ok(highlight.gazelleLeap > 0.35, `Expected gazelleLeap > 0.35 at 3.15s, got ${highlight.gazelleLeap}`);
  assert.ok(highlight.muralBounce > 0.35, `Expected muralBounce > 0.35 at 3.15s, got ${highlight.muralBounce}`);
  assert.ok(highlight.dancerStep > 0.35, `Expected dancerStep > 0.35 at 3.15s, got ${highlight.dancerStep}`);
  assert.ok(highlight.muralWakeWave > 0.45, `Expected muralWakeWave > 0.45 at 3.15s, got ${highlight.muralWakeWave}`);
  assert.ok(highlight.hearthFlare > 0.85, `Expected hearthFlare > 0.85 at 3.15s, got ${highlight.hearthFlare}`);

  assert.equal(settled.stencilStampProgress, 1);
  assert.equal(settled.paintProgress, 1, 'Cave painting must remain permanently on the sandstone wall');
  assert.equal(settled.shamanWonder, 0);
});

test('Era 02 Clay leaves permanent recessed handprints with real-time moisture pooling and angers the bas-relief scribe', () => {
  const early = evaluateClayChoreography(0.8);
  const pressPeak = evaluateClayChoreography(2.72);
  const freshPrint = evaluateClayChoreography(3.4);
  const late = evaluateClayChoreography(5.2);

  assert.equal(early.imprintDepth, 0);
  assert.equal(early.imprintMoisture, 0);
  assert.equal(early.rimDisplace, 0);
  assert.ok(early.wetnessReflectivity > 0.5);

  assert.ok(pressPeak.pressDown > 0.7);
  assert.ok(pressPeak.imprintMoisture > 0.95);
  assert.ok(pressPeak.rimDisplace > 0.95);
  assert.ok(pressPeak.wetnessReflectivity > early.wetnessReflectivity);

  assert.equal(freshPrint.imprintDepth, 1);
  assert.ok(freshPrint.imprintMoisture > 0.9);
  assert.equal(late.imprintDepth, 1);
  assert.ok(late.imprintMoisture > 0.72 && late.imprintMoisture < pressPeak.imprintMoisture);
  assert.ok(late.rimDisplace > 0.85);
  assert.ok(late.scribeAnger > 0.7);
});

test('Era 03 Embroidery pulls gold thread loose with elastic tension, spring vibration, and puckering then pats it flat', () => {
  const calm = evaluateEmbroideryChoreography(0.9);
  const tug = evaluateEmbroideryChoreography(2.65);
  const twang = evaluateEmbroideryChoreography(3.03);
  const pat = evaluateEmbroideryChoreography(3.65);
  const after = evaluateEmbroideryChoreography(4.8);

  assert.equal(calm.threadTension, 0);
  assert.equal(calm.fabricPucker, 0);
  assert.ok(tug.tugAmount > 0.7);
  assert.ok(tug.threadLoose > 0.7);
  assert.ok(tug.threadTension > 0.85);
  assert.ok(tug.fabricPucker > 0.8);
  assert.ok(tug.unraveledStitches > 0.7);
  assert.ok(Math.abs(twang.threadVibration) > 0.35);
  assert.ok(pat.patFlat > 0.4);
  assert.ok(after.threadLoose < 0.15);
  assert.ok(after.fabricPucker < 0.1);
  assert.equal(after.unraveledStitches, 0);
});

test('Era 04 Zoetrope accelerates drum angle during Bar 2 push', () => {
  const pre = evaluateZoetropeChoreography(1.5);
  const push = evaluateZoetropeChoreography(2.7);
  const post = evaluateZoetropeChoreography(4.5);

  assert.ok(push.pushProgress > 0.5);
  assert.ok(push.speedBoost > 0.6);
  assert.ok(post.drumAngle > pre.drumAngle + 8.0);
});

test('Era 05 Cyanotype orbits center O with compass and straightedge to scribe a permanent 360° circle and reveals datums bottom-to-top', () => {
  const early = evaluateCyanotypeChoreography(0.6);
  const before = evaluateCyanotypeChoreography(1.0);
  const rising = evaluateCyanotypeChoreography(1.65);
  const midSweep = evaluateCyanotypeChoreography(3.15);
  const completed = evaluateCyanotypeChoreography(4.8);

  // Bottom-to-top elevation datum progression: ±0.00m -> +8.10m -> +12.40m -> +15.60m
  assert.ok(early.elevationDatums[0].progress > 0.1);
  assert.equal(early.elevationDatums[1].progress, 0);
  assert.equal(early.elevationDatums[2].progress, 0);
  assert.equal(early.elevationDatums[3].progress, 0);

  assert.equal(before.orbitActive, 0);
  assert.equal(before.sweepProgress, 0);
  assert.equal(before.sweepDegrees, 0);
  assert.equal(before.elevationDatums[0].progress, 1);
  assert.ok(before.elevationDatums[1].progress > 0 && before.elevationDatums[1].progress < 1);
  assert.equal(before.elevationDatums[2].progress, 0);

  assert.equal(rising.elevationDatums[1].progress, 1);
  assert.ok(rising.elevationDatums[2].progress > 0.4 && rising.elevationDatums[2].progress < 1);
  assert.equal(rising.elevationDatums[3].progress, 0);
  assert.ok(rising.scaleBarReveal > 0.95);
  assert.ok(rising.planDimReveal > 0.75);

  assert.ok(midSweep.orbitActive > 0.95);
  assert.ok(midSweep.straightedgeSlide > 0.9);
  assert.ok(midSweep.rulerTickReveal > 0.99);
  assert.ok(midSweep.sweepProgress > 0.45 && midSweep.sweepProgress < 0.85);
  assert.ok(midSweep.sweepDegrees >= 165 && midSweep.sweepDegrees <= 300);
  assert.equal(midSweep.elevationDatums[3].progress, 1);
  assert.equal(midSweep.elevationDatums[3].displayMeters, 15.6);

  assert.equal(completed.sweepProgress, 1);
  assert.equal(completed.sweepDegrees, 360);
  assert.equal(completed.orbitActive, 0);
  assert.equal(completed.datumScanProgress, 1);
  assert.deepEqual(
    completed.elevationDatums.map((d) => d.displayMeters),
    [0, 8.1, 12.4, 15.6],
  );
});

test('Era 06 Bauhaus catapults yellow sphere off seesaw, ricochets, catches mid-air, restores 0° balance continuously', () => {
  const knock = evaluateBauhausChoreography(1.94);
  const ricochet = evaluateBauhausChoreography(2.58);
  const highlight = evaluateBauhausChoreography(2.80);
  const caught = evaluateBauhausChoreography(3.04);
  const restored = evaluateBauhausChoreography(4.22);
  const settled = evaluateBauhausChoreography(4.80);

  assert.ok(knock.bumpImpact > 0.85, `Expected knock bumpImpact > 0.85, got ${knock.bumpImpact}`);
  assert.ok(ricochet.ricochetFlash > 0.7, `Expected ricochet flash at 2.58s, got ${ricochet.ricochetFlash}`);
  assert.ok(highlight.towerTiltRad > 0.25, `Expected dramatic tower tilt at 2.80s, got ${highlight.towerTiltRad}`);
  assert.equal(highlight.ballAirborne, 1, 'Expected yellow sphere soaring mid-air at 2.80s highlight');
  assert.ok(highlight.ballY < -0.55, `Expected sphere high in parabolic arc at 2.80s, got y=${highlight.ballY}`);

  assert.equal(caught.ballHeld, 1, 'Expected ghost holding yellow sphere after mid-air catch');
  assert.ok(caught.catchBounce > 0.5, `Expected elastic catch bounce at 3.04s, got ${caught.catchBounce}`);
  assert.ok(restored.equilibriumFlash > 0.75, `Expected 0° equilibrium snap flash at 4.22s, got ${restored.equilibriumFlash}`);
  assert.equal(restored.kreisLock, 1);
  assert.equal(restored.dreieckLock, 1);
  assert.equal(restored.quadratLock, 1);

  assert.equal(settled.towerTiltRad, 0);
  assert.equal(settled.ballX, 0);
  assert.equal(settled.ballY, 0);
  assert.equal(settled.ghostChoreoWeight, 0);

  // Verify mathematical continuity: yellow sphere never teleports between beam, ricochet, arc, catch, and toss!
  let maxStep = 0;
  let prev = evaluateBauhausChoreography(0);
  for (let i = 1; i <= 600; i++) {
    const cur = evaluateBauhausChoreography(i * 0.01);
    const step = Math.hypot(cur.ballX - prev.ballX, cur.ballY - prev.ballY);
    if (step > maxStep) maxStep = step;
    prev = cur;
  }
  assert.ok(maxStep < 0.14, `Expected continuous yellow sphere motion without jumps, maxStep=${maxStep}`);
});

test('Era 09 Halftone steals red exclamation mark and returns it cleanly', () => {
  const stolen = evaluateHalftoneChoreography(3.1);
  const returned = evaluateHalftoneChoreography(4.6);

  assert.ok(stolen.exclamationHeld > 0.8);
  assert.ok(stolen.detectiveConfusion > 0.8);
  assert.equal(returned.exclamationHeld, 0);
});

test('Era 10 Oscilloscope glides monotonically along carrier wave and resonates harmonically with Lissajous vortex', () => {
  const calm = evaluateOscilloscopeChoreography(1.0);
  const highlight = evaluateOscilloscopeChoreography(3.15);
  const pulse = evaluateOscilloscopeChoreography(4.2);
  const settled = evaluateOscilloscopeChoreography(5.1);

  assert.equal(calm.vortexResonance, 0);
  assert.equal(calm.ghostLissajousAura, 0);
  assert.equal(calm.stabilizePulse, 0);

  assert.ok(highlight.vortexResonance > 0.95, `Expected vortexResonance > 0.95 at 3.15s, got ${highlight.vortexResonance}`);
  assert.ok(highlight.ghostLissajousAura > 0.95, `Expected ghostLissajousAura > 0.95 at 3.15s, got ${highlight.ghostLissajousAura}`);
  assert.ok(highlight.couplingArcAlpha > 0.95, `Expected couplingArcAlpha > 0.95 at 3.15s, got ${highlight.couplingArcAlpha}`);
  assert.ok(highlight.lissajousMorph > 0.95, `Expected lissajousMorph > 0.95 at 3.15s, got ${highlight.lissajousMorph}`);

  assert.ok(pulse.stabilizePulse > 0.85, `Expected stabilizePulse > 0.85 at 4.2s, got ${pulse.stabilizePulse}`);
  assert.equal(settled.vortexResonance, 0);
  assert.equal(settled.ghostLissajousAura, 0);
  assert.equal(settled.stabilizePulse, 0);

  // Verify strict forward monotonicity and seamless border joins across the full 6s era using real ghostRig screenX
  const oscIdx = ERAS.findIndex((e) => e.slug === 'oscilloscope');
  const oscStart = INTRO_DURATION + oscIdx * ERA_DURATION;
  let prevX = evaluateOscilloscopeGhostX(1.0, getGhostState(oscStart + 1.0).screenX);
  for (let i = 1; i <= 400; i++) {
    const lt = 1.0 + i * 0.01;
    const rawX = getGhostState(oscStart + lt).screenX;
    const x = evaluateOscilloscopeGhostX(lt, rawX);
    assert.ok(x >= prevX - 1e-6, `Expected monotonic ghost X at lt=${lt}, prev=${prevX}, cur=${x}`);
    assert.ok(x - prevX < 0.02, `Expected smooth ghost X without jumps at lt=${lt}, step=${x - prevX}`);
    prevX = x;
  }
  const hx = evaluateOscilloscopeGhostX(3.15, getGhostState(oscStart + 3.15).screenX);
  assert.ok(hx >= 0.35 && hx <= 0.40, `Expected highlight ghost X near CRT center (~0.37), got ${hx}`);
});

test('Era 11 Neon stabilizes coffee sign brightness after second tap and triggers neon->wireframe morph', () => {
  const neonIdx = ERAS.findIndex((e) => e.slug === 'neon');
  const neonExitTime = INTRO_DURATION + (neonIdx + 1) * ERA_DURATION;
  const stable = evaluateNeonChoreography(3.6, neonExitTime - 2.4);
  const crossing = evaluateNeonChoreography(6.0, neonExitTime);

  assert.ok(stable.signBrightness > 0.94);
  assert.ok(crossing.wireframeMorph > 0.85);
});

test('Era 10 8-Bit Pixel Game jumps to bump the ? block, pops a spinning coin, increments score, and startles companion', () => {
  const walk = evaluatePixelGameChoreography(1.9);
  const bump = evaluatePixelGameChoreography(2.77);
  const coinPeak = evaluatePixelGameChoreography(3.05);
  const settled = evaluatePixelGameChoreography(4.9);

  assert.ok(walk.ghostChoreoWeight > 0.9);
  assert.equal(walk.blockHit, 0);
  assert.equal(walk.brickBurstAlpha, 0);
  assert.equal(walk.scoreValue, 800);
  assert.equal(walk.coinCount, 1);

  assert.ok(bump.jumpArc > 0.95, `Expected jump peak near impact, got ${bump.jumpArc}`);
  assert.ok(bump.blockHit > 0.7);
  assert.ok(bump.blockBump > 0.2);

  assert.ok(coinPeak.coinRise > 0.65);
  assert.ok(coinPeak.coinOpacity > 0.9);
  assert.ok(coinPeak.brickBurstAlpha > 0.75);
  assert.ok(coinPeak.brickBurstProgress > 0.35);
  assert.ok(coinPeak.scorePopup > 0.7);
  assert.ok(coinPeak.companionHop > 0.85);
  assert.equal(coinPeak.scoreValue, 900);
  assert.equal(coinPeak.coinCount, 2);

  assert.equal(settled.ghostChoreoWeight, 0);
  assert.equal(settled.blockHit, 1);
  assert.equal(settled.coinOpacity, 0);
  assert.equal(settled.brickBurstAlpha, 0);
  assert.equal(settled.scoreValue, 900);
  assert.ok(settled.pipeSproutRise >= 0.15 && settled.pipeSproutRise <= 1);
  assert.ok(settled.patrolPhase >= -1 && settled.patrolPhase <= 1);
});

test('Era 11 Lowpoly lifts Utah teapot lid and emits wireframe triangle steam in Bar 2', () => {
  const peak = evaluateLowpolyChoreography(3.2);
  const end = evaluateLowpolyChoreography(5.5);

  assert.ok(peak.lidLift > 0.9);
  assert.ok(peak.steamIntensity > 0.9);
  assert.equal(end.lidLift, 0);
});

test('Era 12 Y2K cascades up to 7 echo dialogs then dismisses after clicking OK', () => {
  const cascade = evaluateY2kChoreography(3.1);
  const click = evaluateY2kChoreography(3.9);
  const cleared = evaluateY2kChoreography(4.4);

  assert.equal(cascade.trailCount, 7);
  assert.ok(click.okPressed > 0.5);
  assert.equal(cleared.dialogVisible, false);
  assert.equal(cleared.trailCount, 0);
});

test('Era 12 Papercut slips behind cloud to peek, pulls star-lantern cord, illuminates shadowbox, and launches origami cranes', () => {
  const before = evaluatePapercutChoreography(1.0);
  const pull = evaluatePapercutChoreography(2.95);
  const peek = evaluatePapercutChoreography(3.2);
  const after = evaluatePapercutChoreography(4.95);

  assert.equal(before.slipDepth, 0);
  assert.equal(before.cordPull, 0);
  assert.ok(before.lightboxGlow < 0.2);

  assert.ok(pull.cordPull > 0.85, `Expected star-cord pull > 0.85 at 2.95s, got ${pull.cordPull}`);
  assert.ok(peek.slipDepth > 0.8);
  assert.ok(peek.cloudCornerLift > 0.8);
  assert.ok(peek.peekSmile > 0.8);
  assert.ok(peek.lightboxGlow > 0.95, `Expected warm shadowbox backlight lit at 3.2s, got ${peek.lightboxGlow}`);
  assert.ok(peek.birdHop > 0.25);

  // Backlight stays warmly illuminated & origami cranes rise high after ghost emerges
  assert.equal(after.slipDepth, 0);
  assert.equal(after.cloudCornerLift, 0);
  assert.equal(after.lightboxGlow, 1);
  assert.ok(after.origamiRise > 0.85);
});
