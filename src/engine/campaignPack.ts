import type {
  BiomeId,
  CampaignState,
  DungeonFloor,
  DungeonState,
  HeroClass,
  HexTerrain,
  InventoryItem,
  MonsterEntity,
  NpcDefinition,
  OverworldPoiDef,
  OverworldState,
  SpellId,
  TimeOfDay,
  TownMapLayout,
  TownState,
  WanderingGroupEntry,
  WeatherId,
  WorldFactionId,
  WorldState,
} from './types';
import { hashSeed } from './rng';
import { BackstoryRegistry, setCampaignBackstoryRegistry } from './backstoryRegistry';
import { saveStore } from './saveStore';
import { hexDistance, hexKey } from '../core/overworldHelpers';
import { TownEconomyMeta } from '../core/settlementHelpers';
import { FactionDef, formatActiveFactionPerkText } from '../core/factionHelpers';
import {
  buildWildernessSkirmishFloor,
  HexTerrainInfo,
  rollWildernessEncounter,
  TERRAIN_META,
} from '../campaigns/borderlands/overworldMap';
import { compileBlueprintFloor as compileBlueprintCore, FloorBlueprint } from '../campaigns/borderlands/blueprints';
import { instantiateNamedItemFromRecord, NamedItemTemplate } from '../campaigns/borderlands/items';
import { BossDef, spawnNamedBossFromRecord } from '../campaigns/borderlands/bosses';
import {
  rollInitialWanderingPool as rollInitialWanderingPoolCore,
  rollSingleWanderingGroup as rollSingleWanderingGroupCore,
} from '../campaigns/borderlands/wanderingTables';
import {
  FloorNarrationScript,
  getRoomIndexAt,
  getRoomNarration as getRoomNarrationCore,
  RoomNarration,
} from '../campaigns/borderlands/roomNarrations';
import { getCompassBearing, TreasureMapDef } from '../campaigns/borderlands/treasureMaps';
import type { NamedAdventurerDef } from '../campaigns/borderlands/namedAdventurers';

export type {
  BossDef,
  FactionDef,
  FloorBlueprint,
  FloorNarrationScript,
  HexTerrainInfo,
  NamedAdventurerDef,
  NamedItemTemplate,
  RoomNarration,
  TownEconomyMeta,
  TreasureMapDef,
};

export {
  buildWildernessSkirmishFloor,
  getCompassBearing,
  getRoomIndexAt,
  hexDistance,
  hexKey,
  rollWildernessEncounter,
  TERRAIN_META,
};

export interface CampaignOverworldConfig {
  width: number;
  height: number;
  grid: HexTerrain[][];
  townHexes: Record<string, { q: number; r: number; isPort?: boolean }>;
  dungeonHexes: Record<string, { q: number; r: number }>;
  starterRevealedDungeons: string[];
  pois: OverworldPoiDef[];
  initialRoadHexes?: Array<[number, number]>;
  caravanCargoLabels?: string[];
}

export interface CampaignPack {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  icon: string;
  description: string;
  /** Optional flag to hide unfinished campaigns from the Title Screen switcher. */
  hidden?: boolean;
  /** Save namespace prefix; '' preserves legacy Borderlands saves untouched. */
  saveNamespace: string;
  startingTownId: string;
  defaultPartySpecs: Array<{
    heroClass: HeroClass;
    name: string;
    backstoryId?: string;
    bondId?: string;
  }>;
  starterHirelingName: string;
  overworld: CampaignOverworldConfig;
  townMaps: Record<string, TownMapLayout>;
  npcs: Record<string, NpcDefinition>;
  items: Record<string, NamedItemTemplate>;
  bossSpellbookDrops: Record<string, string>;
  emporiumTierPools: Record<1 | 2 | 3, string[]>;
  bosses: Record<string, BossDef>;
  blueprints: Record<string, FloorBlueprint>;
  wanderingTables: Record<string, WanderingGroupEntry[]>;
  roomNarrations: Record<string, FloorNarrationScript>;
  treasureMaps: TreasureMapDef[];
  namedAdventurers: NamedAdventurerDef[];
  factionOrder: WorldFactionId[];
  factions: Record<WorldFactionId, FactionDef>;
  townEconomies: Record<string, TownEconomyMeta>;
  mageArchives: Record<string, { title: string; spells: SpellId[] }>;
  questRecommendedLevels: Record<string, number>;
  backstoryRegistry: BackstoryRegistry;
  buildWorld: (worldSeed: number) => WorldState;
  getStreetBarks: (state: CampaignState, town: TownState, tod: TimeOfDay, weather: WeatherId) => string[];
  tickRoamers?: (world: WorldState, ow: OverworldState) => string[];
}

