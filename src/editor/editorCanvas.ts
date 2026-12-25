import { getSpriteAtlas, SpriteKey } from '../render/sprites';
import { MONSTER_TEMPLATES } from '../engine/bxRules';
import type { TilesetId } from '../engine/types';
import {
  BaseTileGlyph,
  cellKey,
  EditorBrush,
  EditorCellEntity,
  EditorFloorDraft,
  EditorTool,
} from './editorTypes';

const BASE_TILE_PX = 36;

const TILESET_PALETTE: Record<
  TilesetId,
  { floorTint: string; wallTint: string; bg: string }
> = {
  stone_crypt: { floorTint: 'rgba(0,0,0,0)', wallTint: 'rgba(0,0,0,0)', bg: '#0c1018' },
  cavern_rock: { floorTint: 'rgba(72,48,30,0.28)', wallTint: 'rgba(84,56,36,0.34)', bg: '#100d0b' },
  wilderness_forest: { floorTint: 'rgba(46,98,52,0.44)', wallTint: 'rgba(26,64,34,0.52)', bg: '#0b140e' },
  desert_sandstone: { floorTint: 'rgba(180,140,70,0.34)', wallTint: 'rgba(165,120,58,0.42)', bg: '#17120c' },
  marble_palace: { floorTint: 'rgba(180,196,225,0.22)', wallTint: 'rgba(195,210,235,0.28)', bg: '#0f131c' },
  urban_street: { floorTint: 'rgba(98,108,125,0.22)', wallTint: 'rgba(110,82,64,0.25)', bg: '#0f1117' },
  eldritch_iron: { floorTint: 'rgba(96,52,148,0.26)', wallTint: 'rgba(78,38,128,0.36)', bg: '#100b18' },
};

export interface EditorCanvasCallbacks {
  getFloor: () => EditorFloorDraft;
  getTool: () => EditorTool;
  getBrush: () => EditorBrush;
  getSelectedCell: () => { x: number; y: number } | null;
  getUnreachableKeys: () => Set<string>;
  getShowGrid: () => boolean;
  onBeforeMutate: () => void;
  onMutated: () => void;
  onSelectCell: (cell: { x: number; y: number } | null) => void;
  onPickBrush: (brush: EditorBrush) => void;
  onHoverCell: (cell: { x: number; y: number } | null) => void;
}

export class EditorCanvas {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: EditorCanvasCallbacks;

  private zoom = 1;
  private camX = 0;
  private camY = 0;
  private initialized = false;

  private hoverCell: { x: number; y: number } | null = null;
  private isPainting = false;
  private isPanning = false;
  private spaceHeld = false;
  private panStartX = 0;
  private panStartY = 0;
  private panCamStartX = 0;
  private panCamStartY = 0;

  private dragOrigin: { x: number; y: number } | null = null;
  private lastPaintedKey: string | null = null;
  private mutationSnapshotTaken = false;

  constructor(canvas: HTMLCanvasElement, callbacks: EditorCanvasCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context');
    this.ctx = ctx;
    this.cb = callbacks;
    this.bindEvents();
    this.resizeToContainer();
  }

