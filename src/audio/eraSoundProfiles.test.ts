import test from 'node:test';
import assert from 'node:assert/strict';
import { SEGMENTS, TOTAL_DURATION } from '../timeline/eras';
import {
  ALL_SEGMENT_IDS,
  ERA_SOUND_PROFILES,
  MAX_CONTINUOUS_DELTA_SEC,
  getSoundProfileForSegment,
  midiToFreq,
  resolveStepEventsBetween,
} from './eraSoundProfiles';

test('every segment in SEGMENTS has a distinct, well-formed sound profile', () => {
  assert.equal(SEGMENTS.length, 23);
  assert.equal(ALL_SEGMENT_IDS.length, 23);

  const seenSignatures = new Set<string>();
  const seenVoiceTypes = new Set<string>();
  const seenAmbientKinds = new Set<string>();

  for (const seg of SEGMENTS) {
    const profile = ERA_SOUND_PROFILES[seg.id];
    assert.ok(profile, `missing sound profile for segment ${seg.id}`);
    assert.equal(profile.segmentId, seg.id);
    assert.ok(!seenSignatures.has(profile.signature), `duplicate signature ${profile.signature}`);
    assert.ok(!seenVoiceTypes.has(profile.voiceType), `duplicate voiceType ${profile.voiceType}`);
    assert.ok(!seenAmbientKinds.has(profile.ambientKind), `duplicate ambientKind ${profile.ambientKind}`);
    seenSignatures.add(profile.signature);
    seenVoiceTypes.add(profile.voiceType);
    seenAmbientKinds.add(profile.ambientKind);

    assert.ok(profile.melodyPattern.length >= 8);
    assert.ok(profile.melodyPattern.some((n) => n !== null), `empty melody for ${seg.id}`);
    assert.ok(profile.filterCutoff >= 800 && profile.filterCutoff <= 10000);
    assert.ok(profile.reverbSend >= 0 && profile.reverbSend <= 1);
    assert.ok(profile.ambientGain > 0 && profile.ambientGain <= 0.1);

    for (const midi of [...profile.melodyPattern, ...profile.bassPattern]) {
      if (midi !== null) {
        const freq = midiToFreq(midi);
        assert.ok(Number.isFinite(freq) && freq > 20 && freq < 12000);
      }
    }
  }
});

test('midiToFreq computes accurate equal-temperament frequencies', () => {
  assert.ok(Math.abs(midiToFreq(69) - 440) < 1e-9);
  assert.ok(Math.abs(midiToFreq(81) - 880) < 1e-9);
  assert.ok(Math.abs(midiToFreq(57) - 220) < 1e-9);
  assert.ok(midiToFreq(60) < midiToFreq(64) && midiToFreq(64) < midiToFreq(67));
});

test('getSoundProfileForSegment falls back safely for unknown ids', () => {
  assert.equal(getSoundProfileForSegment('12-pixel-game').voiceType, 'chiptune');
  assert.equal(getSoundProfileForSegment('non-existent').segmentId, 'intro');
});

test('resolveStepEventsBetween emits beat-locked notes and prevents seek bursts', () => {
  // Normal 0.28s forward tick in Era 12 (16th-note subdivisions = 0.125s):
  // spans step 2 (0.25s, active), step 3 (0.375s, rest), and step 4 (0.50s, active)
  const era12Start = SEGMENTS.find((s) => s.id === '12-pixel-game')!.startTime;
  const steps = resolveStepEventsBetween(era12Start + 0.24, era12Start + 0.52);
  assert.ok(steps.every((e) => e.kind === 'step' && e.segmentId === '12-pixel-game'));
  assert.equal(steps.length, 2);
  assert.equal(steps[0].kind === 'step' && steps[0].stepIndex, 2);
  assert.equal(steps[1].kind === 'step' && steps[1].stepIndex, 4);

  // Seek jump (> MAX_CONTINUOUS_DELTA_SEC) must emit zero events (no note burst)
  assert.deepEqual(
    resolveStepEventsBetween(10.0, 10.0 + MAX_CONTINUOUS_DELTA_SEC + 0.05),
    [],
  );

  // Backward scrub or zero delta emits zero events
  assert.deepEqual(resolveStepEventsBetween(20.0, 19.8), []);
  assert.deepEqual(resolveStepEventsBetween(20.0, 20.0), []);
});

test('resolveStepEventsBetween emits transition SFX on era border crossings and Outro gag cues', () => {
  // Crossing Intro -> Era 01 at t = 5.0
  const crossingEvents = resolveStepEventsBetween(4.92, 5.08);
  const transition = crossingEvents.find((e) => e.kind === 'transition');
  assert.ok(transition, 'expected transition event at t=5.0');
  assert.equal(transition.fromSegmentId, 'intro');
  assert.equal(transition.toSegmentId, '01-tassili');
  assert.equal(transition.sfx, 'sand-whoosh');

  // Outro shutter flash at localTime = 3.5 (global 107 + 3.5 = 110.5)
  const outroStart = SEGMENTS[SEGMENTS.length - 1].startTime;
  const outroShutterEvents = resolveStepEventsBetween(outroStart + 3.45, outroStart + 3.55);
  assert.ok(
    outroShutterEvents.some((e) => e.kind === 'gag' && e.sfx === 'camera-shutter'),
    'expected camera-shutter gag cue in Outro',
  );

  // End of timeline stays bounded
  const endEvents = resolveStepEventsBetween(TOTAL_DURATION - 0.1, TOTAL_DURATION + 0.1);
  assert.ok(endEvents.every((e) => e.time <= TOTAL_DURATION + 1e-6));
});
