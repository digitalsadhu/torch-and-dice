import {
  CampaignState,
  DungeonFloor,
  DungeonState,
  HeroClass,
  RecruitCandidate,
  TownState,
} from './types';
import {
  ALL_HERO_CLASSES,
  applyLevelUp,
  createHero,
  createHireling,
  DIVINE_SPELLS,
  getDefaultFactionForKind,
  getMasteryWeaponKey,
  getMemberMaxMoves,
  getSpellSlotLevels,
  makeId,
  SPELLS,
} from './bxRules';
import { generateDungeonFloor, generateExteriorClearingFloor } from './dungeonGen';
import { compileBlueprintFloor } from '../data/blueprints';
import { rollInitialWanderingPool } from '../data/wanderingTables';
import { buildBorderlandsWorld } from '../data/worldPack';
import { buildInitialOverworldState, DUNGEON_HEXES, hexKey, STARTER_REVEALED_DUNGEONS } from '../data/overworldMap';
import { NAMED_BORDERLAND_ADVENTURERS } from '../data/namedAdventurers';
import {
  BackstoryRegistry,
  getBackstoryDef,
  getDelveBondDef,
  pickDefaultBackstoryForClass,
  pickDefaultBondForClass,
  rollBioForBackstory,
  setCampaignBackstoryRegistry,
} from './backstoryRegistry';
import { hashSeed, SeededRng } from './rng';

const STORAGE_KEY = 'torch_and_dice_bx_campaign_v1';

