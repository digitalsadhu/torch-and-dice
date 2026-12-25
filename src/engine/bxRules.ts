import {
  AbilityScores,
  ArmorDef,
  CampaignState,
  CartTier,
  CoinDenom,
  ExpeditionCartState,
  HeroClass,
  HirelingRole,
  InventoryItem,
  ItemTrait,
  MonsterEntity,
  MonsterFaction,
  MonsterKind,
  PartyMember,
  SavingThrows,
  SpellDef,
  SpellId,
  TreasureHaul,
  WeaponDef,
} from './types';
import { rollDie, SeededRng } from './rng';

/** Authentic 1981 B/X Ability Modifier Table */
export function abilityMod(score: number): number {
  if (score <= 3) return -3;
  if (score <= 5) return -2;
  if (score <= 8) return -1;
  if (score <= 12) return 0;
  if (score <= 15) return 1;
  if (score <= 17) return 2;
  return 3;
}

export function formatMod(mod: number): string {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export interface ClassMeta {
  id: HeroClass;
  label: string;
  shortLabel: string;
  hitDie: number;
  primeReq: keyof AbilityScores;
  xpTable: number[];
  titles: string[];
  canUseShield: boolean;
  hasInfravision: boolean;
  spellSchool: 'none' | 'arcane' | 'divine';
  signatureSummary: string;
}

export const ALL_HERO_CLASSES: HeroClass[] = [
  'fighter',
  'cleric',
  'thief',
  'magic-user',
  'dwarf',
  'elf',
  'halfling',
];

export const MAX_HERO_LEVEL = 18;

export const CLASS_META: Record<HeroClass, ClassMeta> = {
  fighter: {
    id: 'fighter',
    label: 'Fighter',
    shortLabel: 'FTR',
    hitDie: 8,
    primeReq: 'str',
    xpTable: [0, 0, 2000, 4000, 8000, 16000, 32000, 64000, 120000, 240000, 360000, 480000, 600000, 720000, 840000, 960000, 1080000, 1200000, 1320000],
    titles: ['', 'Veteran', 'Warrior', 'Swordmaster', 'Hero', 'Swashbuckler', 'Myrmidon', 'Champion', 'Superhero', 'Lord', 'High Lord', 'Warlord', 'Paladin-Lord', 'Grand Marshal', 'Banneret', 'Overlord', 'Master of Arms', 'Sovereign Blade', 'Immortal Champion'],
    canUseShield: true,
    hasInfravision: false,
    spellSchool: 'none',
    signatureSummary: 'High HP & all weapons/armor; strongest frontline fighter.',
  },
  cleric: {
    id: 'cleric',
    label: 'Cleric',
    shortLabel: 'CLR',
    hitDie: 6,
    primeReq: 'wis',
    xpTable: [0, 0, 1500, 3000, 6000, 12000, 25000, 50000, 100000, 200000, 300000, 400000, 500000, 600000, 700000, 800000, 900000, 1000000, 1100000],
    titles: ['', 'Acolyte', 'Adept', 'Priest', 'Vicar', 'Curate', 'Elder', 'Bishop', 'Lama', 'Patriarch', 'High Patriarch', 'Arch-Prelate', 'Hierophant', 'Exarch', 'Cardinal', 'Prophet', 'Saint-Militant', 'Voice of Light', 'Chosen of Heaven'],
    canUseShield: true,
    hasInfravision: false,
    spellSchool: 'divine',
    signatureSummary: 'Blunt weapons, armor, Turn Undead & divine spells up to 9th circle.',
  },
  thief: {
    id: 'thief',
    label: 'Thief',
    shortLabel: 'THF',
    hitDie: 4,
    primeReq: 'dex',
    xpTable: [0, 0, 1200, 2400, 4800, 9600, 20000, 40000, 80000, 160000, 280000, 400000, 520000, 640000, 760000, 880000, 1000000, 1120000, 1240000],
    titles: ['', 'Apprentice', 'Footpad', 'Robber', 'Burglar', 'Cutpurse', 'Sharper', 'Pilferer', 'Thief', 'Master Thief', 'Shadowlord', 'Guildmaster', 'Nightblade', 'Phantom', 'Grandmaster', 'Veil-Walker', 'Prince of Thieves', 'Eclipse', 'Unseen Legend'],
    canUseShield: false,
    hasInfravision: false,
    spellSchool: 'none',
    signatureSummary: 'Open Locks, Find Traps, Nimble Step (5 MV) & up to x5 Backstab.',
  },
  'magic-user': {
    id: 'magic-user',
    label: 'Magic-User',
    shortLabel: 'M-U',
    hitDie: 4,
    primeReq: 'int',
    xpTable: [0, 0, 2500, 5000, 10000, 20000, 40000, 80000, 150000, 300000, 450000, 600000, 750000, 900000, 1050000, 1200000, 1350000, 1500000, 1650000],
    titles: ['', 'Medium', 'Seer', 'Conjurer', 'Magician', 'Enchanter', 'Warlock', 'Sorcerer', 'Necromancer', 'Wizard', 'Archmage', 'Magus', 'High Magus', 'Sage-Lord', 'Grand Sorcerer', 'Astral Master', 'Spell-Weave Lord', 'Prime Archmage', 'Master of the Ninth Circle'],
    canUseShield: false,
    hasInfravision: false,
    spellSchool: 'arcane',
    signatureSummary: 'Vancian arcane spells up to 9th circle: Fireball, Disintegrate, Time Stop & Meteor Swarm.',
  },
  dwarf: {
    id: 'dwarf',
    label: 'Dwarf',
    shortLabel: 'DWF',
    hitDie: 8,
    primeReq: 'str',
    xpTable: [0, 0, 2200, 4400, 8800, 17000, 35000, 70000, 140000, 270000, 400000, 530000, 660000, 790000, 920000, 1050000, 1180000, 1310000, 1440000],
    titles: ['', 'Dwarf Veteran', 'Dwarf Warrior', 'Swordmaster', 'Dwarf Hero', 'Kinsman', 'Dwarf Lord', 'Thane', 'High Thane', 'Rune-Lord', 'Mountain King', 'Iron-Crown', 'Deep-Delver Lord', 'Hammer-Saint', 'Anvil-King', 'Stone-Warden', 'Earth-Shaker', 'Ancestral King', 'Immortal Thane'],
    canUseShield: true,
    hasInfravision: true,
    spellSchool: 'none',
    signatureSummary: 'Infravision, stonework trap sense & the sturdiest Saving Throws.',
  },
  elf: {
    id: 'elf',
    label: 'Elf',
    shortLabel: 'ELF',
    hitDie: 6,
    primeReq: 'int',
    xpTable: [0, 0, 4000, 8000, 16000, 32000, 64000, 120000, 250000, 400000, 600000, 800000, 1000000, 1200000, 1400000, 1600000, 1800000, 2000000, 2200000],
    titles: ['', 'Medium/Veteran', 'Seer/Warrior', 'Conjurer/Master', 'Elf Hero', 'Elf Enchanter', 'Elf Lord', 'Spellblade', 'Star-Warden', 'High Elf Lord', 'Arch-Spellsinger', 'Moon-Blade', 'Sylvan Magus', 'Star-Lord', 'Dawn-Sovereign', 'High Arcanist', 'Astral Blade', 'Eternal Spellsinger', 'Star-Crown Archmage'],
    canUseShield: true,
    hasInfravision: true,
    spellSchool: 'arcane',
    signatureSummary: 'Fighter/Mage hybrid up to 9th-circle arcane magic: Infravision & secret door sense.',
  },
  halfling: {
    id: 'halfling',
    label: 'Halfling',
    shortLabel: 'HLF',
    hitDie: 6,
    primeReq: 'dex',
    xpTable: [0, 0, 2000, 4000, 8000, 16000, 32000, 64000, 120000, 240000, 360000, 480000, 600000, 720000, 840000, 960000, 1080000, 1200000, 1320000],
    titles: ['', 'Halfling Veteran', 'Halfling Warrior', 'Shirriff', 'Hero', 'Thain', 'Elder', 'Bounder-Captain', 'Sheriff-Lord', 'Master Thain', 'Grand Thain', 'Shire-Warden', 'Hearth-Champion', 'Shadow-Slinger', 'High Bounder', 'Luck-Lord', 'Golden Thain', 'Banner-Warden', 'Legend of the Shire'],
    canUseShield: true,
    hasInfravision: false,
    spellSchool: 'none',
    signatureSummary: '+1 Missile Attack, +2 AC vs Large foes, 5 MV & stout Saving Throws.',
  },
};

/** Authentic B/X & BECMI 5 Saving Throws across Levels 1–18 (roll d20 >= target number to save!) */
export function getSavingThrows(member: PartyMember): SavingThrows {
  const lv = Math.max(1, member.level);
  const tier = lv >= 16 ? 5 : lv >= 13 ? 4 : lv >= 10 ? 3 : lv >= 7 ? 2 : lv >= 4 ? 1 : 0;

  if (member.kind === 'hireling') {
    return { deathPoison: 14, wands: 15, paralysisStone: 16, breath: 17, spells: 18 };
  }

  switch (member.heroClass) {
    case 'dwarf':
    case 'halfling':
      if (tier === 0) return { deathPoison: 8, wands: 9, paralysisStone: 10, breath: 13, spells: 12 };
      if (tier === 1) return { deathPoison: 6, wands: 7, paralysisStone: 8, breath: 10, spells: 10 };
      if (tier === 2) return { deathPoison: 4, wands: 5, paralysisStone: 6, breath: 7, spells: 8 };
      if (tier === 3) return { deathPoison: 2, wands: 3, paralysisStone: 4, breath: 4, spells: 6 };
      if (tier === 4) return { deathPoison: 2, wands: 2, paralysisStone: 3, breath: 3, spells: 5 };
      return { deathPoison: 2, wands: 2, paralysisStone: 2, breath: 2, spells: 4 };
    case 'elf':
      if (tier === 0) return { deathPoison: 12, wands: 13, paralysisStone: 13, breath: 15, spells: 15 };
      if (tier === 1) return { deathPoison: 10, wands: 11, paralysisStone: 11, breath: 13, spells: 12 };
      if (tier === 2) return { deathPoison: 8, wands: 9, paralysisStone: 9, breath: 10, spells: 10 };
      if (tier === 3) return { deathPoison: 6, wands: 7, paralysisStone: 8, breath: 8, spells: 8 };
      if (tier === 4) return { deathPoison: 5, wands: 6, paralysisStone: 6, breath: 6, spells: 6 };
      return { deathPoison: 4, wands: 5, paralysisStone: 5, breath: 5, spells: 5 };
    case 'cleric':
      if (tier === 0) return { deathPoison: 11, wands: 12, paralysisStone: 14, breath: 16, spells: 15 };
      if (tier === 1) return { deathPoison: 9, wands: 10, paralysisStone: 12, breath: 14, spells: 12 };
      if (tier === 2) return { deathPoison: 6, wands: 7, paralysisStone: 9, breath: 11, spells: 9 };
      if (tier === 3) return { deathPoison: 4, wands: 5, paralysisStone: 7, breath: 9, spells: 7 };
      if (tier === 4) return { deathPoison: 3, wands: 4, paralysisStone: 6, breath: 7, spells: 6 };
      return { deathPoison: 2, wands: 3, paralysisStone: 5, breath: 6, spells: 5 };
    case 'magic-user':
      if (tier === 0) return { deathPoison: 13, wands: 14, paralysisStone: 13, breath: 16, spells: 15 };
      if (tier === 1) return { deathPoison: 11, wands: 12, paralysisStone: 11, breath: 14, spells: 12 };
      if (tier === 2) return { deathPoison: 9, wands: 10, paralysisStone: 9, breath: 12, spells: 9 };
      if (tier === 3) return { deathPoison: 8, wands: 9, paralysisStone: 8, breath: 11, spells: 8 };
      if (tier === 4) return { deathPoison: 6, wands: 7, paralysisStone: 6, breath: 9, spells: 6 };
      return { deathPoison: 5, wands: 6, paralysisStone: 5, breath: 8, spells: 5 };
    case 'thief':
      if (tier === 0) return { deathPoison: 13, wands: 14, paralysisStone: 13, breath: 16, spells: 15 };
      if (tier === 1) return { deathPoison: 12, wands: 13, paralysisStone: 11, breath: 14, spells: 13 };
      if (tier === 2) return { deathPoison: 10, wands: 11, paralysisStone: 9, breath: 12, spells: 10 };
      if (tier === 3) return { deathPoison: 8, wands: 9, paralysisStone: 7, breath: 10, spells: 8 };
      if (tier === 4) return { deathPoison: 6, wands: 7, paralysisStone: 6, breath: 8, spells: 6 };
      return { deathPoison: 5, wands: 6, paralysisStone: 5, breath: 7, spells: 5 };
    case 'fighter':
    default:
      if (tier === 0) return { deathPoison: 12, wands: 13, paralysisStone: 14, breath: 15, spells: 16 };
      if (tier === 1) return { deathPoison: 10, wands: 11, paralysisStone: 12, breath: 13, spells: 14 };
      if (tier === 2) return { deathPoison: 8, wands: 9, paralysisStone: 10, breath: 10, spells: 12 };
      if (tier === 3) return { deathPoison: 6, wands: 7, paralysisStone: 8, breath: 8, spells: 10 };
      if (tier === 4) return { deathPoison: 5, wands: 6, paralysisStone: 7, breath: 7, spells: 8 };
      return { deathPoison: 4, wands: 5, paralysisStone: 6, breath: 6, spells: 7 };
  }
}

export const WEAPONS: Record<string, WeaponDef> = {
  dagger: {
    id: 'dagger',
    name: 'Dagger',
    damageDice: 1,
    damageSides: 4,
    range: 1,
    costGp: 3,
    weightCn: 10,
    allowedClasses: ['fighter', 'thief', 'magic-user', 'dwarf', 'elf', 'halfling'],
  },
  silver_dagger: {
    id: 'silver_dagger',
    name: 'Silvered Dagger',
    damageDice: 1,
    damageSides: 4,
    range: 1,
    costGp: 30,
    weightCn: 10,
    allowedClasses: ['fighter', 'thief', 'magic-user', 'dwarf', 'elf', 'halfling'],
    trait: 'silvered',
  },
  club: {
    id: 'club',
    name: 'Club',
    damageDice: 1,
    damageSides: 4,
    range: 1,
    costGp: 2,
    weightCn: 20,
    allowedClasses: ['fighter', 'cleric', 'thief', 'dwarf', 'elf', 'halfling'],
  },
  staff: {
    id: 'staff',
    name: 'Quarterstaff',
    damageDice: 1,
    damageSides: 4,
    range: 1,
    costGp: 2,
    weightCn: 40,
    allowedClasses: ['fighter', 'cleric', 'magic-user', 'elf', 'halfling'],
    twoHanded: true,
  },
  mace: {
    id: 'mace',
    name: 'Mace',
    damageDice: 1,
    damageSides: 6,
    range: 1,
    costGp: 5,
    weightCn: 30,
    allowedClasses: ['fighter', 'cleric', 'dwarf', 'elf'],
  },
  silver_mace: {
    id: 'silver_mace',
    name: 'Silvered Mace',
    damageDice: 1,
    damageSides: 6,
    range: 1,
    costGp: 65,
    weightCn: 30,
    allowedClasses: ['fighter', 'cleric', 'dwarf', 'elf'],
    trait: 'silvered',
  },
  warhammer: {
    id: 'warhammer',
    name: 'Warhammer',
    damageDice: 1,
    damageSides: 6,
    range: 1,
    costGp: 6,
    weightCn: 30,
    allowedClasses: ['fighter', 'cleric', 'dwarf'],
  },
  hand_axe: {
    id: 'hand_axe',
    name: 'Hand Axe (Thrown)',
    damageDice: 1,
    damageSides: 6,
    range: 3,
    costGp: 4,
    weightCn: 30,
    allowedClasses: ['fighter', 'thief', 'dwarf', 'elf', 'halfling'],
  },
  spear: {
    id: 'spear',
    name: 'Spear (Reach/Thrown)',
    damageDice: 1,
    damageSides: 6,
    range: 2,
    costGp: 3,
    weightCn: 30,
    allowedClasses: ['fighter', 'thief', 'dwarf', 'elf', 'halfling'],
  },
  shortsword: {
    id: 'shortsword',
    name: 'Shortsword',
    damageDice: 1,
    damageSides: 6,
    range: 1,
    costGp: 7,
    weightCn: 30,
    allowedClasses: ['fighter', 'thief', 'dwarf', 'elf', 'halfling'],
  },
  longsword: {
    id: 'longsword',
    name: 'Longsword',
    damageDice: 1,
    damageSides: 8,
    range: 1,
    costGp: 10,
    weightCn: 60,
    allowedClasses: ['fighter', 'thief', 'dwarf', 'elf'],
  },
  battleaxe: {
    id: 'battleaxe',
    name: 'Battle Axe',
    damageDice: 1,
    damageSides: 8,
    range: 1,
    costGp: 14,
    weightCn: 60,
    allowedClasses: ['fighter', 'dwarf', 'elf'],
    twoHanded: true,
  },
  polearm: {
    id: 'polearm',
    name: 'Polearm / Halberd',
    damageDice: 1,
    damageSides: 10,
    range: 2,
    costGp: 15,
    weightCn: 120,
    allowedClasses: ['fighter', 'elf'],
    twoHanded: true,
  },
  two_handed_sword: {
    id: 'two_handed_sword',
    name: 'Two-Handed Sword',
    damageDice: 1,
    damageSides: 10,
    range: 1,
    costGp: 18,
    weightCn: 150,
    allowedClasses: ['fighter', 'elf'],
    twoHanded: true,
  },
  sling: {
    id: 'sling',
    name: 'Sling',
    damageDice: 1,
    damageSides: 4,
    range: 5,
    costGp: 4,
    weightCn: 10,
    allowedClasses: ['fighter', 'cleric', 'thief', 'dwarf', 'elf', 'halfling'],
  },
  javelin: {
    id: 'javelin',
    name: 'Javelin',
    damageDice: 1,
    damageSides: 6,
    range: 4,
    costGp: 5,
    weightCn: 20,
    allowedClasses: ['fighter', 'thief', 'dwarf', 'elf', 'halfling'],
  },
  shortbow: {
    id: 'shortbow',
    name: 'Shortbow',
    damageDice: 1,
    damageSides: 6,
    range: 5,
    costGp: 25,
    weightCn: 30,
    allowedClasses: ['fighter', 'thief', 'dwarf', 'elf', 'halfling'],
    twoHanded: true,
  },
  light_crossbow: {
    id: 'light_crossbow',
    name: 'Light Crossbow',
    damageDice: 1,
    damageSides: 6,
    range: 6,
    costGp: 30,
    weightCn: 50,
    allowedClasses: ['fighter', 'thief', 'dwarf', 'elf', 'halfling'],
    twoHanded: true,
  },
  longbow: {
    id: 'longbow',
    name: 'Longbow',
    damageDice: 1,
    damageSides: 8,
    range: 7,
    costGp: 40,
    weightCn: 40,
    allowedClasses: ['fighter', 'elf'],
    twoHanded: true,
  },
};

export const ARMORS: Record<string, ArmorDef> = {
  unarmored: {
    id: 'unarmored',
    name: 'Robes / None',
    baseAc: 10,
    costGp: 0,
    weightCn: 0,
    allowedClasses: ['fighter', 'cleric', 'thief', 'magic-user', 'dwarf', 'elf', 'halfling'],
  },
  leather: {
    id: 'leather',
    name: 'Leather Armor',
    baseAc: 12,
    costGp: 20,
    weightCn: 150,
    allowedClasses: ['fighter', 'cleric', 'thief', 'dwarf', 'elf', 'halfling'],
  },
  chain: {
    id: 'chain',
    name: 'Chain Mail',
    baseAc: 14,
    costGp: 40,
    weightCn: 300,
    allowedClasses: ['fighter', 'cleric', 'dwarf', 'elf'],
  },
  plate: {
    id: 'plate',
    name: 'Plate Mail',
    baseAc: 16,
    costGp: 60,
    weightCn: 450,
    allowedClasses: ['fighter', 'cleric', 'dwarf', 'elf'],
  },
};

export const SPELLS: Record<SpellId, SpellDef> = {
  // Level 1 Arcane
  sleep: {
    id: 'sleep',
    name: 'Sleep',
    school: 'arcane',
    level: 1,
    range: 6,
    description: 'Puts 2d6 HD of living foes (<=4 HD) in a 2-tile radius to sleep.',
  },
  'magic-missile': {
    id: 'magic-missile',
    name: 'Magic Missile',
    school: 'arcane',
    level: 1,
    range: 6,
    description: 'Auto-hit arcane bolt dealing 1d6+1 force damage (ignites oil casks too).',
  },
  shield: {
    id: 'shield',
    name: 'Shield',
    school: 'arcane',
    level: 1,
    range: 0,
    description: 'Arcane barrier grants +4 AC for the rest of combat.',
  },
  light: {
    id: 'light',
    name: 'Light',
    school: 'arcane',
    level: 1,
    range: 0,
    description: 'Radiates torch-bright magical light for 60 dungeon turns (frees off-hand!).',
  },
  'charm-person': {
    id: 'charm-person',
    name: 'Charm Person',
    school: 'arcane',
    level: 1,
    range: 6,
    description: 'Turns a living humanoid (Goblin/Orc/Ogre) to Truce & fights rivals (Save vs Spells negates).',
  },
  'floating-disc': {
    id: 'floating-disc',
    name: 'Floating Disc',
    school: 'arcane',
    level: 1,
    range: 0,
    description: 'Conjures a floating force disc that carries up to 5,000 cn of loot & supplies weightlessly (0 cn on party) for this delve.',
  },
  'protection-from-evil': {
    id: 'protection-from-evil',
    name: 'Prot. from Evil',
    school: 'arcane',
    level: 1,
    range: 1,
    description: 'Wards self or adjacent ally (+2 AC, +1 Saves & blocks Ghoul paralysis for combat).',
  },
  'detect-magic': {
    id: 'detect-magic',
    name: 'Detect Magic',
    school: 'arcane',
    level: 1,
    range: 0,
    description: 'Identifies 1 unidentified item in your Pack right in the dungeon & reveals nearby magic vaults.',
  },
  // Level 2 Arcane (Unlocks at MU / Elf Level 3!)
  web: {
    id: 'web',
    name: 'Web',
    school: 'arcane',
    level: 2,
    range: 6,
    description: 'Fills a 3x3 zone with sticky webs holding foes 3 rounds — ignites for 2d6 fire dmg if burned!',
  },
  knock: {
    id: 'knock',
    name: 'Knock',
    school: 'arcane',
    level: 2,
    range: 5,
    description: 'Silently unlocks any nearby locked door, barred iron portcullis, or locked chest!',
  },
  'mirror-image': {
    id: 'mirror-image',
    name: 'Mirror Image',
    school: 'arcane',
    level: 2,
    range: 0,
    description: 'Creates 1d4 illusory decoys around caster — each absorbs 1 incoming enemy hit!',
  },
  invisibility: {
    id: 'invisibility',
    name: 'Invisibility',
    school: 'arcane',
    level: 2,
    range: 1,
    description: 'Renders self or adjacent ally unseen until they attack (+4 ATK on first strike; foes ignore you).',
  },
  // Level 3 Arcane (Unlocks at Magic-User / Elf Level 5!)
  fireball: {
    id: 'fireball',
    name: 'Fireball',
    school: 'arcane',
    level: 3,
    range: 6,
    description: '3×3 blazing blast dealing 1d6/level fire dmg (Save vs Spells for half; blocks cast if an ally is in the blast!).',
  },
  'lightning-bolt': {
    id: 'lightning-bolt',
    name: 'Lightning Bolt',
    school: 'arcane',
    level: 3,
    range: 6,
    description: '6-tile crackling bolt piercing all foes in a line for 1d6/level dmg (Save vs Spells for half; blocks cast if an ally is in line!).',
  },
  haste: {
    id: 'haste',
    name: 'Haste',
    school: 'arcane',
    level: 3,
    range: 0,
    description: 'Hastens nearby allies (within 3 tiles) for 3 rounds: +2 MV, +2 ATK & +2 DMG!',
  },
  'prot-normal-missiles': {
    id: 'prot-normal-missiles',
    name: 'Prot. Normal Missiles',
    school: 'arcane',
    level: 3,
    range: 1,
    description: 'Wards self or adjacent ally for the battle — immune to non-magical arrows, darts & thrown weapons!',
  },
  'dispel-magic': {
    id: 'dispel-magic',
    name: 'Dispel Magic',
    school: 'arcane',
    level: 3,
    range: 6,
    description: 'Clears magical holds, fear, paralysis, silence & webs in a 3×3 area and interrupts enemy rituals!',
  },
  // Level 1 Divine
  'cure-light-wounds': {
    id: 'cure-light-wounds',
    name: 'Cure Light Wounds',
    school: 'divine',
    level: 1,
    range: 1,
    description: 'Heals self or an adjacent ally for 1d6+1 HP and cures paralysis.',
  },
  'remove-fear': {
    id: 'remove-fear',
    name: 'Remove Fear',
    school: 'divine',
    level: 1,
    range: 0,
    description: 'Rallies fleeing hirelings & grants +2 to all Saving Throws for the party.',
  },
  // Level 2 Divine (Unlocks at Cleric Level 4!)
  'hold-person': {
    id: 'hold-person',
    name: 'Hold Person',
    school: 'divine',
    level: 2,
    range: 6,
    description: 'Paralyzes a living humanoid for 3 rounds (Save vs Spells negates).',
  },
  bless: {
    id: 'bless',
    name: 'Bless',
    school: 'divine',
    level: 2,
    range: 0,
    description: 'Grants +1 Attack & +1 Saving Throws to the entire party for the battle!',
  },
  'find-traps': {
    id: 'find-traps',
    name: 'Find Traps',
    school: 'divine',
    level: 2,
    range: 0,
    description: 'Instantly reveals every concealed trap within 6 tiles of the party!',
  },
  'silence-15': {
    id: 'silence-15',
    name: 'Silence 15’',
    school: 'divine',
    level: 2,
    range: 6,
    description: '3×3 zone of absolute silence: halts enemy spells, harpy songs & banshee wails for 3 rounds (Save negates; skips allies)!',
  },
  'resist-fire': {
    id: 'resist-fire',
    name: 'Resist Fire',
    school: 'divine',
    level: 2,
    range: 0,
    description: 'Wards the entire party against flame & dragon breath (+2 AC, +3 Saves for the battle)!',
  },
  // Level 3 Divine (Unlocks at Cleric Level 6!)
  striking: {
    id: 'striking',
    name: 'Striking',
    school: 'divine',
    level: 3,
    range: 1,
    description: 'Enchants self or adjacent ally’s weapon for combat: +1d6 bonus dmg & strikes as a magic weapon!',
  },
  'cure-disease': {
    id: 'cure-disease',
    name: 'Cure Disease',
    school: 'divine',
    level: 3,
    range: 1,
    description: 'Cures Disease (Sewer Fever) & Poison on an ally and restores 1d6 HP (in or out of combat).',
  },
  'continual-light': {
    id: 'continual-light',
    name: 'Continual Light',
    school: 'divine',
    level: 3,
    range: 6,
    description: 'Delve-long daylight orb (out of combat), OR cast at a foe in battle to Blind (-4 ATK, Save negates)!',
  },
  'remove-curse': {
    id: 'remove-curse',
    name: 'Remove Curse',
    school: 'divine',
    level: 3,
    range: 1,
    description: 'Uncurses cursed weapons/gear on an ally and lifts dark afflictions (Doom of Palimdybis / Petrification).',
  },
  prayer: {
    id: 'prayer',
    name: 'Prayer',
    school: 'divine',
    level: 3,
    range: 0,
    description: 'Sacred battle hymn granting the entire party +1 ATK, +2 AC & +2 Saves while searing nearby Undead for 1d6 radiant dmg!',
  },
  'cure-blindness': {
    id: 'cure-blindness',
    name: 'Cure Blindness',
    school: 'divine',
    level: 3,
    range: 1,
    description: 'Restores sight & senses — cures Blindness, Silence, Stench & Paralysis on an ally and heals 2d6 HP (in or out of combat)!',
  },
  // Level 4 Arcane (Unlocks at Magic-User / Elf Level 7!)
  'ice-storm': {
    id: 'ice-storm',
    name: 'Ice Storm',
    school: 'arcane',
    level: 4,
    range: 6,
    description: '3×3 hailstorm dealing 3d8 freezing cold damage to all foes in the zone (no save; bypasses fire immunity!).',
  },
  'dimension-door': {
    id: 'dimension-door',
    name: 'Dimension Door',
    school: 'arcane',
    level: 4,
    range: 6,
    description: 'Instantly teleports the caster onto any visible open tile within 6 squares — escape encirclement or flank!',
  },
  'wall-of-fire': {
    id: 'wall-of-fire',
    name: 'Wall of Fire',
    school: 'arcane',
    level: 4,
    range: 6,
    description: '3×3 roaring flame curtain dealing 4d6 fire dmg (+2d6 vs Undead) & leaving burning fire tiles for 4 rounds (skips allies)!',
  },
  confusion: {
    id: 'confusion',
    name: 'Confusion',
    school: 'arcane',
    level: 4,
    range: 6,
    description: '3×3 psychic bewilderment: living foes fail Save vs Spells and either stand dazed 2r or flee in panic (skips allies)!',
  },
  // Level 5 Arcane (Unlocks at Magic-User / Elf Level 9!)
  cloudkill: {
    id: 'cloudkill',
    name: 'Cloudkill',
    school: 'arcane',
    level: 5,
    range: 6,
    description: '3×3 toxic cloud dealing 3d6 dmg (slays ≤4 HD living foes on failed Save vs Poison) & lingers 3 rounds!',
  },
  'cone-of-cold': {
    id: 'cone-of-cold',
    name: 'Cone of Cold',
    school: 'arcane',
    level: 5,
    range: 6,
    description: 'Piercing 6-tile beam of arctic frost dealing 6d6 cold damage to every foe in its path (Save for half!).',
  },
  'hold-monster': {
    id: 'hold-monster',
    name: 'Hold Monster',
    school: 'arcane',
    level: 5,
    range: 6,
    description: 'Paralyzes ANY non-undead creature (giants, dragons, beasts, gargoyles) for 3 rounds (2r vs Bosses; Save negates)!',
  },
  stoneskin: {
    id: 'stoneskin',
    name: 'Stoneskin',
    school: 'arcane',
    level: 5,
    range: 1,
    description: 'Hardens self or an adjacent ally’s flesh to granite: +4 AC & 4 stone wards that absorb incoming strikes!',
  },
  // Level 4 Divine (Unlocks at Cleric Level 8!)
  'cure-serious-wounds': {
    id: 'cure-serious-wounds',
    name: 'Cure Serious Wounds',
    school: 'divine',
    level: 4,
    range: 1,
    description: 'Heals self or an adjacent ally for 2d6+2 HP and clears paralysis & poison (in or out of combat).',
  },
  'neutralize-poison': {
    id: 'neutralize-poison',
    name: 'Neutralize Poison',
    school: 'divine',
    level: 4,
    range: 1,
    description: 'Instantly purges lethal poison & disease from an ally and restores 1d6+2 HP (in or out of combat).',
  },
  'prot-evil-10': {
    id: 'prot-evil-10',
    name: 'Prot. from Evil 10’',
    school: 'divine',
    level: 4,
    range: 0,
    description: 'Wards the ENTIRE party for combat (+2 AC, +1 Saves & Ghoul paralysis immunity — works in or out of combat)!',
  },
  'cure-critical-wounds': {
    id: 'cure-critical-wounds',
    name: 'Cure Critical Wounds',
    school: 'divine',
    level: 4,
    range: 1,
    description: 'Heals self or an adjacent ally for 3d6+3 HP and purges Poison, Paralysis & Blindness (in or out of combat)!',
  },
  // Level 5 Divine (Unlocks at Cleric Level 10!)
  'flame-strike': {
    id: 'flame-strike',
    name: 'Flame Strike',
    school: 'divine',
    level: 5,
    range: 6,
    description: 'Calls down a 3×3 pillar of sacred fire dealing 6d6 dmg (+2d6 vs Undead! Save vs Spells for half).',
  },
  'raise-dead': {
    id: 'raise-dead',
    name: 'Raise Dead',
    school: 'divine',
    level: 5,
    range: 1,
    description: 'Revives a fallen/unconscious ally to half HP & purges curses, OR smites an adjacent Undead foe for 5d6 holy dmg!',
  },
  'dispel-evil': {
    id: 'dispel-evil',
    name: 'Dispel Evil',
    school: 'divine',
    level: 5,
    range: 6,
    description: 'Blinding banishment dealing 7d6 radiant dmg to Undead/Unholy foes (4d6 to others) and staggering them 2r (1r vs Bosses)!',
  },
  'insect-plague': {
    id: 'insect-plague',
    name: 'Insect Plague',
    school: 'divine',
    level: 5,
    range: 6,
    description: '3×3 biting locust swarm dealing 4d6 dmg, blinding living non-bosses 2r & lingering as a hazard 3 rounds (skips allies)!',
  },
  // Level 6 Arcane (Unlocks at Magic-User / Elf Level 11!)
  'chain-lightning': {
    id: 'chain-lightning',
    name: 'Chain Lightning',
    school: 'arcane',
    level: 6,
    range: 6,
    description: 'Strikes a foe for 8d6 lightning dmg and arcs to up to 4 enemies within 3 tiles for 6d6 (Save for half; skips allies!).',
  },
  disintegrate: {
    id: 'disintegrate',
    name: 'Disintegrate',
    school: 'arcane',
    level: 6,
    range: 6,
    description: 'Emerald beam dealing 10d8 disintegration dmg to one foe (Save for half; vaporizes non-bosses ≤6 HD on failed save!).',
  },
  'death-spell': {
    id: 'death-spell',
    name: 'Death Spell',
    school: 'arcane',
    level: 6,
    range: 6,
    description: '3×3 necrotic wave instantly slaying living non-boss foes ≤7 HD on failed Save vs Death, or dealing 6d6 dmg to survivors (skips allies)!',
  },
  // Level 6 Divine (Unlocks at Cleric Level 12!)
  heal: {
    id: 'heal',
    name: 'Heal',
    school: 'divine',
    level: 6,
    range: 1,
    description: 'Restores self or an adjacent ally to FULL max HP and purges Poison, Disease, Paralysis, Blindness & Curses!',
  },
  'blade-barrier': {
    id: 'blade-barrier',
    name: 'Blade Barrier',
    school: 'divine',
    level: 6,
    range: 6,
    description: 'Whirling 3×3 ring of sacred blades dealing 7d8 magical slashing dmg to all foes inside (Save for half; skips allies!).',
  },
  harm: {
    id: 'harm',
    name: 'Harm',
    school: 'divine',
    level: 6,
    range: 1,
    description: 'Reversed Heal touch: drops an adjacent non-boss living foe to 1d4 HP, or blasts Bosses/Undead for 10d6 dmg (Save for half)!',
  },
  // Level 7 Arcane (Unlocks at Magic-User / Elf Level 13!)
  'delayed-blast-fireball': {
    id: 'delayed-blast-fireball',
    name: 'Delayed Blast Fireball',
    school: 'arcane',
    level: 7,
    range: 6,
    description: 'Superheated 3×3 inferno dealing 10d6+10 fire dmg to all foes in the blast (Save for half; ignites webs & oil!).',
  },
  'power-word-stun': {
    id: 'power-word-stun',
    name: 'Power Word Stun',
    school: 'arcane',
    level: 7,
    range: 6,
    description: 'No Save! Utters an arcane word dealing 3d6 shock and stunning any target foe for 3 rounds (2 rounds vs Bosses)!',
  },
  'prismatic-spray': {
    id: 'prismatic-spray',
    name: 'Prismatic Spray',
    school: 'arcane',
    level: 7,
    range: 6,
    description: '3×3 cascade of seven-colored beams dealing 8d8 elemental dmg plus random Blind, Stun, or Venom to every foe inside (skips allies)!',
  },
  // Level 7 Divine (Unlocks at Cleric Level 14!)
  resurrection: {
    id: 'resurrection',
    name: 'Resurrection',
    school: 'divine',
    level: 7,
    range: 1,
    description: 'Restores a fallen/unconscious ally to FULL max HP & clears all curses, OR smites an adjacent Undead foe for 8d6 radiant dmg!',
  },
  'holy-word': {
    id: 'holy-word',
    name: 'Holy Word',
    school: 'divine',
    level: 7,
    range: 0,
    description: 'Thunderous 4-tile sacred decree dealing 6d8 radiant dmg (+3d8 vs Undead/Unholy), stunning non-bosses 2r & rallying allies!',
  },
  destruction: {
    id: 'destruction',
    name: 'Destruction',
    school: 'divine',
    level: 7,
    range: 6,
    description: 'Sacred annihilation dealing 12d6 radiant dmg (+3d6 vs Undead) to one foe (vaporizes non-bosses ≤8 HD on failed Save)!',
  },
  // Level 8 Arcane (Unlocks at Magic-User / Elf Level 15!)
  'horrid-wilting': {
    id: 'horrid-wilting',
    name: 'Horrid Wilting',
    school: 'arcane',
    level: 8,
    range: 6,
    description: '3×3 necrotic desiccation dealing 12d6 dmg to every foe in the zone (Save vs Spells for half; never harms allies!).',
  },
  'mind-blank': {
    id: 'mind-blank',
    name: 'Mind Blank',
    school: 'arcane',
    level: 8,
    range: 0,
    description: 'Wards the ENTIRE party for the battle (+4 AC, +3 Saves, blocks paralysis) & clears Fear, Charm, Blindness & Silence!',
  },
  'power-word-blind': {
    id: 'power-word-blind',
    name: 'Power Word Blind',
    school: 'arcane',
    level: 8,
    range: 6,
    description: 'No Save! Blinds every enemy in a 3×3 zone for 4 rounds (-4 ATK) and deals 4d6 psychic shock (skips allies)!',
  },
  // Level 8 Divine (Unlocks at Cleric Level 16!)
  sunburst: {
    id: 'sunburst',
    name: 'Sunburst',
    school: 'divine',
    level: 8,
    range: 6,
    description: '3×3 blinding solar blast dealing 10d6 radiant dmg (14d6 vs Undead!), blinding survivors 3r & flooding the floor with light!',
  },
  'mass-heal': {
    id: 'mass-heal',
    name: 'Mass Heal',
    school: 'divine',
    level: 8,
    range: 0,
    description: 'Heals EVERY living party member for 4d8+12 HP and purges Poison, Disease, Paralysis & Blindness (in or out of combat)!',
  },
  'fire-storm': {
    id: 'fire-storm',
    name: 'Fire Storm',
    school: 'divine',
    level: 8,
    range: 6,
    description: '5×5 sacred tempest dealing 12d6 fire & radiant dmg to all foes in the zone (Save for half; skips allies; leaves flames)!',
  },
  // Level 9 Arcane (Unlocks at Magic-User / Elf Level 17!)
  'meteor-swarm': {
    id: 'meteor-swarm',
    name: 'Meteor Swarm',
    school: 'arcane',
    level: 9,
    range: 6,
    description: 'Cataclysmic 5×5 meteor bombardment dealing 16d6 fire & crushing dmg to all foes in the zone (Save for half; skips allies!).',
  },
  'time-stop': {
    id: 'time-stop',
    name: 'Time Stop',
    school: 'arcane',
    level: 9,
    range: 0,
    description: 'Freezes every enemy on the floor in temporal stasis for 2 full rounds (1r vs Bosses) and refreshes the caster’s movement!',
  },
  'power-word-kill': {
    id: 'power-word-kill',
    name: 'Power Word Kill',
    school: 'arcane',
    level: 9,
    range: 6,
    description: 'No Save! Utters the Word of Death: instantly slays any foe with ≤60 HP, or blasts mighty bosses above 60 HP for 14d8 dmg!',
  },
  // Level 9 Divine (Unlocks at Cleric Level 18!)
  miracle: {
    id: 'miracle',
    name: 'Miracle',
    school: 'divine',
    level: 9,
    range: 0,
    description: 'Ultimate divine intervention: restores ALL living allies to FULL HP, revives downed heroes, purges curses & grants +2 AC/+1 ATK/+4 Saves!',
  },
  'storm-of-vengeance': {
    id: 'storm-of-vengeance',
    name: 'Storm of Vengeance',
    school: 'divine',
    level: 9,
    range: 6,
    description: '5×5 divine tempest dealing 14d6 storm/radiant dmg (+4d6 vs Undead/Unholy) and stunning surviving non-bosses for 1 round!',
  },
  'true-resurrection': {
    id: 'true-resurrection',
    name: 'True Resurrection',
    school: 'divine',
    level: 9,
    range: 0,
    description: 'Restores EVERY fallen/unconscious hero to FULL max HP, purges every curse & ailment across the whole party & heals living allies +4d8 HP!',
  },
};

export const ARCANE_SPELLS: SpellId[] = [
  'sleep',
  'magic-missile',
  'shield',
  'light',
  'charm-person',
  'floating-disc',
  'protection-from-evil',
  'detect-magic',
  'web',
  'knock',
  'mirror-image',
  'invisibility',
  'fireball',
  'lightning-bolt',
  'haste',
  'prot-normal-missiles',
  'dispel-magic',
  'ice-storm',
  'dimension-door',
  'wall-of-fire',
  'confusion',
  'cloudkill',
  'cone-of-cold',
  'hold-monster',
  'stoneskin',
  'chain-lightning',
  'disintegrate',
  'death-spell',
  'delayed-blast-fireball',
  'power-word-stun',
  'prismatic-spray',
  'horrid-wilting',
  'mind-blank',
  'power-word-blind',
  'meteor-swarm',
  'time-stop',
  'power-word-kill',
];

export const DIVINE_SPELLS: SpellId[] = [
  'cure-light-wounds',
  'light',
  'protection-from-evil',
  'detect-magic',
  'remove-fear',
  'hold-person',
  'bless',
  'find-traps',
  'silence-15',
  'resist-fire',
  'striking',
  'cure-disease',
  'continual-light',
  'remove-curse',
  'dispel-magic',
  'prayer',
  'cure-blindness',
  'cure-serious-wounds',
  'neutralize-poison',
  'prot-evil-10',
  'cure-critical-wounds',
  'flame-strike',
  'raise-dead',
  'dispel-evil',
  'insect-plague',
  'heal',
  'blade-barrier',
  'harm',
  'resurrection',
  'holy-word',
  'destruction',
  'sunburst',
  'mass-heal',
  'fire-storm',
  'miracle',
  'storm-of-vengeance',
  'true-resurrection',
];

/** Authentic B/X + BECMI Companion/Master spell slot progression (Levels 1–18, Circles 1–9!). */
export function getSpellSlotLevels(member: PartyMember): number[] {
  if (member.kind !== 'hero' || !member.heroClass) return [];
  if (member.heroClass === 'magic-user' || member.heroClass === 'elf') {
    if (member.level >= 18) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9];
    if (member.level === 17) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8, 9];
    if (member.level === 16) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8];
    if (member.level === 15) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 8];
    if (member.level === 14) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7];
    if (member.level === 13) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7];
    if (member.level === 12) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6];
    if (member.level === 11) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6];
    if (member.level === 10) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5];
    if (member.level === 9) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5];
    if (member.level === 8) return [1, 1, 1, 2, 2, 2, 3, 3, 4, 4];
    if (member.level === 7) return [1, 1, 1, 2, 2, 3, 3, 4];
    if (member.level === 6) return [1, 1, 2, 2, 3, 3];
    if (member.level === 5) return [1, 1, 2, 2, 3];
    if (member.level === 4) return [1, 1, 2, 2];
    if (member.level === 3) return [1, 1, 2];
    if (member.level === 2) return [1, 1];
    return [1];
  }
  if (member.heroClass === 'cleric') {
    if (member.level >= 18) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8, 9];
    if (member.level === 17) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7, 8];
    if (member.level === 16) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 8];
    if (member.level === 15) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7, 7];
    if (member.level === 14) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6, 7];
    if (member.level === 13) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 6, 6];
    if (member.level === 12) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5, 6];
    if (member.level === 11) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5, 5];
    if (member.level === 10) return [1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 5];
    if (member.level === 9) return [1, 1, 1, 2, 2, 2, 3, 3, 4, 4];
    if (member.level === 8) return [1, 1, 1, 2, 2, 3, 3, 4];
    if (member.level === 7) return [1, 1, 2, 2, 3, 3];
    if (member.level === 6) return [1, 1, 2, 2, 3];
    if (member.level === 5) return [1, 1, 2, 2];
    if (member.level === 4) return [1, 1, 2];
    if (member.level === 3) return [1, 1];
    if (member.level === 2) return [1];
    return [];
  }
  return [];
}

