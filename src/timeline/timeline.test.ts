import test from 'node:test';
import assert from 'node:assert/strict';
import { ERAS, INTRO_DURATION, ERA_DURATION, OUTRO_DURATION, SEGMENTS, TOTAL_DURATION } from './eras';
import {
  BPM,
  BEAT_DURATION,
  BAR_DURATION,
  evaluateTimeline,
  formatTimecode,
  resolveCompositorPanels,
} from './timeline';

test('timeline constants match 120 BPM and 2:21 (141s) total duration across 21 eras', () => {
  assert.equal(BPM, 120);
  assert.equal(BEAT_DURATION, 0.5);
  assert.equal(BAR_DURATION, 2.0);
  assert.equal(INTRO_DURATION, 5.0);
  assert.equal(ERA_DURATION, 6.0);
  assert.equal(OUTRO_DURATION, 10.0);
  assert.equal(ERAS.length, 21);
  assert.equal(SEGMENTS.length, 23);
  assert.equal(TOTAL_DURATION, 141.0);
  for (const requiredSlug of [
    'tassili',
    'egyptPapyrus',
    'renaissanceParchment',
    'oscilloscope',
    'pixel8bit',
    'claymation',
    'tiktok',
  ]) {
    assert.equal(
      ERAS.some((e) => e.slug === requiredSlug),
      true,
      `Era slug ${requiredSlug} must be included`,
    );
  }
  assert.equal(
    ERAS[ERAS.length - 1].slug,
    'tiktok',
    'TikTok short-video era must be the final era',
  );
  assert.equal(
    ERAS.some((e) => e.slug === 'romanMosaic'),
    false,
    'Roman Mosaic era must be removed',
  );
  assert.equal(
    ERAS.some((e) => e.slug === 'star-chart'),
    false,
    'Baroque Star Chart era must be removed',
  );
});

test('23 segments partition [0, 141] contiguously without gaps', () => {
  assert.equal(SEGMENTS[0].startTime, 0);
  for (let i = 0; i < SEGMENTS.length - 1; i++) {
    assert.equal(SEGMENTS[i].endTime, SEGMENTS[i + 1].startTime);
  }
  assert.equal(SEGMENTS[SEGMENTS.length - 1].endTime, TOTAL_DURATION);
});

test('border crossings align precisely on strong beats at every era entrance', () => {
  for (let i = 0; i < ERAS.length; i++) {
    const tBorder = INTRO_DURATION + i * ERA_DURATION;
    // Every crossing must land on an integer beat
    assert.equal(tBorder % BEAT_DURATION, 0);
    const ev = evaluateTimeline(tBorder);
    assert.equal(ev.crossing.active, true);
    assert.equal(ev.crossing.borderIndex, i);
    assert.ok(Math.abs(ev.crossing.signedProgress) < 1e-6);
    assert.ok(Math.abs(ev.crossing.borderScreenX - 0.5) < 1e-6);
    assert.ok(ev.cameraZoom > 1.03, 'expected gentle camera zoom push-in at crossing');
  }
});

test('resolveCompositorPanels never flashes the previous scene at any point during all scene entrances', () => {
  for (let i = 0; i < ERAS.length; i++) {
    const tBorder = INTRO_DURATION + i * ERA_DURATION;
    const enteringPanel = i;
    let prevEnteringCoverage = 0;

    for (let dt = -1.05; dt <= 1.15; dt += 0.002) {
      const t = tBorder + dt;
      const tl = evaluateTimeline(t);
      const resolved = resolveCompositorPanels(tl);

      let enteringCoverage = 0;
      if (!resolved.hasSplit) {
        enteringCoverage = resolved.leftPanelIndex === enteringPanel ? 1 : 0;
      } else {
        if (resolved.leftPanelIndex === enteringPanel) {
          enteringCoverage += resolved.splitX;
        }
        if (resolved.rightPanelIndex === enteringPanel) {
          enteringCoverage += 1 - resolved.splitX;
        }
      }

      assert.ok(
        enteringCoverage >= prevEnteringCoverage - 1e-6,
        `Flash detected entering Era ${i + 1} at dt=${dt.toFixed(4)}s: coverage dropped from ${prevEnteringCoverage.toFixed(4)} to ${enteringCoverage.toFixed(4)}`,
      );
      prevEnteringCoverage = enteringCoverage;
    }

    assert.equal(prevEnteringCoverage, 1, `Era ${i + 1} must reach 100% screen coverage`);
  }
});

