/**
 * Atmospheric Medieval & Orchestral Fantasy D&D Music Engine (Pure Web Audio API).
 * Zero external audio files — synthesized acoustic & orchestral timbres routed through
 * a procedural Stereo Cathedral/Hall Reverb (ConvolverNode) and warm master bus:
 *   - Medieval Plucked Lute / Celtic Harp
 *   - Airy Wooden Fantasy Flute (with breath chiff & expressive vibrato)
 *   - Lush Bowed Cello & Detuned Orchestral Strings
 *   - Heroic French Horn / Borderland Brass
 *   - Haunting Cathedral Pipe Organ / Dungeon Choir Pad & Distant Stone Chimes
 *   - Resonant Medieval Bodhrán Frame Drum & Orchestral War Timpani
 *
 * 11 location-appropriate D&D compositions covering Title Screen, Overworld Travel,
 * Villages, Infiltrated Orlane, Frontier Keeps, Specularum, Elven Glades, Crypts,
 * Caverns, Eldritch Sanctums, and Tactical Combat.
 */

import { CampaignState } from '../engine/types';
import { getCurrentDungeon, getCurrentTown } from '../engine/world';

export type MusicTrackId =
  | 'title'
  | 'overworld'
  | 'town_village'
  | 'town_orlane'
  | 'town_keep'
  | 'town_city'
  | 'town_elven'
  | 'dungeon_crypt'
  | 'dungeon_cavern'
  | 'dungeon_eldritch'
  | 'combat';

type VoiceInstrument = 'flute' | 'lute' | 'horn' | 'strings' | 'organ' | 'bell';

interface TrackDef {
  id: MusicTrackId;
  label: string;
  bpm: number;
  stepsPerBeat: number;
  leadInst: VoiceInstrument;
  harmonyInst: VoiceInstrument;
  bassInst: VoiceInstrument;
  /** Reverb wet mix (0.25 warm hall -> 0.72 cavernous cathedral) */
  reverbSend: number;
  /** Lead channel: MIDI note numbers, 0 = rest */
  lead: number[];
  /** Harmony / arpeggio / pad channel: MIDI note numbers, 0 = rest */
  harmony: number[];
  /** Bass / cello / drone channel: MIDI note numbers, 0 = rest */
  bass: number[];
  /** Percussion: '.' rest, 'k' bodhran thump, 's' wooden rim, 'h' soft brush, 't' war timpani */
  drums: string;
  /** Relative channel gains: [lead, harmony, bass, drums] */
  gains: [number, number, number, number];
}

const BGM_MUTE_KEY = 'torch_and_dice_bgm_muted';
const BGM_VOL_KEY = 'torch_and_dice_bgm_volume';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// ============================================================================
// 11 ATMOSPHERIC MEDIEVAL & ORCHESTRAL D&D COMPOSITIONS
// ============================================================================

