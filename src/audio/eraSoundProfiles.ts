import { ERAS, ERA_DURATION, INTRO_DURATION, SEGMENTS, TOTAL_DURATION } from '../timeline/eras';
import { BEAT_DURATION, getSegmentAtTime } from '../timeline/timeline';

export type VoiceType =
  | 'celesta'
  | 'flute-drum'
  | 'lyre'
  | 'egypt-harp'
  | 'kithara'
  | 'organ-bell'
  | 'guzheng'
  | 'harpsichord'
  | 'musicbox'
  | 'blueprint-ping'
  | 'marimba'
  | 'ragtime'
  | 'spy-jazz'
  | 'oscilloscope-fm'
  | 'synthwave'
  | 'chiptune'
  | 'fm-crystal'
  | 'claymation-pizz'
  | 'y2k-chime'
  | 'kalimba'
  | 'tiktok-synth'
  | 'cosmic-shimmer'
  | 'devtools-tick'
  | 'reprise-piano';

export type AmbientKind =
  | 'paper-warmth'
  | 'desert-wind'
  | 'clay-room'
  | 'nile-reeds'
  | 'mediterranean-breeze'
  | 'cathedral-drone'
  | 'silk-breeze'
  | 'studio-vellum'
  | 'clockwork-tick'
  | 'drafting-hum'
  | 'studio-air'
  | 'vinyl-crackle'
  | 'print-press'
  | 'crt-sine'
  | 'neon-buzz'
  | 'chip-quiet'
  | 'server-hum'
  | 'studio-tungsten'
  | 'os-pad'
  | 'paper-whisper'
  | 'phone-speaker'
  | 'deep-space'
  | 'cpu-pulse'
  | 'album-warmth';

export type PercussionKind =
  | 'kick'
  | 'snare'
  | 'hat'
  | 'handdrum'
  | 'wood'
  | 'tick'
  | 'brush'
  | 'chip-noise'
  | 'shutter';

export type SfxKind =
  | 'page-turn'
  | 'sand-whoosh'
  | 'clay-pat'
  | 'sistrum-shimmer'
  | 'mosaic-clink'
  | 'glass-prism'
  | 'silk-gliss'
  | 'quill-wing'
  | 'gear-spin'
  | 'compass-ping'
  | 'bauhaus-bounce'
  | 'cartoon-boing'
  | 'comic-pop'
  | 'vector-sweep'
  | 'neon-zap'
  | 'pixel-coin'
  | 'poly-steam'
  | 'clapper-snap'
  | 'y2k-popup'
  | 'paper-flutter'
  | 'swipe-whoosh'
  | 'star-bloom'
  | 'devtools-stretch'
  | 'camera-shutter'
  | 'postmark-stamp'
  | 'ghost-squeak';

export interface GagCue {
  /** Local seconds inside the segment when this one-shot accent fires */
  localTime: number;
  sfx: SfxKind;
  intensity: number;
}

export interface EraSoundProfile {
  segmentId: string;
  signature: string;
  voiceType: VoiceType;
  ambientKind: AmbientKind;
  ambientBaseMidi: number;
  ambientGain: number;
  /** Steps per 120-BPM beat: 2 = 8th-notes (0.25s), 4 = 16th-notes (0.125s) */
  subdivisionsPerBeat: 2 | 4;
  melodyPattern: readonly (number | null)[];
  bassPattern: readonly (number | null)[];
  percussionPattern: readonly (PercussionKind | null)[];
  filterCutoff: number;
  reverbSend: number;
  melodyGain: number;
  bassGain: number;
  transitionSfx: SfxKind;
  interactionSfx: SfxKind;
  gagCues: readonly GagCue[];
}

export type ScheduledAudioEvent =
  | {
      kind: 'step';
      time: number;
      segmentId: string;
      stepIndex: number;
      melodyMidi: number | null;
      bassMidi: number | null;
      percussion: PercussionKind | null;
      accent: number;
    }
  | {
      kind: 'transition';
      time: number;
      fromSegmentId: string;
      toSegmentId: string;
      sfx: SfxKind;
    }
  | {
      kind: 'gag';
      time: number;
      segmentId: string;
      sfx: SfxKind;
      intensity: number;
    };

/**
 * Standard equal-temperament MIDI note to frequency (Hz).
 * A4 = MIDI 69 = 440 Hz.
 */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Distinct procedural sound & music profiles for all 19 segments
 * (Intro + 17 Eras + Outro), locked to the 120 BPM master beat grid.
 */