test('special qualitative transitions are tagged on neon exit and particles->devtools crossings', () => {
  const neonIdx = ERAS.findIndex((e) => e.slug === 'neon');
  const crossNeonExit = evaluateTimeline(INTRO_DURATION + (neonIdx + 1) * ERA_DURATION);
  assert.equal(crossNeonExit.crossing.specialTransition, 'neon-to-wireframe');

  const particlesIdx = ERAS.findIndex((e) => e.slug === 'particles');
  const crossParticlesExit = evaluateTimeline(INTRO_DURATION + (particlesIdx + 1) * ERA_DURATION);
  assert.equal(crossParticlesExit.crossing.specialTransition, 'particles-to-css');
});

test('only zoetrope, rubberhose, and claymation quantize internal time to 12 fps', () => {
  const zoeIdx = ERAS.findIndex((e) => e.slug === 'zoetrope');
  const zoeMid = evaluateTimeline(INTRO_DURATION + zoeIdx * ERA_DURATION + 2.13);
  assert.equal(zoeMid.segment.era?.slug, 'zoetrope');
  assert.equal(zoeMid.quantizedEraLocalTime, Math.floor(2.13 * 12) / 12);

  const rhIdx = ERAS.findIndex((e) => e.slug === 'rubberhose');
  const rhMid = evaluateTimeline(INTRO_DURATION + rhIdx * ERA_DURATION + 3.47);
  assert.equal(rhMid.segment.era?.slug, 'rubberhose');
  assert.equal(rhMid.quantizedEraLocalTime, Math.floor(3.47 * 12) / 12);

  const clayIdx = ERAS.findIndex((e) => e.slug === 'claymation');
  const clayMid = evaluateTimeline(INTRO_DURATION + clayIdx * ERA_DURATION + 2.71);
  assert.equal(clayMid.segment.era?.slug, 'claymation');
  assert.equal(clayMid.quantizedEraLocalTime, Math.floor(2.71 * 12) / 12);

  const era2Mid = evaluateTimeline(INTRO_DURATION + 1 * ERA_DURATION + 2.13);
  assert.equal(era2Mid.segment.era?.index, 2);
  assert.ok(Math.abs(era2Mid.quantizedEraLocalTime - 2.13) < 1e-6);
});

test('cameraX is strictly non-decreasing across the entire timeline', () => {
  let prev = -Infinity;
  for (let t = 0; t <= TOTAL_DURATION; t += 0.25) {
    const ev = evaluateTimeline(t);
    assert.ok(ev.cameraX >= prev - 1e-9, `cameraX decreased at t=${t}`);
    prev = ev.cameraX;
  }
});

test('outro choreography progresses through panorama, zoom + flashes, subtitle 2, and final-beat postmark', () => {
  const outroStart = INTRO_DURATION + ERAS.length * ERA_DURATION;

  const pano = evaluateTimeline(outroStart + 1.2);
  assert.equal(pano.segment.kind, 'outro');
  assert.ok(pano.outro.subtitle1Opacity > 0.8);
  assert.equal(pano.outro.zoomToSouvenir, 0);

  const flashMoment = evaluateTimeline(outroStart + 3.52);
  assert.ok(flashMoment.outro.flashIntensity > 0.5);
  assert.ok(flashMoment.outro.zoomToSouvenir > 0.2);

  const sub2Moment = evaluateTimeline(outroStart + 7.0);
  assert.ok(sub2Moment.outro.subtitle2Opacity > 0.8);
  assert.equal(sub2Moment.outro.zoomToSouvenir, 1);

  const finalBeat = evaluateTimeline(outroStart + 9.7);
  assert.ok(finalBeat.outro.ghostPeekProgress > 0.8);
  assert.ok(finalBeat.outro.postmarkOpacity > 0.8);
});

test('formatTimecode formats mm:ss accurately', () => {
  assert.equal(formatTimecode(0), '0:00');
  assert.equal(formatTimecode(5), '0:05');
  assert.equal(formatTimecode(65.9), '1:05');
  assert.equal(formatTimecode(141), '2:21');
});
