import {
  BuildingId,
  BuildingState,
  EmporiumCurioSlot,
  SettlementTier,
  TownState,
} from '../engine/types';
import { hashSeed, SeededRng } from '../engine/rng';

export interface SettlementTierInfo {
  tier: SettlementTier;
  label: string;
  population: number;
  nextTierLabel: string | null;
  nextPopNeeded: number | null;
  weeklyIncomeGp: number;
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

export const RESIDENTIAL_BUILDING_IDS: BuildingId[] = [
  'cottage_1',
  'cottage_2',
  'cottage_3',
  'cottage_4',
];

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

export function rollEmporiumStockFromPools(
  worldSeed: number,
  townId: string,
  tierPools: Record<1 | 2 | 3, string[]>
): EmporiumCurioSlot[] {
  const tiers: Array<1 | 2 | 3> = [1, 2, 3];
  return tiers
    .filter((tier) => (tierPools[tier]?.length ?? 0) > 0)
    .map((tier) => {
      const rng = new SeededRng(hashSeed(worldSeed, `emporium:${townId}:tier:${tier}`));
      const pool = tierPools[tier];
      return {
        tier,
        itemId: rng.pick(pool),
        sold: false,
      };
    });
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

export function makeStandardTownBuildings(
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
      name: 'Vault & Moneychanger',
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
        'Lv 3 (Grand Manor): 8 Reserve Heroes, Boss Trophy Hall & Steward’s Pantry (+2 Torches & +2 Rations on rest)!',
      ],
    },
    graveyard: {
      id: 'graveyard',
      name: 'Hall of the Fallen',
      level: 1,
      maxLevel: 1,
      unlocked: true,
      description: 'Memorial stones for every soul lost on your expeditions.',
    },
    carpenter: {
      id: 'carpenter',
      name: 'Carpenter’s Workshop',
      level: carpenterLv,
      maxLevel: 1,
      unlocked: carpenterLv > 0,
      buildCost: 200,
      buildDays: 2,
      description: 'Master builder who raises new structures (Lv 0→1) and expansions (Lv 1→2), one project at a time.',
    },
    mason: {
      id: 'mason',
      name: 'Stone Mason’s Yard',
      level: masonLv,
      maxLevel: 1,
      unlocked: masonLv > 0,
      buildCost: 250,
      buildDays: 2,
      description: 'Master stonemason who converts structures into dressed stone (Lv 3 & fortified stone towers/vaults/manors), one project at a time.',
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
    cottage_1: makeCottageBuilding('cottage_1', 'West Quarter Dwelling', cottageLevels[0]),
    cottage_2: makeCottageBuilding('cottage_2', 'South Gate Dwelling', cottageLevels[1]),
    cottage_3: makeCottageBuilding('cottage_3', 'Wellspring Dwelling', cottageLevels[2]),
    cottage_4: makeCottageBuilding('cottage_4', 'East Quarter Dwelling', cottageLevels[3]),
    stables: {
      id: 'stables',
      name: 'Stables & Caravan Post',
      level: stablesLv,
      maxLevel: 3,
      unlocked: stablesLv > 0,
      buildCost: 260,
      buildDays: 2,
      description:
        'Outfits a Pack Mule (carries up to 2,000 cn off-encumbrance & +2 torch cap), protects trade routes, and runs Express Stagecoaches.',
      upgradeCosts: [580, 1200],
      upgradeDays: [2, 3],
      upgradeNotes: [
        'Lv 2 (Coach House): Mounted escorts eliminate road ambush risk departing or arriving here!',
        'Lv 3 (Grand Post): Express Stagecoach lets you ride to ANY known settlement in 0 days (15 GP fare)!',
      ],
    },
    mage_tower: {
      id: 'mage_tower',
      name: 'Mage’s Spire',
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
      name: 'Market Square & Bazaar',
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
        'Lv 2 (Exchange): +25% loot sell bonus, +35 GP/wk Guild Tariffs & unlocks Silvered Weapons and Elixir trade stock!',
        'Lv 3 (Grand Guildhall): +35% loot sell bonus, +75 GP/wk Guild Tariffs & Masterwork Trade Appraisal!',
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