export const ERA_SOUND_PROFILES: Readonly<Record<string, EraSoundProfile>> = {
  intro: {
    segmentId: 'intro',
    signature: 'journal-celesta',
    voiceType: 'celesta',
    ambientKind: 'paper-warmth',
    ambientBaseMidi: 60, // C4
    ambientGain: 0.025,
    subdivisionsPerBeat: 2,
    // Gentle welcoming music-box / watercolor journal arpeggio in C major9
    melodyPattern: [72, null, 76, 79, 83, null, 79, 76, 74, null, 79, 81, 84, null, 79, null],
    bassPattern: [48, null, null, null, 55, null, null, null, 50, null, null, null, 55, null, null, null],
    percussionPattern: [null, null, null, null, 'tick', null, null, null, null, null, null, null, 'tick', null, null, null],
    filterCutoff: 3600,
    reverbSend: 0.48,
    melodyGain: 0.14,
    bassGain: 0.09,
    transitionSfx: 'page-turn',
    interactionSfx: 'page-turn',
    gagCues: [{ localTime: 1.0, sfx: 'page-turn', intensity: 0.7 }],
  },

  '01-tassili': {
    segmentId: '01-tassili',
    signature: 'saharan-flute-drum',
    voiceType: 'flute-drum',
    ambientKind: 'desert-wind',
    ambientBaseMidi: 50, // D3
    ambientGain: 0.042,
    subdivisionsPerBeat: 2,
    // D minor pentatonic wooden ocarina/flute over earthen hand-drum pulse
    melodyPattern: [62, null, 65, null, 69, 67, 65, null, 74, null, 72, 69, 65, null, 62, null],
    bassPattern: [50, null, null, 50, null, null, 57, null, 50, null, null, 50, 55, null, 50, null],
    percussionPattern: [
      'handdrum',
      null,
      'wood',
      'handdrum',
      null,
      'handdrum',
      'wood',
      null,
      'handdrum',
      null,
      'wood',
      'handdrum',
      'handdrum',
      null,
      'wood',
      null,
    ],
    filterCutoff: 2100,
    reverbSend: 0.36,
    melodyGain: 0.15,
    bassGain: 0.13,
    transitionSfx: 'sand-whoosh',
    interactionSfx: 'sand-whoosh',
    gagCues: [{ localTime: 2.5, sfx: 'sand-whoosh', intensity: 0.75 }],
  },

  '02-clay': {
    segmentId: '02-clay',
    signature: 'mesopotamian-lyre',
    voiceType: 'lyre',
    ambientKind: 'clay-room',
    ambientBaseMidi: 52, // E3
    ambientGain: 0.028,
    subdivisionsPerBeat: 2,
    // Ancient Mesopotamian Phrygian / Hijaz lyre plucks
    melodyPattern: [64, 65, 68, null, 71, 68, 65, null, 64, 68, 71, 72, 71, 68, 65, null],
    bassPattern: [52, null, null, null, 59, null, null, null, 52, null, 55, null, 59, null, 52, null],
    percussionPattern: [
      'handdrum',
      null,
      null,
      'wood',
      null,
      null,
      'wood',
      null,
      'handdrum',
      null,
      'wood',
      null,
      null,
      'wood',
      null,
      null,
    ],
    filterCutoff: 2500,
    reverbSend: 0.32,
    melodyGain: 0.15,
    bassGain: 0.11,
    transitionSfx: 'clay-pat',
    interactionSfx: 'clay-pat',
    gagCues: [
      { localTime: 2.35, sfx: 'clay-pat', intensity: 0.85 },
      { localTime: 2.75, sfx: 'clay-pat', intensity: 0.9 },
    ],
  },

  '03-egypt-papyrus': {
    segmentId: '03-egypt-papyrus',
    signature: 'egyptian-harp-sistrum',
    voiceType: 'egypt-harp',
    ambientKind: 'nile-reeds',
    ambientBaseMidi: 50, // D3 Nile temple drone
    ambientGain: 0.032,
    subdivisionsPerBeat: 2,
    // Ancient Egyptian arched harp in D Hijaz / Phrygian Dominant with sistrum shimmer
    melodyPattern: [62, 66, 67, null, 69, 70, 69, 66, 74, null, 72, 70, 69, 66, 63, null],
    bassPattern: [50, null, null, null, 57, null, null, 50, 50, null, 55, null, 57, null, 50, null],
    percussionPattern: [
      'handdrum',
      null,
      'brush',
      null,
      'handdrum',
      'brush',
      'wood',
      null,
      'handdrum',
      null,
      'brush',
      'handdrum',
      null,
      'brush',
      'wood',
      null,
    ],
    filterCutoff: 3200,
    reverbSend: 0.48,
    melodyGain: 0.15,
    bassGain: 0.11,
    transitionSfx: 'sistrum-shimmer',
    interactionSfx: 'sistrum-shimmer',
    gagCues: [
      { localTime: 2.35, sfx: 'sistrum-shimmer', intensity: 0.85 },
      { localTime: 3.25, sfx: 'sistrum-shimmer', intensity: 0.72 },
    ],
  },

  '03-stained-glass': {
    segmentId: '03-stained-glass',
    signature: 'gothic-cathedral-organ',
    voiceType: 'organ-bell',
    ambientKind: 'cathedral-drone',
    ambientBaseMidi: 48, // C3 cathedral fifth
    ambientGain: 0.045,
    subdivisionsPerBeat: 2,
    // Sacred Dorian organ resonance + crystalline stained-glass prism bells
    melodyPattern: [72, null, null, 79, 76, null, 74, null, 72, null, 79, null, 84, null, 79, null],
    bassPattern: [48, null, null, null, 55, null, null, null, 53, null, null, null, 55, null, null, null],
    percussionPattern: [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
    filterCutoff: 3400,
    reverbSend: 0.72,
    melodyGain: 0.13,
    bassGain: 0.14,
    transitionSfx: 'glass-prism',
    interactionSfx: 'glass-prism',
    gagCues: [{ localTime: 2.5, sfx: 'glass-prism', intensity: 0.9 }],
  },

  '04-embroidery': {
    segmentId: '04-embroidery',
    signature: 'suzhou-guzheng',
    voiceType: 'guzheng',
    ambientKind: 'silk-breeze',
    ambientBaseMidi: 50, // D3
    ambientGain: 0.026,
    subdivisionsPerBeat: 2,
    // Suzhou silk embroidery — D major pentatonic guzheng / pipa plucks
    melodyPattern: [74, 76, 78, null, 81, 78, 76, 74, 69, null, 74, 76, 81, 86, 81, null],
    bassPattern: [50, null, null, null, 57, null, null, null, 54, null, null, null, 57, null, 50, null],
    percussionPattern: [
      'wood',
      null,
      null,
      null,
      null,
      null,
      'wood',
      null,
      null,
      null,
      'wood',
      null,
      null,
      null,
      null,
      null,
    ],
    filterCutoff: 4200,
    reverbSend: 0.52,
    melodyGain: 0.16,
    bassGain: 0.1,
    transitionSfx: 'silk-gliss',
    interactionSfx: 'silk-gliss',
    gagCues: [{ localTime: 2.6, sfx: 'silk-gliss', intensity: 0.85 }],
  },

  '07-renaissance-parchment': {
    segmentId: '07-renaissance-parchment',
    signature: 'renaissance-harpsichord',
    voiceType: 'harpsichord',
    ambientKind: 'studio-vellum',
    ambientBaseMidi: 57, // A3 Florence atelier warmth
    ambientGain: 0.022,
    subdivisionsPerBeat: 2,
    // Crisp Renaissance harpsichord & lute counterpoint in A minor/harmonic
    melodyPattern: [69, 72, 76, 74, 72, 71, 69, 76, 81, 80, 76, 74, 72, 71, 69, null],
    bassPattern: [45, null, 52, null, 48, null, 52, null, 50, null, 52, null, 44, null, 45, null],
    percussionPattern: [
      'tick',
      null,
      null,
      'wood',
      null,
      null,
      'tick',
      null,
      'tick',
      null,
      'wood',
      null,
      'tick',
      null,
      null,
      null,
    ],
    filterCutoff: 4600,
    reverbSend: 0.34,
    melodyGain: 0.14,
    bassGain: 0.1,
    transitionSfx: 'quill-wing',
    interactionSfx: 'quill-wing',
    gagCues: [
      { localTime: 2.45, sfx: 'quill-wing', intensity: 0.85 },
      { localTime: 3.15, sfx: 'quill-wing', intensity: 0.92 },
    ],
  },

  '05-zoetrope': {
    segmentId: '05-zoetrope',
    signature: 'victorian-musicbox',
    voiceType: 'musicbox',
    ambientKind: 'clockwork-tick',
    ambientBaseMidi: 55, // G3
    ambientGain: 0.025,
    subdivisionsPerBeat: 2,
    // Playful Victorian brass music-box & optical shutter clockwork
    melodyPattern: [79, 83, 86, 83, 81, 84, 88, 84, 79, 83, 86, 91, 86, 83, 81, 79],
    bassPattern: [55, null, 62, null, 57, null, 64, null, 55, null, 62, null, 50, null, 57, null],
    percussionPattern: [
      'tick',
      'tick',
      'wood',
      'tick',
      'tick',
      'tick',
      'wood',
      'tick',
      'tick',
      'tick',
      'wood',
      'tick',
      'tick',
      'tick',
      'wood',
      'tick',
    ],
    filterCutoff: 4800,
    reverbSend: 0.28,
    melodyGain: 0.14,
    bassGain: 0.09,
    transitionSfx: 'gear-spin',
    interactionSfx: 'gear-spin',
    gagCues: [{ localTime: 2.6, sfx: 'gear-spin', intensity: 0.85 }],
  },

  '06-cyanotype': {
    segmentId: '06-cyanotype',
    signature: 'blueprint-drafting',
    voiceType: 'blueprint-ping',
    ambientKind: 'drafting-hum',
    ambientBaseMidi: 57, // A3
    ambientGain: 0.024,
    subdivisionsPerBeat: 2,
    // Crisp architectural geometry — clean Lydian harmonic intervals + compass ticks
    melodyPattern: [69, null, 76, null, 81, null, 75, null, 76, null, 81, 83, 88, null, 81, null],
    bassPattern: [45, null, null, null, 52, null, null, null, 50, null, null, null, 52, null, null, null],
    percussionPattern: [
      'tick',
      null,
      null,
      'tick',
      null,
      null,
      'tick',
      null,
      'tick',
      null,
      null,
      'tick',
      null,
      'tick',
      null,
      null,
    ],
    filterCutoff: 3800,
    reverbSend: 0.42,
    melodyGain: 0.13,
    bassGain: 0.1,
    transitionSfx: 'compass-ping',
    interactionSfx: 'compass-ping',
    gagCues: [{ localTime: 2.5, sfx: 'compass-ping', intensity: 0.8 }],
  },

  '07-bauhaus': {
    segmentId: '07-bauhaus',
    signature: 'bauhaus-marimba',
    voiceType: 'marimba',
    ambientKind: 'studio-air',
    ambientBaseMidi: 53, // F3
    ambientGain: 0.018,
    subdivisionsPerBeat: 2,
    // Constructivist modernist marimba & crisp geometric counterpoint
    melodyPattern: [65, 72, null, 69, 77, null, 72, 69, 67, 74, null, 72, 79, null, 76, 72],
    bassPattern: [53, null, 60, null, 53, null, 57, null, 55, null, 60, null, 48, null, 55, null],
    percussionPattern: [
      'wood',
      null,
      'hat',
      null,
      'wood',
      'wood',
      'hat',
      null,
      'wood',
      null,
      'hat',
      null,
      'wood',
      null,
      'wood',
      'hat',
    ],
    filterCutoff: 3000,
    reverbSend: 0.2,
    melodyGain: 0.16,
    bassGain: 0.12,
    transitionSfx: 'bauhaus-bounce',
    interactionSfx: 'bauhaus-bounce',
    gagCues: [
      { localTime: 2.3, sfx: 'bauhaus-bounce', intensity: 0.9 },
      { localTime: 3.1, sfx: 'bauhaus-bounce', intensity: 0.75 },
    ],
  },

  '08-rubberhose': {
    segmentId: '08-rubberhose',
    signature: 'ragtime-rubberhose',
    voiceType: 'ragtime',
    ambientKind: 'vinyl-crackle',
    ambientBaseMidi: 48, // C3
    ambientGain: 0.026,
    subdivisionsPerBeat: 2,
    // 1930s bouncy ragtime syncopated piano & upright bass
    melodyPattern: [72, 75, 76, null, 79, 76, 72, 74, 75, 76, 79, 84, 81, 79, 76, null],
    bassPattern: [48, null, 55, null, 48, null, 55, null, 53, null, 60, null, 55, null, 50, null],
    percussionPattern: [
      'kick',
      null,
      'brush',
      null,
      'kick',
      null,
      'brush',
      'wood',
      'kick',
      null,
      'brush',
      null,
      'kick',
      'brush',
      'wood',
      null,
    ],
    filterCutoff: 2700,
    reverbSend: 0.18,
    melodyGain: 0.15,
    bassGain: 0.14,
    transitionSfx: 'cartoon-boing',
    interactionSfx: 'cartoon-boing',
    gagCues: [{ localTime: 2.6, sfx: 'cartoon-boing', intensity: 0.95 }],
  },

  '09-halftone': {
    segmentId: '09-halftone',
    signature: 'halftone-spy-jazz',
    voiceType: 'spy-jazz',
    ambientKind: 'print-press',
    ambientBaseMidi: 52, // E3
    ambientGain: 0.022,
    subdivisionsPerBeat: 2,
    // 1960s detective comic walking-bass & punchy brass/organ jazz stabs
    melodyPattern: [64, null, 67, 70, 71, null, 67, null, 64, null, 70, 71, 74, null, 71, null],
    bassPattern: [40, null, 43, null, 46, null, 47, null, 45, null, 47, null, 43, null, 42, null],
    percussionPattern: [
      'kick',
      'brush',
      'hat',
      'brush',
      'snare',
      'brush',
      'hat',
      'brush',
      'kick',
      'brush',
      'hat',
      'brush',
      'snare',
      'hat',
      'brush',
      'hat',
    ],
    filterCutoff: 3100,
    reverbSend: 0.24,
    melodyGain: 0.14,
    bassGain: 0.16,
    transitionSfx: 'comic-pop',
    interactionSfx: 'comic-pop',
    gagCues: [{ localTime: 2.5, sfx: 'comic-pop', intensity: 0.95 }],
  },

  '10-oscilloscope': {
    segmentId: '10-oscilloscope',
    signature: 'oscilloscope-fm',
    voiceType: 'oscilloscope-fm',
    ambientKind: 'crt-sine',
    ambientBaseMidi: 57, // A3 phosphor harmonic
    ambientGain: 0.028,
    subdivisionsPerBeat: 2,
    // 1970s analog vector lab — pure Lissajous FM harmonic sine sweeps
    melodyPattern: [69, 76, 81, null, 83, 81, 76, null, 72, 79, 84, null, 88, 84, 79, null],
    bassPattern: [45, null, null, 45, 52, null, null, null, 48, null, null, 48, 55, null, null, null],
    percussionPattern: [
      'tick',
      null,
      'hat',
      null,
      null,
      null,
      'hat',
      null,
      'tick',
      null,
      'hat',
      null,
      'tick',
      null,
      'hat',
      null,
    ],
    filterCutoff: 4600,
    reverbSend: 0.4,
    melodyGain: 0.13,
    bassGain: 0.12,
    transitionSfx: 'vector-sweep',
    interactionSfx: 'vector-sweep',
    gagCues: [{ localTime: 2.5, sfx: 'vector-sweep', intensity: 0.85 }],
  },

  '11-neon': {
    segmentId: '11-neon',
    signature: 'midnight-synthwave',
    voiceType: 'synthwave',
    ambientKind: 'neon-buzz',
    ambientBaseMidi: 45, // A2 warm synth pad
    ambientGain: 0.036,
    subdivisionsPerBeat: 4,
    // 1980s midnight synthwave arpeggio + driving retrowave pulse
    melodyPattern: [
      69, null, 72, null, 76, null, 79, null, 76, null, 72, null, 69, null, 67, null,
      65, null, 69, null, 72, null, 76, null, 79, null, 76, null, 74, null, 72, null,
    ],
    bassPattern: [
      45, 45, null, 45, 45, null, 45, null, 45, 45, null, 45, 43, null, 45, null,
      41, 41, null, 41, 41, null, 41, null, 43, 43, null, 43, 47, null, 43, null,
    ],
    percussionPattern: [
      'kick', null, 'hat', null, 'snare', null, 'hat', null, 'kick', null, 'hat', 'kick', 'snare', null, 'hat', null,
      'kick', null, 'hat', null, 'snare', null, 'hat', null, 'kick', null, 'hat', null, 'snare', null, 'hat', 'hat',
    ],
    filterCutoff: 2800,
    reverbSend: 0.44,
    melodyGain: 0.12,
    bassGain: 0.14,
    transitionSfx: 'neon-zap',
    interactionSfx: 'neon-zap',
    gagCues: [
      { localTime: 2.4, sfx: 'neon-zap', intensity: 0.8 },
      { localTime: 2.8, sfx: 'neon-zap', intensity: 0.9 },
    ],
  },

  '12-pixel-game': {
    segmentId: '12-pixel-game',
    signature: 'nes-chiptune',
    voiceType: 'chiptune',
    ambientKind: 'chip-quiet',
    ambientBaseMidi: 60,
    ambientGain: 0.008,
    subdivisionsPerBeat: 4,
    // Authentic upbeat 8-bit NES pulse-wave platformer tune in C major
    melodyPattern: [
      76, null, 76, null, null, 76, null, 72, 76, null, 79, null, null, null, 67, null,
      72, null, null, 67, null, null, 64, null, 69, null, 71, null, 70, 69, null, null,
    ],
    bassPattern: [
      48, null, 55, null, 48, null, 55, null, 53, null, 60, null, 55, null, 50, null,
      48, null, 52, null, 55, null, 52, null, 53, null, 55, null, 48, null, 55, null,
    ],
    percussionPattern: [
      'kick', null, 'chip-noise', null, 'snare', null, 'chip-noise', null,
      'kick', null, 'chip-noise', 'kick', 'snare', null, 'chip-noise', null,
      'kick', null, 'chip-noise', null, 'snare', null, 'chip-noise', null,
      'kick', 'chip-noise', 'snare', null, 'chip-noise', 'chip-noise', null, null,
    ],
    filterCutoff: 6000,
    reverbSend: 0.05,
    melodyGain: 0.11,
    bassGain: 0.14,
    transitionSfx: 'pixel-coin',
    interactionSfx: 'pixel-coin',
    gagCues: [{ localTime: 2.5, sfx: 'pixel-coin', intensity: 1.0 }],
  },

  '13-lowpoly': {
    segmentId: '13-lowpoly',
    signature: 'sgi-lowpoly-fm',
    voiceType: 'fm-crystal',
    ambientKind: 'server-hum',
    ambientBaseMidi: 55, // G3
    ambientGain: 0.03,
    subdivisionsPerBeat: 2,
    // 1990s Silicon Graphics / PS1 dreamy crystalline FM bell & digital pad
    melodyPattern: [74, null, 79, 81, 86, null, 83, null, 79, null, 76, 79, 83, null, 74, null],
    bassPattern: [43, null, null, null, 50, null, null, null, 48, null, null, null, 50, null, null, null],
    percussionPattern: [
      'kick',
      null,
      'hat',
      null,
      null,
      'hat',
      'snare',
      null,
      'kick',
      null,
      'hat',
      null,
      null,
      'hat',
      'tick',
      null,
    ],
    filterCutoff: 4400,
    reverbSend: 0.56,
    melodyGain: 0.13,
    bassGain: 0.12,
    transitionSfx: 'poly-steam',
    interactionSfx: 'poly-steam',
    gagCues: [{ localTime: 2.6, sfx: 'poly-steam', intensity: 0.85 }],
  },

  '13b-claymation': {
    segmentId: '13b-claymation',
    signature: 'aardman-stopmotion-pizz',
    voiceType: 'claymation-pizz',
    ambientKind: 'studio-tungsten',
    ambientBaseMidi: 53, // F3 cozy miniature studio warmth
    ambientGain: 0.026,
    subdivisionsPerBeat: 2,
    // Jaunty Aardman-inspired British stop-motion pizzicato & woodblock waltz-march in F major
    melodyPattern: [65, 69, 72, null, 74, 72, 69, null, 67, 70, 72, 77, 76, 72, 69, null],
    bassPattern: [41, null, 48, null, 46, null, 48, null, 43, null, 48, null, 41, null, 48, null],
    percussionPattern: [
      'wood',
      null,
      'tick',
      'wood',
      'shutter',
      null,
      'wood',
      'tick',
      'wood',
      null,
      'tick',
      'wood',
      'shutter',
      'tick',
      'wood',
      null,
    ],
    filterCutoff: 3600,
    reverbSend: 0.34,
    melodyGain: 0.15,
    bassGain: 0.12,
    transitionSfx: 'clapper-snap',
    interactionSfx: 'clapper-snap',
    gagCues: [
      { localTime: 2.28, sfx: 'clapper-snap', intensity: 1.0 },
      { localTime: 3.35, sfx: 'camera-shutter', intensity: 0.82 },
    ],
  },

  '14-y2k-os': {
    segmentId: '14-y2k-os',
    signature: 'y2k-glass-chime',
    voiceType: 'y2k-chime',
    ambientKind: 'os-pad',
    ambientBaseMidi: 60, // C4 glossy startup pad
    ambientGain: 0.032,
    subdivisionsPerBeat: 2,
    // Millennium OS major-9th glassy chimes & crisp desktop UI rhythm
    melodyPattern: [72, 79, 83, null, 86, null, 83, 79, 76, 83, 86, null, 91, null, 86, null],
    bassPattern: [48, null, null, null, 53, null, null, null, 55, null, null, null, 48, null, null, null],
    percussionPattern: [
      'tick',
      null,
      null,
      'hat',
      'tick',
      null,
      'hat',
      null,
      'tick',
      null,
      null,
      'hat',
      'tick',
      'tick',
      null,
      null,
    ],
    filterCutoff: 4800,
    reverbSend: 0.45,
    melodyGain: 0.13,
    bassGain: 0.1,
    transitionSfx: 'y2k-popup',
    interactionSfx: 'y2k-popup',
    gagCues: [
      { localTime: 2.3, sfx: 'y2k-popup', intensity: 0.9 },
      { localTime: 3.2, sfx: 'compass-ping', intensity: 0.7 },
    ],
  },

  '15-papercut': {
    segmentId: '15-papercut',
    signature: 'papercut-kalimba',
    voiceType: 'kalimba',
    ambientKind: 'paper-whisper',
    ambientBaseMidi: 53, // F3 warm acoustic lullaby
    ambientGain: 0.024,
    subdivisionsPerBeat: 2,
    // Intimate warm kalimba lullaby in F major
    melodyPattern: [69, null, 72, 77, 76, null, 72, null, 69, 72, 74, null, 77, null, 72, null],
    bassPattern: [53, null, null, null, 60, null, null, null, 58, null, null, null, 53, null, null, null],
    percussionPattern: [
      null,
      null,
      'wood',
      null,
      null,
      null,
      'tick',
      null,
      null,
      null,
      'wood',
      null,
      null,
      null,
      null,
      null,
    ],
    filterCutoff: 3200,
    reverbSend: 0.46,
    melodyGain: 0.16,
    bassGain: 0.1,
    transitionSfx: 'paper-flutter',
    interactionSfx: 'paper-flutter',
    gagCues: [{ localTime: 2.6, sfx: 'paper-flutter', intensity: 0.85 }],
  },

  '16a-tiktok': {
    segmentId: '16a-tiktok',
    signature: 'tiktok-future-pluck',
    voiceType: 'tiktok-synth',
    ambientKind: 'phone-speaker',
    ambientBaseMidi: 57, // A3 sleek lo-fi future-pop warmth
    ambientGain: 0.025,
    subdivisionsPerBeat: 4,
    // Catchy modern 16th-note short-video lo-fi / future-bass hook in A minor pentatonic
    melodyPattern: [
      76,
      null,
      79,
      null,
      81,
      null,
      79,
      76,
      null,
      72,
      74,
      null,
      76,
      null,
      79,
      null,
    ],
    bassPattern: [
      45,
      null,
      null,
      null,
      null,
      null,
      45,
      null,
      41,
      null,
      null,
      null,
      43,
      null,
      null,
      48,
    ],
    percussionPattern: [
      'kick',
      null,
      'hat',
      'hat',
      'snare',
      null,
      'hat',
      null,
      'kick',
      'hat',
      'kick',
      null,
      'snare',
      null,
      'hat',
      'tick',
    ],
    filterCutoff: 4400,
    reverbSend: 0.36,
    melodyGain: 0.135,
    bassGain: 0.145,
    transitionSfx: 'swipe-whoosh',
    interactionSfx: 'swipe-whoosh',
    gagCues: [
      { localTime: 2.05, sfx: 'comic-pop', intensity: 0.85 },
      { localTime: 2.75, sfx: 'swipe-whoosh', intensity: 0.98 },
    ],
  },

  '16-particles': {
    segmentId: '16-particles',
    signature: 'cosmic-granular',
    voiceType: 'cosmic-shimmer',
    ambientKind: 'deep-space',
    ambientBaseMidi: 48, // C3 deep cosmic pad
    ambientGain: 0.048,
    subdivisionsPerBeat: 2,
    // Ethereal Lydian cosmic starlight arpeggios & shimmering nebula blooms
    melodyPattern: [72, null, 79, 83, null, 86, 90, null, 83, null, 79, 86, null, 91, 83, null],
    bassPattern: [36, null, null, null, null, null, 43, null, 41, null, null, null, 43, null, null, null],
    percussionPattern: [null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
    filterCutoff: 5200,
    reverbSend: 0.78,
    melodyGain: 0.12,
    bassGain: 0.14,
    transitionSfx: 'star-bloom',
    interactionSfx: 'star-bloom',
    gagCues: [{ localTime: 2.5, sfx: 'star-bloom', intensity: 0.9 }],
  },

  '17-devtools': {
    segmentId: '17-devtools',
    signature: 'devtools-ui-synth',
    voiceType: 'devtools-tick',
    ambientKind: 'cpu-pulse',
    ambientBaseMidi: 52, // E3 clean modern synth
    ambientGain: 0.02,
    subdivisionsPerBeat: 2,
    // Crisp modern browser UI synth plucks & clean metronomic clicks
    melodyPattern: [76, null, 79, null, 83, 81, 79, null, 76, 83, null, 86, 83, null, 79, null],
    bassPattern: [52, null, null, 52, 55, null, null, null, 57, null, null, 55, 52, null, null, null],
    percussionPattern: [
      'tick',
      null,
      'hat',
      'tick',
      null,
      'hat',
      'tick',
      null,
      'tick',
      null,
      'hat',
      null,
      'tick',
      'tick',
      'hat',
      null,
    ],
    filterCutoff: 4200,
    reverbSend: 0.18,
    melodyGain: 0.13,
    bassGain: 0.11,
    transitionSfx: 'devtools-stretch',
    interactionSfx: 'devtools-stretch',
    gagCues: [{ localTime: 2.5, sfx: 'devtools-stretch', intensity: 0.85 }],
  },

  outro: {
    segmentId: 'outro',
    signature: 'postcard-reprise',
    voiceType: 'reprise-piano',
    ambientKind: 'album-warmth',
    ambientBaseMidi: 60, // C4 warm nostalgic reprise
    ambientGain: 0.032,
    subdivisionsPerBeat: 2,
    // Nostalgic warm celesta/piano reprise weaving the opening motif
    melodyPattern: [72, null, 76, 79, 84, null, 83, 79, 77, null, 76, 74, 72, null, 79, null],
    bassPattern: [48, null, null, null, 52, null, null, null, 53, null, null, null, 55, null, null, null],
    percussionPattern: [
      null,
      null,
      null,
      null,
      'brush',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      'brush',
      null,
      null,
      null,
    ],
    filterCutoff: 3500,
    reverbSend: 0.58,
    melodyGain: 0.14,
    bassGain: 0.11,
    transitionSfx: 'page-turn',
    interactionSfx: 'camera-shutter',
    gagCues: [
      { localTime: 3.5, sfx: 'camera-shutter', intensity: 0.9 },
      { localTime: 4.5, sfx: 'camera-shutter', intensity: 0.9 },
      { localTime: 5.5, sfx: 'camera-shutter', intensity: 0.95 },
      { localTime: 8.6, sfx: 'ghost-squeak', intensity: 0.85 },
      { localTime: 9.25, sfx: 'postmark-stamp', intensity: 1.0 },
    ],
  },
};

export const MAX_CONTINUOUS_DELTA_SEC = 0.35;

export function getSoundProfileForSegment(segmentId: string): EraSoundProfile {
  return ERA_SOUND_PROFILES[segmentId] ?? ERA_SOUND_PROFILES.intro;
}

/**
 * Pure deterministic scheduler: computes all beat-grid musical steps, era border
 * transitions, and synchronized gag cues strictly within `(prevTime, nextTime]`.
 *
 * Includes seek/scrub protection: if time moves backwards or jumps forward by
 * more than `MAX_CONTINUOUS_DELTA_SEC` (0.35s), returns an empty list so seeking
 * or resuming from a background tab never bursts overlapping notes.
 */
export function resolveStepEventsBetween(prevTime: number, nextTime: number): ScheduledAudioEvent[] {
  if (!Number.isFinite(prevTime) || !Number.isFinite(nextTime)) return [];
  const dt = nextTime - prevTime;
  if (dt <= 0 || dt > MAX_CONTINUOUS_DELTA_SEC) return [];

  const start = Math.max(0, prevTime);
  const end = Math.min(TOTAL_DURATION, nextTime);
  if (end <= start) return [];

  const events: ScheduledAudioEvent[] = [];

  // 1. Check segment boundary transitions strictly inside (start, end]
  for (let i = 1; i < SEGMENTS.length; i++) {
    const boundary = SEGMENTS[i].startTime;
    if (boundary > start && boundary <= end) {
      const fromSeg = SEGMENTS[i - 1];
      const toSeg = SEGMENTS[i];
      const toProfile = getSoundProfileForSegment(toSeg.id);
      events.push({
        kind: 'transition',
        time: boundary,
        fromSegmentId: fromSeg.id,
        toSegmentId: toSeg.id,
        sfx: toProfile.transitionSfx,
      });
    }
  }

  // 2. Collect musical steps & gag cues for every segment overlapped by (start, end]
  const startSeg = getSegmentAtTime(start + 1e-6);
  const endSeg = getSegmentAtTime(Math.max(start, end - 1e-6));

  for (let segIdx = startSeg.segmentIndex; segIdx <= endSeg.segmentIndex; segIdx++) {
    const seg = SEGMENTS[segIdx];
    const profile = getSoundProfileForSegment(seg.id);
    const segWindowStart = Math.max(start, seg.startTime);
    const segWindowEnd = Math.min(end, seg.endTime);
    if (segWindowEnd <= segWindowStart) continue;

    // 2a. Beat-grid steps aligned to segment localTime
    const stepDuration = BEAT_DURATION / profile.subdivisionsPerBeat;
    const localStart = segWindowStart - seg.startTime;
    const localEnd = segWindowEnd - seg.startTime;

    // Emit step k if its timestamp t_k = seg.startTime + k * stepDuration falls in (start, end]
    const firstStep = Math.max(0, Math.floor(localStart / stepDuration));
    const lastStep = Math.floor((localEnd + 1e-7) / stepDuration);

    for (let stepIdx = firstStep; stepIdx <= lastStep; stepIdx++) {
      const eventTime = seg.startTime + stepIdx * stepDuration;
      // Include t = 0 on initial start, otherwise strictly (start, end]
      const isInitialZero = start === 0 && stepIdx === 0 && segIdx === 0;
      if (!isInitialZero && (eventTime <= start + 1e-7 || eventTime > end + 1e-7)) {
        continue;
      }
      // Avoid emitting right on the exact end of a segment (the next segment's step 0 owns it)
      if (eventTime >= seg.endTime - 1e-6 && segIdx < SEGMENTS.length - 1) {
        continue;
      }

      const melodyMidi =
        profile.melodyPattern.length > 0
          ? profile.melodyPattern[stepIdx % profile.melodyPattern.length]
          : null;
      const bassMidi =
        profile.bassPattern.length > 0
          ? profile.bassPattern[stepIdx % profile.bassPattern.length]
          : null;
      const percussion =
        profile.percussionPattern.length > 0
          ? profile.percussionPattern[stepIdx % profile.percussionPattern.length]
          : null;

      const isDownbeat = stepIdx % (profile.subdivisionsPerBeat * 4) === 0;
      const isBeat = stepIdx % profile.subdivisionsPerBeat === 0;
      const accent = isDownbeat ? 1.0 : isBeat ? 0.85 : 0.68;

      if (melodyMidi !== null || bassMidi !== null || percussion !== null) {
        events.push({
          kind: 'step',
          time: eventTime,
          segmentId: seg.id,
          stepIndex: stepIdx,
          melodyMidi,
          bassMidi,
          percussion,
          accent,
        });
      }
    }

    // 2b. Synchronized Bar-2 / Outro gag cues
    for (const cue of profile.gagCues) {
      const cueTime = seg.startTime + cue.localTime;
      if (cueTime > start + 1e-7 && cueTime <= end + 1e-7) {
        events.push({
          kind: 'gag',
          time: cueTime,
          segmentId: seg.id,
          sfx: cue.sfx,
          intensity: cue.intensity,
        });
      }
    }
  }

  events.sort((a, b) => a.time - b.time);
  return events;
}

/** Convenience list of all segment IDs expected to have sound profiles */
export const ALL_SEGMENT_IDS: readonly string[] = [
  'intro',
  ...ERAS.map((e) => e.id),
  'outro',
];

export { INTRO_DURATION, ERA_DURATION };
