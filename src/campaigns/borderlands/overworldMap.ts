import {
  DungeonFloor,
  HexTerrain,
  MonsterEntity,
  MonsterKind,
  OverworldEncounterState,
  OverworldPoiDef,
  OverworldState,
  TileKind,
  WorldState,
} from '../../engine/types';
import { makeId, spawnMonster } from '../../engine/bxRules';
import { hashSeed, SeededRng } from '../../engine/rng';

export const OVERWORLD_WIDTH = 26;
export const OVERWORLD_HEIGHT = 16;

export interface HexTerrainInfo {
  terrain: HexTerrain;
  label: string;
  baseDays: number;
  lostChance: number;
  encounterChance: number;
  requiresBoat: boolean;
  impassable?: boolean;
  flavor: string;
}

export const TERRAIN_META: Record<HexTerrain, HexTerrainInfo> = {
  road: {
    terrain: 'road',
    label: 'King’s Highway',
    baseDays: 0.5,
    lostChance: 0,
    encounterChance: 0.12,
    requiresBoat: false,
    flavor: 'Well-trod trade road — fast march, never lost.',
  },
  plains: {
    terrain: 'plains',
    label: 'Borderland Plains',
    baseDays: 0.75,
    lostChance: 0,
    encounterChance: 0.15,
    requiresBoat: false,
    flavor: 'Open rolling grasslands & farmsteads.',
  },
  forest: {
    terrain: 'forest',
    label: 'Deep Woods',
    baseDays: 1.0,
    lostChance: 0.16,
    encounterChance: 0.24,
    requiresBoat: false,
    flavor: 'Dense pine & elven timber — Elves & Halflings navigate & forage well here.',
  },
  hills: {
    terrain: 'hills',
    label: 'Barrow Hills',
    baseDays: 1.0,
    lostChance: 0.12,
    encounterChance: 0.22,
    requiresBoat: false,
    flavor: 'Craggy ridges granting +1 hex scouting sight; Dwarves never get lost.',
  },
  swamp: {
    terrain: 'swamp',
    label: 'Wild Fens',
    baseDays: 1.5,
    lostChance: 0.28,
    encounterChance: 0.3,
    requiresBoat: false,
    flavor: 'Sucking bog & mist-choked marsh — slow going and rife with ambushers.',
  },
  desert: {
    terrain: 'desert',
    label: 'Cynidicean Wastes',
    baseDays: 1.25,
    lostChance: 0.25,
    encounterChance: 0.24,
    requiresBoat: false,
    flavor: 'Sun-scorched dunes — Summer heat burns +1 extra ration per day!',
  },
  mountain: {
    terrain: 'mountain',
    label: 'Jagged Peaks',
    baseDays: 1.5,
    lostChance: 0.24,
    encounterChance: 0.26,
    requiresBoat: false,
    flavor: 'Treacherous high passes (+1 hex sight; Dwarves never get lost).',
  },
  river: {
    terrain: 'river',
    label: 'Navigable River',
    baseDays: 0.5,
    lostChance: 0,
    encounterChance: 0.14,
    requiresBoat: true,
    flavor: 'Swift River Shrill & Millstream — requires a River Skiff for 2× water speed!',
  },
  coast: {
    terrain: 'coast',
    label: 'Coastal Waters',
    baseDays: 0.5,
    lostChance: 0,
    encounterChance: 0.16,
    requiresBoat: true,
    flavor: 'Bay of Specularum & coastal sea lanes — sail swiftly by Boat!',
  },
  deep_sea: {
    terrain: 'deep_sea',
    label: 'Sea of Dread (Deep Waters)',
    baseDays: 0.5,
    lostChance: 0,
    encounterChance: 0.16,
    requiresBoat: true,
    impassable: true,
    flavor: 'Uncharted Sea of Dread — commission a Coastal Sloop at Specularum Harbor to sail to the 4 outer sea islands!',
  },
};

const CHAR_TO_TERRAIN: Record<string, HexTerrain> = {
  '=': 'road',
  '.': 'plains',
  f: 'forest',
  h: 'hills',
  s: 'swamp',
  d: 'desert',
  '^': 'mountain',
  '~': 'river',
  c: 'coast',
  W: 'deep_sea',
};

