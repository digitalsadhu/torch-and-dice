import type { FloorBlueprint } from '../campaigns/borderlands/blueprints';
import type { HeroClass, MonsterKind, SpellId } from '../engine/types';
import type { RolledLootSpec, TreasureTypeCode } from '../core/treasureTables';
import { compileDraftToFloorBlueprint } from './editorSerializer';
import { cellKey, EditorCellEntity, EditorDungeonDocument, slugifyId } from './editorTypes';

export const PLAYTEST_STORAGE_KEY = 'torch_and_dice_editor_playtest_v1';
export const TEST_PARTY_STORAGE_KEY = 'torch_and_dice_editor_test_party_v1';

export type TestGearTier = 'standard' | 'plus1' | 'plus2' | 'plus3';

export interface TestPartyHeroConfig {
  name: string;
  heroClass: HeroClass;
  level: number;
}

export interface TestPotionEntry {
  itemId: string;
  count: number;
}

export interface TestPartyConfig {
  heroes: TestPartyHeroConfig[];
  gearTier: TestGearTier;
  includeTorchbearer: boolean;
  includePorter: boolean;
  includeWarhound: boolean;
  forgivingMode: boolean;
  /** Starting floor depth, or `'active'` to start on whichever floor is currently open in the editor. */
  startFloorMode: 'active' | number;
  torches: number;
  rations: number;
  healPotions: number;
  extraPotions?: TestPotionEntry[];
  oilFlasks: number;
  holyWater: number;
  allFieldGear: boolean;
}

export interface PlaytestBossSpec {
  bossId: string;
  monsterKind: MonsterKind;
  name?: string;
  hp?: number;
  sleepChancePct?: number;
}

export interface PlaytestMonsterOverride {
  x: number;
  y: number;
  sleepChancePct: number;
}

export interface PlaytestChestOverride {
  x: number;
  y: number;
  isHoard?: boolean;
  size?: 1 | 2;
  hoardName?: string;
  treasureType?: TreasureTypeCode;
  hoardBreakdown?: string;
  gold?: number;
  locked?: boolean;
  trap?: 'none' | 'poison_needle' | 'gas_blister' | 'spring_dart';
  itemMode?: EditorCellEntity['chestItemMode'];
  spellId?: SpellId;
  namedItemId?: string;
  extraItems?: RolledLootSpec[];
}

export interface PlaytestFloorBundle {
  depth: number;
  name: string;
  blueprint: FloorBlueprint;
  bossSpecs: PlaytestBossSpec[];
  monsterOverrides?: PlaytestMonsterOverride[];
  chestOverrides: PlaytestChestOverride[];
  wanderingMonsters?: Array<{ kind: MonsterKind; count: number }>;
  disableWandering?: boolean;
}

export interface EditorPlaytestPayload {
  schemaVersion: 1;
  createdAt: number;
  dungeonId: string;
  dungeonName: string;
  subtitle: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  horizontalMegadungeon: boolean;
  startDepth: number;
  floors: PlaytestFloorBundle[];
  testParty: TestPartyConfig;
}

export function createDefaultTestParty(): TestPartyConfig {
  return {
    heroes: [
      { name: 'Garen', heroClass: 'fighter', level: 3 },
      { name: 'Elara', heroClass: 'cleric', level: 3 },
      { name: 'Sly', heroClass: 'thief', level: 3 },
      { name: 'Mirella', heroClass: 'magic-user', level: 3 },
    ],
    gearTier: 'plus1',
    includeTorchbearer: true,
    includePorter: false,
    includeWarhound: false,
    forgivingMode: true,
    startFloorMode: 'active',
    torches: 4,
    rations: 6,
    healPotions: 3,
    extraPotions: [
      { itemId: 'becmi_potion_invisibility', count: 2 },
      { itemId: 'becmi_potion_fire_resistance', count: 1 },
    ],
    oilFlasks: 2,
    holyWater: 1,
    allFieldGear: true,
  };
}