export function getMaxSpellSlots(member: PartyMember): number {
  return getSpellSlotLevels(member).length;
}

/** Highest spell circle this hero currently has spell slots to cast (0 if none yet). */
export function getMaxCastableSpellLevel(member: PartyMember): number {
  const slots = getSpellSlotLevels(member);
  return slots.length > 0 ? Math.max(...slots) : 0;
}

/** Minimum hero level required to unlock spell slots of `spellLevel` for a given class. */
export function getRequiredHeroLevelForSpell(heroClass: HeroClass | undefined, spellLevel: number): number {
  const clamped = Math.max(1, Math.min(9, spellLevel));
  if (heroClass === 'cleric') {
    return clamped * 2;
  }
  if (heroClass === 'magic-user' || heroClass === 'elf') {
    return clamped * 2 - 1;
  }
  return 99;
}

/**
 * Strict casting rule: Magic-Users, Elves, and Clerics can ONLY cast a spell
 * (from a memorized slot OR from a scroll) if:
 *  1. Their class can use that spell list (ARCANE_SPELLS for MU/Elf, DIVINE_SPELLS for Cleric),
 *  2. They KNOW the spell in their spellbook / prayer list, AND
 *  3. They have unlocked spell slots of that spell's circle (`level <= getMaxCastableSpellLevel`).
 */