/**
 * Handcrafted 26x16 BECMI Hex Map of the Oakhaven Borderlands, Bay of Specularum & Eastern Barrowmoor Frontier.
 * Every row is strictly 26 characters wide (cols 0..21 preserved verbatim for backwards-compatible saves).
 */
const OVERWORLD_ROWS: string[] = [
  '^^^ff^^fff^^hhh^^^hhhh^^^h', // r=0  Northern Mountain Rim, Gray Mountain & Moon Peaks
  '^^h~fffff^h^hhh^^hhhhhff^h', // r=1  Forbidden City (6,1) · Temple of Gray Mountain (10,1) · Blackened Forest
  '^hh~====ff~fhhhhh^hhhhffff', // r=2  Guido's Fort (3,2) == North Highway == Kota-Hutan (8,2) · Blackened Forest
  '^h~~f.=ff~ffhhhhhh^hh===ff', // r=3  Horror on the Hill (1,3) · Frontier Highway -> Helix (23,3)!
  'hh~ff.=f~fffhhhhhh^h==fss~', // r=4  Night's Dark Terror (16,4) · Frontier Road · Old Dwarf Bridge (25,4)
  'ff~ff.=f~ffhhhhhh^==hhssss', // r=5  Sunken Barrow (14,5) · Pit of Palimdybis (17,5) · BARROWMAZE (23,5)!
  'ff~ff.=f~hhhhhhhh==shhssss', // r=6  King's Festival (4,6) · Ravine (9,6) · Queen's Harvest (15,6) · Barrowmoor Stones (24,6)
  'hf~f..===========fssssss~f', // r=7  Quasqueton (3,7) · Ironford (13,7) == Orlane (15,7) == East Highway · Rushmoors (20,7)
  'h.f~~===~..=..====sss^ff~^', // r=8  Journey to Rock (1,8) · Oakhaven (5,8) · Wilds (19,8) · Wyrdwood
  'h.ff~..=~..=....==sss^ff^^', // r=9  Crypt (5,9) · Underkeep (11,9) · Borderlands Keep (17,9) · Caves (20,9) · Moon Peaks
  'hhff~..=~..=..h.h.dddhh^^^', // r=10 Palace of Silver Princess (14,10) · Moon Peaks
  'hhf.~..=~.=..hhhdddddhhh^^', // r=11 Castle Amber (2,11) · Cynidicean Desert frontier
  'hh..~..====..h..ddddd^dhh^', // r=12 South Imperial Highway -> Specularum · Castle Caldwell (16,12) · Lost City (18,12)
  'ccc~~...~~=.cccdccccc^cccc', // r=13 Specularum (10,13) on Bay of Specularum
  'WWcccccccccccccccccccWcccW', // r=14 Bay of Specularum & Coastal Trade Lanes
  'WWWWWWWWWWWWWWWWWWWWWWWWWW', // r=15 Sea of Dread
];

export const OVERWORLD_GRID: HexTerrain[][] = OVERWORLD_ROWS.map((row) =>
  row.split('').map((ch) => CHAR_TO_TERRAIN[ch] ?? 'plains')
);

export const TOWN_HEXES: Record<string, { q: number; r: number; isPort?: boolean }> = {
  oakhaven: { q: 5, r: 8, isPort: true },
  ironford_keep: { q: 13, r: 7 },
  borderlands_keep: { q: 17, r: 9 },
  guidos_fort: { q: 3, r: 2, isPort: true },
  specularum: { q: 10, r: 13, isPort: true },
  kota_hutan: { q: 8, r: 2 },
  orlane: { q: 15, r: 7 },
  helix: { q: 23, r: 3 },
};

