import type { HeroClass, ItemTrait, SpellId } from '../engine/types';

export type StrongholdTier = 1 | 2 | 3 | 4;
export type DomainTaxRate = 'low' | 'standard' | 'heavy' | 'harsh';
export type CarouseTier = 'modest' | 'grand' | 'baronial' | 'tournament' | 'jubilee';

export interface StrongholdTierMeta {
  tier: StrongholdTier;
  name: string;
  shortName: string;
  costGp: number;
  discountCostGp: number;
  minFighterLevel: number;
  minOtherLevel: number;
  minHalflingLevel: number;
  maxGuards: number;
  maxClearedHexes: number;
  baseWeeklyTaxGp: number;
  startingFamilies: number;
  description: string;
}

export const STRONGHOLD_TIERS: Record<StrongholdTier, StrongholdTierMeta> = {
  1: {
    tier: 1,
    name: 'Frontier Watchtower & Motte',
    shortName: 'Frontier Fort',
    costGp: 10000,
    discountCostGp: 7500,
    minFighterLevel: 4,
    minOtherLevel: 7,
    minHalflingLevel: 6,
    maxGuards: 15,
    maxClearedHexes: 2,
    baseWeeklyTaxGp: 350,
    startingFamilies: 120,
    description:
      'Timber-and-stone watchtower & palisade. Fighters can break ground early at Lv 4+ (or any hero at Lv 7+ / pacifying a frontier keep).',
  },
  2: {
    tier: 2,
    name: 'Stone Keep & Curtain Walls',
    shortName: 'Stone Keep',
    costGp: 40000,
    discountCostGp: 40000,
    minFighterLevel: 6,
    minOtherLevel: 8,
    minHalflingLevel: 7,
    maxGuards: 40,
    maxClearedHexes: 5,
    baseWeeklyTaxGp: 1100,
    startingFamilies: 280,
    description:
      'Fortified stone keep with curtain walls, barracks, and bailey. Supports up to 40 troops, 5 cleared dominion hexes, and Lv 2 Class Wings.',
  },
  3: {
    tier: 3,
    name: 'Baronial Castle (Name-Level Seat)',
    shortName: 'Baronial Castle',
    costGp: 125000,
    discountCostGp: 125000,
    minFighterLevel: 9,
    minOtherLevel: 9,
    minHalflingLevel: 8,
    maxGuards: 100,
    maxClearedHexes: 9,
    baseWeeklyTaxGp: 3000,
    startingFamilies: 600,
    description:
      'Authentic BECMI Name-Level stone castle with barbican, towers, and great hall. Supports 100 troops and all Name-Level Class Wings.',
  },
  4: {
    tier: 4,
    name: 'Grand Citadel & Sovereign Fortress',
    shortName: 'Grand Citadel',
    costGp: 350000,
    discountCostGp: 350000,
    minFighterLevel: 12,
    minOtherLevel: 12,
    minHalflingLevel: 11,
    maxGuards: 250,
    maxClearedHexes: 16,
    baseWeeklyTaxGp: 7200,
    startingFamilies: 1200,
    description:
      'Monumental double-walled citadel rivaling a Duchy capital. Commands 250 troops, vast baronial lands, and Master-tier enchantments.',
  },
};

export interface StrongholdWingMeta {
  heroClass: HeroClass;
  name: string;
  icon: string;
  costs: [number, number, number];
  minLevels: [number, number, number];
  levelTitles: [string, string, string];
  levelEffects: [string, string, string];
}

