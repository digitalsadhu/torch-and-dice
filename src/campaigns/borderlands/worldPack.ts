import {
  BuildingId,
  BuildingState,
  DungeonState,
  EmporiumCurioSlot,
  QuestState,
  SettlementTier,
  SpellId,
  TownState,
  WorldState,
} from '../../engine/types';
import { hashSeed, SeededRng } from '../../engine/rng';
import {
  buildBarrowmazeDungeon,
  buildBarrowmazeQuests,
  HELIX_ECONOMY_META,
  HELIX_MAGE_ARCHIVE,
  HELIX_QUEST_LEVELS,
} from './modules/barrowmazeData';
import { rollTavernRecruits } from '../../engine/world';
import { setCampaignBackstoryRegistry } from '../../engine/backstoryRegistry';
import { BORDERLANDS_BACKSTORY_REGISTRY } from './backstories';
import { EMPORIUM_TIER_POOLS } from './items';

// Register the Borderlands campaign's world-specific PC Origins & Ambitions with the engine.
// Any other campaign pack can call `setCampaignBackstoryRegistry(customRegistry)` at boot.
setCampaignBackstoryRegistry(BORDERLANDS_BACKSTORY_REGISTRY);

function rollTownEmporiumStock(worldSeed: number, townId: string): EmporiumCurioSlot[] {
  const tiers: Array<1 | 2 | 3> = [1, 2, 3];
  return tiers.map((tier) => {
    const rng = new SeededRng(hashSeed(worldSeed, `emporium:${townId}:tier:${tier}`));
    const pool = EMPORIUM_TIER_POOLS[tier];
    return {
      tier,
      itemId: rng.pick(pool),
      sold: false,
    };
  });
}

export interface SettlementTierInfo {
  tier: SettlementTier;
  label: string;
  population: number;
  nextTierLabel: string | null;
  nextPopNeeded: number | null;
  weeklyIncomeGp: number;
}

export const RESIDENTIAL_BUILDING_IDS: BuildingId[] = [
  'cottage_1',
  'cottage_2',
  'cottage_3',
  'cottage_4',
];

/**
 * Regional Mage's Tower Archives — each settlement's tower holds a distinct local collection
 * of grimoires so Magic-Users & Elves must travel, explore libraries, capture enemy spellbooks,
 * and trade with rival wizards to assemble a complete arcane library!
 */
export const REGIONAL_MAGE_ARCHIVES: Record<string, { title: string; spells: SpellId[] }> = {
  oakhaven: {
    title: 'Oakhaven Frontier Scriptorium',
    spells: ['shield', 'light', 'floating-disc', 'protection-from-evil', 'knock', 'mirror-image', 'prot-normal-missiles'],
  },
  ironford_keep: {
    title: 'Ironford Battle-Mage Vault',
    spells: ['magic-missile', 'shield', 'detect-magic', 'web', 'knock', 'fireball', 'haste', 'wall-of-fire', 'stoneskin', 'chain-lightning', 'delayed-blast-fireball'],
  },
  borderlands_keep: {
    title: 'Borderlands Warden Archive',
    spells: ['sleep', 'charm-person', 'protection-from-evil', 'invisibility', 'web', 'lightning-bolt', 'dispel-magic', 'confusion', 'hold-monster'],
  },
  guidos_fort: {
    title: 'River Shrill Field Library',
    spells: ['light', 'floating-disc', 'detect-magic', 'mirror-image', 'knock', 'fireball', 'wall-of-fire'],
  },
  specularum: {
    title: 'Grand Ducal Library of Specularum',
    spells: [
      'charm-person',
      'detect-magic',
      'floating-disc',
      'mirror-image',
      'invisibility',
      'web',
      'fireball',
      'lightning-bolt',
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
    ],
  },
  kota_hutan: {
    title: 'Sylvan Elven Star-Archive',
    spells: [
      'sleep',
      'light',
      'charm-person',
      'invisibility',
      'mirror-image',
      'haste',
      'prot-normal-missiles',
      'dispel-magic',
      'ice-storm',
      'dimension-door',
      'confusion',
      'cone-of-cold',
      'hold-monster',
      'stoneskin',
      'chain-lightning',
      'power-word-stun',
      'prismatic-spray',
      'mind-blank',
      'power-word-blind',
      'time-stop',
    ],
  },
  orlane: {
    title: 'Ramne’s Elm-Grove Grimoire',
    spells: ['sleep', 'detect-magic', 'light', 'protection-from-evil', 'invisibility', 'web', 'dispel-magic'],
  },
  helix: HELIX_MAGE_ARCHIVE,
};

export function getTownMageArchive(townId: string): { title: string; spells: SpellId[] } {
  return REGIONAL_MAGE_ARCHIVES[townId] ?? REGIONAL_MAGE_ARCHIVES.oakhaven;
}

export interface TownEconomyMeta {
  specialty: string;
  badge: string;
  desc: string;
  outfitterMult?: number;
  smithMult?: number;
  apothecaryMult?: number;
  arcaneMult?: number;
  sellBonus?: number;
  bountyMult?: number;
}

export const TOWN_ECONOMY_META: Record<string, TownEconomyMeta> = {
  oakhaven: {
    specialty: 'Timber & Hearth Provisions',
    badge: '-15% Supplies',
    desc: 'Fertile mill-village — Outfitter & trail provisions cost 15% less.',
    outfitterMult: 0.85,
  },
  ironford_keep: {
    specialty: 'Dwarven Ironworks & Arms',
    badge: '-20% Blacksmith',
    desc: 'Hill-dwarf smelters & master anvils — Blacksmith forging & steel services cost 20% less.',
    smithMult: 0.8,
  },
  borderlands_keep: {
    specialty: 'Garrison Armory & Shields',
    badge: '-15% Outfitter',
    desc: 'Duke’s frontier quartermaster — Outfitter weapons, armor & shields cost 15% less.',
    outfitterMult: 0.85,
  },
  guidos_fort: {
    specialty: 'Frontier Watch & Bounty Hall',
    badge: '+15% Bounties · -15% Brews',
    desc: 'River-frontier garrison — +15% Monster Bounty pay & -15% Apothecary brews.',
    bountyMult: 1.15,
    apothecaryMult: 0.85,
  },
  specularum: {
    specialty: 'Imperial Exchange & Naval Shipyard',
    badge: '+15% Loot Sell · Coastal Sloop',
    desc: 'Grand Dukedom capital — +15% loot sell prices & exclusive Coastal Sloop shipyard for sailing the Sea of Dread!',
    sellBonus: 0.15,
  },
  kota_hutan: {
    specialty: 'Sylvan Herbalists & Bowyers',
    badge: '-20% Apothecary · -15% Arcane',
    desc: 'Elven canopy enclave — -20% Apothecary potions & -15% Mage’s Tower transcription.',
    apothecaryMult: 0.8,
    arcaneMult: 0.85,
  },
  orlane: {
    specialty: 'Orlane Special Winery & Livery',
    badge: '-15% Supplies · -15% Stables',
    desc: 'Fertile frontier farm-village bordering the Rushmoors — -15% Outfitter supplies & sturdy livery provisions.',
    outfitterMult: 0.85,
  },
  helix: HELIX_ECONOMY_META,
};

export function getTownEconomy(townId: string): TownEconomyMeta {
  return TOWN_ECONOMY_META[townId] ?? TOWN_ECONOMY_META.oakhaven;
}

/** Curated minimum recommended hero level for every Borderland contract so Level 1 bands aren't flooded! */
export const QUEST_RECOMMENDED_LEVELS: Record<string, number> = {
  // Level 1 Starter Contracts
  quest_oakhaven_cellar: 1,
  quest_ironhand_tongs: 1,
  quest_outer_crypt: 1,
  quest_toll_strongbox: 1,
  quest_moonleaf_creek: 1,
  quest_slay_gruk: 1,
  quest_clear_ravine: 1,
  quest_b11_kings_festival: 1,
  quest_b9_clear_castle: 1,
  ...HELIX_QUEST_LEVELS,
  quest_quasqueton_journal: 1,
  // Level 2 Journeyman Contracts
  quest_amulet_of_dawn: 2,
  quest_quasqueton_hoard: 2,
  quest_slay_vex: 2,
  quest_b2_mad_hermit: 2,
  quest_b2_minotaur: 2,
  quest_b5_hill_ogre: 2,
  quest_b6_murder_beneath: 2,
  quest_b6_simion_contract: 2,
  quest_b8_secret_of_the_rock: 2,
  quest_b12_queens_harvest: 2,
  // Level 3 Veteran Contracts
  quest_forgotten_underkeep: 3,
  quest_b2_shrine_of_chaos: 3,
  quest_b3_eye_of_arik: 3,
  quest_b3_catharandamus: 3,
  quest_b5_hobgoblin_king: 3,
  quest_b6_siren_bloom: 3,
  quest_b6_unmask_veil: 3,
  quest_b7_rahasia_plea: 3,
  quest_b7_rahasia_talisman: 3,
  quest_b8_harpy_queen: 3,
  quest_b9_dungeons_terror: 3,
  quest_b9_princess_sylvia: 3,
  quest_b9_great_escape: 3,
  quest_n1_reptile_god: 3,
  // Level 4–5 Heroic & Name-Level Contracts
  quest_people_of_the_pit: 4,
  quest_assassins_of_the_pit: 4,
  quest_b4_darius_cult: 4,
  quest_b4_zargon_horn: 4,
  quest_b5_red_dragon: 4,
  quest_b7_banish_witches: 4,
  quest_b7_free_maidens: 4,
  quest_b8_crone_of_chaos: 4,
  quest_b9_elwyn_sanctuary: 4,
  quest_b10_nights_dark_terror: 4,
  quest_x2_castle_amber: 5,
  quest_i1_forbidden_city: 5,
};

export function getQuestRecommendedLevel(q: { id: string; recommendedLevel?: number; rewardGp?: number }): number {
  if (q.recommendedLevel && q.recommendedLevel >= 1) return q.recommendedLevel;
  if (QUEST_RECOMMENDED_LEVELS[q.id]) return QUEST_RECOMMENDED_LEVELS[q.id];
  const gp = q.rewardGp ?? 150;
  if (gp >= 1400) return 4;
  if (gp >= 700) return 3;
  if (gp >= 350) return 2;
  return 1;
}

export function isResidentialBuilding(id: BuildingId): boolean {
  return id === 'cottage_1' || id === 'cottage_2' || id === 'cottage_3' || id === 'cottage_4';
}

export function computeTownPopulation(town: TownState): number {
  const baseByStyle =
    town.style === 'city'
      ? 60
      : town.style === 'keep'
        ? 26
        : town.style === 'elven'
          ? 20
          : 10;
  let pop = baseByStyle;
  for (const b of Object.values(town.buildings)) {
    if (!b || b.level <= 0) continue;
    if (isResidentialBuilding(b.id)) {
      pop += b.level >= 3 ? 38 : b.level === 2 ? 20 : 10;
    } else if (b.id === 'walls') {
      pop += b.level >= 3 ? 42 : b.level === 2 ? 24 : 12;
    } else if (b.id === 'market_hall') {
      pop += b.level >= 3 ? 34 : b.level === 2 ? 20 : 10;
    } else if (b.id === 'mage_tower') {
      pop += b.level >= 3 ? 24 : b.level === 2 ? 14 : 6;
    } else if (b.id === 'stables') {
      pop += b.level >= 3 ? 20 : b.level === 2 ? 12 : 6;
    } else if (b.id === 'house') {
      pop += b.level >= 3 ? 14 : b.level === 2 ? 8 : 4;
    } else if (b.id !== 'graveyard') {
      pop += b.level * 3;
    }
  }
  return pop;
}

export function getSettlementTierInfo(town: TownState): SettlementTierInfo {
  const population = computeTownPopulation(town);
  let weeklyIncomeGp = 0;
  for (const cid of RESIDENTIAL_BUILDING_IDS) {
    const lv = town.buildings[cid]?.level ?? 0;
    if (lv >= 3) weeklyIncomeGp += 22;
    else if (lv === 2) weeklyIncomeGp += 10;
    else if (lv === 1) weeklyIncomeGp += 4;
  }
  const marketLv = town.buildings.market_hall?.level ?? 0;
  if (marketLv >= 3) weeklyIncomeGp += 75;
  else if (marketLv === 2) weeklyIncomeGp += 35;
  else if (marketLv === 1) weeklyIncomeGp += 15;

  if (population >= 250) {
    return {
      tier: 'metropolis',
      label: 'Grand Metropolis',
      population,
      nextTierLabel: null,
      nextPopNeeded: null,
      weeklyIncomeGp,
    };
  }
  if (population >= 150) {
    return {
      tier: 'city',
      label: 'Large City',
      population,
      nextTierLabel: 'Grand Metropolis',
      nextPopNeeded: 250,
      weeklyIncomeGp,
    };
  }
  if (population >= 90) {
    return {
      tier: 'market_town',
      label: 'Market Town',
      population,
      nextTierLabel: 'Large City',
      nextPopNeeded: 150,
      weeklyIncomeGp,
    };
  }
  if (population >= 45) {
    return {
      tier: 'town',
      label: 'Medium Town',
      population,
      nextTierLabel: 'Market Town',
      nextPopNeeded: 90,
      weeklyIncomeGp,
    };
  }
  return {
    tier: 'village',
    label: 'Small Village',
    population,
    nextTierLabel: 'Medium Town',
    nextPopNeeded: 45,
    weeklyIncomeGp,
  };
}