const ACTIVE_CAMPAIGN_KEY = 'torch_and_dice_active_campaign_id';

const campaignRegistry = new Map<string, CampaignPack>();
let activeCampaignRef: CampaignPack | null = null;
let cachedAllNpcs: NpcDefinition[] = [];

export function registerCampaignPack(pack: CampaignPack): void {
  campaignRegistry.set(pack.id, pack);
  if (!activeCampaignRef) {
    applyActiveCampaign(pack, false);
  }
}

export function getAllCampaignPacks(): CampaignPack[] {
  return [...campaignRegistry.values()];
}

export function getCampaignPack(id: string): CampaignPack | undefined {
  return campaignRegistry.get(id);
}

function applyActiveCampaign(pack: CampaignPack, persist: boolean): CampaignPack {
  activeCampaignRef = pack;
  cachedAllNpcs = Object.values(pack.npcs);
  setCampaignBackstoryRegistry(pack.backstoryRegistry);
  saveStore.setCampaignNamespace(pack.saveNamespace);
  if (persist) {
    try {
      localStorage.setItem(ACTIVE_CAMPAIGN_KEY, pack.id);
    } catch {
      // ignore storage errors
    }
  }
  return pack;
}

export function initActiveCampaignFromStorage(fallbackId = 'borderlands'): CampaignPack {
  let savedId: string | null = null;
  try {
    savedId = localStorage.getItem(ACTIVE_CAMPAIGN_KEY);
  } catch {
    savedId = null;
  }
  const savedPack = savedId ? campaignRegistry.get(savedId) : undefined;
  const chosen =
    (savedPack && !savedPack.hidden ? savedPack : undefined) ??
    campaignRegistry.get(fallbackId) ??
    [...campaignRegistry.values()].find((p) => !p.hidden) ??
    [...campaignRegistry.values()][0];
  if (!chosen) {
    throw new Error('No campaign packs registered.');
  }
  return applyActiveCampaign(chosen, false);
}

export function setActiveCampaign(id: string): CampaignPack {
  const found = campaignRegistry.get(id);
  if (!found) {
    throw new Error(`Unknown campaign pack: ${id}`);
  }
  return applyActiveCampaign(found, true);
}

export function getActiveCampaign(): CampaignPack {
  if (!activeCampaignRef) {
    return initActiveCampaignFromStorage();
  }
  return activeCampaignRef;
}

// ============================================================================
// Dynamic Overworld Facades (always reflect active campaign)
// ============================================================================

export function getOverworldWidth(): number {
  return getActiveCampaign().overworld.width;
}

export function getOverworldHeight(): number {
  return getActiveCampaign().overworld.height;
}

export function getOverworldGrid(): HexTerrain[][] {
  return getActiveCampaign().overworld.grid;
}

export function getTownHexes(): Record<string, { q: number; r: number; isPort?: boolean }> {
  return getActiveCampaign().overworld.townHexes;
}

export function getDungeonHexes(): Record<string, { q: number; r: number }> {
  return getActiveCampaign().overworld.dungeonHexes;
}

export function getStarterRevealedDungeons(): string[] {
  return getActiveCampaign().overworld.starterRevealedDungeons;
}

export function getOverworldPois(): OverworldPoiDef[] {
  return getActiveCampaign().overworld.pois;
}

export function getHexTerrain(q: number, r: number): HexTerrain {
  return getActiveCampaign().overworld.grid[r]?.[q] ?? 'deep_sea';
}

export function isHexInBounds(q: number, r: number): boolean {
  const ow = getActiveCampaign().overworld;
  return q >= 0 && r >= 0 && q < ow.width && r < ow.height;
}

export function getHexNeighbors(q: number, r: number): Array<{ q: number; r: number }> {
  const odd = (r & 1) === 1;
  const dirs = odd
    ? [
        [1, 0],
        [-1, 0],
        [0, -1],
        [1, -1],
        [0, 1],
        [1, 1],
      ]
    : [
        [1, 0],
        [-1, 0],
        [-1, -1],
        [0, -1],
        [-1, 1],
        [0, 1],
      ];
  const out: Array<{ q: number; r: number }> = [];
  for (const [dq, dr] of dirs) {
    const nq = q + dq;
    const nr = r + dr;
    if (isHexInBounds(nq, nr)) out.push({ q: nq, r: nr });
  }
  return out;
}

