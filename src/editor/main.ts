import './editor.css';
import { registerAllCampaigns } from '../campaigns';
import { getActiveNamedItems } from '../engine/campaignPack';
import {
  BECMI_TREASURE_TYPES,
  rollBecmiTreasure,
  RolledLootSpec,
  TREASURE_TYPE_ORDER,
  TreasureTypeCode,
} from '../core/treasureTables';
import { CLASS_META, MONSTER_TEMPLATES, SPELLS } from '../engine/bxRules';
import type { HeroClass, MonsterKind, PortalEntity, SpellId, TilesetId } from '../engine/types';
import { getSpriteAtlas, SpriteKey } from '../render/sprites';
import { EditorCanvas } from './editorCanvas';
import {
  exportDungeonToJson,
  exportDungeonToTypeScript,
  importDungeonFromJson,
} from './editorSerializer';
import {
  BaseTileGlyph,
  cellKey,
  createNewDungeonDocument,
  createStarterFloor,
  EditorBrush,
  EditorCellEntity,
  EditorDungeonDocument,
  EditorFloorDraft,
  EditorTool,
  resizeFloorDraft,
  slugifyId,
} from './editorTypes';
import { validateDungeonDocument } from './editorValidator';
import {
  buildPlaytestPayload,
  createPresetTestParty,
  loadTestPartyConfig,
  savePlaytestPayload,
  saveTestPartyConfig,
  TestGearTier,
  TestPartyConfig,
} from './playtestBridge';

const DRAFT_STORAGE_KEY = 'torch_and_dice_editor_draft_v1';

function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const STRUCTURE_BRUSHES: Array<{ glyph: BaseTileGlyph; label: string; sprite?: SpriteKey }> = [
  { glyph: '.', label: 'Floor', sprite: 'floor_0' },
  { glyph: '#', label: 'Wall', sprite: 'wall' },
  { glyph: ' ', label: 'Void' },
  { glyph: '+', label: 'Door', sprite: 'door_closed' },
  { glyph: 'L', label: 'Locked', sprite: 'door_locked' },
  { glyph: 'S', label: 'Secret' },
  { glyph: 'G', label: 'Gate', sprite: 'gate_closed' },
  { glyph: 'R', label: 'Rubble', sprite: 'rubble_wall' },
  { glyph: 'w', label: 'Water' },
  { glyph: '~', label: 'Chasm', sprite: 'chasm' },
  { glyph: '=', label: 'Bridge', sprite: 'bridge_closed' },
  { glyph: '%', label: 'Acid', sprite: 'acid' },
  { glyph: '<', label: 'Stairs Up', sprite: 'stairs_up' },
  { glyph: '>', label: 'Stairs Dn', sprite: 'stairs_down' },
];

const PROP_BRUSHES: Array<{ entity: EditorCellEntity; label: string; sprite: SpriteKey }> = [
  { entity: { kind: 'brazier' }, label: 'Brazier', sprite: 'brazier_0' },
  { entity: { kind: 'chest' }, label: 'Chest', sprite: 'chest_closed' },
  { entity: { kind: 'chest_locked' }, label: 'Vault Chest', sprite: 'chest_locked' },
  { entity: { kind: 'chest_relic', relicItemId: '' }, label: 'Relic Chest', sprite: 'chest_locked' },
  {
    entity: {
      kind: 'treasure_hoard',
      hoardName: "Dragon's Treasure Hoard",
      treasureType: 'H',
      chestGold: 35000,
      hoardItems: [],
    },
    label: 'Hoard 2×2',
    sprite: 'hoard_pile',
  },
  { entity: { kind: 'trap_pit' }, label: 'Pit Trap', sprite: 'trap_detected' },
  { entity: { kind: 'trap_poison' }, label: 'Poison Trap', sprite: 'trap_detected' },
  { entity: { kind: 'trap_gas' }, label: 'Gas Trap', sprite: 'trap_detected' },
  { entity: { kind: 'oil_barrel' }, label: 'Oil Barrel', sprite: 'prop_oil_barrel' },
  { entity: { kind: 'note', noteText: '' }, label: 'Clue Note', sprite: 'prop_note' },
  { entity: { kind: 'shrine' }, label: 'Shrine', sprite: 'prop_shrine' },
  { entity: { kind: 'lever' }, label: 'Lever', sprite: 'prop_lever_off' },
  { entity: { kind: 'key_cache' }, label: 'Key Cache', sprite: 'prop_key_cache' },
  { entity: { kind: 'alcove', alcoveName: 'Burial Alcoves', alcoveCount: 40, alcoveGold: 120 }, label: 'Alcoves', sprite: 'prop_alcove' },
  { entity: { kind: 'portal' }, label: 'Portal', sprite: 'portal_arcane' },
  { entity: { kind: 'boss', monsterKind: 'wight', bossId: '' }, label: 'Boss [X]', sprite: 'wight' },
];

const TILESET_OPTIONS: Array<{ id: TilesetId; label: string }> = [
  { id: 'stone_crypt', label: 'Stone Crypt' },
  { id: 'cavern_rock', label: 'Cavern Rock' },
  { id: 'wilderness_forest', label: 'Wilderness Moor' },
  { id: 'desert_sandstone', label: 'Desert Sandstone' },
  { id: 'marble_palace', label: 'Marble Palace' },
  { id: 'urban_street', label: 'Urban Street' },
  { id: 'eldritch_iron', label: 'Eldritch Iron' },
];

const HERO_CLASS_OPTIONS: HeroClass[] = [
  'fighter',
  'cleric',
  'thief',
  'magic-user',
  'dwarf',
  'elf',
  'halfling',
];

class StandaloneDungeonEditor {
  private doc: EditorDungeonDocument;
  private testParty: TestPartyConfig;
  private activeFloorIdx = 0;
  private tool: EditorTool = 'room';
  private brush: EditorBrush = { mode: 'tile', glyph: '.', label: 'Floor' };
  private selectedCell: { x: number; y: number } | null = null;
  private hoverCell: { x: number; y: number } | null = null;
  private showGrid = true;
  private monsterSearch = '';

  private undoStack: string[] = [];
  private redoStack: string[] = [];
  private spriteUrlCache = new Map<SpriteKey, string>();

  private topbarEl = document.getElementById('editor-topbar')!;
  private paletteEl = document.getElementById('editor-palette')!;
  private inspectorEl = document.getElementById('editor-inspector')!;
  private floorbarEl = document.getElementById('editor-floors')!;
  private hudEl = document.getElementById('editor-hud')!;
  private toastEl = document.getElementById('editor-toast')!;
  private importInputEl = document.getElementById('editor-import-input') as HTMLInputElement;
  private toastTimer: number | null = null;

  private canvasView: EditorCanvas;

  constructor() {
    registerAllCampaigns();
    this.doc = this.loadAutosave() ?? createNewDungeonDocument();
    this.testParty = loadTestPartyConfig();
    const canvasEl = document.getElementById('editor-canvas') as HTMLCanvasElement;
    this.canvasView = new EditorCanvas(canvasEl, {
      getFloor: () => this.getActiveFloor(),
      getTool: () => this.tool,
      getBrush: () => this.brush,
      getSelectedCell: () => this.selectedCell,
      getUnreachableKeys: () =>
        validateDungeonDocument(this.doc).statsByDepth.get(this.getActiveFloor().depth)?.unreachableKeys ?? new Set(),
      getShowGrid: () => this.showGrid,
      onBeforeMutate: () => this.pushUndo(),
      onMutated: () => {
        this.saveAutosave();
        this.renderInspector();
        this.renderTopbar();
      },
      onSelectCell: (cell) => {
        this.selectedCell = cell;
        this.renderInspector();
      },
      onPickBrush: (b) => {
        this.brush = b;
        this.tool = 'brush';
        this.showToast(`Picked ${b.label}`);
        this.renderPalette();
        this.renderHud();
      },
      onHoverCell: (cell) => {
        this.hoverCell = cell;
        this.renderHud();
      },
    });

    this.bindGlobalEvents();
    this.renderAll();
  }

  private getActiveFloor(): EditorFloorDraft {
    return this.doc.floors[this.activeFloorIdx] ?? this.doc.floors[0];
  }

  private getSpriteDataUrl(key: SpriteKey): string {
    const cached = this.spriteUrlCache.get(key);
    if (cached) return cached;
    const atlas = getSpriteAtlas();
    const canvas = atlas.canvases[key];
    const url = canvas ? canvas.toDataURL() : '';
    this.spriteUrlCache.set(key, url);
    return url;
  }

  private loadAutosave(): EditorDungeonDocument | null {
    try {
      const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (!raw) return null;
      const res = importDungeonFromJson(raw);
      return res.doc ?? null;
    } catch {
      return null;
    }
  }