function makeCottageBuilding(
  id: 'cottage_1' | 'cottage_2' | 'cottage_3' | 'cottage_4',
  name: string,
  level = 0
): BuildingState {
  return {
    id,
    name,
    level,
    maxLevel: 3,
    unlocked: level > 0,
    buildCost: 140,
    buildDays: 1,
    description:
      'Residential housing that grows town population (+10/+20/+38 citizens) and pays weekly civic rent (+4/+10/+22 GP every 7 days).',
    upgradeCosts: [320, 720],
    upgradeDays: [2, 3],
    upgradeNotes: [
      'Lv 2 (Timber Townhouse): Houses 20 citizens & pays +10 GP weekly rent.',
      'Lv 3 (Stone Manor): Houses 38 citizens, converts walls to dressed stone & pays +22 GP weekly rent!',
    ],
  };
}

function makeTownBuildings(
  tavernName: string,
  outfitterName: string,
  templeName: string,
  tavernLv = 1,
  outfitterLv = 1,
  templeLv = 1,
  watchLv = 0,
  apothecaryLv = 0,
  emporiumLv = 0,
  carpenterLv = 1,
  masonLv = 0,
  blacksmithLv = 0,
  bakeryLv = 0,
  cottageLevels: [number, number, number, number] = [0, 0, 0, 0],
  civic?: { stables?: number; mageTower?: number; marketHall?: number; walls?: number }
): Record<BuildingId, BuildingState> {
  const stablesLv = civic?.stables ?? 0;
  const mageTowerLv = civic?.mageTower ?? 0;
  const marketHallLv = civic?.marketHall ?? 0;
  const wallsLv = civic?.walls ?? 0;
  return {
    tavern: {
      id: 'tavern',
      name: tavernName,
      level: tavernLv,
      maxLevel: 3,
      unlocked: true,
      description: 'Rest overnight, recruit adventurers from all 7 B/X classes, hire retainers & carouse.',
      upgradeCosts: [200, 500],
      upgradeDays: [2, 3],
      upgradeNotes: [
        'Lv 2: Free overnight lodging, tougher Lv 2 veteran recruits & 20% lower hireling wages.',
        'Lv 3: Full 7-class roster + elite Lv 2–3 veterans arrive after every rest.',
      ],
    },
    outfitter: {
      id: 'outfitter',
      name: outfitterName,
      level: outfitterLv,
      maxLevel: 3,
      unlocked: true,
      description: 'Authentic 1980s delving gear, armor, weapons, potions, and oil.',
      upgradeCosts: [250, 600],
      upgradeDays: [2, 4],
      upgradeNotes: [
        'Lv 2: Guild Trade — cuts mundane arms, armor & supply prices in this town by 15%.',
        'Lv 3: Master Quartermaster — 25% mundane gear discount & Masterwork Packs (+200 cn party capacity)!',
      ],
    },
    temple: {
      id: 'temple',
      name: templeName,
      level: templeLv,
      maxLevel: 3,
      unlocked: true,
      description: 'Tithe for Blessings of Dawn and consult the Chapel Sage to identify magic relics.',
      upgradeCosts: [200, 450],
      upgradeDays: [2, 3],
      upgradeNotes: [
        'Lv 2: Blessing of Dawn drops to 75 GP & Sage Identification drops to 15 GP.',
        'Lv 3: Sage Identification drops to 10 GP & grand temple honors.',
      ],
    },
    watch: {
      id: 'watch',
      name: 'Town Watch & Palisade',
      level: watchLv,
      maxLevel: 2,
      unlocked: watchLv > 0,
      buildCost: 350,
      buildDays: 2,
      description: 'Armed militia garrison that slows dungeon Threat growth by 50% & stops road ambushes.',
      upgradeCosts: [450],
      upgradeDays: [3],
      upgradeNotes: ['Lv 2: Fortified stone watchtower — halts all roadside ambushes & reduces Threat gain by 65%!'],
    },
    apothecary: {
      id: 'apothecary',
      name: 'Alchemist Apothecary',
      level: apothecaryLv,
      maxLevel: 2,
      unlocked: apothecaryLv > 0,
      buildCost: 300,
      buildDays: 2,
      description: 'Brews discounted Potions of Healing (35 GP) & Antidote Elixirs (25 GP).',
      upgradeCosts: [400],
      upgradeDays: [3],
      upgradeNotes: ['Lv 2: Master herbalist cuts potion costs further (25 GP Healing / 15 GP Antidote).'],
    },
    emporium: {
      id: 'emporium',
      name: 'Arcane Emporium',
      level: emporiumLv,
      maxLevel: 3,
      unlocked: emporiumLv > 0,
      buildCost: 400,
      buildDays: 2,
      description: 'Rare inks for Scroll Scribing (100 GP) & stocks 1 unique magic curio per building level.',
      upgradeCosts: [500, 1000],
      upgradeDays: [3, 4],
      upgradeNotes: [
        'Lv 2: Cuts Scroll Scribing to 75 GP & unlocks 1 superior Tier 2 magic curio!',
        'Lv 3: Grand Scriptorium (60 GP scrolls) & unlocks 1 legendary Tier 3 +2 artifact!',
      ],
    },
    bank: {
      id: 'bank',
      name: 'Borderland Bank & Vault',
      level: 1,
      maxLevel: 2,
      unlocked: true,
      description: 'Safe strongbox for gold coins (0 cn weight, protected from road raiders).',
      upgradeCosts: [600],
      upgradeDays: [3],
      upgradeNotes: ['Lv 2: Guild Treasury Vault pays +2% compound interest on banked gold every 5 days!'],
    },
    house: {
      id: 'house',
      name: 'Adventurer’s Estate',
      level: 0,
      maxLevel: 3,
      unlocked: false,
      buildCost: 500,
      buildDays: 2,
      description: 'Buy your own town residence for local 0 cn gear storage, free rest, and a Reserve Hero Bench.',
      upgradeCosts: [1200, 3000],
      upgradeDays: [3, 5],
      upgradeNotes: [
        'Lv 2 (Stone Guildhouse): Unlocks Reserve Hero Bench (4 off-duty heroes) to swap party comps without dismissing!',
        'Lv 3 (Borderlands Manor): 8 Reserve Heroes, Boss Trophy Hall & Steward’s Pantry (+2 Torches & +2 Rations on rest)!',
      ],
    },
    graveyard: {
      id: 'graveyard',
      name: 'Hall of the Fallen',
      level: 1,
      maxLevel: 1,
      unlocked: true,
      description: 'Memorial stones for every soul lost across the Borderlands.',
    },
    carpenter: {
      id: 'carpenter',
      name: 'Carpenter’s Workshop',
      level: carpenterLv,
      maxLevel: 1,
      unlocked: carpenterLv > 0,
      buildCost: 200,
      buildDays: 2,
      description: 'Master woodworker who raises new timber buildings (Lv 0→1) and timber expansions (Lv 1→2), one project at a time.',
    },
    mason: {
      id: 'mason',
      name: 'Stone Mason’s Yard',
      level: masonLv,
      maxLevel: 1,
      unlocked: masonLv > 0,
      buildCost: 250,
      buildDays: 2,
      description: 'Master stonemason who converts wooden structures into dressed stone (Lv 3 & fortified stone towers/vaults/manors), one project at a time.',
    },
    blacksmith: {
      id: 'blacksmith',
      name: 'Blacksmith & Armorer',
      level: blacksmithLv,
      maxLevel: 3,
      unlocked: blacksmithLv > 0,
      buildCost: 300,
      buildDays: 2,
      description:
        'Dedicated forge: silver-plate blades vs Undead/Werewolves, repair splintered shields, and forge Masterwork +1 gear.',
      upgradeCosts: [650, 1400],
      upgradeDays: [3, 4],
      upgradeNotes: [
        'Lv 2 (Steel Forge): Unlocks Masterwork +1 weapon tempering, magic shield restoration & cheaper silver-plating!',
        'Lv 3 (Stone Master Forge): Unlocks Masterwork +1 Armor fitting & lowest forging costs!',
      ],
    },
    bakery: {
      id: 'bakery',
      name: 'Bakery & Provisioner',
      level: bakeryLv,
      maxLevel: 3,
      unlocked: bakeryLv > 0,
      buildCost: 220,
      buildDays: 2,
      description:
        'Bakes Hearty Trail Rations (1d6+1 HP Field Camps), Waterproof Torch Pitch (prevents torch dousing) & Campfire Ale.',
      upgradeCosts: [480, 950],
      upgradeDays: [2, 3],
      upgradeNotes: [
        'Lv 2 (Timber Bakehouse): Unlocks Campfire Ale (+2 hireling morale & rallies panicking hirelings) and -15% provision prices!',
        'Lv 3 (Grand Stone Provisioner): -25% provision prices & +1 extra Hearty Ration on every rest in town!',
      ],
    },
    cottage_1: makeCottageBuilding('cottage_1', 'West Lane Cottage', cottageLevels[0]),
    cottage_2: makeCottageBuilding('cottage_2', 'South Gate Cottage', cottageLevels[1]),
    cottage_3: makeCottageBuilding('cottage_3', 'Millstream Cottage', cottageLevels[2]),
    cottage_4: makeCottageBuilding('cottage_4', 'East Ward Cottage', cottageLevels[3]),
    stables: {
      id: 'stables',
      name: 'Stables & Coach House',
      level: stablesLv,
      maxLevel: 3,
      unlocked: stablesLv > 0,
      buildCost: 260,
      buildDays: 2,
      description:
        'Outfits a Borderland Pack Mule (carries up to 2,000 cn off-encumbrance & +2 torch cap), protects highways, and runs Express Stagecoaches.',
      upgradeCosts: [580, 1200],
      upgradeDays: [2, 3],
      upgradeNotes: [
        'Lv 2 (Timber Coach House): Mounted highway escorts eliminate road ambush risk departing or arriving here!',
        'Lv 3 (Stone Grand Post): Express Stagecoach lets you ride to ANY known settlement in 0 days (15 GP fare)!',
      ],
    },
    mage_tower: {
      id: 'mage_tower',
      name: 'Mage’s Tower',
      level: mageTowerLv,
      maxLevel: 3,
      unlocked: mageTowerLv > 0,
      buildCost: 420,
      buildDays: 3,
      description:
        'Arcane scriptorium for buying Lv 1–3 scrolls, transcribing spells directly into spellbooks, and opening an Arcane Waygate.',
      upgradeCosts: [900, 1950],
      upgradeDays: [3, 4],
      upgradeNotes: [
        'Lv 2 (Stone Arcane Spire): Unlocks Lv 2 Arcane Scrolls, Lv 2 Spellbook Scribing & half-price Relic Identification!',
        'Lv 3 (Astral Observatory): Unlocks Lv 3 Scrolls & Scribing (Fireball, Lightning Bolt, Haste) + 0-day Arcane Waygate teleport!',
      ],
    },
    market_hall: {
      id: 'market_hall',
      name: 'Market Square & Trade Hall',
      level: marketHallLv,
      maxLevel: 3,
      unlocked: marketHallLv > 0,
      buildCost: 340,
      buildDays: 2,
      description:
        'Boosts loot sell values (+15%/+25%/+35%), pays weekly Merchant Guild tariffs (+15/+35/+75 GP/wk), and stocks exotic trade goods.',
      upgradeCosts: [760, 1650],
      upgradeDays: [3, 4],
      upgradeNotes: [
        'Lv 2 (Timber Exchange): +25% loot sell bonus, +35 GP/wk Guild Tariffs & unlocks Silvered Weapons and Elixir trade stock!',
        'Lv 3 (Stone Grand Guildhall): +35% loot sell bonus, +75 GP/wk Guild Tariffs & Masterwork Trade Appraisal!',
      ],
    },
    walls: {
      id: 'walls',
      name: 'Town Walls & Gatehouse',
      level: wallsLv,
      maxLevel: 3,
      unlocked: wallsLv > 0,
      buildCost: 380,
      buildDays: 2,
      description:
        'Fortifies the settlement perimeter, slashes connected dungeon Threat growth (-35%/-50%/-70%), and draws settlers (+12/+24/+42 Pop).',
      upgradeCosts: [880, 1850],
      upgradeDays: [3, 4],
      upgradeNotes: [
        'Lv 2 (Stone Curtain Wall): Visually upgrades town perimeter to dressed stone battlements, -50% dungeon Threat & +24 Pop!',
        'Lv 3 (Grand Citadel Gatehouse): -70% dungeon Threat, +42 Pop & Citadel Blessing (+1 starting Hireling Morale)!',
      ],
    },
  };
}

/**
 * Starter Region Pack: "The Oakhaven Borderlands"
 * Demonstrates multi-town travel, multiple dungeons per town, upgradeable buildings,
 * quests/quest givers, named bosses, and hybrid handcrafted + procedural floors.
 */