export const DUNGEON_HEXES: Record<string, { q: number; r: number }> = {
  oakhaven_quarry_cellar: { q: 5, r: 7 },
  hollow_oak_hideout: { q: 6, r: 8 },
  crypt_of_oakhaven: { q: 5, r: 9 },
  caverns_of_quasqueton: { q: 3, r: 7 },
  ravine_of_chaos: { q: 9, r: 6 },
  forgotten_underkeep: { q: 11, r: 9 },
  journey_to_the_rock: { q: 1, r: 8 },
  sunken_barrow: { q: 14, r: 5 },
  pit_of_palimdybis: { q: 17, r: 5 },
  palace_of_silver_princess: { q: 14, r: 10 },
  lost_city_cynidicea: { q: 18, r: 12 },
  castle_caldwell: { q: 16, r: 12 },
  borderlands_wilds: { q: 19, r: 8 },
  caverns_of_chaos: { q: 20, r: 9 },
  horror_on_the_hill: { q: 1, r: 3 },
  // Note: veiled_society is an urban adventure entered exclusively from Specularum's city portals!
  temple_of_gray_mountain: { q: 10, r: 1 },
  // Six Classic TSR Adventure Modules (B10, B11, B12, N1, X2, I1)
  kings_festival: { q: 4, r: 6 },
  queens_harvest: { q: 15, r: 6 },
  nights_dark_terror: { q: 16, r: 4 },
  reptile_god_cult: { q: 20, r: 7 },
  castle_amber: { q: 2, r: 11 },
  forbidden_city: { q: 6, r: 1 },
  // Winter and the Wolf Princess (Two Linked Sandbox Hexes NW of Oakhaven)
  wolf_princess_mountain: { q: 3, r: 6 },
  wolf_princess_fae: { q: 3, r: 5 },
  // Barrowmaze Megadungeon (Eastern Barrowmoor Frontier)
  barrowmaze: { q: 23, r: 5 },
};

/** Starter dungeons visible from Day 1; deeper frontier dungeons sit under Fog of War until scouted! */
export const STARTER_REVEALED_DUNGEONS: string[] = [
  'crypt_of_oakhaven',
  'caverns_of_quasqueton',
  'ravine_of_chaos',
  'borderlands_wilds',
  'kings_festival',
  'barrowmaze',
];