export function canHeroCastSpell(member: PartyMember | null | undefined, spellId: SpellId): boolean {
  if (!member || !member.alive || member.kind !== 'hero' || !member.heroClass) return false;
  const def = SPELLS[spellId];
  if (!def) return false;
  const isArcane = member.heroClass === 'magic-user' || member.heroClass === 'elf';
  const isDivine = member.heroClass === 'cleric';
  const classMatches =
    (isArcane && ARCANE_SPELLS.includes(spellId)) ||
    (isDivine && DIVINE_SPELLS.includes(spellId));
  if (!classMatches) return false;
  if (!member.spellbook.includes(spellId)) return false;
  return def.level <= getMaxCastableSpellLevel(member);
}

/** Human-readable explanation when `canHeroCastSpell(member, spellId)` returns false. */
export function getSpellCastBlockReason(
  member: PartyMember | null | undefined,
  spellId: SpellId
): string | null {
  if (canHeroCastSpell(member, spellId)) return null;
  const def = SPELLS[spellId];
  if (!def) return 'Unknown spell.';
  if (!member || !member.alive || member.kind !== 'hero' || !member.heroClass) {
    return 'Requires a living spellcaster.';
  }
  const isArcane = member.heroClass === 'magic-user' || member.heroClass === 'elf';
  const isDivine = member.heroClass === 'cleric';
  const classMatches =
    (isArcane && ARCANE_SPELLS.includes(spellId)) ||
    (isDivine && DIVINE_SPELLS.includes(spellId));
  if (!classMatches) {
    return `${member.name} cannot cast ${def.school} spells.`;
  }
  const knows = member.spellbook.includes(spellId);
  const reqLv = getRequiredHeroLevelForSpell(member.heroClass, def.level);
  const circleOk = def.level <= getMaxCastableSpellLevel(member);
  if (!knows && !circleOk) {
    return `${member.name} must learn ${def.name} in their Spellbook and reach Lv ${reqLv} (Circle ${def.level}) to cast it.`;
  }
  if (!knows) {
    return `${member.name} does not know ${def.name} — transcribe it into their Spellbook first.`;
  }
  return `${member.name} must reach Lv ${reqLv} (Circle ${def.level} slots) to cast ${def.name}.`;
}

/** Authentic B/X scroll permissions: Arcane scrolls -> Magic-User/Elf; Divine scrolls -> Cleric. */
export function canCastScroll(member: PartyMember, spellId: SpellId): boolean {
  if (!member.alive || member.kind !== 'hero' || !member.heroClass) return false;
  const def = SPELLS[spellId];
  if (!def) return false;
  if (def.school === 'arcane') return isArcaneCaster(member);
  if (def.school === 'divine') return member.heroClass === 'cleric';
  return false;
}

export function isArcaneCaster(member: PartyMember): boolean {
  return member.kind === 'hero' && (member.heroClass === 'magic-user' || member.heroClass === 'elf');
}

/** Scroll Case carry cap for arcane casters: 3 (Lv1–2), 4 (Lv3–4), 5 (Lv5–6), 6 (Lv7–8), 7 (Lv9–10). */
export function getScrollCaseCapacity(member: PartyMember): number {
  if (!isArcaneCaster(member)) return 0;
  if (member.level >= 9) return 7;
  if (member.level >= 7) return 6;
  if (member.level >= 5) return 5;
  if (member.level >= 3) return 4;
  return 3;
}

export interface ThiefSkillsSummary {
  openLocksPct: number;
  findRemoveTrapsPct: number;
  stealthPct: number;
  pickPocketsPct: number;
  hearNoiseIn6: number;
  backstabMult: number;
}

/** Authentic B/X-inspired Thief Skills summary, scaling cleanly by Level, DEX, Thieves' Tools & Point position. */
export function getThiefSkills(
  member: PartyMember,
  hasThievesTools: boolean,
  onPoint = false
): ThiefSkillsSummary {
  const lv = Math.max(1, member.level);
  const dexBonus = Math.max(0, abilityMod(member.abilities.dex)) * 5;
  const toolsBonus = hasThievesTools ? 15 : 0;
  const pointBonus = onPoint ? 10 : 0;
  return {
    openLocksPct: Math.min(95, 50 + (lv - 1) * 9 + dexBonus + toolsBonus),
    findRemoveTrapsPct: Math.min(95, 50 + (lv - 1) * 9 + dexBonus + toolsBonus + pointBonus),
    stealthPct: Math.min(95, 48 + (lv - 1) * 9 + dexBonus + (onPoint ? 5 : 0)),
    pickPocketsPct: Math.min(95, 42 + (lv - 1) * 9 + dexBonus),
    hearNoiseIn6: Math.min(5, (lv >= 5 ? 5 : lv >= 2 ? 4 : 3) + (onPoint ? 1 : 0)),
    backstabMult: lv >= 9 ? 4 : lv >= 5 ? 3 : 2,
  };
}

export interface EncumbranceSummary {
  loadCn: number;
  capacityCn: number;
  /** Absolute hard lift limit (150% of party physical capacityCn) — loot exceeding this + aux headroom stays behind in chests/hoards! */
  hardCapCn: number;
  /** Total extra loot cn that can still be picked up (accounting for Floating Disc, Pack Mule & Bag of Holding!). */
  lootHeadroomCn: number;
  /** Floating Disc auxiliary storage (5,000 cn when active; 0 cn physical weight on party). */
  discCapacityCn: number;
  discStoredCn: number;
  /** Pack Mule auxiliary storage (2,000 cn when owned; 0 cn physical weight on party). */
  muleCapacityCn: number;
  muleStoredCn: number;
  /** Total Bag of Holding storage capacity (10,000 cn per bag) and currently stored cn (60→600 cn physical weight). */
  bagCapacityCn: number;
  bagStoredCn: number;
  /** Combined auxiliary carrier capacity & stored load (Floating Disc + Pack Mule + Bag of Holding). */
  auxCapacityCn: number;
  auxStoredCn: number;
  equippedCn: number;
  packCn: number;
  suppliesCn: number;
  goldCn: number;
  tier: 'light' | 'heavy' | 'overloaded';
  movePenalty: number;
  acPenalty: number;
  initPenalty: number;
  torchMult: number;
}

export interface CartTierMeta {
  tier: CartTier;
  name: string;
  shortName: string;
  costGp: number;
  minStablesLevel: number;
  capacityCn: number;
  maxSupplyUnits: number;
  shelterBonus: boolean;
  lockboxProtection: boolean;
  description: string;
}

export const CART_TIER_META: Record<CartTier, CartTierMeta> = {
  mule_cart: {
    tier: 'mule_cart',
    name: 'Two-Wheeled Mule Cart',
    shortName: 'Mule Cart',
    costGp: 150,
    minStablesLevel: 1,
    capacityCn: 8000,
    maxSupplyUnits: 24,
    shelterBonus: false,
    lockboxProtection: false,
    description:
      'Parks at every Dungeon Entrance Clearing. Holds 8,000 cn of treasure & bulky loot + 24 reserve supplies. Assign a Hireling or Warhound to guard it while delving!',
  },
  ironbound_wagon: {
    tier: 'ironbound_wagon',
    name: 'Ironbound Expedition Wagon',
    shortName: 'Expedition Wagon',
    costGp: 1500,
    minStablesLevel: 2,
    capacityCn: 25000,
    maxSupplyUnits: 48,
    shelterBonus: true,
    lockboxProtection: true,
    description:
      'Heavy 4-horse covered wagon (25,000 cn hold + 48 reserve supplies). Ironbound lockbox strongly resists bandit raids, and canvas shelter shields overland camps from storms & halves night ambushes!',
  },
};

export function createEmptyHaul(): TreasureHaul {
  return {
    cp: 0,
    sp: 0,
    ep: 0,
    gp: 0,
    pp: 0,
    gemsCount: 0,
    gemsGp: 0,
    jewelryCount: 0,
    jewelryGp: 0,
  };
}

export function cloneHaul(h?: TreasureHaul | null): TreasureHaul {
  if (!h) return createEmptyHaul();
  return {
    cp: Math.max(0, Math.round(h.cp || 0)),
    sp: Math.max(0, Math.round(h.sp || 0)),
    ep: Math.max(0, Math.round(h.ep || 0)),
    gp: Math.max(0, Math.round(h.gp || 0)),
    pp: Math.max(0, Math.round(h.pp || 0)),
    gemsCount: Math.max(0, Math.round(h.gemsCount || 0)),
    gemsGp: Math.max(0, Math.round(h.gemsGp || 0)),
    jewelryCount: Math.max(0, Math.round(h.jewelryCount || 0)),
    jewelryGp: Math.max(0, Math.round(h.jewelryGp || 0)),
  };
}

export function haulFromGp(gp: number): TreasureHaul {
  const h = createEmptyHaul();
  h.gp = Math.max(0, Math.round(gp));
  return h;
}

export function getHaulGpValue(h?: TreasureHaul | null, fallbackGp = 0): number {
  if (!h) return Math.max(0, Math.round(fallbackGp));
  return Math.round(
    h.cp / 100 + h.sp / 10 + h.ep / 2 + h.gp + h.pp * 5 + h.gemsGp + h.jewelryGp
  );
}

export function getHaulWeightCn(h?: TreasureHaul | null, fallbackGp = 0): number {
  if (!h) return Math.max(0, Math.round(fallbackGp));
  return Math.max(
    0,
    Math.round(h.cp + h.sp + h.ep + h.gp + h.pp + h.gemsCount * 1 + h.jewelryCount * 10)
  );
}

export function isHaulEmpty(h?: TreasureHaul | null): boolean {
  if (!h) return true;
  return (
    h.cp <= 0 &&
    h.sp <= 0 &&
    h.ep <= 0 &&
    h.gp <= 0 &&
    h.pp <= 0 &&
    h.gemsCount <= 0 &&
    h.jewelryCount <= 0
  );
}

export function addHauls(dst: TreasureHaul, src: TreasureHaul): void {
  dst.cp += Math.max(0, Math.round(src.cp));
  dst.sp += Math.max(0, Math.round(src.sp));
  dst.ep += Math.max(0, Math.round(src.ep));
  dst.gp += Math.max(0, Math.round(src.gp));
  dst.pp += Math.max(0, Math.round(src.pp));
  dst.gemsCount += Math.max(0, Math.round(src.gemsCount));
  dst.gemsGp += Math.max(0, Math.round(src.gemsGp));
  dst.jewelryCount += Math.max(0, Math.round(src.jewelryCount));
  dst.jewelryGp += Math.max(0, Math.round(src.jewelryGp));
}

/**
 * Returns a consistent view of the party's current carried delve haul, seamlessly absorbing
 * any legacy `state.carriedGp` deltas added by older code paths.
 */
export function getEffectiveCarriedHaul(state: CampaignState): TreasureHaul {
  const rawGp = Math.max(0, Math.round(state.carriedGp || 0));
  if (!state.carriedHaul) {
    return haulFromGp(rawGp);
  }
  const copy = cloneHaul(state.carriedHaul);
  if (rawGp === 0) {
    return createEmptyHaul();
  }
  const haulVal = getHaulGpValue(copy);
  const diff = rawGp - haulVal;
  if (diff > 0) {
    copy.gp += diff;
  } else if (diff < 0) {
    let toCut = -diff;
    const cutGp = Math.min(copy.gp, toCut);
    copy.gp -= cutGp;
    toCut -= cutGp;
    if (toCut > 0 && copy.pp > 0) {
      const cutPp = Math.min(copy.pp, Math.ceil(toCut / 5));
      copy.pp -= cutPp;
      toCut = Math.max(0, toCut - cutPp * 5);
    }
    if (toCut > 0 && copy.ep > 0) {
      const cutEp = Math.min(copy.ep, toCut * 2);
      copy.ep -= cutEp;
      toCut = Math.max(0, toCut - Math.floor(cutEp / 2));
    }
    if (toCut > 0 && copy.sp > 0) {
      const cutSp = Math.min(copy.sp, toCut * 10);
      copy.sp -= cutSp;
      toCut = Math.max(0, toCut - Math.floor(cutSp / 10));
    }
    if (toCut > 0 && copy.cp > 0) {
      const cutCp = Math.min(copy.cp, toCut * 100);
      copy.cp -= cutCp;
    }
  }
  return copy;
}

/**
 * Takes treasure from `src` up to `maxCn` weight in strict highest GP-per-cn order:
 * Gems (1 cn) -> Jewelry (10 cn) -> PP (5 GP/cn) -> GP (1 GP/cn) -> EP (0.5 GP/cn) -> SP (0.1 GP/cn) -> CP (0.01 GP/cn).
 * Mutates `src` and returns the taken haul.
 */
export function takeHaulByDensity(
  src: TreasureHaul,
  maxCn: number,
  opts?: { skipLowCoins?: boolean }
): TreasureHaul {
  const taken = createEmptyHaul();
  let rem = Math.max(0, Math.floor(maxCn));
  if (rem <= 0) return taken;

  if (src.gemsCount > 0 && rem >= 1) {
    const n = Math.min(src.gemsCount, rem);
    const val = n === src.gemsCount ? src.gemsGp : Math.round((src.gemsGp * n) / src.gemsCount);
    taken.gemsCount += n;
    taken.gemsGp += val;
    src.gemsCount -= n;
    src.gemsGp = Math.max(0, src.gemsGp - val);
    rem -= n;
  }
  if (src.jewelryCount > 0 && rem >= 10) {
    const n = Math.min(src.jewelryCount, Math.floor(rem / 10));
    const val = n === src.jewelryCount ? src.jewelryGp : Math.round((src.jewelryGp * n) / src.jewelryCount);
    taken.jewelryCount += n;
    taken.jewelryGp += val;
    src.jewelryCount -= n;
    src.jewelryGp = Math.max(0, src.jewelryGp - val);
    rem -= n * 10;
  }
  if (src.pp > 0 && rem > 0) {
    const n = Math.min(src.pp, rem);
    taken.pp += n;
    src.pp -= n;
    rem -= n;
  }
  if (src.gp > 0 && rem > 0) {
    const n = Math.min(src.gp, rem);
    taken.gp += n;
    src.gp -= n;
    rem -= n;
  }
  if (src.ep > 0 && rem > 0) {
    const n = Math.min(src.ep, rem);
    taken.ep += n;
    src.ep -= n;
    rem -= n;
  }
  if (!opts?.skipLowCoins) {
    if (src.sp > 0 && rem > 0) {
      const n = Math.min(src.sp, rem);
      taken.sp += n;
      src.sp -= n;
      rem -= n;
    }
    if (src.cp > 0 && rem > 0) {
      const n = Math.min(src.cp, rem);
      taken.cp += n;
      src.cp -= n;
      rem -= n;
    }
  }
  return taken;
}

/**
 * Sheds up to `targetCn` weight from `src` in strict LOWEST value-per-weight order:
 * CP (0.01) -> SP (0.1) -> EP (0.5) -> GP (1) -> PP (5) -> Jewelry -> Gems.
 * If `maxDensityGpPerCn` is specified, ONLY sheds entries with GP/cn strictly less than `maxDensityGpPerCn`
 * (used for Smart Swaps when looting higher-density items or treasure!).
 */
