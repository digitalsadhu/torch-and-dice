/**
 * Pure Web Audio API 8-bit Chiptune Music Sequencer & Synthesizer.
 * Zero external audio files — authentic 4-channel NES/GBC style:
 *   - Pulse 1 (Lead Melody)
 *   - Pulse 2 (Harmony / Arpeggio)
 *   - Triangle (Bass / Drone)
 *   - Noise (Subtle Percussion / Cavern Pulse)
 *
 * Distinct compositions for each Town archetype (Village, Keep, Harbor City, Elven Glade)
 * plus eerie Biome-matched Dungeon tracks and a driving 8-bit Combat theme!
 */

import { CampaignState } from '../engine/types';
import { getCurrentDungeon, getCurrentTown } from '../engine/world';

export type MusicTrackId =
  | 'town_village'
  | 'town_keep'
  | 'town_city'
  | 'town_elven'
  | 'dungeon_crypt'
  | 'dungeon_cavern'
  | 'dungeon_eldritch'
  | 'combat';

interface TrackDef {
  id: MusicTrackId;
  label: string;
  bpm: number;
  /** Steps per beat (2 = eighth notes, 4 = sixteenth notes) */
  stepsPerBeat: number;
  /** Soft low-pass filter cutoff for Pulse voices (lower = darker/eerier) */
  leadCutoff: number;
  /** Lead channel: MIDI note numbers, 0 = rest, -1 = sustain previous */
  lead: number[];
  /** Harmony / arpeggio channel: MIDI note numbers, 0 = rest */
  harmony: number[];
  /** Triangle bass channel: MIDI note numbers, 0 = rest */
  bass: number[];
  /** Percussion pattern: '.' rest, 'k' soft thump, 'h' hi-hat tick, 's' snare */
  drums: string;
  /** Lead / harmony / bass relative gains */
  gains: [number, number, number, number];
}

const BGM_MUTE_KEY = 'torch_and_dice_bgm_muted';

// Helper: MIDI note to Hz (A4 = 69 = 440 Hz)
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// ============================================================================
// 8 ORIGINAL 8-BIT CHIPTUNE COMPOSITIONS (32–64 step looping patterns)
// ============================================================================