const TRACKS: Record<MusicTrackId, TrackDef> = {
  // 0. TITLE SCREEN — Sweeping Medieval Harp, French Horn & Strings (D Dorian)
  title: {
    id: 'title',
    label: 'Torch & Dice Overture',
    bpm: 78,
    stepsPerBeat: 2,
    leadInst: 'horn',
    harmonyInst: 'lute',
    bassInst: 'strings',
    reverbSend: 0.52,
    gains: [0.068, 0.048, 0.062, 0.02],
    lead: [
      62, 0, 0, 65, 69, 0, 0, 0,
      67, 0, 65, 64, 62, 0, 0, 0,
      60, 0, 62, 64, 67, 0, 65, 64,
      62, 0, 0, 0, 57, 0, 0, 0,
      69, 0, 0, 72, 74, 0, 72, 69,
      67, 0, 69, 67, 65, 0, 64, 0,
      62, 0, 64, 65, 69, 0, 64, 0,
      62, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      50, 57, 62, 57, 50, 57, 65, 57,
      48, 55, 60, 55, 50, 57, 62, 57,
      48, 55, 60, 55, 48, 55, 64, 55,
      50, 57, 62, 57, 45, 52, 57, 52,
      50, 57, 65, 57, 50, 57, 69, 57,
      48, 55, 60, 55, 46, 53, 58, 53,
      50, 57, 62, 57, 45, 52, 57, 52,
      50, 57, 62, 65, 62, 57, 0, 0,
    ],
    bass: [
      38, 0, 0, 0, 38, 0, 0, 0,
      36, 0, 0, 0, 38, 0, 0, 0,
      36, 0, 0, 0, 36, 0, 0, 0,
      38, 0, 0, 0, 33, 0, 0, 0,
      38, 0, 0, 0, 41, 0, 0, 0,
      36, 0, 0, 0, 34, 0, 0, 0,
      38, 0, 0, 0, 33, 0, 0, 0,
      38, 0, 0, 0, 0, 0, 0, 0,
    ],
    drums: 'k.......k.......k.......k...s...k.......k.......k.......k.......',
  },

  // 1. OVERWORLD HEXCRAWL — Heroic Adventure Horn, Marching Lute & Bodhrán (D Dorian / Major)
  overworld: {
    id: 'overworld',
    label: 'Across the Borderlands',
    bpm: 100,
    stepsPerBeat: 2,
    leadInst: 'horn',
    harmonyInst: 'lute',
    bassInst: 'strings',
    reverbSend: 0.44,
    gains: [0.066, 0.046, 0.06, 0.032],
    lead: [
      62, 0, 69, 0, 74, 0, 72, 69,
      67, 0, 69, 67, 65, 0, 62, 0,
      60, 0, 64, 67, 69, 0, 67, 64,
      62, 0, 0, 0, 0, 0, 69, 0,
      74, 0, 76, 77, 74, 0, 72, 69,
      71, 0, 69, 67, 69, 0, 65, 0,
      64, 0, 67, 69, 65, 0, 64, 62,
      62, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      50, 57, 62, 57, 50, 57, 62, 57,
      48, 55, 60, 55, 50, 57, 62, 57,
      48, 55, 60, 55, 45, 52, 57, 52,
      50, 57, 62, 57, 50, 57, 62, 57,
      50, 57, 65, 57, 50, 57, 65, 57,
      43, 50, 55, 50, 45, 52, 57, 52,
      48, 55, 60, 55, 45, 52, 57, 52,
      50, 57, 62, 57, 50, 57, 0, 0,
    ],
    bass: [
      38, 0, 0, 0, 45, 0, 0, 0,
      36, 0, 0, 0, 38, 0, 0, 0,
      36, 0, 0, 0, 33, 0, 0, 0,
      38, 0, 0, 0, 38, 0, 45, 0,
      38, 0, 0, 0, 41, 0, 0, 0,
      43, 0, 0, 0, 45, 0, 0, 0,
      36, 0, 0, 0, 33, 0, 0, 0,
      38, 0, 0, 0, 38, 0, 0, 0,
    ],
    drums: 'k..hk.s.k..hk.s.k..hk.s.k..hs.s.k..hk.s.k..hk.s.k..hk.s.k..hs...',
  },

  // 2. OAKHAVEN & LIBERATED VILLAGES — Warm Medieval Flute & Plucked Lute (G Major Pastoral)
  town_village: {
    id: 'town_village',
    label: 'Oakhaven Hearth',
    bpm: 94,
    stepsPerBeat: 2,
    leadInst: 'flute',
    harmonyInst: 'lute',
    bassInst: 'strings',
    reverbSend: 0.42,
    gains: [0.068, 0.048, 0.052, 0.02],
    lead: [
      67, 0, 71, 74, 76, 0, 74, 71,
      72, 0, 71, 69, 67, 0, 64, 0,
      62, 0, 67, 69, 71, 0, 74, 71,
      69, 0, 0, 67, 69, 0, 0, 0,
      74, 0, 76, 79, 78, 0, 74, 71,
      72, 0, 74, 72, 71, 0, 67, 0,
      69, 0, 71, 72, 74, 0, 71, 69,
      67, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      55, 62, 67, 62, 55, 64, 67, 64,
      55, 60, 64, 60, 55, 59, 62, 59,
      50, 57, 62, 57, 55, 59, 62, 59,
      50, 57, 62, 66, 50, 57, 62, 0,
      55, 62, 67, 62, 54, 62, 66, 62,
      52, 60, 64, 60, 55, 59, 62, 59,
      57, 60, 64, 60, 50, 57, 62, 66,
      55, 59, 62, 67, 62, 59, 0, 0,
    ],
    bass: [
      43, 0, 0, 0, 47, 0, 0, 0,
      48, 0, 0, 0, 43, 0, 0, 0,
      38, 0, 0, 0, 43, 0, 0, 0,
      38, 0, 0, 0, 38, 0, 0, 0,
      43, 0, 0, 0, 42, 0, 0, 0,
      48, 0, 0, 0, 43, 0, 0, 0,
      45, 0, 0, 0, 38, 0, 0, 0,
      43, 0, 0, 0, 43, 0, 0, 0,
    ],
    drums: 'k...h.s.k...h.s.k...h.s.k...h.s.k...h.s.k...h.s.k...h.s.k...h...',
  },

  // 3. ORLANE (INFILTRATED BY THE REPTILE CULT) — Tense, Eerie Folk Mystery (E Dorian / Minor)
  town_orlane: {
    id: 'town_orlane',
    label: 'Whispers of Orlane',
    bpm: 72,
    stepsPerBeat: 2,
    leadInst: 'flute',
    harmonyInst: 'lute',
    bassInst: 'strings',
    reverbSend: 0.6,
    gains: [0.06, 0.044, 0.06, 0.012],
    lead: [
      64, 0, 0, 67, 66, 0, 64, 0,
      62, 0, 64, 0, 59, 0, 0, 0,
      60, 0, 62, 64, 67, 0, 66, 0,
      64, 0, 0, 0, 0, 0, 0, 0,
      71, 0, 0, 69, 67, 0, 66, 64,
      67, 0, 64, 0, 62, 0, 0, 0,
      60, 0, 59, 60, 62, 0, 59, 0,
      64, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      52, 59, 64, 59, 52, 59, 64, 59,
      50, 57, 62, 57, 47, 54, 59, 54,
      48, 55, 60, 55, 47, 54, 59, 54,
      52, 59, 64, 59, 52, 59, 0, 0,
      52, 59, 67, 59, 50, 57, 62, 57,
      48, 55, 60, 55, 50, 57, 62, 57,
      48, 55, 60, 55, 47, 54, 59, 54,
      52, 59, 64, 59, 0, 0, 0, 0,
    ],
    bass: [
      40, 0, 0, 0, 40, 0, 0, 0,
      38, 0, 0, 0, 35, 0, 0, 0,
      36, 0, 0, 0, 35, 0, 0, 0,
      40, 0, 0, 0, 40, 0, 0, 0,
      40, 0, 0, 0, 38, 0, 0, 0,
      36, 0, 0, 0, 38, 0, 0, 0,
      36, 0, 0, 0, 35, 0, 0, 0,
      40, 0, 0, 0, 0, 0, 0, 0,
    ],
    drums: 'k.......h.......k.......h.......k.......h.......k...............',
  },

  // 4. IRONFORD / BORDERLANDS KEEP / GUIDO'S FORT — Noble Frontier Brass & Lute (D Major)
  town_keep: {
    id: 'town_keep',
    label: 'Borderland Bastion',
    bpm: 102,
    stepsPerBeat: 2,
    leadInst: 'horn',
    harmonyInst: 'lute',
    bassInst: 'strings',
    reverbSend: 0.46,
    gains: [0.062, 0.044, 0.056, 0.026],
    lead: [
      62, 0, 66, 69, 74, 0, 74, 0,
      73, 0, 71, 69, 71, 0, 69, 0,
      67, 0, 69, 71, 69, 0, 66, 62,
      64, 0, 69, 0, 64, 0, 0, 0,
      69, 0, 74, 76, 78, 0, 74, 0,
      76, 0, 74, 73, 71, 0, 69, 0,
      67, 69, 71, 74, 73, 0, 69, 73,
      74, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      50, 57, 62, 57, 50, 57, 66, 57,
      57, 61, 64, 61, 55, 59, 62, 59,
      55, 59, 62, 59, 50, 57, 62, 57,
      57, 61, 64, 61, 57, 61, 64, 0,
      50, 57, 62, 57, 54, 62, 66, 62,
      55, 59, 62, 59, 57, 61, 64, 61,
      55, 59, 62, 59, 57, 61, 64, 61,
      50, 57, 62, 66, 62, 57, 0, 0,
    ],
    bass: [
      38, 0, 0, 0, 45, 0, 0, 0,
      45, 0, 0, 0, 43, 0, 0, 0,
      43, 0, 0, 0, 38, 0, 0, 0,
      45, 0, 0, 0, 45, 0, 0, 0,
      38, 0, 0, 0, 42, 0, 0, 0,
      43, 0, 0, 0, 45, 0, 0, 0,
      43, 0, 0, 0, 45, 0, 0, 0,
      38, 0, 0, 0, 38, 0, 0, 0,
    ],
    drums: 'k...s...k.k.s...k...s...k...s.s.k...s...k.k.s...k...s...k.k.s...',
  },

  // 5. SPECULARUM — Renaissance Court Lute, Flute & Chamber Strings (C Major / A Minor)
  town_city: {
    id: 'town_city',
    label: 'Specularum Court',
    bpm: 108,
    stepsPerBeat: 2,
    leadInst: 'flute',
    harmonyInst: 'lute',
    bassInst: 'strings',
    reverbSend: 0.44,
    gains: [0.064, 0.048, 0.052, 0.022],
    lead: [
      72, 74, 76, 72, 79, 0, 76, 74,
      72, 71, 69, 72, 71, 0, 67, 0,
      69, 71, 72, 76, 74, 0, 72, 71,
      69, 67, 64, 67, 69, 0, 0, 0,
      76, 77, 79, 76, 81, 0, 79, 76,
      74, 72, 71, 74, 72, 0, 69, 0,
      74, 76, 77, 74, 79, 76, 74, 71,
      72, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      60, 64, 67, 64, 60, 64, 67, 64,
      57, 60, 64, 60, 55, 59, 62, 59,
      57, 60, 64, 60, 55, 59, 62, 59,
      57, 60, 64, 60, 57, 60, 64, 0,
      60, 64, 67, 64, 57, 60, 64, 60,
      55, 59, 62, 59, 57, 60, 64, 60,
      53, 57, 60, 57, 55, 59, 62, 59,
      60, 64, 67, 64, 60, 0, 0, 0,
    ],
    bass: [
      48, 0, 0, 0, 43, 0, 0, 0,
      45, 0, 0, 0, 43, 0, 0, 0,
      45, 0, 0, 0, 43, 0, 0, 0,
      45, 0, 0, 0, 45, 0, 0, 0,
      48, 0, 0, 0, 45, 0, 0, 0,
      43, 0, 0, 0, 45, 0, 0, 0,
      41, 0, 0, 0, 43, 0, 0, 0,
      48, 0, 0, 0, 48, 0, 0, 0,
    ],
    drums: 'k.h.s.h.k.h.s.h.k.h.s.h.k.h.s.h.k.h.s.h.k.h.s.h.k.h.s.h.k.h.s...',
  },

  // 6. KOTA-HUTAN — Ethereal Elven Harp, Airy Flute & Crystal Chimes (F Lydian)
  town_elven: {
    id: 'town_elven',
    label: 'Starleaf Glade',
    bpm: 84,
    stepsPerBeat: 2,
    leadInst: 'flute',
    harmonyInst: 'lute',
    bassInst: 'strings',
    reverbSend: 0.62,
    gains: [0.062, 0.048, 0.048, 0],
    lead: [
      69, 0, 72, 76, 77, 0, 76, 72,
      71, 0, 72, 74, 72, 0, 69, 0,
      65, 0, 69, 71, 72, 0, 76, 74,
      72, 0, 0, 0, 69, 0, 0, 0,
      77, 0, 76, 72, 74, 0, 71, 69,
      72, 0, 71, 69, 67, 0, 65, 0,
      69, 0, 71, 72, 76, 0, 72, 71,
      69, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      53, 60, 65, 69, 65, 60, 65, 69,
      55, 59, 62, 67, 62, 59, 62, 67,
      53, 57, 60, 65, 60, 57, 60, 65,
      57, 60, 64, 69, 64, 60, 64, 0,
      53, 60, 65, 69, 55, 59, 62, 67,
      57, 60, 64, 69, 55, 59, 62, 67,
      53, 57, 60, 65, 55, 59, 62, 67,
      53, 60, 65, 69, 72, 0, 0, 0,
    ],
    bass: [
      41, 0, 0, 0, 41, 0, 0, 0,
      43, 0, 0, 0, 43, 0, 0, 0,
      41, 0, 0, 0, 41, 0, 0, 0,
      45, 0, 0, 0, 45, 0, 0, 0,
      41, 0, 0, 0, 43, 0, 0, 0,
      45, 0, 0, 0, 43, 0, 0, 0,
      41, 0, 0, 0, 43, 0, 0, 0,
      41, 0, 0, 0, 0, 0, 0, 0,
    ],
    drums: '................................................................',
  },

  // 7. DUNGEON CRYPT / RUINS — Haunting Cathedral Pipe Organ, Cello Drone & Stone Chimes (D Phrygian)
  dungeon_crypt: {
    id: 'dungeon_crypt',
    label: 'Halls of the Restless Dead',
    bpm: 60,
    stepsPerBeat: 2,
    leadInst: 'bell',
    harmonyInst: 'organ',
    bassInst: 'strings',
    reverbSend: 0.72,
    gains: [0.044, 0.052, 0.068, 0.015],
    lead: [
      62, 0, 0, 0, 63, 0, 0, 0,
      62, 0, 0, 0, 0, 0, 57, 0,
      58, 0, 0, 0, 62, 0, 0, 0,
      60, 0, 0, 0, 0, 0, 0, 0,
      69, 0, 0, 0, 67, 0, 0, 0,
      63, 0, 0, 0, 62, 0, 0, 0,
      58, 0, 0, 0, 57, 0, 0, 0,
      62, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      50, 0, 0, 0, 51, 0, 0, 0,
      50, 0, 0, 0, 45, 0, 0, 0,
      46, 0, 0, 0, 50, 0, 0, 0,
      48, 0, 0, 0, 45, 0, 0, 0,
      53, 0, 0, 0, 55, 0, 0, 0,
      51, 0, 0, 0, 50, 0, 0, 0,
      46, 0, 0, 0, 45, 0, 0, 0,
      50, 0, 0, 0, 0, 0, 0, 0,
    ],
    bass: [
      38, 0, 0, 0, 0, 0, 0, 0,
      38, 0, 0, 0, 0, 0, 0, 0,
      34, 0, 0, 0, 0, 0, 0, 0,
      36, 0, 0, 0, 33, 0, 0, 0,
      38, 0, 0, 0, 0, 0, 0, 0,
      39, 0, 0, 0, 38, 0, 0, 0,
      34, 0, 0, 0, 33, 0, 0, 0,
      38, 0, 0, 0, 0, 0, 0, 0,
    ],
    drums: 'k...............k...............k...............k...............',
  },

  // 8. DUNGEON CAVERN / UNDERDARK — Echoing Plucked Harp, Dark Cello Swells & Cavern Pulse (A Minor)
  dungeon_cavern: {
    id: 'dungeon_cavern',
    label: 'Deep Beneath the Stone',
    bpm: 66,
    stepsPerBeat: 2,
    leadInst: 'lute',
    harmonyInst: 'strings',
    bassInst: 'organ',
    reverbSend: 0.7,
    gains: [0.048, 0.05, 0.062, 0.016],
    lead: [
      57, 0, 60, 0, 64, 0, 0, 60,
      59, 0, 0, 57, 52, 0, 0, 0,
      57, 0, 60, 0, 67, 0, 64, 0,
      62, 0, 0, 0, 0, 0, 0, 0,
      69, 0, 0, 64, 65, 0, 64, 60,
      59, 0, 60, 59, 57, 0, 0, 0,
      55, 0, 57, 0, 59, 0, 52, 0,
      57, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      45, 0, 0, 0, 48, 0, 0, 0,
      47, 0, 0, 0, 40, 0, 0, 0,
      45, 0, 0, 0, 48, 0, 0, 0,
      50, 0, 0, 0, 47, 0, 0, 0,
      45, 0, 0, 0, 41, 0, 0, 0,
      47, 0, 0, 0, 45, 0, 0, 0,
      43, 0, 0, 0, 40, 0, 0, 0,
      45, 0, 0, 0, 0, 0, 0, 0,
    ],
    bass: [
      33, 0, 0, 0, 0, 0, 0, 0,
      35, 0, 0, 0, 33, 0, 0, 0,
      33, 0, 0, 0, 36, 0, 0, 0,
      38, 0, 0, 0, 35, 0, 0, 0,
      33, 0, 0, 0, 36, 0, 0, 0,
      35, 0, 0, 0, 33, 0, 0, 0,
      31, 0, 0, 0, 33, 0, 0, 0,
      33, 0, 0, 0, 0, 0, 0, 0,
    ],
    drums: 'k...............k.......k.......k...............k...............',
  },

  // 9. ELDRITCH / LOST CITY / NAGA SANCTUM / CASTLE AMBER — Haunting Choir Organ & Spectral Chimes (C# Phrygian)
  dungeon_eldritch: {
    id: 'dungeon_eldritch',
    label: 'Sanctum of Forgotten Gods',
    bpm: 62,
    stepsPerBeat: 2,
    leadInst: 'bell',
    harmonyInst: 'organ',
    bassInst: 'organ',
    reverbSend: 0.76,
    gains: [0.046, 0.056, 0.064, 0.016],
    lead: [
      61, 0, 0, 62, 67, 0, 0, 0,
      64, 0, 0, 62, 61, 0, 0, 0,
      68, 0, 0, 67, 62, 0, 0, 0,
      61, 0, 0, 0, 0, 0, 0, 0,
      73, 0, 0, 74, 70, 0, 0, 0,
      68, 0, 0, 67, 64, 0, 0, 0,
      62, 0, 0, 61, 56, 0, 0, 0,
      61, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      49, 0, 0, 0, 50, 0, 0, 0,
      52, 0, 0, 0, 49, 0, 0, 0,
      56, 0, 0, 0, 55, 0, 0, 0,
      49, 0, 0, 0, 44, 0, 0, 0,
      50, 0, 0, 0, 55, 0, 0, 0,
      56, 0, 0, 0, 52, 0, 0, 0,
      50, 0, 0, 0, 44, 0, 0, 0,
      49, 0, 0, 0, 0, 0, 0, 0,
    ],
    bass: [
      37, 0, 0, 0, 0, 0, 0, 0,
      38, 0, 0, 0, 37, 0, 0, 0,
      43, 0, 0, 0, 38, 0, 0, 0,
      37, 0, 0, 0, 32, 0, 0, 0,
      37, 0, 0, 0, 0, 0, 0, 0,
      38, 0, 0, 0, 40, 0, 0, 0,
      38, 0, 0, 0, 32, 0, 0, 0,
      37, 0, 0, 0, 0, 0, 0, 0,
    ],
    drums: 'k...............t...............k...............t...............',
  },

  // 10. TACTICAL COMBAT — Driving Orchestral Strings, Heroic Brass & War Timpani (D Minor)
  combat: {
    id: 'combat',
    label: 'Steel & Sorcery',
    bpm: 130,
    stepsPerBeat: 2,
    leadInst: 'horn',
    harmonyInst: 'strings',
    bassInst: 'strings',
    reverbSend: 0.42,
    gains: [0.068, 0.048, 0.066, 0.042],
    lead: [
      62, 0, 62, 65, 69, 0, 67, 65,
      64, 0, 67, 64, 62, 0, 57, 0,
      62, 0, 65, 69, 70, 0, 69, 67,
      69, 0, 0, 0, 69, 0, 0, 0,
      74, 0, 74, 72, 70, 0, 69, 67,
      69, 0, 65, 69, 67, 0, 64, 0,
      65, 64, 62, 65, 64, 0, 61, 64,
      62, 0, 0, 0, 0, 0, 0, 0,
    ],
    harmony: [
      50, 57, 50, 57, 53, 57, 53, 57,
      52, 57, 52, 57, 50, 57, 50, 57,
      50, 57, 53, 57, 55, 58, 55, 58,
      57, 61, 57, 61, 57, 61, 57, 61,
      50, 57, 53, 57, 55, 58, 55, 58,
      53, 57, 53, 57, 52, 55, 52, 55,
      50, 53, 50, 53, 52, 57, 52, 57,
      50, 57, 50, 57, 50, 57, 50, 57,
    ],
    bass: [
      38, 0, 38, 0, 41, 0, 41, 0,
      40, 0, 40, 0, 38, 0, 33, 0,
      38, 0, 41, 0, 43, 0, 43, 0,
      45, 0, 45, 0, 45, 0, 40, 0,
      38, 0, 38, 0, 43, 0, 43, 0,
      41, 0, 41, 0, 40, 0, 40, 0,
      38, 0, 38, 0, 45, 0, 45, 0,
      38, 0, 38, 0, 38, 0, 0, 0,
    ],
    drums: 't.k.s.k.t.k.s.k.t.k.s.k.t.s.s.k.t.k.s.k.t.k.s.k.t.k.s.k.t.t.s.k.',
  },
};

