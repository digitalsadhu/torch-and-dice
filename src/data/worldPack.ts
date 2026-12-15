import { BuildingId, BuildingState, DungeonState, EmporiumCurioSlot, QuestState, TownState, WorldState } from '../engine/types';
import { hashSeed, SeededRng } from '../engine/rng';
import { rollTavernRecruits } from '../engine/world';
import { EMPORIUM_TIER_POOLS } from './items';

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

function makeTownBuildings(
  tavernName: string,
  outfitterName: string,
  templeName: string,
  tavernLv = 1,
  outfitterLv = 1,
  templeLv = 1,
  watchLv = 0,
  apothecaryLv = 0,
  emporiumLv = 0
): Record<BuildingId, BuildingState> {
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
    connectedTownIds: ['ironford_keep'],
    connectedDungeonIds: ['crypt_of_oakhaven', 'ravine_of_chaos', 'forgotten_underkeep'],
    buildings: makeTownBuildings('The Rusty Torch', 'Borderland Outfitter', 'Chapel of the Dawn', 1, 1, 1, 0, 0, 0),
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
    mapX: 0.74,
    mapY: 0.44,
    connectedTownIds: ['oakhaven'],
    connectedDungeonIds: ['sunken_barrow'],
    buildings: makeTownBuildings('The Iron Flagon', 'Keep Quartermaster', 'Sanctuary of Law', 2, 2, 1, 1, 0, 1),
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'tavern:ironford:d1'), 6, 2),
    emporiumStock: rollTownEmporiumStock(worldSeed, 'ironford_keep'),
    houseStash: [],
    houseRoster: [],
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

  const quests: Record<string, QuestState> = {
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
  };

  return {
    seed: worldSeed,
    regionName: 'The Oakhaven Borderlands',
    day: 1,
    timeOfDay: 'dawn',
    towns: {
      [oakhaven.id]: oakhaven,
      [ironford.id]: ironford,
    },
    dungeons: {
      [cryptOfOakhaven.id]: cryptOfOakhaven,
      [ravineOfChaos.id]: ravineOfChaos,
      [sunkenBarrow.id]: sunkenBarrow,
      [forgottenUnderkeep.id]: forgottenUnderkeep,
    },
    quests,
    events: [],
    currentLocation: { kind: 'town', townId: oakhaven.id },
  };
}