export const OVERWORLD_POIS: OverworldPoiDef[] = [
  {
    id: 'poi_moonleaf_glade',
    q: 4,
    r: 7,
    kind: 'elven_glade',
    name: 'Moonleaf Creek Glade',
    description: 'A quiet creekside hollow just northwest of Oakhaven where pale silver Moonleaf grows wild beside mossy stones.',
    questRelicItemId: 'wild_moonleaf',
  },
  {
    id: 'poi_wayfarer_shrine',
    q: 7,
    r: 7,
    kind: 'wayfarer_shrine',
    name: 'Mossy Wayfarer’s Shrine',
    description: 'An ancient stone lantern shrine along the Oakhaven–Ironford highway. Leave a 10 GP offering for healing & poison purging.',
  },
  {
    id: 'poi_bandit_toll',
    q: 10,
    r: 7,
    kind: 'bandit_toll',
    name: 'Red-Sash Bandit Toll Bridge',
    description: 'Cutthroats block the King’s Highway stone bridge demanding 25 GP toll — pay, parley, or clear them on the road for their strongbox!',
  },
  {
    id: 'poi_abandoned_wagon',
    q: 7,
    r: 10,
    kind: 'abandoned_wagon',
    name: 'Overturned Merchant Wagon',
    description: 'Splintered wheel spokes and scattered crates along the southern road to Specularum — salvageable supplies & coin!',
  },
  {
    id: 'poi_hermit_hut',
    q: 6,
    r: 5,
    kind: 'hermit_hut',
    name: 'Old Ranger’s Watch-Hut',
    description: 'A grizzled Borderland scout shares hand-drawn maps, revealing surrounding wilds and nearby hidden ruins!',
  },
  {
    id: 'poi_ruined_watchtower',
    q: 12,
    r: 5,
    kind: 'ruined_watchtower',
    name: 'Collapsed Border Watchtower',
    description: 'Climb the crumbling spiral stair to survey a sweeping 3-hex horizon across the Barrow Hills!',
    relatedDungeonId: 'sunken_barrow',
  },
  {
    id: 'poi_standing_stones',
    q: 12,
    r: 11,
    kind: 'standing_stones',
    name: 'Whispering Ley-Stones',
    description: 'Runic monoliths humming with arcane resonance — refreshes expended spell slots and invigorates spellcasters!',
  },
  {
    id: 'poi_orc_raider_camp',
    q: 15,
    r: 7,
    kind: 'orc_raider_camp',
    name: 'Iron-Tusk Raider Camp',
    description: 'A forward war-camp of Borderland raiders! Clear them on a tactical battlemap for 150 GP loot & -15% regional dungeon Threat.',
    relatedDungeonId: 'caverns_of_chaos',
  },
  {
    id: 'poi_desert_oasis',
    q: 17,
    r: 11,
    kind: 'desert_oasis',
    name: 'Cynidicean Palm Oasis',
    description: 'Cool turquoise springs shaded by date palms — heals wounds and refills +4 Rations before braving the Lost City!',
    relatedDungeonId: 'lost_city_cynidicea',
  },
  {
    id: 'poi_elven_glade',
    q: 6,
    r: 2,
    kind: 'elven_glade',
    name: 'Silverleaf Whispering Glade',
    description: 'A tranquil clearing of silver-barked trees between Guido’s Fort and Kota-Hutan — full rest & fresh trail berries (+3 Rations).',
  },
  {
    id: 'poi_hot_springs',
    q: 2,
    r: 4,
    kind: 'hot_springs',
    name: 'Volcanic Sulfur Springs',
    description: 'Steaming mineral pools warmed by the Hill — soothing vapors mend wounds and cure fatigue!',
    relatedDungeonId: 'horror_on_the_hill',
  },
  {
    id: 'poi_river_ferry',
    q: 4,
    r: 11,
    kind: 'river_ferry',
    name: 'Smuggler’s River Reed-Dock',
    description: 'A hidden wooden pier tucked along the River Shrill — cached supplies, oil flasks & river gold!',
  },
  {
    id: 'poi_sunken_wreck',
    q: 14,
    r: 14,
    kind: 'sunken_wreck',
    name: 'Wreck of the "Silver Gull"',
    description: 'A half-submerged Karameikan galleon on the coastal shoals — reachable by Boat for salvageable treasure & potions!',
  },
  // 4 Uncharted Sea of Dread Islands (Reachable by Coastal Sloop from Specularum Harbor!)
  {
    id: 'poi_sea_smuggler_atoll',
    q: 5,
    r: 15,
    kind: 'sea_smuggler_atoll',
    name: 'Smuggler’s Coral Atoll',
    description: 'A crescent-shaped pirate cove in the Sea of Dread — defeat the corsair garrison on the reef for 280 GP & contraband oil & scrolls!',
  },
  {
    id: 'poi_sea_wyrm_wreck',
    q: 10,
    r: 15,
    kind: 'sea_wyrm_wreck',
    name: 'Wreck of the "Sea-Wyrm"',
    description: 'A shattered treasure-caravel pinned against sea-stacks — salvage 320 GP, a Wyrmscale Plate Trophy & a rare arcane scroll!',
  },
  {
    id: 'poi_sea_storm_beacon',
    q: 15,
    r: 15,
    kind: 'sea_storm_beacon',
    name: 'Storm-Beacon Lighthouse',
    description: 'An ancient Karameikan watch-tower dark for a century — relight its oil brazier to chart the entire Sea of Dread & earn Harbor renown!',
  },
  {
    id: 'poi_sea_coral_vault',
    q: 19,
    r: 15,
    kind: 'sea_coral_vault',
    name: 'Sunken Coral Vault',
    description: 'Barnacle-crusted sea-elf ruins guarded by reef lizard-warriors — clear the vault for 420 GP & a guaranteed enchanted relic!',
  },
  // Eastern Barrowmoor Frontier POIs (Duchy of Aerik)
  {
    id: 'poi_old_dwarf_bridge',
    q: 25,
    r: 4,
    kind: 'bandit_toll',
    name: 'The Old Dwarf Bridge (“The Auld Brig”)',
    description: 'Ancient dwarven stone span across the peat-black Moorwash River — tomb-robbers and bog brigands often ambush Silver Standard caravans here!',
    relatedDungeonId: 'barrowmaze',
  },
  {
    id: 'poi_barrowmoor_stones',
    q: 24,
    r: 6,
    kind: 'standing_stones',
    name: 'Standing Stones of the Barrowmoor',
    description: 'Moss-covered Anganach monoliths sacred to Herne & Silvanus rising out of the misty bog — ancient wards against the restless dead of Barrowmaze.',
    relatedDungeonId: 'barrowmaze',
  },
];

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

export function getHexTerrain(q: number, r: number): HexTerrain {
  return OVERWORLD_GRID[r]?.[q] ?? 'deep_sea';
}

export function isHexInBounds(q: number, r: number): boolean {
  return q >= 0 && r >= 0 && q < OVERWORLD_WIDTH && r < OVERWORLD_HEIGHT;
}

/** Pointy-top odd-r offset hex neighbors */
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