export function createPresetTestParty(
  preset: 'lv1_classic' | 'lv5_delvers' | 'lv9_dragonslayers' | 'lv14_archheroes'
): TestPartyConfig {
  const base = createDefaultTestParty();
  if (preset === 'lv1_classic') {
    return {
      ...base,
      heroes: [
        { name: 'Garen', heroClass: 'fighter', level: 1 },
        { name: 'Elara', heroClass: 'cleric', level: 1 },
        { name: 'Sly', heroClass: 'thief', level: 1 },
        { name: 'Mirella', heroClass: 'magic-user', level: 1 },
      ],
      gearTier: 'standard',
      healPotions: 2,
      oilFlasks: 2,
      holyWater: 1,
    };
  }
  if (preset === 'lv5_delvers') {
    return {
      ...base,
      heroes: [
        { name: 'Garen', heroClass: 'fighter', level: 5 },
        { name: 'Elara', heroClass: 'cleric', level: 5 },
        { name: 'Sly', heroClass: 'thief', level: 5 },
        { name: 'Mirella', heroClass: 'magic-user', level: 5 },
      ],
      gearTier: 'plus1',
      healPotions: 4,
      oilFlasks: 4,
      holyWater: 2,
    };
  }
  if (preset === 'lv9_dragonslayers') {
    return {
      ...base,
      heroes: [
        { name: 'Roland', heroClass: 'fighter', level: 9 },
        { name: 'Thorin', heroClass: 'dwarf', level: 9 },
        { name: 'Elara', heroClass: 'cleric', level: 9 },
        { name: 'Mirella', heroClass: 'magic-user', level: 9 },
      ],
      gearTier: 'plus2',
      includePorter: true,
      healPotions: 4,
      extraPotions: [
        { itemId: 'becmi_potion_invisibility', count: 4 },
        { itemId: 'becmi_potion_fire_resistance', count: 2 },
        { itemId: 'becmi_potion_extra_healing', count: 2 },
      ],
      oilFlasks: 2,
      holyWater: 2,
    };
  }
  return {
    ...base,
    heroes: [
      { name: 'Roland', heroClass: 'fighter', level: 14 },
      { name: 'Elara', heroClass: 'cleric', level: 14 },
      { name: 'Aelindra', heroClass: 'elf', level: 14 },
      { name: 'Archmage Vael', heroClass: 'magic-user', level: 14 },
    ],
    gearTier: 'plus3',
    includePorter: true,
    healPotions: 6,
    extraPotions: [
      { itemId: 'becmi_potion_invisibility', count: 4 },
      { itemId: 'becmi_potion_fire_resistance', count: 2 },
      { itemId: 'becmi_potion_speed', count: 2 },
      { itemId: 'becmi_potion_invulnerability', count: 1 },
    ],
    oilFlasks: 2,
    holyWater: 2,
  };
}

/**
 * Compile an `EditorDungeonDocument` + `TestPartyConfig` into a self-contained
 * `EditorPlaytestPayload` ready to save into `localStorage` and launch in the game engine!
 */