export const STRONGHOLD_WINGS: Record<HeroClass, StrongholdWingMeta> = {
  fighter: {
    heroClass: 'fighter',
    name: 'War Barracks & Jousting Yard',
    icon: '⚔️',
    costs: [15000, 45000, 110000],
    minLevels: [4, 7, 9],
    levelTitles: ['Training Yard', 'Knightly Tilt-Grounds', 'Marshal’s War Academy'],
    levelEffects: [
      '+10 Garrison cap & unlocks strong patrols',
      '+1 ATK to all Heroes & +25 Garrison cap',
      '+1 ATK & +1 DMG to all Heroes; patrols cut -20% extra Threat',
    ],
  },
  'magic-user': {
    heroClass: 'magic-user',
    name: 'Arcane Spire & Enchanting Lab',
    icon: '🔮',
    costs: [20000, 60000, 150000],
    minLevels: [7, 9, 11],
    levelTitles: ['Apprentice Scriptorium', 'Wizard’s Tower', 'Archmage’s Obsidian Spire'],
    levelEffects: [
      'Unlocks Arcane Spell Research (Circles 5–7) & +1 Gear Enchanting',
      'Unlocks Circles 8–9 Research & +2 Gear Enchanting',
      'Unlocks +3 Masterwork Enchanting, Trait Imbuing & free Relic Identify',
    ],
  },
  cleric: {
    heroClass: 'cleric',
    name: 'Fortified Abbey & Reliquary',
    icon: '⛪',
    costs: [18000, 50000, 125000],
    minLevels: [7, 9, 11],
    levelTitles: ['Mission Chapel', 'Fortified Abbey', 'Grand Cathedral & Reliquary'],
    levelEffects: [
      '+10 Domain Confidence, +2 weekly Holy Water & Church-sponsored discounts',
      '+1 All Saving Throws for party & Divine Spell Research (Circles 5–7)',
      '+2 All Saving Throws, +2 Turn Undead & Circles 8–9 Divine Research',
    ],
  },
  thief: {
    heroClass: 'thief',
    name: 'Shadow Guildhall & Spy Network',
    icon: '🗝️',
    costs: [16000, 48000, 120000],
    minLevels: [7, 9, 11],
    levelTitles: ['Fence’s Cellar', 'Thieves’ Guildhall', 'Grand Shadow Syndicate'],
    levelEffects: [
      '+15% Loot Resale across all towns & +5% Thief Skills',
      '+20% Loot Resale, +10% Thief Skills & Spy Recon (reveals hidden dungeons)',
      '+25% Loot Resale, +15% Thief Skills & +1,500 GP/wk guild tribute',
    ],
  },
  dwarf: {
    heroClass: 'dwarf',
    name: 'Deep Clanhold & Mithril Forge',
    icon: '⚒️',
    costs: [20000, 55000, 135000],
    minLevels: [7, 9, 11],
    levelTitles: ['Clan Smithy & Shaft', 'Deep Mithril Forge', 'Under-Mountain Great Hold'],
    levelEffects: [
      'Unlocks +1/+2 Runed Gear Forging & +600 GP/wk mine output',
      '+1 Party AC (fitted dwarven armor), +3 Forging & +1,500 GP/wk mines',
      '+1 Party AC, Legendary Trait Imbuing & +3,000 GP/wk mithril vein',
    ],
  },
  elf: {
    heroClass: 'elf',
    name: 'Sylvan Tree-Citadel & Star-Glade',
    icon: '🌿',
    costs: [18000, 52000, 130000],
    minLevels: [7, 9, 11],
    levelTitles: ['Moonlit Waystation', 'Sylvan Tree-Citadel', 'Eternal Star-Glade'],
    levelEffects: [
      '+1 Party Initiative & unlocks +1 Enchanting / Circles 5–7 Arcane Research',
      '+1 Party Initiative, +2 Enchanting & Circles 8–9 Arcane Research',
      '+2 Party Initiative, +1 Ranged ATK & Trait Imbuing',
    ],
  },
  halfling: {
    heroClass: 'halfling',
    name: 'Shire Burrow-Hold & Grand Cellar',
    icon: '🏡',
    costs: [14000, 42000, 105000],
    minLevels: [6, 8, 10],
    levelTitles: ['Shire Granary', 'Sheriff’s Burrow-Hold', 'Grand Shire Commons'],
    levelEffects: [
      '+30% Settler growth, +10 Confidence & +4 weekly Hearty Rations',
      '+1 All Saving Throws & +25% Carousing XP bonus',
      '+1 Saves, +40% Carousing XP & +1,800 GP/wk Shire trade surplus',
    ],
  },
};

export interface TaxRateMeta {
  id: DomainTaxRate;
  label: string;
  gpPerFamilyWeekly: number;
  weeklyConfidenceDelta: number;
  summary: string;
}

export const DOMAIN_TAX_RATES: Record<DomainTaxRate, TaxRateMeta> = {
  low: {
    id: 'low',
    label: 'Generous (5%)',
    gpPerFamilyWeekly: 1.5,
    weeklyConfidenceDelta: 4,
    summary: 'Lower tax yield, rapidly builds Domain Confidence (+4/wk) & attracts settlers.',
  },
  standard: {
    id: 'standard',
    label: 'Standard (10%)',
    gpPerFamilyWeekly: 3.0,
    weeklyConfidenceDelta: 1,
    summary: 'Authentic BECMI standard rate — steady revenue and healthy Confidence (+1/wk).',
  },
  heavy: {
    id: 'heavy',
    label: 'Heavy (15%)',
    gpPerFamilyWeekly: 4.5,
    weeklyConfidenceDelta: -3,
    summary: 'High revenue, but steadily erodes Domain Confidence (-3/wk).',
  },
  harsh: {
    id: 'harsh',
    label: 'Extortionate (20%)',
    gpPerFamilyWeekly: 6.0,
    weeklyConfidenceDelta: -8,
    summary: 'Maximum gold squeeze — severe Confidence drain (-8/wk) and fleeing settlers.',
  },
};

export interface EnchantTraitRecipe {
  trait: ItemTrait;
  name: string;
  slot: 'weapon' | 'armor' | 'trinket';
  costGp: number;
  summary: string;
}