const TRACKS: Record<MusicTrackId, TrackDef> = {
  // 1. OAKHAVEN — Warm Rustic Borderland Village (G Major / pastoral folk lilt)
  town_village: {
    id: 'town_village',
    label: 'Oakhaven Hearth',
    bpm: 108,
    stepsPerBeat: 2,
    leadCutoff: 2500,
    gains: [0.042, 0.022, 0.055, 0.014],
    // 64 eighth-note steps (8 bars of 4/4)
    lead: [
      67, 0, 71, 74, 76, 0, 74, 71,
      72, 0, 71, 69, 67, 0, 64, 0,
      62, 0, 67, 69, 71, 0, 74, 71,
      69, 0, 0, 67, 69, 0, 0, 0,
      74, 0, 76, 79, 78, 0, 74, 71,
      72, 0, 74, 72, 71, 0, 67, 0,
      69, 0, 71, 72, 74, 0, 71, 69,
      67, 0, 0, 0, 67, 0, 0, 0,
    ],
    harmony: [
      62, 67, 62, 67, 64, 67, 64, 67,
      60, 64, 60, 64, 59, 62, 59, 62,
      57, 62, 57, 62, 59, 62, 59, 62,
      57, 62, 66, 62, 57, 62, 66, 62,
      62, 67, 71, 67, 62, 66, 69, 66,
      60, 64, 67, 64, 59, 62, 67, 62,
      57, 60, 64, 60, 57, 62, 66, 62,
      59, 62, 67, 62, 59, 62, 0, 0,
    ],
    bass: [
      43, 0, 50, 0, 47, 0, 50, 0,
      48, 0, 52, 0, 43, 0, 47, 0,
      50, 0, 45, 0, 43, 0, 47, 0,
      50, 0, 45, 0, 50, 0, 45, 0,
      43, 0, 50, 0, 42, 0, 45, 0,
      48, 0, 52, 0, 43, 0, 47, 0,
      45, 0, 48, 0, 50, 0, 45, 0,
      43, 0, 50, 0, 43, 0, 0, 0,
    ],
    drums: 'k.h.s.h.k.h.s.h.k.h.s.h.k.h.s.hhk.h.s.h.k.h.s.h.k.h.s.h.k.h.s.h.',
  },

  // 2. IRONFORD / BORDERLANDS KEEP / GUIDO'S FORT — Noble Frontier Bastion March (D Major)
  town_keep: {
    id: 'town_keep',
    label: 'Borderland Bastion',
    bpm: 118,
    stepsPerBeat: 2,
    leadCutoff: 2800,
    gains: [0.045, 0.024, 0.055, 0.02],
    lead: [
      62, 0, 66, 69, 74, 0, 74, 0,
      73, 0, 71, 69, 71, 0, 69, 0,
      67, 0, 69, 71, 69, 0, 66, 62,
      64, 0, 69, 0, 64, 0, 0, 0,
      69, 0, 74, 76, 78, 0, 74, 0,
      76, 0, 74, 73, 71, 0, 69, 0,
      67, 69, 71, 74, 73, 0, 69, 73,
      74, 0, 0, 0, 74, 0, 0, 0,
    ],
    harmony: [
      57, 0, 62, 0, 66, 0, 66, 0,
      64, 0, 64, 0, 62, 0, 62, 0,
      59, 0, 62, 0, 62, 0, 57, 0,
      57, 0, 61, 0, 57, 0, 61, 0,
      62, 0, 66, 0, 69, 0, 66, 0,
      67, 0, 66, 0, 62, 0, 61, 0,
      59, 0, 62, 0, 61, 0, 64, 0,
      66, 0, 62, 0, 66, 0, 0, 0,
    ],
    bass: [
      38, 0, 45, 0, 38, 0, 45, 0,
      45, 0, 49, 0, 47, 0, 45, 0,
      43, 0, 47, 0, 38, 0, 42, 0,
      45, 0, 40, 0, 45, 0, 49, 0,
      38, 0, 45, 0, 42, 0, 45, 0,
      43, 0, 47, 0, 45, 0, 40, 0,
      43, 0, 47, 0, 45, 0, 49, 0,
      38, 0, 45, 0, 38, 0, 0, 0,
    ],
    drums: 'k.h.s.h.k.k.s.h.k.h.s.h.k.h.s.ssk.h.s.h.k.k.s.h.k.h.s.h.k.k.s.h.',
  },

  // 3. SPECULARUM — Bustling Baroque Harbor Capital & Court Intrigue (C Major / A Minor)
  town_city: {
    id: 'town_city',
    label: 'Specularum Harbor',
    bpm: 124,
    stepsPerBeat: 2,
    leadCutoff: 3000,
    gains: [0.042, 0.025, 0.052, 0.018],
    lead: [
      72, 74, 76, 72, 79, 0, 76, 74,
      72, 71, 69, 72, 71, 0, 67, 0,
      69, 71, 72, 76, 74, 0, 72, 71,
      69, 67, 64, 67, 69, 0, 0, 0,
      76, 77, 79, 76, 81, 0, 79, 76,
      74, 72, 71, 74, 72, 0, 69, 0,
      74, 76, 77, 74, 79, 76, 74, 71,
      72, 0, 76, 0, 72, 0, 0, 0,
    ],
    harmony: [
      64, 67, 72, 67, 64, 67, 72, 67,
      60, 64, 69, 64, 59, 62, 67, 62,
      60, 64, 69, 64, 62, 65, 69, 65,
      60, 64, 67, 64, 57, 60, 64, 60,
      64, 67, 72, 67, 65, 69, 72, 69,
      62, 67, 71, 67, 60, 64, 69, 64,
      62, 65, 69, 65, 59, 62, 67, 62,
      60, 64, 67, 64, 60, 64, 0, 0,
    ],
    bass: [
      48, 0, 55, 0, 52, 0, 55, 0,
      45, 0, 52, 0, 43, 0, 47, 0,
      45, 0, 48, 0, 50, 0, 53, 0,
      48, 0, 52, 0, 45, 0, 40, 0,
      48, 0, 55, 0, 41, 0, 45, 0,
      43, 0, 47, 0, 45, 0, 48, 0,
      50, 0, 53, 0, 43, 0, 47, 0,
      48, 0, 55, 0, 48, 0, 0, 0,
    ],
    drums: 'k.hhs.h.k.hhs.h.k.hhs.h.k.h.s.h.k.hhs.h.k.hhs.h.k.hhs.h.k.h.s.hh',
  },

  // 4. KOTA-HUTAN — Mystical Elven Silver-Forest Glade (E Dorian / Flute & Harp)
  town_elven: {
    id: 'town_elven',
    label: 'Silverleaf Glade',
    bpm: 94,
    stepsPerBeat: 2,
    leadCutoff: 2200,
    gains: [0.038, 0.022, 0.048, 0.008],
    lead: [
      76, 0, 79, 78, 74, 0, 71, 0,
      72, 0, 74, 76, 71, 0, 0, 0,
      69, 0, 71, 74, 76, 0, 78, 76,
      74, 0, 71, 69, 71, 0, 0, 0,
      79, 0, 81, 79, 78, 0, 74, 0,
      76, 0, 78, 74, 71, 0, 67, 0,
      69, 0, 71, 72, 74, 0, 71, 66,
      64, 0, 0, 0, 64, 0, 0, 0,
    ],
    harmony: [
      64, 67, 71, 67, 62, 66, 69, 66,
      60, 64, 67, 64, 59, 62, 66, 62,
      57, 60, 64, 60, 59, 64, 67, 64,
      62, 66, 69, 66, 59, 64, 66, 64,
      67, 71, 74, 71, 62, 66, 69, 66,
      64, 67, 71, 67, 59, 62, 67, 62,
      57, 60, 64, 60, 59, 62, 66, 62,
      59, 64, 67, 64, 59, 64, 0, 0,
    ],
    bass: [
      40, 0, 0, 47, 50, 0, 0, 45,
      48, 0, 0, 43, 47, 0, 0, 42,
      45, 0, 0, 40, 43, 0, 0, 47,
      50, 0, 0, 45, 47, 0, 0, 42,
      43, 0, 0, 50, 50, 0, 0, 45,
      40, 0, 0, 47, 43, 0, 0, 47,
      45, 0, 0, 48, 47, 0, 0, 42,
      40, 0, 0, 47, 40, 0, 0, 0,
    ],
    drums: '....h.......h.......h.......h.......h.......h.......h.......h...',
  },

  // 5. EERIE CRYPT & RUINS — Haunting Slow D Phrygian / Tritone Crawl (78 BPM)
  dungeon_crypt: {
    id: 'dungeon_crypt',
    label: 'Crypt of Shadows',
    bpm: 78,
    stepsPerBeat: 2,
    leadCutoff: 1450,
    gains: [0.036, 0.02, 0.056, 0.012],
    lead: [
      62, 0, 0, 63, 62, 0, 57, 0,
      0, 0, 68, 0, 67, 0, 62, 0,
      65, 0, 0, 63, 62, 0, 60, 0,
      58, 0, 0, 57, 0, 0, 0, 0,
      69, 0, 0, 70, 68, 0, 67, 0,
      65, 0, 63, 0, 62, 0, 0, 0,
      61, 0, 62, 0, 58, 0, 57, 0,
      50, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      50, 0, 57, 0, 51, 0, 57, 0,
      50, 0, 56, 0, 50, 0, 55, 0,
      53, 0, 57, 0, 51, 0, 55, 0,
      50, 0, 56, 0, 49, 0, 55, 0,
      57, 0, 62, 0, 58, 0, 61, 0,
      57, 0, 60, 0, 56, 0, 57, 0,
      55, 0, 58, 0, 53, 0, 52, 0,
      50, 0, 0, 0, 50, 0, 0, 0,
    ],
    bass: [
      38, 0, 0, 0, 39, 0, 0, 0,
      38, 0, 0, 0, 44, 0, 43, 0,
      41, 0, 0, 0, 39, 0, 0, 0,
      38, 0, 0, 0, 37, 0, 0, 0,
      38, 0, 45, 0, 44, 0, 43, 0,
      41, 0, 39, 0, 38, 0, 0, 0,
      37, 0, 38, 0, 34, 0, 33, 0,
      38, 0, 0, 0, 38, 0, 0, 0,
    ],
    drums: 'k.......h.......k.......h...k...k.......h.......k.......h.......',
  },

  // 6. EERIE CAVERNS & UNDERDARK — Stalking Chromatic A Minor Ostinato (84 BPM)
  dungeon_cavern: {
    id: 'dungeon_cavern',
    label: 'Subterranean Echoes',
    bpm: 84,
    stepsPerBeat: 2,
    leadCutoff: 1550,
    gains: [0.036, 0.022, 0.058, 0.015],
    lead: [
      0, 0, 69, 0, 72, 0, 71, 69,
      68, 0, 0, 0, 64, 0, 0, 0,
      0, 0, 65, 0, 69, 0, 68, 65,
      64, 0, 0, 63, 64, 0, 0, 0,
      76, 0, 0, 75, 76, 0, 72, 0,
      71, 0, 68, 0, 69, 0, 0, 0,
      63, 0, 64, 0, 60, 0, 59, 0,
      57, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      57, 60, 0, 57, 57, 60, 0, 57,
      56, 59, 0, 56, 52, 56, 0, 52,
      53, 57, 0, 53, 53, 56, 0, 53,
      52, 57, 0, 51, 52, 56, 0, 0,
      57, 64, 0, 63, 57, 64, 0, 60,
      56, 59, 0, 56, 57, 60, 0, 57,
      51, 57, 0, 51, 52, 56, 0, 52,
      45, 52, 0, 0, 45, 0, 0, 0,
    ],
    bass: [
      45, 0, 45, 48, 47, 0, 45, 0,
      44, 0, 44, 47, 40, 0, 44, 0,
      41, 0, 41, 45, 44, 0, 41, 0,
      40, 0, 45, 0, 40, 0, 39, 0,
      45, 0, 48, 0, 51, 0, 48, 0,
      44, 0, 47, 0, 45, 0, 40, 0,
      39, 0, 40, 0, 36, 0, 35, 0,
      33, 0, 40, 0, 33, 0, 0, 0,
    ],
    drums: 'k...h...k..kh...k...h...k...s...k...h...k..kh...k...h...k.......',
  },

  // 7. EERIE ELDRITCH TEMPLE / ABYSS (Gray Mountain, Pit, Cynidicea) — F# Harmonic Minor (80 BPM)
  dungeon_eldritch: {
    id: 'dungeon_eldritch',
    label: 'Sanctum of the Black Opal',
    bpm: 80,
    stepsPerBeat: 2,
    leadCutoff: 1700,
    gains: [0.038, 0.022, 0.056, 0.012],
    lead: [
      66, 0, 67, 70, 73, 0, 70, 67,
      66, 0, 0, 65, 66, 0, 0, 0,
      73, 0, 74, 77, 78, 0, 74, 73,
      70, 0, 67, 66, 65, 0, 0, 0,
      78, 0, 77, 74, 73, 0, 70, 0,
      67, 0, 66, 65, 66, 0, 61, 0,
      67, 0, 66, 0, 65, 0, 61, 0,
      54, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      54, 61, 66, 61, 55, 61, 67, 61,
      54, 61, 65, 61, 54, 61, 66, 61,
      54, 62, 66, 62, 53, 61, 65, 61,
      55, 61, 67, 61, 53, 59, 65, 59,
      54, 61, 66, 61, 58, 61, 66, 61,
      55, 61, 67, 61, 54, 61, 66, 61,
      55, 62, 67, 62, 53, 61, 65, 61,
      54, 61, 66, 0, 54, 0, 0, 0,
    ],
    bass: [
      42, 0, 0, 49, 43, 0, 0, 49,
      42, 0, 0, 41, 42, 0, 0, 37,
      42, 0, 0, 50, 41, 0, 0, 49,
      43, 0, 0, 42, 41, 0, 0, 37,
      42, 0, 49, 0, 46, 0, 49, 0,
      43, 0, 49, 0, 42, 0, 37, 0,
      43, 0, 42, 0, 41, 0, 37, 0,
      42, 0, 0, 0, 42, 0, 0, 0,
    ],
    drums: 'k.....h.k.......k.....h.s.......k.....h.k.......k.....h.....h...',
  },

  // 8. TACTICAL COMBAT — Driving 8-bit NES Dungeon Battle Theme (E Minor, 148 BPM!)
  combat: {
    id: 'combat',
    label: 'Steel & Torchlight',
    bpm: 148,
    stepsPerBeat: 2,
    leadCutoff: 3200,
    gains: [0.046, 0.025, 0.06, 0.024],
    lead: [
      64, 64, 67, 71, 76, 0, 74, 71,
      72, 71, 69, 67, 66, 0, 71, 0,
      64, 64, 67, 71, 79, 0, 78, 76,
      74, 76, 74, 71, 71, 0, 0, 0,
      76, 0, 79, 76, 74, 0, 78, 74,
      72, 0, 76, 72, 71, 0, 66, 71,
      67, 69, 71, 72, 74, 76, 78, 79,
      76, 0, 71, 0, 76, 0, 0, 0,
    ],
    harmony: [
      59, 0, 64, 0, 67, 0, 64, 0,
      60, 0, 64, 0, 59, 0, 63, 0,
      59, 0, 64, 0, 71, 0, 67, 0,
      66, 0, 69, 0, 66, 0, 63, 0,
      67, 0, 71, 0, 66, 0, 69, 0,
      64, 0, 67, 0, 63, 0, 66, 0,
      59, 60, 64, 67, 66, 69, 71, 74,
      71, 0, 67, 0, 71, 0, 0, 0,
    ],
    bass: [
      40, 52, 40, 52, 40, 52, 43, 47,
      48, 60, 48, 60, 47, 59, 47, 54,
      40, 52, 40, 52, 43, 55, 43, 55,
      50, 62, 50, 57, 47, 59, 47, 54,
      40, 52, 40, 52, 50, 62, 50, 62,
      48, 60, 48, 60, 47, 59, 47, 54,
      43, 55, 45, 57, 47, 59, 50, 62,
      40, 52, 47, 59, 40, 52, 40, 0,
    ],
    drums: 'k.h.s.h.k.k.s.h.k.h.s.h.k.k.s.ssk.h.s.h.k.k.s.h.k.h.s.h.k.k.s.h.',
  },
};

class ChiptuneMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;
  private currentTrack: MusicTrackId | null = null;
  private desiredTrack: MusicTrackId = 'town_village';
  private stepIdx = 0;
  private nextNoteTime = 0;
  private unlocked = false;
  public muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(BGM_MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    this.installUnlockListeners();
  }

  private installUnlockListeners(): void {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      this.unlocked = true;
      if (!this.muted) {
        this.ensureStarted();
      }
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
  }

  public getCurrentTrackLabel(): string {
    const id = this.currentTrack ?? this.desiredTrack;
    return TRACKS[id]?.label ?? '8-Bit BGM';
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.unlocked = true;
    try {
      localStorage.setItem(BGM_MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    if (this.muted) {
      this.stopScheduler();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
      }
    } else {
      this.ensureStarted();
    }
    return this.muted;
  }

  /** Automatically chooses the right 8-bit theme for the current Town, Dungeon biome, or Combat state! */
  public syncToGameState(state: CampaignState): void {
    const nextTrack = this.resolveTrackForState(state);
    if (nextTrack === this.desiredTrack && this.currentTrack === nextTrack) return;
    this.desiredTrack = nextTrack;
    if (this.muted || !this.unlocked) return;
    if (this.currentTrack !== nextTrack) {
      this.switchTrack(nextTrack);
    }
  }

  private resolveTrackForState(state: CampaignState): MusicTrackId {
    if (state.world.currentLocation.kind === 'overworld') {
      return 'town_keep';
    }
    if (state.world.currentLocation.kind === 'town') {
      const town = getCurrentTown(state);
      if (town?.style === 'elven') return 'town_elven';
      if (town?.style === 'city') return 'town_city';
      if (town?.style === 'keep') return 'town_keep';
      return 'town_village';
    }
    if (state.combat.active) {
      return 'combat';
    }
    const dungeon = getCurrentDungeon(state);
    const theme = dungeon?.theme;
    if (theme === 'journey_rock') {
      const depth = state.world.currentLocation.kind === 'dungeon' ? state.world.currentLocation.depth : 1;
      return depth >= 5 || depth === 3 ? 'dungeon_eldritch' : 'dungeon_cavern';
    }
    if (theme === 'castle_caldwell') {
      const depth = state.world.currentLocation.kind === 'dungeon' ? state.world.currentLocation.depth : 1;
      return depth === 2 || depth >= 5 ? 'dungeon_eldritch' : depth === 3 ? 'dungeon_cavern' : 'dungeon_crypt';
    }
    if (theme === 'pit' || theme === 'lost_city' || theme === 'rahasia_temple') {
      return 'dungeon_eldritch';
    }
    if (
      theme === 'cavern' ||
      theme === 'quasqueton' ||
      theme === 'borderlands_wilds' ||
      theme === 'caves_of_chaos' ||
      theme === 'horror_hill'
    ) {
      return 'dungeon_cavern';
    }
    return 'dungeon_crypt';
  }

  private getCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(0.85, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Pre-bake 0.15s white noise buffer for crisp 8-bit drums
      const len = Math.floor(this.ctx.sampleRate * 0.15);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private ensureStarted(): void {
    const ctx = this.getCtx();
    if (!ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(0.85, ctx.currentTime, 0.08);
    if (this.currentTrack !== this.desiredTrack || this.timerId === null) {
      this.switchTrack(this.desiredTrack);
    }
  }

  private switchTrack(trackId: MusicTrackId): void {
    const ctx = this.getCtx();
    if (!ctx || !this.masterGain) return;
    this.currentTrack = trackId;
    this.stepIdx = 0;
    this.nextNoteTime = ctx.currentTime + 0.08;
    // Gentle dip & swell on track change
    this.masterGain.gain.setTargetAtTime(0.25, ctx.currentTime, 0.03);
    this.masterGain.gain.setTargetAtTime(0.85, ctx.currentTime + 0.09, 0.08);
    if (this.timerId === null) {
      this.timerId = window.setInterval(() => this.schedulerTick(), 45);
    }
  }

  private stopScheduler(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private schedulerTick(): void {
    if (this.muted || !this.ctx || !this.currentTrack) return;
    if (this.ctx.state !== 'running') return;
    const track = TRACKS[this.currentTrack];
    const stepDur = 60 / track.bpm / track.stepsPerBeat;
    const lookahead = 0.14;

    // Catch up cleanly if tab was backgrounded
    if (this.nextNoteTime < this.ctx.currentTime - 0.5) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(track, this.stepIdx, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIdx = (this.stepIdx + 1) % track.lead.length;
    }
  }

  private scheduleStep(track: TrackDef, idx: number, time: number, stepDur: number): void {
    const [leadGain, harmGain, bassGain, drumGain] = track.gains;
    const leadNote = track.lead[idx] ?? 0;
    const harmNote = track.harmony[idx] ?? 0;
    const bassNote = track.bass[idx] ?? 0;
    const drumCh = track.drums[idx % track.drums.length] ?? '.';

    if (leadNote > 0) {
      // Stretch note cleanly across trailing rests for lyrical 8-bit phrasing
      let holdSteps = 1;
      if ((track.lead[(idx + 1) % track.lead.length] ?? 0) === 0) {
        holdSteps = 1.65;
      }
      this.playPulse(midiToFreq(leadNote), time, stepDur * holdSteps, leadGain, track.leadCutoff, 'square');
    }
    if (harmNote > 0) {
      this.playPulse(midiToFreq(harmNote), time, stepDur * 0.85, harmGain, Math.max(900, track.leadCutoff - 550), 'square');
    }
    if (bassNote > 0) {
      let bassHold = 1.1;
      if ((track.bass[(idx + 1) % track.bass.length] ?? 0) === 0) {
        bassHold = 1.85;
      }
      this.playTriangle(midiToFreq(bassNote), time, stepDur * bassHold, bassGain);
    }
    if (drumCh !== '.' && drumGain > 0) {
      this.playDrum(drumCh, time, drumGain);
    }
  }

  private playPulse(
    freq: number,
    time: number,
    duration: number,
    peakGain: number,
    cutoff: number,
    wave: OscillatorType
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = wave;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(peakGain * 0.55, time + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playTriangle(freq: number, time: number, duration: number, peakGain: number): void {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playDrum(ch: string, time: number, peakGain: number): void {
    if (!this.ctx || !this.masterGain) return;
    if (ch === 'k') {
      // Soft NES triangle pitch-drop kick / dungeon heartbeat
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(125, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.08);
      gain.gain.setValueAtTime(peakGain * 1.4, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.09);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(time);
      osc.stop(time + 0.1);
      return;
    }
    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = ch === 'h' ? 'highpass' : 'bandpass';
    filter.frequency.setValueAtTime(ch === 'h' ? 5200 : 1800, time);
    const gain = this.ctx.createGain();
    const dur = ch === 'h' ? 0.032 : 0.085;
    gain.gain.setValueAtTime(ch === 'h' ? peakGain * 0.55 : peakGain, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(time);
    src.stop(time + dur + 0.01);
  }
}

export const music = new ChiptuneMusicEngine();
