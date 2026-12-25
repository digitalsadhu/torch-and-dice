import type { MonsterKind, PortalEntity, SpellId, TilesetId } from '../engine/types';
import type { RolledLootSpec, TreasureTypeCode } from '../core/treasureTables';

export type EditorTool =
  | 'brush'
  | 'room'
  | 'corridor'
  | 'fill'
  | 'erase'
  | 'eyedropper'
  | 'select';

/** Base terrain / architectural glyph stored in the floor's 2D tile grid. */
export type BaseTileGlyph =
  | ' ' // void
  | '#' // stone wall
  | '.' // open floor
  | '+' // wooden door
  | 'L' // locked door
  | 'S' // secret door
  | 'G' // iron portcullis gate
  | 'R' // bricked-up / rubble wall
  | 'w' // shallow water
  | '~' // chasm
  | '=' // drawbridge
  | '%' // caustic acid
  | '<' // stairs up
  | '>'; // stairs down

/** Overlay entity placed on top of a floor tile (at most one per cell in MVP). */
export type EditorEntityKind =
  | 'brazier'
  | 'chest'
  | 'chest_locked'
  | 'chest_relic'
  | 'treasure_hoard'
  | 'trap_pit'
  | 'trap_poison'
  | 'trap_gas'
  | 'oil_barrel'
  | 'note'
  | 'shrine'
  | 'lever'
  | 'key_cache'
  | 'alcove'
  | 'portal'
  | 'monster'
  | 'boss';

export interface EditorCellEntity {
  kind: EditorEntityKind;
  /** Used when kind === 'monster' or 'boss'. */
  monsterKind?: MonsterKind;
  /** Optional 0–100% chance this monster/boss starts naturally asleep (ZzZ) on floor entry (e.g. 30% for B/X Red Dragons!). */
  sleepChancePct?: number;
  /** Used when kind === 'note'. */
  noteText?: string;
  /** Used when kind === 'chest', 'chest_locked', 'chest_relic', or 'treasure_hoard'. */
  chestGold?: number;
  chestLocked?: boolean;
  chestTrap?: 'none' | 'poison_needle' | 'gas_blister' | 'spring_dart';
  chestItemMode?: 'default' | 'none' | 'potion_heal' | 'potion_antidote' | 'scroll' | 'named_item';
  chestSpellId?: SpellId;
  relicItemId?: string;
  /** Used when kind === 'treasure_hoard' (2×2 pile of gold & BECMI rolled loot!). */
  hoardName?: string;
  treasureType?: TreasureTypeCode;
  hoardBreakdown?: string;
  hoardItems?: RolledLootSpec[];
  /** Used when kind === 'boss'. */
  bossId?: string;
  bossName?: string;
  bossHp?: number;
  /** Used when kind === 'alcove'. */
  alcoveName?: string;
  alcoveCount?: number;
  alcoveGold?: number;
  /** Used when kind === 'portal'. */
  portalId?: string;
  portalName?: string;
  portalShortLabel?: string;
  portalKind?: PortalEntity['kind'];
  portalLockState?: PortalEntity['lockState'];
  portalLockNote?: string;
  targetDepth?: number;
  targetPortalId?: string;
}

export interface EditorFloorDraft {
  id: string;
  depth: number;
  name: string;
  sectorName?: string;
  width: number;
  height: number;
  tileset: TilesetId;
  openSky: boolean;
  hideStairsUp: boolean;
  /** 2D array [y][x] of BaseTileGlyph characters. */
  tiles: BaseTileGlyph[][];
  /** Coordinate-keyed entities (`"x,y"` -> EditorCellEntity). */
  entities: Record<string, EditorCellEntity>;
  /** Optional custom wandering monster patrol entries for this floor. */
  wanderingMonsters?: Array<{ kind: MonsterKind; count: number }>;
  /** When true, this floor has 0 wandering monsters and never triggers wandering patrol checks. */
  disableWandering?: boolean;
}