export const ENCHANT_TRAIT_RECIPES: EnchantTraitRecipe[] = [
  {
    trait: 'glowing_light',
    name: 'Everflame Glamour',
    slot: 'weapon',
    costGp: 18000,
    summary: 'Weapon radiates permanent torchless light (frees shield & off-hand!).',
  },
  {
    trait: 'undead_bane',
    name: 'Sanctified Undead-Bane',
    slot: 'weapon',
    costGp: 25000,
    summary: '+2 bonus damage vs Skeletons, Zombies, Wights, Wraiths, Shadows & Liches.',
  },
  {
    trait: 'dragon_bane',
    name: 'Wyrmslayer Runes',
    slot: 'weapon',
    costGp: 45000,
    summary: '+3 ATK & +3 DMG against Dragons!',
  },
  {
    trait: 'life_drain',
    name: 'Sanguine Vampiric Edge',
    slot: 'weapon',
    costGp: 60000,
    summary: '+2 necrotic damage & restores 1 HP on every hit.',
  },
  {
    trait: 'fire_ward',
    name: 'Dragonscale Fire Ward',
    slot: 'armor',
    costGp: 35000,
    summary: '+1 AC and halves Fire, Oil & Dragon Breath damage.',
  },
  {
    trait: 'silent_step',
    name: 'Elven Shadow-Weave',
    slot: 'trinket',
    costGp: 20000,
    summary: 'Muffles footsteps (-1.0 tile monster detection radius while sneaking).',
  },
  {
    trait: 'spell_storing',
    name: 'Archmage Spell-Ward',
    slot: 'trinket',
    costGp: 50000,
    summary: '+1 AC & +1 to all Saving Throws.',
  },
];

export const ENCHANT_PLUS_COSTS: Record<1 | 2 | 3, number> = {
  1: 10000,
  2: 30000,
  3: 85000,
};

export const SPELL_RESEARCH_COSTS: Record<number, number> = {
  5: 6000,
  6: 12000,
  7: 20000,
  8: 32000,
  9: 50000,
};

export const GARRISON_ENLIST_COST_GP = 150;
export const GARRISON_WEEKLY_WAGE_GP = 25;
export const LAND_CLEAR_COST_GP = 5000;
export const SPY_RECON_COST_GP = 2500;

export interface CarouseTierMeta {
  id: CarouseTier;
  name: string;
  baseCostGp: number;
  minHeroLevel: number;
  requiresStrongholdTier?: StrongholdTier;
  minXpEach: number;
  maxXpEach: number;
  crownRepBonus: number;
  confidenceBonus: number;
  summary: string;
}

export const CAROUSE_TIERS: Record<CarouseTier, CarouseTierMeta> = {
  modest: {
    id: 'modest',
    name: 'Modest Tavern Feast',
    baseCostGp: 100,
    minHeroLevel: 1,
    minXpEach: 60,
    maxXpEach: 110,
    crownRepBonus: 0,
    confidenceBonus: 0,
    summary: '1d8 OSR Carousing Table — bonus XP plus drunken maps, hot dice, tavern brawls or windfalls!',
  },
  grand: {
    id: 'grand',
    name: 'Grand Tavern Revel',
    baseCostGp: 300,
    minHeroLevel: 1,
    minXpEach: 220,
    maxXpEach: 380,
    crownRepBonus: 1,
    confidenceBonus: 0,
    summary: 'Roast boar, bards & wild revelry — solid early XP & potential windfalls!',
  },
  baronial: {
    id: 'baronial',
    name: 'Baronial Banquet & Ale-Flow',
    baseCostGp: 2500,
    minHeroLevel: 4,
    minXpEach: 1600,
    maxXpEach: 2400,
    crownRepBonus: 4,
    confidenceBonus: 4,
    summary: 'Open the taprooms for the whole settlement — big OSR carousing XP, +4 Crown Rep & +4 Domain Confidence!',
  },
  tournament: {
    id: 'tournament',
    name: 'Grand Joust & Champion’s Tournament',
    baseCostGp: 12000,
    minHeroLevel: 6,
    minXpEach: 6500,
    maxXpEach: 9500,
    crownRepBonus: 10,
    confidenceBonus: 8,
    summary: 'Host jousts, archery contests & bardic recitals — massive XP sink, +10 Crown Rep & +8 Domain Confidence!',
  },
  jubilee: {
    id: 'jubilee',
    name: 'Royal Jubilee & Festival of Legends',
    baseCostGp: 40000,
    minHeroLevel: 8,
    minXpEach: 20000,
    maxXpEach: 28000,
    crownRepBonus: 15,
    confidenceBonus: 15,
    summary: 'A week-remembered realm spectacle worthy of Name-Level lords — epic XP, +15 Crown/Church/Merchant Rep & +15 Confidence!',
  },
};

export function getResearchableSpellsForSchool(
  school: 'arcane' | 'divine',
  maxCircle: number,
  allSpellIds: Array<{ id: SpellId; school: 'arcane' | 'divine'; level: number }>
): SpellId[] {
  return allSpellIds
    .filter((s) => s.school === school && s.level >= 5 && s.level <= maxCircle)
    .sort((a, b) => a.level - b.level)
    .map((s) => s.id);
}