export function getHexesInRadius(centerQ: number, centerR: number, radius: number): Array<{ q: number; r: number }> {
  const ow = getActiveCampaign().overworld;
  const out: Array<{ q: number; r: number }> = [];
  for (let r = Math.max(0, centerR - radius); r <= Math.min(ow.height - 1, centerR + radius); r++) {
    for (let q = Math.max(0, centerQ - radius - 1); q <= Math.min(ow.width - 1, centerQ + radius + 1); q++) {
      if (hexDistance(centerQ, centerR, q, r) <= radius) {
        out.push({ q, r });
      }
    }
  }
  return out;
}

export function findTownAtHex(q: number, r: number): string | null {
  for (const [id, pos] of Object.entries(getActiveCampaign().overworld.townHexes)) {
    if (pos.q === q && pos.r === r) return id;
  }
  return null;
}

export function findDungeonAtHex(q: number, r: number): string | null {
  for (const [id, pos] of Object.entries(getActiveCampaign().overworld.dungeonHexes)) {
    if (pos.q === q && pos.r === r) return id;
  }
  return null;
}

export function findPoiAtHex(q: number, r: number): OverworldPoiDef | null {
  return getActiveCampaign().overworld.pois.find((p) => p.q === q && p.r === r) ?? null;
}

export function isHexPassable(q: number, r: number, hasBoat: boolean, hasSloop = false): boolean {
  if (!isHexInBounds(q, r)) return false;
  const t = getHexTerrain(q, r);
  const meta = TERRAIN_META[t];
  if (t === 'deep_sea') return hasSloop;
  if (meta.impassable) return false;
  if (meta.requiresBoat && !hasBoat && !hasSloop) {
    return Boolean(findTownAtHex(q, r));
  }
  return true;
}

export function findOverworldPath(
  startQ: number,
  startR: number,
  goalQ: number,
  goalR: number,
  hasBoat: boolean,
  hasSloop = false
): Array<{ q: number; r: number }> | null {
  if (startQ === goalQ && startR === goalR) return [];
  if (!isHexPassable(goalQ, goalR, hasBoat, hasSloop)) return null;

  const startK = hexKey(startQ, startR);
  const goalK = hexKey(goalQ, goalR);

  const open: Array<{ q: number; r: number; f: number }> = [{ q: startQ, r: startR, f: 0 }];
  const gScore = new Map<string, number>([[startK, 0]]);
  const cameFrom = new Map<string, { q: number; r: number }>();

  while (open.length > 0) {
    open.sort((a, b) => a.f - b.f);
    const cur = open.shift()!;
    const curK = hexKey(cur.q, cur.r);
    if (curK === goalK) {
      const path: Array<{ q: number; r: number }> = [];
      let trace: { q: number; r: number } | undefined = { q: goalQ, r: goalR };
      while (trace && hexKey(trace.q, trace.r) !== startK) {
        path.push(trace);
        trace = cameFrom.get(hexKey(trace.q, trace.r));
      }
      path.reverse();
      return path;
    }

    const curG = gScore.get(curK) ?? Infinity;
    for (const nb of getHexNeighbors(cur.q, cur.r)) {
      if (!isHexPassable(nb.q, nb.r, hasBoat, hasSloop)) continue;
      const nbK = hexKey(nb.q, nb.r);
      const t = getHexTerrain(nb.q, nb.r);
      const stepCost = TERRAIN_META[t].baseDays;
      const tentativeG = curG + stepCost;
      if (tentativeG < (gScore.get(nbK) ?? Infinity)) {
        cameFrom.set(nbK, { q: cur.q, r: cur.r });
        gScore.set(nbK, tentativeG);
        const h = hexDistance(nb.q, nb.r, goalQ, goalR) * 0.5;
        open.push({ q: nb.q, r: nb.r, f: tentativeG + h });
      }
    }
  }
  return null;
}