export function shedHaulWeight(
  src: TreasureHaul,
  targetCn: number,
  maxDensityGpPerCn = Infinity
): TreasureHaul {
  const shed = createEmptyHaul();
  let rem = Math.max(0, Math.ceil(targetCn));
  if (rem <= 0) return shed;

  if (0.01 < maxDensityGpPerCn && src.cp > 0 && rem > 0) {
    const n = Math.min(src.cp, rem);
    shed.cp += n;
    src.cp -= n;
    rem -= n;
  }
  if (0.1 < maxDensityGpPerCn && src.sp > 0 && rem > 0) {
    const n = Math.min(src.sp, rem);
    shed.sp += n;
    src.sp -= n;
    rem -= n;
  }
  if (0.5 < maxDensityGpPerCn && src.ep > 0 && rem > 0) {
    const n = Math.min(src.ep, rem);
    shed.ep += n;
    src.ep -= n;
    rem -= n;
  }
  if (1 < maxDensityGpPerCn && src.gp > 0 && rem > 0) {
    const n = Math.min(src.gp, rem);
    shed.gp += n;
    src.gp -= n;
    rem -= n;
  }
  if (5 < maxDensityGpPerCn && src.pp > 0 && rem > 0) {
    const n = Math.min(src.pp, rem);
    shed.pp += n;
    src.pp -= n;
    rem -= n;
  }
  if (src.jewelryCount > 0 && rem >= 10) {
    const jewDensity = src.jewelryGp / (src.jewelryCount * 10);
    if (jewDensity < maxDensityGpPerCn) {
      const n = Math.min(src.jewelryCount, Math.ceil(rem / 10));
      const val = n === src.jewelryCount ? src.jewelryGp : Math.round((src.jewelryGp * n) / src.jewelryCount);
      shed.jewelryCount += n;
      shed.jewelryGp += val;
      src.jewelryCount -= n;
      src.jewelryGp = Math.max(0, src.jewelryGp - val);
      rem = Math.max(0, rem - n * 10);
    }
  }
  if (src.gemsCount > 0 && rem >= 1) {
    const gemDensity = src.gemsGp / src.gemsCount;
    if (gemDensity < maxDensityGpPerCn) {
      const n = Math.min(src.gemsCount, rem);
      const val = n === src.gemsCount ? src.gemsGp : Math.round((src.gemsGp * n) / src.gemsCount);
      shed.gemsCount += n;
      shed.gemsGp += val;
      src.gemsCount -= n;
      src.gemsGp = Math.max(0, src.gemsGp - val);
    }
  }
  return shed;
}

/**
 * Moves bulkiest / lowest-density coins first (`cp -> sp -> ep -> gp -> pp -> jewelry -> gems`)
 * up to `maxCn` — ideal for loading an Expedition Cart while keeping lightweight gems on heroes!
 */
export function takeHaulBulkFirst(src: TreasureHaul, maxCn: number): TreasureHaul {
  const moved = createEmptyHaul();
  let rem = Math.max(0, Math.floor(maxCn));
  if (rem <= 0) return moved;

  for (const key of ['cp', 'sp', 'ep', 'gp', 'pp'] as const) {
    if (src[key] > 0 && rem > 0) {
      const n = Math.min(src[key], rem);
      moved[key] += n;
      src[key] -= n;
      rem -= n;
    }
  }
  if (src.jewelryCount > 0 && rem >= 10) {
    const n = Math.min(src.jewelryCount, Math.floor(rem / 10));
    const val = n === src.jewelryCount ? src.jewelryGp : Math.round((src.jewelryGp * n) / src.jewelryCount);
    moved.jewelryCount += n;
    moved.jewelryGp += val;
    src.jewelryCount -= n;
    src.jewelryGp = Math.max(0, src.jewelryGp - val);
    rem -= n * 10;
  }
  if (src.gemsCount > 0 && rem >= 1) {
    const n = Math.min(src.gemsCount, rem);
    const val = n === src.gemsCount ? src.gemsGp : Math.round((src.gemsGp * n) / src.gemsCount);
    moved.gemsCount += n;
    moved.gemsGp += val;
    src.gemsCount -= n;
    src.gemsGp = Math.max(0, src.gemsGp - val);
  }
  return moved;
}

export function dropDenomFromHaul(
  src: TreasureHaul,
  denom: CoinDenom | 'low_coins'
): TreasureHaul {
  const dropped = createEmptyHaul();
  if (denom === 'low_coins') {
    dropped.cp = src.cp;
    dropped.sp = src.sp;
    dropped.ep = src.ep;
    src.cp = 0;
    src.sp = 0;
    src.ep = 0;
    return dropped;
  }
  dropped[denom] = src[denom];
  src[denom] = 0;
  return dropped;
}

export function scaleHaulByMult(src: TreasureHaul, mult: number): TreasureHaul {
  if (mult <= 1) return cloneHaul(src);
  return {
    cp: Math.round(src.cp * mult),
    sp: Math.round(src.sp * mult),
    ep: Math.round(src.ep * mult),
    gp: Math.round(src.gp * mult),
    pp: Math.round(src.pp * mult),
    gemsCount: src.gemsCount,
    gemsGp: Math.round(src.gemsGp * mult),
    jewelryCount: src.jewelryCount,
    jewelryGp: Math.round(src.jewelryGp * mult),
  };
}

/**
 * Splits a target GP value into an authentic B/X–BECMI mix of coins, gems & jewelry for a given dungeon tier (1–10).
 * - Low tiers (1–2): copper/silver/gold coins + occasional modest gem.
 * - Mid tiers (3–5): silver/electrum/gold + growing platinum & gems/jewelry.
 * - High tiers (6–10): rich in gems (1 cn), jewelry (10 cn), platinum (5 GP/cn) + gold!
 */
export function generateTieredChestHaul(
  totalGp: number,
  tier: number,
  rng: SeededRng
): TreasureHaul {
  const h = createEmptyHaul();
  const target = Math.max(0, Math.round(totalGp));
  if (target <= 0) return h;

  const t = Math.max(1, Math.min(10, Math.round(tier)));
  let remGp = target;

  // High-tier jewelry (3d6*100 = avg 1,050 gp, 10 cn each)
  if (t >= 4 && remGp >= 1200) {
    const jewShare = t >= 7 ? 0.22 : t >= 5 ? 0.16 : 0.12;
    const jewBudget = Math.floor(remGp * jewShare);
    let spent = 0;
    while (spent + 500 <= jewBudget) {
      const pieceVal = (rng.int(1, 6) + rng.int(1, 6) + rng.int(1, 6)) * 100;
      if (spent + pieceVal > jewBudget + 300) break;
      h.jewelryCount += 1;
      h.jewelryGp += pieceVal;
      spent += pieceVal;
    }
    remGp = Math.max(0, remGp - spent);
  }

  // Gems (authentic BECMI d20: 10 / 50 / 100 / 500 / 1,000 gp, 1 cn each)
  if (remGp >= 100 && (t >= 2 || rng.next() < 0.45)) {
    const gemShare = t >= 7 ? 0.34 : t >= 5 ? 0.28 : t >= 3 ? 0.22 : 0.15;
    const gemBudget = Math.floor(remGp * gemShare);
    let spent = 0;
    let safety = 0;
    while (spent + 50 <= gemBudget && safety < 60) {
      safety++;
      const r = rng.int(1, 20);
      const val =
        t >= 6
          ? r <= 4 ? 100 : r <= 14 ? 500 : 1000
          : t >= 3
            ? r <= 5 ? 50 : r <= 14 ? 100 : r <= 19 ? 500 : 1000
            : r <= 8 ? 10 : r <= 16 ? 50 : 100;
      if (spent + val > gemBudget + 100) break;
      h.gemsCount += 1;
      h.gemsGp += val;
      spent += val;
    }
    remGp = Math.max(0, remGp - spent);
  }

  // Platinum pieces (5 GP = 1 cn)
  if (t >= 3 && remGp >= 150) {
    const ppShare = t >= 7 ? 0.35 : t >= 5 ? 0.28 : 0.18;
    const ppCount = Math.floor((remGp * ppShare) / 5);
    if (ppCount > 0) {
      h.pp = ppCount;
      remGp = Math.max(0, remGp - ppCount * 5);
    }
  }

  // Electrum / Silver / Copper for authentic low-to-mid dungeon bulk!
  if (t <= 5 && remGp >= 40) {
    const spShare = t <= 2 ? 0.22 : t <= 4 ? 0.12 : 0.06;
    const spGp = Math.floor(remGp * spShare);
    if (spGp > 0) {
      h.sp = spGp * 10;
      remGp = Math.max(0, remGp - spGp);
    }
  }
  if (t <= 4 && remGp >= 25) {
    const cpShare = t <= 2 ? 0.05 : 0.02;
    const cpGp = Math.max(t <= 2 ? 3 : 0, Math.floor(remGp * cpShare));
    if (cpGp > 0 && cpGp < remGp) {
      h.cp = cpGp * 100;
      remGp = Math.max(0, remGp - cpGp);
    }
  }
  if (t >= 3 && t <= 6 && remGp >= 100 && rng.next() < 0.45) {
    const epGp = Math.floor(remGp * 0.12);
    if (epGp > 0) {
      h.ep = epGp * 2;
      remGp = Math.max(0, remGp - epGp);
    }
  }

  h.gp += remGp;
  return h;
}

export function formatHaulSummary(h?: TreasureHaul | null, compact = false): string {
  if (!h || isHaulEmpty(h)) return '0 GP';
  const parts: string[] = [];
  if (h.gemsCount > 0) {
    parts.push(
      compact
        ? `${h.gemsCount} gem${h.gemsCount > 1 ? 's' : ''} (${h.gemsGp.toLocaleString()}g)`
        : `${h.gemsCount} gem${h.gemsCount > 1 ? 's' : ''} (${h.gemsGp.toLocaleString()} GP · ${h.gemsCount} cn)`
    );
  }
  if (h.jewelryCount > 0) {
    parts.push(
      compact
        ? `${h.jewelryCount} jew (${h.jewelryGp.toLocaleString()}g)`
        : `${h.jewelryCount} jewelry (${h.jewelryGp.toLocaleString()} GP · ${h.jewelryCount * 10} cn)`
    );
  }
  if (h.pp > 0) parts.push(`${h.pp.toLocaleString()} pp`);
  if (h.gp > 0) parts.push(`${h.gp.toLocaleString()} gp`);
  if (h.ep > 0) parts.push(`${h.ep.toLocaleString()} ep`);
  if (h.sp > 0) parts.push(`${h.sp.toLocaleString()} sp`);
  if (h.cp > 0) parts.push(`${h.cp.toLocaleString()} cp`);
  return parts.join(' · ');
}

export function computeCartCargoCn(cart: ExpeditionCartState): {
  loadCn: number;
  capacityCn: number;
  supplyUnits: number;
  maxSupplyUnits: number;
  itemsCn: number;
  goldCn: number;
  suppliesCn: number;
} {
  const meta = CART_TIER_META[cart.tier];
  let itemsCn = 0;
  for (const it of cart.items) itemsCn += it.weightCn;
  const haulCn = cart.haul ? getHaulWeightCn(cart.haul, cart.haulGp) : Math.max(0, cart.haulGp);
  const goldCn = haulCn + Math.max(0, cart.goldGp);
  const s = cart.supplies;
  const supplyUnits = s.torches + s.rations + s.oilFlasks + s.ironSpikes;
  const suppliesCn = s.torches * 30 + s.oilFlasks * 10 + s.ironSpikes * 5 + s.rations * 5;
  const loadCn = itemsCn + goldCn + suppliesCn;
  return {
    loadCn,
    capacityCn: meta.capacityCn,
    supplyUnits,
    maxSupplyUnits: meta.maxSupplyUnits,
    itemsCn,
    goldCn,
    suppliesCn,
  };
}

export function createInitialCart(tier: CartTier): ExpeditionCartState {
  return {
    tier,
    attached: true,
    parkedHex: null,
    parkedTownId: null,
    haulGp: 0,
    haul: createEmptyHaul(),
    goldGp: 0,
    items: [],
    supplies: {
      torches: 0,
      rations: 0,
      oilFlasks: 0,
      ironSpikes: 0,
    },
    guardMemberId: null,
    unguardedTurns: 0,
    lastRaidNotice: null,
  };
}

export function getMaxTorchCapacity(state: CampaignState): number {
  const living = state.party.filter((m) => m.alive);
  let cap = 0;
  for (const m of living) {
    if (m.kind === 'hero') {
      cap += 2;
    } else if (m.hirelingRole === 'torchbearer' || m.hirelingRole === 'porter' || m.hirelingRole === 'warhound') {
      cap += 4;
    }
  }
  if (state.supplies.hasPackMule && living.length > 0) {
    cap += 2;
  }
  return Math.max(2, cap);
}

export function computePartyEncumbrance(state: CampaignState): EncumbranceSummary {
  const living = state.party.filter((m) => m.alive);
  let capacityCn = 0;
  let equippedCn = 0;
  let packCn = 0;

  for (const m of living) {
    if (m.kind === 'hireling') {
      capacityCn += m.hirelingRole === 'porter' ? 2400 : m.hirelingRole === 'warhound' ? 200 : 1200;
    } else {
      const effStr = getEffectiveStr(m);
      const ogreCarryBonus =
        m.trinketTrait === 'ogre_strength' || m.ringTrait === 'ogre_strength' ? 600 : 0;
      // Authentic BECMI per-hero scale: 1,600 cn normal max (2,400 cn absolute immobilized ceiling at 150%)!
      capacityCn += 1600 + Math.max(0, abilityMod(effStr) * 100) + ogreCarryBonus;
    }
    const w = WEAPONS[m.weaponId];
    const bw = m.backupWeaponId ? WEAPONS[m.backupWeaponId] : undefined;
    const a = ARMORS[m.armorId];
    equippedCn += (w?.weightCn ?? 0) + (bw?.weightCn ?? 0) + (a?.weightCn ?? 0);
    if (m.hasShield) equippedCn += 60;
  }

  // Master Outfitter (Lv 3) outfits the band with Masterwork Packs (+400 cn)
  const hasMasterOutfitter = Object.values(state.world.towns).some(
    (t) => (t.buildings.outfitter?.level ?? 0) >= 3
  );
  if (hasMasterOutfitter && living.length > 0) {
    capacityCn += 400;
  }

  let bagCount = 0;
  for (const m of living) {
    if (m.trinketTrait === 'bag_of_holding' || m.ringTrait === 'bag_of_holding') {
      bagCount += 1;
    }
  }
  for (const item of state.pack) {
    if (item.trait === 'bag_of_holding') {
      bagCount += 1;
    } else {
      packCn += item.weightCn;
    }
  }

  // Supplies & unbanked coins/gems (authentic B/X–BECMI: 1 coin = 1 cn, 1 gem = 1 cn, 1 jewelry = 10 cn; ONLY Banked Gold weighs 0 cn!)
  const carriedHaul = getEffectiveCarriedHaul(state);
  const goldCn = getHaulWeightCn(carriedHaul) + Math.max(0, Math.round(state.treasuryGp || 0));
  const suppliesCn =
    state.supplies.torches * 30 +
    state.supplies.oilFlasks * 10 +
    (state.supplies.holyWaterVials ?? 0) * 10 +
    state.supplies.ironSpikes * 5 +
    (state.supplies.hasTenFootPole ? 40 : 0) +
    (state.supplies.hasThievesTools ? 10 : 0) +
    (state.supplies.hasCrowbar ? 20 : 0) +
    (state.supplies.hasSledgehammer ? 35 : 0) +
    (state.supplies.hasShovel ? 25 : 0);

  // Auxiliary weight-carrying mechanisms offload storable pack/supplies/coins so carried weight
  // does NOT count toward party encumbrance thresholds!
  // Fill zero-weight carriers first (Floating Disc → Pack Mule), then Bag of Holding (60→600 cn physical):
  const storableCn = packCn + suppliesCn + goldCn;
  const discCapacityCn = state.supplies.floatingDiscActive && living.length > 0 ? 5000 : 0;
  const discStoredCn = Math.min(storableCn, discCapacityCn);
  const remAfterDisc = storableCn - discStoredCn;

  const muleCapacityCn = state.supplies.hasPackMule && living.length > 0 ? 2000 : 0;
  const muleStoredCn = Math.min(remAfterDisc, muleCapacityCn);
  const remAfterZeroWeight = remAfterDisc - muleStoredCn;

  // Classic BECMI Bag of Holding: each bag stores up to 10,000 cn, weighing 60 cn empty → 600 cn when full!
  const bagCapacityCn = bagCount * 10000;
  const bagStoredCn = Math.min(remAfterZeroWeight, bagCapacityCn);
  const bagPhysicalCn =
    bagCount > 0 ? Math.round(bagCount * 60 + (bagStoredCn / 10000) * 540) : 0;
  const loadCn = equippedCn + (remAfterZeroWeight - bagStoredCn) + bagPhysicalCn;

  const auxCapacityCn = discCapacityCn + muleCapacityCn + bagCapacityCn;
  const auxStoredCn = discStoredCn + muleStoredCn + bagStoredCn;

  capacityCn = Math.max(800, capacityCn);
  // Authentic BECMI hard immobilized ceiling = 150% of normal party physical capacity (2,400 cn per hero)!
  const hardCapCn = Math.round(capacityCn * 1.5);
  const rawFreePhysical = Math.max(0, hardCapCn - loadCn);
  const zeroWeightFreeCn = (discCapacityCn - discStoredCn) + (muleCapacityCn - muleStoredCn);
  const bagFreeCn = Math.max(0, bagCapacityCn - bagStoredCn);
  // Filling zero-weight aux carriers adds 0 physical cn; filling bag space adds 0.054 physical cn per stored cn; overflow adds 1:1
  const maxBagAddable = bagFreeCn > 0 ? Math.min(bagFreeCn, Math.floor(rawFreePhysical / 0.054)) : 0;
  const physicalAfterBag = Math.max(0, rawFreePhysical - Math.round(maxBagAddable * 0.054));
  const lootHeadroomCn = zeroWeightFreeCn + maxBagAddable + physicalAfterBag;

  const ratio = loadCn / capacityCn;
  if (ratio > 1.0) {
    return {
      loadCn,
      capacityCn,
      hardCapCn,
      lootHeadroomCn,
      discCapacityCn,
      discStoredCn,
      muleCapacityCn,
      muleStoredCn,
      bagCapacityCn,
      bagStoredCn,
      auxCapacityCn,
      auxStoredCn,
      equippedCn,
      packCn,
      suppliesCn,
      goldCn,
      tier: 'overloaded',
      movePenalty: 2,
      acPenalty: 1,
      initPenalty: 1,
      torchMult: 2,
    };
  }
  if (ratio > 0.5) {
    return {
      loadCn,
      capacityCn,
      hardCapCn,
      lootHeadroomCn,
      discCapacityCn,
      discStoredCn,
      muleCapacityCn,
      muleStoredCn,
      bagCapacityCn,
      bagStoredCn,
      auxCapacityCn,
      auxStoredCn,
      equippedCn,
      packCn,
      suppliesCn,
      goldCn,
      tier: 'heavy',
      movePenalty: 1,
      acPenalty: 0,
      initPenalty: 0,
      torchMult: 1,
    };
  }
  return {
    loadCn,
    capacityCn,
    hardCapCn,
    lootHeadroomCn,
    discCapacityCn,
    discStoredCn,
    muleCapacityCn,
    muleStoredCn,
    bagCapacityCn,
    bagStoredCn,
    auxCapacityCn,
    auxStoredCn,
    equippedCn,
    packCn,
    suppliesCn,
    goldCn,
    tier: 'light',
    movePenalty: 0,
    acPenalty: 0,
    initPenalty: 0,
    torchMult: 1,
  };
}

