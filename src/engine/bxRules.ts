import {
  AbilityScores,
  ArmorDef,
  CampaignState,
  CartTier,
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

export const CLASS_META: Record<HeroClass, ClassMeta> = {
  fighter: {
    id: 'fighter',
    label: 'Fighter',
    shortLabel: 'FTR',
    hitDie: 8,
    primeReq: 'str',
    xpTable: [0, 0, 2000, 4000, 8000, 16000, 32000],
    titles: ['', 'Veteran', 'Warrior', 'Swordmaster', 'Hero', 'Swashbuckler', 'Myrmidon'],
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
    xpTable: [0, 0, 1500, 3000, 6000, 12000, 25000],
    titles: ['', 'Acolyte', 'Adept', 'Priest', 'Vicar', 'Curate', 'Elder'],
    canUseShield: true,
    hasInfravision: false,
    spellSchool: 'divine',
    signatureSummary: 'Blunt weapons, armor, Turn Undead & divine spells at Lv 2.',
  },
  thief: {
    id: 'thief',
    label: 'Thief',
    shortLabel: 'THF',
    hitDie: 4,
    primeReq: 'dex',
    xpTable: [0, 0, 1200, 2400, 4800, 9600, 20000],
    titles: ['', 'Apprentice', 'Footpad', 'Robber', 'Burglar', 'Cutpurse', 'Sharper'],
    canUseShield: false,
    hasInfravision: false,
    spellSchool: 'none',
    signatureSummary: 'Open Locks, Find Traps, Nimble Step (5 MV) & x2 Backstab.',
  },
  'magic-user': {
    id: 'magic-user',
    label: 'Magic-User',
    shortLabel: 'M-U',
    hitDie: 4,
    primeReq: 'int',
    xpTable: [0, 0, 2500, 5000, 10000, 20000, 40000],
    titles: ['', 'Medium', 'Seer', 'Conjurer', 'Magician', 'Enchanter', 'Warlock'],
    canUseShield: false,
    hasInfravision: false,
    spellSchool: 'arcane',
    signatureSummary: 'Vancian arcane spells: Sleep, Magic Missile, Shield & Light.',
  },
  dwarf: {
    id: 'dwarf',
    label: 'Dwarf',
    shortLabel: 'DWF',
    hitDie: 8,
    primeReq: 'str',
    xpTable: [0, 0, 2200, 4400, 8800, 17000, 35000],
    titles: ['', 'Dwarf Veteran', 'Dwarf Warrior', 'Swordmaster', 'Dwarf Hero', 'Kinsman', 'Lord'],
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
    xpTable: [0, 0, 4000, 8000, 16000, 32000, 64000],
    titles: ['', 'Medium/Veteran', 'Seer/Warrior', 'Conjurer/Master', 'Elf Hero', 'Elf Enchanter', 'Elf Lord'],
    canUseShield: true,
    hasInfravision: true,
    spellSchool: 'arcane',
    signatureSummary: 'Fighter/Mage hybrid: Infravision, secret door sense, immune to ghoul paralysis.',
  },
  halfling: {
    id: 'halfling',
    label: 'Halfling',
    shortLabel: 'HLF',
    hitDie: 6,
    primeReq: 'dex',
    xpTable: [0, 0, 2000, 4000, 8000, 16000, 32000],
    titles: ['', 'Halfling Veteran', 'Halfling Warrior', 'Shirriff', 'Hero', 'Thain', 'Elder'],
    canUseShield: true,
    hasInfravision: false,
    spellSchool: 'none',
    signatureSummary: '+1 Missile Attack, +2 AC vs Large foes, 5 MV & stout Saving Throws.',
  },
};

/** Authentic 1981 B/X 5 Saving Throws (roll d20 >= target number to save!) */
export function getSavingThrows(member: PartyMember): SavingThrows {
  const lv = Math.max(1, member.level);
  const tier = lv >= 4 ? 1 : 0; // B/X saves improve at Lv4+

  if (member.kind === 'hireling') {
    return { deathPoison: 14, wands: 15, paralysisStone: 16, breath: 17, spells: 18 };
  }

  switch (member.heroClass) {
    case 'dwarf':
    case 'halfling':
      return tier === 0
        ? { deathPoison: 8, wands: 9, paralysisStone: 10, breath: 13, spells: 12 }
        : { deathPoison: 6, wands: 7, paralysisStone: 8, breath: 10, spells: 10 };
    case 'elf':
      return tier === 0
        ? { deathPoison: 12, wands: 13, paralysisStone: 13, breath: 15, spells: 15 }
        : { deathPoison: 10, wands: 11, paralysisStone: 11, breath: 13, spells: 12 };
    case 'cleric':
      return tier === 0
        ? { deathPoison: 11, wands: 12, paralysisStone: 14, breath: 16, spells: 15 }
        : { deathPoison: 9, wands: 10, paralysisStone: 12, breath: 14, spells: 12 };
    case 'magic-user':
      return tier === 0
        ? { deathPoison: 13, wands: 14, paralysisStone: 13, breath: 16, spells: 15 }
        : { deathPoison: 11, wands: 12, paralysisStone: 11, breath: 14, spells: 12 };
    case 'thief':
      return tier === 0
        ? { deathPoison: 13, wands: 14, paralysisStone: 13, breath: 16, spells: 15 }
        : { deathPoison: 12, wands: 13, paralysisStone: 11, breath: 14, spells: 13 };
    case 'fighter':
    default:
      return tier === 0
        ? { deathPoison: 12, wands: 13, paralysisStone: 14, breath: 15, spells: 16 }
        : { deathPoison: 10, wands: 11, paralysisStone: 12, breath: 13, spells: 14 };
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
    description: 'Conjures a floating force disc adding +2000 cn carrying capacity for this entire delve.',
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
  'striking',
  'cure-disease',
  'continual-light',
  'remove-curse',
];

/** Authentic 1981 B/X spell slot tiers (MU/Elf Lv5 = [1,1,2,2,3]; Cleric Lv5 = [1,1,2,2], Lv6 = [1,1,2,2,3]). */
export function getSpellSlotLevels(member: PartyMember): number[] {
  if (member.kind !== 'hero' || !member.heroClass) return [];
  if (member.heroClass === 'magic-user' || member.heroClass === 'elf') {
    if (member.level >= 6) return [1, 1, 2, 2, 3, 3];
    if (member.level === 5) return [1, 1, 2, 2, 3];
    if (member.level === 4) return [1, 1, 2, 2];
    if (member.level === 3) return [1, 1, 2];
    if (member.level === 2) return [1, 1];
    return [1];
  }
  if (member.heroClass === 'cleric') {
    if (member.level >= 7) return [1, 1, 2, 2, 3, 3];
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
  if (heroClass === 'cleric') {
    if (spellLevel <= 1) return 2;
    if (spellLevel === 2) return 4;
    return 6;
  }
  if (heroClass === 'magic-user' || heroClass === 'elf') {
    if (spellLevel <= 1) return 1;
    if (spellLevel === 2) return 3;
    return 5;
  }
  return 99;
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

/** Scroll Case carry cap for arcane casters: 3 at Lv 1–2, 4 at Lv 3–4, 5 at Lv 5+. */
export function getScrollCaseCapacity(member: PartyMember): number {
  if (!isArcaneCaster(member)) return 0;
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
    backstabMult: lv >= 5 ? 3 : 2,
  };
}

export interface EncumbranceSummary {
  loadCn: number;
  capacityCn: number;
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
    capacityCn: 2500,
    maxSupplyUnits: 16,
    shelterBonus: false,
    lockboxProtection: false,
    description:
      'Parks at every Dungeon Entrance Clearing. Holds 2,500 cn of treasure & bulky loot + 16 reserve supplies. Assign a Hireling or Warhound to guard it while delving!',
  },
  ironbound_wagon: {
    tier: 'ironbound_wagon',
    name: 'Ironbound Expedition Wagon',
    shortName: 'Expedition Wagon',
    costGp: 600,
    minStablesLevel: 2,
    capacityCn: 6000,
    maxSupplyUnits: 32,
    shelterBonus: true,
    lockboxProtection: true,
    description:
      'Reinforced covered wagon (6,000 cn hold + 32 reserve supplies). Ironbound lockbox strongly resists bandit raids, and canvas shelter shields overland camps from storms & halves night ambushes!',
  },
};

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
  const goldCn = Math.max(0, cart.haulGp) + Math.max(0, cart.goldGp);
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
      capacityCn += m.hirelingRole === 'porter' ? 800 : m.hirelingRole === 'warhound' ? 100 : 350;
    } else {
      const effStr = getEffectiveStr(m);
      const ogreCarryBonus =
        m.trinketTrait === 'ogre_strength' || m.ringTrait === 'ogre_strength' ? 300 : 0;
      capacityCn += 420 + Math.max(0, abilityMod(effStr) * 60) + ogreCarryBonus;
    }
    const w = WEAPONS[m.weaponId];
    const bw = m.backupWeaponId ? WEAPONS[m.backupWeaponId] : undefined;
    const a = ARMORS[m.armorId];
    equippedCn += (w?.weightCn ?? 0) + (bw?.weightCn ?? 0) + (a?.weightCn ?? 0);
    if (m.hasShield) equippedCn += 60;
  }

  // Master Outfitter (Lv 3) anywhere in the Borderlands outfits the band with Masterwork Packs (+200 cn)
  const hasMasterOutfitter = Object.values(state.world.towns).some(
    (t) => (t.buildings.outfitter?.level ?? 0) >= 3
  );
  if (hasMasterOutfitter && living.length > 0) {
    capacityCn += 200;
  }
  if (state.supplies.floatingDiscActive && living.length > 0) {
    capacityCn += 2000;
  }
  if (state.supplies.hasPackMule && living.length > 0) {
    capacityCn += 350;
  }

  for (const item of state.pack) {
    packCn += item.weightCn;
  }

  // Supplies & unbanked coins (authentic B/X: 1 GP = 1 cn; ONLY Banked Gold weighs 0 cn!)
  const goldCn = state.carriedGp + state.treasuryGp;
  const suppliesCn =
    state.supplies.torches * 30 +
    state.supplies.oilFlasks * 10 +
    (state.supplies.holyWaterVials ?? 0) * 10 +
    state.supplies.ironSpikes * 5 +
    (state.supplies.hasTenFootPole ? 40 : 0) +
    (state.supplies.hasThievesTools ? 10 : 0) +
    (state.supplies.hasCrowbar ? 20 : 0);
  const loadCn = equippedCn + packCn + suppliesCn + goldCn;

  capacityCn = Math.max(400, capacityCn);
  const ratio = loadCn / capacityCn;
  if (ratio > 1.0) {
    return {
      loadCn,
      capacityCn,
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
  if (ratio > 0.7) {
    return {
      loadCn,
      capacityCn,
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
  if (heroClass === 'fighter' || heroClass === 'dwarf' || heroClass === 'elf') return level;
  if (heroClass === 'cleric' || heroClass === 'thief' || heroClass === 'halfling') {
    return Math.max(0, level - 1);
  }
  return Math.floor((level - 1) / 2);
}

/**
 * Authentic 1981 B/X Cleric vs. Undead Turning Table!
 * Returns:
 *  - 'immune': Cleric level is too low to turn this undead tier
 *  - number (7, 9, or 11): 2d6 roll needed to Turn
 *  - 'auto_turn': Automatically Turned ('T')
 *  - 'auto_destroy': Automatically Destroyed ('D' — Bosses cap at Turn/Smite, never instant-destroy!)
 */
export function getTurnUndeadRequirement(
  clericLevel: number,
  undead: Pick<MonsterEntity, 'kind' | 'hitDice' | 'boss'>
): 'immune' | 'auto_turn' | 'auto_destroy' | number {
  // Determine authentic B/X undead tier (1=Skeleton, 2=Ghoul, 3=Wight 3HD, 4=Wight Lord 4HD, 5=Lich-Lord 5HD+)
  let tier = 1;
  if (undead.kind === 'skeleton') tier = 1;
  else if (undead.kind === 'ghoul') tier = 2;
  else if (undead.kind === 'wight') tier = Math.max(3, Math.min(5, Math.round(undead.hitDice)));
  else tier = Math.max(1, Math.min(5, Math.round(undead.hitDice)));

  // B/X diagonal progression: delta = clericLevel - tier
  // delta <= -2 -> immune | -1 -> 11+ | 0 -> 9+ | +1 -> 7+ | +2 -> T | +3 -> D (for non-bosses)
  const delta = clericLevel - tier;
  if (tier === 1) {
    // Skeletons (1 HD): Lv1=7+, Lv2=T, Lv3=T, Lv4+=D
    if (clericLevel <= 1) return 7;
    if (clericLevel <= 3) return 'auto_turn';
    return undead.boss ? 'auto_turn' : 'auto_destroy';
  }
  if (delta <= -2) return 'immune';
  if (delta === -1) return 11;
  if (delta === 0) return 9;
  if (delta === 1) return 7;
  if (delta === 2 || undead.boss) return 'auto_turn';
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
  return member.xp >= member.nextLevelXp && member.level < 6;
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
  const hpRoll = rollDie(meta.hitDie);
  const hpGained = Math.max(1, hpRoll + conMod);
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
    if (member.spellbook.length === 0) {
      member.spellbook = [...DIVINE_SPELLS];
    }
    while (member.spellsMemorized.length < slotLevels.length) {
      const slotLv = slotLevels[member.spellsMemorized.length];
      const nextSpell: SpellId = slotLv >= 3 ? 'striking' : slotLv === 2 ? 'bless' : 'cure-light-wounds';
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
  const roll = rng.int(1, 4);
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
    boss: true,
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
    boss: true,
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
    boss: true,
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
    boss: true,
    special: 'dragon_fire_breath',
    hitDice: 7,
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
    boss: true,
    special: 'dragon_acid_breath',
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
    kind === 'rock_man'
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
    kind === 'sirenflower' ||
    kind === 'water_weird' ||
    kind === 'bone_golem' ||
    kind === 'green_dragon' ||
    kind === 'ular_taman' ||
    kind === 'harpy' ||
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
    boss: t.boss,
    special: t.special,
    hitDice: t.hitDice,
    alive: true,
    asleep: false,
    fleeing: false,
    alerted: false,
  };
}