export function buildInitialOverworldState(world?: Partial<WorldState>): OverworldState {
  const pack = getActiveCampaign();
  const ow = pack.overworld;
  const explored = new Set<string>();
  const discovered = new Set<string>(ow.starterRevealedDungeons);

  for (const [tid, pos] of Object.entries(ow.townHexes)) {
    const rad = tid === pack.startingTownId ? 2 : 1;
    for (const h of getHexesInRadius(pos.q, pos.r, rad)) {
      explored.add(hexKey(h.q, h.r));
    }
  }
  for (const did of ow.starterRevealedDungeons) {
    const pos = ow.dungeonHexes[did];
    if (pos) explored.add(hexKey(pos.q, pos.r));
  }
  for (const [q, r] of ow.initialRoadHexes ?? []) {
    explored.add(hexKey(q, r));
  }

  if (world?.dungeons) {
    for (const [did, d] of Object.entries(world.dungeons)) {
      if (Object.keys(d.floors ?? {}).length > 0 || d.bossDefeated) {
        discovered.add(did);
        const pos = ow.dungeonHexes[did];
        if (pos) explored.add(hexKey(pos.q, pos.r));
      }
    }
  }

  const startTownId =
    world?.currentLocation?.kind === 'town' ? world.currentLocation.townId : pack.startingTownId;
  const firstTownPos = Object.values(ow.townHexes)[0] ?? { q: 0, r: 0 };
  const startPos = ow.townHexes[startTownId] ?? ow.townHexes[pack.startingTownId] ?? firstTownPos;

  return {
    partyHex: { q: startPos.q, r: startPos.r },
    dayProgress: 0,
    exploredHexes: [...explored],
    discoveredDungeons: [...discovered],
    visitedPois: [],
    hasBoat: false,
    activeCaravan: null,
    pendingEncounter: null,
    activeSkirmish: null,
  };
}

export function getAvailableCaravanContracts(
  fromTownId: string,
  world: WorldState
): Array<{ toTownId: string; toTownName: string; cargoName: string; rewardGp: number; rewardXpEach: number; distHexes: number }> {
  const pack = getActiveCampaign();
  const townHexes = pack.overworld.townHexes;
  const fromPos = townHexes[fromTownId];
  if (!fromPos) return [];
  const cargoLabels = pack.overworld.caravanCargoLabels ?? [
    'Spices & Fine Silk',
    'Forged Iron Ingots',
    'Apothecary Herb Crates',
    'Minted Guild Coinage',
    'Carved Cedar & Glassware',
  ];
  const out: Array<{
    toTownId: string;
    toTownName: string;
    cargoName: string;
    rewardGp: number;
    rewardXpEach: number;
    distHexes: number;
  }> = [];
  for (const town of Object.values(world.towns)) {
    if (town.id === fromTownId) continue;
    const toPos = townHexes[town.id];
    if (!toPos) continue;
    const dist = hexDistance(fromPos.q, fromPos.r, toPos.q, toPos.r);
    const seed = hashSeed(world.seed, `caravan:${fromTownId}:${town.id}:${Math.floor(world.day / 4)}`);
    const cargoName = cargoLabels[seed % cargoLabels.length];
    const rewardGp = Math.round(55 + dist * 16);
    const rewardXpEach = Math.round(40 + dist * 14);
    out.push({
      toTownId: town.id,
      toTownName: town.name,
      cargoName,
      rewardGp,
      rewardXpEach,
      distHexes: dist,
    });
  }
  return out.sort((a, b) => a.distHexes - b.distHexes);
}

// ============================================================================
// Dynamic World, Town, NPC, Item, Boss & Dungeon Facades
// ============================================================================

export function buildActiveCampaignWorld(worldSeed: number): WorldState {
  return getActiveCampaign().buildWorld(worldSeed);
}

export function getTownMapLayout(townId: string): TownMapLayout {
  const pack = getActiveCampaign();
  return (
    pack.townMaps[townId] ??
    pack.townMaps[pack.startingTownId] ??
    Object.values(pack.townMaps)[0]
  );
}

export function getTownEconomy(townId: string): TownEconomyMeta {
  const pack = getActiveCampaign();
  return (
    pack.townEconomies[townId] ?? {
      specialty: 'Regional Goods',
      badge: 'Balanced Trade',
      desc: 'Fair local trade in supplies and adventuring gear.',
    }
  );
}

export function getTownMageArchive(townId: string): { title: string; spells: SpellId[] } {
  const pack = getActiveCampaign();
  return (
    pack.mageArchives[townId] ??
    pack.mageArchives[pack.startingTownId] ?? {
      title: 'Regional Arcane Scriptorium',
      spells: ['shield', 'light', 'magic-missile', 'sleep', 'detect-magic', 'floating-disc'],
    }
  );
}