/** Personal carry load & hard 150% lift cap for a single detached Solo Scout (supports Bag of Holding equipped OR in pack!). */
export function computeSoloScoutEncumbrance(
  member: PartyMember,
  soloHaulCn = 0,
  packHasBag = false
): {
  loadCn: number;
  capacityCn: number;
  hardCapCn: number;
  freeCn: number;
  bagCapacityCn: number;
  bagStoredCn: number;
  tier: 'light' | 'heavy' | 'overloaded';
} {
  const effStr = getEffectiveStr(member);
  const ogreCarryBonus =
    member.trinketTrait === 'ogre_strength' || member.ringTrait === 'ogre_strength' ? 600 : 0;
  // Authentic BECMI per-hero scale: 0–800 Light, 801–1,600 Heavy, 1,601–2,400 Overloaded, 2,400+ Immobilized!
  const capacityCn = Math.max(1200, 1600 + Math.max(0, abilityMod(effStr) * 100) + ogreCarryBonus);
  const hardCapCn = Math.round(capacityCn * 1.5);
  const w = WEAPONS[member.weaponId];
  const bw = member.backupWeaponId ? WEAPONS[member.backupWeaponId] : undefined;
  const a = ARMORS[member.armorId];
  const equippedCn = (w?.weightCn ?? 0) + (bw?.weightCn ?? 0) + (a?.weightCn ?? 0) + (member.hasShield ? 60 : 0);

  const hasBag =
    member.trinketTrait === 'bag_of_holding' ||
    member.ringTrait === 'bag_of_holding' ||
    packHasBag;
  const bagCapacityCn = hasBag ? 10000 : 0;
  const haul = Math.max(0, soloHaulCn);
  const bagStoredCn = Math.min(haul, bagCapacityCn);
  const bagPhysicalCn = hasBag ? Math.round(60 + (bagStoredCn / 10000) * 540) : 0;
  const loadCn = equippedCn + (haul - bagStoredCn) + bagPhysicalCn;

  const rawFreePhysical = Math.max(0, hardCapCn - loadCn);
  const bagFreeCn = Math.max(0, bagCapacityCn - bagStoredCn);
  const maxBagAddable = bagFreeCn > 0 ? Math.min(bagFreeCn, Math.floor(rawFreePhysical / 0.054)) : 0;
  const physicalAfterBag = Math.max(0, rawFreePhysical - Math.round(maxBagAddable * 0.054));
  const freeCn = maxBagAddable + physicalAfterBag;

  const ratio = loadCn / capacityCn;
  const tier = ratio > 1.0 ? 'overloaded' : ratio > 0.5 ? 'heavy' : 'light';
  return { loadCn, capacityCn, hardCapCn, freeCn, bagCapacityCn, bagStoredCn, tier };
}

export function getMemberMaxMoves(member: PartyMember, encumbrancePenalty = 0): number {
  let base = 4;
  if (member.kind === 'hireling') {
    base = 4;
  } else if (member.heroClass === 'thief' || member.heroClass === 'halfling') {
    base = 5;
  } else if (member.armorId === 'plate') {
    base = 3;
  }
  const hasteBonus = (member.hasteRounds ?? 0) > 0 ? 2 : 0;
  const minMoves = encumbrancePenalty >= 2 ? 1 : 2;
  return Math.max(minMoves, base + hasteBonus - encumbrancePenalty);
}

export interface DelveMomentum {
  tier: number;
  label: string;
  xpMult: number;
  goldMult: number;
  rareBonus: number;
  nextThreshold: number | null;
}

export function getDelveMomentum(streak = 0): DelveMomentum {
  if (streak >= 6) {
    return { tier: 4, label: 'x1.50', xpMult: 1.5, goldMult: 1.5, rareBonus: 0.4, nextThreshold: null };
  }
  if (streak >= 4) {
    return { tier: 3, label: 'x1.30', xpMult: 1.3, goldMult: 1.3, rareBonus: 0.25, nextThreshold: 6 };
  }
  if (streak >= 2) {
    return { tier: 2, label: 'x1.15', xpMult: 1.15, goldMult: 1.15, rareBonus: 0.12, nextThreshold: 4 };
  }
  return { tier: 1, label: 'x1.00', xpMult: 1.0, goldMult: 1.0, rareBonus: 0, nextThreshold: 2 };
}

export const MASTERY_RANK_NAMES = ['Basic', 'Skilled', 'Expert', 'Master'] as const;

/** Unify silvered weapon variants with their base weapon specialization (e.g. Silvered Dagger -> Dagger). */
export function getMasteryWeaponKey(weaponId: string): string {
  if (weaponId === 'silver_dagger') return 'dagger';
  if (weaponId === 'silver_mace') return 'mace';
  return weaponId;
}

export function getWeaponMasteryRank(member: PartyMember, weaponId = member.weaponId): number {
  const key = getMasteryWeaponKey(weaponId);
  return Math.max(member.weaponMastery?.[key] ?? 0, member.weaponMastery?.[weaponId] ?? 0);
}

export function getMasteryBonuses(member: PartyMember, weaponId = member.weaponId): {
  rank: number;
  rankName: string;
  hitBonus: number;
  dmgBonus: number;
  acParryBonus: number;
  critMinRoll: number;
} {
  const rank = Math.min(3, Math.max(0, getWeaponMasteryRank(member, weaponId)));
  return {
    rank,
    rankName: MASTERY_RANK_NAMES[rank],
    hitBonus: rank, // +0 / +1 / +2 / +3
    dmgBonus: rank, // +0 / +1 / +2 / +3
    acParryBonus: rank >= 3 ? 1 : 0,
    critMinRoll: rank >= 2 ? 19 : 20,
  };
}

export function getEffectiveStr(member: PartyMember): number {
  return member.trinketTrait === 'ogre_strength' || member.ringTrait === 'ogre_strength'
    ? Math.max(18, member.abilities.str)
    : member.abilities.str;
}

export function getMemberAc(
  member: PartyMember,
  vsLarge = false,
  acPenalty = 0,
  holdingOffhandTorch = false
): number {
  const armor = ARMORS[member.armorId] ?? ARMORS.unarmored;
  const weapon = WEAPONS[member.weaponId];
  const shieldBonus =
    member.hasShield && !weapon?.twoHanded && !holdingOffhandTorch
      ? 1 + (member.shieldMagicBonus ?? 0)
      : 0;
  const dexMod = abilityMod(member.abilities.dex);
  const guardBonus = member.guarding ? 2 : 0;
  const chargePenalty = member.chargeAcPenalty ? 2 : 0;
  const shieldSpell = (member.shieldBuffRounds ?? 0) > 0 ? 4 : 0;
  const protEvilBonus = (member.protEvilRounds ?? 0) > 0 ? 2 : 0;
  const diminishedBonus = (member.diminishedRounds ?? 0) > 0 ? 4 : 0;
  const halflingLargeBonus = vsLarge && member.heroClass === 'halfling' ? 2 : 0;
  const parryBonus = member.kind === 'hero' ? getMasteryBonuses(member).acParryBonus : 0;
  return (
    armor.baseAc +
    (member.armorMagicBonus ?? 0) +
    shieldBonus +
    (member.ringBonusAc ?? 0) +
    (member.trinketBonusAc ?? 0) +
    dexMod +
    guardBonus +
    shieldSpell +
    protEvilBonus +
    diminishedBonus +
    halflingLargeBonus +
    parryBonus -
    chargePenalty -
    acPenalty
  );
}

export function getMemberWeapon(member: PartyMember): WeaponDef {
  return WEAPONS[member.weaponId] ?? WEAPONS.dagger;
}

export function getMemberAttackBonus(
  member: PartyMember,
  forceMelee = false,
  holdingOffhandTorch = false
): number {
  const weapon = getMemberWeapon(member);
  const isRanged = !forceMelee && weapon.range > 1;
  const statMod = isRanged ? abilityMod(member.abilities.dex) : abilityMod(getEffectiveStr(member));
  const halflingMissile = isRanged && member.heroClass === 'halfling' ? 1 : 0;
  const masteryHit = member.kind === 'hero' ? getMasteryBonuses(member).hitBonus : 0;
  const blessingHit = (member.blessedDelve ? 1 : 0) + ((member.blessCombatRounds ?? 0) > 0 ? 1 : 0);
  const hasteHit = (member.hasteRounds ?? 0) > 0 ? 2 : 0;
  const invisHit = member.invisible ? 4 : 0;
  const torchTwoHandPenalty = holdingOffhandTorch && weapon.twoHanded ? -2 : 0;
  const blindPenalty = (member.blindedRounds ?? 0) > 0 ? -4 : 0;
  const stenchPenalty = (member.stenchedRounds ?? 0) > 0 ? -2 : 0;
  const snarePenalty = (member.snaredRounds ?? 0) > 0 ? -4 : 0;
  const pitCursePenalty = member.pitCursed ? -1 : 0;
  return (
    member.baseAttackBonus +
    statMod +
    (member.weaponMagicBonus ?? 0) +
    halflingMissile +
    masteryHit +
    blessingHit +
    hasteHit +
    invisHit +
    torchTwoHandPenalty +
    blindPenalty +
    stenchPenalty +
    snarePenalty +
    pitCursePenalty
  );
}

export function getClassAttackBonus(heroClass: HeroClass, level: number): number {
  if (heroClass === 'fighter' || heroClass === 'dwarf' || heroClass === 'elf') {
    return Math.min(14, level >= 8 ? Math.floor(level * 0.85) : level);
  }
  if (heroClass === 'cleric' || heroClass === 'thief' || heroClass === 'halfling') {
    return Math.min(11, Math.max(0, Math.floor((level * 2) / 3)));
  }
  return Math.min(8, Math.floor((level - 1) / 2));
}

/**
 * Authentic 1981 B/X Cleric vs. Undead Turning Table (extended cleanly through Level 10 & 9+ HD Infernal Undead!).
 * Supports optional data-driven `penalty` (e.g. Barrowmaze's Tablet of Chaos aura adds +1 to target roll).
 * Returns:
 *  - 'immune': Cleric level is too low to turn this undead tier
 *  - number (4..12): 2d6 roll needed to Turn
 *  - 'auto_turn': Automatically Turned ('T')
 *  - 'auto_destroy': Automatically Destroyed ('D' — Bosses cap at Turn/Smite, never instant-destroy!)
 */
export function getTurnUndeadRequirement(
  clericLevel: number,
  undead: Pick<MonsterEntity, 'kind' | 'hitDice' | 'boss'>,
  penalty = 0
): 'immune' | 'auto_turn' | 'auto_destroy' | number {
  let tier = 1;
  if (undead.kind === 'skeleton' || undead.kind === 'sapphire_skeleton') tier = 1;
  else if (undead.kind === 'zombie' || undead.kind === 'ravenous_zombie' || undead.kind === 'coffer_corpse') tier = 2;
  else if (undead.kind === 'ghoul' || undead.kind === 'huecuva') tier = 2;
  else if (undead.kind === 'wight') tier = Math.max(3, Math.min(9, Math.round(undead.hitDice)));
  else if (undead.kind === 'wraith') tier = 4;
  else if (undead.kind === 'mummy') tier = 5;
  else if (undead.kind === 'crypt_knight') tier = 7;
  else tier = Math.max(1, Math.min(9, Math.round(undead.hitDice)));

  // Effective delta shifts downward by `penalty` (e.g. +1 penalty raises target roll & shifts T/D by 1 tier)
  const delta = clericLevel - tier;
  if (tier === 1 && penalty === 0) {
    if (clericLevel <= 1) return 7;
    if (clericLevel <= 3) return 'auto_turn';
    return undead.boss ? 'auto_turn' : 'auto_destroy';
  }
  if (delta <= -2) return 'immune';
  if (delta === -1) {
    const req = 11 + penalty;
    return req > 12 ? 'immune' : req;
  }
  if (delta === 0) return Math.min(12, 9 + penalty);
  if (delta === 1) return Math.min(12, 7 + penalty);
  if (delta === 2) return penalty > 0 ? Math.min(12, 5 + penalty) : 'auto_turn';
  if (delta === 3 || undead.boss) return 'auto_turn';
  return 'auto_destroy';
}

export function getRoleShortLabel(member: PartyMember): string {
  if (member.kind === 'hero' && member.heroClass) {
    return CLASS_META[member.heroClass].shortLabel;
  }
  return member.hirelingRole === 'porter' ? 'PRT' : member.hirelingRole === 'warhound' ? 'HND' : 'TRC';
}

export function getRoleLabel(member: PartyMember): string {
  if (member.kind === 'hero' && member.heroClass) {
    return CLASS_META[member.heroClass].label;
  }
  return member.hirelingRole === 'porter'
    ? 'Porter'
    : member.hirelingRole === 'warhound'
      ? 'Warhound'
      : 'Torchbearer';
}

export function getClassTitle(member: PartyMember): string {
  if (member.kind === 'hero' && member.heroClass) {
    const meta = CLASS_META[member.heroClass];
    return meta.titles[Math.min(member.level, meta.titles.length - 1)] || meta.label;
  }
  return getRoleLabel(member);
}

export function getPrimeReqXpMultiplier(member: PartyMember): number {
  if (member.kind !== 'hero' || !member.heroClass) return 1;
  const score = member.abilities[CLASS_META[member.heroClass].primeReq];
  if (score >= 16) return 1.1;
  if (score >= 13) return 1.05;
  return 1;
}

export function canLevelUp(member: PartyMember): boolean {
  if (!member.alive || member.kind !== 'hero' || !member.heroClass) return false;
  return member.xp >= member.nextLevelXp && member.level < MAX_HERO_LEVEL;
}

export interface LevelUpApplyResult {
  hpGained: number;
  hpRoll: number;
  conMod: number;
  hitDie: number;
  newLevel: number;
  newTitle: string;
  newSlots: Array<{ slotIndex: number; spellLevel: number; school: 'arcane' | 'divine' }>;
}

export function applyLevelUp(member: PartyMember): LevelUpApplyResult {
  if (!member.heroClass) {
    return {
      hpGained: 0,
      hpRoll: 0,
      conMod: 0,
      hitDie: 4,
      newLevel: member.level,
      newTitle: getRoleLabel(member),
      newSlots: [],
    };
  }
  const meta = CLASS_META[member.heroClass];
  const oldSlots = getSpellSlotLevels(member);
  member.level += 1;
  const conMod = abilityMod(member.abilities.con);
  const isPostNameLevel = member.level >= 10;
  const hpRoll = isPostNameLevel ? (meta.hitDie >= 8 ? 2 : 1) : rollDie(meta.hitDie);
  const hpGained = isPostNameLevel ? hpRoll : Math.max(1, hpRoll + conMod);
  member.maxHp += hpGained;
  member.hp = member.maxHp;
  member.baseAttackBonus = getClassAttackBonus(member.heroClass, member.level);
  member.nextLevelXp = meta.xpTable[member.level + 1] ?? member.nextLevelXp * 2;
  member.masteryPoints = (member.masteryPoints ?? 0) + 1;

  const slotLevels = getSpellSlotLevels(member);
  const newSlots: Array<{ slotIndex: number; spellLevel: number; school: 'arcane' | 'divine' }> = [];
  if (meta.spellSchool === 'arcane' || meta.spellSchool === 'divine') {
    for (let i = oldSlots.length; i < slotLevels.length; i++) {
      newSlots.push({ slotIndex: i, spellLevel: slotLevels[i], school: meta.spellSchool });
    }
  }

  // Fill any newly unlocked spell slots ONLY from spells already known in the caster's spellbook!
  // (Pure Spell-Hunter B/X: MUs & Elves must discover higher-circle spells via scrolls, enemy books, libraries, archives & NPC wizards.)
  if (meta.spellSchool === 'arcane') {
    while (member.spellsMemorized.length < slotLevels.length) {
      const slotLv = slotLevels[member.spellsMemorized.length];
      const eligibleKnown = member.spellbook
        .filter((sp) => (SPELLS[sp]?.level ?? 99) <= slotLv)
        .sort((a, b) => (SPELLS[b]?.level ?? 1) - (SPELLS[a]?.level ?? 1));
      const nextSpell: SpellId =
        eligibleKnown.find((sp) => !member.spellsMemorized.includes(sp)) ??
        eligibleKnown[0] ??
        member.spellbook[0] ??
        'magic-missile';
      if (!member.spellbook.includes(nextSpell)) {
        member.spellbook.push(nextSpell);
      }
      member.spellsMemorized.push(nextSpell);
    }
    member.spellsRemaining = [...member.spellsMemorized];
  } else if (meta.spellSchool === 'divine') {
    for (const sp of DIVINE_SPELLS) {
      if (!member.spellbook.includes(sp)) member.spellbook.push(sp);
    }
    while (member.spellsMemorized.length < slotLevels.length) {
      const slotLv = slotLevels[member.spellsMemorized.length];
      const nextSpell: SpellId =
        slotLv >= 9
          ? 'miracle'
          : slotLv === 8
            ? 'sunburst'
            : slotLv === 7
              ? 'holy-word'
              : slotLv === 6
                ? 'heal'
                : slotLv === 5
                  ? 'flame-strike'
                  : slotLv === 4
                    ? 'cure-serious-wounds'
                    : slotLv === 3
                      ? 'striking'
                      : slotLv === 2
                        ? 'bless'
                        : 'cure-light-wounds';
      member.spellsMemorized.push(nextSpell);
    }
    member.spellsRemaining = [...member.spellsMemorized];
  }

  return {
    hpGained,
    hpRoll,
    conMod,
    hitDie: meta.hitDie,
    newLevel: member.level,
    newTitle: getClassTitle(member),
    newSlots,
  };
}

const HERO_NAMES: Record<HeroClass, string[]> = {
  fighter: ['Garen', 'Bram', 'Kael', 'Hilda', 'Roland', 'Talia', 'Vance', 'Orin'],
  cleric: ['Elara', 'Alden', 'Serra', 'Cedric', 'Miriam', 'Oswin', 'Lydia', 'Doran'],
  thief: ['Fen', 'Mira', 'Pip', 'Sable', 'Corvus', 'Nyx', 'Jory', 'Tamsin'],
  'magic-user': ['Aldric', 'Vesper', 'Orlo', 'Lyra', 'Theron', 'Sybil', 'Maelis', 'Zane'],
  dwarf: ['Torin', 'Dain', 'Bryn', 'Krag', 'Thora', 'Balin', 'Gimli', 'Helga'],
  elf: ['Lirael', 'Sylvan', 'Aeris', 'Caelum', 'Faelar', 'Nym', 'Tauriel', 'Vael'],
  halfling: ['Milo', 'Rosie', 'Bramble', 'Perrin', 'Tilly', 'Cade', 'Bree', 'Odo'],
};

const HIRELING_NAMES = ['Tom', 'Bram', 'Ned', 'Hob', 'Willem', 'Giles', 'Pate', 'Rolf'];