  public resizeToContainer(): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!this.initialized) {
      this.initialized = true;
      this.fitToView();
    }
    this.render();
  }

  public fitToView(): void {
    const floor = this.cb.getFloor();
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect) return;
    const mapW = floor.width * BASE_TILE_PX;
    const mapH = floor.height * BASE_TILE_PX;
    const fitZ = Math.min((rect.width - 40) / mapW, (rect.height - 40) / mapH);
    this.zoom = Math.max(0.45, Math.min(1.6, fitZ));
    const tilePx = BASE_TILE_PX * this.zoom;
    this.camX = -(rect.width - floor.width * tilePx) / 2;
    this.camY = -(rect.height - floor.height * tilePx) / 2;
    this.render();
  }

  public centerOnCell(x: number, y: number): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect) return;
    const tilePx = BASE_TILE_PX * this.zoom;
    this.camX = (x + 0.5) * tilePx - rect.width / 2;
    this.camY = (y + 0.5) * tilePx - rect.height / 2;
    this.render();
  }

  public adjustZoom(delta: number): void {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect) return;
    this.zoomAt(rect.width / 2, rect.height / 2, delta);
  }

  public getZoomPct(): number {
    return Math.round(this.zoom * 100);
  }

  private zoomAt(screenX: number, screenY: number, factor: number): void {
    const oldTilePx = BASE_TILE_PX * this.zoom;
    const worldX = (screenX + this.camX) / oldTilePx;
    const worldY = (screenY + this.camY) / oldTilePx;
    this.zoom = Math.max(0.35, Math.min(2.4, this.zoom * factor));
    const newTilePx = BASE_TILE_PX * this.zoom;
    this.camX = worldX * newTilePx - screenX;
    this.camY = worldY * newTilePx - screenY;
    this.render();
  }

  private screenToCell(clientX: number, clientY: number): { x: number; y: number } | null {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const tilePx = BASE_TILE_PX * this.zoom;
    const gx = Math.floor((sx + this.camX) / tilePx);
    const gy = Math.floor((sy + this.camY) / tilePx);
    const floor = this.cb.getFloor();
    if (gx < 0 || gy < 0 || gx >= floor.width || gy >= floor.height) return null;
    return { x: gx, y: gy };
  }

  private bindEvents(): void {
    window.addEventListener('resize', () => this.resizeToContainer());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !this.isInputFocused()) {
        this.spaceHeld = true;
        this.canvas.style.cursor = 'grab';
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        this.spaceHeld = false;
        this.canvas.style.cursor = 'crosshair';
      }
    });

    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      this.zoomAt(sx, sy, e.deltaY < 0 ? 1.12 : 0.89);
    }, { passive: false });

    this.canvas.addEventListener('pointerdown', (e) => {
      this.canvas.setPointerCapture(e.pointerId);
      if (e.button === 1 || e.button === 2 || (e.button === 0 && this.spaceHeld)) {
        this.isPanning = true;
        this.panStartX = e.clientX;
        this.panStartY = e.clientY;
        this.panCamStartX = this.camX;
        this.panCamStartY = this.camY;
        this.canvas.style.cursor = 'grabbing';
        return;
      }
      if (e.button !== 0) return;

      const cell = this.screenToCell(e.clientX, e.clientY);
      if (!cell) return;
      const tool = this.cb.getTool();

      if (tool === 'select') {
        this.cb.onSelectCell(cell);
        this.render();
        return;
      }
      if (tool === 'eyedropper') {
        this.sampleCell(cell.x, cell.y);
        return;
      }
      if (tool === 'fill') {
        this.cb.onBeforeMutate();
        this.floodFill(cell.x, cell.y);
        this.cb.onMutated();
        this.render();
        return;
      }
      if (tool === 'room' || tool === 'corridor') {
        this.dragOrigin = cell;
        this.hoverCell = cell;
        this.render();
        return;
      }

      // Brush or Eraser
      this.isPainting = true;
      this.lastPaintedKey = null;
      this.mutationSnapshotTaken = false;
      this.applyPointTool(cell.x, cell.y);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.isPanning) {
        this.camX = this.panCamStartX - (e.clientX - this.panStartX);
        this.camY = this.panCamStartY - (e.clientY - this.panStartY);
        this.render();
        return;
      }
      const cell = this.screenToCell(e.clientX, e.clientY);
      const changed =
        cell?.x !== this.hoverCell?.x || cell?.y !== this.hoverCell?.y;
      this.hoverCell = cell;
      if (changed) {
        this.cb.onHoverCell(cell);
        if (this.isPainting && cell) {
          this.applyPointTool(cell.x, cell.y);
        }
        this.render();
      }
    });

    this.canvas.addEventListener('pointerup', (e) => {
      if (this.isPanning) {
        this.isPanning = false;
        this.canvas.style.cursor = this.spaceHeld ? 'grab' : 'crosshair';
        return;
      }
      if (this.dragOrigin) {
        const end = this.screenToCell(e.clientX, e.clientY) ?? this.hoverCell ?? this.dragOrigin;
        const tool = this.cb.getTool();
        this.cb.onBeforeMutate();
        if (tool === 'room') {
          this.carveRoom(this.dragOrigin.x, this.dragOrigin.y, end.x, end.y);
        } else if (tool === 'corridor') {
          this.carveCorridor(this.dragOrigin.x, this.dragOrigin.y, end.x, end.y);
        }
        this.dragOrigin = null;
        this.cb.onMutated();
        this.render();
        return;
      }
      if (this.isPainting) {
        this.isPainting = false;
        this.lastPaintedKey = null;
        if (this.mutationSnapshotTaken) {
          this.mutationSnapshotTaken = false;
          this.cb.onMutated();
        }
      }
    });

    this.canvas.addEventListener('pointerleave', () => {
      if (!this.isPanning && !this.dragOrigin) {
        this.hoverCell = null;
        this.cb.onHoverCell(null);
        this.render();
      }
    });
  }

  private isInputFocused(): boolean {
    const tag = document.activeElement?.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  private sampleCell(x: number, y: number): void {
    const floor = this.cb.getFloor();
    const ent = floor.entities[cellKey(x, y)];
    if (ent) {
      this.cb.onPickBrush({
        mode: 'entity',
        entity: { ...ent },
        label: ent.kind === 'monster' ? `Monster: ${ent.monsterKind}` : ent.kind,
      });
      return;
    }
    const g = floor.tiles[y]?.[x] ?? ' ';
    this.cb.onPickBrush({ mode: 'tile', glyph: g, label: `Tile (${g})` });
  }

  private applyPointTool(x: number, y: number): void {
    const k = cellKey(x, y);
    if (this.lastPaintedKey === k) return;
    this.lastPaintedKey = k;

    const floor = this.cb.getFloor();
    const tool = this.cb.getTool();
    if (!this.mutationSnapshotTaken) {
      this.cb.onBeforeMutate();
      this.mutationSnapshotTaken = true;
    }

    if (tool === 'erase') {
      if (floor.entities[k]) {
        delete floor.entities[k];
      } else {
        floor.tiles[y][x] = ' ';
      }
      this.render();
      return;
    }

    const brush = this.cb.getBrush();
    if (brush.mode === 'tile') {
      floor.tiles[y][x] = brush.glyph;
      if (brush.glyph === ' ' || brush.glyph === '#' || brush.glyph === '~') {
        delete floor.entities[k];
      }
    } else {
      const base = floor.tiles[y][x];
      if (base === ' ' || base === '#' || base === '~') {
        floor.tiles[y][x] = '.';
      }
      const nextEnt: EditorCellEntity = { ...brush.entity };
      if (nextEnt.kind === 'portal' && !nextEnt.portalId) {
        const count = Object.values(floor.entities).filter((e) => e.kind === 'portal').length + 1;
        nextEnt.portalId = `${floor.id}_portal_${count}`;
        nextEnt.portalShortLabel = `PORTAL #${count}`;
        nextEnt.portalName = `Portal #${count}`;
        nextEnt.portalKind = 'passage';
        nextEnt.portalLockState = 'open';
        nextEnt.targetDepth = floor.depth === 0 ? 1 : 0;
      }
      floor.entities[k] = nextEnt;
      if (
        nextEnt.kind === 'note' ||
        nextEnt.kind === 'portal' ||
        nextEnt.kind === 'boss' ||
        nextEnt.kind === 'chest_relic' ||
        nextEnt.kind === 'alcove'
      ) {
        this.cb.onSelectCell({ x, y });
      }
    }
    this.render();
  }

  private floodFill(sx: number, sy: number): void {
    const brush = this.cb.getBrush();
    if (brush.mode !== 'tile') return;
    const floor = this.cb.getFloor();
    const orig = floor.tiles[sy]?.[sx];
    if (orig === undefined || orig === brush.glyph) return;
    const q: Array<[number, number]> = [[sx, sy]];
    const seen = new Set<string>([cellKey(sx, sy)]);
    while (q.length > 0) {
      const [cx, cy] = q.shift()!;
      floor.tiles[cy][cx] = brush.glyph;
      if (brush.glyph === ' ' || brush.glyph === '#' || brush.glyph === '~') {
        delete floor.entities[cellKey(cx, cy)];
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = cx + dx;
        const ny = cy + dy;
        const nk = cellKey(nx, ny);
        if (nx < 0 || ny < 0 || nx >= floor.width || ny >= floor.height) continue;
        if (seen.has(nk)) continue;
        if (floor.tiles[ny][nx] !== orig) continue;
        seen.add(nk);
        q.push([nx, ny]);
      }
    }
  }

  private carveRoom(x0: number, y0: number, x1: number, y1: number): void {
    const floor = this.cb.getFloor();
    const minX = Math.max(0, Math.min(x0, x1));
    const maxX = Math.min(floor.width - 1, Math.max(x0, x1));
    const minY = Math.max(0, Math.min(y0, y1));
    const maxY = Math.min(floor.height - 1, Math.max(y0, y1));

    // Carve interior floor
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const isBorder = (maxX - minX >= 2 && (x === minX || x === maxX)) || (maxY - minY >= 2 && (y === minY || y === maxY));
        if (isBorder) {
          if (floor.tiles[y][x] === ' ') floor.tiles[y][x] = '#';
        } else {
          floor.tiles[y][x] = '.';
        }
      }
    }
  }

  private getCorridorCells(x0: number, y0: number, x1: number, y1: number): Array<{ x: number; y: number }> {
    const out: Array<{ x: number; y: number }> = [];
    const seen = new Set<string>();
    const add = (x: number, y: number) => {
      const k = cellKey(x, y);
      if (!seen.has(k)) {
        seen.add(k);
        out.push({ x, y });
      }
    };
    const sx = x0 <= x1 ? 1 : -1;
    for (let x = x0; x !== x1; x += sx) add(x, y0);
    add(x1, y0);
    const sy = y0 <= y1 ? 1 : -1;
    for (let y = y0; y !== y1; y += sy) add(x1, y);
    add(x1, y1);
    return out;
  }

  private carveCorridor(x0: number, y0: number, x1: number, y1: number): void {
    const floor = this.cb.getFloor();
    const path = this.getCorridorCells(x0, y0, x1, y1);
    for (const pt of path) {
      floor.tiles[pt.y][pt.x] = '.';
    }
    // Wrap void neighbors with stone walls so corridors immediately look like dungeons!
    for (const pt of path) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = pt.x + dx;
          const ny = pt.y + dy;
          if (nx < 0 || ny < 0 || nx >= floor.width || ny >= floor.height) continue;
          if (floor.tiles[ny][nx] === ' ') {
            floor.tiles[ny][nx] = '#';
          }
        }
      }
    }
  }

  public render(): void {
    const ctx = this.ctx;
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect) return;
    const viewW = rect.width;
    const viewH = rect.height;

    const floor = this.cb.getFloor();
    const atlas = getSpriteAtlas();
    const pal = TILESET_PALETTE[floor.tileset] ?? TILESET_PALETTE.stone_crypt;
    const tilePx = BASE_TILE_PX * this.zoom;

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, viewW, viewH);

    // Subtle canvas bounds backdrop
    const mapX = -this.camX;
    const mapY = -this.camY;
    const mapW = floor.width * tilePx;
    const mapH = floor.height * tilePx;
    ctx.fillStyle = '#070a10';
    ctx.fillRect(mapX, mapY, mapW, mapH);
    ctx.strokeStyle = 'rgba(218, 180, 96, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mapX - 0.5, mapY - 0.5, mapW + 1, mapH + 1);

    const drawSprite = (key: SpriteKey, sx: number, sy: number, sizePx = tilePx) => {
      const sp = atlas.canvases[key];
      if (sp) ctx.drawImage(sp, 0, 0, 16, 16, sx, sy, sizePx, sizePx);
    };

    const showGrid = this.cb.getShowGrid();
    const unreachable = this.cb.getUnreachableKeys();

    // Pass 1: base tiles, grid, and unreachable highlights
    for (let y = 0; y < floor.height; y++) {
      const sy = y * tilePx - this.camY;
      if (sy + tilePx < 0 || sy > viewH) continue;
      for (let x = 0; x < floor.width; x++) {
        const sx = x * tilePx - this.camX;
        if (sx + tilePx < 0 || sx > viewW) continue;

        const ch = floor.tiles[y]?.[x] ?? ' ';
        if (ch !== ' ') {
          this.drawBaseTile(ctx, ch, sx, sy, tilePx, x, y, drawSprite, pal);
        }

        if (showGrid) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.lineWidth = 1;
          ctx.strokeRect(sx + 0.5, sy + 0.5, tilePx, tilePx);
        }

        const k = cellKey(x, y);
        if (unreachable.has(k)) {
          ctx.strokeStyle = '#ff5468';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 2, sy + 2, tilePx - 4, tilePx - 4);
        }
      }
    }

    // Pass 2: entities (drawn after tiles so 2×2 Huge monsters cleanly span all 4 tiles!)
    for (let y = 0; y < floor.height; y++) {
      const sy = y * tilePx - this.camY;
      if (sy + tilePx * 2 < 0 || sy > viewH) continue;
      for (let x = 0; x < floor.width; x++) {
        const sx = x * tilePx - this.camX;
        if (sx + tilePx * 2 < 0 || sx > viewW) continue;
        const ent = floor.entities[cellKey(x, y)];
        if (ent) {
          this.drawEntity(ctx, ent, sx, sy, tilePx, drawSprite);
        }
      }
    }

    // Selected cell highlight
    const sel = this.cb.getSelectedCell();
    if (sel) {
      const sx = sel.x * tilePx - this.camX;
      const sy = sel.y * tilePx - this.camY;
      ctx.strokeStyle = '#62e5ff';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx + 1, sy + 1, tilePx - 2, tilePx - 2);
    }

    // Drag ghost preview (Room / Corridor) or Hover cursor
    if (this.dragOrigin && this.hoverCell) {
      const tool = this.cb.getTool();
      if (tool === 'room') {
        const minX = Math.min(this.dragOrigin.x, this.hoverCell.x);
        const maxX = Math.max(this.dragOrigin.x, this.hoverCell.x);
        const minY = Math.min(this.dragOrigin.y, this.hoverCell.y);
        const maxY = Math.max(this.dragOrigin.y, this.hoverCell.y);
        ctx.fillStyle = 'rgba(255, 216, 89, 0.22)';
        ctx.fillRect(
          minX * tilePx - this.camX,
          minY * tilePx - this.camY,
          (maxX - minX + 1) * tilePx,
          (maxY - minY + 1) * tilePx
        );
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 2;
        ctx.strokeRect(
          minX * tilePx - this.camX + 1,
          minY * tilePx - this.camY + 1,
          (maxX - minX + 1) * tilePx - 2,
          (maxY - minY + 1) * tilePx - 2
        );
      } else if (tool === 'corridor') {
        const pts = this.getCorridorCells(
          this.dragOrigin.x,
          this.dragOrigin.y,
          this.hoverCell.x,
          this.hoverCell.y
        );
        ctx.fillStyle = 'rgba(98, 229, 255, 0.30)';
        for (const pt of pts) {
          ctx.fillRect(pt.x * tilePx - this.camX + 2, pt.y * tilePx - this.camY + 2, tilePx - 4, tilePx - 4);
        }
      }
    } else if (this.hoverCell) {
      const sx = this.hoverCell.x * tilePx - this.camX;
      const sy = this.hoverCell.y * tilePx - this.camY;
      ctx.strokeStyle = 'rgba(255, 216, 89, 0.85)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, tilePx - 2, tilePx - 2);
    }
  }

  private drawBaseTile(
    ctx: CanvasRenderingContext2D,
    ch: BaseTileGlyph,
    sx: number,
    sy: number,
    tilePx: number,
    x: number,
    y: number,
    drawSprite: (key: SpriteKey, sx: number, sy: number) => void,
    pal: { floorTint: string; wallTint: string }
  ): void {
    const floorVar = (`floor_${(x * 7 + y * 13) % 3}`) as SpriteKey;
    if (ch === '#') {
      drawSprite('wall', sx, sy);
      if (pal.wallTint !== 'rgba(0,0,0,0)') {
        ctx.fillStyle = pal.wallTint;
        ctx.fillRect(sx, sy, tilePx, tilePx);
      }
      return;
    }
    if (ch === '~') {
      drawSprite('chasm', sx, sy);
      return;
    }
    if (ch === '=') {
      drawSprite('bridge_closed', sx, sy);
      return;
    }
    if (ch === '%') {
      drawSprite('acid', sx, sy);
      return;
    }
    if (ch === 'R') {
      drawSprite('rubble_wall', sx, sy);
      return;
    }

    drawSprite(floorVar, sx, sy);
    if (pal.floorTint !== 'rgba(0,0,0,0)') {
      ctx.fillStyle = pal.floorTint;
      ctx.fillRect(sx, sy, tilePx, tilePx);
    }

    if (ch === 'w') {
      ctx.fillStyle = 'rgba(44, 126, 186, 0.52)';
      ctx.fillRect(sx, sy, tilePx, tilePx);
    } else if (ch === '+') {
      drawSprite('door_closed', sx, sy);
    } else if (ch === 'L') {
      drawSprite('door_locked', sx, sy);
    } else if (ch === 'S') {
      drawSprite('wall', sx, sy);
      ctx.strokeStyle = '#c89bff';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 3, sy + 3, tilePx - 6, tilePx - 6);
      ctx.fillStyle = '#e7cfff';
      ctx.font = `bold ${Math.max(10, Math.round(tilePx * 0.36))}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('S', sx + tilePx / 2, sy + tilePx * 0.65);
      ctx.textAlign = 'start';
    } else if (ch === 'G') {
      drawSprite('gate_closed', sx, sy);
    } else if (ch === '<') {
      drawSprite('stairs_up', sx, sy);
    } else if (ch === '>') {
      drawSprite('stairs_down', sx, sy);
    }
  }

  private drawEntity(
    ctx: CanvasRenderingContext2D,
    ent: EditorCellEntity,
    sx: number,
    sy: number,
    tilePx: number,
    drawSprite: (key: SpriteKey, sx: number, sy: number, sizePx?: number) => void
  ): void {
    switch (ent.kind) {
      case 'brazier':
        drawSprite('brazier_0', sx, sy);
        break;
      case 'chest':
        drawSprite('chest_closed', sx, sy);
        break;
      case 'chest_locked':
        drawSprite('chest_locked', sx, sy);
        break;
      case 'chest_relic':
        drawSprite('chest_locked', sx, sy);
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 2, sy + 2, tilePx - 4, tilePx - 4);
        break;
      case 'treasure_hoard': {
        const span = tilePx * 2;
        ctx.fillStyle = 'rgba(255, 216, 89, 0.16)';
        ctx.fillRect(sx + 1, sy + 1, span - 2, span - 2);
        drawSprite('hoard_pile', sx, sy, span);
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 1, sy + 1, span - 2, span - 2);
        ctx.fillStyle = 'rgba(24, 18, 6, 0.9)';
        ctx.fillRect(sx + 2, sy - 12, span - 4, 12);
        ctx.fillStyle = '#ffe07d';
        ctx.font = `bold ${Math.max(9, Math.round(tilePx * 0.25))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(
          ent.treasureType ? `HOARD ${ent.treasureType} · 2×2` : 'HOARD 2×2',
          sx + span / 2,
          sy - 3
        );
        ctx.textAlign = 'start';
        break;
      }
      case 'trap_pit':
      case 'trap_poison':
      case 'trap_gas':
        drawSprite('trap_detected', sx, sy);
        ctx.fillStyle = ent.kind === 'trap_pit' ? '#ff9447' : ent.kind === 'trap_poison' ? '#8fff6b' : '#c89bff';
        ctx.font = `bold ${Math.max(9, Math.round(tilePx * 0.28))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(
          ent.kind === 'trap_pit' ? 'PIT' : ent.kind === 'trap_poison' ? 'PSN' : 'GAS',
          sx + tilePx / 2,
          sy + tilePx - 3
        );
        ctx.textAlign = 'start';
        break;
      case 'oil_barrel':
        drawSprite('prop_oil_barrel', sx, sy);
        break;
      case 'note':
        drawSprite('prop_note', sx, sy);
        break;
      case 'shrine':
        drawSprite('prop_shrine', sx, sy);
        break;
      case 'lever':
        drawSprite('prop_lever_off', sx, sy);
        break;
      case 'key_cache':
        drawSprite('prop_key_cache', sx, sy);
        break;
      case 'alcove':
        drawSprite('prop_alcove', sx, sy);
        break;
      case 'portal': {
        drawSprite('portal_arcane', sx, sy);
        const tag = ent.portalShortLabel || 'PORTAL';
        ctx.font = `bold ${Math.max(9, Math.round(tilePx * 0.26))}px monospace`;
        const tw = ctx.measureText(tag).width + 8;
        ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
        ctx.fillRect(sx + tilePx / 2 - tw / 2, sy - 13, tw, 13);
        ctx.strokeStyle = '#62e5ff';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + tilePx / 2 - tw / 2, sy - 13, tw, 13);
        ctx.fillStyle = '#62e5ff';
        ctx.textAlign = 'center';
        ctx.fillText(tag, sx + tilePx / 2, sy - 3);
        ctx.textAlign = 'start';
        break;
      }
      case 'monster': {
        const spKey = (ent.monsterKind ?? 'goblin') as SpriteKey;
        const sz = MONSTER_TEMPLATES[ent.monsterKind ?? 'goblin']?.size ?? 1;
        const span = tilePx * sz;
        if (sz === 2) {
          ctx.fillStyle = 'rgba(255, 198, 86, 0.14)';
          ctx.fillRect(sx + 1, sy + 1, span - 2, span - 2);
          ctx.strokeStyle = '#ffb84d';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(sx + 1, sy + 1, span - 2, span - 2);
        }
        drawSprite(spKey, sx, sy, span);
        if (sz === 2) {
          ctx.fillStyle = 'rgba(18, 12, 8, 0.88)';
          ctx.fillRect(sx + 2, sy + span - 12, 26, 11);
          ctx.fillStyle = '#ffd859';
          ctx.font = 'bold 9px monospace';
          ctx.fillText('2×2', sx + 5, sy + span - 3);
        }
        if ((ent.sleepChancePct ?? 0) > 0) {
          const zTag = `ZzZ ${ent.sleepChancePct}%`;
          ctx.font = 'bold 9px monospace';
          const zw = ctx.measureText(zTag).width + 6;
          ctx.fillStyle = 'rgba(10, 20, 32, 0.92)';
          ctx.fillRect(sx + span - zw - 1, sy + 1, zw, 11);
          ctx.fillStyle = '#73ecff';
          ctx.fillText(zTag, sx + span - zw + 2, sy + 9);
        }
        break;
      }
      case 'boss': {
        const spKey = (ent.monsterKind ?? 'wight') as SpriteKey;
        const sz = MONSTER_TEMPLATES[ent.monsterKind ?? 'wight']?.size ?? 1;
        const span = tilePx * sz;
        if (sz === 2) {
          ctx.fillStyle = 'rgba(255, 84, 104, 0.14)';
          ctx.fillRect(sx + 1, sy + 1, span - 2, span - 2);
        }
        drawSprite(spKey, sx, sy, span);
        ctx.strokeStyle = '#ff5468';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 1, sy + 1, span - 2, span - 2);
        ctx.fillStyle = 'rgba(22, 8, 12, 0.9)';
        ctx.fillRect(sx + 2, sy - 12, span - 4, 12);
        ctx.fillStyle = '#ff6b7d';
        ctx.font = `bold ${Math.max(9, Math.round(tilePx * 0.25))}px monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(sz === 2 ? 'BOSS 2×2' : 'BOSS', sx + span / 2, sy - 3);
        ctx.textAlign = 'start';
        if ((ent.sleepChancePct ?? 0) > 0) {
          const zTag = `ZzZ ${ent.sleepChancePct}%`;
          ctx.font = 'bold 9px monospace';
          const zw = ctx.measureText(zTag).width + 6;
          ctx.fillStyle = 'rgba(10, 20, 32, 0.92)';
          ctx.fillRect(sx + span - zw - 1, sy + span - 12, zw, 11);
          ctx.fillStyle = '#73ecff';
          ctx.fillText(zTag, sx + span - zw + 2, sy + span - 4);
        }
        break;
      }
    }
  }
}