export function rollTavernRecruits(
  seed: number,
  count = 6,
  tavernLevel = 1
): RecruitCandidate[] {
  const rng = new SeededRng(seed);
  const pool = [...ALL_HERO_CLASSES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const recruits: RecruitCandidate[] = [];
  // Include 1–2 hand-crafted Named Borderland Adventurers with distinct bios & epithets!
  const namedPool = [...NAMED_BORDERLAND_ADVENTURERS];
  const namedSlots = Math.min(tavernLevel >= 2 ? 2 : 1, namedPool.length);
  const usedRecOrigins: string[] = [];
  const usedRecBonds: string[] = [];
  for (let n = 0; n < namedSlots; n++) {
    const pickIdx = rng.int(0, namedPool.length - 1);
    const nd = namedPool.splice(pickIdx, 1)[0];
    const hero = createHero(nd.heroClass, rng, nd.name, true);
    hero.epithet = nd.epithet;
    hero.bio = nd.bio;
    const orig = pickDefaultBackstoryForClass(nd.heroClass, rng.int(0, 9999), usedRecOrigins);
    const bond = pickDefaultBondForClass(nd.heroClass, rng.int(0, 9999), usedRecBonds);
    usedRecOrigins.push(orig.id);
    usedRecBonds.push(bond.id);
    hero.backstoryId = orig.id;
    hero.bondId = bond.id;
    hero.bondProgress = 0;
    hero.bondFulfilled = false;
    if (nd.startingScar) hero.scars = [nd.startingScar];
    if (tavernLevel >= 2) {
      hero.xp = hero.nextLevelXp;
      applyLevelUp(hero);
    }
    recruits.push({ id: makeId('rec'), member: hero });
  }
  const total = Math.min(tavernLevel >= 3 ? 7 : count, pool.length);
  for (let i = namedSlots; i < total; i++) {
    const hero = createHero(pool[i], rng);
    const orig = pickDefaultBackstoryForClass(pool[i], rng.int(0, 9999), usedRecOrigins);
    const bond = pickDefaultBondForClass(pool[i], rng.int(0, 9999), usedRecBonds);
    usedRecOrigins.push(orig.id);
    usedRecBonds.push(bond.id);
    hero.backstoryId = orig.id;
    hero.bio = rollBioForBackstory(orig.id, rng.int(0, 9999));
    hero.bondId = bond.id;
    hero.bondProgress = 0;
    hero.bondFulfilled = false;
    // Upgraded Taverns attract seasoned Lv 2 veterans!
    if (tavernLevel >= 2 && i < (tavernLevel >= 3 ? 3 : 2)) {
      hero.xp = hero.nextLevelXp;
      applyLevelUp(hero);
    }
    recruits.push({
      id: makeId('rec'),
      member: hero,
    });
  }
  return recruits;
}

export interface NewCampaignOptions {
  forgivingMode?: boolean;
  /** Optional campaign-specific PC Origin & Ambition registry override. */
  backstoryRegistry?: BackstoryRegistry;
  partySpecs?: Array<{
    heroClass: HeroClass;
    name?: string;
    backstoryId?: string;
    bio?: string;
    bondId?: string;
  }>;
}

export function createNewCampaign(customSeed?: number, options?: NewCampaignOptions): CampaignState {
  if (options?.backstoryRegistry) {
    setCampaignBackstoryRegistry(options.backstoryRegistry);
  }
  const seed = customSeed ?? ((Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0);
  const rng = new SeededRng(hashSeed(seed, 'starter_party'));
  const world = buildBorderlandsWorld(seed);
  world.overworld = buildInitialOverworldState(world);
  if (world.currentLocation.kind === 'town') {
    world.visitedTownIds = [world.currentLocation.townId];
  } else {
    world.visitedTownIds = [];
  }
  if (options?.forgivingMode) {
    world.forgivingMode = true;
  }

  const specs: Array<{
    heroClass: HeroClass;
    name?: string;
    backstoryId?: string;
    bio?: string;
    bondId?: string;
  }> =
    options?.partySpecs && options.partySpecs.length > 0
      ? options.partySpecs.slice(0, 4)
      : [
          { heroClass: 'fighter' as HeroClass, name: 'Garen' },
          { heroClass: 'cleric' as HeroClass, name: 'Elara' },
          { heroClass: 'thief' as HeroClass, name: 'Fen' },
          { heroClass: 'magic-user' as HeroClass, name: 'Aldric' },
        ];

  let bonusGold = 0;
  let bonusTorches = 0;
  let bonusRations = 0;
  let bonusOil = 0;
  let bonusSpikes = 0;
  let bonusHolyWater = 0;
  let bonusHealPotions = 0;
  const usedOrigins: string[] = [];
  const usedBonds: string[] = [];

  const heroes = specs.map((s) => {
    const hero = createHero(s.heroClass, rng, s.name?.trim() || undefined, true);
    const chosenOrig =
      getBackstoryDef(s.backstoryId) ??
      pickDefaultBackstoryForClass(s.heroClass, rng.int(0, 9999), usedOrigins);
    const chosenBond =
      getDelveBondDef(s.bondId) ??
      pickDefaultBondForClass(s.heroClass, rng.int(0, 9999), usedBonds);
    usedOrigins.push(chosenOrig.id);
    usedBonds.push(chosenBond.id);

    hero.backstoryId = chosenOrig.id;
    hero.bio = s.bio?.trim() || rollBioForBackstory(chosenOrig.id, rng.int(0, 9999));
    hero.bondId = chosenBond.id;
    hero.bondProgress = 0;
    hero.bondFulfilled = false;
    hero.chronicle = [
      {
        day: 1,
        text: `Set out as a ${chosenOrig.title} — sworn to ${chosenBond.title}.`,
      },
    ];

    const ks = chosenOrig.keepsake;
    if (ks.goldGp) bonusGold += ks.goldGp;
    if (ks.torches) bonusTorches += ks.torches;
    if (ks.rations) bonusRations += ks.rations;
    if (ks.oilFlasks) bonusOil += ks.oilFlasks;
    if (ks.ironSpikes) bonusSpikes += ks.ironSpikes;
    if (ks.holyWaterVials) bonusHolyWater += ks.holyWaterVials;
    if (ks.healPotions) bonusHealPotions += ks.healPotions;
    return hero;
  });

  const party = [...heroes, createHireling('torchbearer', rng, 'Tom')];

  const starterPack: CampaignState['pack'] = [
    {
      id: makeId('item'),
      category: 'potion',
      templateId: 'potion_heal',
      name: 'Potion of Healing',
      identified: true,
      weightCn: 10,
      valueGp: 50,
      potionEffect: 'heal',
    },
    {
      id: makeId('item'),
      category: 'potion',
      templateId: 'potion_heal',
      name: 'Potion of Healing',
      identified: true,
      weightCn: 10,
      valueGp: 50,
      potionEffect: 'heal',
    },
  ];
  for (let p = 0; p < bonusHealPotions; p++) {
    starterPack.push({
      id: makeId('item'),
      category: 'potion',
      templateId: 'potion_heal',
      name: 'Potion of Healing',
      identified: true,
      weightCn: 10,
      valueGp: 50,
      potionEffect: 'heal',
    });
  }

  return {
    version: 2,
    world,
    party,
    pack: starterPack,
    vaultItems: [],
    treasuryGp: 45 + bonusGold,
    bankedGp: 0,
    lastBankInterestDay: 1,
    carriedGp: 0,
    delveMonsterXp: 0,
    delveStreak: 0,
    supplies: {
      torches: 6 + bonusTorches,
      torchTurnsLeft: 60,
      lightSpellTurns: 0,
      oilFlasks: 2 + bonusOil,
      holyWaterVials: bonusHolyWater,
      ironSpikes: 4 + bonusSpikes,
      hasTenFootPole: true,
      hasThievesTools: true,
      rations: 6 + bonusRations,
      heartyRations: 0,
      waterproofPitchCharges: 0,
      campfireAleCharges: 0,
      hasPackMule: false,
    },
    keys: [],
    fallen: [],
    combat: {
      active: false,
      round: 0,
      partyInitiative: 0,
      monsterInitiative: 0,
      phase: 'party',
      activeMemberId: null,
      actionMode: 'move_or_attack',
      firstMonsterKilledThisCombat: false,
      initialMonsterCount: 0,
    },
    log: [
      {
        id: 1,
        text: 'Welcome to Oakhaven! Speak with Bramwell [!] inside The Rusty Torch, then drop through the Wine Cellar Trapdoor in the taproom floor for your Level 1 starter crawl!',
        tone: 'gold',
      },
      {
        id: 2,
        text: '0 HP is permanent death. All Kill XP & Gold (1 GP = 1 XP) tally on safe return to Town — higher-rank contracts unlock as your band levels up.',
        tone: 'warn',
      },
    ],
    nextLogId: 3,
    lastReturnSummary: null,
  };
}

/**
 * Persistent per-playthrough hybrid floor loader:
 * Uses either a handcrafted ASCII blueprint OR seeded procedural generation
 * based on `dungeon.floorSpecs[depth]`, then caches it permanently in `dungeon.floors[depth]`.
 */
export function getOrGenerateFloor(dungeon: DungeonState, depth: number): DungeonFloor {
  const existing = dungeon.floors[depth];
  if (existing) {
    if (!existing.wanderingPool) {
      const init = rollInitialWanderingPool(existing, dungeon.theme, dungeon.seed);
      existing.wanderingPool = init.pool;
      existing.wanderingPoolMax = init.max;
    }
    return existing;
  }

  if (depth === 0) {
    const clearing = generateExteriorClearingFloor(dungeon);
    dungeon.floors[0] = clearing;
    return clearing;
  }

  const spec = dungeon.floorSpecs?.[depth];
  let generated: DungeonFloor | null = null;
  if (spec?.kind === 'blueprint') {
    generated = compileBlueprintFloor(
      spec.blueprintId,
      dungeon.seed,
      depth,
      spec.bossId,
      spec.relicItemId
    );
  }
  if (!generated) {
    generated = generateDungeonFloor(
      dungeon.seed,
      depth,
      dungeon.maxDepth,
      dungeon.theme,
      spec?.bossId,
      spec?.relicItemId
    );
  }
  const init = rollInitialWanderingPool(generated, dungeon.theme, dungeon.seed);
  generated.wanderingPool = init.pool;
  generated.wanderingPoolMax = init.max;
  dungeon.floors[depth] = generated;
  return generated;
}

export function getCurrentTown(state: CampaignState): TownState | null {
  if (state.world.currentLocation.kind !== 'town') return null;
  return state.world.towns[state.world.currentLocation.townId] ?? null;
}

export function getCurrentDungeon(state: CampaignState): DungeonState | null {
  if (state.world.currentLocation.kind !== 'dungeon') return null;
  if (state.world.currentLocation.dungeonId === '__wilderness__') {
    const sk = state.world.overworld?.activeSkirmish;
    if (!sk) return null;
    const theme =
      sk.terrain === 'desert'
        ? 'lost_city'
        : sk.terrain === 'swamp' || sk.terrain === 'forest'
          ? 'borderlands_wilds'
          : sk.terrain === 'mountain' || sk.terrain === 'hills'
            ? 'cavern'
            : 'borderlands_wilds';
    return {
      id: '__wilderness__',
      name: sk.title,
      subtitle: 'Wilderness Tactical Skirmish',
      theme,
      difficulty: 1,
      seed: sk.floor.seed,
      maxDepth: 1,
      connectedTownId: 'oakhaven',
      mapX: 0.5,
      mapY: 0.5,
      floorSpecs: {},
      floors: { 1: sk.floor },
    };
  }
  return state.world.dungeons[state.world.currentLocation.dungeonId] ?? null;
}

export function getCurrentFloor(state: CampaignState): DungeonFloor | null {
  if (state.world.currentLocation.kind !== 'dungeon') return null;
  if (state.world.currentLocation.dungeonId === '__wilderness__') {
    return state.world.overworld?.activeSkirmish?.floor ?? null;
  }
  const dungeon = state.world.dungeons[state.world.currentLocation.dungeonId];
  if (!dungeon) return null;
  return getOrGenerateFloor(dungeon, state.world.currentLocation.depth);
}

export function saveCampaign(state: CampaignState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCampaign(): CampaignState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CampaignState;
    return migrateCampaignState(parsed);
  } catch {
    return null;
  }
}

export function migrateCampaignState(parsed: CampaignState): CampaignState | null {
  try {
    if (!parsed || !parsed.world || !parsed.party) return null;

    if (!Array.isArray(parsed.pack)) parsed.pack = [];
    if (Array.isArray(parsed.vaultItems) && parsed.vaultItems.length > 0) {
      // Cleanly return any legacy Bank-stored items to the Expedition Pack so nothing is ever lost
      parsed.pack.push(...parsed.vaultItems);
      parsed.vaultItems = [];
    }
    if (typeof parsed.bankedGp !== 'number') parsed.bankedGp = 0;
    if (typeof parsed.lastBankInterestDay !== 'number') parsed.lastBankInterestDay = parsed.world.day ?? 1;

    // Smoothly upgrade v1 saves to v2 Borderlands World-Builder schema
    const freshWorld = buildBorderlandsWorld(parsed.world.seed ?? 12345);
    if (!parsed.world.regionName) parsed.world.regionName = freshWorld.regionName;
    if (!parsed.world.timeOfDay) parsed.world.timeOfDay = 'dawn';
    if (!parsed.world.quests) {
      parsed.world.quests = freshWorld.quests;
    } else {
      for (const [qid, qDef] of Object.entries(freshWorld.quests)) {
        if (!parsed.world.quests[qid]) {
          parsed.world.quests[qid] = qDef;
        } else {
          if (qDef.recommendedLevel) {
            parsed.world.quests[qid].recommendedLevel = qDef.recommendedLevel;
          }
          if (qid === 'quest_n1_orlane_cult') {
            parsed.world.quests[qid].townId = 'orlane';
            parsed.world.quests[qid].dungeonId = 'orlane_cult_hq';
          } else if (qid === 'quest_n1_reptile_god') {
            parsed.world.quests[qid].townId = 'orlane';
            parsed.world.quests[qid].dungeonId = 'reptile_god_cult';
          }
        }
      }
    }
    if (!Array.isArray(parsed.world.events)) parsed.world.events = [];
    if (!parsed.world.overworld) {
      parsed.world.overworld = buildInitialOverworldState(parsed.world);
    } else {
      // Ensure any dungeons already mapped in existing saves are marked discovered on the hex map!
      const disc = new Set(parsed.world.overworld.discoveredDungeons ?? []);
      const exp = new Set(parsed.world.overworld.exploredHexes ?? []);
      for (const sid of STARTER_REVEALED_DUNGEONS) {
        disc.add(sid);
        const pos = DUNGEON_HEXES[sid];
        if (pos) exp.add(hexKey(pos.q, pos.r));
      }
      for (const [did, d] of Object.entries(parsed.world.dungeons ?? {})) {
        if (DUNGEON_HEXES[did] && (Object.keys(d.floors ?? {}).length > 0 || d.bossDefeated)) disc.add(did);
      }
      parsed.world.overworld.discoveredDungeons = [...disc].filter((did) => Boolean(DUNGEON_HEXES[did]));
      parsed.world.overworld.exploredHexes = [...exp];
      parsed.world.overworld.visitedPois ??= [];
      if (typeof parsed.world.overworld.dayProgress !== 'number') parsed.world.overworld.dayProgress = 0;
    }
    if (typeof parsed.delveStreak !== 'number') parsed.delveStreak = 0;
    if (!Array.isArray(parsed.keys)) parsed.keys = [];
    if (typeof parsed.supplies.lightSpellTurns !== 'number') parsed.supplies.lightSpellTurns = 0;
    if (typeof parsed.supplies.heartyRations !== 'number') parsed.supplies.heartyRations = 0;
    if (typeof parsed.supplies.waterproofPitchCharges !== 'number') parsed.supplies.waterproofPitchCharges = 0;
    if (typeof parsed.supplies.campfireAleCharges !== 'number') parsed.supplies.campfireAleCharges = 0;
    if (typeof parsed.supplies.hasPackMule !== 'boolean') parsed.supplies.hasPackMule = false;
    if (parsed.cart === undefined) parsed.cart = null;
    if (parsed.cart) {
      parsed.cart.items ??= [];
      parsed.cart.supplies ??= { torches: 0, rations: 0, oilFlasks: 0, ironSpikes: 0 };
      if (typeof parsed.cart.haulGp !== 'number') parsed.cart.haulGp = 0;
      if (typeof parsed.cart.goldGp !== 'number') parsed.cart.goldGp = 0;
      if (typeof parsed.cart.unguardedTurns !== 'number') parsed.cart.unguardedTurns = 0;
    }

    // Ensure new towns & dungeons from the world pack exist while preserving already-explored floors!
    for (const [tid, town] of Object.entries(freshWorld.towns)) {
      if (!parsed.world.towns[tid]) {
        parsed.world.towns[tid] = town;
      } else {
        const existing = parsed.world.towns[tid];
        existing.style ??= town.style;
        existing.mapX = town.mapX;
        existing.mapY = town.mapY;
        existing.connectedTownIds = town.connectedTownIds;
        existing.connectedDungeonIds = town.connectedDungeonIds;
        existing.emporiumStock ??= town.emporiumStock;
        existing.lastTaxDay ??= parsed.world.day ?? 1;
        if (!Array.isArray(existing.houseStash)) existing.houseStash = [];
        if (!Array.isArray(existing.houseRoster)) existing.houseRoster = [];
        for (const [bid, bDef] of Object.entries(town.buildings)) {
          const key = bid as keyof typeof existing.buildings;
          const eb = existing.buildings[key];
          if (!eb) {
            existing.buildings[key] = bDef;
          } else {
            eb.maxLevel = bDef.maxLevel;
            eb.description = bDef.description;
            eb.buildCost ??= bDef.buildCost;
            eb.buildDays ??= bDef.buildDays;
            eb.upgradeCosts = bDef.upgradeCosts;
            eb.upgradeDays = bDef.upgradeDays;
            eb.upgradeNotes = bDef.upgradeNotes;
            // Orlane is a fully established village: ensure all its N1 buildings are built!
            if (tid === 'orlane' && bDef.level > 0 && eb.level < bDef.level) {
              eb.level = bDef.level;
              eb.unlocked = true;
              eb.name = bDef.name;
            }
          }
        }
      }
    }

    for (const [did, dDef] of Object.entries(freshWorld.dungeons)) {
      if (!parsed.world.dungeons[did]) {
        parsed.world.dungeons[did] = dDef;
      } else {
        const ed = parsed.world.dungeons[did];
        ed.subtitle ??= dDef.subtitle;
        if (did === 'reptile_god_cult') {
          ed.connectedTownId = dDef.connectedTownId;
          ed.name = dDef.name;
          ed.subtitle = dDef.subtitle;
          // Migrate legacy 3-floor reptile_god_cult (F1=Orlane HQ, F2=Dike, F3=Lair) to 2-floor overland Rushmoors Lair!
          if (ed.maxDepth === 3) {
            const shifted: Record<number, DungeonFloor> = {};
            if (ed.floors[2]) {
              ed.floors[2].depth = 1;
              shifted[1] = ed.floors[2];
            }
            if (ed.floors[3]) {
              ed.floors[3].depth = 2;
              shifted[2] = ed.floors[3];
            }
            ed.floors = shifted;
            ed.maxDepth = 2;
            ed.floorSpecs = dDef.floorSpecs;
          }
        }
        ed.difficulty ??= dDef.difficulty;
        ed.mapX = dDef.mapX;
        ed.mapY = dDef.mapY;
        ed.floorSpecs ??= dDef.floorSpecs;

        // Migrate legacy 4-floor Caves of Chaos saves -> new 5-floor Open-Sky Ravine Gorge (Floor 1) + Caves (Floors 2-5)!
        if (
          did === 'caverns_of_chaos' &&
          (ed.maxDepth < 5 ||
            ed.floorSpecs?.[1]?.kind !== 'blueprint' ||
            ed.floorSpecs[1].blueprintId !== 'caves_of_chaos_ravine')
        ) {
          const oldFloors = { ...ed.floors };
          const shifted: Record<number, DungeonFloor> = {};
          const mouthByBp: Record<string, { portalId: string; targetPortalId: string }> = {
            caves_of_chaos_f1: { portalId: 'b2_ravine_f1', targetPortalId: 'b2_ravine_mouth_ac' },
            caves_of_chaos_f2: { portalId: 'b2_ravine_f2', targetPortalId: 'b2_ravine_mouth_df' },
            caves_of_chaos_f3: { portalId: 'b2_ravine_f3', targetPortalId: 'b2_ravine_mouth_gj' },
            caves_of_chaos_f4: { portalId: 'b2_ravine_f4', targetPortalId: 'b2_ravine_mouth_k' },
          };
          for (const [k, fl] of Object.entries(oldFloors)) {
            const oldDepth = Number(k);
            if (oldDepth >= 1 && oldDepth <= 4 && fl.blueprintId !== 'caves_of_chaos_ravine') {
              const newDepth = oldDepth + 1;
              fl.depth = newDepth;
              const mouth = fl.blueprintId ? mouthByBp[fl.blueprintId] : undefined;
              for (const p of fl.portals ?? []) {
                if (mouth && p.id === mouth.portalId) {
                  p.kind = 'cave_mouth';
                  p.shortLabel = 'TO RAVINE';
                  p.name = 'Cave Mouth Exit → Ravine of Chaos';
                  p.destinations = [
                    { label: 'Step back out into the Ravine of Chaos', targetDepth: 1, targetPortalId: mouth.targetPortalId },
                  ];
                } else if (p.id === 'b2_gnoll_shrine_secret') {
                  p.destinations = p.destinations.map((dest) => ({ ...dest, targetDepth: 5 }));
                } else if (p.id === 'b2_shrine_storage_secret') {
                  p.destinations = p.destinations.map((dest) => ({ ...dest, targetDepth: 4 }));
                }
              }
              shifted[newDepth] = fl;
            }
          }
          ed.floors = shifted;
          ed.maxDepth = dDef.maxDepth;
          ed.floorSpecs = dDef.floorSpecs;
          ed.subtitle = dDef.subtitle;
          if (
            parsed.world.currentLocation.kind === 'dungeon' &&
            parsed.world.currentLocation.dungeonId === 'caverns_of_chaos' &&
            parsed.world.currentLocation.depth >= 1 &&
            parsed.world.currentLocation.depth <= 4
          ) {
            parsed.world.currentLocation.depth += 1;
          }
        }

        // Remove legacy duplicate stairs_up tiles from Caves of Chaos cave interiors (use the single TO RAVINE cave mouth!)
        if (did === 'caverns_of_chaos') {
          for (const fl of Object.values(ed.floors)) {
            if (
              fl.blueprintId === 'caves_of_chaos_f1' ||
              fl.blueprintId === 'caves_of_chaos_f2' ||
              fl.blueprintId === 'caves_of_chaos_f3' ||
              fl.blueprintId === 'caves_of_chaos_f4'
            ) {
              for (let y = 0; y < fl.height; y++) {
                for (let x = 0; x < fl.width; x++) {
                  if (fl.tiles[y]?.[x] === 'stairs_up') {
                    fl.tiles[y][x] = 'floor';
                  }
                }
              }
            }
          }
        }
      }
    }

    for (const m of parsed.party) {
      const maxM = getMemberMaxMoves(m);
      if (typeof m.maxMoves !== 'number') m.maxMoves = maxM;
      if (typeof m.movesRemaining !== 'number') m.movesRemaining = m.hasMoved ? 0 : maxM;
      if (!Array.isArray(m.spellbook)) {
        if (m.heroClass === 'magic-user' || m.heroClass === 'elf') {
          const existing = Array.isArray(m.spellsMemorized) ? [...new Set(m.spellsMemorized)] : [];
          m.spellbook =
            existing.length > 0
              ? existing
              : m.heroClass === 'magic-user'
                ? ['sleep', 'magic-missile']
                : ['magic-missile', 'sleep'];
        } else if (m.heroClass === 'cleric') {
          m.spellbook = [...DIVINE_SPELLS];
        } else {
          m.spellbook = [];
        }
      } else if (m.heroClass === 'cleric') {
        for (const sp of DIVINE_SPELLS) {
          if (!m.spellbook.includes(sp)) m.spellbook.push(sp);
        }
      }
      if (!m.backupWeaponId && m.heroClass === 'thief' && m.weaponId === 'shortbow') {
        m.backupWeaponId = 'shortsword';
      }
      if (m.kind === 'hero') {
        if (!m.weaponMastery) m.weaponMastery = {};
        // Merge any legacy silver_dagger / silver_mace mastery into base dagger / mace
        for (const [wk, rank] of Object.entries({ ...m.weaponMastery })) {
          const baseKey = getMasteryWeaponKey(wk);
          if (baseKey !== wk) {
            m.weaponMastery[baseKey] = Math.min(3, Math.max(m.weaponMastery[baseKey] ?? 0, rank));
            delete m.weaponMastery[wk];
          }
        }
        if (typeof m.masteryPoints !== 'number') m.masteryPoints = Math.max(1, m.level);

        // Backfill OSR Origin, Backstory Bio, Personal Ambition, and Living Chronicle for pre-backstory saves
        if (m.heroClass) {
          const heroSeed = hashSeed(parsed.world.seed ?? 1, m.id || m.name);
          if (!m.backstoryId) {
            const orig = pickDefaultBackstoryForClass(m.heroClass, heroSeed);
            m.backstoryId = orig.id;
          }
          if (!m.bio) {
            m.bio = rollBioForBackstory(m.backstoryId, heroSeed >>> 1);
          }
          if (!m.bondId) {
            const bond = pickDefaultBondForClass(m.heroClass, heroSeed >>> 2);
            m.bondId = bond.id;
            m.bondProgress = 0;
            m.bondFulfilled = false;
          }
          if (!Array.isArray(m.chronicle)) {
            const origDef = getBackstoryDef(m.backstoryId);
            const bondDef = getDelveBondDef(m.bondId);
            m.chronicle = [
              {
                day: 1,
                text: `Set out as a ${origDef?.title ?? 'Frontier Adventurer'}${bondDef ? ` — sworn to ${bondDef.title}` : ''}.`,
              },
            ];
          }
        }

        // Migrate any Boots of Elvenkind / Lantern of Revealing previously equipped in Ring slot -> Gear/Trinket slot!
        if (
          !m.trinketDisplayName &&
          (m.ringTrait === 'silent_step' ||
            m.ringTrait === 'revealing' ||
            m.ringDisplayName?.includes('Boots') ||
            m.ringDisplayName?.includes('Lantern'))
        ) {
          m.trinketDisplayName = m.ringDisplayName;
          m.trinketTrait = m.ringTrait ?? (m.ringDisplayName?.includes('Lantern') ? 'revealing' : 'silent_step');
          m.trinketBonusAc = m.trinketTrait === 'revealing' ? 0 : (m.ringBonusAc ?? 1);
          m.trinketTemplateId = m.trinketTrait === 'revealing' ? 'lantern_revealing' : 'boots_of_silence';
          m.ringDisplayName = undefined;
          m.ringBonusAc = 0;
          m.ringTrait = undefined;
        }

        // Backfill newly unlocked B/X spell slots strictly from the caster's known spellbook (Spell-Hunter compliant!)
        const slotLevels = getSpellSlotLevels(m);
        if (slotLevels.length > m.spellsMemorized.length) {
          while (m.spellsMemorized.length < slotLevels.length) {
            const slotLv = slotLevels[m.spellsMemorized.length];
            let nextSp: typeof m.spellsMemorized[number];
            if (m.heroClass === 'cleric') {
              nextSp = slotLv >= 3 ? 'striking' : slotLv === 2 ? 'bless' : 'cure-light-wounds';
            } else {
              const eligibleKnown = m.spellbook
                .filter((sp) => (SPELLS[sp]?.level ?? 99) <= slotLv)
                .sort((a, b) => (SPELLS[b]?.level ?? 1) - (SPELLS[a]?.level ?? 1));
              nextSp =
                eligibleKnown.find((sp) => !m.spellsMemorized.includes(sp)) ??
                eligibleKnown[0] ??
                m.spellbook[0] ??
                'magic-missile';
            }
            m.spellsMemorized.push(nextSp);
            m.spellsRemaining.push(nextSp);
          }
        }
      }
    }

    // Also migrate any Boots/Lantern still sitting in Pack from 'ring' -> 'trinket'
    for (const item of parsed.pack ?? []) {
      if (item.category === 'ring' && (item.templateId === 'boots_of_silence' || item.templateId === 'lantern_revealing')) {
        item.category = 'trinket';
      }
    }

    const isFloorConnected = (floor: DungeonFloor): boolean => {
      const seen = new Set<string>([`${floor.stairsUp.x},${floor.stairsUp.y}`]);
      const q: Array<{ x: number; y: number }> = [{ ...floor.stairsUp }];
      // Seed BFS with every portal tile on this floor (e.g. Tentacle Elevator islands & Altar teleporters!)
      for (const p of floor.portals ?? []) {
        const pk = `${p.x},${p.y}`;
        if (!seen.has(pk)) {
          seen.add(pk);
          q.push({ x: p.x, y: p.y });
        }
      }
      while (q.length > 0) {
        const cur = q.shift()!;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const t = floor.tiles[ny]?.[nx];
          if (!t || t === 'void' || t === 'wall' || t === 'chasm' || t === 'door_false') continue;
          const k = `${nx},${ny}`;
          if (seen.has(k)) continue;
          seen.add(k);
          q.push({ x: nx, y: ny });
        }
      }
      const allMonstersOk = floor.monsters.every((m) => seen.has(`${m.x},${m.y}`));
      const allChestsOk = floor.chests.every((c) => seen.has(`${c.x},${c.y}`));
      return allMonstersOk && allChestsOk;
    };

    if (!parsed.world.flags) parsed.world.flags = {};
    // Backfill visitedTownIds for existing saves (current town + towns with active/claimed quests or visited overworld hexes)
    const visitedSet = new Set<string>(parsed.world.visitedTownIds ?? []);
    if (parsed.world.currentLocation.kind === 'town') {
      visitedSet.add(parsed.world.currentLocation.townId);
    }
    for (const q of Object.values(parsed.world.quests ?? {})) {
      if (q.status !== 'available' && q.townId) visitedSet.add(q.townId);
    }
    const firstTownId = Object.keys(parsed.world.towns ?? {})[0];
    if (firstTownId) visitedSet.add(firstTownId);
    for (const tid of Object.keys(parsed.world.towns ?? {})) {
      if ((parsed.world.towns[tid]?.rumorsHeard?.length ?? 0) > 0) {
        visitedSet.add(tid);
      }
    }
    parsed.world.visitedTownIds = [...visitedSet];
    for (const dungeon of Object.values(parsed.world.dungeons)) {
      if (typeof dungeon.threat !== 'number') dungeon.threat = 0;
      if (typeof dungeon.lastReinforcedDay !== 'number') dungeon.lastReinforcedDay = parsed.world.day ?? 1;
      for (const [depthKey, floor] of Object.entries(dungeon.floors)) {
        const depthNum = Number(depthKey);
        const spec = dungeon.floorSpecs?.[depthNum];
        if (floor.handcrafted && spec?.kind === 'blueprint' && !isFloorConnected(floor)) {
          const repaired = compileBlueprintFloor(
            spec.blueprintId,
            dungeon.seed,
            depthNum,
            spec.bossId,
            spec.relicItemId
          );
          if (repaired) {
            dungeon.floors[depthNum] = repaired;
            const loc = parsed.world.currentLocation;
            if (loc.kind === 'dungeon' && loc.dungeonId === dungeon.id && loc.depth === depthNum) {
              const offsets = [
                [0, 0],
                [-1, 0],
                [1, 0],
                [0, 1],
                [-1, 1],
                [1, 1],
              ];
              parsed.party.forEach((p, idx) => {
                const [ox, oy] = offsets[idx] ?? [0, 0];
                const tx = repaired.stairsUp.x + ox;
                const ty = repaired.stairsUp.y + oy;
                if (repaired.tiles[ty]?.[tx] && repaired.tiles[ty][tx] !== 'wall' && repaired.tiles[ty][tx] !== 'void') {
                  p.x = tx;
                  p.y = ty;
                } else {
                  p.x = repaired.stairsUp.x;
                  p.y = repaired.stairsUp.y;
                }
              });
            }
            continue;
          }
        }
        if (typeof floor.turnClock !== 'number') floor.turnClock = 0;
        if (!Array.isArray(floor.props)) floor.props = [];
        if (!Array.isArray(floor.triggers)) floor.triggers = [];
        if (!Array.isArray(floor.npcs)) floor.npcs = [];
        // Backfill Bren the Scout on existing Underkeep Floor 1 saves if not yet rescued
        if (
          dungeon.id === 'forgotten_underkeep' &&
          depthNum === 1 &&
          floor.npcs.length === 0 &&
          !parsed.world.flags['rescued_bren']
        ) {
          const bx = Math.min(floor.width - 2, floor.stairsUp.x + 3);
          const by = floor.stairsUp.y;
          if (floor.tiles[by]?.[bx] === 'floor') {
            floor.npcs.push({
              id: 'npc_bren_underkeep_f1',
              npcId: 'bren_scout_dungeon',
              name: 'Bren the Scout',
              title: 'Cornered Guild Scout',
              sprite: 'halfling',
              x: bx,
              y: by,
            });
          }
        }
        for (const mon of floor.monsters) {
          if (typeof mon.range !== 'number') mon.range = 1;
          if (!mon.faction) mon.faction = getDefaultFactionForKind(mon.kind);
          if (mon.bossId === 'vex_goblin_chief' && !mon.dialogueNpcId) {
            mon.dialogueNpcId = 'vex_chieftain';
          }
          if (mon.bossId === 'malakor_underkeep_lord' && !mon.dialogueNpcId) {
            mon.dialogueNpcId = 'malakor_lich';
          }
          if (
            dungeon.id === 'forgotten_underkeep' &&
            depthNum === 2 &&
            mon.kind === 'orc' &&
            mon.x < Math.floor(floor.width / 2) &&
            !floor.monsters.some((m) => m.dialogueNpcId === 'boss_skrag')
          ) {
            mon.name = 'Boss Skrag';
            mon.faction = 'goblinoid';
            mon.dialogueNpcId = 'boss_skrag';
          }
        }
      }
    }

    parsed.version = 2;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedCampaign(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