function oddrToCube(q: number, r: number): { x: number; y: number; z: number } {
  const x = q - ((r - (r & 1)) >> 1);
  const z = r;
  const y = -x - z;
  return { x, y, z };
}

export function hexDistance(q1: number, r1: number, q2: number, r2: number): number {
  const a = oddrToCube(q1, r1);
  const b = oddrToCube(q2, r2);
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
}

export function getHexesInRadius(centerQ: number, centerR: number, radius: number): Array<{ q: number; r: number }> {
  const out: Array<{ q: number; r: number }> = [];
  for (let r = Math.max(0, centerR - radius); r <= Math.min(OVERWORLD_HEIGHT - 1, centerR + radius); r++) {
    for (let q = Math.max(0, centerQ - radius - 1); q <= Math.min(OVERWORLD_WIDTH - 1, centerQ + radius + 1); q++) {
      if (hexDistance(centerQ, centerR, q, r) <= radius) {
        out.push({ q, r });
      }
    }
  }
  return out;
}

export function findTownAtHex(q: number, r: number): string | null {
  for (const [id, pos] of Object.entries(TOWN_HEXES)) {
    if (pos.q === q && pos.r === r) return id;
  }
  return null;
}

export function findDungeonAtHex(q: number, r: number): string | null {
  for (const [id, pos] of Object.entries(DUNGEON_HEXES)) {
    if (pos.q === q && pos.r === r) return id;
  }
  return null;
}

export function findPoiAtHex(q: number, r: number): OverworldPoiDef | null {
  return OVERWORLD_POIS.find((p) => p.q === q && p.r === r) ?? null;
}

export function isHexPassable(q: number, r: number, hasBoat: boolean, hasSloop = false): boolean {
  if (!isHexInBounds(q, r)) return false;
  const t = getHexTerrain(q, r);
  const meta = TERRAIN_META[t];
  if (t === 'deep_sea') return hasSloop;
  if (meta.impassable) return false;
  if (meta.requiresBoat && !hasBoat && !hasSloop) {
    // Allow stepping directly onto towns situated on riverbanks (e.g. Guido's Fort, Specularum)
    return Boolean(findTownAtHex(q, r));
  }
  return true;
}