export function buildPlaytestPayload(
  doc: EditorDungeonDocument,
  activeFloorDepth: number,
  testParty: TestPartyConfig
): EditorPlaytestPayload {
  const dungeonId = `playtest_${slugifyId(doc.id || doc.name, 'custom')}`;
  const floors: PlaytestFloorBundle[] = doc.floors.map((floor) => {
    const bp = compileDraftToFloorBlueprint(dungeonId, floor);
    // Collect ordered boss specs matching top-to-bottom, left-to-right `X` glyphs,
    // per-monster sleep chance overrides, and any custom chest overrides placed in the editor
    const bossSpecs: PlaytestBossSpec[] = [];
    const bossIds: string[] = [];
    const monsterOverrides: PlaytestMonsterOverride[] = [];
    const chestOverrides: PlaytestChestOverride[] = [];
    for (let y = 0; y < floor.height; y++) {
      for (let x = 0; x < floor.width; x++) {
        const ent = floor.entities[cellKey(x, y)];
        if (ent?.kind === 'boss') {
          const idx = bossSpecs.length;
          const bossId =
            ent.bossId?.trim() || `${dungeonId}_f${floor.depth}_boss_${idx + 1}`;
          bossSpecs.push({
            bossId,
            monsterKind: ent.monsterKind ?? 'wight',
            name: ent.bossName?.trim() || undefined,
            hp: typeof ent.bossHp === 'number' && ent.bossHp > 0 ? Math.round(ent.bossHp) : undefined,
            sleepChancePct:
              typeof ent.sleepChancePct === 'number' && ent.sleepChancePct > 0
                ? Math.min(100, Math.round(ent.sleepChancePct))
                : undefined,
          });
          bossIds.push(bossId);
        } else if (ent?.kind === 'monster') {
          if (typeof ent.sleepChancePct === 'number' && ent.sleepChancePct > 0) {
            monsterOverrides.push({
              x,
              y,
              sleepChancePct: Math.min(100, Math.round(ent.sleepChancePct)),
            });
          }
        } else if (
          ent &&
          (ent.kind === 'chest' ||
            ent.kind === 'chest_locked' ||
            ent.kind === 'chest_relic' ||
            ent.kind === 'treasure_hoard')
        ) {
          const isHoard = ent.kind === 'treasure_hoard';
          const hasOverride =
            isHoard ||
            ent.chestGold !== undefined ||
            ent.chestLocked !== undefined ||
            ent.chestTrap !== undefined ||
            (ent.chestItemMode && ent.chestItemMode !== 'default') ||
            Boolean(ent.relicItemId?.trim());
          if (hasOverride) {
            chestOverrides.push({
              x,
              y,
              isHoard: isHoard || undefined,
              size: isHoard ? 2 : 1,
              hoardName: ent.hoardName?.trim() || undefined,
              treasureType: ent.treasureType,
              hoardBreakdown: ent.hoardBreakdown,
              gold: ent.chestGold ?? (isHoard ? 15000 : undefined),
              locked: isHoard ? false : ent.chestLocked,
              trap: isHoard ? 'none' : ent.chestTrap,
              itemMode: isHoard
                ? 'none'
                : (ent.chestItemMode ?? (ent.relicItemId?.trim() ? 'named_item' : 'default')),
              spellId: ent.chestSpellId,
              namedItemId: ent.relicItemId?.trim() || undefined,
              extraItems: isHoard ? (ent.hoardItems ?? []) : undefined,
            });
          }
        }
      }
    }
    if (bossIds.length > 0) {
      bp.defaultBossId = bossIds[0];
      bp.extraBossIds = bossIds.length > 1 ? bossIds.slice(1) : undefined;
    }
    return {
      depth: floor.depth,
      name: floor.name,
      blueprint: bp,
      bossSpecs,
      monsterOverrides: monsterOverrides.length > 0 ? monsterOverrides : undefined,
      chestOverrides,
      wanderingMonsters:
        floor.wanderingMonsters && floor.wanderingMonsters.length > 0
          ? floor.wanderingMonsters
          : undefined,
      disableWandering: floor.disableWandering || undefined,
    };
  });

  const startDepth =
    testParty.startFloorMode === 'active'
      ? activeFloorDepth
      : floors.some((f) => f.depth === testParty.startFloorMode)
        ? testParty.startFloorMode
        : (floors[0]?.depth ?? 1);

  return {
    schemaVersion: 1,
    createdAt: Date.now(),
    dungeonId,
    dungeonName: doc.name.trim() || 'Untitled Playtest Dungeon',
    subtitle: doc.subtitle.trim() || 'Custom Editor Playtest',
    difficulty: doc.difficulty,
    horizontalMegadungeon: doc.horizontalMegadungeon,
    startDepth,
    floors,
    testParty,
  };
}

export function savePlaytestPayload(payload: EditorPlaytestPayload): void {
  localStorage.setItem(PLAYTEST_STORAGE_KEY, JSON.stringify(payload));
}

export function loadPlaytestPayload(): EditorPlaytestPayload | null {
  try {
    const raw = localStorage.getItem(PLAYTEST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EditorPlaytestPayload;
    if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.floors) || parsed.floors.length === 0) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveTestPartyConfig(cfg: TestPartyConfig): void {
  try {
    localStorage.setItem(TEST_PARTY_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage quota
  }
}

export function loadTestPartyConfig(): TestPartyConfig {
  try {
    const raw = localStorage.getItem(TEST_PARTY_STORAGE_KEY);
    if (!raw) return createDefaultTestParty();
    const parsed = JSON.parse(raw) as Partial<TestPartyConfig>;
    const def = createDefaultTestParty();
    if (!Array.isArray(parsed.heroes) || parsed.heroes.length === 0) return def;
    return {
      ...def,
      ...parsed,
      heroes: parsed.heroes.slice(0, 4).map((h, i) => ({
        name: String(h.name || `Hero ${i + 1}`),
        heroClass: h.heroClass || 'fighter',
        level: Math.max(1, Math.min(18, Number(h.level) || 1)),
      })),
    };
  } catch {
    return createDefaultTestParty();
  }
}