export class FantasyMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryBus: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private currentTrack: MusicTrackId | null = null;
  private desiredTrack: MusicTrackId = 'title';
  private titleActive = true;
  private stepIdx = 0;
  private nextNoteTime = 0;
  private timerId: number | null = null;
  private unlocked = false;
  public muted = false;
  public volume = 0.7;

  constructor() {
    try {
      const saved = localStorage.getItem(BGM_MUTE_KEY);
      if (saved === '1') this.muted = true;
      const savedVol = localStorage.getItem(BGM_VOL_KEY);
      if (savedVol !== null) {
        const parsed = Number(savedVol);
        if (Number.isFinite(parsed)) this.volume = Math.max(0, Math.min(1, parsed));
      }
    } catch {
      // Ignore storage access errors
    }

    if (typeof window !== 'undefined') {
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
  }

  public getCurrentTrackLabel(): string {
    return TRACKS[this.desiredTrack]?.label ?? 'Silent';
  }

  public setTitleScreenActive(active: boolean, state?: CampaignState): void {
    this.titleActive = active;
    if (active) {
      this.applyDesiredTrack('title');
    } else if (state) {
      this.syncToGameState(state);
    }
  }

  private getTargetGain(): number {
    return this.muted || this.volume <= 0 ? 0.0001 : Math.max(0.0001, 0.92 * this.volume);
  }

  public setVolume(v: number): number {
    const clamped = Math.max(0, Math.min(1, Math.round(v * 100) / 100));
    this.volume = clamped;
    try {
      localStorage.setItem(BGM_VOL_KEY, String(clamped));
    } catch {
      // Ignore
    }
    if (clamped <= 0) {
      if (!this.muted) {
        this.muted = true;
        try {
          localStorage.setItem(BGM_MUTE_KEY, '1');
        } catch {
          // Ignore
        }
        this.stopScheduler();
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
      }
    } else {
      if (this.muted) {
        this.muted = false;
        try {
          localStorage.setItem(BGM_MUTE_KEY, '0');
        } catch {
          // Ignore
        }
        this.unlocked = true;
        this.ensureStarted();
      } else if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.getTargetGain(), this.ctx.currentTime, 0.05);
      }
    }
    return this.volume;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(BGM_MUTE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignore
    }
    if (this.muted) {
      this.stopScheduler();
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.06);
      }
    } else {
      this.unlocked = true;
      this.ensureStarted();
    }
    return this.muted;
  }

  public syncToGameState(state: CampaignState): void {
    if (this.titleActive) {
      this.applyDesiredTrack('title');
      return;
    }
    const nextTrack = this.resolveTrackForState(state);
    this.applyDesiredTrack(nextTrack);
  }

  private applyDesiredTrack(nextTrack: MusicTrackId): void {
    if (nextTrack === this.desiredTrack && this.currentTrack === nextTrack) return;
    this.desiredTrack = nextTrack;
    if (this.muted || !this.unlocked) return;
    if (this.currentTrack !== nextTrack) {
      this.switchTrack(nextTrack);
    }
  }

  private resolveTrackForState(state: CampaignState): MusicTrackId {
    if (state.world.currentLocation.kind === 'overworld') {
      return 'overworld';
    }
    if (state.world.currentLocation.kind === 'town') {
      const town = getCurrentTown(state);
      if (town?.id === 'orlane') {
        const nagaDefeated =
          state.world.dungeons.reptile_god_cult?.bossDefeated ||
          state.world.quests.quest_n1_reptile_god?.status === 'claimed' ||
          state.world.quests.quest_n1_reptile_god?.status === 'completed';
        return nagaDefeated ? 'town_village' : 'town_orlane';
      }
      if (town?.style === 'elven') return 'town_elven';
      if (town?.style === 'city') return 'town_city';
      if (town?.style === 'keep') return 'town_keep';
      return 'town_village';
    }
    if (state.combat.active) {
      return 'combat';
    }
    const loc = state.world.currentLocation;
    if (loc.depth === 0) {
      return 'overworld';
    }
    const dungeon = getCurrentDungeon(state);
    const theme = dungeon?.theme;
    if (dungeon?.id === 'reptile_god_cult' || dungeon?.id === 'castle_amber' || dungeon?.id === 'forbidden_city') {
      return 'dungeon_eldritch';
    }
    if (theme === 'journey_rock') {
      return loc.depth >= 5 || loc.depth === 3 ? 'dungeon_eldritch' : 'dungeon_cavern';
    }
    if (theme === 'castle_caldwell') {
      return loc.depth === 2 || loc.depth >= 5 ? 'dungeon_eldritch' : loc.depth === 3 ? 'dungeon_cavern' : 'dungeon_crypt';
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

      // Warm master chain: Dry + Algorithmic Stereo Hall Reverb -> Warm Lowpass -> Soft Compressor -> Destination
      const masterFilter = this.ctx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.setValueAtTime(6800, this.ctx.currentTime);

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, this.ctx.currentTime);
      comp.ratio.setValueAtTime(3.2, this.ctx.currentTime);
      comp.attack.setValueAtTime(0.015, this.ctx.currentTime);
      comp.release.setValueAtTime(0.18, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.getTargetGain(), this.ctx.currentTime);

      this.dryBus = this.ctx.createGain();
      this.dryBus.gain.setValueAtTime(0.82, this.ctx.currentTime);

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.buildHallReverbImpulse(this.ctx, 2.35, 2.8);

      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.setValueAtTime(0.45, this.ctx.currentTime);

      this.dryBus.connect(this.masterGain);
      this.reverbNode.connect(this.reverbGain);
      this.reverbGain.connect(this.masterGain);
      this.masterGain.connect(masterFilter);
      masterFilter.connect(comp);
      comp.connect(this.ctx.destination);

      // Soft pink-tinted noise buffer for breathy flute chiff & bodhrán brushes
      const len = Math.floor(this.ctx.sampleRate * 0.25);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.95 * b2 + w * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.14) * 1.4));
      }
      this.noiseBuffer = buf;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Generates a warm stereo cathedral/wooden-hall reverb impulse response (no external IR files needed). */
  private buildHallReverbImpulse(ctx: AudioContext, seconds: number, decay: number): AudioBuffer {
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const channelData = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay) * (i < rate * 0.015 ? i / (rate * 0.015) : 1);
        const white = Math.random() * 2 - 1;
        // One-pole lowpass damping makes the hall reflections warm and woody
        lp = lp * 0.72 + white * 0.28;
        channelData[i] = lp * env * 0.55;
      }
    }
    return impulse;
  }

  private ensureStarted(): void {
    const ctx = this.getCtx();
    if (!ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(this.getTargetGain(), ctx.currentTime, 0.12);
    if (this.currentTrack !== this.desiredTrack || this.timerId === null) {
      this.switchTrack(this.desiredTrack);
    }
  }

  private switchTrack(trackId: MusicTrackId): void {
    const ctx = this.getCtx();
    if (!ctx || !this.masterGain || !this.reverbGain) return;
    this.currentTrack = trackId;
    this.stepIdx = 0;
    this.nextNoteTime = ctx.currentTime + 0.1;
    const track = TRACKS[trackId];
    this.reverbGain.gain.setTargetAtTime(track.reverbSend, ctx.currentTime, 0.25);
    const target = this.getTargetGain();
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, target * 0.24), ctx.currentTime, 0.06);
    this.masterGain.gain.setTargetAtTime(target, ctx.currentTime + 0.14, 0.14);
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
    const lookahead = 0.16;

    if (this.nextNoteTime < this.ctx.currentTime - 0.5) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      this.scheduleStep(track, this.stepIdx, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.stepIdx = (this.stepIdx + 1) % track.lead.length;
    }
  }

  private countSustainSteps(arr: number[], idx: number, maxExtra = 3): number {
    let extra = 0;
    for (let k = 1; k <= maxExtra; k++) {
      if ((arr[(idx + k) % arr.length] ?? 0) === 0) extra++;
      else break;
    }
    return 1 + extra * 0.88;
  }

  private scheduleStep(track: TrackDef, idx: number, time: number, stepDur: number): void {
    const [leadGain, harmGain, bassGain, drumGain] = track.gains;
    const leadNote = track.lead[idx] ?? 0;
    const harmNote = track.harmony[idx] ?? 0;
    const bassNote = track.bass[idx] ?? 0;
    const drumCh = track.drums[idx % track.drums.length] ?? '.';

    if (leadNote > 0) {
      const dur = stepDur * this.countSustainSteps(track.lead, idx, 3);
      this.playVoice(track.leadInst, midiToFreq(leadNote), time, dur, leadGain, 0.12);
    }
    if (harmNote > 0) {
      const maxHold = track.harmonyInst === 'lute' ? 2 : 3;
      const dur = stepDur * this.countSustainSteps(track.harmony, idx, maxHold);
      this.playVoice(track.harmonyInst, midiToFreq(harmNote), time, dur, harmGain, -0.18);
    }
    if (bassNote > 0) {
      const dur = stepDur * this.countSustainSteps(track.bass, idx, 5);
      this.playVoice(track.bassInst, midiToFreq(bassNote), time, dur, bassGain, 0);
    }
    if (drumCh !== '.' && drumGain > 0) {
      this.playFrameDrum(drumCh, time, drumGain);
    }
  }

  private routeNode(node: AudioNode, panValue = 0): void {
    if (!this.ctx || !this.dryBus || !this.reverbNode) return;
    if (typeof this.ctx.createStereoPanner === 'function' && panValue !== 0) {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(panValue, this.ctx.currentTime);
      node.connect(panner);
      panner.connect(this.dryBus);
      panner.connect(this.reverbNode);
    } else {
      node.connect(this.dryBus);
      node.connect(this.reverbNode);
    }
  }

  private playVoice(
    inst: VoiceInstrument,
    freq: number,
    time: number,
    duration: number,
    peakGain: number,
    pan: number
  ): void {
    switch (inst) {
      case 'lute':
        this.playLute(freq, time, duration, peakGain, pan);
        break;
      case 'flute':
        this.playFlute(freq, time, duration, peakGain, pan);
        break;
      case 'horn':
        this.playHorn(freq, time, duration, peakGain, pan);
        break;
      case 'strings':
        this.playStrings(freq, time, duration, peakGain, pan);
        break;
      case 'organ':
        this.playOrganPad(freq, time, duration, peakGain, pan);
        break;
      case 'bell':
        this.playBellChime(freq, time, Math.max(1.2, duration * 1.4), peakGain, pan);
        break;
    }
  }

  /** Warm medieval plucked lute / Celtic harp (filtered harmonic string pluck). */
  private playLute(freq: number, time: number, duration: number, peakGain: number, pan: number): void {
    if (!this.ctx) return;
    const ring = Math.max(0.45, Math.min(2.1, duration * 1.35));

    const bodyOsc = this.ctx.createOscillator();
    bodyOsc.type = 'triangle';
    bodyOsc.frequency.setValueAtTime(freq, time);

    const pluckOsc = this.ctx.createOscillator();
    pluckOsc.type = 'sawtooth';
    pluckOsc.frequency.setValueAtTime(freq, time);

    const pluckMix = this.ctx.createGain();
    pluckMix.gain.setValueAtTime(0.42, time);
    pluckMix.gain.exponentialRampToValueAtTime(0.05, time + 0.14);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.4, time);
    filter.frequency.setValueAtTime(Math.min(4200, freq * 6.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.8), time + ring * 0.65);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + 0.008);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.32, time + ring * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, time + ring);

    bodyOsc.connect(filter);
    pluckOsc.connect(pluckMix);
    pluckMix.connect(filter);
    filter.connect(env);
    this.routeNode(env, pan);

    bodyOsc.start(time);
    pluckOsc.start(time);
    bodyOsc.stop(time + ring + 0.04);
    pluckOsc.stop(time + ring + 0.04);
  }

  /** Expressive wooden medieval flute / recorder with breath chiff & gentle vibrato. */
  private playFlute(freq: number, time: number, duration: number, peakGain: number, pan: number): void {
    if (!this.ctx) return;
    const dur = Math.max(0.24, duration);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, time);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.16, time);

    // Expressive vibrato blooms gently on sustained notes
    if (dur > 0.36) {
      const vib = this.ctx.createOscillator();
      vib.frequency.setValueAtTime(5.1, time);
      const vibDepth = this.ctx.createGain();
      vibDepth.gain.setValueAtTime(0.001, time);
      vibDepth.gain.linearRampToValueAtTime(freq * 0.0085, time + Math.min(0.28, dur * 0.45));
      vib.connect(vibDepth);
      vibDepth.connect(osc1.frequency);
      vib.start(time);
      vib.stop(time + dur + 0.05);
    }

    const env = this.ctx.createGain();
    const atk = Math.min(0.08, dur * 0.25);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + atk);
    env.gain.setTargetAtTime(peakGain * 0.78, time + atk, 0.14);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.06);

    osc1.connect(env);
    osc2.connect(harmGain);
    harmGain.connect(env);
    this.routeNode(env, pan);

    // Delicate wooden breath chiff at note attack
    if (this.noiseBuffer) {
      const chiff = this.ctx.createBufferSource();
      chiff.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(3400, freq * 2.2), time);
      bp.Q.setValueAtTime(3.2, time);
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(peakGain * 0.18, time);
      cg.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);
      chiff.connect(bp);
      bp.connect(cg);
      this.routeNode(cg, pan);
      chiff.start(time);
      chiff.stop(time + 0.08);
    }

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.08);
    osc2.stop(time + dur + 0.08);
  }

  /** Warm heroic French Horn / Medieval Brass with dynamic bell bloom. */
  private playHorn(freq: number, time: number, duration: number, peakGain: number, pan: number): void {
    if (!this.ctx) return;
    const dur = Math.max(0.28, duration);

    const oscA = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, time);

    const oscB = this.ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq * 1.0025, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(1.1, time);
    filter.frequency.setValueAtTime(Math.max(320, freq * 1.3), time);
    filter.frequency.linearRampToValueAtTime(Math.min(2200, freq * 3.6), time + Math.min(0.14, dur * 0.35));
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.8), time + dur);

    const env = this.ctx.createGain();
    const atk = Math.min(0.09, dur * 0.25);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + atk);
    env.gain.setTargetAtTime(peakGain * 0.72, time + atk, 0.2);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.09);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(env);
    this.routeNode(env, pan);

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.12);
    oscB.stop(time + dur + 0.12);
  }

  /** Lush bowed cello & orchestral string ensemble (3 subtly detuned warm saws). */
  private playStrings(freq: number, time: number, duration: number, peakGain: number, pan: number): void {
    if (!this.ctx) return;
    const dur = Math.max(0.32, duration);
    const detunes = [-7, 0, 7];

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.setValueAtTime(0.7, time);
    filter.frequency.setValueAtTime(Math.min(1750, Math.max(460, freq * 3.4)), time);

    const env = this.ctx.createGain();
    const atk = Math.min(0.16, dur * 0.32);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain * 0.55, time + atk);
    env.gain.setTargetAtTime(peakGain * 0.44, time + atk, 0.25);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.16);

    filter.connect(env);
    this.routeNode(env, pan);

    for (const cents of detunes) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(cents, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.2);
    }
  }

  /** Haunting dark dungeon pipe-organ & subterranean choir drone pad. */
  private playOrganPad(freq: number, time: number, duration: number, peakGain: number, pan: number): void {
    if (!this.ctx) return;
    const dur = Math.max(0.7, duration * 1.15);

    const oscFund = this.ctx.createOscillator();
    oscFund.type = 'triangle';
    oscFund.frequency.setValueAtTime(freq, time);

    const oscOct = this.ctx.createOscillator();
    oscOct.type = 'sine';
    oscOct.frequency.setValueAtTime(freq * 2, time);

    const oscFifth = this.ctx.createOscillator();
    oscFifth.type = 'sine';
    oscFifth.frequency.setValueAtTime(freq * 1.498, time);

    const octG = this.ctx.createGain();
    octG.gain.setValueAtTime(0.28, time);
    const fifthG = this.ctx.createGain();
    fifthG.gain.setValueAtTime(0.12, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(1100, freq * 3.2), time);

    const env = this.ctx.createGain();
    const atk = Math.min(0.32, dur * 0.32);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(peakGain, time + atk);
    env.gain.setTargetAtTime(peakGain * 0.72, time + atk, 0.4);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.28);

    oscFund.connect(filter);
    oscOct.connect(octG);
    octG.connect(filter);
    oscFifth.connect(fifthG);
    fifthG.connect(filter);
    filter.connect(env);
    this.routeNode(env, pan);

    oscFund.start(time);
    oscOct.start(time);
    oscFifth.start(time);
    oscFund.stop(time + dur + 0.34);
    oscOct.stop(time + dur + 0.34);
    oscFifth.stop(time + dur + 0.34);
  }

  /** Distant resonant stone bell / dungeon chime harmonics for atmospheric crypts & sanctums. */
  private playBellChime(freq: number, time: number, duration: number, peakGain: number, pan: number): void {
    if (!this.ctx) return;
    const partials: Array<[number, number, number]> = [
      [1, 1.0, duration],
      [2.0, 0.34, duration * 0.65],
      [2.76, 0.16, duration * 0.4],
    ];
    for (const [ratio, relGain, pDur] of partials) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * ratio, time);
      const env = this.ctx.createGain();
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peakGain * relGain, time + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, time + pDur);
      osc.connect(env);
      this.routeNode(env, pan);
      osc.start(time);
      osc.stop(time + pDur + 0.04);
    }
  }

  /** Medieval bodhrán frame drum, wooden rim tap, soft leather brush & orchestral war timpani. */
  private playFrameDrum(ch: string, time: number, peakGain: number): void {
    if (!this.ctx) return;
    if (ch === 'k' || ch === 't') {
      const isTimpani = ch === 't';
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(isTimpani ? 98 : 88, time);
      osc.frequency.exponentialRampToValueAtTime(isTimpani ? 46 : 48, time + (isTimpani ? 0.24 : 0.13));

      const env = this.ctx.createGain();
      const dur = isTimpani ? 0.36 : 0.18;
      env.gain.setValueAtTime(0.0001, time);
      env.gain.linearRampToValueAtTime(peakGain * (isTimpani ? 2.1 : 1.55), time + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
      osc.connect(env);
      this.routeNode(env, isTimpani ? -0.15 : 0);
      osc.start(time);
      osc.stop(time + dur + 0.03);
      return;
    }

    if (!this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(ch === 'h' ? 2400 : 620, time);
    filter.Q.setValueAtTime(ch === 'h' ? 1.4 : 2.6, time);

    const env = this.ctx.createGain();
    const dur = ch === 'h' ? 0.055 : 0.095;
    env.gain.setValueAtTime(ch === 'h' ? peakGain * 0.42 : peakGain * 0.85, time);
    env.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(env);
    this.routeNode(env, ch === 'h' ? 0.2 : -0.1);
    src.start(time);
    src.stop(time + dur + 0.02);
  }
}

export const music = new FantasyMusicEngine();
