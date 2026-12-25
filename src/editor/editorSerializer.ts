import type { FloorBlueprint, BlueprintAlcoveSpec, BlueprintPortalSpec } from '../campaigns/borderlands/blueprints';
import type { MonsterKind, TilesetId } from '../engine/types';
import { MONSTER_TEMPLATES } from '../engine/bxRules';
import {
  BaseTileGlyph,
  cellKey,
  EditorCellEntity,
  EditorDungeonDocument,
  EditorFloorDraft,
  slugifyId,
} from './editorTypes';

/**
 * Guaranteed-safe ASCII glyphs for `customMonsters` that NEVER collide with
 * reserved terrain, door, trap, chest, or prop glyphs in `compileBlueprintFloor`.
 */
const SAFE_MONSTER_GLYPHS = [
  'a', 'c', 'd', 'e', 'g', 'h', 'i', 'j', 'l', 'm', 'n', 'o', 'p', 'q',
  'r', 's', 't', 'v', 'y', 'z', 'D', 'J', 'M', 'U', 'W', 'Z',
];

const ENTITY_TO_GLYPH: Partial<Record<EditorCellEntity['kind'], string>> = {
  brazier: 'B',
  chest: 'C',
  chest_locked: 'K',
  chest_relic: '*',
  treasure_hoard: 'C',
  trap_pit: 'T',
  trap_poison: 'P',
  trap_gas: 'A',
  oil_barrel: 'O',
  note: 'N',
  shrine: 'F',
  lever: 'V',
  key_cache: 'k',
  alcove: '§',
  portal: '&',
  boss: 'X',
};

const VALID_BASE_TILES = new Set<string>([
  ' ', '#', '.', '+', 'L', 'S', 'G', 'R', 'w', '~', '=', '%', '<', '>',
]);

const VALID_TILESETS = new Set<TilesetId>([
  'stone_crypt',
  'cavern_rock',
  'wilderness_forest',
  'desert_sandstone',
  'marble_palace',
  'urban_street',
  'eldritch_iron',
]);

