import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeOscilloscopeLayout,
  createInitialOscilloscopeState,
  evaluateOscilloscopeTransients,
  hasActiveOscilloscopeTransient,
  LISSAJOUS_RATIO_PRESETS,
  recordOscilloscopeClick,
  updateOscilloscopePointer,
  VOLTS_GAIN_PRESETS,
} from './oscilloscopeInteraction';

test('computeOscilloscopeLayout separates CRT, 2x2+1 knobs, pilot lamps, and BNC jacks cleanly above ControlBar', () => {
  const w = 1280;
  const h = 720;
  const layout = computeOscilloscopeLayout(w, h);

  assert.ok(layout.crtRect.x + layout.crtRect.w < layout.panelRect.x);
  assert.ok(layout.crtRect.y + layout.crtRect.h <= h - 104);
  assert.ok(layout.panelRect.y + layout.panelRect.h <= h - 104);
  assert.equal(layout.knobs.length, 5);

  // Row 1 -> Row 2 -> Hero Row 3 -> Jewel Lamps -> BNC all cleanly spaced without label collisions
  const [volts, time, phase, mod, freq] = layout.knobs;
  assert.equal(volts.cy, time.cy);
  assert.equal(phase.cy, mod.cy);
  assert.ok(phase.cy - volts.cy >= 90);
  assert.ok(freq.cy - phase.cy >= 95);
  assert.ok(layout.syncLamp.cy - (freq.cy + freq.radius) >= 48);
  assert.ok(layout.bncY - layout.syncLamp.cy >= 56);
  assert.ok(layout.bncY < layout.panelRect.y + layout.panelRect.h);
});

test('clicking all 5 Tektronix dials updates volts gain, X-Y/DUAL mode, phase, wave mod, and harmonic ratio', () => {
  const w = 1280;
  const h = 720;
  const layout = computeOscilloscopeLayout(w, h);
  const [volts, time, phase, mod, freq] = layout.knobs;
  let state = createInitialOscilloscopeState();

  const rVolts = recordOscilloscopeClick(state, volts.cx / w, volts.cy / h, w, h, 1000);
  assert.equal(rVolts.kind, 'volts-knob');
  assert.equal(rVolts.nextState.voltsIndex, 1 % VOLTS_GAIN_PRESETS.length);
  state = rVolts.nextState;

  const rTime = recordOscilloscopeClick(state, time.cx / w, time.cy / h, w, h, 1100);
  assert.equal(rTime.kind, 'time-knob');
  assert.equal(rTime.nextState.viewMode, 'dual');
  state = rTime.nextState;

  const rPhase = recordOscilloscopeClick(state, phase.cx / w, phase.cy / h, w, h, 1200);
  assert.equal(rPhase.kind, 'phase-knob');
  assert.equal(rPhase.nextState.phaseStep, 2);
  state = rPhase.nextState;

  const rMod = recordOscilloscopeClick(state, mod.cx / w, mod.cy / h, w, h, 1300);
  assert.equal(rMod.kind, 'mod-knob');
  assert.equal(rMod.nextState.waveMod, 'harmonic');
  state = rMod.nextState;

  const rFreq = recordOscilloscopeClick(state, freq.cx / w, freq.cy / h, w, h, 1400);
  assert.equal(rFreq.kind, 'freq-knob');
  assert.equal(rFreq.nextState.freqPresetIndex, 1 % LISSAJOUS_RATIO_PRESETS.length);
});

test('clicking X-Y SYNC emerald jewel triggers bounded harmonic pulse transients', () => {
  const w = 1280;
  const h = 720;
  const layout = computeOscilloscopeLayout(w, h);
  const state = createInitialOscilloscopeState();

  const rPulse = recordOscilloscopeClick(
    state,
    layout.syncLamp.cx / w,
    layout.syncLamp.cy / h,
    w,
    h,
    2200,
  );
  assert.equal(rPulse.kind, 'sync-pulse');
  assert.equal(hasActiveOscilloscopeTransient(rPulse.nextState, 2500), true);
  assert.ok(evaluateOscilloscopeTransients(rPulse.nextState, 2500).beamPulse > 0.5);
  assert.equal(hasActiveOscilloscopeTransient(rPulse.nextState, 4000), false);
});

test('pointer hover detects hero dial, sync jewel, CRT screen, and resets cleanly on leave', () => {
  const w = 1280;
  const h = 720;
  const layout = computeOscilloscopeLayout(w, h);
  const freq = layout.knobs[4];
  let state = createInitialOscilloscopeState();

  state = updateOscilloscopePointer(state, freq.cx / w, freq.cy / h, true, w, h);
  assert.equal(state.hoveredTarget, 'freq');

  state = updateOscilloscopePointer(state, layout.syncLamp.cx / w, layout.syncLamp.cy / h, true, w, h);
  assert.equal(state.hoveredTarget, 'sync');

  state = updateOscilloscopePointer(
    state,
    (layout.crtRect.x + layout.crtRect.w * 0.5) / w,
    (layout.crtRect.y + layout.crtRect.h * 0.5) / h,
    true,
    w,
    h,
  );
  assert.equal(state.hoveredTarget, 'crt');

  state = updateOscilloscopePointer(state, 0.5, 0.5, false, w, h);
  assert.equal(state.hoveredTarget, null);
  assert.equal(state.pointerActive, false);
});