export function getQuestRecommendedLevel(q: { id: string; recommendedLevel?: number; rewardGp?: number }): number {
  if (q.recommendedLevel && q.recommendedLevel >= 1) return q.recommendedLevel;
  const override = getActiveCampaign().questRecommendedLevels[q.id];
  if (override) return override;
  const gp = q.rewardGp ?? 150;
  if (gp >= 1400) return 4;
  if (gp >= 700) return 3;
  if (gp >= 350) return 2;
  return 1;
}

export function getActiveNpcs(): Record<string, NpcDefinition> {
  return getActiveCampaign().npcs;
}

export function getActiveAllNpcs(): NpcDefinition[] {
  return cachedAllNpcs;
}

export function getActiveNamedItems(): Record<string, NamedItemTemplate> {
  return getActiveCampaign().items;
}

export function getActiveBossSpellbookDrops(): Record<string, string> {
  return getActiveCampaign().bossSpellbookDrops;
}

export function instantiateNamedItem(id: string): InventoryItem | undefined {
  return instantiateNamedItemFromRecord(getActiveCampaign().items, id);
}

export function spawnNamedBoss(bossId: string, x: number, y: number): MonsterEntity | null {
  return spawnNamedBossFromRecord(getActiveCampaign().bosses, bossId, x, y);
}

export function getFloorBlueprint(blueprintId: string): FloorBlueprint | undefined {
  return getActiveCampaign().blueprints[blueprintId];
}

export function compileBlueprintFloor(
  blueprintId: string,
  dungeonSeed: number,
  depth: number,
  overrideBossId?: string,
  overrideRelicId?: string,
  opts?: {
    blueprint?: FloorBlueprint;
    spawnBoss?: (bossId: string, x: number, y: number) => MonsterEntity | null;
  }
): DungeonFloor | null {
  const pack = getActiveCampaign();
  const bp = opts?.blueprint ?? pack.blueprints[blueprintId];
  if (!bp) return null;
  return compileBlueprintCore(blueprintId, dungeonSeed, depth, overrideBossId, overrideRelicId, {
    blueprint: bp,
    instantiateItem: instantiateNamedItem,
    spawnBoss: opts?.spawnBoss ?? spawnNamedBoss,
  });
}

export function rollInitialWanderingPool(
  floor: Pick<DungeonFloor, 'blueprintId' | 'depth' | 'width' | 'height' | 'seed'>,
  theme: BiomeId,
  dungeonSeed: number
): { pool: WanderingGroupEntry[]; max: number } {
  return rollInitialWanderingPoolCore(floor, theme, dungeonSeed, getActiveCampaign().wanderingTables);
}

export function rollSingleWanderingGroup(
  floor: Pick<DungeonFloor, 'blueprintId' | 'depth'>,
  theme: BiomeId,
  seed: number
): WanderingGroupEntry {
  return rollSingleWanderingGroupCore(floor, theme, seed, getActiveCampaign().wanderingTables);
}

export function getRoomNarration(
  dungeon: DungeonState,
  floor: DungeonFloor,
  roomIdx: number
): RoomNarration | null {
  return getRoomNarrationCore(dungeon, floor, roomIdx, getActiveCampaign().roomNarrations);
}

export function getActiveTreasureMaps(): TreasureMapDef[] {
  return getActiveCampaign().treasureMaps;
}

export function getActiveNamedAdventurers(): NamedAdventurerDef[] {
  return getActiveCampaign().namedAdventurers;
}

export function getActiveFactionOrder(): WorldFactionId[] {
  return getActiveCampaign().factionOrder;
}

export function getActiveFactions(): Record<WorldFactionId, FactionDef> {
  return getActiveCampaign().factions;
}

export function getActiveFactionPerkText(id: WorldFactionId, score: number): string {
  return formatActiveFactionPerkText(getActiveCampaign().factions, id, score);
}

export function getTownStreetBarks(
  state: CampaignState,
  town: TownState,
  tod: TimeOfDay,
  weather: WeatherId
): string[] {
  return getActiveCampaign().getStreetBarks(state, town, tod, weather);
}

export function tickOverworldRoamers(world: WorldState, ow: OverworldState): string[] {
  const pack = getActiveCampaign();
  if (!pack.tickRoamers) return [];
  return pack.tickRoamers(world, ow);
}