let uidCounter = 1;
export function makeId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter.toString(36)}`;
}

export function createHero(
  heroClass: HeroClass,
  rng: SeededRng,
  overrideName?: string,
  starterBoost = false
): PartyMember {
  const meta = CLASS_META[heroClass];
  const abilities: AbilityScores = {
    str: rng.roll4d6DropLowest(),
    int: rng.roll4d6DropLowest(),
    wis: rng.roll4d6DropLowest(),
    con: rng.roll4d6DropLowest(),
    dex: rng.roll4d6DropLowest(),
    cha: rng.roll4d6DropLowest(),
  };

  const minPrime = starterBoost ? 14 : 11;
  if (abilities[meta.primeReq] < minPrime) {
    abilities[meta.primeReq] = rng.int(minPrime, 16);
  }
  // Classic B/X racial minimums
  if (heroClass === 'dwarf' && abilities.con < 9) abilities.con = rng.int(11, 15);
  if (heroClass === 'elf' && abilities.int < 9) abilities.int = rng.int(11, 15);
  if (heroClass === 'halfling' && abilities.dex < 9) abilities.dex = rng.int(12, 16);

  const conMod = abilityMod(abilities.con);
  const rolledHp = starterBoost
    ? Math.max(Math.ceil(meta.hitDie * 0.75), rng.int(1, meta.hitDie))
    : rng.int(1, meta.hitDie);
  const maxHp = Math.max(2, rolledHp + conMod);

  let weaponId = 'dagger';
  let backupWeaponId: string | undefined;
  let armorId = 'unarmored';
  let hasShield = false;
  let spellbook: SpellId[] = [];
  let spellsMemorized: SpellId[] = [];
  let scrolls: SpellId[] = [];

  if (heroClass === 'fighter') {
    weaponId = 'longsword';
    backupWeaponId = 'dagger';
    armorId = starterBoost ? 'chain' : 'leather';
    hasShield = true;
  } else if (heroClass === 'cleric') {
    weaponId = 'mace';
    backupWeaponId = 'sling';
    armorId = 'chain';
    hasShield = true;
    spellbook = [...DIVINE_SPELLS];
  } else if (heroClass === 'thief') {
    weaponId = starterBoost ? 'shortbow' : 'shortsword';
    backupWeaponId = starterBoost ? 'shortsword' : 'dagger';
    armorId = 'leather';
  } else if (heroClass === 'magic-user') {
    weaponId = 'dagger';
    armorId = 'unarmored';
    const secondSpell = rng.pick<SpellId>(['magic-missile', 'light', 'shield']);
    spellbook = ['sleep', secondSpell];
    spellsMemorized = ['sleep'];
    scrolls = starterBoost ? ['magic-missile'] : [];
  } else if (heroClass === 'dwarf') {
    weaponId = 'warhammer';
    backupWeaponId = 'dagger';
    armorId = 'chain';
    hasShield = true;
  } else if (heroClass === 'elf') {
    weaponId = 'longsword';
    backupWeaponId = 'shortbow';
    armorId = 'leather';
    hasShield = true;
    const secondSpell = rng.pick<SpellId>(['sleep', 'light', 'shield']);
    spellbook = ['magic-missile', secondSpell];
    spellsMemorized = ['magic-missile'];
  } else if (heroClass === 'halfling') {
    weaponId = 'shortbow';
    backupWeaponId = 'shortsword';
    armorId = 'leather';
    hasShield = false;
  }

  const maxMoves = heroClass === 'thief' || heroClass === 'halfling' ? 5 : 4;

  return {
    id: makeId('hero'),
    name: overrideName ?? rng.pick(HERO_NAMES[heroClass]),
    kind: 'hero',
    heroClass,
    level: 1,
    xp: 0,
    nextLevelXp: meta.xpTable[2],
    abilities,
    hp: maxHp,
    maxHp,
    baseAttackBonus: getClassAttackBonus(heroClass, 1),
    weaponId,
    backupWeaponId,
    armorId,
    hasShield,
    spellbook,
    spellsMemorized: [...spellsMemorized],
    spellsRemaining: [...spellsMemorized],
    scrolls,
    alive: true,
    x: 0,
    y: 0,
    hasMoved: false,
    movesRemaining: maxMoves,
    maxMoves,
    hasActed: false,
    guarding: false,
    weaponMastery: {},
    masteryPoints: 1,
    blessedDelve: false,
    morale: 12,
  };
}

export function createHireling(
  role: HirelingRole,
  rng: SeededRng,
  overrideName?: string
): PartyMember {
  const abilities: AbilityScores = {
    str: rng.roll3d6(),
    int: rng.roll3d6(),
    wis: rng.roll3d6(),
    con: rng.roll3d6(),
    dex: rng.roll3d6(),
    cha: rng.roll3d6(),
  };
  const HOUND_NAMES = ['Fang', 'Bramble', 'Ash', 'Rook', 'Briar', 'Copper', 'Grim'];
  const isHound = role === 'warhound';
  const maxHp = isHound ? 9 : role === 'porter' ? 4 : 3;
  return {
    id: makeId('hire'),
    name: overrideName ?? rng.pick(isHound ? HOUND_NAMES : HIRELING_NAMES),
    kind: 'hireling',
    hirelingRole: role,
    level: isHound ? 1 : 0,
    xp: 0,
    nextLevelXp: 99999,
    abilities: isHound ? { str: 14, int: 4, wis: 13, con: 14, dex: 14, cha: 10 } : abilities,
    hp: maxHp,
    maxHp,
    baseAttackBonus: isHound ? 1 : 0,
    weaponId: isHound ? 'shortsword' : 'club',
    armorId: isHound ? 'leather' : 'unarmored',
    hasShield: false,
    spellbook: [],
    spellsMemorized: [],
    spellsRemaining: [],
    scrolls: [],
    alive: true,
    x: 0,
    y: 0,
    hasMoved: false,
    movesRemaining: isHound ? 6 : 4,
    maxMoves: isHound ? 6 : 4,
    hasActed: false,
    guarding: false,
    morale: isHound ? 10 : 7,
    wageGp: isHound ? 35 : role === 'porter' ? 15 : 10,
  };
}

export function createLootItem(
  rng: SeededRng,
  tier: 'minor' | 'rare'
): InventoryItem {
  if (tier === 'minor') {
    const roll = rng.int(1, 4);
    if (roll === 1) {
      return {
        id: makeId('item'),
        category: 'potion',
        templateId: 'potion_heal',
        name: 'Potion of Healing',
        unidentifiedName: 'Ruby Vial',
        identified: false,
        weightCn: 10,
        valueGp: 50,
        potionEffect: 'heal',
      };
    }
    if (roll === 2) {
      return {
        id: makeId('item'),
        category: 'potion',
        templateId: 'potion_antidote',
        name: 'Antidote Elixir',
        unidentifiedName: 'Emerald Vial',
        identified: false,
        weightCn: 10,
        valueGp: 40,
        potionEffect: 'antidote',
      };
    }
    if (roll === 3) {
      return {
        id: makeId('item'),
        category: 'scroll',
        templateId: 'scroll_mm',
        name: 'Scroll of Magic Missile',
        identified: true,
        weightCn: 5,
        valueGp: 35,
        spellId: 'magic-missile',
      };
    }
    return {
      id: makeId('item'),
      category: 'scroll',
      templateId: 'scroll_cure',
      name: 'Scroll of Cure Light Wounds',
      identified: true,
      weightCn: 5,
      valueGp: 35,
      spellId: 'cure-light-wounds',
    };
  }

  // Rare / Vault Magic Items (authentic B/X treasures worth thousands of GP!)
  const roll = rng.int(1, 5);
  if (roll === 5) {
    const highScrolls: Array<{ spellId: SpellId; name: string; gp: number }> = [
      { spellId: 'ice-storm', name: 'Scroll of Ice Storm (Lv 4)', gp: 350 },
      { spellId: 'dimension-door', name: 'Scroll of Dimension Door (Lv 4)', gp: 320 },
      { spellId: 'cloudkill', name: 'Scroll of Cloudkill (Lv 5)', gp: 460 },
      { spellId: 'cone-of-cold', name: 'Scroll of Cone of Cold (Lv 5)', gp: 460 },
      { spellId: 'cure-serious-wounds', name: 'Scroll of Cure Serious Wounds (Lv 4)', gp: 320 },
      { spellId: 'flame-strike', name: 'Scroll of Flame Strike (Lv 5)', gp: 450 },
      { spellId: 'chain-lightning', name: 'Scroll of Chain Lightning (Lv 6)', gp: 650 },
      { spellId: 'disintegrate', name: 'Scroll of Disintegrate (Lv 6)', gp: 700 },
      { spellId: 'heal', name: 'Scroll of Heal (Lv 6)', gp: 650 },
      { spellId: 'blade-barrier', name: 'Scroll of Blade Barrier (Lv 6)', gp: 620 },
      { spellId: 'delayed-blast-fireball', name: 'Scroll of Delayed Blast Fireball (Lv 7)', gp: 850 },
      { spellId: 'power-word-stun', name: 'Scroll of Power Word Stun (Lv 7)', gp: 820 },
      { spellId: 'resurrection', name: 'Scroll of Resurrection (Lv 7)', gp: 900 },
      { spellId: 'holy-word', name: 'Scroll of Holy Word (Lv 7)', gp: 840 },
      { spellId: 'horrid-wilting', name: 'Scroll of Horrid Wilting (Lv 8)', gp: 1100 },
      { spellId: 'mind-blank', name: 'Scroll of Mind Blank (Lv 8)', gp: 1050 },
      { spellId: 'sunburst', name: 'Scroll of Sunburst (Lv 8)', gp: 1100 },
      { spellId: 'mass-heal', name: 'Scroll of Mass Heal (Lv 8)', gp: 1150 },
      { spellId: 'meteor-swarm', name: 'Scroll of Meteor Swarm (Lv 9)', gp: 1500 },
      { spellId: 'time-stop', name: 'Scroll of Time Stop (Lv 9)', gp: 1600 },
      { spellId: 'power-word-kill', name: 'Scroll of Power Word Kill (Lv 9)', gp: 1650 },
      { spellId: 'miracle', name: 'Scroll of Miracle (Lv 9)', gp: 1600 },
      { spellId: 'storm-of-vengeance', name: 'Scroll of Storm of Vengeance (Lv 9)', gp: 1500 },
      { spellId: 'true-resurrection', name: 'Scroll of True Resurrection (Lv 9)', gp: 1650 },
      { spellId: 'wall-of-fire', name: 'Scroll of Wall of Fire (Lv 4)', gp: 340 },
      { spellId: 'confusion', name: 'Scroll of Confusion (Lv 4)', gp: 330 },
      { spellId: 'hold-monster', name: 'Scroll of Hold Monster (Lv 5)', gp: 460 },
      { spellId: 'stoneskin', name: 'Scroll of Stoneskin (Lv 5)', gp: 480 },
      { spellId: 'death-spell', name: 'Scroll of Death Spell (Lv 6)', gp: 680 },
      { spellId: 'prismatic-spray', name: 'Scroll of Prismatic Spray (Lv 7)', gp: 880 },
      { spellId: 'power-word-blind', name: 'Scroll of Power Word Blind (Lv 8)', gp: 1080 },
      { spellId: 'cure-critical-wounds', name: 'Scroll of Cure Critical Wounds (Lv 4)', gp: 340 },
      { spellId: 'dispel-evil', name: 'Scroll of Dispel Evil (Lv 5)', gp: 460 },
      { spellId: 'harm', name: 'Scroll of Harm (Lv 6)', gp: 680 },
      { spellId: 'destruction', name: 'Scroll of Destruction (Lv 7)', gp: 880 },
      { spellId: 'fire-storm', name: 'Scroll of Fire Storm (Lv 8)', gp: 1120 },
    ];
    const picked = rng.pick(highScrolls);
    return {
      id: makeId('item'),
      category: 'scroll',
      templateId: `scroll_${picked.spellId}`,
      name: picked.name,
      identified: true,
      weightCn: 5,
      valueGp: picked.gp,
      spellId: picked.spellId,
    };
  }
  if (roll === 1) {
    return {
      id: makeId('item'),
      category: 'weapon',
      templateId: 'longsword',
      name: 'Longsword +1 (Sunblade)',
      unidentifiedName: 'Runed Longsword',
      identified: false,
      magicBonus: 1,
      weightCn: 50,
      valueGp: 2500,
    };
  }
  if (roll === 2) {
    return {
      id: makeId('item'),
      category: 'weapon',
      templateId: 'shortsword',
      name: 'Shortsword +1 (Shadowfang)',
      unidentifiedName: 'Gleaming Shortsword',
      identified: false,
      magicBonus: 1,
      weightCn: 25,
      valueGp: 2200,
    };
  }
  if (roll === 3) {
    return {
      id: makeId('item'),
      category: 'ring',
      templateId: 'ring_prot_1',
      name: 'Ring of Protection +1',
      unidentifiedName: 'Carved Silver Ring',
      identified: false,
      magicBonus: 1,
      weightCn: 2,
      valueGp: 3500,
    };
  }
  return {
    id: makeId('item'),
    category: 'shield',
    templateId: 'shield_1',
    name: 'Shield +1 (Oakhaven Crest)',
    unidentifiedName: 'Gilded Iron Shield',
    identified: false,
    magicBonus: 1,
    weightCn: 50,
    valueGp: 2200,
  };
}

export interface MonsterTemplate {
  kind: MonsterKind;
  name: string;
  hpDiceCount: number;
  hpDiceSides: number;
  hpBonus: number;
  ac: number;
  attackBonus: number;
  damageSides: number;
  range: number;
  xpValue: number;
  morale: number;
  undead: boolean;
  unholy?: boolean;
  resistMundane?: 'half' | 'immune';
  charmedInnocent?: boolean;
  bluntVulnerable?: boolean;
  magicImmune?: boolean;
  weakFire?: boolean;
  fireImmune?: boolean;
  crownKnockout?: boolean;
  regenPerRound?: number;
  spawnOnDeath?: MonsterKind;
  recoilThreshold?: number;
  large?: boolean;
  /** Multi-tile footprint (`2` = Huge 2×2 / 4 squares). */
  size?: 1 | 2;
  /** Acute smell & hearing (Dragons): detects Invisible & sneaking foes at much wider range. */
  keenSenses?: boolean;
  boss?: boolean;
  special?: MonsterEntity['special'];
  hitDice: number;
}

export const MONSTER_TEMPLATES: Record<MonsterKind, MonsterTemplate> = {
  goblin: {
    kind: 'goblin',
    name: 'Goblin',
    hpDiceCount: 1,
    hpDiceSides: 6,
    hpBonus: 0,
    ac: 13,
    attackBonus: 0,
    damageSides: 6,
    range: 1,
    xpValue: 20,
    morale: 7,
    undead: false,
    hitDice: 1,
  },
  goblin_archer: {
    kind: 'goblin_archer',
    name: 'Goblin Archer',
    hpDiceCount: 1,
    hpDiceSides: 6,
    hpBonus: 0,
    ac: 12,
    attackBonus: 1,
    damageSides: 4,
    range: 5,
    xpValue: 25,
    morale: 7,
    undead: false,
    hitDice: 1,
  },
  skeleton: {
    kind: 'skeleton',
    name: 'Skeleton',
    hpDiceCount: 1,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 12,
    attackBonus: 0,
    damageSides: 6,
    range: 1,
    xpValue: 25,
    morale: 12,
    undead: true,
    hitDice: 1,
  },
  orc: {
    kind: 'orc',
    name: 'Orc',
    hpDiceCount: 1,
    hpDiceSides: 8,
    hpBonus: 1,
    ac: 14,
    attackBonus: 1,
    damageSides: 6,
    range: 1,
    xpValue: 40,
    morale: 8,
    undead: false,
    hitDice: 1,
  },
  ghoul: {
    kind: 'ghoul',
    name: 'Ghoul',
    hpDiceCount: 2,
    hpDiceSides: 6,
    hpBonus: 0,
    ac: 13,
    attackBonus: 1,
    damageSides: 4,
    range: 1,
    xpValue: 65,
    morale: 9,
    undead: true,
    special: 'paralyze',
    hitDice: 2,
  },
  giant_spider: {
    kind: 'giant_spider',
    name: 'Crypt Spider',
    hpDiceCount: 2,
    hpDiceSides: 6,
    hpBonus: 0,
    ac: 13,
    attackBonus: 1,
    damageSides: 4,
    range: 1,
    xpValue: 65,
    morale: 8,
    undead: false,
    special: 'poison',
    hitDice: 2,
  },
  ogre: {
    kind: 'ogre',
    name: 'Barrow Ogre',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 3,
    ac: 14,
    attackBonus: 3,
    damageSides: 10,
    range: 1,
    xpValue: 180,
    morale: 10,
    undead: false,
    large: true,
    hitDice: 4,
  },
  wight: {
    kind: 'wight',
    name: 'Barrow Wight',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 4,
    ac: 15,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 260,
    morale: 12,
    undead: true,
    resistMundane: 'half',
    special: 'paralyze',
    hitDice: 4,
  },
  // DCC #68 — The People of the Pit Monster Roster!
  cultist_gray: {
    kind: 'cultist_gray',
    name: 'Gray-Robed Cultist',
    hpDiceCount: 1,
    hpDiceSides: 6,
    hpBonus: 1,
    ac: 12,
    attackBonus: 1,
    damageSides: 6,
    range: 1,
    xpValue: 35,
    morale: 9,
    undead: false,
    unholy: true,
    spawnOnDeath: 'octo_mass',
    special: 'summon_tentacle',
    hitDice: 1,
  },
  cultist_crimson: {
    kind: 'cultist_crimson',
    name: 'Crimson-Robed Acolyte',
    hpDiceCount: 2,
    hpDiceSides: 6,
    hpBonus: 2,
    ac: 14,
    attackBonus: 2,
    damageSides: 6,
    range: 3,
    xpValue: 75,
    morale: 10,
    undead: false,
    unholy: true,
    spawnOnDeath: 'octo_mass',
    special: 'blind_coals',
    hitDice: 2,
  },
  cultist_yellow: {
    kind: 'cultist_yellow',
    name: 'Yellow-Robed Priest',
    hpDiceCount: 3,
    hpDiceSides: 6,
    hpBonus: 3,
    ac: 15,
    attackBonus: 3,
    damageSides: 8,
    range: 4,
    xpValue: 135,
    morale: 11,
    undead: false,
    unholy: true,
    spawnOnDeath: 'octo_mass',
    special: 'hatch_toan',
    hitDice: 3,
  },
  cultist_blue: {
    kind: 'cultist_blue',
    name: 'Blue-Robed Warlock',
    hpDiceCount: 5,
    hpDiceSides: 8,
    hpBonus: 6,
    ac: 16,
    attackBonus: 4,
    damageSides: 8,
    range: 5,
    xpValue: 550,
    morale: 12,
    undead: false,
    unholy: true,
    special: 'summon_tentacle',
    hitDice: 5,
  },
  octo_mass: {
    kind: 'octo_mass',
    name: 'Writhing Octo-Mass',
    hpDiceCount: 1,
    hpDiceSides: 1,
    hpBonus: 0,
    ac: 11,
    attackBonus: 1,
    damageSides: 4,
    range: 1,
    xpValue: 15,
    morale: 12,
    undead: false,
    unholy: true,
    hitDice: 1,
  },
  toan: {
    kind: 'toan',
    name: 'Blubbery Toan',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 3,
    ac: 14,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 140,
    morale: 11,
    undead: false,
    unholy: true,
    resistMundane: 'half',
    large: true,
    hitDice: 3,
  },
  giant_tentacle: {
    kind: 'giant_tentacle',
    name: 'Tentacle of Palimdybis',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 8,
    ac: 13,
    attackBonus: 4,
    damageSides: 8,
    range: 2,
    xpValue: 120,
    morale: 12,
    undead: false,
    unholy: true,
    large: true,
    recoilThreshold: 5,
    hitDice: 4,
  },
  basilisk: {
    kind: 'basilisk',
    name: 'Mineral-Horned Basilisk',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 15,
    attackBonus: 3,
    damageSides: 6,
    range: 1,
    xpValue: 185,
    morale: 9,
    undead: false,
    large: true,
    special: 'petrify_gaze',
    hitDice: 4,
  },
  devil_toad: {
    kind: 'devil_toad',
    name: 'Devil Toad of Bobugbubilz',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 6,
    ac: 15,
    attackBonus: 4,
    damageSides: 8,
    range: 1,
    xpValue: 320,
    morale: 10,
    undead: false,
    unholy: true,
    large: true,
    size: 2,
    boss: true,
    special: 'psionic_maw',
    hitDice: 4,
  },
  mindless_ghost: {
    kind: 'mindless_ghost',
    name: 'Mindless Pit Ghost',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 130,
    morale: 12,
    undead: true,
    resistMundane: 'immune',
    special: 'drain_stamina',
    hitDice: 2,
  },
  mineral_muncher: {
    kind: 'mineral_muncher',
    name: 'Mineral-Muncher',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 4,
    ac: 16,
    attackBonus: 3,
    damageSides: 6,
    range: 4,
    xpValue: 175,
    morale: 9,
    undead: false,
    large: true,
    special: 'gravel_cone',
    hitDice: 3,
  },
  pit_person: {
    kind: 'pit_person',
    name: 'Pit-Dweller',
    hpDiceCount: 2,
    hpDiceSides: 6,
    hpBonus: 2,
    ac: 13,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 65,
    morale: 10,
    undead: false,
    unholy: true,
    hitDice: 2,
  },
  pit_assassin: {
    kind: 'pit_assassin',
    name: 'Purple Pit Assassin',
    hpDiceCount: 3,
    hpDiceSides: 6,
    hpBonus: 3,
    ac: 15,
    attackBonus: 3,
    damageSides: 6,
    range: 3,
    xpValue: 145,
    morale: 11,
    undead: false,
    unholy: true,
    spawnOnDeath: 'octo_mass',
    special: 'assassin_venom',
    hitDice: 3,
  },
  // Classic Low-Level B/X Monster Pack (B1: In Search of the Unknown & future TSR modules!)
  kobold: {
    kind: 'kobold',
    name: 'Kobold',
    hpDiceCount: 1,
    hpDiceSides: 4,
    hpBonus: 0,
    ac: 12,
    attackBonus: 0,
    damageSides: 4,
    range: 1,
    xpValue: 12,
    morale: 6,
    undead: false,
    hitDice: 1,
  },
  hobgoblin: {
    kind: 'hobgoblin',
    name: 'Hobgoblin',
    hpDiceCount: 1,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 14,
    attackBonus: 1,
    damageSides: 8,
    range: 1,
    xpValue: 45,
    morale: 9,
    undead: false,
    hitDice: 2,
  },
  gnoll: {
    kind: 'gnoll',
    name: 'Gnoll',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 2,
    damageSides: 8,
    range: 1,
    xpValue: 65,
    morale: 8,
    undead: false,
    hitDice: 2,
  },
  troglodyte: {
    kind: 'troglodyte',
    name: 'Troglodyte',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 75,
    morale: 9,
    undead: false,
    special: 'stench',
    hitDice: 2,
  },
  bandit: {
    kind: 'bandit',
    name: 'Bandit',
    hpDiceCount: 1,
    hpDiceSides: 6,
    hpBonus: 1,
    ac: 13,
    attackBonus: 1,
    damageSides: 6,
    range: 1,
    xpValue: 30,
    morale: 8,
    undead: false,
    hitDice: 1,
  },
  berserker: {
    kind: 'berserker',
    name: 'Berserker',
    hpDiceCount: 1,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 13,
    attackBonus: 2,
    damageSides: 8,
    range: 1,
    xpValue: 55,
    morale: 12,
    undead: false,
    hitDice: 2,
  },
  gnome: {
    kind: 'gnome',
    name: 'Gnome Scout',
    hpDiceCount: 1,
    hpDiceSides: 6,
    hpBonus: 1,
    ac: 14,
    attackBonus: 1,
    damageSides: 6,
    range: 1,
    xpValue: 35,
    morale: 8,
    undead: false,
    hitDice: 1,
  },
  zombie: {
    kind: 'zombie',
    name: 'Zombie',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 11,
    attackBonus: 1,
    damageSides: 8,
    range: 1,
    xpValue: 50,
    morale: 12,
    undead: true,
    hitDice: 2,
  },
  giant_rat: {
    kind: 'giant_rat',
    name: 'Giant Rat',
    hpDiceCount: 1,
    hpDiceSides: 4,
    hpBonus: 0,
    ac: 12,
    attackBonus: 0,
    damageSides: 3,
    range: 1,
    xpValue: 15,
    morale: 8,
    undead: false,
    special: 'disease',
    hitDice: 1,
  },
  giant_centipede: {
    kind: 'giant_centipede',
    name: 'Giant Centipede',
    hpDiceCount: 1,
    hpDiceSides: 4,
    hpBonus: 0,
    ac: 11,
    attackBonus: 0,
    damageSides: 3,
    range: 1,
    xpValue: 18,
    morale: 7,
    undead: false,
    special: 'weak_poison',
    hitDice: 1,
  },
  stirge: {
    kind: 'stirge',
    name: 'Stirge',
    hpDiceCount: 1,
    hpDiceSides: 6,
    hpBonus: 0,
    ac: 13,
    attackBonus: 2,
    damageSides: 4,
    range: 1,
    xpValue: 40,
    morale: 9,
    undead: false,
    special: 'blood_drain',
    hitDice: 1,
  },
  carrion_crawler: {
    kind: 'carrion_crawler',
    name: 'Carrion Crawler',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 13,
    attackBonus: 2,
    damageSides: 4,
    range: 1,
    xpValue: 125,
    morale: 9,
    undead: false,
    large: true,
    special: 'paralyze',
    hitDice: 3,
  },
  shrieker: {
    kind: 'shrieker',
    name: 'Shrieker Fungus',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 12,
    attackBonus: 0,
    damageSides: 1,
    range: 1,
    xpValue: 45,
    morale: 12,
    undead: false,
    special: 'shriek_alarm',
    hitDice: 2,
  },
  ochre_jelly: {
    kind: 'ochre_jelly',
    name: 'Ochre Jelly',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 12,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 140,
    morale: 12,
    undead: false,
    weakFire: true,
    special: 'ooze_dissolve',
    hitDice: 3,
  },
  green_slime: {
    kind: 'green_slime',
    name: 'Green Slime',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 4,
    ac: 10,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 130,
    morale: 12,
    undead: false,
    resistMundane: 'half',
    weakFire: true,
    special: 'ooze_dissolve',
    hitDice: 2,
  },
  // Classic B2: The Keep on the Borderlands Iconic Monster Pack (9 D&D legends!)
  bugbear: {
    kind: 'bugbear',
    name: 'Bugbear',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 1,
    ac: 14,
    attackBonus: 2,
    damageSides: 8,
    range: 1,
    xpValue: 110,
    morale: 9,
    undead: false,
    large: true,
    hitDice: 3,
  },
  owlbear: {
    kind: 'owlbear',
    name: 'Owlbear',
    hpDiceCount: 5,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 15,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 260,
    morale: 9,
    undead: false,
    large: true,
    special: 'hug_claw',
    hitDice: 5,
  },
  minotaur: {
    kind: 'minotaur',
    name: 'Minotaur',
    hpDiceCount: 6,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 4,
    damageSides: 8,
    range: 1,
    xpValue: 350,
    morale: 12,
    undead: false,
    large: true,
    special: 'gore_charge',
    hitDice: 6,
  },
  gelatinous_cube: {
    kind: 'gelatinous_cube',
    name: 'Gelatinous Cube',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 12,
    attackBonus: 2,
    damageSides: 8,
    range: 1,
    xpValue: 185,
    morale: 12,
    undead: false,
    large: true,
    weakFire: true,
    special: 'engulf_paralyze',
    hitDice: 4,
  },
  gray_ooze: {
    kind: 'gray_ooze',
    name: 'Gray Ooze',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 12,
    attackBonus: 2,
    damageSides: 8,
    range: 1,
    xpValue: 145,
    morale: 12,
    undead: false,
    weakFire: true,
    special: 'corrode_acid',
    hitDice: 3,
  },
  medusa: {
    kind: 'medusa',
    name: 'Medusa',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 12,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 280,
    morale: 8,
    undead: false,
    special: 'medusa_gaze',
    hitDice: 4,
  },
  lizard_man: {
    kind: 'lizard_man',
    name: 'Lizard Man',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 1,
    ac: 15,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 70,
    morale: 12,
    undead: false,
    hitDice: 2,
  },
  mountain_lion: {
    kind: 'mountain_lion',
    name: 'Mountain Lion',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 14,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 110,
    morale: 8,
    undead: false,
    special: 'pounce',
    hitDice: 3,
  },
  fire_beetle: {
    kind: 'fire_beetle',
    name: 'Giant Fire Beetle',
    hpDiceCount: 1,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 16,
    attackBonus: 1,
    damageSides: 6,
    range: 1,
    xpValue: 35,
    morale: 7,
    undead: false,
    special: 'fire_gland_drop',
    hitDice: 1,
  },
  // Classic B3: Palace of the Silver Princess Iconic & Exclusive Monster Pack (10 legends!)
  decapus: {
    kind: 'decapus',
    name: 'Decapus',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 3,
    damageSides: 8,
    range: 2,
    xpValue: 260,
    morale: 9,
    undead: false,
    large: true,
    special: 'tentacle_grab',
    hitDice: 4,
  },
  archer_bush: {
    kind: 'archer_bush',
    name: 'Archer Bush',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 12,
    attackBonus: 2,
    damageSides: 6,
    range: 4,
    xpValue: 80,
    morale: 12,
    undead: false,
    weakFire: true,
    special: 'thorn_spray',
    hitDice: 2,
  },
  vampire_rose: {
    kind: 'vampire_rose',
    name: 'Vampire Rose Bush',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 13,
    attackBonus: 3,
    damageSides: 8,
    range: 2,
    xpValue: 240,
    morale: 12,
    undead: false,
    large: true,
    weakFire: true,
    special: 'hypnotic_drain',
    hitDice: 4,
  },
  cave_locust: {
    kind: 'cave_locust',
    name: 'Giant Cave Locust',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 15,
    attackBonus: 2,
    damageSides: 4,
    range: 2,
    xpValue: 65,
    morale: 6,
    undead: false,
    special: 'locust_spit',
    hitDice: 2,
  },
  werewolf: {
    kind: 'werewolf',
    name: 'Werewolf',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 240,
    morale: 8,
    undead: false,
    resistMundane: 'immune',
    hitDice: 4,
  },
  doppelganger: {
    kind: 'doppelganger',
    name: 'Doppelganger',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 3,
    damageSides: 10,
    range: 1,
    xpValue: 260,
    morale: 10,
    undead: false,
    special: 'surprise_strike',
    hitDice: 4,
  },
  white_ape: {
    kind: 'white_ape',
    name: 'White Ape',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 13,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 175,
    morale: 7,
    undead: false,
    large: true,
    hitDice: 4,
  },
  living_statue: {
    kind: 'living_statue',
    name: 'Living Iron Statue',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 17,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 240,
    morale: 12,
    undead: false,
    special: 'iron_absorb',
    hitDice: 4,
  },
  spitting_cobra: {
    kind: 'spitting_cobra',
    name: 'Spitting Cobra',
    hpDiceCount: 1,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 13,
    attackBonus: 1,
    damageSides: 4,
    range: 3,
    xpValue: 45,
    morale: 7,
    undead: false,
    special: 'blind_spit',
    hitDice: 1,
  },
  yellow_mold: {
    kind: 'yellow_mold',
    name: 'Yellow Mold Patch',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 10,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 135,
    morale: 12,
    undead: false,
    resistMundane: 'immune',
    weakFire: true,
    special: 'yellow_spores',
    hitDice: 2,
  },
  // Classic B4: The Lost City (Cynidicea) Iconic & Expert Monster Pack (10 legends!)
  banshee: {
    kind: 'banshee',
    name: 'Banshee',
    hpDiceCount: 5,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 16,
    attackBonus: 4,
    damageSides: 6,
    range: 3,
    xpValue: 380,
    morale: 12,
    undead: false,
    resistMundane: 'immune',
    special: 'banshee_wail',
    hitDice: 5,
  },
  werefox: {
    kind: 'werefox',
    name: 'Werefox',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 14,
    attackBonus: 3,
    damageSides: 6,
    range: 2,
    xpValue: 210,
    morale: 8,
    undead: false,
    resistMundane: 'immune',
    special: 'fox_charm',
    hitDice: 3,
  },
  polymar: {
    kind: 'polymar',
    name: 'Polymar',
    hpDiceCount: 6,
    hpDiceSides: 8,
    hpBonus: 4,
    ac: 12,
    attackBonus: 4,
    damageSides: 8,
    range: 1,
    xpValue: 420,
    morale: 10,
    undead: false,
    large: true,
    special: 'polymar_ambush',
    hitDice: 6,
  },
  shadow: {
    kind: 'shadow',
    name: 'Shadow',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 13,
    attackBonus: 2,
    damageSides: 4,
    range: 1,
    xpValue: 145,
    morale: 12,
    undead: true,
    resistMundane: 'immune',
    special: 'strength_drain',
    hitDice: 2,
  },
  gargoyle: {
    kind: 'gargoyle',
    name: 'Gargoyle',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 15,
    attackBonus: 3,
    damageSides: 6,
    range: 1,
    xpValue: 240,
    morale: 11,
    undead: false,
    resistMundane: 'immune',
    special: 'claw_rake',
    hitDice: 4,
  },
  killer_bee: {
    kind: 'killer_bee',
    name: 'Giant Killer Bee',
    hpDiceCount: 1,
    hpDiceSides: 4,
    hpBonus: 1,
    ac: 13,
    attackBonus: 1,
    damageSides: 3,
    range: 1,
    xpValue: 35,
    morale: 9,
    undead: false,
    special: 'bee_sting',
    hitDice: 1,
  },
  thoul: {
    kind: 'thoul',
    name: 'Thoul',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 3,
    damageSides: 6,
    range: 1,
    xpValue: 190,
    morale: 10,
    undead: false,
    weakFire: true,
    regenPerRound: 1,
    special: 'paralyze',
    hitDice: 3,
  },
  mummy: {
    kind: 'mummy',
    name: 'Mummy',
    hpDiceCount: 5,
    hpDiceSides: 8,
    hpBonus: 1,
    ac: 16,
    attackBonus: 4,
    damageSides: 10,
    range: 1,
    xpValue: 380,
    morale: 12,
    undead: true,
    resistMundane: 'half',
    weakFire: true,
    special: 'mummy_rot',
    hitDice: 5,
  },
  troll: {
    kind: 'troll',
    name: 'Troll',
    hpDiceCount: 6,
    hpDiceSides: 8,
    hpBonus: 3,
    ac: 15,
    attackBonus: 4,
    damageSides: 10,
    range: 1,
    xpValue: 460,
    morale: 10,
    undead: false,
    large: true,
    weakFire: true,
    regenPerRound: 3,
    hitDice: 6,
  },
  zargon: {
    kind: 'zargon',
    name: 'Zargon',
    hpDiceCount: 12,
    hpDiceSides: 6,
    hpBonus: 12,
    ac: 17,
    attackBonus: 5,
    damageSides: 10,
    range: 2,
    xpValue: 1400,
    morale: 12,
    undead: false,
    unholy: true,
    large: true,
    size: 2,
    boss: true,
    special: 'zargon_tentacles',
    hitDice: 12,
  },
  // B5: Horror on the Hill Exclusive Monsters + Classic Red Dragon!
  piranha_bird: {
    kind: 'piranha_bird',
    name: 'Piranha Bird',
    hpDiceCount: 1,
    hpDiceSides: 6,
    hpBonus: 0,
    ac: 14,
    attackBonus: 1,
    damageSides: 6,
    range: 1,
    xpValue: 30,
    morale: 7,
    undead: false,
    special: 'flock_shriek',
    hitDice: 1,
  },
  steam_weevil: {
    kind: 'steam_weevil',
    name: 'Steam Weevil Swarm',
    hpDiceCount: 2,
    hpDiceSides: 6,
    hpBonus: 0,
    ac: 14,
    attackBonus: 2,
    damageSides: 4,
    range: 1,
    xpValue: 75,
    morale: 9,
    undead: false,
    special: 'steam_burn',
    hitDice: 2,
  },
  lava_lizard: {
    kind: 'lava_lizard',
    name: 'Lava Lizard',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 17,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 175,
    morale: 9,
    undead: false,
    large: true,
    special: 'lava_bite',
    hitDice: 3,
  },
  robber_fly: {
    kind: 'robber_fly',
    name: 'Giant Robber Fly',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 2,
    damageSides: 8,
    range: 1,
    xpValue: 65,
    morale: 8,
    undead: false,
    hitDice: 2,
  },
  red_dragon: {
    kind: 'red_dragon',
    name: 'Young Red Dragon',
    hpDiceCount: 7,
    hpDiceSides: 6,
    hpBonus: 12,
    ac: 19,
    attackBonus: 5,
    damageSides: 10,
    range: 3,
    xpValue: 1350,
    morale: 10,
    undead: false,
    large: true,
    size: 2,
    keenSenses: true,
    boss: true,
    fireImmune: true,
    special: 'dragon_fire_breath',
    hitDice: 7,
  },
  adult_red_dragon: {
    kind: 'adult_red_dragon',
    name: 'Adult Red Dragon',
    hpDiceCount: 10,
    hpDiceSides: 8,
    hpBonus: 10,
    ac: 20,
    attackBonus: 8,
    damageSides: 12,
    range: 4,
    xpValue: 2300,
    morale: 10,
    undead: false,
    large: true,
    size: 2,
    keenSenses: true,
    boss: true,
    fireImmune: true,
    special: 'adult_red_dragon_breath',
    hitDice: 10,
  },
  sirenflower: {
    kind: 'sirenflower',
    name: 'Sirenflower',
    hpDiceCount: 5,
    hpDiceSides: 6,
    hpBonus: 6,
    ac: 11,
    attackBonus: 4,
    damageSides: 4,
    range: 1,
    xpValue: 300,
    morale: 12,
    undead: false,
    large: true,
    weakFire: true,
    special: 'siren_snare',
    hitDice: 5,
  },
  // B7: Rahasia — Temple of Gray Mountain & Elyas' Tower Monsters
  siswa: {
    kind: 'siswa',
    name: 'Charmed Siswa',
    hpDiceCount: 1,
    hpDiceSides: 6,
    hpBonus: 1,
    ac: 12,
    attackBonus: 1,
    damageSides: 8,
    range: 1,
    xpValue: 25,
    morale: 8,
    undead: false,
    charmedInnocent: true,
    hitDice: 1,
  },
  siswa_guard: {
    kind: 'siswa_guard',
    name: 'Charmed Siswa Guard',
    hpDiceCount: 2,
    hpDiceSides: 6,
    hpBonus: 2,
    ac: 16,
    attackBonus: 2,
    damageSides: 8,
    range: 1,
    xpValue: 45,
    morale: 10,
    undead: false,
    charmedInnocent: true,
    hitDice: 2,
  },
  water_weird: {
    kind: 'water_weird',
    name: 'Water Weird',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 15,
    attackBonus: 3,
    damageSides: 6,
    range: 2,
    xpValue: 135,
    morale: 12,
    undead: false,
    bluntVulnerable: true,
    special: 'drown_grab',
    hitDice: 3,
  },
  black_panther: {
    kind: 'black_panther',
    name: 'Black Panther',
    hpDiceCount: 4,
    hpDiceSides: 6,
    hpBonus: 2,
    ac: 16,
    attackBonus: 4,
    damageSides: 8,
    range: 1,
    xpValue: 125,
    morale: 8,
    undead: false,
    special: 'panther_rake',
    hitDice: 4,
  },
  bone_golem: {
    kind: 'bone_golem',
    name: 'Four-Armed Bone Golem',
    hpDiceCount: 8,
    hpDiceSides: 6,
    hpBonus: 8,
    ac: 18,
    attackBonus: 7,
    damageSides: 8,
    range: 1,
    xpValue: 1750,
    morale: 12,
    undead: false,
    resistMundane: 'immune',
    magicImmune: true,
    large: true,
    boss: true,
    special: 'bone_flurry',
    hitDice: 8,
  },
  witch_sister: {
    kind: 'witch_sister',
    name: 'Possessed Witch-Sister',
    hpDiceCount: 2,
    hpDiceSides: 4,
    hpBonus: 3,
    ac: 11,
    attackBonus: 2,
    damageSides: 4,
    range: 3,
    xpValue: 125,
    morale: 8,
    undead: false,
    charmedInnocent: true,
    special: 'witch_hex',
    hitDice: 2,
  },
  tarantella: {
    kind: 'tarantella',
    name: 'Tarantella Spider',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 15,
    attackBonus: 4,
    damageSides: 8,
    range: 1,
    xpValue: 175,
    morale: 8,
    undead: false,
    special: 'tarantella_dance',
    hitDice: 4,
  },
  green_dragon: {
    kind: 'green_dragon',
    name: 'Arena Green Dragon',
    hpDiceCount: 8,
    hpDiceSides: 6,
    hpBonus: 12,
    ac: 18,
    attackBonus: 6,
    damageSides: 10,
    range: 3,
    xpValue: 1750,
    morale: 9,
    undead: false,
    large: true,
    size: 2,
    keenSenses: true,
    boss: true,
    special: 'dragon_gas_breath',
    hitDice: 8,
  },
  ular_taman: {
    kind: 'ular_taman',
    name: 'Ular-Taman (Temple Guardian)',
    hpDiceCount: 6,
    hpDiceSides: 6,
    hpBonus: 10,
    ac: 18,
    attackBonus: 5,
    damageSides: 8,
    range: 1,
    xpValue: 275,
    morale: 10,
    undead: false,
    large: true,
    size: 2,
    hitDice: 6,
  },
  // B8: Journey to the Rock (1984) — Overland Trails, Ghost City of Tuma & Hall of The Rock
  harpy: {
    kind: 'harpy',
    name: 'Harpy',
    hpDiceCount: 3,
    hpDiceSides: 6,
    hpBonus: 2,
    ac: 13,
    attackBonus: 3,
    damageSides: 6,
    range: 2,
    xpValue: 125,
    morale: 7,
    undead: false,
    special: 'harpy_song',
    hitDice: 3,
  },
  chameleon_man: {
    kind: 'chameleon_man',
    name: 'Chameleon Man',
    hpDiceCount: 2,
    hpDiceSides: 6,
    hpBonus: 1,
    ac: 11,
    attackBonus: 2,
    damageSides: 4,
    range: 1,
    xpValue: 55,
    morale: 8,
    undead: false,
    special: 'chameleon_blink',
    hitDice: 2,
  },
  winged_warrior: {
    kind: 'winged_warrior',
    name: 'Winged Warrior of Tuma',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 15,
    attackBonus: 3,
    damageSides: 6,
    range: 1,
    xpValue: 115,
    morale: 11,
    undead: false,
    magicImmune: true,
    special: 'wing_slash',
    hitDice: 2,
  },
  ghostly_horseman: {
    kind: 'ghostly_horseman',
    name: 'Ghostly Horseman of Tuma',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 4,
    ac: 16,
    attackBonus: 4,
    damageSides: 8,
    range: 1,
    xpValue: 185,
    morale: 12,
    undead: true,
    special: 'fear_blade',
    hitDice: 3,
  },
  sand_spider: {
    kind: 'sand_spider',
    name: 'Burrowing Sand Spider',
    hpDiceCount: 2,
    hpDiceSides: 6,
    hpBonus: 2,
    ac: 14,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 85,
    morale: 8,
    undead: false,
    special: 'paralyze',
    hitDice: 2,
  },
  rock_man: {
    kind: 'rock_man',
    name: 'Granite Rock Man',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 18,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 165,
    morale: 10,
    undead: false,
    fireImmune: true,
    large: true,
    hitDice: 3,
  },
  crone_of_chaos: {
    kind: 'crone_of_chaos',
    name: 'The Crone of Chaos',
    hpDiceCount: 6,
    hpDiceSides: 6,
    hpBonus: 4,
    ac: 13,
    attackBonus: 5,
    damageSides: 8,
    range: 2,
    xpValue: 500,
    morale: 11,
    undead: false,
    unholy: true,
    boss: true,
    special: 'crone_sorcery',
    hitDice: 6,
  },
  dagger_of_sorcery: {
    kind: 'dagger_of_sorcery',
    name: 'Dagger of Sorcery',
    hpDiceCount: 1,
    hpDiceSides: 1,
    hpBonus: 0,
    ac: 18,
    attackBonus: 4,
    damageSides: 4,
    range: 1,
    xpValue: 45,
    morale: 12,
    undead: false,
    special: 'dagger_dizzy',
    hitDice: 1,
  },
  king_statue: {
    kind: 'king_statue',
    name: 'Living King Statue of Tuma',
    hpDiceCount: 4,
    hpDiceSides: 6,
    hpBonus: 2,
    ac: 16,
    attackBonus: 4,
    damageSides: 8,
    range: 1,
    xpValue: 240,
    morale: 12,
    undead: false,
    crownKnockout: true,
    large: true,
    size: 2,
    hitDice: 4,
  },
  // B9: Castle Caldwell and Beyond (1985) Monsters
  wolf: {
    kind: 'wolf',
    name: 'Hungry Wolf',
    hpDiceCount: 2,
    hpDiceSides: 6,
    hpBonus: 4,
    ac: 13,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 45,
    morale: 7,
    undead: false,
    hitDice: 2,
  },
  giant_shrew: {
    kind: 'giant_shrew',
    name: 'Giant Shrew',
    hpDiceCount: 1,
    hpDiceSides: 6,
    hpBonus: 2,
    ac: 16,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 45,
    morale: 10,
    undead: false,
    special: 'shrew_ferocity',
    hitDice: 1,
  },
  wood_golem: {
    kind: 'wood_golem',
    name: 'Wood Golem',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 4,
    ac: 13,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 135,
    morale: 12,
    undead: false,
    resistMundane: 'immune',
    magicImmune: true,
    weakFire: true,
    hitDice: 3,
  },
  black_dragon: {
    kind: 'black_dragon',
    name: 'Young Black Dragon',
    hpDiceCount: 7,
    hpDiceSides: 4,
    hpBonus: 6,
    ac: 17,
    attackBonus: 5,
    damageSides: 10,
    range: 3,
    xpValue: 1250,
    morale: 8,
    undead: false,
    large: true,
    size: 2,
    keenSenses: true,
    boss: true,
    special: 'dragon_acid_breath',
    hitDice: 7,
  },
  coffer_corpse: {
    kind: 'coffer_corpse',
    name: 'Coffer Corpse',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 12,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 65,
    morale: 12,
    undead: true,
    resistMundane: 'half',
    hitDice: 2,
  },
  ravenous_zombie: {
    kind: 'ravenous_zombie',
    name: 'Ravenous Dead',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 4,
    ac: 12,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 55,
    morale: 12,
    undead: true,
    special: 'disease',
    hitDice: 2,
  },
  sapphire_skeleton: {
    kind: 'sapphire_skeleton',
    name: 'Sapphire Skeleton',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 50,
    morale: 12,
    undead: true,
    hitDice: 2,
  },
  huecuva: {
    kind: 'huecuva',
    name: 'Huecuva',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 16,
    attackBonus: 3,
    damageSides: 6,
    range: 1,
    xpValue: 75,
    morale: 11,
    undead: true,
    special: 'disease',
    hitDice: 2,
  },
  mongrelman: {
    kind: 'mongrelman',
    name: 'Mongrelman',
    hpDiceCount: 2,
    hpDiceSides: 8,
    hpBonus: 0,
    ac: 14,
    attackBonus: 2,
    damageSides: 6,
    range: 1,
    xpValue: 35,
    morale: 7,
    undead: false,
    hitDice: 2,
  },
  barrow_harpy: {
    kind: 'barrow_harpy',
    name: 'Barrow Harpy',
    hpDiceCount: 3,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 13,
    attackBonus: 3,
    damageSides: 6,
    range: 1,
    xpValue: 95,
    morale: 8,
    undead: false,
    special: 'harpy_song',
    hitDice: 3,
  },
  tomb_robber: {
    kind: 'tomb_robber',
    name: 'Tomb-Robber',
    hpDiceCount: 1,
    hpDiceSides: 8,
    hpBonus: 1,
    ac: 13,
    attackBonus: 1,
    damageSides: 6,
    range: 1,
    xpValue: 20,
    morale: 7,
    undead: false,
    hitDice: 1,
  },
  wraith: {
    kind: 'wraith',
    name: 'Wraith',
    hpDiceCount: 4,
    hpDiceSides: 8,
    hpBonus: 2,
    ac: 16,
    attackBonus: 4,
    damageSides: 6,
    range: 1,
    xpValue: 225,
    morale: 12,
    undead: true,
    resistMundane: 'immune',
    special: 'drain_stamina',
    hitDice: 4,
  },
  crypt_knight: {
    kind: 'crypt_knight',
    name: 'Crypt Knight',
    hpDiceCount: 7,
    hpDiceSides: 8,
    hpBonus: 4,
    ac: 18,
    attackBonus: 7,
    damageSides: 10,
    range: 1,
    xpValue: 750,
    morale: 12,
    undead: true,
    resistMundane: 'half',
    hitDice: 7,
  },
};

export function getDefaultFactionForKind(kind: MonsterKind): MonsterFaction {
  if (
    kind === 'goblin' ||
    kind === 'goblin_archer' ||
    kind === 'orc' ||
    kind === 'kobold' ||
    kind === 'hobgoblin' ||
    kind === 'gnoll' ||
    kind === 'troglodyte' ||
    kind === 'bugbear' ||
    kind === 'thoul'
  ) {
    return 'goblinoid';
  }
  if (
    kind === 'bandit' ||
    kind === 'berserker' ||
    kind === 'gnome' ||
    kind === 'lizard_man' ||
    kind === 'werewolf' ||
    kind === 'werefox' ||
    kind === 'siswa' ||
    kind === 'siswa_guard' ||
    kind === 'chameleon_man' ||
    kind === 'rock_man' ||
    kind === 'mongrelman' ||
    kind === 'tomb_robber'
  ) {
    return 'humanoid';
  }
  if (kind === 'ogre' || kind === 'minotaur' || kind === 'troll') return 'giant';
  if (
    kind === 'giant_spider' ||
    kind === 'basilisk' ||
    kind === 'mineral_muncher' ||
    kind === 'giant_rat' ||
    kind === 'giant_centipede' ||
    kind === 'stirge' ||
    kind === 'carrion_crawler' ||
    kind === 'shrieker' ||
    kind === 'owlbear' ||
    kind === 'mountain_lion' ||
    kind === 'fire_beetle' ||
    kind === 'archer_bush' ||
    kind === 'cave_locust' ||
    kind === 'white_ape' ||
    kind === 'spitting_cobra' ||
    kind === 'killer_bee' ||
    kind === 'piranha_bird' ||
    kind === 'steam_weevil' ||
    kind === 'lava_lizard' ||
    kind === 'robber_fly' ||
    kind === 'black_panther' ||
    kind === 'tarantella' ||
    kind === 'sand_spider' ||
    kind === 'wolf' ||
    kind === 'giant_shrew'
  ) {
    return 'vermin';
  }
  if (kind === 'ochre_jelly' || kind === 'green_slime' || kind === 'gelatinous_cube' || kind === 'gray_ooze' || kind === 'yellow_mold') return 'ooze';
  if (
    kind === 'cultist_gray' ||
    kind === 'cultist_crimson' ||
    kind === 'cultist_yellow' ||
    kind === 'cultist_blue' ||
    kind === 'pit_person' ||
    kind === 'pit_assassin' ||
    kind === 'witch_sister'
  ) {
    return 'cult';
  }
  if (
    kind === 'octo_mass' ||
    kind === 'toan' ||
    kind === 'giant_tentacle' ||
    kind === 'devil_toad' ||
    kind === 'medusa' ||
    kind === 'decapus' ||
    kind === 'vampire_rose' ||
    kind === 'doppelganger' ||
    kind === 'living_statue' ||
    kind === 'banshee' ||
    kind === 'polymar' ||
    kind === 'gargoyle' ||
    kind === 'zargon' ||
    kind === 'red_dragon' ||
    kind === 'adult_red_dragon' ||
    kind === 'sirenflower' ||
    kind === 'water_weird' ||
    kind === 'bone_golem' ||
    kind === 'green_dragon' ||
    kind === 'ular_taman' ||
    kind === 'harpy' ||
    kind === 'barrow_harpy' ||
    kind === 'winged_warrior' ||
    kind === 'crone_of_chaos' ||
    kind === 'dagger_of_sorcery' ||
    kind === 'king_statue' ||
    kind === 'wood_golem' ||
    kind === 'black_dragon'
  ) {
    return 'aberration';
  }
  return 'undead';
}

export function isIntelligentFaction(faction?: MonsterFaction): boolean {
  return faction === 'goblinoid' || faction === 'giant' || faction === 'humanoid';
}

export function areFactionsRival(a?: MonsterFaction, b?: MonsterFaction): boolean {
  if (!a || !b || a === b) return false;
  if ((a === 'goblinoid' && b === 'undead') || (a === 'undead' && b === 'goblinoid')) return true;
  if ((a === 'goblinoid' && b === 'humanoid') || (a === 'humanoid' && b === 'goblinoid')) return true;
  if ((a === 'giant' && b === 'undead') || (a === 'undead' && b === 'giant')) return true;
  if ((a === 'vermin' && b === 'goblinoid') || (a === 'goblinoid' && b === 'vermin')) return true;
  if ((a === 'vermin' && b === 'humanoid') || (a === 'humanoid' && b === 'vermin')) return true;
  if ((a === 'cult' && b === 'undead') || (a === 'undead' && b === 'cult')) return true;
  if ((a === 'vermin' && b === 'cult') || (a === 'cult' && b === 'vermin')) return true;
  return false;
}

export function getFactionLabel(faction?: MonsterFaction): string {
  if (faction === 'goblinoid') return 'Goblinoid';
  if (faction === 'humanoid') return 'Brigand/Folk';
  if (faction === 'giant') return 'Giant-kin';
  if (faction === 'vermin') return 'Beast/Vermin';
  if (faction === 'ooze') return 'Dungeon Ooze';
  if (faction === 'cult') return 'Pit Cult';
  if (faction === 'aberration') return 'Pit Aberration';
  return 'Undead';
}

export function getItemTraitLabel(trait?: ItemTrait): string {
  if (trait === 'silvered') return 'Silvered (+2 dmg vs Undead; harms Wights & Werewolves)';
  if (trait === 'venomward') return 'Venomward (Poison Immune)';
  if (trait === 'silent_step') return 'Silent Step (Party aura: no armor noise, +1 Round-1 Init)';
  if (trait === 'revealing') return 'Revealing (Auto-spots Traps & Secrets, Never Dark)';
  if (trait === 'heavy_idol') return 'Heavy Treasure (Sell in Town for GP + Treasure XP!)';
  if (trait === 'pit_bane') return 'Pit-Bane (+2 dmg vs Cultists & Aberrations, harms Ghosts)';
  if (trait === 'divination_wand') return 'Red Glass Divination (Auto-spots Secrets/Traps, +1 Saves)';
  if (trait === 'fake_magic') return 'Trick Item (Detects as magic, does nothing!)';
  if (trait === 'devouring') return 'Cursed Trick Sack (Snaps at fingers & eats coins!)';
  if (trait === 'snake_coil') return 'Snake Staff (+1, chance to coil & hold target)';
  if (trait === 'paralyze_wand') return 'Wand of Paralyzation (Use in dungeon to freeze up to 2 foes!)';
  if (trait === 'healing_staff') return 'Staff of Healing (Use to heal 1d6+2 HP & purge poison/paralysis)';
  if (trait === 'enemy_detect') return 'Enemy Detection (Reveals all foes & traps within 12 tiles)';
  if (trait === 'prot_good') return 'Protection Ward (+1 AC & Saves)';
  if (trait === 'fire_gland') return 'Flame Ember (Use for bright light / fiery edge)';
  if (trait === 'glowing_light') return 'Radiant Glow (Permanent 30’ light without burning torches)';
  if (trait === 'silver_honor') return 'Royal Honor (+AC & +1 All Saving Throws)';
  if (trait === 'fire_ward') return 'Fire Resistance (+1 AC, halves Fire/Oil/Dragon Breath dmg)';
  if (trait === 'dragon_bane') return 'Dragonslayer (+3 ATK & +3 DMG vs Red Dragons!)';
  if (trait === 'ogre_strength') return 'Ogre Power (STR 18: +3 Melee ATK & DMG, +300 cn Carry!)';
  if (trait === 'rahasia_ward') return 'Mind & Magic Ward (Anti-Evil-Magic protection)';
  if (trait === 'animal_control') return 'Animal Control (+1 AC, Pacifies Panthers, Rats & Beasts!)';
  if (trait === 'rock_sword') return 'Sword of The Rock (+2 Golden Blade; never sticks to Iron Statues!)';
  if (trait === 'undead_bane') return 'Undead-Bane (+2 dmg vs Wights, Shadows, Zombies & Skeletons)';
  if (trait === 'life_drain') return 'Sanguine Drain (+2 necrotic dmg & restores 1 HP on hit)';
  if (trait === 'spell_storing') return 'Spell Storing (+1 AC & +1 All Saving Throws)';
  if (trait === 'wand_mm') return 'Wand of Magic Missiles (Auto-hit 2d6+2 force bolts!)';
  if (trait === 'wand_fireball') return 'Wand of Fireballs (Unleashes 6d6 roaring fire blast!)';
  if (trait === 'wand_lightning') return 'Wand of Lightning Bolts (Unleashes 6d6 crackling thunderbolt!)';
  if (trait === 'wand_cold') return 'Wand of Cold (Blasts 6d6 freezing cone across foes!)';
  if (trait === 'bag_of_holding') return 'Bag of Holding (+10,000 cn extra-dimensional storage; weighs 60 cn empty → 600 cn full)';
  return '';
}

export function spawnMonster(
  kind: MonsterKind,
  x: number,
  y: number,
  rng: SeededRng,
  indexSuffix?: number
): MonsterEntity {
  const t = MONSTER_TEMPLATES[kind];
  let hp = t.hpBonus;
  for (let i = 0; i < t.hpDiceCount; i++) {
    hp += rng.int(1, t.hpDiceSides);
  }
  hp = kind === 'octo_mass' || kind === 'dagger_of_sorcery' ? 1 : Math.max(2, hp);
  const faction = getDefaultFactionForKind(kind);
  const isFriendlyGnome = kind === 'gnome';
  return {
    id: makeId('mon'),
    kind,
    name: indexSuffix && !t.boss ? `${t.name} #${indexSuffix}` : t.name,
    faction,
    disposition: isFriendlyGnome ? 'wary' : isIntelligentFaction(faction) && !t.boss ? undefined : 'hostile',
    reactionRolled: isFriendlyGnome ? true : !isIntelligentFaction(faction) || Boolean(t.boss),
    friendlyReaction: isFriendlyGnome ? true : undefined,
    x,
    y,
    hp,
    maxHp: hp,
    ac: t.ac,
    attackBonus: t.attackBonus,
    damageSides: t.damageSides,
    range: t.range,
    xpValue: t.xpValue,
    morale: t.morale,
    undead: t.undead,
    unholy: t.unholy,
    resistMundane: t.resistMundane,
    charmedInnocent: t.charmedInnocent,
    bluntVulnerable: t.bluntVulnerable,
    magicImmune: t.magicImmune,
    weakFire: t.weakFire,
    fireImmune: t.fireImmune,
    crownKnockout: t.crownKnockout,
    regenPerRound: t.regenPerRound,
    spawnOnDeath: t.spawnOnDeath,
    recoilThreshold: t.recoilThreshold,
    large: t.large,
    size: t.size,
    keenSenses: t.keenSenses,
    boss: t.boss,
    special: t.special,
    hitDice: t.hitDice,
    alive: true,
    asleep: false,
    fleeing: false,
    alerted: false,
  };
}