/** Compile a single `EditorFloorDraft` into an engine-native `FloorBlueprint` object! */
export function compileDraftToFloorBlueprint(
  dungeonId: string,
  floor: EditorFloorDraft
): FloorBlueprint {
  const customMonsters: Record<string, MonsterKind> = {};
  const kindToGlyph = new Map<MonsterKind, string>();

  const getMonsterGlyph = (kind: MonsterKind): string => {
    const existing = kindToGlyph.get(kind);
    if (existing) return existing;
    const next = SAFE_MONSTER_GLYPHS[kindToGlyph.size] ?? 'g';
    kindToGlyph.set(kind, next);
    customMonsters[next] = kind;
    return next;
  };

  const notes: string[] = [];
  const alcoves: BlueprintAlcoveSpec[] = [];
  const portals: BlueprintPortalSpec[] = [];
  const bossIds: string[] = [];
  const relicIds: string[] = [];

  const rows: string[] = [];
  // Scan strictly top-to-bottom, left-to-right to match `compileBlueprintFloor` order 1:1!
  for (let y = 0; y < floor.height; y++) {
    let line = '';
    for (let x = 0; x < floor.width; x++) {
      const base = floor.tiles[y]?.[x] ?? ' ';
      const ent = floor.entities[cellKey(x, y)];
      if (!ent) {
        line += base;
        continue;
      }
      if (ent.kind === 'monster') {
        const mk = ent.monsterKind ?? 'goblin';
        line += getMonsterGlyph(mk);
        continue;
      }
      const g = ENTITY_TO_GLYPH[ent.kind];
      if (!g) {
        line += base;
        continue;
      }
      line += g;
      if (ent.kind === 'note') {
        notes.push(ent.noteText?.trim() || 'Faded chalk markings along the damp stonework.');
      } else if (ent.kind === 'alcove') {
        alcoves.push({
          name: ent.alcoveName?.trim() || 'Burial Alcoves',
          count: ent.alcoveCount ?? 40,
          gold: ent.alcoveGold ?? 120,
          text: `Dusty funerary niches (${ent.alcoveCount ?? 40} alcoves) holding ancient bones and tarnished coins.`,
        });
      } else if (ent.kind === 'portal') {
        const pid = ent.portalId?.trim() || `${slugifyId(dungeonId)}_f${floor.depth}_p${portals.length + 1}`;
        const destDepth = typeof ent.targetDepth === 'number' ? ent.targetDepth : Math.max(0, floor.depth - 1);
        portals.push({
          id: pid,
          kind: ent.portalKind ?? 'passage',
          shortLabel: ent.portalShortLabel?.trim() || `→ FL ${destDepth}`,
          name: ent.portalName?.trim() || `Passage to Floor ${destDepth}`,
          lockState: ent.portalLockState && ent.portalLockState !== 'open' ? ent.portalLockState : undefined,
          lockNote: ent.portalLockNote?.trim() || undefined,
          linkedPortalId: ent.targetPortalId?.trim() || undefined,
          destinations: [
            {
              label: ent.portalName?.trim() || `Travel to Floor ${destDepth}`,
              targetDepth: destDepth,
              targetPortalId: ent.targetPortalId?.trim() || undefined,
            },
          ],
        });
      } else if (ent.kind === 'boss') {
        if (ent.bossId?.trim()) bossIds.push(ent.bossId.trim());
      } else if (ent.kind === 'chest_relic') {
        if (ent.relicItemId?.trim()) relicIds.push(ent.relicItemId.trim());
      }
    }
    rows.push(line);
  }

  const bpId = slugifyId(floor.id || `${dungeonId}_f${floor.depth}`);
  const bp: FloorBlueprint = {
    id: bpId,
    name: floor.name.trim() || `Floor ${floor.depth}`,
    sectorName: floor.sectorName?.trim() || undefined,
    tileset: floor.tileset,
    openSky: floor.openSky || undefined,
    hideStairsUp: floor.hideStairsUp || undefined,
    defaultBossId: bossIds[0],
    extraBossIds: bossIds.length > 1 ? bossIds.slice(1) : undefined,
    defaultRelicId: relicIds[0],
    extraRelicIds: relicIds.length > 1 ? relicIds.slice(1) : undefined,
    customMonsters: Object.keys(customMonsters).length > 0 ? customMonsters : undefined,
    notes: notes.length > 0 ? notes : undefined,
    alcoves: alcoves.length > 0 ? alcoves : undefined,
    portals: portals.length > 0 ? portals : undefined,
    rows,
  };
  return bp;
}

export interface ExportedDungeonJson {
  schemaVersion: 1;
  editorDraft: EditorDungeonDocument;
  blueprints: Record<string, FloorBlueprint>;
}

/** Serialize full editable draft + compiled `FloorBlueprint` record as pretty JSON. */
export function exportDungeonToJson(doc: EditorDungeonDocument): string {
  const blueprints: Record<string, FloorBlueprint> = {};
  for (const f of doc.floors) {
    const bp = compileDraftToFloorBlueprint(doc.id, f);
    blueprints[bp.id] = bp;
  }
  const payload: ExportedDungeonJson = {
    schemaVersion: 1,
    editorDraft: doc,
    blueprints,
  };
  return JSON.stringify(payload, null, 2);
}

/** Export a clean, copy-paste-ready TypeScript `FloorBlueprint` module file! */
export function exportDungeonToTypeScript(doc: EditorDungeonDocument): string {
  const constName = `${slugifyId(doc.id, 'custom_dungeon').toUpperCase()}_BLUEPRINTS`;
  const blueprints: Record<string, FloorBlueprint> = {};
  for (const f of doc.floors) {
    const bp = compileDraftToFloorBlueprint(doc.id, f);
    blueprints[bp.id] = bp;
  }
  return [
    `import type { FloorBlueprint } from '../blueprints';`,
    ``,
    `/**`,
    ` * ${doc.name} — ${doc.subtitle}`,
    ` * Exported from Torch & Dice Standalone Dungeon Editor`,
    ` */`,
    `export const ${constName}: Record<string, FloorBlueprint> = ${JSON.stringify(blueprints, null, 2)};`,
    ``,
  ].join('\n');
}