/** Weighted A* hex pathfinding — prefers Roads & Navigable Rivers/Coast/Sea (when owning a Boat or Coastal Sloop)! */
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
  const explored = new Set<string>();
  const discovered = new Set<string>(STARTER_REVEALED_DUNGEONS);

  // Reveal all 6 towns (known settlements on Borderland maps) + immediate hex around Oakhaven!
  for (const [tid, pos] of Object.entries(TOWN_HEXES)) {
    const rad = tid === 'oakhaven' ? 2 : 1;
    for (const h of getHexesInRadius(pos.q, pos.r, rad)) {
      explored.add(hexKey(h.q, h.r));
    }
  }
  // Reveal starter dungeons' hexes
  for (const did of STARTER_REVEALED_DUNGEONS) {
    const pos = DUNGEON_HEXES[did];
    if (pos) explored.add(hexKey(pos.q, pos.r));
  }
  // Reveal main road corridor between Oakhaven & Ironford Keep so new players immediately see the highway!
  for (const [q, r] of [
    [6, 8],
    [7, 8],
    [8, 7],
    [9, 7],
    [10, 7],
    [11, 7],
    [12, 7],
  ]) {
    explored.add(hexKey(q, r));
  }

  // Existing-save migration: auto-discover any dungeon that already has explored floors!
  if (world?.dungeons) {
    for (const [did, d] of Object.entries(world.dungeons)) {
      if (Object.keys(d.floors ?? {}).length > 0 || d.bossDefeated) {
        discovered.add(did);
        const pos = DUNGEON_HEXES[did];
        if (pos) explored.add(hexKey(pos.q, pos.r));
      }
    }
  }

  const startTownId =
    world?.currentLocation?.kind === 'town' ? world.currentLocation.townId : 'oakhaven';
  const startPos = TOWN_HEXES[startTownId] ?? TOWN_HEXES.oakhaven;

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
  const fromPos = TOWN_HEXES[fromTownId];
  if (!fromPos) return [];
  const cargoLabels = [
    'Karameikan Silk & Wine',
    'Dwarven Iron Ingots',
    'Apothecary Herb Crates',
    'Minted Borderland Coinage',
    'Elven Silverleaf Timber',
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
    const toPos = TOWN_HEXES[town.id];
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

export function rollWildernessEncounter(
  terrain: HexTerrain,
  partyAvgLv: number,
  seed: number,
  isCaravanAmbush = false
): OverworldEncounterState {
  const rng = new SeededRng(seed);
  const scale = Math.max(1, Math.min(3, Math.ceil(partyAvgLv / 2)));

  if (isCaravanAmbush) {
    const ambushPool: Array<{
      title: string;
      desc: string;
      monsters: Array<{ kind: MonsterKind; count: number; name?: string }>;
      bribeGp: number;
      rewardGp: number;
    }> = [
      {
        title: 'Highwaymen Caravan Ambush!',
        desc: 'Mounted brigands block the road ahead with levelled crossbows, eyeing your merchant wagon’s strongbox!',
        monsters: [
          { kind: 'bandit', count: 2 + scale },
          { kind: 'goblin_archer', count: 1 + Math.floor(scale / 2), name: 'Brigand Archer' },
        ],
        bribeGp: 35,
        rewardGp: 55 + scale * 20,
      },
      {
        title: 'Goblin Road-Raiders!',
        desc: 'Cackling wolf-pelt goblins leap from the roadside brush to swarm the draft horses!',
        monsters: [
          { kind: 'goblin', count: 3 + scale },
          { kind: 'goblin_archer', count: 2 },
        ],
        bribeGp: 30,
        rewardGp: 45 + scale * 18,
      },
      {
        title: 'Orc Marauder Warband!',
        desc: 'Tusked highway raiders bang notched axes against their shields, demanding the caravan’s cargo!',
        monsters: [
          { kind: 'orc', count: 2 + scale },
          { kind: 'goblin_archer', count: 1, name: 'Orc Skirmisher' },
        ],
        bribeGp: 45,
        rewardGp: 65 + scale * 22,
      },
    ];
    const pick = rng.pick(ambushPool);
    return {
      id: makeId('enc'),
      title: pick.title,
      description: pick.desc,
      terrain,
      friendly: false,
      monsters: pick.monsters,
      bribeGp: pick.bribeGp,
      rewardGp: pick.rewardGp,
      isCaravanAmbush: true,
    };
  }

  // 25% chance of a classic BECMI friendly wilderness encounter!
  if (rng.next() < 0.25) {
    if (terrain === 'river' || terrain === 'coast') {
      return {
        id: makeId('enc'),
        title: 'Friendly Smuggler’s Skiff',
        description: 'A weathered river trader waves a green lantern from their barge and offers discount trail provisions & river rumors.',
        terrain,
        friendly: true,
        friendlyKind: 'smuggler_skiff',
      };
    }
    if (terrain === 'forest') {
      return {
        id: makeId('enc'),
        title: 'Elven Borderland Wardens',
        description: 'Cloaked Sylvan rangers step silently from the pines — they offer trail bread, clear directions, and mark nearby ruins on your map!',
        terrain,
        friendly: true,
        friendlyKind: 'elven_wardens',
      };
    }
    if (rng.next() < 0.5) {
      return {
        id: makeId('enc'),
        title: 'Wandering Peddler’s Cart',
        description: 'A cheerful mule-cart peddler jingles down the trail selling emergency Torches, Rations & Healing Potions on the road.',
        terrain,
        friendly: true,
        friendlyKind: 'peddler',
      };
    }
    return {
      id: makeId('enc'),
      title: 'Pilgrims of the Dawn',
      description: 'White-robed pilgrims chanting hymns pause to share their campfire, mending wounds and blessing your band.',
      terrain,
      friendly: true,
      friendlyKind: 'pilgrims',
    };
  }

  // Hostile/Wary Terrain-Specific BECMI Wilderness Encounter Tables!
  if (terrain === 'river' || terrain === 'coast') {
    return {
      id: makeId('enc'),
      title: 'River Pirates Ahoy!',
      description: 'A black-sailed longboat pulls alongside your vessel with grappling hooks flying!',
      terrain,
      friendly: false,
      monsters: [
        { kind: 'bandit', count: 2 + scale, name: 'River Pirate' },
        { kind: 'goblin_archer', count: 2, name: 'Deck Crossbowman' },
      ],
      bribeGp: 35,
      rewardGp: 65 + scale * 25,
    };
  }

  if (terrain === 'desert') {
    const desertPick = rng.next() < 0.5;
    return {
      id: makeId('enc'),
      title: desertPick ? 'Nomad Tomb-Raiders' : 'Risen Cynidicean Skeletons',
      description: desertPick
        ? 'Veiled desert brigands crest the shimmering sand dune with curved scimitars drawn!'
        : 'Sun-bleached bones claw upward from the burning dunes around an ancient buried obelisk!',
      terrain,
      friendly: false,
      monsters: desertPick
        ? [{ kind: 'bandit', count: 2 + scale, name: 'Desert Raider' }, { kind: 'goblin_archer', count: 2, name: 'Dune Archer' }]
        : [{ kind: 'skeleton', count: 3 + scale, name: 'Dune Skeleton' }],
      bribeGp: desertPick ? 30 : undefined,
      rewardGp: 55 + scale * 20,
    };
  }

  if (terrain === 'swamp') {
    const swampPick = rng.next() < 0.5;
    return {
      id: makeId('enc'),
      title: swampPick ? 'Wild Fen Lizardfolk Ambush' : 'Marsh Ghouls in the Mist',
      description: swampPick
        ? 'Scaly marsh-stalkers rise silently from the peat reeds with barbed javelins!'
        : 'Pale, corpse-eating ghouls slink across the foggy causeway toward your lantern light!',
      terrain,
      friendly: false,
      monsters: swampPick
        ? [{ kind: 'lizard_man', count: 2 + scale }]
        : [{ kind: 'ghoul', count: 1 + scale }],
      bribeGp: swampPick ? 30 : undefined,
      rewardGp: 60 + scale * 20,
    };
  }

  if (terrain === 'mountain' || terrain === 'hills') {
    const big = rng.next() < 0.45;
    return {
      id: makeId('enc'),
      title: big ? 'Hill Ogre & Goblin Scouts' : 'Hobgoblin Ridge Patrol',
      description: big
        ? 'A hulking Hill Ogre stomps down the rocky defile flanked by jeering goblin scouts!'
        : 'Disciplined iron-clad Hobgoblins hold the high ground along the pass!',
      terrain,
      friendly: false,
      monsters: big
        ? [{ kind: 'ogre', count: 1 }, { kind: 'goblin', count: 2 }]
        : [{ kind: 'hobgoblin', count: 2 + scale }],
      bribeGp: 40,
      rewardGp: 75 + scale * 25,
    };
  }

  if (terrain === 'forest') {
    const spider = rng.next() < 0.45;
    return {
      id: makeId('enc'),
      title: spider ? 'Web-Shrouded Timber Ambush' : 'Forest Orc War-Party',
      description: spider
        ? 'Chittering giant spiders descend on silk threads from the pine canopy!'
        : 'Scarred forest orcs step from behind mossy oak trunks with notched axes raised!',
      terrain,
      friendly: false,
      monsters: spider
        ? [{ kind: 'giant_spider', count: 1 + scale }]
        : [{ kind: 'orc', count: 2 + scale }, { kind: 'goblin_archer', count: 1 }],
      bribeGp: spider ? undefined : 30,
      rewardGp: 50 + scale * 20,
    };
  }

  // Road / Plains default
  const bandits = rng.next() < 0.55;
  return {
    id: makeId('enc'),
    title: bandits ? 'Borderland Highwaymen' : 'Wandering Goblin Raiders',
    description: bandits
      ? 'Masked highwaymen step out from the hedgerow demanding "road tax" at swordpoint!'
      : 'A roving band of goblin raiders spots your pack load from the ridge!',
    terrain,
    friendly: false,
    monsters: bandits
      ? [{ kind: 'bandit', count: 2 + scale }, { kind: 'goblin_archer', count: 1, name: 'Highway Archer' }]
      : [{ kind: 'goblin', count: 3 + scale }, { kind: 'goblin_archer', count: 1 }],
    bribeGp: 25,
    rewardGp: 45 + scale * 18,
  };
}

/**
 * Generates a crisp, sunlit 17x13 tactical outdoor wilderness battlemap tailored to the hex terrain!
 * Uses existing DungeonFloor tiles so full B/X tactical combat, facing, flanking, spells & VFX work seamlessly.
 */
export function buildWildernessSkirmishFloor(
  encounter: OverworldEncounterState,
  seed: number
): DungeonFloor {
  const width = 17;
  const height = 13;
  const rng = new SeededRng(seed);
  const tiles: TileKind[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return 'wall';
      return 'floor';
    })
  );

  // Scatter biome-flavored natural cover (trees/boulders as walls, puddles/shallow streams in swamp/river!)
  const isBoat = encounter.terrain === 'river' || encounter.terrain === 'coast';
  if (isBoat) {
    // River/sea waters bordering a double-barge wooden boarding deck!
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (y <= 2 || y >= height - 3) {
          tiles[y][x] = 'water_shallow';
        }
      }
    }
    // Two mast pillars for tactical cover
    tiles[6][5] = 'wall';
    tiles[6][11] = 'wall';
  } else if (encounter.terrain === 'swamp') {
    for (let y = 2; y < height - 2; y++) {
      for (let x = 3; x < width - 3; x++) {
        if (y === 6 || y === 5) continue; // central dry causeway
        if (rng.next() < 0.28) tiles[y][x] = 'water_shallow';
        else if (rng.next() < 0.08) tiles[y][x] = 'wall';
      }
    }
  } else {
    // Trees, boulders, dunes or road hedgerows providing clean tactical cover without blocking paths
    const coverChance =
      encounter.terrain === 'forest'
        ? 0.16
        : encounter.terrain === 'mountain' || encounter.terrain === 'hills'
          ? 0.14
          : 0.08;
    for (let y = 2; y < height - 2; y++) {
      for (let x = 4; x < width - 4; x++) {
        if (Math.abs(y - 6) <= 1) continue; // keep center road/trail clear
        if (rng.next() < coverChance) {
          tiles[y][x] = 'wall';
        }
      }
    }
  }

  const explored: boolean[][] = Array.from({ length: height }, () => Array(width).fill(true));
  const stairsUp = { x: 2, y: 6 };
  const stairsDown = { x: width - 3, y: 6 };
  tiles[stairsUp.y][stairsUp.x] = 'stairs_up'; // Retreat / Return to Overworld marker!

  const monsters: MonsterEntity[] = [];
  const spawnSlots = [
    { x: 12, y: 6 },
    { x: 13, y: 5 },
    { x: 13, y: 7 },
    { x: 11, y: 4 },
    { x: 11, y: 8 },
    { x: 14, y: 6 },
    { x: 12, y: 3 },
    { x: 12, y: 9 },
  ];
  let slotIdx = 0;
  for (const group of encounter.monsters ?? []) {
    for (let i = 0; i < group.count; i++) {
      const slot = spawnSlots[slotIdx % spawnSlots.length];
      slotIdx += 1;
      // Ensure spawn tile is clean walkable floor
      tiles[slot.y][slot.x] = 'floor';
      const mon = spawnMonster(group.kind, slot.x, slot.y, rng, i + 1);
      if (group.name) mon.name = group.count > 1 ? `${group.name} ${i + 1}` : group.name;
      mon.alerted = true;
      mon.disposition = 'hostile';
      monsters.push(mon);
    }
  }

  // Add a small lootable bandit strongbox if rewardGp > 0
  const chests =
    (encounter.rewardGp ?? 0) > 0
      ? [
          {
            id: makeId('chest'),
            x: 14,
            y: 4,
            gold: encounter.rewardGp ?? 45,
            opened: false,
            locked: rng.next() < 0.35,
          },
        ]
      : [];
  if (chests[0]) tiles[4][14] = 'floor';

  const blueprintId =
    encounter.terrain === 'desert'
      ? 'wilderness_skirmish_desert'
      : encounter.terrain === 'swamp'
        ? 'wilderness_skirmish_swamp'
        : isBoat
          ? 'wilderness_skirmish_water'
          : 'wilderness_skirmish_road';

  return {
    depth: 1,
    seed,
    width,
    height,
    tiles,
    explored,
    rooms: [{ x: 1, y: 1, w: width - 2, h: height - 2, cx: 8, cy: 6 }],
    stairsUp,
    stairsDown,
    traps: [],
    chests,
    braziers: [],
    hazards: [],
    props: [],
    portals: [],
    triggers: [],
    npcs: [],
    monsters,
    blueprintId,
    turnClock: 0,
    handcrafted: true,
    wanderingPool: [],
    wanderingPoolMax: 0,
  };
}