export interface EditorDungeonDocument {
  schemaVersion: 1;
  id: string;
  name: string;
  subtitle: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  horizontalMegadungeon: boolean;
  floors: EditorFloorDraft[];
}

export type EditorBrush =
  | { mode: 'tile'; glyph: BaseTileGlyph; label: string }
  | { mode: 'entity'; entity: EditorCellEntity; label: string };

export interface ValidationIssue {
  severity: 'error' | 'warn';
  floorDepth: number;
  message: string;
  x?: number;
  y?: number;
}

export interface FloorStats {
  walkableTiles: number;
  monsterCount: number;
  totalMonsterHd: number;
  chestCount: number;
  trapCount: number;
  portalCount: number;
  bossCount: number;
  recommendedPartyLevel: number;
  unreachableKeys: Set<string>;
}

export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

export function parseCellKey(key: string): { x: number; y: number } {
  const [xs, ys] = key.split(',');
  return { x: Number(xs), y: Number(ys) };
}

export function slugifyId(raw: string, fallback = 'custom_dungeon'): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || fallback;
}

export function createStarterFloor(depth = 1, width = 32, height = 22): EditorFloorDraft {
  const tiles: BaseTileGlyph[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, (): BaseTileGlyph => ' ')
  );
  // Carve a tidy 9x7 starter entry room centered slightly west
  const rx = Math.max(2, Math.floor(width / 2) - 8);
  const ry = Math.max(2, Math.floor(height / 2) - 3);
  const rw = Math.min(9, width - 4);
  const rh = Math.min(7, height - 4);
  for (let y = ry; y < ry + rh; y++) {
    for (let x = rx; x < rx + rw; x++) {
      const border = x === rx || x === rx + rw - 1 || y === ry || y === ry + rh - 1;
      tiles[y][x] = border ? '#' : '.';
    }
  }
  const midY = ry + Math.floor(rh / 2);
  tiles[midY][rx + 2] = '<';
  tiles[midY][rx + rw - 1] = '+';

  const entities: Record<string, EditorCellEntity> = {
    [cellKey(rx + 1, ry + 1)]: { kind: 'brazier' },
    [cellKey(rx + 1, ry + rh - 2)]: { kind: 'brazier' },
    [cellKey(rx + 4, midY)]: {
      kind: 'note',
      noteText: 'Welcome to your custom dungeon! Carve rooms with [R], paint corridors with [L], and stock foes from the left palette.',
    },
  };

  return {
    id: `custom_floor_${depth}`,
    depth,
    name: depth === 0 ? 'Surface Approach' : `Floor ${depth}`,
    sectorName: depth === 0 ? 'Surface Approach' : `Floor ${depth}`,
    width,
    height,
    tileset: depth === 0 ? 'wilderness_forest' : 'stone_crypt',
    openSky: depth === 0,
    hideStairsUp: false,
    tiles,
    entities,
  };
}

export function createNewDungeonDocument(): EditorDungeonDocument {
  return {
    schemaVersion: 1,
    id: 'custom_crypt',
    name: 'Untitled Crypt',
    subtitle: 'Handcrafted B/X Dungeon Module',
    difficulty: 2,
    horizontalMegadungeon: false,
    floors: [createStarterFloor(1, 32, 22)],
  };
}

export function resizeFloorDraft(
  floor: EditorFloorDraft,
  newW: number,
  newH: number
): EditorFloorDraft {
  const w = Math.max(12, Math.min(64, Math.round(newW)));
  const h = Math.max(10, Math.min(48, Math.round(newH)));
  const tiles: BaseTileGlyph[][] = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x): BaseTileGlyph => floor.tiles[y]?.[x] ?? ' ')
  );
  const entities: Record<string, EditorCellEntity> = {};
  for (const [k, ent] of Object.entries(floor.entities)) {
    const { x, y } = parseCellKey(k);
    if (x >= 0 && x < w && y >= 0 && y < h) {
      entities[k] = { ...ent };
    }
  }
  return { ...floor, width: w, height: h, tiles, entities };
}