  private saveAutosave(): void {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(this.doc));
    } catch {
      // ignore storage quota
    }
  }

  private pushUndo(): void {
    this.undoStack.push(JSON.stringify(this.doc));
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack = [];
  }

  private undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.redoStack.push(JSON.stringify(this.doc));
    this.doc = JSON.parse(prev) as EditorDungeonDocument;
    this.activeFloorIdx = Math.min(this.activeFloorIdx, this.doc.floors.length - 1);
    this.saveAutosave();
    this.renderAll();
    this.showToast('Undo');
  }

  private redo(): void {
    const next = this.redoStack.pop();
    if (!next) return;
    this.undoStack.push(JSON.stringify(this.doc));
    this.doc = JSON.parse(next) as EditorDungeonDocument;
    this.activeFloorIdx = Math.min(this.activeFloorIdx, this.doc.floors.length - 1);
    this.saveAutosave();
    this.renderAll();
    this.showToast('Redo');
  }

  private showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.hidden = false;
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toastEl.hidden = true;
    }, 2400);
  }

  private downloadFile(filename: string, content: string, mime: string): void {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  private launchPlaytest(): void {
    if (this.testParty.heroes.length === 0) {
      this.showToast('Add at least 1 hero to your Test Party first!');
      return;
    }
    const activeFloor = this.getActiveFloor();
    const payload = buildPlaytestPayload(this.doc, activeFloor.depth, this.testParty);
    savePlaytestPayload(payload);
    saveTestPartyConfig(this.testParty);
    const url = new URL('./index.html', window.location.href);
    url.searchParams.set('playtest', '1');
    url.searchParams.set('t', String(Date.now()));
    const win = window.open(url.toString(), 'torch_and_dice_playtest');
    if (win) {
      win.focus();
      this.showToast(`Launched Playtest on Floor ${payload.startDepth}!`);
    } else {
      window.location.href = url.toString();
    }
  }

  private bindGlobalEvents(): void {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      const inInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        this.redo();
        return;
      }
      if (inInput) return;

      const keyMap: Record<string, EditorTool> = {
        b: 'brush',
        r: 'room',
        l: 'corridor',
        g: 'fill',
        e: 'erase',
        i: 'eyedropper',
        v: 'select',
      };
      const mapped = keyMap[e.key.toLowerCase()];
      if (mapped) {
        this.tool = mapped;
        this.renderPalette();
        this.renderHud();
      }
    });

    this.importInputEl.addEventListener('change', async () => {
      const file = this.importInputEl.files?.[0];
      this.importInputEl.value = '';
      if (!file) return;
      const text = await file.text();
      const res = importDungeonFromJson(text);
      if (res.error || !res.doc) {
        this.showToast(res.error ?? 'Failed to import JSON');
        return;
      }
      this.pushUndo();
      this.doc = res.doc;
      this.activeFloorIdx = 0;
      this.selectedCell = null;
      this.saveAutosave();
      this.renderAll();
      this.canvasView.fitToView();
      this.showToast(`Imported "${res.doc.name}" (${res.doc.floors.length} floor${res.doc.floors.length === 1 ? '' : 's'})`);
    });

    document.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement)?.closest<HTMLElement>('[data-action]');
      if (!target) return;
      const act = target.dataset.action;

      switch (act) {
        case 'set-tool':
          this.tool = target.dataset.tool as EditorTool;
          this.renderPalette();
          this.renderHud();
          break;
        case 'pick-tile':
          this.brush = {
            mode: 'tile',
            glyph: (target.dataset.glyph ?? '.') as BaseTileGlyph,
            label: target.dataset.label ?? 'Tile',
          };
          if (this.tool === 'select' || this.tool === 'erase' || this.tool === 'eyedropper') {
            this.tool = 'brush';
          }
          this.renderPalette();
          this.renderHud();
          break;
        case 'pick-prop': {
          const idx = Number(target.dataset.idx);
          const item = PROP_BRUSHES[idx];
          if (item) {
            this.brush = { mode: 'entity', entity: { ...item.entity }, label: item.label };
            this.tool = 'brush';
            this.renderPalette();
            this.renderHud();
          }
          break;
        }
        case 'pick-monster': {
          const mk = target.dataset.kind as MonsterKind;
          const tpl = MONSTER_TEMPLATES[mk];
          if (tpl) {
            this.brush = {
              mode: 'entity',
              entity: { kind: 'monster', monsterKind: mk },
              label: tpl.name,
            };
            this.tool = 'brush';
            this.renderPalette();
            this.renderHud();
          }
          break;
        }
        case 'undo':
          this.undo();
          break;
        case 'redo':
          this.redo();
          break;
        case 'toggle-grid':
          this.showGrid = !this.showGrid;
          this.renderTopbar();
          this.canvasView.render();
          break;
        case 'zoom-in':
          this.canvasView.adjustZoom(1.18);
          this.renderHud();
          break;
        case 'zoom-out':
          this.canvasView.adjustZoom(0.84);
          this.renderHud();
          break;
        case 'fit-view':
          this.canvasView.fitToView();
          this.renderHud();
          break;
        case 'new-dungeon':
          if (confirm('Start a brand new dungeon? Unexported changes in this draft will be replaced (Undo still works).')) {
            this.pushUndo();
            this.doc = createNewDungeonDocument();
            this.activeFloorIdx = 0;
            this.selectedCell = null;
            this.saveAutosave();
            this.renderAll();
            this.canvasView.fitToView();
            this.showToast('Created new dungeon draft');
          }
          break;
        case 'import-json':
          this.importInputEl.click();
          break;
        case 'export-json': {
          const json = exportDungeonToJson(this.doc);
          const slug = slugifyId(this.doc.name || this.doc.id);
          this.downloadFile(`${slug}.torchdungeon.json`, json, 'application/json');
          this.showToast(`Exported ${slug}.torchdungeon.json`);
          break;
        }
        case 'export-ts': {
          const ts = exportDungeonToTypeScript(this.doc);
          const slug = slugifyId(this.doc.name || this.doc.id);
          this.downloadFile(`${slug}_blueprints.ts`, ts, 'text/typescript');
          this.showToast(`Exported ${slug}_blueprints.ts`);
          break;
        }
        case 'copy-ts': {
          const ts = exportDungeonToTypeScript(this.doc);
          navigator.clipboard?.writeText(ts).then(
            () => this.showToast('Copied FloorBlueprint TypeScript to clipboard!'),
            () => this.showToast('Clipboard blocked — use Export TS instead')
          );
          break;
        }
        case 'select-floor':
          this.activeFloorIdx = Number(target.dataset.idx) || 0;
          this.selectedCell = null;
          this.renderAll();
          this.canvasView.fitToView();
          break;
        case 'add-floor': {
          this.pushUndo();
          const maxDepth = this.doc.floors.reduce((m, f) => Math.max(m, f.depth), 0);
          const nextFloor = createStarterFloor(maxDepth + 1, 32, 22);
          nextFloor.id = `${slugifyId(this.doc.id)}_f${maxDepth + 1}`;
          this.doc.floors.push(nextFloor);
          this.activeFloorIdx = this.doc.floors.length - 1;
          this.selectedCell = null;
          this.saveAutosave();
          this.renderAll();
          this.canvasView.fitToView();
          this.showToast(`Added Floor ${nextFloor.depth}`);
          break;
        }
        case 'add-surface': {
          if (this.doc.floors.some((f) => f.depth === 0)) {
            this.activeFloorIdx = this.doc.floors.findIndex((f) => f.depth === 0);
            this.renderAll();
            return;
          }
          this.pushUndo();
          const surface = createStarterFloor(0, 36, 24);
          surface.id = `${slugifyId(this.doc.id)}_surface`;
          this.doc.floors.unshift(surface);
          this.activeFloorIdx = 0;
          this.selectedCell = null;
          this.saveAutosave();
          this.renderAll();
          this.canvasView.fitToView();
          this.showToast('Added Floor 0 Surface Approach');
          break;
        }
        case 'delete-floor':
          if (this.doc.floors.length <= 1) {
            this.showToast('A dungeon must have at least 1 floor');
            return;
          }
          this.pushUndo();
          this.doc.floors.splice(this.activeFloorIdx, 1);
          this.activeFloorIdx = Math.max(0, this.activeFloorIdx - 1);
          this.selectedCell = null;
          this.saveAutosave();
          this.renderAll();
          this.canvasView.fitToView();
          break;
        case 'resize-preset': {
          const w = Number(target.dataset.w);
          const h = Number(target.dataset.h);
          if (w && h) {
            this.pushUndo();
            this.doc.floors[this.activeFloorIdx] = resizeFloorDraft(this.getActiveFloor(), w, h);
            this.saveAutosave();
            this.renderAll();
            this.canvasView.fitToView();
            this.showToast(`Resized floor to ${w}×${h}`);
          }
          break;
        }
        case 'focus-issue': {
          const depth = Number(target.dataset.depth);
          const x = target.dataset.x !== undefined ? Number(target.dataset.x) : undefined;
          const y = target.dataset.y !== undefined ? Number(target.dataset.y) : undefined;
          const fIdx = this.doc.floors.findIndex((f) => f.depth === depth);
          if (fIdx !== -1 && fIdx !== this.activeFloorIdx) {
            this.activeFloorIdx = fIdx;
            this.renderAll();
          }
          if (x !== undefined && y !== undefined && !Number.isNaN(x) && !Number.isNaN(y)) {
            this.selectedCell = { x, y };
            this.canvasView.centerOnCell(x, y);
            this.renderInspector();
          }
          break;
        }
        case 'playtest':
          this.launchPlaytest();
          break;
        case 'tp-preset': {
          const preset = target.dataset.preset as
            | 'lv1_classic'
            | 'lv5_delvers'
            | 'lv9_dragonslayers'
            | 'lv14_archheroes';
          if (preset) {
            const startMode = this.testParty.startFloorMode;
            this.testParty = { ...createPresetTestParty(preset), startFloorMode: startMode };
            saveTestPartyConfig(this.testParty);
            this.renderInspector();
            this.showToast('Applied Test Party preset');
          }
          break;
        }
        case 'tp-add-hero':
          if (this.testParty.heroes.length < 4) {
            const avgLv =
              this.testParty.heroes.length > 0
                ? Math.round(
                    this.testParty.heroes.reduce((s, h) => s + h.level, 0) /
                      this.testParty.heroes.length
                  )
                : 3;
            const classes: HeroClass[] = ['fighter', 'cleric', 'thief', 'magic-user', 'dwarf', 'elf', 'halfling'];
            const nextCls =
              classes.find((c) => !this.testParty.heroes.some((h) => h.heroClass === c)) ?? 'fighter';
            this.testParty.heroes.push({
              name: CLASS_META[nextCls].label,
              heroClass: nextCls,
              level: avgLv,
            });
            saveTestPartyConfig(this.testParty);
            this.renderInspector();
          }
          break;
        case 'tp-remove-hero': {
          const idx = Number(target.dataset.idx);
          if (this.testParty.heroes.length > 1 && idx >= 0 && idx < this.testParty.heroes.length) {
            this.testParty.heroes.splice(idx, 1);
            saveTestPartyConfig(this.testParty);
            this.renderInspector();
          }
          break;
        }
        case 'tp-set-all-levels': {
          const lv = Math.max(1, Math.min(18, Number(target.dataset.lv) || 1));
          for (const h of this.testParty.heroes) h.level = lv;
          saveTestPartyConfig(this.testParty);
          this.renderInspector();
          break;
        }
        case 'tp-add-potion': {
          this.testParty.extraPotions ??= [];
          const candidates = [
            'becmi_potion_invisibility',
            'becmi_potion_fire_resistance',
            'becmi_potion_extra_healing',
            'becmi_potion_speed',
            'becmi_potion_giant_strength',
            'becmi_potion_heroism',
            'becmi_potion_invulnerability',
          ];
          const pick =
            candidates.find((id) => !this.testParty.extraPotions!.some((p) => p.itemId === id)) ??
            'becmi_potion_invisibility';
          this.testParty.extraPotions.push({ itemId: pick, count: 2 });
          saveTestPartyConfig(this.testParty);
          this.renderInspector();
          break;
        }
        case 'tp-remove-potion': {
          const pIdx = Number(target.dataset.idx);
          if (this.testParty.extraPotions && pIdx >= 0 && pIdx < this.testParty.extraPotions.length) {
            this.testParty.extraPotions.splice(pIdx, 1);
            saveTestPartyConfig(this.testParty);
            this.renderInspector();
          }
          break;
        }
        case 'add-wandering': {
          this.pushUndo();
          const f = this.getActiveFloor();
          f.wanderingMonsters ??= [];
          f.wanderingMonsters.push({ kind: 'goblin', count: 2 });
          this.saveAutosave();
          this.renderInspector();
          break;
        }
        case 'remove-wandering': {
          const wIdx = Number(target.dataset.idx);
          const f = this.getActiveFloor();
          if (f.wanderingMonsters && wIdx >= 0 && wIdx < f.wanderingMonsters.length) {
            this.pushUndo();
            f.wanderingMonsters.splice(wIdx, 1);
            this.saveAutosave();
            this.renderInspector();
          }
          break;
        }
        case 'roll-becmi-treasure': {
          if (!this.selectedCell) break;
          const ent = this.getActiveFloor().entities[cellKey(this.selectedCell.x, this.selectedCell.y)];
          if (!ent) break;
          const code: TreasureTypeCode = ent.treasureType ?? 'H';
          this.pushUndo();
          const rolled = rollBecmiTreasure(code, true);
          ent.treasureType = code;
          ent.chestGold = rolled.totalGoldValue;
          ent.hoardBreakdown = rolled.breakdown;
          if (ent.kind === 'treasure_hoard') {
            ent.hoardItems = rolled.items;
          } else {
            const first = rolled.items[0];
            if (!first) {
              ent.chestItemMode = 'none';
            } else {
              ent.chestItemMode = first.mode;
              ent.chestSpellId = first.spellId;
              ent.relicItemId = first.namedItemId;
            }
          }
          this.saveAutosave();
          this.renderInspector();
          this.canvasView.render();
          this.showToast(
            `Rolled Type ${code}: ${rolled.totalGoldValue.toLocaleString()} GP & ${rolled.items.length} item${rolled.items.length === 1 ? '' : 's'}!`
          );
          break;
        }
        case 'hoard-add-item': {
          if (!this.selectedCell) break;
          const ent = this.getActiveFloor().entities[cellKey(this.selectedCell.x, this.selectedCell.y)];
          if (!ent || ent.kind !== 'treasure_hoard') break;
          const mode = (target.dataset.mode ?? 'named_item') as RolledLootSpec['mode'];
          this.pushUndo();
          ent.hoardItems ??= [];
          if (mode === 'scroll') {
            ent.hoardItems.push({ mode: 'scroll', spellId: 'fireball' });
          } else if (mode === 'potion_heal' || mode === 'potion_antidote') {
            ent.hoardItems.push({ mode });
          } else {
            const firstNamedId = Object.keys(getActiveNamedItems())[0] ?? '';
            ent.hoardItems.push({ mode: 'named_item', namedItemId: firstNamedId });
          }
          this.saveAutosave();
          this.renderInspector();
          break;
        }
        case 'hoard-remove-item': {
          if (!this.selectedCell) break;
          const ent = this.getActiveFloor().entities[cellKey(this.selectedCell.x, this.selectedCell.y)];
          const idx = Number(target.dataset.idx);
          if (!ent || !ent.hoardItems || idx < 0 || idx >= ent.hoardItems.length) break;
          this.pushUndo();
          ent.hoardItems.splice(idx, 1);
          this.saveAutosave();
          this.renderInspector();
          break;
        }
        case 'delete-selected-entity':
          if (this.selectedCell) {
            const k = cellKey(this.selectedCell.x, this.selectedCell.y);
            if (this.getActiveFloor().entities[k]) {
              this.pushUndo();
              delete this.getActiveFloor().entities[k];
              this.saveAutosave();
              this.renderInspector();
              this.canvasView.render();
            }
          }
          break;
      }
    });

    document.addEventListener('input', (e) => {
      const el = e.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      const field = el.dataset.field;
      if (!field) return;

      if (field === 'monster-search') {
        this.monsterSearch = el.value;
        this.renderMonsterListOnly();
        return;
      }

      if (field.startsWith('tp-')) {
        const hIdx = Number(el.dataset.idx);
        if (field === 'tp-hero-name' && this.testParty.heroes[hIdx]) {
          this.testParty.heroes[hIdx].name = el.value;
        } else if (field === 'tp-hero-class' && this.testParty.heroes[hIdx]) {
          this.testParty.heroes[hIdx].heroClass = el.value as HeroClass;
          saveTestPartyConfig(this.testParty);
          this.renderInspector();
          return;
        } else if (field === 'tp-hero-level' && this.testParty.heroes[hIdx]) {
          this.testParty.heroes[hIdx].level = Math.max(1, Math.min(18, Number(el.value) || 1));
        } else if (field === 'tp-gear-tier') {
          this.testParty.gearTier = el.value as TestGearTier;
        } else if (field === 'tp-start-floor') {
          this.testParty.startFloorMode = el.value === 'active' ? 'active' : Number(el.value);
        } else if (field === 'tp-torchbearer') {
          this.testParty.includeTorchbearer = (el as HTMLInputElement).checked;
        } else if (field === 'tp-porter') {
          this.testParty.includePorter = (el as HTMLInputElement).checked;
        } else if (field === 'tp-warhound') {
          this.testParty.includeWarhound = (el as HTMLInputElement).checked;
        } else if (field === 'tp-forgiving') {
          this.testParty.forgivingMode = (el as HTMLInputElement).checked;
        } else if (field === 'tp-all-gear') {
          this.testParty.allFieldGear = (el as HTMLInputElement).checked;
        } else if (field === 'tp-potions') {
          this.testParty.healPotions = Math.max(0, Math.min(20, Number(el.value) || 0));
        } else if (field === 'tp-potion-id' && this.testParty.extraPotions?.[hIdx]) {
          this.testParty.extraPotions[hIdx].itemId = el.value;
        } else if (field === 'tp-potion-count' && this.testParty.extraPotions?.[hIdx]) {
          this.testParty.extraPotions[hIdx].count = Math.max(1, Math.min(10, Number(el.value) || 1));
        }
        saveTestPartyConfig(this.testParty);
        return;
      }

      const floor = this.getActiveFloor();
      if (field === 'dungeon-name') {
        this.doc.name = el.value;
        this.doc.id = slugifyId(el.value, 'custom_dungeon');
      } else if (field === 'dungeon-subtitle') {
        this.doc.subtitle = el.value;
      } else if (field === 'dungeon-difficulty') {
        this.doc.difficulty = Math.max(1, Math.min(5, Number(el.value) || 2)) as 1 | 2 | 3 | 4 | 5;
      } else if (field === 'dungeon-mega') {
        this.doc.horizontalMegadungeon = (el as HTMLInputElement).checked;
      } else if (field === 'floor-name') {
        floor.name = el.value;
        this.renderFloorbar();
      } else if (field === 'floor-id') {
        floor.id = slugifyId(el.value, `floor_${floor.depth}`);
      } else if (field === 'floor-tileset') {
        floor.tileset = el.value as TilesetId;
        this.canvasView.render();
      } else if (field === 'floor-opensky') {
        floor.openSky = (el as HTMLInputElement).checked;
      } else if (field === 'floor-hidestairs') {
        floor.hideStairsUp = (el as HTMLInputElement).checked;
      } else if (field === 'floor-disable-wandering') {
        floor.disableWandering = (el as HTMLInputElement).checked;
        this.saveAutosave();
        this.renderInspector();
        return;
      } else if (field === 'wandering-kind') {
        const wIdx = Number(el.dataset.idx);
        if (floor.wanderingMonsters?.[wIdx]) {
          floor.wanderingMonsters[wIdx].kind = el.value as MonsterKind;
        }
      } else if (field === 'wandering-count') {
        const wIdx = Number(el.dataset.idx);
        if (floor.wanderingMonsters?.[wIdx]) {
          floor.wanderingMonsters[wIdx].count = Math.max(1, Math.min(8, Number(el.value) || 1));
        }
      } else if (this.selectedCell) {
        const ent = floor.entities[cellKey(this.selectedCell.x, this.selectedCell.y)];
        if (ent) {
          if (field === 'ent-note') ent.noteText = el.value;
          else if (field === 'ent-boss-id') ent.bossId = el.value;
          else if (field === 'ent-boss-name') ent.bossName = el.value;
          else if (field === 'ent-boss-hp') {
            const v = Number(el.value);
            ent.bossHp = v > 0 ? Math.round(v) : undefined;
          } else if (field === 'ent-sleep-chance') {
            const v = Math.max(0, Math.min(100, Math.round(Number(el.value) || 0)));
            ent.sleepChancePct = v > 0 ? v : undefined;
            this.canvasView.render();
          } else if (field === 'ent-boss-kind' || field === 'ent-monster-kind') {
            ent.monsterKind = el.value as MonsterKind;
            this.canvasView.render();
          } else if (field === 'ent-chest-gold') {
            ent.chestGold = Math.max(0, Math.round(Number(el.value) || 0));
          } else if (field === 'ent-chest-locked') {
            ent.chestLocked = (el as HTMLInputElement).checked;
          } else if (field === 'ent-chest-trap') {
            ent.chestTrap = el.value as EditorCellEntity['chestTrap'];
          } else if (field === 'ent-chest-item-mode') {
            ent.chestItemMode = el.value as EditorCellEntity['chestItemMode'];
            if (ent.chestItemMode === 'scroll' && !ent.chestSpellId) ent.chestSpellId = 'fireball';
            this.saveAutosave();
            this.renderInspector();
            return;
          } else if (field === 'ent-chest-spell') {
            ent.chestSpellId = el.value as SpellId;
          } else if (field === 'ent-relic-id') ent.relicItemId = el.value;
          else if (field === 'ent-hoard-name') ent.hoardName = el.value;
          else if (field === 'ent-treasure-type') {
            ent.treasureType = el.value as TreasureTypeCode;
            this.saveAutosave();
            this.renderInspector();
            this.canvasView.render();
            return;
          } else if (field === 'ent-hoard-item-mode') {
            const idx = Number(el.dataset.idx);
            if (ent.hoardItems?.[idx]) {
              const nextMode = el.value as RolledLootSpec['mode'];
              ent.hoardItems[idx] = {
                mode: nextMode,
                spellId: nextMode === 'scroll' ? (ent.hoardItems[idx].spellId ?? 'fireball') : undefined,
                namedItemId:
                  nextMode === 'named_item'
                    ? (ent.hoardItems[idx].namedItemId ?? Object.keys(getActiveNamedItems())[0])
                    : undefined,
              };
              this.saveAutosave();
              this.renderInspector();
              return;
            }
          } else if (field === 'ent-hoard-item-named') {
            const idx = Number(el.dataset.idx);
            if (ent.hoardItems?.[idx]) ent.hoardItems[idx].namedItemId = el.value;
          } else if (field === 'ent-hoard-item-spell') {
            const idx = Number(el.dataset.idx);
            if (ent.hoardItems?.[idx]) ent.hoardItems[idx].spellId = el.value as SpellId;
          }
          else if (field === 'ent-alcove-name') ent.alcoveName = el.value;
          else if (field === 'ent-alcove-count') ent.alcoveCount = Math.max(1, Number(el.value) || 20);
          else if (field === 'ent-alcove-gold') ent.alcoveGold = Math.max(0, Number(el.value) || 0);
          else if (field === 'ent-portal-id') ent.portalId = el.value;
          else if (field === 'ent-portal-short') {
            ent.portalShortLabel = el.value;
            this.canvasView.render();
          } else if (field === 'ent-portal-name') ent.portalName = el.value;
          else if (field === 'ent-portal-kind') ent.portalKind = el.value as PortalEntity['kind'];
          else if (field === 'ent-portal-lock') ent.portalLockState = el.value as PortalEntity['lockState'];
          else if (field === 'ent-portal-locknote') ent.portalLockNote = el.value;
          else if (field === 'ent-portal-depth') ent.targetDepth = Number(el.value);
          else if (field === 'ent-portal-target-id') ent.targetPortalId = el.value;
        }
      }
      this.saveAutosave();
      this.renderTopbar();
    });
  }

  private renderAll(): void {
    this.renderTopbar();
    this.renderPalette();
    this.renderInspector();
    this.renderFloorbar();
    this.renderHud();
    this.canvasView.render();
  }

  private renderTopbar(): void {
    const val = validateDungeonDocument(this.doc);
    const errCount = val.issues.filter((i) => i.severity === 'error').length;
    const warnCount = val.issues.filter((i) => i.severity === 'warn').length;
    const badgeCls = errCount > 0 ? 'err' : warnCount > 0 ? 'warn' : 'ok';
    const badgeText =
      errCount > 0
        ? `${errCount} Error${errCount === 1 ? '' : 's'}`
        : warnCount > 0
          ? `${warnCount} Warning${warnCount === 1 ? '' : 's'}`
          : 'Valid ✓';

    this.topbarEl.innerHTML = `
      <span class="ed-brand">⚒ TORCH &amp; DICE · DUNGEON EDITOR</span>
      <input class="ed-input compact" data-field="dungeon-name" value="${esc(this.doc.name)}" title="Dungeon Name" />
      <span class="ed-badge ${badgeCls}">${badgeText}</span>
      <span class="ed-sep"></span>
      <button type="button" class="ed-btn" data-action="undo" ${this.undoStack.length === 0 ? 'disabled' : ''} title="Undo (Ctrl/Cmd+Z)">↶ Undo</button>
      <button type="button" class="ed-btn" data-action="redo" ${this.redoStack.length === 0 ? 'disabled' : ''} title="Redo (Ctrl/Cmd+Shift+Z)">↷ Redo</button>
      <button type="button" class="ed-btn ${this.showGrid ? 'active' : ''}" data-action="toggle-grid">Grid</button>
      <button type="button" class="ed-btn" data-action="zoom-out">−</button>
      <button type="button" class="ed-btn" data-action="fit-view">Fit</button>
      <button type="button" class="ed-btn" data-action="zoom-in">+</button>
      <span class="ed-spacer"></span>
      <button type="button" class="ed-btn play" data-action="playtest" title="Launch a live sandbox playtest of this dungeon with your Test Party (never overwrites real saves)">▶ Playtest</button>
      <span class="ed-sep"></span>
      <button type="button" class="ed-btn" data-action="new-dungeon">New</button>
      <button type="button" class="ed-btn" data-action="import-json">📂 Import JSON</button>
      <button type="button" class="ed-btn gold" data-action="export-json">💾 Export JSON</button>
      <button type="button" class="ed-btn" data-action="export-ts">⬇ Export TS</button>
      <button type="button" class="ed-btn" data-action="copy-ts">📋 Copy TS</button>
    `;
  }

  private renderPalette(): void {
    const tools: Array<{ id: EditorTool; label: string; tip: string }> = [
      { id: 'room', label: '[R] Room', tip: 'Drag rectangle to carve floor + auto-walls' },
      { id: 'corridor', label: '[L] Corridor', tip: 'Drag L-corridor + auto-walls' },
      { id: 'brush', label: '[B] Brush', tip: 'Paint active tile or entity' },
      { id: 'fill', label: '[G] Fill', tip: 'Flood-fill contiguous base tile' },
      { id: 'erase', label: '[E] Erase', tip: 'Remove entity or erase tile to void' },
      { id: 'eyedropper', label: '[I] Pick', tip: 'Sample tile or monster under cursor' },
      { id: 'select', label: '[V] Select', tip: 'Click tile/entity to edit properties' },
    ];

    const toolHtml = tools
      .map(
        (t) =>
          `<button type="button" class="ed-btn ${this.tool === t.id ? 'active' : ''}" data-action="set-tool" data-tool="${t.id}" title="${esc(t.tip)}">${t.label}</button>`
      )
      .join('');

    const structHtml = STRUCTURE_BRUSHES.map((b) => {
      const active = this.brush.mode === 'tile' && this.brush.glyph === b.glyph;
      const ico = b.sprite ? `<img class="ed-sprite-ico" src="${this.getSpriteDataUrl(b.sprite)}" alt="" />` : '';
      return `<button type="button" class="ed-btn ${active ? 'active' : ''}" data-action="pick-tile" data-glyph="${esc(b.glyph)}" data-label="${esc(b.label)}">${ico}${esc(b.label)}</button>`;
    }).join('');

    const propHtml = PROP_BRUSHES.map((p, idx) => {
      const active = this.brush.mode === 'entity' && this.brush.entity.kind === p.entity.kind;
      const ico = `<img class="ed-sprite-ico" src="${this.getSpriteDataUrl(p.sprite)}" alt="" />`;
      return `<button type="button" class="ed-btn ${active ? 'active' : ''}" data-action="pick-prop" data-idx="${idx}">${ico}${esc(p.label)}</button>`;
    }).join('');

    this.paletteEl.innerHTML = `
      <div class="ed-section">
        <div class="ed-section-title">Tools</div>
        <div class="ed-tool-grid">${toolHtml}</div>
      </div>
      <div class="ed-section">
        <div class="ed-section-title">Terrain &amp; Doors</div>
        <div class="ed-brush-grid">${structHtml}</div>
      </div>
      <div class="ed-section">
        <div class="ed-section-title">Props, Traps &amp; Portals</div>
        <div class="ed-brush-grid">${propHtml}</div>
      </div>
      <div class="ed-section">
        <div class="ed-section-title">Monsters (${Object.keys(MONSTER_TEMPLATES).length})</div>
        <input class="ed-input" data-field="monster-search" value="${esc(this.monsterSearch)}" placeholder="Filter monsters (e.g. goblin, wight)..." />
        <div id="editor-monster-list" class="ed-monster-list"></div>
      </div>
    `;
    this.renderMonsterListOnly();
  }

  private renderMonsterListOnly(): void {
    const listEl = document.getElementById('editor-monster-list');
    if (!listEl) return;
    const q = this.monsterSearch.trim().toLowerCase();
    const entries = (Object.entries(MONSTER_TEMPLATES) as Array<[MonsterKind, (typeof MONSTER_TEMPLATES)[MonsterKind]]>)
      .filter(([kind, tpl]) => !q || kind.includes(q) || tpl.name.toLowerCase().includes(q))
      .sort((a, b) => a[1].hitDice - b[1].hitDice || a[1].name.localeCompare(b[1].name));

    listEl.innerHTML = entries
      .map(([kind, tpl]) => {
        const active =
          this.brush.mode === 'entity' &&
          this.brush.entity.kind === 'monster' &&
          this.brush.entity.monsterKind === kind;
        const url = this.getSpriteDataUrl(kind as SpriteKey);
        return `
          <button type="button" class="ed-btn monster-btn ${active ? 'active' : ''}" data-action="pick-monster" data-kind="${kind}">
            <span class="ed-row"><img class="ed-sprite-ico" src="${url}" alt="" />${esc(tpl.name)}</span>
            <span style="color:var(--ed-muted)">${tpl.hitDice}HD</span>
          </button>
        `;
      })
      .join('');
  }

  private renderInspector(): void {
    const floor = this.getActiveFloor();
    const { issues, statsByDepth } = validateDungeonDocument(this.doc);
    const stats = statsByDepth.get(floor.depth);

    let selectedHtml = `<div style="color:var(--ed-muted)">Use <strong>[V] Select</strong> and click a Note, Portal, Boss, Alcove, or Relic Chest to edit its properties.</div>`;
    if (this.selectedCell) {
      const k = cellKey(this.selectedCell.x, this.selectedCell.y);
      const ent = floor.entities[k];
      const base = floor.tiles[this.selectedCell.y]?.[this.selectedCell.x] ?? ' ';
      if (!ent) {
        selectedHtml = `<div>Cell <strong>(${this.selectedCell.x}, ${this.selectedCell.y})</strong> · Tile: <code>${esc(base === ' ' ? 'void' : base)}</code></div>`;
      } else {
        const extraFields = this.renderEntityFields(ent);
        selectedHtml = `
          <div class="ed-row" style="justify-content:space-between;">
            <strong>(${this.selectedCell.x}, ${this.selectedCell.y}) · ${esc(ent.kind)}</strong>
            <button type="button" class="ed-btn danger" data-action="delete-selected-entity">Remove</button>
          </div>
          ${extraFields}
        `;
      }
    }

    const issueHtml =
      issues.length === 0
        ? `<div class="ed-badge ok">All connectivity &amp; structure checks passed!</div>`
        : issues
            .slice(0, 12)
            .map(
              (iss) =>
                `<div class="ed-issue ${iss.severity}" data-action="focus-issue" data-depth="${iss.floorDepth}" ${iss.x !== undefined ? `data-x="${iss.x}" data-y="${iss.y}"` : ''}>${iss.severity === 'error' ? '✖' : '⚠'} ${esc(iss.message)}</div>`
            )
            .join('');

    const tilesetOpts = TILESET_OPTIONS.map(
      (o) => `<option value="${o.id}" ${floor.tileset === o.id ? 'selected' : ''}>${o.label}</option>`
    ).join('');

    const sortedMonsters = (Object.entries(MONSTER_TEMPLATES) as Array<[MonsterKind, (typeof MONSTER_TEMPLATES)[MonsterKind]]>)
      .sort((a, b) => a[1].hitDice - b[1].hitDice || a[1].name.localeCompare(b[1].name));
    const wanderingRows = (floor.wanderingMonsters ?? [])
      .map((w, idx) => {
        const opts = sortedMonsters
          .map(([k, t]) => `<option value="${k}" ${w.kind === k ? 'selected' : ''}>${esc(t.name)} (${t.hitDice}HD)</option>`)
          .join('');
        return `
          <div class="ed-row">
            <input type="number" min="1" max="8" class="ed-input" style="width:46px" data-field="wandering-count" data-idx="${idx}" value="${w.count}" title="Group Count" />
            <select class="ed-select" style="flex:1" data-field="wandering-kind" data-idx="${idx}">${opts}</select>
            <button type="button" class="ed-btn danger" data-action="remove-wandering" data-idx="${idx}" title="Remove patrol">×</button>
          </div>
        `;
      })
      .join('');

    const partyRowsHtml = this.testParty.heroes
      .map((h, idx) => {
        const clsOpts = HERO_CLASS_OPTIONS.map(
          (c) => `<option value="${c}" ${h.heroClass === c ? 'selected' : ''}>${CLASS_META[c].label}</option>`
        ).join('');
        return `
          <div class="ed-party-hero-row">
            <img class="ed-sprite-ico" src="${this.getSpriteDataUrl(h.heroClass as SpriteKey)}" alt="" />
            <input class="ed-input" data-field="tp-hero-name" data-idx="${idx}" value="${esc(h.name)}" title="Hero Name" />
            <select class="ed-select" data-field="tp-hero-class" data-idx="${idx}" title="Class">${clsOpts}</select>
            <input type="number" min="1" max="18" class="ed-input" data-field="tp-hero-level" data-idx="${idx}" value="${h.level}" title="Hero Level (1-18)" />
            <button type="button" class="ed-btn danger" data-action="tp-remove-hero" data-idx="${idx}" ${this.testParty.heroes.length <= 1 ? 'disabled' : ''} title="Remove hero">×</button>
          </div>
        `;
      })
      .join('');

    const startFloorOpts = [
      `<option value="active" ${this.testParty.startFloorMode === 'active' ? 'selected' : ''}>Active Floor (Fl ${floor.depth})</option>`,
      ...this.doc.floors.map(
        (f) =>
          `<option value="${f.depth}" ${this.testParty.startFloorMode === f.depth ? 'selected' : ''}>Fl ${f.depth}: ${esc(f.name)}</option>`
      ),
    ].join('');

    const testPotionCatalog: Array<{ id: string; label: string }> = [
      { id: 'becmi_potion_invisibility', label: 'Potion of Invisibility' },
      { id: 'becmi_potion_fire_resistance', label: 'Potion of Fire Resistance' },
      { id: 'becmi_potion_extra_healing', label: 'Potion of Extra-Healing' },
      { id: 'becmi_potion_speed', label: 'Potion of Speed (Haste)' },
      { id: 'becmi_potion_giant_strength', label: 'Potion of Giant Strength' },
      { id: 'becmi_potion_heroism', label: 'Potion of Heroism' },
      { id: 'becmi_potion_invulnerability', label: 'Potion of Invulnerability' },
      { id: 'becmi_potion_diminution', label: 'Potion of Diminution' },
      { id: 'becmi_potion_gaseous_form', label: 'Potion of Gaseous Form' },
      { id: 'becmi_potion_levitation', label: 'Potion of Levitation' },
      { id: 'potion_antidote', label: 'Antidote Elixir' },
    ];
    const extraPotionsHtml = (this.testParty.extraPotions ?? [])
      .map((p, idx) => {
        const opts = testPotionCatalog
          .map((c) => `<option value="${c.id}" ${p.itemId === c.id ? 'selected' : ''}>${esc(c.label)}</option>`)
          .join('');
        return `
          <div class="ed-row">
            <input type="number" min="1" max="10" class="ed-input" style="width:44px" data-field="tp-potion-count" data-idx="${idx}" value="${p.count}" title="Quantity" />
            <select class="ed-select" style="flex:1" data-field="tp-potion-id" data-idx="${idx}">${opts}</select>
            <button type="button" class="ed-btn danger" data-action="tp-remove-potion" data-idx="${idx}" title="Remove potion">×</button>
          </div>
        `;
      })
      .join('');

    this.inspectorEl.innerHTML = `
      <div class="ed-section">
        <div class="ed-row" style="justify-content:space-between;">
          <div class="ed-section-title">⚔ Test Party &amp; Playtest</div>
          <button type="button" class="ed-btn play" data-action="playtest">▶ Play</button>
        </div>
        <div class="ed-preset-row">
          <button type="button" class="ed-btn" data-action="tp-preset" data-preset="lv1_classic" title="Lv 1 Classic Starter Party">Lv 1</button>
          <button type="button" class="ed-btn" data-action="tp-preset" data-preset="lv5_delvers" title="Lv 5 Veteran Delvers (+1 Gear)">Lv 5</button>
          <button type="button" class="ed-btn" data-action="tp-preset" data-preset="lv9_dragonslayers" title="Lv 9 Dragonslayers (+2 Gear)">Lv 9</button>
          <button type="button" class="ed-btn" data-action="tp-preset" data-preset="lv14_archheroes" title="Lv 14 Arch-Heroes (+3 Gear)">Lv 14</button>
        </div>
        <div class="ed-party-list">${partyRowsHtml}</div>
        ${
          this.testParty.heroes.length < 4
            ? `<button type="button" class="ed-btn" data-action="tp-add-hero">+ Add Hero (${this.testParty.heroes.length}/4)</button>`
            : ''
        }
        <div class="ed-row">
          <div class="ed-field" style="flex:1">
            <label>Gear Tier</label>
            <select class="ed-select" data-field="tp-gear-tier">
              <option value="standard" ${this.testParty.gearTier === 'standard' ? 'selected' : ''}>Standard</option>
              <option value="plus1" ${this.testParty.gearTier === 'plus1' ? 'selected' : ''}>+1 Veteran</option>
              <option value="plus2" ${this.testParty.gearTier === 'plus2' ? 'selected' : ''}>+2 Heroic</option>
              <option value="plus3" ${this.testParty.gearTier === 'plus3' ? 'selected' : ''}>+3 Legendary</option>
            </select>
          </div>
          <div class="ed-field" style="width:66px">
            <label>Heal Pot</label>
            <input type="number" min="0" max="20" class="ed-input" data-field="tp-potions" value="${this.testParty.healPotions}" />
          </div>
        </div>
        <div class="ed-field">
          <div class="ed-row" style="justify-content:space-between;">
            <label>Specialty Potions</label>
            <button type="button" class="ed-btn" data-action="tp-add-potion">+ Potion</button>
          </div>
          ${
            extraPotionsHtml
              ? `<div class="ed-party-list">${extraPotionsHtml}</div>`
              : `<div style="color:var(--ed-muted);font-size:10px;">None — click + Potion for Invisibility, Fire Resistance, Speed, etc.</div>`
          }
        </div>
        <div class="ed-field">
          <label>Start Floor</label>
          <select class="ed-select" data-field="tp-start-floor">${startFloorOpts}</select>
        </div>
        <div class="ed-row" style="flex-wrap:wrap;gap:8px;">
          <label class="ed-row"><input type="checkbox" data-field="tp-torchbearer" ${this.testParty.includeTorchbearer ? 'checked' : ''} /> Torchbearer</label>
          <label class="ed-row"><input type="checkbox" data-field="tp-porter" ${this.testParty.includePorter ? 'checked' : ''} /> Porter (+2400cn)</label>
          <label class="ed-row"><input type="checkbox" data-field="tp-warhound" ${this.testParty.includeWarhound ? 'checked' : ''} /> Warhound</label>
          <label class="ed-row"><input type="checkbox" data-field="tp-forgiving" ${this.testParty.forgivingMode ? 'checked' : ''} /> Death's Door</label>
          <label class="ed-row"><input type="checkbox" data-field="tp-all-gear" ${this.testParty.allFieldGear ? 'checked' : ''} /> All Tools</label>
        </div>
      </div>

      <div class="ed-section">
        <div class="ed-section-title">Selected Cell</div>
        ${selectedHtml}
      </div>

      <div class="ed-section">
        <div class="ed-section-title">Floor ${floor.depth} Settings (${floor.width}×${floor.height})</div>
        <div class="ed-field">
          <label>Floor Name</label>
          <input class="ed-input" data-field="floor-name" value="${esc(floor.name)}" />
        </div>
        <div class="ed-field">
          <label>Blueprint ID</label>
          <input class="ed-input" data-field="floor-id" value="${esc(floor.id)}" />
        </div>
        <div class="ed-field">
          <label>Tileset</label>
          <select class="ed-select" data-field="floor-tileset">${tilesetOpts}</select>
        </div>
        <div class="ed-row">
          <button type="button" class="ed-btn" data-action="resize-preset" data-w="24" data-h="18">24×18</button>
          <button type="button" class="ed-btn" data-action="resize-preset" data-w="32" data-h="22">32×22</button>
          <button type="button" class="ed-btn" data-action="resize-preset" data-w="44" data-h="30">44×30</button>
        </div>
        <label class="ed-row"><input type="checkbox" data-field="floor-opensky" ${floor.openSky ? 'checked' : ''} /> Open-Sky Sunlight (0 torch burn)</label>
        <label class="ed-row"><input type="checkbox" data-field="floor-hidestairs" ${floor.hideStairsUp ? 'checked' : ''} /> Hide Default Stairs Up (&lt;)</label>
      </div>

      <div class="ed-section">
        <div class="ed-row" style="justify-content:space-between;">
          <div class="ed-section-title">Wandering Monsters (Fl ${floor.depth})</div>
          <button type="button" class="ed-btn" data-action="add-wandering" ${floor.disableWandering ? 'disabled' : ''}>+ Add Patrol</button>
        </div>
        <label class="ed-row">
          <input type="checkbox" data-field="floor-disable-wandering" ${floor.disableWandering ? 'checked' : ''} />
          No Wandering Monsters (0 patrols)
        </label>
        ${
          floor.disableWandering
            ? `<div style="color:var(--ed-good);font-size:11px;">Wandering checks disabled on Floor ${floor.depth} — only placed monsters appear.</div>`
            : wanderingRows
              ? `<div class="ed-party-list">${wanderingRows}</div>`
              : `<div style="color:var(--ed-muted);font-size:11px;">Using default dungeon patrols. Check <strong>No Wandering Monsters</strong> to disable them, or click <strong>+ Add Patrol</strong> to customize.</div>`
        }
      </div>

      <div class="ed-section">
        <div class="ed-section-title">Dungeon Metadata</div>
        <div class="ed-field">
          <label>Subtitle</label>
          <input class="ed-input" data-field="dungeon-subtitle" value="${esc(this.doc.subtitle)}" />
        </div>
        <div class="ed-row">
          <div class="ed-field" style="flex:1">
            <label>Difficulty (1-5)</label>
            <input type="number" min="1" max="5" class="ed-input" data-field="dungeon-difficulty" value="${this.doc.difficulty}" />
          </div>
          <label class="ed-row" style="margin-top:14px;"><input type="checkbox" data-field="dungeon-mega" ${this.doc.horizontalMegadungeon ? 'checked' : ''} /> Megadungeon</label>
        </div>
      </div>

      <div class="ed-section">
        <div class="ed-section-title">Floor Stats &amp; Validator</div>
        ${
          stats
            ? `<div class="ed-stat-grid">
                 <div>Walkable: <strong>${stats.walkableTiles}</strong></div>
                 <div>Est. Party: <strong>Lv ${stats.recommendedPartyLevel}</strong></div>
                 <div>Monsters: <strong>${stats.monsterCount}</strong> (${stats.totalMonsterHd} HD)</div>
                 <div>Chests: <strong>${stats.chestCount}</strong> · Traps: <strong>${stats.trapCount}</strong></div>
               </div>`
            : ''
        }
        ${issueHtml}
      </div>
    `;
  }

  private renderEntityFields(ent: EditorCellEntity): string {
    if (ent.kind === 'note') {
      return `
        <div class="ed-field">
          <label>Clue Note Text</label>
          <textarea class="ed-textarea" data-field="ent-note">${esc(ent.noteText ?? '')}</textarea>
        </div>
      `;
    }
    if (ent.kind === 'monster') {
      const monsterOpts = (Object.entries(MONSTER_TEMPLATES) as Array<[MonsterKind, (typeof MONSTER_TEMPLATES)[MonsterKind]]>)
        .sort((a, b) => a[1].name.localeCompare(b[1].name))
        .map(([k, t]) => `<option value="${k}" ${(ent.monsterKind ?? 'goblin') === k ? 'selected' : ''}>${esc(t.name)} (${t.hitDice}HD)</option>`)
        .join('');
      return `
        <div class="ed-field">
          <label>Monster Kind</label>
          <select class="ed-select" data-field="ent-monster-kind">${monsterOpts}</select>
        </div>
        <div class="ed-field">
          <label>Starts Asleep Chance % (0–100)</label>
          <input type="number" min="0" max="100" step="5" class="ed-input" data-field="ent-sleep-chance" value="${ent.sleepChancePct ?? 0}" placeholder="0% (30% = B/X Dragon)" />
        </div>
        <div style="font-size:10px;color:var(--ed-muted)">Rolled fresh each playtest. Sleeping creatures (ZzZ) have a tiny 1.45-tile wake radius!</div>
      `;
    }
    if (ent.kind === 'boss') {
      const monsterOpts = (Object.entries(MONSTER_TEMPLATES) as Array<[MonsterKind, (typeof MONSTER_TEMPLATES)[MonsterKind]]>)
        .sort((a, b) => a[1].name.localeCompare(b[1].name))
        .map(([k, t]) => `<option value="${k}" ${(ent.monsterKind ?? 'wight') === k ? 'selected' : ''}>${esc(t.name)} (${t.hitDice}HD)</option>`)
        .join('');
      return `
        <div class="ed-field">
          <label>Boss Display Name (optional)</label>
          <input class="ed-input" data-field="ent-boss-name" value="${esc(ent.bossName ?? '')}" placeholder="e.g. Ignis the Ancient" />
        </div>
        <div class="ed-row">
          <div class="ed-field" style="flex:1">
            <label>Boss Monster Kind</label>
            <select class="ed-select" data-field="ent-boss-kind">${monsterOpts}</select>
          </div>
          <div class="ed-field" style="width:74px">
            <label>Custom HP</label>
            <input type="number" min="1" max="999" class="ed-input" data-field="ent-boss-hp" value="${ent.bossHp ?? ''}" placeholder="Auto" />
          </div>
        </div>
        <div class="ed-field">
          <label>Starts Asleep Chance % (B/X Dragon = 30%)</label>
          <input type="number" min="0" max="100" step="5" class="ed-input" data-field="ent-sleep-chance" value="${ent.sleepChancePct ?? 0}" placeholder="0%" />
        </div>
        <div class="ed-field">
          <label>Boss Def ID (optional)</label>
          <input class="ed-input" data-field="ent-boss-id" value="${esc(ent.bossId ?? '')}" placeholder="e.g. custom_crypt_lord" />
        </div>
      `;
    }
    if (ent.kind === 'treasure_hoard') {
      const tCode: TreasureTypeCode = ent.treasureType ?? 'H';
      const typeOpts = TREASURE_TYPE_ORDER.map((c) => {
        const t = BECMI_TREASURE_TYPES[c];
        return `<option value="${c}" ${tCode === c ? 'selected' : ''}>${esc(t.label)} (~${t.avgGp.toLocaleString()} gp)</option>`;
      }).join('');
      const spellOptsFor = (cur?: SpellId) =>
        (Object.keys(SPELLS) as SpellId[])
          .sort((a, b) => SPELLS[a].level - SPELLS[b].level || SPELLS[a].name.localeCompare(SPELLS[b].name))
          .map(
            (sid) =>
              `<option value="${sid}" ${(cur ?? 'fireball') === sid ? 'selected' : ''}>Lv${SPELLS[sid].level} ${esc(SPELLS[sid].name)}</option>`
          )
          .join('');
      const namedEntries = Object.entries(getActiveNamedItems()).sort((a, b) =>
        a[1].name.localeCompare(b[1].name)
      );
      const namedOptsFor = (cur?: string) =>
        namedEntries
          .map(
            ([id, it]) =>
              `<option value="${id}" ${cur === id ? 'selected' : ''}>${esc(it.name)} (${it.category})</option>`
          )
          .join('');
      const hoardItemsHtml = (ent.hoardItems ?? [])
        .map((item, idx) => {
          const detailPicker =
            item.mode === 'scroll'
              ? `<select class="ed-select" data-field="ent-hoard-item-spell" data-idx="${idx}">${spellOptsFor(item.spellId)}</select>`
              : item.mode === 'named_item'
                ? `<select class="ed-select" data-field="ent-hoard-item-named" data-idx="${idx}">${namedOptsFor(item.namedItemId)}</select>`
                : '';
          return `
            <div style="display:flex;flex-direction:column;gap:4px;padding:5px;background:#111722;border:1px solid var(--ed-border);border-radius:3px;">
              <div class="ed-row">
                <select class="ed-select" style="flex:1" data-field="ent-hoard-item-mode" data-idx="${idx}">
                  <option value="named_item" ${item.mode === 'named_item' ? 'selected' : ''}>Magic Item / Relic</option>
                  <option value="scroll" ${item.mode === 'scroll' ? 'selected' : ''}>Spell Scroll</option>
                  <option value="potion_heal" ${item.mode === 'potion_heal' ? 'selected' : ''}>Potion of Healing</option>
                  <option value="potion_antidote" ${item.mode === 'potion_antidote' ? 'selected' : ''}>Antidote Elixir</option>
                </select>
                <button type="button" class="ed-btn danger" data-action="hoard-remove-item" data-idx="${idx}" title="Remove item">×</button>
              </div>
              ${detailPicker}
            </div>
          `;
        })
        .join('');

      return `
        <div class="ed-field">
          <label>Hoard Name (2×2 Pile)</label>
          <input class="ed-input" data-field="ent-hoard-name" value="${esc(ent.hoardName ?? "Dragon's Treasure Hoard")}" />
        </div>
        <div class="ed-field">
          <label>BECMI / B/X Treasure Type</label>
          <select class="ed-select" data-field="ent-treasure-type">${typeOpts}</select>
        </div>
        <button type="button" class="ed-btn gold" data-action="roll-becmi-treasure">🎲 Roll BECMI Type ${tCode} Table</button>
        ${
          ent.hoardBreakdown
            ? `<div style="font-size:10px;color:var(--ed-gold);background:#121720;padding:5px 6px;border:1px solid rgba(255,216,89,0.35);border-radius:3px;">${esc(ent.hoardBreakdown)}</div>`
            : ''
        }
        <div class="ed-field">
          <label>Total Hoard Gold (GP — Editable)</label>
          <input type="number" min="0" max="999999" class="ed-input" data-field="ent-chest-gold" value="${ent.chestGold ?? 35000}" />
        </div>
        <div class="ed-field">
          <label>Hoard Magic Items &amp; Scrolls (${ent.hoardItems?.length ?? 0})</label>
          <div class="ed-party-list">${hoardItemsHtml || '<div style="color:var(--ed-muted);font-size:10px;">No magic items yet — click Roll or add items below.</div>'}</div>
        </div>
        <div class="ed-row" style="flex-wrap:wrap;">
          <button type="button" class="ed-btn" data-action="hoard-add-item" data-mode="named_item">+ Magic Item</button>
          <button type="button" class="ed-btn" data-action="hoard-add-item" data-mode="scroll">+ Scroll</button>
          <button type="button" class="ed-btn" data-action="hoard-add-item" data-mode="potion_heal">+ Potion</button>
        </div>
      `;
    }
    if (ent.kind === 'chest' || ent.kind === 'chest_locked' || ent.kind === 'chest_relic') {
      const tCode: TreasureTypeCode = ent.treasureType ?? 'C';
      const typeOpts = TREASURE_TYPE_ORDER.map((c) => {
        const t = BECMI_TREASURE_TYPES[c];
        return `<option value="${c}" ${tCode === c ? 'selected' : ''}>Type ${c} (~${t.avgGp.toLocaleString()} gp)</option>`;
      }).join('');
      const defaultGold = ent.kind === 'chest_relic' ? 460 : ent.kind === 'chest_locked' ? 260 : 140;
      const defaultLocked = ent.kind !== 'chest';
      const itemMode = ent.chestItemMode ?? (ent.relicItemId ? 'named_item' : 'default');
      const spellOpts = (Object.keys(SPELLS) as SpellId[])
        .sort((a, b) => SPELLS[a].level - SPELLS[b].level || SPELLS[a].name.localeCompare(SPELLS[b].name))
        .map(
          (sid) =>
            `<option value="${sid}" ${(ent.chestSpellId ?? 'fireball') === sid ? 'selected' : ''}>Lv${SPELLS[sid].level} ${esc(SPELLS[sid].name)} (${SPELLS[sid].school})</option>`
        )
        .join('');
      const namedItems = getActiveNamedItems();
      const namedOpts = [
        `<option value="">— Pick Magic Item / Relic —</option>`,
        ...Object.entries(namedItems)
          .sort((a, b) => a[1].name.localeCompare(b[1].name))
          .map(
            ([id, it]) =>
              `<option value="${id}" ${ent.relicItemId === id ? 'selected' : ''}>${esc(it.name)} (${it.category})</option>`
          ),
      ].join('');
      return `
        <div class="ed-row">
          <select class="ed-select" style="flex:1" data-field="ent-treasure-type">${typeOpts}</select>
          <button type="button" class="ed-btn gold" data-action="roll-becmi-treasure" title="Roll BECMI Treasure Table to populate this chest">🎲 Roll</button>
        </div>
        <div class="ed-row">
          <div class="ed-field" style="flex:1">
            <label>Gold (GP)</label>
            <input type="number" min="0" max="50000" class="ed-input" data-field="ent-chest-gold" value="${ent.chestGold ?? defaultGold}" />
          </div>
          <div class="ed-field" style="flex:1">
            <label>Trap</label>
            <select class="ed-select" data-field="ent-chest-trap">
              <option value="none" ${(ent.chestTrap ?? 'none') === 'none' ? 'selected' : ''}>No Trap</option>
              <option value="poison_needle" ${ent.chestTrap === 'poison_needle' ? 'selected' : ''}>Poison Needle</option>
              <option value="gas_blister" ${ent.chestTrap === 'gas_blister' ? 'selected' : ''}>Gas Blister</option>
              <option value="spring_dart" ${ent.chestTrap === 'spring_dart' ? 'selected' : ''}>Spring Dart</option>
            </select>
          </div>
        </div>
        <label class="ed-row"><input type="checkbox" data-field="ent-chest-locked" ${(ent.chestLocked ?? defaultLocked) ? 'checked' : ''} /> Locked Chest</label>
        <div class="ed-field">
          <label>Chest Item Contents</label>
          <select class="ed-select" data-field="ent-chest-item-mode">
            <option value="default" ${itemMode === 'default' ? 'selected' : ''}>Default Random Loot</option>
            <option value="none" ${itemMode === 'none' ? 'selected' : ''}>Gold Only (No Item)</option>
            <option value="potion_heal" ${itemMode === 'potion_heal' ? 'selected' : ''}>Potion of Healing</option>
            <option value="potion_antidote" ${itemMode === 'potion_antidote' ? 'selected' : ''}>Antidote Elixir</option>
            <option value="scroll" ${itemMode === 'scroll' ? 'selected' : ''}>Spell Scroll (Circles 1–9)</option>
            <option value="named_item" ${itemMode === 'named_item' ? 'selected' : ''}>Magic Item / Relic</option>
          </select>
        </div>
        ${
          itemMode === 'scroll'
            ? `<div class="ed-field"><label>Scroll Spell</label><select class="ed-select" data-field="ent-chest-spell">${spellOpts}</select></div>`
            : ''
        }
        ${
          itemMode === 'named_item'
            ? `<div class="ed-field"><label>Magic Item / Relic</label><select class="ed-select" data-field="ent-relic-id">${namedOpts}</select></div>`
            : ''
        }
      `;
    }
    if (ent.kind === 'alcove') {
      return `
        <div class="ed-field">
          <label>Alcove Name</label>
          <input class="ed-input" data-field="ent-alcove-name" value="${esc(ent.alcoveName ?? 'Burial Alcoves')}" />
        </div>
        <div class="ed-row">
          <div class="ed-field" style="flex:1"><label>Niches</label><input type="number" class="ed-input" data-field="ent-alcove-count" value="${ent.alcoveCount ?? 40}" /></div>
          <div class="ed-field" style="flex:1"><label>Gold</label><input type="number" class="ed-input" data-field="ent-alcove-gold" value="${ent.alcoveGold ?? 120}" /></div>
        </div>
      `;
    }
    if (ent.kind === 'portal') {
      return `
        <div class="ed-field"><label>Portal ID</label><input class="ed-input" data-field="ent-portal-id" value="${esc(ent.portalId ?? '')}" /></div>
        <div class="ed-field"><label>Map Sign Label</label><input class="ed-input" data-field="ent-portal-short" value="${esc(ent.portalShortLabel ?? '')}" placeholder="e.g. MOUND #1" /></div>
        <div class="ed-field"><label>Portal Name</label><input class="ed-input" data-field="ent-portal-name" value="${esc(ent.portalName ?? '')}" /></div>
        <div class="ed-row">
          <div class="ed-field" style="flex:1">
            <label>Kind</label>
            <select class="ed-select" data-field="ent-portal-kind">
              <option value="passage" ${ent.portalKind === 'passage' ? 'selected' : ''}>Passage</option>
              <option value="mound_entrance" ${ent.portalKind === 'mound_entrance' ? 'selected' : ''}>Mound Entrance</option>
              <option value="cave_mouth" ${ent.portalKind === 'cave_mouth' ? 'selected' : ''}>Cave Mouth</option>
              <option value="altar_portal" ${ent.portalKind === 'altar_portal' ? 'selected' : ''}>Altar / Arcane Portal</option>
            </select>
          </div>
          <div class="ed-field" style="flex:1">
            <label>Access State</label>
            <select class="ed-select" data-field="ent-portal-lock">
              <option value="open" ${(ent.portalLockState ?? 'open') === 'open' ? 'selected' : ''}>Open</option>
              <option value="sealed" ${ent.portalLockState === 'sealed' ? 'selected' : ''}>Sealed</option>
              <option value="covered" ${ent.portalLockState === 'covered' ? 'selected' : ''}>Covered</option>
              <option value="collapsed" ${ent.portalLockState === 'collapsed' ? 'selected' : ''}>Collapsed</option>
            </select>
          </div>
        </div>
        <div class="ed-row">
          <div class="ed-field" style="flex:1"><label>Target Floor Depth</label><input type="number" class="ed-input" data-field="ent-portal-depth" value="${ent.targetDepth ?? 0}" /></div>
          <div class="ed-field" style="flex:1"><label>Target Portal ID</label><input class="ed-input" data-field="ent-portal-target-id" value="${esc(ent.targetPortalId ?? '')}" /></div>
        </div>
        <div class="ed-field"><label>Lock Hint (optional)</label><input class="ed-input" data-field="ent-portal-locknote" value="${esc(ent.portalLockNote ?? '')}" /></div>
      `;
    }
    return `<div style="color:var(--ed-muted)">Standard ${esc(ent.kind)} entity.</div>`;
  }

  private renderFloorbar(): void {
    const tabs = this.doc.floors
      .map(
        (f, idx) =>
          `<button type="button" class="ed-btn ${idx === this.activeFloorIdx ? 'active' : ''}" data-action="select-floor" data-idx="${idx}">Fl ${f.depth}: ${esc(f.name)}</button>`
      )
      .join('');
    const hasSurface = this.doc.floors.some((f) => f.depth === 0);
    this.floorbarEl.innerHTML = `
      ${tabs}
      <button type="button" class="ed-btn gold" data-action="add-floor">+ Add Floor</button>
      ${hasSurface ? '' : '<button type="button" class="ed-btn" data-action="add-surface">+ Floor 0 Surface</button>'}
      <span class="ed-spacer"></span>
      ${this.doc.floors.length > 1 ? '<button type="button" class="ed-btn danger" data-action="delete-floor">Delete Current Floor</button>' : ''}
    `;
  }

  private renderHud(): void {
    const coord = this.hoverCell ? `(${this.hoverCell.x}, ${this.hoverCell.y})` : '—';
    const floor = this.getActiveFloor();
    let under = '';
    if (this.hoverCell) {
      const ent = floor.entities[cellKey(this.hoverCell.x, this.hoverCell.y)];
      if (ent) {
        under = ent.kind === 'monster' ? ` · ${MONSTER_TEMPLATES[ent.monsterKind ?? 'goblin']?.name ?? ent.monsterKind}` : ` · ${ent.kind}`;
      }
    }
    this.hudEl.innerHTML = `
      <span>Tool: <strong>${this.tool.toUpperCase()}</strong></span>
      <span>Brush: <strong>${esc(this.brush.label)}</strong></span>
      <span>Tile: <strong>${coord}</strong>${esc(under)}</span>
      <span>Zoom: <strong>${this.canvasView.getZoomPct()}%</strong></span>
      <span>Pan: Right-drag / Space+drag</span>
    `;
  }
}

new StandaloneDungeonEditor();
