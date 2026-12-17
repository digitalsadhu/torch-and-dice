export type CelestialId = 'solar_zenith' | 'silver_moon' | 'blood_eclipse' | 'ley_convergence';

export interface CelestialAlignment {
  id: CelestialId;
  icon: string;
  label: string;
  shortLabel: string;
  color: string;
  effectText: string;
  fireDmgMult?: number;
  turnUndeadBonus?: number;
  healBonus?: number;
  xpBonusMult?: number;
}

export const CELESTIAL_ALIGNMENTS: Record<CelestialId, CelestialAlignment> = {
  solar_zenith: {
    id: 'solar_zenith',
    icon: '☀️',
    label: 'Solar Zenith',
    shortLabel: 'SOLAR ZENITH',
    color: '#ffd859',
    effectText: 'Fireball deals +25% damage & Cleric Turn Undead gains +2!',
    fireDmgMult: 1.25,
    turnUndeadBonus: 2,
  },
  silver_moon: {
    id: 'silver_moon',
    icon: '🌕',
    label: 'Full Silver Moon',
    shortLabel: 'SILVER MOON',
    color: '#9ee7ff',
    effectText: 'Arcane blasts surge (+15% spell dmg) & Light spells glow bright!',
    fireDmgMult: 1.15,
  },
  ley_convergence: {
    id: 'ley_convergence',
    icon: '✨',
    label: 'Ley-Line Convergence',
    shortLabel: 'LEY SURGE',
    color: '#c9a6ff',
    effectText: 'Cure Light Wounds restores +2 extra HP & resting restores morale!',
    healBonus: 2,
  },
  blood_eclipse: {
    id: 'blood_eclipse',
    icon: '🩸',
    label: 'Blood Eclipse',
    shortLabel: 'BLOOD ECLIPSE',
    color: '#ff7070',
    effectText: 'Dark skies stir monsters — slain foes yield +25% bonus XP!',
    xpBonusMult: 1.25,
  },
};

/** Deterministic Mystara celestial calendar — roughly 1 special alignment every 7–10 days. */
export function getCelestialAlignment(day: number): CelestialAlignment | null {
  if (day <= 1) return null;
  if (day % 28 === 0) return CELESTIAL_ALIGNMENTS.solar_zenith;
  if (day % 31 === 0) return CELESTIAL_ALIGNMENTS.blood_eclipse;
  if (day % 19 === 0) return CELESTIAL_ALIGNMENTS.ley_convergence;
  if (day % 14 === 0) return CELESTIAL_ALIGNMENTS.silver_moon;
  return null;
}

export interface SentientBladeProfile {
  match: string;
  ego: number;
  alignment: 'Lawful' | 'Neutral' | 'Chaotic';
  voiceName: string;
  critLines: string[];
  secretLines: string[];
  bossLines: string[];
}

export const SENTIENT_BLADES: SentientBladeProfile[] = [
  {
    match: 'dawnkeeper',
    ego: 9,
    alignment: 'Lawful',
    voiceName: 'Dawnkeeper [Ego 9 · Lawful]',
    critLines: [
      '"By the Dawn — strike true and show no mercy to shadow!"',
      '"Feel the sun’s edge cleave through foul bone!"',
    ],
    secretLines: [
      '"Hold, bearer — my pommel warms. Hidden masonry lies nearby on this floor!"',
    ],
    bossLines: [
      '"Another tyrant cast into the dark! The Dawn remembers your arm."',
    ],
  },
  {
    match: 'whisperfang',
    ego: 8,
    alignment: 'Neutral',
    voiceName: 'Whisperfang [Ego 8 · Neutral]',
    critLines: [
      '"Quiet, quick, and right between the ribs... lovely."',
      '"They never even heard us breathe."',
    ],
    secretLines: [
      '"Psst — hollow stone ahead. Check the walls before you miss the real hoard."',
    ],
    bossLines: [
      '"Big prey falls just as softly as small prey. Now check their pockets."',
    ],
  },
  {
    match: 'wyrmsong',
    ego: 10,
    alignment: 'Chaotic',
    voiceName: 'Wyrmsong [Ego 10 · Chaotic]',
    critLines: [
      '"YES!! Sing, steel! Let the whole dungeon hear us coming!"',
      '"More! Bigger foes! Bring me a dragon next!"',
    ],
    secretLines: [
      '"Hidden door nearby — kick it down! Cowards hide behind false walls!"',
    ],
    bossLines: [
      '"GLORIOUS!! Carve a notch into my crossguard and press deeper!"',
    ],
  },
];

export function matchSentientBlade(weaponDisplayName?: string): SentientBladeProfile | null {
  if (!weaponDisplayName) return null;
  const low = weaponDisplayName.toLowerCase();
  for (const prof of SENTIENT_BLADES) {
    if (low.includes(prof.match)) return prof;
  }
  return null;
}

export function getSentientBladeWhisper(
  weaponDisplayName: string | undefined,
  event: 'crit' | 'secret' | 'boss'
): string | null {
  const prof = matchSentientBlade(weaponDisplayName);
  if (!prof) return null;
  const pool = event === 'crit' ? prof.critLines : event === 'secret' ? prof.secretLines : prof.bossLines;
  const line = pool[Math.floor(Math.random() * pool.length)];
  return `✦ ${prof.voiceName} whispers: ${line}`;
}