/** Parse and validate an imported `.json` file back into an `EditorDungeonDocument`. */
export function importDungeonFromJson(rawText: string): {
  doc?: EditorDungeonDocument;
  error?: string;
} {
  try {
    const parsed = JSON.parse(rawText) as Partial<ExportedDungeonJson & EditorDungeonDocument>;
    const candidate = parsed.editorDraft ?? (parsed as Partial<EditorDungeonDocument>);
    if (!candidate || !Array.isArray(candidate.floors) || candidate.floors.length === 0) {
      return { error: 'Invalid dungeon JSON: expected an "editorDraft.floors" or "floors" array.' };
    }

    const floors: EditorFloorDraft[] = candidate.floors.map((rawFloor, idx) => {
      const h = Math.max(10, Math.min(48, Number(rawFloor.height) || rawFloor.tiles?.length || 22));
      const w = Math.max(12, Math.min(64, Number(rawFloor.width) || rawFloor.tiles?.[0]?.length || 32));
      const tiles: BaseTileGlyph[][] = Array.from({ length: h }, (_, y) =>
        Array.from({ length: w }, (_, x): BaseTileGlyph => {
          const ch = rawFloor.tiles?.[y]?.[x];
          return typeof ch === 'string' && VALID_BASE_TILES.has(ch) ? (ch as BaseTileGlyph) : ' ';
        })
      );
      const entities: Record<string, EditorCellEntity> = {};
      if (rawFloor.entities && typeof rawFloor.entities === 'object') {
        for (const [k, v] of Object.entries(rawFloor.entities)) {
          if (!v || typeof v !== 'object' || typeof v.kind !== 'string') continue;
          if (v.kind === 'monster' && v.monsterKind && !MONSTER_TEMPLATES[v.monsterKind]) {
            entities[k] = { ...v, monsterKind: 'goblin' };
          } else {
            entities[k] = { ...v };
          }
        }
      }
      const tileset: TilesetId =
        rawFloor.tileset && VALID_TILESETS.has(rawFloor.tileset) ? rawFloor.tileset : 'stone_crypt';
      const wanderingMonsters = Array.isArray(rawFloor.wanderingMonsters)
        ? rawFloor.wanderingMonsters
            .filter((w) => w && typeof w.kind === 'string' && MONSTER_TEMPLATES[w.kind as MonsterKind])
            .map((w) => ({
              kind: w.kind as MonsterKind,
              count: Math.max(1, Math.min(8, Math.round(Number(w.count) || 1))),
            }))
        : undefined;
      return {
        id: String(rawFloor.id || `custom_floor_${idx + 1}`),
        depth: typeof rawFloor.depth === 'number' ? rawFloor.depth : idx + 1,
        name: String(rawFloor.name || `Floor ${idx + 1}`),
        sectorName: rawFloor.sectorName ? String(rawFloor.sectorName) : undefined,
        width: w,
        height: h,
        tileset,
        openSky: Boolean(rawFloor.openSky),
        hideStairsUp: Boolean(rawFloor.hideStairsUp),
        tiles,
        entities,
        wanderingMonsters,
        disableWandering: Boolean(rawFloor.disableWandering) || undefined,
      };
    });

    const diff = Number(candidate.difficulty);
    const difficulty = (diff >= 1 && diff <= 5 ? Math.round(diff) : 2) as 1 | 2 | 3 | 4 | 5;
    return {
      doc: {
        schemaVersion: 1,
        id: slugifyId(String(candidate.id || candidate.name || 'custom_dungeon')),
        name: String(candidate.name || 'Imported Dungeon'),
        subtitle: String(candidate.subtitle || 'Custom B/X Dungeon'),
        difficulty,
        horizontalMegadungeon: Boolean(candidate.horizontalMegadungeon),
        floors,
      },
    };
  } catch (err) {
    return { error: `JSON parse failed: ${err instanceof Error ? err.message : String(err)}` };
  }
}