export function buildBorderlandsWorld(worldSeed: number): WorldState {
  const oakhaven: TownState = {
    id: 'oakhaven',
    name: 'Oakhaven',
    description: 'A mist-shrouded borderland village built above an ancient barrow crypt.',
    style: 'village',
    mapX: 0.25,
    mapY: 0.58,
    connectedTownIds: ['ironford_keep', 'guidos_fort', 'specularum', 'kota_hutan'],
    connectedDungeonIds: [
      'rusty_torch_cellar',
      'oakhaven_quarry_cellar',
      'hollow_oak_hideout',
      'crypt_of_oakhaven',
      'caverns_of_quasqueton',
      'ravine_of_chaos',
      'forgotten_underkeep',
      'journey_to_the_rock',
      'kings_festival',
    ],
    buildings: makeTownBuildings('The Rusty Torch', 'Borderland Outfitter', 'Chapel of the Dawn', 1, 1, 1, 0, 0, 0, 1, 0),
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'tavern:oakhaven:d1'), 6, 1),
    emporiumStock: rollTownEmporiumStock(worldSeed, 'oakhaven'),
    houseStash: [],
    houseRoster: [],
  };

  const ironford: TownState = {
    id: 'ironford_keep',
    name: 'Ironford Keep',
    description: 'A stone borderland fortress guarding the eastern road toward the Sunken Barrows.',
    style: 'keep',
    mapX: 0.62,
    mapY: 0.44,
    connectedTownIds: ['oakhaven', 'borderlands_keep', 'specularum', 'kota_hutan', 'orlane'],
    connectedDungeonIds: ['sunken_barrow', 'pit_of_palimdybis', 'palace_of_silver_princess', 'lost_city_cynidicea', 'castle_caldwell', 'queens_harvest', 'nights_dark_terror'],
    buildings: makeTownBuildings('The Iron Flagon', 'Keep Quartermaster', 'Sanctuary of Law', 2, 2, 1, 1, 0, 1, 0, 1, 1, 0, [1, 0, 0, 0], { stables: 1, walls: 2 }),
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'tavern:ironford:d1'), 6, 2),
    emporiumStock: rollTownEmporiumStock(worldSeed, 'ironford_keep'),
    houseStash: [],
    houseRoster: [],
  };

  const borderlandsKeep: TownState = {
    id: 'borderlands_keep',
    name: 'The Borderlands Keep',
    description: 'Gary Gygax’s iconic frontier stone bastion overlooking the wild fens and the notorious Caves of Chaos.',
    style: 'keep',
    mapX: 0.82,
    mapY: 0.56,
    connectedTownIds: ['ironford_keep', 'orlane'],
    connectedDungeonIds: ['borderlands_wilds', 'caverns_of_chaos'],
    buildings: makeTownBuildings('The Keep Tavern', 'Keep Provisioner & Smithy', 'Keep Chapel', 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, [1, 1, 0, 0], { stables: 1, walls: 2 }),
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'tavern:borderlands_keep:d1'), 6, 2),
    emporiumStock: rollTownEmporiumStock(worldSeed, 'borderlands_keep'),
    houseStash: [],
    houseRoster: [],
  };

  const guidosFort: TownState = {
    id: 'guidos_fort',
    name: 'Guido’s Fort',
    description: 'A rugged frontier palisade on the banks of the mile-wide River Shrill, gazing across at the steaming volcanic bulk of The Hill.',
    style: 'keep',
    mapX: 0.16,
    mapY: 0.18,
    connectedTownIds: ['oakhaven', 'kota_hutan'],
    connectedDungeonIds: ['horror_on_the_hill'],
    buildings: makeTownBuildings('The Lion’s Den', 'Guido’s Frontier Outfitter', 'Fort Shrine of Light', 1, 1, 1, 1, 0, 0, 1, 0),
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'tavern:guidos_fort:d1'), 6, 1),
    emporiumStock: rollTownEmporiumStock(worldSeed, 'guidos_fort'),
    houseStash: [],
    houseRoster: [],
  };

  const specularum: TownState = {
    id: 'specularum',
    name: 'Specularum',
    description: 'The bustling walled port capital of the Grand Duchy of Karameikos — where the Festival of Lucor masks a deadly shadow war between Houses Radu, Torenescu, and Vorloi.',
    style: 'city',
    mapX: 0.44,
    mapY: 0.86,
    connectedTownIds: ['oakhaven', 'ironford_keep'],
    connectedDungeonIds: ['veiled_society', 'castle_amber'],
    buildings: makeTownBuildings('The Golden Griffin', 'Specularum Market Outfitter', 'Cathedral of Lucor', 2, 2, 2, 2, 1, 1, 1, 1, 2, 2, [2, 2, 1, 1], { stables: 2, mageTower: 2, marketHall: 2, walls: 2 }),
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'tavern:specularum:d1'), 6, 2),
    emporiumStock: rollTownEmporiumStock(worldSeed, 'specularum'),
    houseStash: [],
    houseRoster: [],
  };

  const kotaHutan: TownState = {
    id: 'kota_hutan',
    name: 'Kota-Hutan',
    description: 'A serene elven forest village nestled in Hantu Valley beneath Gray Mountain — where silver-barked trees whisper of the Rahib’s shadow and the kidnapped maidens.',
    style: 'elven',
    mapX: 0.38,
    mapY: 0.16,
    connectedTownIds: ['oakhaven', 'guidos_fort', 'ironford_keep'],
    connectedDungeonIds: ['temple_of_gray_mountain', 'forbidden_city'],
    buildings: makeTownBuildings('Silverleaf Pavilion', 'Sylvan Bowyer & Outfitter', 'Shrine of the Quiet Way', 1, 1, 1, 0, 1, 0, 1, 0),
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'tavern:kota_hutan:d1'), 6, 2),
    emporiumStock: rollTownEmporiumStock(worldSeed, 'kota_hutan'),
    houseStash: [],
    houseRoster: [],
  };

  const orlaneBuildings = makeTownBuildings(
    'Inn of the Slumbering Serpent',
    'Finla’s Village Store',
    'Temple of Merikka',
    1, // tavernLv (#25 Slumbering Serpent)
    1, // outfitterLv (#12 Village Store)
    1, // templeLv (#21 Temple of Merikka)
    1, // watchLv (#2 Constable's Quarters)
    1, // apothecaryLv (#20 Vilma Merridie's Cottage)
    0, // emporiumLv
    1, // carpenterLv (#14 Carpenter's Shop)
    0, // masonLv
    1, // blacksmithLv (#15 Blacksmith's Shop)
    0, // bakeryLv (N1 has no separate bakery)
    [1, 1, 1, 1], // #23 Clayborn Farm, #26 Kenton's Millhouse, #9 Dorian & Llywillan, #6 Golden Grain Inn
    { stables: 1, walls: 0 } // #8 Kilian's Livery Stable
  );
  orlaneBuildings.bank.name = 'Haskali’s Jeweler & Moneychanger';
  orlaneBuildings.watch.name = 'Constable Grover’s Quarters';
  orlaneBuildings.apothecary.name = 'Vilma Merridie’s Cottage';
  orlaneBuildings.carpenter.name = 'Orlane Carpenter’s Shop';
  orlaneBuildings.blacksmith.name = 'Orlane Blacksmith';
  orlaneBuildings.stables.name = 'Kilian’s Livery Stable';
  orlaneBuildings.house.name = 'Mayor Ormond’s Residence';
  orlaneBuildings.house.level = 1;
  orlaneBuildings.house.unlocked = true;
  orlaneBuildings.cottage_1.name = 'Alan & Marieke Clayborn’s Farm';
  orlaneBuildings.cottage_2.name = 'Kenton’s Millhouse & Dam';
  orlaneBuildings.cottage_3.name = 'Dorian & Llywillan’s Cottage';
  orlaneBuildings.cottage_4.name = 'The Golden Grain Inn';

  const orlane: TownState = {
    id: 'orlane',
    name: 'Orlane',
    description: 'A quiet, paranoid farming village wedged between the Dim Forest and the Rushmoors — split between honest citizens at the Slumbering Serpent and secret cultists at the Golden Grain & Temple of Merikka.',
    style: 'village',
    mapX: 0.78,
    mapY: 0.44,
    connectedTownIds: ['ironford_keep', 'borderlands_keep', 'helix'],
    connectedDungeonIds: ['orlane_cult_hq', 'reptile_god_cult'],
    buildings: orlaneBuildings,
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'tavern:orlane:d1'), 6, 1),
    emporiumStock: rollTownEmporiumStock(worldSeed, 'orlane'),
    houseStash: [],
    houseRoster: [],
  };

  const helixBuildings = makeTownBuildings(
    'The Brazen Strumpet',
    'Turgen’s Trade Goods',
    'Shrine of St. Ygg',
    2,
    2,
    2,
    2,
    1,
    1,
    0,
    0,
    2,
    1,
    [0, 0, 0, 0],
    { stables: 1, mageTower: 0, marketHall: 1, walls: 1 }
  );
  helixBuildings.bank.name = 'The Rosy Quartz (Huffnpuff)';
  helixBuildings.bank.level = 2;
  helixBuildings.bank.unlocked = true;
  helixBuildings.watch.name = 'Helix Mercenary Guild';
  helixBuildings.apothecary.name = 'The Foul Pheasant';
  helixBuildings.blacksmith.name = 'The Axe & Anvil';
  helixBuildings.stables.name = 'Silver Standard Caravan Yard';
  helixBuildings.market_hall.name = 'Silver Standard Depot';
  helixBuildings.bakery.name = 'Peat-Hearth Mill';
  helixBuildings.house.name = 'Barrow-Delver’s Lodge';
  helixBuildings.house.level = 1;
  helixBuildings.house.unlocked = true;
  helixBuildings.graveyard.name = 'Helix Boneyard';

  const helix: TownState = {
    id: 'helix',
    name: 'Helix',
    description:
      'An isolated frontier village perched between the Blackened Forest and the mist-swept Barrowmoor — swarming with tomb-robbers, mercenaries, and delvers staging expeditions into Barrowmaze.',
    style: 'village',
    mapX: 0.9,
    mapY: 0.22,
    connectedTownIds: ['orlane', 'ironford_keep'],
    connectedDungeonIds: ['barrowmaze'],
    buildings: helixBuildings,
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'tavern:helix:d1'), 7, 2),
    emporiumStock: rollTownEmporiumStock(worldSeed, 'helix'),
    houseStash: [],
    houseRoster: [],
  };

  const barrowmaze = buildBarrowmazeDungeon(worldSeed);

  const rustyTorchCellar: DungeonState = {
    id: 'rusty_torch_cellar',
    name: 'The Rusty Torch Wine Cellar',
    subtitle: 'Lv 1 Starter Crawl — Giant rats, a smuggler’s secret pantry & Griswold the Rat-King beneath Oakhaven’s tavern!',
    theme: 'crypt',
    difficulty: 1,
    seed: hashSeed(worldSeed, 'dungeon:rusty_torch_cellar'),
    maxDepth: 1,
    connectedTownId: 'oakhaven',
    mapX: 0.24,
    mapY: 0.56,
    floorSpecs: {
      1: {
        kind: 'blueprint',
        blueprintId: 'oakhaven_cellar_f1',
        bossId: 'cellar_rat_king',
        relicItemId: 'cellar_silver_blade_1',
      },
    },
    floors: {},
  };

  const oakhavenQuarryCellar: DungeonState = {
    id: 'oakhaven_quarry_cellar',
    name: 'Old Quarry Cellar',
    subtitle: 'Lv 1 Intro Crawl — Kobolds & Skritch the Sapper squatting in Oakhaven’s old stonecutters’ vault (1 hex north)!',
    theme: 'cavern',
    difficulty: 1,
    seed: hashSeed(worldSeed, 'dungeon:oakhaven_quarry_cellar'),
    maxDepth: 1,
    connectedTownId: 'oakhaven',
    mapX: 0.24,
    mapY: 0.44,
    floorSpecs: {
      1: {
        kind: 'blueprint',
        blueprintId: 'oakhaven_quarry_cellar_f1',
        bossId: 'quarry_kobold_sapper',
        relicItemId: 'ironhand_silver_tongs',
      },
    },
    floors: {},
  };

  const hollowOakHideout: DungeonState = {
    id: 'hollow_oak_hideout',
    name: 'Hollow Oak Hideout',
    subtitle: 'Lv 1 Intro Crawl — Red-Cap Merek’s highwaymen camped 1 hex east of Oakhaven along the King’s Road!',
    theme: 'cavern',
    difficulty: 1,
    seed: hashSeed(worldSeed, 'dungeon:hollow_oak_hideout'),
    maxDepth: 1,
    connectedTownId: 'oakhaven',
    mapX: 0.30,
    mapY: 0.50,
    floorSpecs: {
      1: {
        kind: 'blueprint',
        blueprintId: 'hollow_oak_hideout_f1',
        bossId: 'hollow_oak_bandit_boss',
        relicItemId: 'toll_road_strongbox',
      },
    },
    floors: {},
  };

  const cryptOfOakhaven: DungeonState = {
    id: 'crypt_of_oakhaven',
    name: 'Crypt of Oakhaven',
    subtitle: 'Cellar vaults directly beneath the village square',
    theme: 'crypt',
    difficulty: 1,
    seed: hashSeed(worldSeed, 'dungeon:crypt_of_oakhaven'),
    maxDepth: 2,
    connectedTownId: 'oakhaven',
    mapX: 0.25,
    mapY: 0.34,
    floorSpecs: {
      1: { kind: 'procedural' },
      2: { kind: 'procedural', bossId: 'gruk_barrow_ogre' },
    },
    floors: {},
  };

  const cavernsOfQuasqueton: DungeonState = {
    id: 'caverns_of_quasqueton',
    name: 'Caverns of Quasqueton',
    subtitle: 'B1 classic 2-level stronghold of Rogahn & Zelligar (dynamic rooms, pools, tricks & caverns)',
    theme: 'quasqueton',
    difficulty: 1,
    seed: hashSeed(worldSeed, 'dungeon:caverns_of_quasqueton'),
    maxDepth: 2,
    connectedTownId: 'oakhaven',
    mapX: 0.14,
    mapY: 0.72,
    floorSpecs: {
      1: {
        kind: 'blueprint',
        blueprintId: 'quasqueton_f1',
        bossId: 'quasqueton_troglodyte_chief',
        relicItemId: 'zelligar_diary',
      },
      2: {
        kind: 'blueprint',
        blueprintId: 'quasqueton_f2',
        bossId: 'wax_berserker_captain',
        relicItemId: 'rogahn_spear_2',
      },
    },
    floors: {},
  };

  const ravineOfChaos: DungeonState = {
    id: 'ravine_of_chaos',
    name: 'Ravine of Chaos',
    subtitle: 'Handcrafted B2-style goblin & orc cave warrens north-west of town',
    theme: 'cavern',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:ravine_of_chaos'),
    maxDepth: 2,
    connectedTownId: 'oakhaven',
    mapX: 0.46,
    mapY: 0.76,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'ravine_of_chaos_f1', bossId: 'vex_goblin_chief' },
      2: { kind: 'procedural' },
    },
    floors: {},
  };

  const sunkenBarrow: DungeonState = {
    id: 'sunken_barrow',
    name: 'Sunken Barrow Ruins',
    subtitle: 'Moss-choked royal tombs haunted by Krell the Barrow Wight',
    theme: 'ruins',
    difficulty: 3,
    seed: hashSeed(worldSeed, 'dungeon:sunken_barrow'),
    maxDepth: 3,
    connectedTownId: 'ironford_keep',
    mapX: 0.78,
    mapY: 0.2,
    floorSpecs: {
      1: { kind: 'procedural' },
      2: { kind: 'procedural' },
      3: {
        kind: 'blueprint',
        blueprintId: 'sunken_barrow_f3',
        bossId: 'krell_barrow_wight',
        relicItemId: 'amulet_of_dawn',
      },
    },
    floors: {},
  };

  const forgottenUnderkeep: DungeonState = {
    id: 'forgotten_underkeep',
    name: 'The Forgotten Underkeep',
    subtitle: '4-level handcrafted megadungeon: Mines, Goblin Warrens, Drowned Temple & Ancient Crypt',
    theme: 'ruins',
    difficulty: 3,
    seed: hashSeed(worldSeed, 'dungeon:forgotten_underkeep'),
    maxDepth: 4,
    connectedTownId: 'oakhaven',
    mapX: 0.5,
    mapY: 0.28,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'underkeep_f1' },
      2: { kind: 'blueprint', blueprintId: 'underkeep_f2', relicItemId: 'boots_of_silence' },
      3: { kind: 'blueprint', blueprintId: 'underkeep_f3', relicItemId: 'golden_sun_idol' },
      4: {
        kind: 'blueprint',
        blueprintId: 'underkeep_f4',
        bossId: 'malakor_underkeep_lord',
        relicItemId: 'lantern_revealing',
      },
    },
    floors: {},
  };

  const pitOfPalimdybis: DungeonState = {
    id: 'pit_of_palimdybis',
    name: 'The Pit of Palimdybis',
    subtitle: 'Mist-choked abyssal ravine haunted by the faceless cult of Palimdybis',
    theme: 'pit',
    difficulty: 3,
    seed: hashSeed(worldSeed, 'dungeon:pit_of_palimdybis'),
    maxDepth: 5,
    connectedTownId: 'ironford_keep',
    mapX: 0.62,
    mapY: 0.76,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'pit_f1', bossId: 'devil_toad_bobugbubilz', relicItemId: 'shadeslayer_2' },
      2: { kind: 'blueprint', blueprintId: 'pit_f2', bossId: 'yellow_overseer_pit', relicItemId: 'silvery_elixir' },
      3: { kind: 'blueprint', blueprintId: 'pit_f3' },
      4: { kind: 'blueprint', blueprintId: 'pit_f4', bossId: 'blue_warlock_palimdybis', relicItemId: 'pit_mace_1' },
      5: { kind: 'blueprint', blueprintId: 'pit_f5', bossId: 'xoachim_assassin_master', relicItemId: 'venomblade_2' },
    },
    floors: {},
  };

  const borderlandsWilds: DungeonState = {
    id: 'borderlands_wilds',
    name: 'The Borderlands Wilds',
    subtitle: 'B2 outdoor sites: Lizard Men Fens, Black Widow Woods, Raider Camp & Mad Hermit',
    theme: 'borderlands_wilds',
    difficulty: 1,
    seed: hashSeed(worldSeed, 'dungeon:borderlands_wilds'),
    maxDepth: 1,
    connectedTownId: 'borderlands_keep',
    mapX: 0.88,
    mapY: 0.34,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'borderlands_wilds_f1', relicItemId: 'b2_merchant_dagger_1' },
    },
    floors: {},
  };

  const cavesOfChaos: DungeonState = {
    id: 'caverns_of_chaos',
    name: 'The Caves of Chaos',
    subtitle: 'B2 iconic open-sky Ravine Gorge leading to all 11 cave lairs (A–K) from Kobolds to the Shrine of Evil Chaos',
    theme: 'caves_of_chaos',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:caverns_of_chaos'),
    maxDepth: 5,
    connectedTownId: 'borderlands_keep',
    mapX: 0.90,
    mapY: 0.78,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'caves_of_chaos_ravine' },
      2: { kind: 'blueprint', blueprintId: 'caves_of_chaos_f1', bossId: 'b2_kobold_chieftain', relicItemId: 'b2_hand_axe_1' },
      3: { kind: 'blueprint', blueprintId: 'caves_of_chaos_f2', bossId: 'b2_mercenary_ogre', relicItemId: 'b2_wand_paralyzation' },
      4: { kind: 'blueprint', blueprintId: 'caves_of_chaos_f3', bossId: 'b2_shunned_owlbear', relicItemId: 'b2_spear_1' },
      5: { kind: 'blueprint', blueprintId: 'caves_of_chaos_f4', bossId: 'b2_evil_high_priest', relicItemId: 'b2_snake_staff' },
    },
    floors: {},
  };

  const palaceOfSilverPrincess: DungeonState = {
    id: 'palace_of_silver_princess',
    name: 'Palace of the Silver Princess',
    subtitle: 'B3 classic 2-level mystery palace in the Thunder Mountains — 3 paths to shatter the Eye of Arik!',
    theme: 'silver_palace',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:palace_of_silver_princess'),
    maxDepth: 2,
    connectedTownId: 'ironford_keep',
    mapX: 0.62,
    mapY: 0.14,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'silver_palace_f1', bossId: 'b3_tiger_beetle', relicItemId: 'b3_silver_statuette' },
      2: { kind: 'blueprint', blueprintId: 'silver_palace_f2', bossId: 'b3_great_decapus', relicItemId: 'b3_chapel_plate_1' },
    },
    floors: {},
  };

  const lostCityCynidicea: DungeonState = {
    id: 'lost_city_cynidicea',
    name: 'The Lost City of Cynidicea',
    subtitle: 'B4 5-level sunken desert step-pyramid — 3 joinable mask factions, Royal Tombs, Darius & Zargon!',
    theme: 'lost_city',
    difficulty: 3,
    seed: hashSeed(worldSeed, 'dungeon:lost_city_cynidicea'),
    maxDepth: 5,
    connectedTownId: 'ironford_keep',
    mapX: 0.76,
    mapY: 0.88,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'lost_city_f1', relicItemId: 'b4_helm_telepathy' },
      2: { kind: 'blueprint', blueprintId: 'lost_city_f2', relicItemId: 'b4_wand_magic_detect' },
      3: { kind: 'blueprint', blueprintId: 'lost_city_f3', bossId: 'b4_queen_zenobia', relicItemId: 'b2_wand_paralyzation' },
      4: { kind: 'blueprint', blueprintId: 'lost_city_f4', bossId: 'b4_darius_zargon', relicItemId: 'b4_ring_fire_resist' },
      5: { kind: 'blueprint', blueprintId: 'lost_city_f5', bossId: 'b4_zargon_lord', relicItemId: 'b4_zargon_spear_2' },
    },
    floors: {},
  };

  const horrorOnTheHill: DungeonState = {
    id: 'horror_on_the_hill',
    name: 'Horror on the Hill',
    subtitle: 'B5 5-level frontier expedition across River Shrill — Hill Slopes, Ruined Monastery, Hobgoblin King, Labyrinth & Red Dragon!',
    theme: 'horror_hill',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:horror_on_the_hill'),
    maxDepth: 5,
    connectedTownId: 'guidos_fort',
    mapX: 0.07,
    mapY: 0.36,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'hill_f1', bossId: 'b5_hill_ogre', relicItemId: 'sunblade_1' },
      2: { kind: 'blueprint', blueprintId: 'hill_f2', relicItemId: 'b5_dagger_2' },
      3: { kind: 'blueprint', blueprintId: 'hill_f3' },
      4: { kind: 'blueprint', blueprintId: 'hill_f4', bossId: 'b5_derywinki_emperor', relicItemId: 'b5_ghoul_shortsword_2' },
      5: { kind: 'blueprint', blueprintId: 'hill_f5' },
    },
    floors: {},
  };

  const veiledSociety: DungeonState = {
    id: 'veiled_society',
    name: 'The Veiled Society',
    subtitle: 'B6 3-act urban murder-mystery & shadow war in Specularum — Beneath the Floors, Riot & Ambush Streets, and Chambers of the Veiled Ones!',
    theme: 'city_streets',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:veiled_society'),
    maxDepth: 3,
    connectedTownId: 'specularum',
    mapX: 0.30,
    mapY: 0.90,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'b6_cellars_f1' },
      2: { kind: 'blueprint', blueprintId: 'b6_streets_f2' },
      3: { kind: 'blueprint', blueprintId: 'b6_chambers_f3', bossId: 'b6_cartha_radu' },
    },
    floors: {},
  };

  const templeOfGrayMountain: DungeonState = {
    id: 'temple_of_gray_mountain',
    name: 'Temple of Gray Mountain',
    subtitle: 'B7 Rahasia 6-level mystery & puzzle-box — 3-level Elven Temple, Elyas’ Buried Tower, Wine Teleport Mazes, Arena & Inner Sanctum!',
    theme: 'rahasia_temple',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:temple_of_gray_mountain'),
    maxDepth: 6,
    connectedTownId: 'kota_hutan',
    mapX: 0.48,
    mapY: 0.08,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'b7_upper_temple_f1', bossId: 'b7_courtyard_weird', relicItemId: 'b7_rahasia_pendant' },
      2: { kind: 'blueprint', blueprintId: 'b7_middle_temple_f2', bossId: 'b7_bone_golem' },
      3: { kind: 'blueprint', blueprintId: 'b7_lower_temple_f3', bossId: 'b7_the_rahib', relicItemId: 'b7_elyas_sword_1' },
      4: { kind: 'blueprint', blueprintId: 'b7_elyas_tower_f4', bossId: 'b7_karelena', relicItemId: 'b7_wine_superb' },
      5: { kind: 'blueprint', blueprintId: 'b7_treasury_arena_f5', bossId: 'b7_solorena', relicItemId: 'b7_black_opal_eye' },
      6: { kind: 'blueprint', blueprintId: 'b7_inner_sanctum_f6', bossId: 'b7_trilena' },
    },
    floors: {},
  };

  const journeyToTheRock: DungeonState = {
    id: 'journey_to_the_rock',
    name: 'Journey to the Rock',
    subtitle: 'B8 Overland Odyssey & Hall of The Rock — Sylvanhome Manor, 3 Branching Trails (Chameleon Caverns, Ghost City of Tuma, Barrens Sand-Ship), Crone of Chaos & Seven Chests!',
    theme: 'journey_rock',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:journey_to_the_rock'),
    maxDepth: 5,
    connectedTownId: 'oakhaven',
    mapX: 0.08,
    mapY: 0.58,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'b8_sylvanhome_f1', bossId: 'b8_helgarth_harpy', relicItemId: 'b8_helgarth_tiara' },
      2: { kind: 'blueprint', blueprintId: 'b8_western_trail_f2', bossId: 'b8_chameleon_champion' },
      3: { kind: 'blueprint', blueprintId: 'b8_northern_trail_f3', relicItemId: 'b8_potion_invis' },
      4: { kind: 'blueprint', blueprintId: 'b8_southern_trail_f4', relicItemId: 'b8_dragonhide_shield' },
      5: { kind: 'blueprint', blueprintId: 'b8_the_rock_f5', bossId: 'b8_king_alcidaxes', relicItemId: 'b8_sword_of_the_rock_2' },
    },
    floors: {},
  };

  const castleCaldwell: DungeonState = {
    id: 'castle_caldwell',
    name: 'Castle Caldwell & Beyond',
    subtitle: 'B9 5-Adventure Anthology — Clearing Castle Caldwell, Dungeons of Terror, Abduction of Princess Sylvia, The Great Escape & Sanctuary of Elwyn the Ardent!',
    theme: 'castle_caldwell',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:castle_caldwell'),
    maxDepth: 5,
    connectedTownId: 'ironford_keep',
    mapX: 0.74,
    mapY: 0.42,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'b9_castle_caldwell_f1', bossId: 'b9_bandit_leader', relicItemId: 'b9_trader_axe_1' },
      2: { kind: 'blueprint', blueprintId: 'b9_dungeons_terror_f2', bossId: 'b9_berserker_leader', relicItemId: 'b9_undead_sword_1' },
      3: { kind: 'blueprint', blueprintId: 'b9_princess_sylvia_f3', bossId: 'b9_oliver_of_hom', relicItemId: 'b9_oliver_dagger_1' },
      4: { kind: 'blueprint', blueprintId: 'b9_great_escape_f4', bossId: 'b9_outpost_commander', relicItemId: 'b9_ring_fire_resist' },
      5: { kind: 'blueprint', blueprintId: 'b9_elwyn_sanctuary_f5', bossId: 'b9_black_dragon', relicItemId: 'b9_elwyn_warhammer_1' },
    },
    floors: {},
  };

  const kingsFestival: DungeonState = {
    id: 'kings_festival',
    name: 'King’s Festival (Wufwolde Orc Caves)',
    subtitle: 'B11 Karameikan classic — Orc Caves of the Wufwolde Hills, kidnapped Priest Aralic & Deeper Crypt of Petrides!',
    theme: 'cavern',
    difficulty: 1,
    seed: hashSeed(worldSeed, 'dungeon:kings_festival'),
    maxDepth: 2,
    connectedTownId: 'oakhaven',
    mapX: 0.21,
    mapY: 0.44,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'b11_orc_caves_f1', bossId: 'b11_ferret_trainer', relicItemId: 'b11_orc_chief_sword_1' },
      2: { kind: 'blueprint', blueprintId: 'b11_petrides_crypt_f2', bossId: 'b11_thoul', relicItemId: 'b11_petrides_mace_1' },
    },
    floors: {},
  };

  const queensHarvest: DungeonState = {
    id: 'queens_harvest',
    name: 'Queen’s Harvest (Haradraith’s Keep)',
    subtitle: 'B12 sequel to King’s Festival — Kavorquian’s Sealed Basement Vault, Haradraith’s Keep & Mad Queen Ilyana Penhaligon!',
    theme: 'castle_caldwell',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:queens_harvest'),
    maxDepth: 3,
    connectedTownId: 'ironford_keep',
    mapX: 0.68,
    mapY: 0.36,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'b12_kavorquian_vault_f1', bossId: 'b12_mordrain', relicItemId: 'b12_kaerin_sword_2' },
      2: { kind: 'blueprint', blueprintId: 'b12_queens_keep_f2', bossId: 'b12_klossarek', relicItemId: 'b12_bernal_chain_2' },
      3: { kind: 'blueprint', blueprintId: 'b12_queens_dungeons_f3', bossId: 'b12_sergreb', relicItemId: 'b12_blackmaer_greatsword_1' },
    },
    floors: {},
  };

  const nightsDarkTerror: DungeonState = {
    id: 'nights_dark_terror',
    name: 'Night’s Dark Terror (Lost Valley of Hutaaka)',
    subtitle: 'B10 Epic Karameikan Campaign — Sukiskyn Siege, Xitaqa & Golthar’s Invisible Maze, Foamfire Pass & Temple of Pflarr!',
    theme: 'horror_hill',
    difficulty: 3,
    seed: hashSeed(worldSeed, 'dungeon:nights_dark_terror'),
    maxDepth: 4,
    connectedTownId: 'ironford_keep',
    mapX: 0.74,
    mapY: 0.24,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'b10_sukiskyn_wolfskull_f1', bossId: 'b10_gnhass', relicItemId: 'b10_gnhass_axe_1' },
      2: { kind: 'blueprint', blueprintId: 'b10_xitaqa_golthar_f2', bossId: 'b10_plak', relicItemId: 'b10_plak_silmar_2' },
      3: { kind: 'blueprint', blueprintId: 'b10_lost_valley_f3', bossId: 'b10_kforedz', relicItemId: 'b10_night_mace_undead' },
      4: { kind: 'blueprint', blueprintId: 'b10_temple_pflarr_f4', bossId: 'b10_high_priestess', relicItemId: 'b10_golden_bowl' },
    },
    floors: {},
  };

  const orlaneCultHq: DungeonState = {
    id: 'orlane_cult_hq',
    name: 'Orlane Cult Cellars & Temple of Merikka',
    subtitle: 'N1 Act I (In-Town) — Golden Grain kidnapping tunnels, Temple of Merikka cultists, captive Cirilli Finla & High Cleric Abramo!',
    theme: 'ruins',
    difficulty: 2,
    seed: hashSeed(worldSeed, 'dungeon:orlane_cult_hq'),
    maxDepth: 1,
    connectedTownId: 'orlane',
    mapX: 0.72,
    mapY: 0.44,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'n1_orlane_cult_f1', bossId: 'n1_snigrot', relicItemId: 'n1_allard_spear_1' },
    },
    floors: {},
  };

  const reptileGodCult: DungeonState = {
    id: 'reptile_god_cult',
    name: 'Sunken Lair of the Reptile God (Rushmoors)',
    subtitle: 'N1 Finale (Overland Trek) — 5 leagues east of Orlane across the Dim Forest & Rushmoors Swamp: Rushmoors Dike & Explictica Defilus!',
    theme: 'ruins',
    difficulty: 3,
    seed: hashSeed(worldSeed, 'dungeon:reptile_god_cult'),
    maxDepth: 2,
    connectedTownId: 'orlane',
    mapX: 0.9,
    mapY: 0.44,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'n1_rushmoors_dike_f2', bossId: 'n1_jarvis_inigar', relicItemId: 'n1_scaly_slayer_1' },
      2: { kind: 'blueprint', blueprintId: 'n1_lair_explictica_f3', bossId: 'n1_garath_primo', relicItemId: 'n1_ring_free_action' },
    },
    floors: {},
  };

  const castleAmber: DungeonState = {
    id: 'castle_amber',
    name: 'Castle Amber (Château d’Amberville)',
    subtitle: 'X2 Expert Surreal Classic — Gray Mist, Indoor Forest, Amberville Dungeons, Haunted Averoigne & Tomb of Stephen Amber!',
    theme: 'silver_palace',
    difficulty: 4,
    seed: hashSeed(worldSeed, 'dungeon:castle_amber'),
    maxDepth: 4,
    connectedTownId: 'specularum',
    mapX: 0.12,
    mapY: 0.72,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'x2_chateau_west_f1', bossId: 'x2_john_louis', relicItemId: 'x2_richard_sword_3' },
      2: { kind: 'blueprint', blueprintId: 'x2_chapel_dungeons_f2', bossId: 'x2_simon_amber', relicItemId: 'x2_displacer_cloak' },
      3: { kind: 'blueprint', blueprintId: 'x2_averoigne_f3', bossId: 'x2_malachie', relicItemId: 'x2_sword_sylaire_3' },
      4: { kind: 'blueprint', blueprintId: 'x2_tomb_stephen_f4', bossId: 'x2_blue_dragon', relicItemId: 'x2_stephen_ring' },
    },
    floors: {},
  };

  const forbiddenCity: DungeonState = {
    id: 'forbidden_city',
    name: 'Dwellers of the Forbidden City',
    subtitle: 'I1 Jungle Rift Sandbox — Yellow Musk Caves, Tasloi & Bugbear Ruins, Bullywug Pan Lung Lake, Archmage Horan & Yuan-Ti Sanctum!',
    theme: 'borderlands_wilds',
    difficulty: 4,
    seed: hashSeed(worldSeed, 'dungeon:forbidden_city'),
    maxDepth: 4,
    connectedTownId: 'kota_hutan',
    mapX: 0.28,
    mapY: 0.08,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'i1_jungle_gates_f1', bossId: 'i1_aboleth', relicItemId: 'i1_reptile_slayer_1' },
      2: { kind: 'blueprint', blueprintId: 'i1_ruined_city_f2', bossId: 'i1_tasloi_chief', relicItemId: 'i1_sword_wounding' },
      3: { kind: 'blueprint', blueprintId: 'i1_bullywug_lake_f3', bossId: 'i1_king_groak', relicItemId: 'i1_groak_spear_2' },
      4: { kind: 'blueprint', blueprintId: 'i1_yuan_ti_sanctum_f4', bossId: 'i1_kwairno', relicItemId: 'i1_god_egg' },
    },
    floors: {},
  };

  // Winter and the Wolf Princess — Two Linked Sandbox Sites NW of Oakhaven
  const wolfPrincessMountain: DungeonState = {
    id: 'wolf_princess_mountain',
    name: 'Frost-Locked Brun Basin & Grandfather Mountain',
    subtitle: 'Winter & the Wolf Princess (Site A · Lv 4–6) — Ice-Bound Lake Brun, Grandfather Mountain Underworld, Rolling Altar, Wolf Princess & Colossal Rosebush!',
    theme: 'frozen_basin',
    difficulty: 4,
    seed: hashSeed(worldSeed, 'dungeon:wolf_princess_mountain'),
    maxDepth: 3,
    connectedTownId: 'oakhaven',
    mapX: 0.16,
    mapY: 0.38,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'wwp_frozen_valley_f1', bossId: 'wwp_roynia', relicItemId: 'wwp_blood_flail' },
      2: { kind: 'blueprint', blueprintId: 'wwp_grandfather_mtn_f2', bossId: 'wwp_grandmother', relicItemId: 'wwp_resonant_blade' },
      3: { kind: 'blueprint', blueprintId: 'wwp_summer_meadows_f3', bossId: 'wwp_flower_prince', relicItemId: 'wwp_mind_blade' },
    },
    floors: {},
  };

  const wolfPrincessFae: DungeonState = {
    id: 'wolf_princess_fae',
    name: 'Twilight Faerie Forest & Pastel Fae Manor',
    subtitle: 'Winter & the Wolf Princess (Site B · Lv 4–6) — Cookie Glade, Underwater Very Merry House, Psychic Butler Chalmers, Hydra Gaol, Faerie Queen & Heart Vault!',
    theme: 'faerie_twilight',
    difficulty: 4,
    seed: hashSeed(worldSeed, 'dungeon:wolf_princess_fae'),
    maxDepth: 3,
    connectedTownId: 'oakhaven',
    mapX: 0.16,
    mapY: 0.31,
    floorSpecs: {
      1: { kind: 'blueprint', blueprintId: 'wwp_fae_forest_f1', bossId: 'wwp_carpenter', relicItemId: 'wwp_silver_wolfsbane_blade' },
      2: { kind: 'blueprint', blueprintId: 'wwp_fae_manor_f2', bossId: 'wwp_troll_bouncer', relicItemId: 'wwp_the_lopper' },
      3: { kind: 'blueprint', blueprintId: 'wwp_fae_roof_f3', bossId: 'wwp_garden_knight', relicItemId: 'wwp_wolf_princess_heart' },
    },
    floors: {},
  };

  const quests: Record<string, QuestState> = {
    quest_oakhaven_cellar: {
      id: 'quest_oakhaven_cellar',
      title: 'Rats in the Rusty Torch Cellar',
      giverName: 'Bramwell',
      giverTitle: 'Innkeeper of The Rusty Torch',
      townId: 'oakhaven',
      dungeonId: 'rusty_torch_cellar',
      description:
        'Giant rats have overrun the wine cellar beneath The Rusty Torch! Drop through the Wine Cellar Trapdoor inside the tavern taproom and slay Griswold the Rat-King.',
      objectiveType: 'slay_boss',
      targetId: 'cellar_rat_king',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 120,
      rewardXpEach: 220,
      recommendedLevel: 1,
    },
    quest_moonleaf_creek: {
      id: 'quest_moonleaf_creek',
      title: 'Moonleaf by the Creek',
      giverName: 'Bramwell',
      giverTitle: 'Innkeeper of The Rusty Torch',
      townId: 'oakhaven',
      dungeonId: '',
      description:
        'Spring fever is making the rounds in Oakhaven. March 1 hex northwest on the Overworld Atlas to Moonleaf Creek Glade (4,7) and gather a bundle of Wild Moonleaf.',
      objectiveType: 'retrieve_relic',
      targetId: 'wild_moonleaf',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 75,
      rewardXpEach: 150,
      rewardSupplies: { healPotions: 2 },
      recommendedLevel: 1,
    },
    quest_ironhand_tongs: {
      id: 'quest_ironhand_tongs',
      title: 'Ironhand’s Lost Tongs',
      giverName: 'Dorna Ironhand',
      giverTitle: 'Master Armorer',
      townId: 'oakhaven',
      dungeonId: 'oakhaven_quarry_cellar',
      description:
        'Kobolds burrowed into the Old Quarry Cellar 1 hex north of Oakhaven and made off with Dorna’s silver-inlaid smithing tongs. Recover them from Skritch’s vault!',
      objectiveType: 'retrieve_relic',
      targetId: 'ironhand_silver_tongs',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 90,
      rewardXpEach: 180,
      rewardItemId: 'ironhand_silver_dagger',
      recommendedLevel: 1,
    },
    quest_outer_crypt: {
      id: 'quest_outer_crypt',
      title: 'Quiet the Outer Crypt',
      giverName: 'Sister Maren',
      giverTitle: 'Chapel Keeper',
      townId: 'oakhaven',
      dungeonId: 'crypt_of_oakhaven',
      description:
        'Before braving the deep vaults below, descend to Floor 1 of the Crypt of Oakhaven (1 hex south) and put 4 wandering Skeletons to rest.',
      objectiveType: 'slay_kind',
      targetId: 'skeleton',
      targetCount: 4,
      progress: 0,
      status: 'available',
      rewardGp: 100,
      rewardXpEach: 180,
      rewardSupplies: { holyWaterVials: 2 },
      recommendedLevel: 1,
    },
    quest_toll_strongbox: {
      id: 'quest_toll_strongbox',
      title: 'The Toll-Road Strongbox',
      giverName: 'Sly Tamsin',
      giverTitle: 'Corner-Table Informant',
      townId: 'oakhaven',
      dungeonId: 'hollow_oak_hideout',
      description:
        'Red-Cap Merek’s jumpy highwaymen stashed a Wax-Sealed Strongbox inside Hollow Oak Hideout just 1 hex east of Oakhaven. Parley, bribe, or fight to claim it!',
      objectiveType: 'retrieve_relic',
      targetId: 'toll_road_strongbox',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 110,
      rewardXpEach: 200,
      rewardItemId: 'tamsin_sleep_scroll',
      recommendedLevel: 1,
    },
    quest_slay_gruk: {
      id: 'quest_slay_gruk',
      title: 'The Ogre Beneath Oakhaven',
      giverName: 'Sister Maren',
      giverTitle: 'Chapel Keeper',
      townId: 'oakhaven',
      dungeonId: 'crypt_of_oakhaven',
      description: 'Gruk the Barrow Ogre has claimed Floor 2 of the village crypt. Slay the brute!',
      objectiveType: 'slay_boss',
      targetId: 'gruk_barrow_ogre',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 250,
      rewardXpEach: 200,
      rewardItemId: 'oakhaven_shield_1',
    },
    quest_clear_ravine: {
      id: 'quest_clear_ravine',
      title: 'Raiders of the Red Ravine',
      giverName: 'Alderman Vance',
      giverTitle: 'Village Reeve',
      townId: 'oakhaven',
      dungeonId: 'ravine_of_chaos',
      description: 'Goblin raiders ambush caravans from the Ravine of Chaos. Slay 5 Goblins there.',
      objectiveType: 'slay_kind',
      targetId: 'goblin',
      targetCount: 5,
      progress: 0,
      status: 'available',
      rewardGp: 160,
      rewardXpEach: 140,
      rewardItemId: 'elven_bow_1',
    },
    quest_slay_vex: {
      id: 'quest_slay_vex',
      title: 'Bounty: Vex the Ravine Chieftain',
      giverName: 'Captain Garrik',
      giverTitle: 'Militia Watch',
      townId: 'oakhaven',
      dungeonId: 'ravine_of_chaos',
      description: 'End Vex the Ravine Chieftain inside the Ravine of Chaos to shatter the warband.',
      objectiveType: 'slay_boss',
      targetId: 'vex_goblin_chief',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 300,
      rewardXpEach: 240,
      rewardItemId: 'sunblade_1',
    },
    quest_amulet_of_dawn: {
      id: 'quest_amulet_of_dawn',
      title: 'Relic of the Sunken Barrow',
      giverName: 'Lord Warden Halric',
      giverTitle: 'Castellan of Ironford',
      townId: 'ironford_keep',
      dungeonId: 'sunken_barrow',
      description: 'Recover the sacred Amulet of the Dawn from Krell’s Sanctum (Floor 3 of Sunken Barrow Ruins).',
      objectiveType: 'retrieve_relic',
      targetId: 'amulet_of_dawn',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 500,
      rewardXpEach: 400,
      rewardItemId: 'chain_mail_1',
    },
    quest_forgotten_underkeep: {
      id: 'quest_forgotten_underkeep',
      title: 'Conquer the Forgotten Underkeep',
      giverName: 'Guildmaster Aldric',
      giverTitle: 'Explorer’s Charter',
      townId: 'oakhaven',
      dungeonId: 'forgotten_underkeep',
      description: 'Delve all 4 levels of The Forgotten Underkeep (Mines → Warrens → Drowned Temple → Crypt) and destroy Malakor the Lich-Lord!',
      objectiveType: 'slay_boss',
      targetId: 'malakor_underkeep_lord',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 800,
      rewardXpEach: 600,
      rewardItemId: 'dawnbreaker_2',
    },
    quest_people_of_the_pit: {
      id: 'quest_people_of_the_pit',
      title: 'The People of the Pit',
      giverName: 'Marek the Woodcutter',
      giverTitle: 'Escaped Pit Captive',
      townId: 'ironford_keep',
      dungeonId: 'pit_of_palimdybis',
      description: 'Descend into The Pit of Palimdybis south of Ironford Keep, ride the Tentacle Elevator to Floor 4, and slay the High Warlock of Palimdybis before the sacrifice!',
      objectiveType: 'slay_boss',
      targetId: 'blue_warlock_palimdybis',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 800,
      rewardXpEach: 600,
      rewardItemId: 'pit_slayer_amulet',
    },
    quest_assassins_of_the_pit: {
      id: 'quest_assassins_of_the_pit',
      title: 'Assassins of the Pit',
      giverName: 'Marek the Woodcutter',
      giverTitle: 'Escaped Pit Captive',
      townId: 'ironford_keep',
      dungeonId: 'pit_of_palimdybis',
      description: 'Discover the secret cliffside descent on Pit Floor 1 (Area 1-5 or 1-18) and end Xoachim, Grandfather of Assassins!',
      objectiveType: 'slay_boss',
      targetId: 'xoachim_assassin_master',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 600,
      rewardXpEach: 450,
    },
    quest_quasqueton_journal: {
      id: 'quest_quasqueton_journal',
      title: 'In Search of the Unknown',
      giverName: 'Sage Halvor',
      giverTitle: 'Borderland Antiquarian',
      townId: 'oakhaven',
      dungeonId: 'caverns_of_quasqueton',
      description: 'Explore the Upper Stronghold of Quasqueton west of Oakhaven and recover Zelligar’s Coded Journal from his western chambers.',
      objectiveType: 'retrieve_relic',
      targetId: 'zelligar_diary',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 220,
      rewardXpEach: 180,
      rewardItemId: 'potion_invisibility',
    },
    quest_quasqueton_hoard: {
      id: 'quest_quasqueton_hoard',
      title: 'Legacy of Rogahn & Zelligar',
      giverName: 'Sage Halvor',
      giverTitle: 'Borderland Antiquarian',
      townId: 'oakhaven',
      dungeonId: 'caverns_of_quasqueton',
      description: 'Descend into Quasqueton’s Lower Caverns, uncover the secret Treasure Cave, and defeat Rogahn’s Animated Wax Champion!',
      objectiveType: 'slay_boss',
      targetId: 'wax_berserker_captain',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 420,
      rewardXpEach: 320,
      rewardItemId: 'ring_prot_1',
    },
    quest_b2_mad_hermit: {
      id: 'quest_b2_mad_hermit',
      title: 'Shadows in the Borderlands Wilds',
      giverName: 'The Keep Curate',
      giverTitle: 'Keeper of the Chapel',
      townId: 'borderlands_keep',
      dungeonId: 'borderlands_wilds',
      description: 'Scour the Borderlands Wilds around the Keep and end the treacherous Mad Hermit of the North Woods (and his leaping mountain lion)!',
      objectiveType: 'slay_boss',
      targetId: 'b2_mad_hermit',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 240,
      rewardXpEach: 200,
      rewardItemId: 'potion_invisibility',
    },
    quest_b2_minotaur: {
      id: 'quest_b2_minotaur',
      title: 'Bounty: The Eater of Men',
      giverName: 'The Castellan',
      giverTitle: 'Lord of the Borderlands Keep',
      townId: 'borderlands_keep',
      dungeonId: 'caverns_of_chaos',
      description: 'Brave the High Rim Labyrinth (Floor 3, Area I) of the Caves of Chaos and slay the Minotaur terrorizing the frontier!',
      objectiveType: 'slay_boss',
      targetId: 'b2_minotaur_lord',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 450,
      rewardXpEach: 350,
      rewardItemId: 'b2_spear_1',
    },
    quest_b2_shrine_of_chaos: {
      id: 'quest_b2_shrine_of_chaos',
      title: 'Shatter the Shrine of Evil Chaos',
      giverName: 'The Castellan',
      giverTitle: 'Lord of the Borderlands Keep',
      townId: 'borderlands_keep',
      dungeonId: 'caverns_of_chaos',
      description: 'Ascend to the highest gorge of the Caves of Chaos (Floor 4, Area K), breach the Shrine of Evil Chaos, and destroy the Evil High Priest!',
      objectiveType: 'slay_boss',
      targetId: 'b2_evil_high_priest',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 900,
      rewardXpEach: 650,
      rewardItemId: 'b2_plate_mail_1',
    },
    quest_b3_eye_of_arik: {
      id: 'quest_b3_eye_of_arik',
      title: 'Palace of the Silver Princess',
      giverName: 'Lyra of the Protectors',
      giverTitle: 'Faerie Emissary of Haven',
      townId: 'ironford_keep',
      dungeonId: 'palace_of_silver_princess',
      description: 'Enter the ruined white-marble Palace north of Ironford Keep and shatter the cursed Eye of Arik (via Rowena’s Ice Harp, two Silver Dragon Statuettes, or the Ruby Sword of Arik) without looting Princess Argenta’s royal chambers!',
      objectiveType: 'slay_boss',
      targetId: 'b3_eye_of_arik_resolved',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 400,
      rewardXpEach: 500,
    },
    quest_b3_catharandamus: {
      id: 'quest_b3_catharandamus',
      title: 'Bounty: Catharandamus, Cleric of Arik',
      giverName: 'Lyra of the Protectors',
      giverTitle: 'Faerie Emissary of Haven',
      townId: 'ironford_keep',
      dungeonId: 'palace_of_silver_princess',
      description: 'Storm the Upper Palace Summoning Room (Floor 2 SE) and defeat the evil cleric Catharandamus and his werewolf bodyguard Alha!',
      objectiveType: 'slay_boss',
      targetId: 'b3_catharandamus',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 350,
      rewardXpEach: 300,
      rewardItemId: 'potion_invisibility',
    },
    quest_b4_darius_cult: {
      id: 'quest_b4_darius_cult',
      title: 'The Lost City: Cult Beneath the Sands',
      giverName: 'Tariq the Caravan Guide',
      giverTitle: 'Sandstorm Survivor',
      townId: 'ironford_keep',
      dungeonId: 'lost_city_cynidicea',
      description: 'Cross the southern dunes to the Step-Pyramid of Cynidicea, ally with the masked brotherhoods, descend to Tier 5 (Floor 4), and slay Evil High Priest Darius!',
      objectiveType: 'slay_boss',
      targetId: 'b4_darius_zargon',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 500,
      rewardXpEach: 400,
      rewardItemId: 'potion_invisibility',
    },
    quest_b4_zargon_horn: {
      id: 'quest_b4_zargon_horn',
      title: 'Unmake Zargon, Horror of Cynidicea',
      giverName: 'Tariq the Caravan Guide',
      giverTitle: 'Sandstorm Survivor',
      townId: 'ironford_keep',
      dungeonId: 'lost_city_cynidicea',
      description: 'Descend into the Expert Lower Pyramid (Floor 5), defeat the twelve-tentacled monstrosity Zargon, and cast Zargon’s Black Horn into the Volcanic Eye of Zargon!',
      objectiveType: 'slay_boss',
      targetId: 'b4_zargon_horn_destroyed',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 900,
      rewardXpEach: 750,
    },
    quest_b5_hill_ogre: {
      id: 'quest_b5_hill_ogre',
      title: 'The Bully Ogre of The Hill',
      giverName: 'The Old Timer',
      giverTitle: 'Grizzled River Shrill Scout',
      townId: 'guidos_fort',
      dungeonId: 'horror_on_the_hill',
      description: 'Cross River Shrill to the Surface of The Hill (Floor 1), slay the Bully Ogre Chief terrorizing the slopes, and claim his severed head!',
      objectiveType: 'slay_boss',
      targetId: 'b5_hill_ogre',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 250,
      rewardXpEach: 200,
    },
    quest_b5_hobgoblin_king: {
      id: 'quest_b5_hobgoblin_king',
      title: 'Stronghold of the Hobgoblin King',
      giverName: 'The Old Timer',
      giverTitle: 'Grizzled River Shrill Scout',
      townId: 'guidos_fort',
      dungeonId: 'horror_on_the_hill',
      description: 'Descend through the Ruined Monastery into Dungeon Level I (Floor 3), sabotage the war-stores, and defeat the Hobgoblin King!',
      objectiveType: 'slay_boss',
      targetId: 'b5_hobgoblin_king',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 500,
      rewardXpEach: 350,
      rewardItemId: 'potion_heal',
    },
    quest_b5_red_dragon: {
      id: 'quest_b5_red_dragon',
      title: 'The Horror on the Hill',
      giverName: 'The Old Timer',
      giverTitle: 'Grizzled River Shrill Scout',
      townId: 'guidos_fort',
      dungeonId: 'horror_on_the_hill',
      description: 'Brave the Twisting Labyrinth and Bridges of Death to Dungeon Level III (Floor 5) and slay or subdue the Young Red Dragon lairing beneath The Hill!',
      objectiveType: 'slay_boss',
      targetId: 'b5_red_dragon',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1200,
      rewardXpEach: 750,
    },
    quest_b6_murder_beneath: {
      id: 'quest_b6_murder_beneath',
      title: 'Voices Beneath the Floors',
      giverName: 'Goodwife Thanato',
      giverTitle: 'Old Town Housewife',
      townId: 'specularum',
      dungeonId: 'veiled_society',
      description: 'Descend into Goodwife Thanato’s Root Cellar (Floor 1), uncover the hidden tunnels beneath Specularum, and investigate the murder of Lucia Vorloi!',
      objectiveType: 'retrieve_relic',
      targetId: 'b6_torenescu_signet',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 200,
      rewardXpEach: 220,
    },
    quest_b6_simion_contract: {
      id: 'quest_b6_simion_contract',
      title: 'Shadows on the Wharf',
      giverName: 'Theosius & Veiled Courier',
      giverTitle: 'Rival Specularum Factions',
      townId: 'specularum',
      dungeonId: 'veiled_society',
      description: 'Choose your side on Specularum’s Streets (Floor 2): guard Simion Torenescu and defeat red-haired Flaviare, OR carry out the Veiled Society’s midnight contract!',
      objectiveType: 'slay_boss',
      targetId: 'b6_flaviare',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 500,
      rewardXpEach: 350,
    },
    quest_b6_siren_bloom: {
      id: 'quest_b6_siren_bloom',
      title: 'The Sweet Death Below',
      giverName: 'Aristo the Wine Merchant',
      giverTitle: 'Vinter’s Lane Vintner',
      townId: 'specularum',
      dungeonId: 'veiled_society',
      description: 'Rumors speak of a hypnotic carnivorous Sirenflower blooming in the hidden tunnels beneath the Blue Water Mead Hall (Floor 3). Burn out its root!',
      objectiveType: 'slay_kind',
      targetId: 'sirenflower',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 300,
      rewardXpEach: 250,
    },
    quest_b6_unmask_veil: {
      id: 'quest_b6_unmask_veil',
      title: 'Unmask the Veiled Society',
      giverName: 'Duke Stefan Karameikos III',
      giverTitle: 'Ruler of the Grand Duchy',
      townId: 'specularum',
      dungeonId: 'veiled_society',
      description: 'Infiltrate the Chambers of the Veiled Ones beneath the Blue Water Mead Hall (Floor 3), defeat usurper Cartha Radu, and decide Specularum’s fate with Zweis Radu and the Radu Ledger Papers!',
      objectiveType: 'slay_boss',
      targetId: 'b6_cartha_radu',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1000,
      rewardXpEach: 650,
      rewardItemId: 'b6_ducal_medal',
    },
    quest_b7_rahasia_plea: {
      id: 'quest_b7_rahasia_plea',
      title: 'Rahasia’s Plea: Shadow of the Rahib',
      giverName: 'Rahasia',
      giverTitle: 'Maiden of Kota-Hutan',
      townId: 'kota_hutan',
      dungeonId: 'temple_of_gray_mountain',
      description: 'Brave the Temple of Gray Mountain north of Kota-Hutan, defeat the evil cleric known as the Rahib (Floor 3), and learn the fate of Rahasia’s father and betrothed Hasan — sparing the charmed Siswa!',
      objectiveType: 'slay_boss',
      targetId: 'b7_the_rahib',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 450,
      rewardXpEach: 350,
      rewardItemId: 'b7_rahib_mace_1',
    },
    quest_b7_rahasia_talisman: {
      id: 'quest_b7_rahasia_talisman',
      title: 'The Talisman of Rahasia',
      giverName: 'Elder Tala',
      giverTitle: 'Keeper of the Quiet Way',
      townId: 'kota_hutan',
      dungeonId: 'temple_of_gray_mountain',
      description: 'Seek Ular-Taman in the Lower Temple (Floor 3) for Elyas’s Black Jade Ring, unlock Rahasia’s Golden Pendant in the Hall of the Truthful Way (Floor 1, Area 22e), and unite them into the Talisman of Rahasia!',
      objectiveType: 'retrieve_relic',
      targetId: 'b7_talisman_rahasia',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 350,
      rewardXpEach: 300,
    },
    quest_b7_free_maidens: {
      id: 'quest_b7_free_maidens',
      title: 'The Stolen Maidens of Hantu Valley',
      giverName: 'Elder Tala',
      giverTitle: 'Keeper of the Quiet Way',
      townId: 'kota_hutan',
      dungeonId: 'temple_of_gray_mountain',
      description: 'Search the buried Tower of Elyas (Floor 4) to free captive maiden Miryala and rescue Rahasia’s betrothed Hasan from the Temple Prison Cells (Floor 3)!',
      objectiveType: 'slay_boss',
      targetId: 'b7_maidens_rescued',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 400,
      rewardXpEach: 320,
      rewardItemId: 'potion_heal',
    },
    quest_b7_banish_witches: {
      id: 'quest_b7_banish_witches',
      title: 'The Black Opal Eye & The Three Witches',
      giverName: 'Rahasia',
      giverTitle: 'Maiden of Kota-Hutan',
      townId: 'kota_hutan',
      dungeonId: 'temple_of_gray_mountain',
      description: 'Descend into Elyas’ Treasury (Floor 5), decode the Tower Wine Teleport Mazes, claim the Black Opal Eye from the South Treasury, purify it at the Speaking Obelisk (Floor 6), and socket it into the Dragon Throne to banish Karelena, Solorena & Trilena forever!',
      objectiveType: 'slay_boss',
      targetId: 'b7_witches_banished',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1100,
      rewardXpEach: 750,
      rewardItemId: 'b7_elven_blessing_ring',
    },
    quest_b8_secret_of_the_rock: {
      id: 'quest_b8_secret_of_the_rock',
      title: 'The Secret of The Rock',
      giverName: 'Jenlar Temlin',
      giverTitle: 'Steward of Lirdrium Arkayz',
      townId: 'oakhaven',
      dungeonId: 'journey_to_the_rock',
      description: 'Travel west to The Manor of Lirdrium Arkayz, brave one of three perilous overland trails (Western Chameleon Caverns, Northern Ghost City of Tuma, or Southern Barrens Desert), pass the Crone of Chaos, enter the narrow face of The Rock (Floor 5), and bring back Arkayz’s T-Shaped Red-Stone Talisman & The Secret of The Rock!',
      objectiveType: 'retrieve_relic',
      targetId: 'b8_arkayz_talisman',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1600,
      rewardXpEach: 750,
      rewardItemId: 'b8_arkayz_signet',
    },
    quest_b8_harpy_queen: {
      id: 'quest_b8_harpy_queen',
      title: 'Helgarth, Queen of Harpies',
      giverName: 'Jenlar Temlin',
      giverTitle: 'Steward of Lirdrium Arkayz',
      townId: 'oakhaven',
      dungeonId: 'journey_to_the_rock',
      description: 'A growth-swollen Harpy Queen named Helgarth has nested along the Sylvanhome Forest road just east of The Manor (Floor 1). Slay her so travelers can reach The Divided Trail safely!',
      objectiveType: 'slay_boss',
      targetId: 'b8_helgarth_harpy',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 300,
      rewardXpEach: 250,
      rewardItemId: 'potion_heal',
    },
    quest_b8_crone_of_chaos: {
      id: 'quest_b8_crone_of_chaos',
      title: 'The Crone at The Rock’s Foot',
      giverName: 'Jenlar Temlin',
      giverTitle: 'Steward of Lirdrium Arkayz',
      townId: 'oakhaven',
      dungeonId: 'journey_to_the_rock',
      description: 'Legends warn of a deceptive hag who guards the approaches to The Rock (Floor 5) with floating Daggers of Sorcery. Unmask and destroy The Crone of Chaos!',
      objectiveType: 'slay_boss',
      targetId: 'b8_crone_of_chaos',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 500,
      rewardXpEach: 400,
    },
    quest_b9_clear_castle: {
      id: 'quest_b9_clear_castle',
      title: 'The Clearing of Castle Caldwell',
      giverName: 'Clifton Caldwell',
      giverTitle: 'Merchant Lord of Castle Caldwell',
      townId: 'ironford_keep',
      dungeonId: 'castle_caldwell',
      description: 'Wealthy merchant Clifton Caldwell overpaid for an abandoned castle east of Ironford Keep—only to find it overrun! Clear Floor 1, question the Speaking Shepherd Statue, deal with the Traders, and defeat the Bandit Leader!',
      objectiveType: 'slay_boss',
      targetId: 'b9_bandit_leader',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 400,
      rewardXpEach: 300,
      rewardItemId: 'potion_heal',
    },
    quest_b9_dungeons_terror: {
      id: 'quest_b9_dungeons_terror',
      title: 'Dungeons of Terror (Room 21)',
      giverName: 'Clifton Caldwell',
      giverTitle: 'Merchant Lord of Castle Caldwell',
      townId: 'ironford_keep',
      dungeonId: 'castle_caldwell',
      description: 'Descend through Castle Caldwell’s unlocked Room 21 Trapdoor (Floor 2), survive the Doppelganger & Ten Sarcophagi Tomb, uncover the Escape Riddle Scroll, and chant "OWAH TAGOO SIAM" to escape!',
      objectiveType: 'slay_boss',
      targetId: 'b9_dungeons_escaped',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 450,
      rewardXpEach: 350,
    },
    quest_b9_princess_sylvia: {
      id: 'quest_b9_princess_sylvia',
      title: 'The Abduction of Princess Sylvia',
      giverName: 'Gerard the Peasant Scout',
      giverTitle: 'Royal Dispatch (Ironford Keep)',
      townId: 'ironford_keep',
      dungeonId: 'castle_caldwell',
      description: 'Storm the hill fortress of evil magic-user Oliver of Hom (Floor 3), pierce his Phantasmal Force trick, defeat or capture Oliver alive (+500 GP bonus via Subdue Mode [U]!), and free Princess Sylvia!',
      objectiveType: 'slay_boss',
      targetId: 'b9_sylvia_rescued',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 800,
      rewardXpEach: 450,
    },
    quest_b9_great_escape: {
      id: 'quest_b9_great_escape',
      title: 'The Great Escape (Enemy Outpost)',
      giverName: 'Gerard the Peasant Scout',
      giverTitle: 'Royal Dispatch (Ironford Keep)',
      townId: 'ironford_keep',
      dungeonId: 'castle_caldwell',
      description: 'Outwit the distracted Gnoll Jailer in the Enemy Outpost (Floor 4), unlock the Armory, defeat the Outpost Commander, raid the hidden wine-rack Treasury, and break out the East Porch!',
      objectiveType: 'slay_boss',
      targetId: 'b9_outpost_commander',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 700,
      rewardXpEach: 450,
      rewardItemId: 'b9_commander_shield_1',
    },
    quest_b9_elwyn_sanctuary: {
      id: 'quest_b9_elwyn_sanctuary',
      title: 'The Sanctuary of Elwyn the Ardent',
      giverName: 'Gerard the Peasant Scout',
      giverTitle: 'Royal Dispatch (Ironford Keep)',
      townId: 'ironford_keep',
      dungeonId: 'castle_caldwell',
      description: 'Brave Elwyn’s double-spiral Black Iron Fortress (Floor 5), survive the hinged-floor Orc trap, Wood Golem, and sleeping Black Dragon, part the 4 Curtained Murals, recover the clapperless Sacred Platinum Bell of Namyats, and vanquish Elwyn the Ardent!',
      objectiveType: 'retrieve_relic',
      targetId: 'b9_bell_of_namyats',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1500,
      rewardXpEach: 750,
      rewardItemId: 'b9_king_medal',
    },
    // ---- B11: King's Festival ----
    quest_b11_rescue_aralic: {
      id: 'quest_b11_rescue_aralic',
      title: 'King’s Festival: Rescue Priest Aralic',
      giverName: 'Janner of Stallanford',
      giverTitle: 'Wufwolde Hills Tracker',
      townId: 'oakhaven',
      dungeonId: 'kings_festival',
      description: 'Orcs raided Stallanford on the eve of King’s Festival and carried off Priest Aralic into the Wufwolde Orc Caves (Floor 1). Slay the Wufwolde Orc Chief and free Aralic!',
      objectiveType: 'slay_boss',
      targetId: 'b11_orc_chief',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 220,
      rewardXpEach: 180,
      rewardItemId: 'b11_continual_light_gem',
    },
    quest_b11_petrides_crypt: {
      id: 'quest_b11_petrides_crypt',
      title: 'The Deeper Crypt of Petrides',
      giverName: 'Janner of Stallanford',
      giverTitle: 'Wufwolde Hills Tracker',
      townId: 'oakhaven',
      dungeonId: 'kings_festival',
      description: 'Search behind Priest Aralic’s cell for the secret stairs into Floor 2, defeat the regenerating Thoul, and purge Petrides the Chaotic Cleric!',
      objectiveType: 'slay_boss',
      targetId: 'b11_petrides',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 350,
      rewardXpEach: 260,
      rewardItemId: 'b11_staff_of_healing',
    },
    // ---- B12: Queen's Harvest ----
    quest_b12_kavorquian_vault: {
      id: 'quest_b12_kavorquian_vault',
      title: 'Kavorquian’s Sealed Basement Vault',
      giverName: 'Lord Kaerin Penhaligon',
      giverTitle: 'Heir of Wizard Kavorquian',
      townId: 'ironford_keep',
      dungeonId: 'queens_harvest',
      description: 'Brave late Wizard Kavorquian’s trap-filled basement (Floor 1 of Queen’s Harvest), bypass the Gargoyle and vault raiders, and recover Kavorquian’s Diamond & Pearl Tiara!',
      objectiveType: 'retrieve_relic',
      targetId: 'b12_diamond_tiara',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 400,
      rewardXpEach: 280,
      rewardItemId: 'b12_kaerin_sword_2',
    },
    quest_b12_queens_harvest: {
      id: 'quest_b12_queens_harvest',
      title: 'Harvest of Death: Slay Queen Ilyana',
      giverName: 'Lord Kaerin Penhaligon',
      giverTitle: 'Heir of Wizard Kavorquian',
      townId: 'ironford_keep',
      dungeonId: 'queens_harvest',
      description: 'Assault Haradraith’s Keep in the Black Peaks (Floors 2–3), parley with or break the Chaos tribes, free Weretigress Sarala, and slay mad Queen Ilyana Penhaligon!',
      objectiveType: 'slay_boss',
      targetId: 'b12_ilyana_queen',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 900,
      rewardXpEach: 520,
      rewardItemId: 'b12_elendorath_sword_2',
    },
    // ---- B10: Night's Dark Terror ----
    quest_b10_rescue_stephan: {
      id: 'quest_b10_rescue_stephan',
      title: 'Siege of Sukiskyn & Golthar’s Tower',
      giverName: 'Pyotr of Sukiskyn',
      giverTitle: 'Borderland Horse-Breeder',
      townId: 'ironford_keep',
      dungeonId: 'nights_dark_terror',
      description: 'Break the Wolfskull siege (Floor 1), storm the Ruins of Xitaqa (Floor 2), rescue Stephan from the Invisible Minotaur Maze, and slay Iron Ring Master Golthar!',
      objectiveType: 'slay_boss',
      targetId: 'b10_golthar',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 650,
      rewardXpEach: 420,
      rewardItemId: 'b10_plak_silmar_2',
    },
    quest_b10_lost_valley: {
      id: 'quest_b10_lost_valley',
      title: 'The Lost Valley of Hutaaka & Kartoeba',
      giverName: 'Pyotr of Sukiskyn',
      giverTitle: 'Borderland Horse-Breeder',
      townId: 'ironford_keep',
      dungeonId: 'nights_dark_terror',
      description: 'Follow the glowing Hutaakan Tapestry behind Foamfire Falls (Floors 3–4), brave the Temple of Pflarr, and slay Kartoeba — "The Thing in the Pit"!',
      objectiveType: 'slay_boss',
      targetId: 'b10_kartoeba',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1400,
      rewardXpEach: 780,
      rewardItemId: 'b10_priestess_plate_2',
    },
    // ---- N1: Against the Cult of the Reptile God ----
    quest_n1_orlane_cult: {
      id: 'quest_n1_orlane_cult',
      title: 'Unmask the Orlane Cult',
      giverName: 'Mayor Zakarias Ormond',
      giverTitle: 'Mayor of Orlane',
      townId: 'orlane',
      dungeonId: 'orlane_cult_hq',
      description: 'Investigate the Golden Grain Inn cellar trapdoor and corrupted Temple of Merikka right inside Orlane, rescue Cirilli Finla, and defeat Mad High Cleric Abramo!',
      objectiveType: 'slay_boss',
      targetId: 'n1_abramo',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 420,
      rewardXpEach: 300,
      rewardItemId: 'n1_brooch_shielding',
    },
    quest_n1_reptile_god: {
      id: 'quest_n1_reptile_god',
      title: 'Slay Explictica Defilus, The Reptile God',
      giverName: 'Mayor Zakarias Ormond',
      giverTitle: 'Mayor of Orlane',
      townId: 'orlane',
      dungeonId: 'reptile_god_cult',
      description: 'March overland 5 hexes east of Orlane across the Dim Forest and deep into the Rushmoors Swamp (20,7)! Conquer Rushmoors Dike (F1) and the Sunken Lair (F2) to destroy Spirit Naga Explictica Defilus!',
      objectiveType: 'slay_boss',
      targetId: 'n1_explictica_defilus',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1000,
      rewardXpEach: 620,
      rewardItemId: 'n1_ring_free_action',
    },
    // ---- X2: Castle Amber ----
    quest_x2_silver_keys: {
      id: 'quest_x2_silver_keys',
      title: 'Escape the Gray Mist of Castle Amber',
      giverName: 'Gérard de l’Automne',
      giverTitle: 'Glantrian Troubadour',
      townId: 'specularum',
      dungeonId: 'castle_amber',
      description: 'Survive Château d’Amberville’s West Wing, Glass-Domed Indoor Forest, Chapel & Dungeons (Floors 1–2), consult Claude Amber, and shatter the Amber Golem at the Gate of the Silver Keys!',
      objectiveType: 'slay_boss',
      targetId: 'x2_amber_golem',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 850,
      rewardXpEach: 550,
      rewardItemId: 'x2_displacer_cloak',
    },
    quest_x2_curse_of_amber: {
      id: 'quest_x2_curse_of_amber',
      title: 'Relics of Averoigne & Stephen’s Tomb',
      giverName: 'Gérard de l’Automne',
      giverTitle: 'Glantrian Troubadour',
      townId: 'specularum',
      dungeonId: 'castle_amber',
      description: 'Conquer the Four Relic Trials of Averoigne (Floor 3), brave the Elemental Tomb of Stephen Amber (Floor 4), and slay the Five-Headed Tomb Hydra to free Prince Stephen!',
      objectiveType: 'slay_boss',
      targetId: 'x2_five_headed_hydra',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 2000,
      rewardXpEach: 950,
      rewardItemId: 'x2_stephen_ring',
    },
    // ---- I1: Dwellers of the Forbidden City ----
    quest_i1_forbidden_cartel: {
      id: 'quest_i1_forbidden_cartel',
      title: 'Shatter the Forbidden City Cartel',
      giverName: 'Chief Kalo',
      giverTitle: 'Jungle Village Elder',
      townId: 'kota_hutan',
      dungeonId: 'forbidden_city',
      description: 'Brave the Yellow Musk approaches, Tasloi canopy, Bugbear ruins, and Bullywug marshes (Floors 1–4) to slay Archmage Horan and shatter the caravan-raiding cartel!',
      objectiveType: 'slay_boss',
      targetId: 'i1_horan',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1100,
      rewardXpEach: 650,
      rewardItemId: 'i1_jewel_flawlessness',
    },
    quest_i1_serpent_god: {
      id: 'quest_i1_serpent_god',
      title: 'Rescue Zura from the Serpent God',
      giverName: 'Chief Kalo',
      giverTitle: 'Jungle Village Elder',
      townId: 'kota_hutan',
      dungeonId: 'forbidden_city',
      description: 'Storm the Yuan-Ti Amphitheatre & Hall of the Serpent God (Floor 4 of Dwellers of the Forbidden City), slay the Yuan-Ti Abomination Matriarch, and rescue Chief Kalo’s son Zura!',
      objectiveType: 'slay_boss',
      targetId: 'i1_yuan_ti_matriarch',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1800,
      rewardXpEach: 900,
      rewardItemId: 'i1_trident_3',
    },
    // ---- Winter and the Wolf Princess (Oakhaven Sandbox Adventure · Lv 4–6) ----
    quest_wwp_endless_frost: {
      id: 'quest_wwp_endless_frost',
      title: 'The Endless Frost of Brun Basin',
      giverName: 'Clara “Goodwife” Gump',
      giverTitle: 'Harby Farmers’ Guild Envoy',
      townId: 'oakhaven',
      dungeonId: 'wolf_princess_mountain',
      description: 'An unnatural winter has locked Brun Basin (Hex 3,6) in snow and unleashed wolf-worshipping love cults. Ride northwest from Oakhaven, scatter Roynia’s Kormish Reavers on Floor 1, and uncover the secret tying Grandfather Mountain to the Twilight Faerie Forest (Hex 3,5).',
      objectiveType: 'slay_boss',
      targetId: 'wwp_roynia',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 650,
      rewardXpEach: 500,
      rewardSupplies: { rations: 6, healPotions: 2 },
      recommendedLevel: 4,
    },
    quest_wwp_wolf_heart: {
      id: 'quest_wwp_wolf_heart',
      title: 'Heart of the Wolf Princess',
      giverName: 'Clara “Goodwife” Gump',
      giverTitle: 'Harby Farmers’ Guild Envoy',
      townId: 'oakhaven',
      dungeonId: 'wolf_princess_fae',
      description: 'Decide the fate of the Wolf Princess! Storm Fae Manor’s Roof Vault (Hex 3,5, Floor 3) to recover her Literal Heart and restore her humanity inside Grandfather Mountain (Hex 3,6, Floor 2), slay her feral form in battle, or broker a dark bargain at Mother Night’s Shrine.',
      objectiveType: 'slay_boss',
      targetId: 'wwp_wolf_princess',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 950,
      rewardXpEach: 750,
      recommendedLevel: 5,
    },
    quest_wwp_flower_prince: {
      id: 'quest_wwp_flower_prince',
      title: 'Crown of Thorns & Primrose',
      giverName: 'Clara “Goodwife” Gump',
      giverTitle: 'Harby Farmers’ Guild Envoy',
      townId: 'oakhaven',
      dungeonId: 'wolf_princess_mountain',
      description: 'Climb through Grandfather Mountain to the High Summer Meadows (Hex 3,6, Floor 3), breach the Living Thorn Wall using the Wolf Princess’s Silver Hair or Demon Black Flame, and defeat or reconcile the Flower Prince to melt the endless winter!',
      objectiveType: 'slay_boss',
      targetId: 'wwp_flower_prince',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 1600,
      rewardXpEach: 1100,
      rewardSupplies: { healPotions: 2, holyWaterVials: 2 },
      recommendedLevel: 5,
    },
    quest_wwp_lanterns_of_law: {
      id: 'quest_wwp_lanterns_of_law',
      title: 'Lanterns Against Chaos',
      giverName: 'Acolyte Kian of Almasi',
      giverTitle: 'Pilgrim of the Lawful Lantern',
      townId: 'oakhaven',
      dungeonId: 'wolf_princess_mountain',
      description: 'Aid Pilgrim Solace inside Grandfather Mountain (Hex 3,6). Kindle Almasi’s Rolling Altar on Floor 2, defeat Grandmother of Chaos, or sound the Great Alpenhorn on Floor 3 to tilt the Law vs. Chaos balance and cure Priestess Brendra’s waking fever.',
      objectiveType: 'slay_boss',
      targetId: 'wwp_grandmother',
      targetCount: 1,
      progress: 0,
      status: 'available',
      rewardGp: 800,
      rewardXpEach: 600,
      rewardSupplies: { holyWaterVials: 3 },
      recommendedLevel: 4,
    },
    ...buildBarrowmazeQuests(),
  };

  return {
    seed: worldSeed,
    regionName: 'The Oakhaven Borderlands',
    day: 1,
    timeOfDay: 'dawn',
    towns: {
      [oakhaven.id]: oakhaven,
      [ironford.id]: ironford,
      [borderlandsKeep.id]: borderlandsKeep,
      [guidosFort.id]: guidosFort,
      [specularum.id]: specularum,
      [kotaHutan.id]: kotaHutan,
      [orlane.id]: orlane,
      [helix.id]: helix,
    },
    dungeons: {
      [rustyTorchCellar.id]: rustyTorchCellar,
      [oakhavenQuarryCellar.id]: oakhavenQuarryCellar,
      [hollowOakHideout.id]: hollowOakHideout,
      [cryptOfOakhaven.id]: cryptOfOakhaven,
      [cavernsOfQuasqueton.id]: cavernsOfQuasqueton,
      [ravineOfChaos.id]: ravineOfChaos,
      [sunkenBarrow.id]: sunkenBarrow,
      [forgottenUnderkeep.id]: forgottenUnderkeep,
      [pitOfPalimdybis.id]: pitOfPalimdybis,
      [borderlandsWilds.id]: borderlandsWilds,
      [cavesOfChaos.id]: cavesOfChaos,
      [palaceOfSilverPrincess.id]: palaceOfSilverPrincess,
      [lostCityCynidicea.id]: lostCityCynidicea,
      [horrorOnTheHill.id]: horrorOnTheHill,
      [veiledSociety.id]: veiledSociety,
      [templeOfGrayMountain.id]: templeOfGrayMountain,
      [journeyToTheRock.id]: journeyToTheRock,
      [castleCaldwell.id]: castleCaldwell,
      [kingsFestival.id]: kingsFestival,
      [queensHarvest.id]: queensHarvest,
      [nightsDarkTerror.id]: nightsDarkTerror,
      [orlaneCultHq.id]: orlaneCultHq,
      [reptileGodCult.id]: reptileGodCult,
      [castleAmber.id]: castleAmber,
      [forbiddenCity.id]: forbiddenCity,
      [wolfPrincessMountain.id]: wolfPrincessMountain,
      [wolfPrincessFae.id]: wolfPrincessFae,
      [barrowmaze.id]: barrowmaze,
    },
    quests,
    events: [],
    currentLocation: { kind: 'town', townId: oakhaven.id },
  };
}