/** Multi-tile footprint width/height (`1` for normal, `2` for Huge 2×2 / 4-square dragons & colossi). */
export function getMonsterSize(m: Pick<MonsterEntity, 'kind' | 'size'>): 1 | 2 {
  if (m.size === 1) return 1;
  if (m.size === 2 || MONSTER_TEMPLATES[m.kind]?.size === 2) return 2;
  return 1;
}

/** Returns all grid squares occupied by a monster (`1` cell for normal, `4` cells for Huge 2×2). */
export function getMonsterCells(m: Pick<MonsterEntity, 'x' | 'y' | 'kind' | 'size'>): Array<{ x: number; y: number }> {
  const sz = getMonsterSize(m);
  if (sz === 1) return [{ x: m.x, y: m.y }];
  return [
    { x: m.x, y: m.y },
    { x: m.x + 1, y: m.y },
    { x: m.x, y: m.y + 1 },
    { x: m.x + 1, y: m.y + 1 },
  ];
}

/** True when `(tx, ty)` lies on ANY tile occupied by monster `m`. */
export function monsterOccupies(
  m: Pick<MonsterEntity, 'x' | 'y' | 'kind' | 'size'>,
  tx: number,
  ty: number
): boolean {
  const sz = getMonsterSize(m);
  return tx >= m.x && tx < m.x + sz && ty >= m.y && ty < m.y + sz;
}

