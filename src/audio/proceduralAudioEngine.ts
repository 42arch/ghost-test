import {
  getSoundProfileForSegment,
  midiToFreq,
  resolveStepEventsBetween,
  type AmbientKind,
  type EraSoundProfile,
  type PercussionKind,
  type SfxKind,
  type VoiceType,
} from './eraSoundProfiles';

type AudioContextCtor = typeof AudioContext;

function getAudioContextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

function createSeededNoiseBuffer(
  ctx: AudioContext,
  durationSec: number,
  pink: boolean,
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  // Deterministic LCG PRNG
  let seed = pink ? 0x2f6e2b1 : 0x5d19a37;
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;

  for (let i = 0; i < length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const white = (seed / 0xffffffff) * 2 - 1;
    if (!pink) {
      data[i] = white;
    } else {
      // Paul Kellet pink noise filter
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
  }

  return buffer;
}

/**
 * 100% Procedural Web Audio API Music & Sound Effects Synthesizer.
 * Generates era-specific instrumentation, subtle ambient beds, border-crossing
 * transition audio, synchronized gag cues, and interactive click SFX with zero
 * external audio files.
 */
export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbBus: GainNode | null = null;

  private whiteNoise: AudioBuffer | null = null;
  private pinkNoise: AudioBuffer | null = null;

  // Persistent lightweight ambient bed nodes
  private ambientNoiseSource: AudioBufferSourceNode | null = null;
  private ambientNoiseFilter: BiquadFilterNode | null = null;
  private ambientNoiseGain: GainNode | null = null;
  private ambientDroneOsc1: OscillatorNode | null = null;
  private ambientDroneOsc2: OscillatorNode | null = null;
  private ambientDroneFilter: BiquadFilterNode | null = null;
  private ambientDroneGain: GainNode | null = null;

  private muted = false;
  private paused = true;
  private volume = 0.72;
  private activeSegmentId = 'intro';
  private lastInteractionMs = 0;
  private disposed = false;

  public isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Lazily initializes and resumes the AudioContext on a user gesture.
   * Returns true if the context is ready or resuming cleanly.
   */
  public unlock(): boolean {
    if (this.disposed) return false;
    const Ctor = getAudioContextCtor();
    if (!Ctor) return false;

    if (!this.ctx) {
      try {
        this.ctx = new Ctor();
        this.buildGraph(this.ctx);
      } catch {
        this.ctx = null;
        return false;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore browser autoplay block until next explicit gesture
      });
    }

    this.applyMasterGain();
    this.updateAmbientBed(this.activeSegmentId);
    return this.ctx.state === 'running';
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMasterGain();
    this.updateAmbientBed(this.activeSegmentId);
  }

  public setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.updateAmbientBed(this.activeSegmentId);
  }

  public setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyMasterGain();
  }

  /**
   * Called from the main playback loop to synchronize procedural music steps,
   * border transitions, synchronized gag cues, and the continuous era ambient bed.
   */
  public syncPlayback(
    prevTime: number,
    nextTime: number,
    segmentId: string,
    isPlaying: boolean,
    speed: number,
  ): void {
    if (this.disposed) return;

    const segmentChanged = segmentId !== this.activeSegmentId;
    this.activeSegmentId = segmentId;
    this.paused = !isPlaying;

    if (!this.ctx) return;

    if (segmentChanged) {
      this.updateAmbientBed(segmentId);
    }

    if (this.muted || !isPlaying || this.ctx.state !== 'running') {
      this.updateAmbientBed(segmentId);
      return;
    }

    const events = resolveStepEventsBetween(prevTime, nextTime);
    if (events.length === 0) return;

    const now = this.ctx.currentTime + 0.006;
    const safeSpeed = Math.max(0.5, Math.min(2, speed || 1));

    for (const ev of events) {
      // Preserve micro-offset inside the frame window so notes never bunch up
      const offset = Math.max(0, Math.min(0.08, (ev.time - prevTime) / safeSpeed));
      const when = now + offset;

      if (ev.kind === 'transition') {
        this.activeSegmentId = ev.toSegmentId;
        this.updateAmbientBed(ev.toSegmentId);
        this.triggerSfx(ev.sfx, when, 0.72);
      } else if (ev.kind === 'gag') {
        this.triggerSfx(ev.sfx, when, ev.intensity * 0.78);
      } else if (ev.kind === 'step') {
        const profile = getSoundProfileForSegment(ev.segmentId);
        if (ev.melodyMidi !== null) {
          this.triggerMelodyVoice(profile, ev.melodyMidi, when, ev.accent, safeSpeed);
        }
        if (ev.bassMidi !== null) {
          this.triggerBassVoice(profile, ev.bassMidi, when, ev.accent, safeSpeed);
        }
        if (ev.percussion !== null) {
          this.triggerPercussion(ev.percussion, when, ev.accent, profile.reverbSend);
        }
      }
    }
  }

  /**
   * Plays an immediate era-matched one-shot interactive sound when the user
   * clicks on stage, interacts with DevTools, or jumps between eras.
   */
  public playInteractionSfx(segmentId: string, overrideSfx?: SfxKind, intensity = 0.75): void {
    if (this.disposed || this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const nowMs = performance.now();
    if (nowMs - this.lastInteractionMs < 65) return;
    this.lastInteractionMs = nowMs;

    const profile = getSoundProfileForSegment(segmentId);
    const sfx = overrideSfx ?? profile.interactionSfx;
    this.triggerSfx(sfx, this.ctx.currentTime + 0.004, intensity);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.ambientNoiseSource?.stop();
      this.ambientDroneOsc1?.stop();
      this.ambientDroneOsc2?.stop();
    } catch {
      // Ignore already-stopped nodes
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }

  private buildGraph(ctx: AudioContext): void {
    this.whiteNoise = createSeededNoiseBuffer(ctx, 2.0, false);
    this.pinkNoise = createSeededNoiseBuffer(ctx, 2.0, true);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.16;

    const masterGain = ctx.createGain();
    masterGain.gain.value = this.muted ? 0 : this.volume;

    const dryBus = ctx.createGain();
    dryBus.gain.value = 1.0;

    // Lightweight procedural stereo algorithmic echo/reverb tank (zero IR files)
    const reverbBus = ctx.createGain();
    reverbBus.gain.value = 0.55;

    const delayL = ctx.createDelay(1.0);
    delayL.delayTime.value = 0.19;
    const delayR = ctx.createDelay(1.0);
    delayR.delayTime.value = 0.29;

    const fbL = ctx.createGain();
    fbL.gain.value = 0.34;
    const fbR = ctx.createGain();
    fbR.gain.value = 0.32;

    const dampFilter = ctx.createBiquadFilter();
    dampFilter.type = 'lowpass';
    dampFilter.frequency.value = 3100;

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.value = 0.62;

    reverbBus.connect(dampFilter);
    dampFilter.connect(delayL);
    dampFilter.connect(delayR);
    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);
    delayL.connect(reverbReturn);
    delayR.connect(reverbReturn);

    dryBus.connect(compressor);
    reverbReturn.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    this.compressor = compressor;
    this.masterGain = masterGain;
    this.dryBus = dryBus;
    this.reverbBus = reverbBus;

    // Continuous subtle ambient bed
    const ambNoise = ctx.createBufferSource();
    ambNoise.buffer = this.pinkNoise;
    ambNoise.loop = true;

    const ambNoiseFilter = ctx.createBiquadFilter();
    ambNoiseFilter.type = 'bandpass';
    ambNoiseFilter.frequency.value = 600;
    ambNoiseFilter.Q.value = 1.4;

    const ambNoiseGain = ctx.createGain();
    ambNoiseGain.gain.value = 0.0001;

    ambNoise.connect(ambNoiseFilter);
    ambNoiseFilter.connect(ambNoiseGain);
    ambNoiseGain.connect(dryBus);
    ambNoiseGain.connect(reverbBus);
    ambNoise.start();

    const drone1 = ctx.createOscillator();
    drone1.type = 'sine';
    drone1.frequency.value = 130.81;

    const drone2 = ctx.createOscillator();
    drone2.type = 'triangle';
    drone2.frequency.value = 196.0;

    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 520;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.0001;

    drone1.connect(droneFilter);
    drone2.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(dryBus);
    droneGain.connect(reverbBus);
    drone1.start();
    drone2.start();

    this.ambientNoiseSource = ambNoise;
    this.ambientNoiseFilter = ambNoiseFilter;
    this.ambientNoiseGain = ambNoiseGain;
    this.ambientDroneOsc1 = drone1;
    this.ambientDroneOsc2 = drone2;
    this.ambientDroneFilter = droneFilter;
    this.ambientDroneGain = droneGain;
  }

  private applyMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.muted ? 0 : this.volume;
    this.masterGain.gain.setTargetAtTime(target, now, 0.04);
  }

  private updateAmbientBed(segmentId: string): void {
    if (
      !this.ctx ||
      !this.ambientNoiseFilter ||
      !this.ambientNoiseGain ||
      !this.ambientDroneOsc1 ||
      !this.ambientDroneOsc2 ||
      !this.ambientDroneFilter ||
      !this.ambientDroneGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const active = !this.muted && !this.paused && this.ctx.state === 'running';
    if (!active) {
      this.ambientNoiseGain.gain.setTargetAtTime(0.0001, now, 0.12);
      this.ambientDroneGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }

    const profile = getSoundProfileForSegment(segmentId);
    const baseFreq = midiToFreq(profile.ambientBaseMidi);
    const cfg = this.getAmbientRecipe(profile.ambientKind, baseFreq, profile.ambientGain);

    this.ambientNoiseFilter.type = cfg.noiseFilterType;
    this.ambientNoiseFilter.frequency.setTargetAtTime(cfg.noiseFreq, now, 0.18);
    this.ambientNoiseFilter.Q.setTargetAtTime(cfg.noiseQ, now, 0.18);
    this.ambientNoiseGain.gain.setTargetAtTime(cfg.noiseGain, now, 0.22);

    this.ambientDroneOsc1.type = cfg.droneWave1;
    this.ambientDroneOsc2.type = cfg.droneWave2;
    this.ambientDroneOsc1.frequency.setTargetAtTime(cfg.droneFreq1, now, 0.16);
    this.ambientDroneOsc2.frequency.setTargetAtTime(cfg.droneFreq2, now, 0.16);
    this.ambientDroneFilter.frequency.setTargetAtTime(cfg.droneCutoff, now, 0.18);
    this.ambientDroneGain.gain.setTargetAtTime(cfg.droneGain, now, 0.24);
  }

  private getAmbientRecipe(
    kind: AmbientKind,
    baseFreq: number,
    gain: number,
  ): {
    noiseFilterType: BiquadFilterType;
    noiseFreq: number;
    noiseQ: number;
    noiseGain: number;
    droneWave1: OscillatorType;
    droneWave2: OscillatorType;
    droneFreq1: number;
    droneFreq2: number;
    droneCutoff: number;
    droneGain: number;
  } {
    switch (kind) {
      case 'desert-wind':
        return {
          noiseFilterType: 'bandpass',
          noiseFreq: 520,
          noiseQ: 2.2,
          noiseGain: gain * 1.15,
          droneWave1: 'sine',
          droneWave2: 'sine',
          droneFreq1: baseFreq * 0.5,
          droneFreq2: baseFreq * 0.75,
          droneCutoff: 360,
          droneGain: gain * 0.35,
        };
      case 'cathedral-drone':
        return {
          noiseFilterType: 'lowpass',
          noiseFreq: 420,
          noiseQ: 0.7,
          noiseGain: gain * 0.2,
          droneWave1: 'triangle',
          droneWave2: 'sawtooth',
          droneFreq1: baseFreq,
          droneFreq2: baseFreq * 1.498, // Perfect fifth
          droneCutoff: 780,
          droneGain: gain * 0.85,
        };
      case 'neon-buzz':
        return {
          noiseFilterType: 'bandpass',
          noiseFreq: 1800,
          noiseQ: 3.0,
          noiseGain: gain * 0.22,
          droneWave1: 'sawtooth',
          droneWave2: 'sawtooth',
          droneFreq1: baseFreq,
          droneFreq2: baseFreq * 1.007, // Warm synthwave detune
          droneCutoff: 440,
          droneGain: gain * 0.78,
        };
      case 'crt-sine':
        return {
          noiseFilterType: 'highpass',
          noiseFreq: 2400,
          noiseQ: 1.0,
          noiseGain: gain * 0.14,
          droneWave1: 'sine',
          droneWave2: 'sine',
          droneFreq1: baseFreq,
          droneFreq2: baseFreq * 1.5,
          droneCutoff: 900,
          droneGain: gain * 0.52,
        };
      case 'phone-speaker':
        return {
          noiseFilterType: 'bandpass',
          noiseFreq: 1400,
          noiseQ: 0.9,
          noiseGain: gain * 0.14,
          droneWave1: 'sine',
          droneWave2: 'triangle',
          droneFreq1: baseFreq * 0.5,
          droneFreq2: baseFreq * 0.75,
          droneCutoff: 460,
          droneGain: gain * 0.45,
        };
      case 'deep-space':
        return {
          noiseFilterType: 'bandpass',
          noiseFreq: 380,
          noiseQ: 1.2,
          noiseGain: gain * 0.42,
          droneWave1: 'sine',
          droneWave2: 'triangle',
          droneFreq1: baseFreq * 0.5,
          droneFreq2: baseFreq * 1.502,
          droneCutoff: 640,
          droneGain: gain * 0.9,
        };
      case 'chip-quiet':
        return {
          noiseFilterType: 'bandpass',
          noiseFreq: 1200,
          noiseQ: 1.0,
          noiseGain: 0.0001,
          droneWave1: 'sine',
          droneWave2: 'sine',
          droneFreq1: baseFreq,
          droneFreq2: baseFreq * 2,
          droneCutoff: 400,
          droneGain: 0.0001,
        };
      case 'vinyl-crackle':
      case 'print-press':
      case 'paper-whisper':
      case 'paper-warmth':
      case 'silk-breeze':
      case 'nile-reeds':
      case 'mediterranean-breeze':
      case 'studio-vellum':
      case 'studio-tungsten':
        return {
          noiseFilterType: 'bandpass',
          noiseFreq:
            kind === 'mediterranean-breeze'
              ? 680
              : kind === 'nile-reeds'
                ? 880
                : 1150,
          noiseQ: kind === 'mediterranean-breeze' ? 1.1 : 1.4,
          noiseGain: gain * (kind === 'mediterranean-breeze' ? 0.58 : 0.45),
          droneWave1: 'sine',
          droneWave2: 'sine',
          droneFreq1: baseFreq * 0.5,
          droneFreq2: kind === 'nile-reeds' ? baseFreq * 0.75 : baseFreq,
          droneCutoff: 420,
          droneGain: gain * 0.38,
        };
      default:
        return {
          noiseFilterType: 'lowpass',
          noiseFreq: 700,
          noiseQ: 0.8,
          noiseGain: gain * 0.22,
          droneWave1: 'sine',
          droneWave2: 'triangle',
          droneFreq1: baseFreq * 0.5,
          droneFreq2: baseFreq * 0.749,
          droneCutoff: 520,
          droneGain: gain * 0.55,
        };
    }
  }

  private routeToMix(node: AudioNode, reverbSend: number): void {
    if (!this.dryBus || !this.reverbBus || !this.ctx) return;
    node.connect(this.dryBus);
    if (reverbSend > 0.02) {
      const send = this.ctx.createGain();
      send.gain.value = reverbSend;
      node.connect(send);
      send.connect(this.reverbBus);
    }
  }

  private triggerMelodyVoice(
    profile: EraSoundProfile,
    midi: number,
    when: number,
    accent: number,
    speed: number,
  ): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const freq = midiToFreq(midi);
    const gainLevel = profile.melodyGain * accent;
    const durScale = 1 / Math.sqrt(speed);

    const voiceGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(profile.filterCutoff, when);

    filter.connect(voiceGain);
    this.routeToMix(voiceGain, profile.reverbSend);

    const vt: VoiceType = profile.voiceType;

    if (vt === 'chiptune') {
      // Authentic crisp 8-bit square wave with stepped decay
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, when);
      voiceGain.gain.setValueAtTime(0.0001, when);
      voiceGain.gain.linearRampToValueAtTime(gainLevel * 0.85, when + 0.004);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.14 * durScale);
      osc.connect(filter);
      osc.start(when);
      osc.stop(when + 0.16 * durScale);
      return;
    }

    if (
      vt === 'guzheng' ||
      vt === 'lyre' ||
      vt === 'kalimba' ||
      vt === 'egypt-harp' ||
      vt === 'kithara' ||
      vt === 'claymation-pizz' ||
      vt === 'harpsichord'
    ) {
      // Plucked silk / arched harp / Roman kithara / Renaissance harpsichord voice
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type =
        vt === 'harpsichord'
          ? 'sawtooth'
          : vt === 'kalimba'
            ? 'sine'
            : 'triangle';
      osc2.type =
        vt === 'guzheng' || vt === 'harpsichord' || vt === 'kithara'
          ? 'sawtooth'
          : 'sine';
      osc1.frequency.setValueAtTime(freq, when);
      osc2.frequency.setValueAtTime(
        freq * (vt === 'kalimba' ? 2.98 : vt === 'egypt-harp' ? 1.5 : 2.0),
        when,
      );

      if (vt === 'guzheng' || vt === 'egypt-harp') {
        // Subtle expressive pitch inflections on pluck attack
        osc1.frequency.setValueAtTime(freq * (vt === 'egypt-harp' ? 0.992 : 0.985), when);
        osc1.frequency.exponentialRampToValueAtTime(freq, when + 0.04);
      }

      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(
        vt === 'harpsichord' ? 0.38 : vt === 'guzheng' || vt === 'kithara' ? 0.3 : 0.22,
        when,
      );
      overtoneGain.gain.exponentialRampToValueAtTime(
        0.001,
        when + (vt === 'harpsichord' ? 0.11 : 0.16) * durScale,
      );

      filter.frequency.setValueAtTime(profile.filterCutoff * 1.38, when);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(550, profile.filterCutoff * (vt === 'harpsichord' ? 0.45 : 0.35)),
        when + (vt === 'harpsichord' ? 0.22 : 0.36) * durScale,
      );

      const decay =
        (vt === 'harpsichord'
          ? 0.28
          : vt === 'kalimba' || vt === 'kithara'
            ? 0.36
            : 0.48) * durScale;
      voiceGain.gain.setValueAtTime(0.0001, when);
      voiceGain.gain.linearRampToValueAtTime(gainLevel, when + (vt === 'harpsichord' ? 0.003 : 0.006));
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

      osc1.connect(filter);
      osc2.connect(overtoneGain);
      overtoneGain.connect(filter);
      osc1.start(when);
      osc2.start(when);
      osc1.stop(when + decay + 0.03);
      osc2.stop(when + decay + 0.03);
      return;
    }

    if (vt === 'oscilloscope-fm' || vt === 'fm-crystal' || vt === 'y2k-chime') {
      // FM synthesis: carrier + harmonic ratio modulator
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();

      const ratio = vt === 'oscilloscope-fm' ? 2.0 : vt === 'fm-crystal' ? 3.5 : 2.5;
      const modDepth = vt === 'oscilloscope-fm' ? freq * 0.9 : freq * 0.65;
      carrier.type = 'sine';
      mod.type = 'sine';
      carrier.frequency.setValueAtTime(freq, when);
      mod.frequency.setValueAtTime(freq * ratio, when);

      const decay = (vt === 'fm-crystal' ? 0.55 : 0.34) * durScale;
      modGain.gain.setValueAtTime(modDepth, when);
      modGain.gain.exponentialRampToValueAtTime(Math.max(1, modDepth * 0.08), when + decay * 0.75);

      voiceGain.gain.setValueAtTime(0.0001, when);
      voiceGain.gain.linearRampToValueAtTime(gainLevel, when + 0.008);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(filter);
      carrier.start(when);
      mod.start(when);
      carrier.stop(when + decay + 0.04);
      mod.stop(when + decay + 0.04);
      return;
    }

    if (vt === 'synthwave' || vt === 'ragtime' || vt === 'spy-jazz' || vt === 'tiktok-synth') {
      // Dual-detuned oscillators for lush retro synth, honky-tonk, or crisp future-pop pluck
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = vt === 'synthwave' || vt === 'tiktok-synth' ? 'sawtooth' : 'triangle';
      osc2.type = vt === 'ragtime' ? 'square' : vt === 'tiktok-synth' ? 'triangle' : 'sawtooth';
      const detuneCents = vt === 'ragtime' ? 14 : vt === 'tiktok-synth' ? 7 : 9;
      osc1.frequency.setValueAtTime(freq, when);
      osc2.frequency.setValueAtTime(freq * (vt === 'tiktok-synth' ? 2.0 : 1.0), when);
      osc1.detune.setValueAtTime(-detuneCents, when);
      osc2.detune.setValueAtTime(detuneCents, when);

      filter.Q.setValueAtTime(vt === 'synthwave' ? 3.2 : vt === 'tiktok-synth' ? 2.4 : 1.2, when);
      filter.frequency.setValueAtTime(profile.filterCutoff * 1.4, when);
      filter.frequency.exponentialRampToValueAtTime(
        profile.filterCutoff * (vt === 'tiktok-synth' ? 0.28 : 0.45),
        when + (vt === 'tiktok-synth' ? 0.14 : 0.24) * durScale,
      );

      const decay = (vt === 'tiktok-synth' ? 0.19 : vt === 'synthwave' ? 0.24 : 0.28) * durScale;
      voiceGain.gain.setValueAtTime(0.0001, when);
      voiceGain.gain.linearRampToValueAtTime(gainLevel * 0.8, when + (vt === 'tiktok-synth' ? 0.004 : 0.007));
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

      osc1.connect(filter);
      osc2.connect(filter);
      osc1.start(when);
      osc2.start(when);
      osc1.stop(when + decay + 0.03);
      osc2.stop(when + decay + 0.03);
      return;
    }

    if (vt === 'organ-bell' || vt === 'cosmic-shimmer') {
      // Lush additive cathedral organ / cosmic shimmer pad+bell
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = vt === 'organ-bell' ? 'triangle' : 'sine';
      osc1.frequency.setValueAtTime(freq, when);
      osc2.frequency.setValueAtTime(freq * (vt === 'organ-bell' ? 2.0 : 1.501), when);

      const attack = vt === 'cosmic-shimmer' ? 0.055 : 0.025;
      const decay = (vt === 'cosmic-shimmer' ? 0.78 : 0.62) * durScale;
      voiceGain.gain.setValueAtTime(0.0001, when);
      voiceGain.gain.linearRampToValueAtTime(gainLevel, when + attack);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

      osc1.connect(filter);
      osc2.connect(filter);
      osc1.start(when);
      osc2.start(when);
      osc1.stop(when + decay + 0.04);
      osc2.stop(when + decay + 0.04);
      return;
    }

    if (vt === 'flute-drum') {
      // Breathy wooden flute with subtle vibrato
      const osc = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, when);
      vib.frequency.setValueAtTime(5.2, when);
      vibGain.gain.setValueAtTime(freq * 0.012, when);

      const decay = 0.36 * durScale;
      voiceGain.gain.setValueAtTime(0.0001, when);
      voiceGain.gain.linearRampToValueAtTime(gainLevel, when + 0.032);
      voiceGain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

      vib.connect(vibGain);
      vibGain.connect(osc.frequency);
      osc.connect(filter);
      osc.start(when);
      vib.start(when);
      osc.stop(when + decay + 0.03);
      vib.stop(when + decay + 0.03);
      return;
    }

    // Default clean melodic mallet/celesta/musicbox/marimba/blueprint/devtools/reprise voice
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = vt === 'devtools-tick' ? 'triangle' : 'sine';
    osc2.type = 'sine';
    const harmonicMult =
      vt === 'marimba' ? 4.0 : vt === 'musicbox' || vt === 'celesta' ? 3.0 : 2.0;
    osc1.frequency.setValueAtTime(freq, when);
    osc2.frequency.setValueAtTime(freq * harmonicMult, when);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(vt === 'marimba' ? 0.16 : 0.24, when);
    harmGain.gain.exponentialRampToValueAtTime(0.001, when + 0.12 * durScale);

    const decay =
      (vt === 'marimba' || vt === 'devtools-tick'
        ? 0.2
        : vt === 'reprise-piano'
          ? 0.56
          : 0.38) * durScale;

    voiceGain.gain.setValueAtTime(0.0001, when);
    voiceGain.gain.linearRampToValueAtTime(gainLevel, when + 0.005);
    voiceGain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

    osc1.connect(filter);
    osc2.connect(harmGain);
    harmGain.connect(filter);
    osc1.start(when);
    osc2.start(when);
    osc1.stop(when + decay + 0.03);
    osc2.stop(when + decay + 0.03);
  }

  private triggerBassVoice(
    profile: EraSoundProfile,
    midi: number,
    when: number,
    accent: number,
    speed: number,
  ): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const freq = midiToFreq(midi);
    const durScale = 1 / Math.sqrt(speed);

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type =
      profile.voiceType === 'synthwave'
        ? 'sawtooth'
        : profile.voiceType === 'chiptune' || profile.voiceType === 'ragtime'
          ? 'triangle'
          : 'sine';
    osc.frequency.setValueAtTime(freq, when);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      profile.voiceType === 'synthwave' ? 680 : 480,
      when,
    );

    const decay = (profile.voiceType === 'chiptune' ? 0.16 : 0.34) * durScale;
    const level = profile.bassGain * accent;
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

    osc.connect(filter);
    filter.connect(gain);
    this.routeToMix(gain, profile.reverbSend * 0.25);

    osc.start(when);
    osc.stop(when + decay + 0.03);
  }

  private triggerPercussion(
    kind: PercussionKind,
    when: number,
    accent: number,
    reverbSend: number,
  ): void {
    if (!this.ctx || !this.whiteNoise) return;
    const ctx = this.ctx;

    if (kind === 'kick' || kind === 'handdrum') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const startFreq = kind === 'handdrum' ? 195 : 135;
      const endFreq = kind === 'handdrum' ? 78 : 42;
      const decay = kind === 'handdrum' ? 0.16 : 0.18;

      osc.frequency.setValueAtTime(startFreq, when);
      osc.frequency.exponentialRampToValueAtTime(endFreq, when + decay * 0.65);

      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(0.18 * accent, when + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

      osc.connect(gain);
      this.routeToMix(gain, reverbSend * 0.15);
      osc.start(when);
      osc.stop(when + decay + 0.02);
      return;
    }

    if (kind === 'wood' || kind === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'wood' ? 'triangle' : 'sine';
      const base = kind === 'wood' ? 740 : 1680;
      osc.frequency.setValueAtTime(base, when);
      osc.frequency.exponentialRampToValueAtTime(base * 0.65, when + 0.045);

      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime((kind === 'wood' ? 0.11 : 0.065) * accent, when + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.055);

      osc.connect(gain);
      this.routeToMix(gain, reverbSend * 0.2);
      osc.start(when);
      osc.stop(when + 0.065);
      return;
    }

    // Filtered noise percussion: snare, hat, brush, chip-noise, shutter
    const src = ctx.createBufferSource();
    src.buffer = this.whiteNoise;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    let decay = 0.06;
    let level = 0.07;

    if (kind === 'snare') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1850, when);
      filter.Q.setValueAtTime(1.1, when);
      decay = 0.13;
      level = 0.12;
    } else if (kind === 'brush') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(3600, when);
      filter.Q.setValueAtTime(0.9, when);
      decay = 0.095;
      level = 0.06;
    } else if (kind === 'chip-noise') {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2600, when);
      decay = 0.045;
      level = 0.065;
    } else {
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5200, when);
      decay = 0.04;
      level = 0.05;
    }

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(level * accent, when + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + decay);

    src.connect(filter);
    filter.connect(gain);
    this.routeToMix(gain, kind === 'chip-noise' ? 0 : reverbSend * 0.2);

    src.start(when);
    src.stop(when + decay + 0.02);
  }

  private triggerSfx(sfx: SfxKind, when: number, intensity: number): void {
    if (!this.ctx || !this.whiteNoise || !this.pinkNoise) return;
    const ctx = this.ctx;
    const vol = Math.max(0.15, Math.min(1.0, intensity));

    switch (sfx) {
      case 'pixel-coin': {
        // Classic 2-note NES coin ding (B5 -> E6)
        this.playTone(ctx, 'square', midiToFreq(83), when, 0.075, 0.12 * vol, 0.04);
        this.playTone(ctx, 'square', midiToFreq(88), when + 0.072, 0.26, 0.12 * vol, 0.08);
        break;
      }
      case 'cartoon-boing': {
        // Bouncy rubber-hose pitch-bend boing!
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, when);
        osc.frequency.exponentialRampToValueAtTime(620, when + 0.11);
        osc.frequency.exponentialRampToValueAtTime(340, when + 0.22);
        osc.frequency.exponentialRampToValueAtTime(520, when + 0.32);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(0.15 * vol, when + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.36);
        osc.connect(gain);
        this.routeToMix(gain, 0.22);
        osc.start(when);
        osc.stop(when + 0.38);
        break;
      }
      case 'comic-pop': {
        // Punchy upward pop + crisp snare snap
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, when);
        osc.frequency.exponentialRampToValueAtTime(980, when + 0.085);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(0.16 * vol, when + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.11);
        osc.connect(gain);
        this.routeToMix(gain, 0.2);
        osc.start(when);
        osc.stop(when + 0.12);
        break;
      }
      case 'glass-prism':
      case 'star-bloom': {
        // Crystalline ascending sparkle arpeggio
        const notes = sfx === 'star-bloom' ? [79, 83, 86, 91, 95] : [76, 81, 84, 88];
        notes.forEach((m, idx) => {
          this.playTone(ctx, 'sine', midiToFreq(m), when + idx * 0.048, 0.42, 0.085 * vol, 0.72);
        });
        break;
      }
      case 'silk-gliss': {
        // Suzhou D-major pentatonic harp/guzheng glissando
        const notes = [69, 74, 76, 78, 81, 86];
        notes.forEach((m, idx) => {
          this.playTone(ctx, 'triangle', midiToFreq(m), when + idx * 0.036, 0.34, 0.095 * vol, 0.52);
        });
        break;
      }
      case 'y2k-popup': {
        // Glossy Millennium OS chord chime (C5 + G5 + D6)
        this.playTone(ctx, 'sine', midiToFreq(72), when, 0.28, 0.09 * vol, 0.4);
        this.playTone(ctx, 'sine', midiToFreq(79), when + 0.035, 0.32, 0.09 * vol, 0.45);
        this.playTone(ctx, 'triangle', midiToFreq(86), when + 0.075, 0.36, 0.075 * vol, 0.5);
        break;
      }
      case 'neon-zap': {
        // Electric neon tube buzz + quick stabilize hum
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(120, when);
        osc.frequency.setValueAtTime(240, when + 0.04);
        osc.frequency.setValueAtTime(120, when + 0.08);
        const filt = ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.frequency.value = 1400;
        filt.Q.value = 2.0;
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(0.11 * vol, when + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
        osc.connect(filt);
        filt.connect(gain);
        this.routeToMix(gain, 0.35);
        osc.start(when);
        osc.stop(when + 0.18);
        break;
      }
      case 'vector-sweep':
      case 'devtools-stretch': {
        // Clean pitch-glide sweep
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const f0 = sfx === 'devtools-stretch' ? 480 : 340;
        const f1 = sfx === 'devtools-stretch' ? 760 : 1080;
        osc.frequency.setValueAtTime(f0, when);
        osc.frequency.exponentialRampToValueAtTime(f1, when + 0.16);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(0.1 * vol, when + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
        osc.connect(gain);
        this.routeToMix(gain, 0.3);
        osc.start(when);
        osc.stop(when + 0.24);
        break;
      }
      case 'camera-shutter': {
        // Crisp mechanical dual-click camera shutter
        this.playNoiseBurst(ctx, this.whiteNoise, 'bandpass', 3200, when, 0.032, 0.14 * vol, 0.12);
        this.playNoiseBurst(ctx, this.whiteNoise, 'bandpass', 2100, when + 0.048, 0.042, 0.11 * vol, 0.15);
        break;
      }
      case 'postmark-stamp': {
        // Warm archival rubber-stamp thud + subtle paper settle
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, when);
        osc.frequency.exponentialRampToValueAtTime(48, when + 0.12);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(0.22 * vol, when + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.15);
        osc.connect(gain);
        this.routeToMix(gain, 0.22);
        osc.start(when);
        osc.stop(when + 0.17);
        this.playNoiseBurst(ctx, this.pinkNoise, 'lowpass', 950, when, 0.07, 0.12 * vol, 0.15);
        break;
      }
      case 'ghost-squeak': {
        // Cute friendly ghost peek chime
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(780, when);
        osc.frequency.exponentialRampToValueAtTime(1240, when + 0.09);
        osc.frequency.exponentialRampToValueAtTime(980, when + 0.18);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(0.11 * vol, when + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.22);
        osc.connect(gain);
        this.routeToMix(gain, 0.45);
        osc.start(when);
        osc.stop(when + 0.24);
        break;
      }
      case 'gear-spin': {
        // Rapid Victorian zoetrope mechanical clicks
        for (let i = 0; i < 4; i++) {
          this.playTone(ctx, 'triangle', 1200 + i * 160, when + i * 0.042, 0.03, 0.08 * vol, 0.18);
        }
        break;
      }
      case 'bauhaus-bounce': {
        this.playTone(ctx, 'sine', 420, when, 0.11, 0.13 * vol, 0.18);
        this.playTone(ctx, 'triangle', 630, when + 0.06, 0.14, 0.1 * vol, 0.22);
        break;
      }
      case 'clay-pat': {
        this.playTone(ctx, 'sine', 165, when, 0.09, 0.15 * vol, 0.16);
        this.playNoiseBurst(ctx, this.pinkNoise, 'lowpass', 780, when, 0.06, 0.09 * vol, 0.18);
        break;
      }
      case 'compass-ping': {
        this.playTone(ctx, 'sine', midiToFreq(88), when, 0.24, 0.09 * vol, 0.35);
        break;
      }
      case 'sistrum-shimmer': {
        // Ancient Egyptian bronze sistrum rattle + warm golden harp chord
        this.playNoiseBurst(ctx, this.whiteNoise, 'highpass', 4200, when, 0.14, 0.08 * vol, 0.45);
        this.playTone(ctx, 'triangle', midiToFreq(74), when, 0.32, 0.09 * vol, 0.5);
        this.playTone(ctx, 'sine', midiToFreq(78), when + 0.045, 0.34, 0.08 * vol, 0.52);
        this.playTone(ctx, 'sine', midiToFreq(81), when + 0.09, 0.38, 0.075 * vol, 0.55);
        break;
      }
      case 'mosaic-clink': {
        // Crisp Roman stone tessera tile clink + ceramic tap
        this.playTone(ctx, 'triangle', 1480, when, 0.045, 0.12 * vol, 0.28);
        this.playTone(ctx, 'sine', 2240, when + 0.025, 0.065, 0.09 * vol, 0.32);
        this.playNoiseBurst(ctx, this.whiteNoise, 'bandpass', 2800, when, 0.03, 0.07 * vol, 0.2);
        break;
      }
      case 'quill-wing': {
        // Da Vinci parchment wing flutter + crisp harpsichord cadence flourish
        this.playNoiseBurst(ctx, this.pinkNoise, 'bandpass', 1550, when, 0.18, 0.095 * vol, 0.35);
        this.playTone(ctx, 'sawtooth', midiToFreq(76), when + 0.02, 0.16, 0.06 * vol, 0.38);
        this.playTone(ctx, 'triangle', midiToFreq(81), when + 0.07, 0.24, 0.075 * vol, 0.42);
        break;
      }
      case 'poly-steam': {
        this.playNoiseBurst(ctx, this.whiteNoise, 'bandpass', 2400, when, 0.24, 0.09 * vol, 0.5);
        this.playTone(ctx, 'sine', midiToFreq(81), when + 0.02, 0.32, 0.085 * vol, 0.55);
        break;
      }
      case 'clapper-snap': {
        // Crisp wooden stop-motion clapperboard clap + playful plasticine squish pop
        this.playNoiseBurst(ctx, this.whiteNoise, 'bandpass', 2100, when, 0.038, 0.16 * vol, 0.24);
        this.playTone(ctx, 'triangle', 980, when, 0.032, 0.13 * vol, 0.2);
        this.playTone(ctx, 'sine', 290, when + 0.045, 0.085, 0.11 * vol, 0.18);
        break;
      }
      case 'swipe-whoosh': {
        // Silky vertical TikTok feed swipe whoosh + soft magnetic snap pop
        this.playNoiseBurst(ctx, this.pinkNoise, 'bandpass', 1900, when, 0.16, 0.14 * vol, 0.26);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(220, when);
        osc.frequency.exponentialRampToValueAtTime(640, when + 0.11);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(0.11 * vol, when + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.14);
        osc.connect(gain);
        this.routeToMix(gain, 0.24);
        osc.start(when);
        osc.stop(when + 0.16);
        break;
      }
      case 'page-turn':
      case 'paper-flutter':
      case 'sand-whoosh':
      default: {
        // Soft airy paper/sand brush sweep
        const freq = sfx === 'sand-whoosh' ? 920 : 1650;
        this.playNoiseBurst(ctx, this.pinkNoise, 'bandpass', freq, when, 0.22, 0.11 * vol, 0.32);
        if (sfx === 'paper-flutter') {
          this.playTone(ctx, 'sine', midiToFreq(81), when + 0.05, 0.26, 0.075 * vol, 0.45);
        }
        break;
      }
    }
  }

  private playTone(
    ctx: AudioContext,
    wave: OscillatorType,
    freq: number,
    when: number,
    duration: number,
    level: number,
    reverbSend: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain);
    this.routeToMix(gain, reverbSend);
    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  private playNoiseBurst(
    ctx: AudioContext,
    buffer: AudioBuffer,
    filterType: BiquadFilterType,
    freq: number,
    when: number,
    duration: number,
    level: number,
    reverbSend: number,
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, when);
    filter.Q.setValueAtTime(1.2, when);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(level, when + Math.min(0.02, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);

    src.connect(filter);
    filter.connect(gain);
    this.routeToMix(gain, reverbSend);
    src.start(when);
    src.stop(when + duration + 0.02);
  }
}