/** Minimum Manhattan distance from `(tx, ty)` to any square occupied by `m`. */
export function monsterManhattanDist(
  m: Pick<MonsterEntity, 'x' | 'y' | 'kind' | 'size'>,
  tx: number,
  ty: number
): number {
  const sz = getMonsterSize(m);
  if (sz === 1) return Math.abs(m.x - tx) + Math.abs(m.y - ty);
  const cx = Math.max(m.x, Math.min(m.x + 1, tx));
  const cy = Math.max(m.y, Math.min(m.y + 1, ty));
  return Math.abs(cx - tx) + Math.abs(cy - ty);
}

/** Minimum Euclidean distance from `(tx, ty)` to any square occupied by `m`. */
export function monsterEuclidDist(
  m: Pick<MonsterEntity, 'x' | 'y' | 'kind' | 'size'>,
  tx: number,
  ty: number
): number {
  const sz = getMonsterSize(m);
  if (sz === 1) return Math.hypot(m.x - tx, m.y - ty);
  const cx = Math.max(m.x, Math.min(m.x + 1, tx));
  const cy = Math.max(m.y, Math.min(m.y + 1, ty));
  return Math.hypot(cx - tx, cy - ty);
}

/**
 * Safely fits a Huge 2×2 monster onto walkable room tiles near its anchor `(m.x, m.y)`.
 * Nudges anchor by (0,0), (-1,0), (0,-1), (-1,-1) so all 4 tiles avoid walls;
 * if the chamber is narrower than 2×2, clamps `m.size = 1` so it never clips into walls!
 */
export function fitMonsterFootprint(
  tiles: string[][],
  m: MonsterEntity
): void {
  if (getMonsterSize(m) !== 2) return;
  const okTile = (x: number, y: number): boolean => {
    const t = tiles[y]?.[x];
    return Boolean(t && t !== 'void' && t !== 'wall' && t !== 'rubble_wall' && t !== 'chasm' && t !== 'door_false');
  };
  for (const [dx, dy] of [
    [0, 0],
    [-1, 0],
    [0, -1],
    [-1, -1],
  ]) {
    const ax = m.x + dx;
    const ay = m.y + dy;
    if (okTile(ax, ay) && okTile(ax + 1, ay) && okTile(ax, ay + 1) && okTile(ax + 1, ay + 1)) {
      m.x = ax;
      m.y = ay;
      m.size = 2;
      return;
    }
  }
  m.size = 1;
}
