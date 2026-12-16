import { GameController } from '../engine/gameController';
import { getCurrentDungeon, getCurrentFloor, getCurrentTown } from '../engine/world';
import { CLASS_META, getFactionLabel, getMemberAc, getRoleShortLabel } from '../engine/bxRules';
import { isWalkableTile } from '../engine/fov';
import { DungeonFloor, MonsterEntity, PartyMember } from '../engine/types';
import { BIOMES } from '../data/biomes';
import { getSpriteAtlas, SpriteKey } from './sprites';
import { WebGLPostProcessor } from './webglPost';
import { TownHotspotKind, TownRenderer } from './townRenderer';

const TILE_PX = 48;
const CRT_KEY = 'torch_and_dice_crt_on';
const FX_KEY = 'torch_and_dice_glsl_fx';

export class CanvasRenderer {
  private canvas: HTMLCanvasElement;
  private sceneCanvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private glPost: WebGLPostProcessor | null;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private heatBuffer = new Float32Array(8 * 4);
  private cameraX = 0;
  private cameraY = 0;
  private rafId: number | null = null;
  private hoveredTile: { x: number; y: number } | null = null;
  private mousePos: { x: number; y: number } | null = null;
  private townRenderer = new TownRenderer();
  public selectedTownHotspotId: string | null = null;
  public showRegionMap = false;
  public crtEnabled = false;
  public shaderFxEnabled = true;

  constructor(
    canvas: HTMLCanvasElement,
    private controller: GameController,
    private onTownHotspotClick?: (action: TownHotspotKind) => void
  ) {
    this.canvas = canvas;
    this.glPost = WebGLPostProcessor.tryCreate(canvas);
    if (this.glPost) {
      this.sceneCanvas = document.createElement('canvas');
    } else {
      this.sceneCanvas = canvas;
    }

    const ctx = this.sceneCanvas.getContext('2d');
    if (!ctx) throw new Error('Could not acquire 2D canvas context');
    this.ctx = ctx;

    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;

    try {
      this.crtEnabled = localStorage.getItem(CRT_KEY) === '1';
      this.shaderFxEnabled = localStorage.getItem(FX_KEY) !== '0';
    } catch {
      this.crtEnabled = false;
      this.shaderFxEnabled = true;
    }

    this.attachPointerListeners();
  }

  public isWebGLActive(): boolean {
    return this.glPost !== null;
  }

  public toggleShaderFx(): boolean {
    this.shaderFxEnabled = !this.shaderFxEnabled;
    try {
      localStorage.setItem(FX_KEY, this.shaderFxEnabled ? '1' : '0');
    } catch {
      // ignore
    }
    return this.shaderFxEnabled;
  }

  public toggleCrt(): boolean {
    this.crtEnabled = !this.crtEnabled;
    try {
      localStorage.setItem(CRT_KEY, this.crtEnabled ? '1' : '0');
    } catch {
      // ignore
    }
    return this.crtEnabled;
  }

  private attachPointerListeners(): void {
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mousePos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      this.hoveredTile = this.clientToTile(e.clientX, e.clientY);
      if (this.controller.state.world.currentLocation.kind === 'town' && !this.showRegionMap) {
        const tile = this.townRenderer.screenToTile(this.mousePos.x, this.mousePos.y, this.controller);
        this.canvas.style.cursor =
          tile && this.townRenderer.isInteractiveTile(tile.x, tile.y, this.controller)
            ? 'pointer'
            : 'crosshair';
      } else {
        this.canvas.style.cursor = 'crosshair';
      }
    });

    this.canvas.addEventListener('mouseleave', () => {
      this.hoveredTile = null;
      this.mousePos = null;
    });

    this.canvas.addEventListener('click', (e) => {
      if (this.controller.state.world.currentLocation.kind === 'town') {
        if (this.showRegionMap) {
          this.handleRegionMapClick(e.clientX, e.clientY);
        } else {
          const rect = this.canvas.getBoundingClientRect();
          const tile = this.townRenderer.screenToTile(
            e.clientX - rect.left,
            e.clientY - rect.top,
            this.controller
          );
          if (tile) {
            this.controller.handleTownTileClick(tile.x, tile.y);
          }
        }
        return;
      }
      const tile = this.clientToTile(e.clientX, e.clientY);
      if (tile) {
        this.controller.handleTileClick(tile.x, tile.y);
      }
    });
  }

  private clientToTile(clientX: number, clientY: number): { x: number; y: number } | null {
    const floor = getCurrentFloor(this.controller.state);
    if (!floor) return null;
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const worldX = px + this.cameraX;
    const worldY = py + this.cameraY;
    const tx = Math.floor(worldX / TILE_PX);
    const ty = Math.floor(worldY / TILE_PX);
    if (tx < 0 || ty < 0 || tx >= floor.width || ty >= floor.height) return null;
    return { x: tx, y: ty };
  }

  public start(): void {
    const loop = (now: number) => {
      this.resizeIfNeeded();
      this.controller.pruneTransientFx(now);
      this.controller.vfx.update(now);
      this.controller.tickTownAutoWalk(now);
      this.render(now);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private resizeIfNeeded(): void {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.floor(rect.width * dpr));
    const targetH = Math.max(1, Math.floor(rect.height * dpr));
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
    if (this.sceneCanvas !== this.canvas) {
      if (this.sceneCanvas.width !== targetW || this.sceneCanvas.height !== targetH) {
        this.sceneCanvas.width = targetW;
        this.sceneCanvas.height = targetH;
      }
    }
    const lw = Math.max(1, Math.floor(rect.width));
    const lh = Math.max(1, Math.floor(rect.height));
    if (this.lightCanvas.width !== lw || this.lightCanvas.height !== lh) {
      this.lightCanvas.width = lw;
      this.lightCanvas.height = lh;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
  }

  private render(now: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const viewW = rect.width;
    const viewH = rect.height;

    this.ctx.fillStyle = '#070a10';
    this.ctx.fillRect(0, 0, viewW, viewH);

    const isTown = this.controller.state.world.currentLocation.kind === 'town';
    if (isTown) {
      if (this.showRegionMap) {
        if (this.glPost) {
          // Clear sceneCanvas to transparent so GLSL ridged-FBM cartographic terrain renders cleanly underneath!
          this.ctx.clearRect(0, 0, viewW, viewH);
        }
        this.renderRegionMap(now, viewW, viewH, Boolean(this.glPost));
      } else {
        this.townRenderer.render(
          this.ctx,
          this.controller,
          now,
          viewW,
          viewH,
          this.mousePos,
          this.selectedTownHotspotId
        );
      }
      if (this.glPost) {
        this.glPost.present(this.sceneCanvas, {
          timeSec: now * 0.001,
          cameraX: 0,
          cameraY: 0,
          mode: this.showRegionMap ? 2 : 0,
          biomeIndex: 0,
          worldSeed: this.controller.state.world.seed,
          crtEnabled: this.crtEnabled,
          shaderFxEnabled: this.shaderFxEnabled,
          heatSources: this.heatBuffer,
          heatSourceCount: 0,
        });
      } else if (this.crtEnabled) {
        this.renderCrtOverlay(viewW, viewH);
      }
      return;
    }

    const floor = getCurrentFloor(this.controller.state);
    if (!floor) return;

    this.renderDungeon(floor, now, viewW, viewH);
    this.renderVignetteAndPostFx(viewW, viewH);
    this.renderMinimap(floor, viewW);
    this.renderHoverTooltip(floor, viewH);

    if (this.glPost) {
      const heatCount = this.collectHeatSources(floor, viewW, viewH);
      const currDungeon = getCurrentDungeon(this.controller.state);
      const biomeIndex =
        currDungeon?.theme === 'cavern' ? 1 : currDungeon?.theme === 'ruins' ? 2 : 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.glPost.present(this.sceneCanvas, {
        timeSec: now * 0.001,
        cameraX: Math.round(this.cameraX) * dpr,
        cameraY: Math.round(this.cameraY) * dpr,
        mode: 1,
        biomeIndex,
        worldSeed: this.controller.state.world.seed,
        crtEnabled: this.crtEnabled,
        shaderFxEnabled: this.shaderFxEnabled,
        heatSources: this.heatBuffer,
        heatSourceCount: heatCount,
      });
    }
  }

  private collectHeatSources(floor: DungeonFloor, viewW: number, viewH: number): number {
    let count = 0;
    const { visible } = this.controller.visibility;
    const camX = Math.round(this.cameraX);
    const camY = Math.round(this.cameraY);

    const push = (wx: number, wy: number, radiusPx: number, strengthPx: number) => {
      if (count >= 8) return;
      const sx = wx - camX;
      const sy = wy - camY;
      if (sx < -radiusPx || sy < -radiusPx || sx > viewW + radiusPx || sy > viewH + radiusPx) {
        return;
      }
      const base = count * 4;
      this.heatBuffer[base] = sx / Math.max(1, viewW);
      this.heatBuffer[base + 1] = sy / Math.max(1, viewH);
      this.heatBuffer[base + 2] = radiusPx / Math.max(1, viewH);
      this.heatBuffer[base + 3] = strengthPx;
      count += 1;
    };

    for (const br of floor.braziers) {
      if (!visible.has(`${br.x},${br.y}`)) continue;
      push(br.x * TILE_PX + TILE_PX / 2, br.y * TILE_PX + TILE_PX / 2, TILE_PX * 1.4, 2.2);
    }

    for (const h of floor.hazards ?? []) {
      if (h.kind === 'fire' && visible.has(`${h.x},${h.y}`)) {
        push(h.x * TILE_PX + TILE_PX / 2, h.y * TILE_PX + TILE_PX / 2, TILE_PX * 1.7, 3.2);
      }
    }

    for (const fl of this.controller.vfx.flashLights) {
      if (fl.rgb.startsWith('255, 130')) {
        push(fl.x * TILE_PX + TILE_PX / 2, fl.y * TILE_PX + TILE_PX / 2, TILE_PX * 2.2, 4.0);
      }
    }

    return count;
  }

  private memberSpriteKey(m: PartyMember): SpriteKey {
    if (m.kind === 'hero' && m.heroClass) return m.heroClass;
    return m.hirelingRole === 'porter' ? 'porter' : 'torchbearer';
  }

  private isSolidWallLike(floor: DungeonFloor, x: number, y: number): boolean {
    const t = floor.tiles[y]?.[x];
    return !t || t === 'void' || t === 'wall' || t === 'door_secret' || t === 'door_secret_oneway';
  }

  private renderDungeon(floor: DungeonFloor, now: number, viewW: number, viewH: number): void {
    const ctx = this.ctx;
    const atlas = getSpriteAtlas();
    const { visible } = this.controller.visibility;
    const currDungeon = getCurrentDungeon(this.controller.state);
    const biome = BIOMES[currDungeon?.theme ?? 'crypt'];

    const focus =
      this.controller.getActiveCombatMember() ?? this.controller.getLeader() ?? {
        x: floor.stairsUp.x,
        y: floor.stairsUp.y,
      };

    const desiredCamX = focus.x * TILE_PX + TILE_PX / 2 - viewW / 2;
    const desiredCamY = focus.y * TILE_PX + TILE_PX / 2 - viewH / 2;

    if (this.cameraX === 0 && this.cameraY === 0) {
      this.cameraX = desiredCamX;
      this.cameraY = desiredCamY;
    } else {
      this.cameraX += (desiredCamX - this.cameraX) * 0.16;
      this.cameraY += (desiredCamY - this.cameraY) * 0.16;
    }

    const shake = this.controller.vfx.getShakeOffset(now);
    const camX = Math.round(this.cameraX) + shake.x;
    const camY = Math.round(this.cameraY) + shake.y;

    const flicker = 0.93 + Math.sin(now * 0.011) * 0.045 + Math.sin(now * 0.027) * 0.025;
    const animFrame = Math.floor(now / 260) % 2;
    const bobOffset = Math.floor(now / 420) % 2 === 0 ? 0 : -2;

    const minTileX = Math.max(0, Math.floor(camX / TILE_PX) - 1);
    const maxTileX = Math.min(floor.width - 1, Math.ceil((camX + viewW) / TILE_PX) + 1);
    const minTileY = Math.max(0, Math.floor(camY / TILE_PX) - 1);
    const maxTileY = Math.min(floor.height - 1, Math.ceil((camY + viewH) / TILE_PX) + 1);

    // 1. Auto-Tiled 2.5D Stone Walls, Flagstones & Contact Drop Shadows
    for (let y = minTileY; y <= maxTileY; y++) {
      for (let x = minTileX; x <= maxTileX; x++) {
        if (!floor.explored[y][x]) continue;

        const tile = floor.tiles[y][x];
        if (tile === 'void') continue;

        const sx = x * TILE_PX - camX;
        const sy = y * TILE_PX - camY;

        let spriteKey: SpriteKey = 'floor_0';
        const isWallTile = tile === 'wall' || tile === 'door_secret' || tile === 'door_secret_oneway' || tile === 'rubble_wall';

        if (tile === 'rubble_wall') {
          spriteKey = 'rubble_wall';
        } else if (isWallTile) {
          // Auto-tile: brick front face if walkable space is directly south, else carved roof cap!
          const southTile = floor.tiles[y + 1]?.[x];
          const hasFloorSouth =
            southTile !== undefined &&
            (isWalkableTile(southTile) ||
              southTile === 'door_closed' ||
              southTile === 'door_false' ||
              southTile === 'door_locked' ||
              southTile === 'door_spiked' ||
              southTile === 'gate_closed' ||
              southTile === 'gate_open' ||
              southTile === 'chasm' ||
              southTile === 'bridge_closed');
          spriteKey = hasFloorSouth ? 'wall' : 'wall_top';
        } else if (tile === 'floor') {
          const variant = (x * 7 + y * 13) % 5;
          spriteKey = variant === 0 ? 'floor_1' : variant === 3 ? 'floor_2' : 'floor_0';
        } else if (tile === 'chasm') {
          spriteKey = 'chasm';
        } else if (tile === 'bridge_closed') {
          spriteKey = 'bridge_closed';
        } else if (tile === 'bridge_open') {
          spriteKey = 'bridge_open';
        } else if (tile === 'acid') {
          spriteKey = 'acid';
        } else if (tile === 'quickcrete') {
          spriteKey = 'quickcrete';
        } else if (tile === 'water_shallow') {
          spriteKey = 'water_shallow';
        } else if (tile === 'crystal_floor') {
          spriteKey = 'crystal_floor';
        } else if (tile === 'maze_white') {
          spriteKey = 'maze_white';
        } else if (tile === 'maze_black') {
          spriteKey = 'maze_black';
        } else if (tile === 'door_closed' || tile === 'door_false') {
          spriteKey = 'door_closed';
        } else if (tile === 'door_locked') {
          spriteKey = 'door_locked';
        } else if (tile === 'door_open') {
          spriteKey = 'door_open';
        } else if (tile === 'door_secret_open') {
          spriteKey = 'door_secret_open';
        } else if (tile === 'door_spiked') {
          spriteKey = 'door_spiked';
        } else if (tile === 'gate_closed') {
          spriteKey = 'gate_closed';
        } else if (tile === 'gate_open') {
          spriteKey = 'gate_open';
        } else if (tile === 'stairs_up') {
          spriteKey = 'stairs_up';
        } else if (tile === 'stairs_down') {
          spriteKey = 'stairs_down';
        }

        ctx.drawImage(atlas.canvases[spriteKey], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);

        // Biome stone wash
        if (biome.tileTint) {
          ctx.fillStyle = biome.tileTint;
          ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
        }

        // Subtle cyan glow on revealed secret passages so they never blend into normal doors
        if (tile === 'door_secret_open') {
          const glow = 0.22 + 0.14 * Math.sin(now * 0.005);
          ctx.strokeStyle = `rgba(98, 229, 255, ${(glow + 0.45).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        }

        // Highlight already-traced white tiles in The Looping Maze (Area 1-19)!
        if (tile === 'maze_white' && floor.mazeVisited?.includes(`${x},${y}`)) {
          ctx.fillStyle = floor.mazeSolved ? 'rgba(98, 229, 255, 0.34)' : 'rgba(255, 224, 125, 0.36)';
          ctx.fillRect(sx + 3, sy + 3, TILE_PX - 6, TILE_PX - 6);
          ctx.strokeStyle = floor.mazeSolved ? '#62e5ff' : '#ffd859';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 3, sy + 3, TILE_PX - 6, TILE_PX - 6);
        }

        // Crisp bevel highlights on roof-cap walls bordering walkable tiles
        if (spriteKey === 'wall_top') {
          ctx.fillStyle = 'rgba(130, 150, 185, 0.25)';
          if (!this.isSolidWallLike(floor, x, y - 1)) ctx.fillRect(sx, sy, TILE_PX, 3);
          if (!this.isSolidWallLike(floor, x - 1, y)) ctx.fillRect(sx, sy, 3, TILE_PX);
          if (!this.isSolidWallLike(floor, x + 1, y)) ctx.fillRect(sx + TILE_PX - 3, sy, 3, TILE_PX);
        }

        // 2.5D Wall-to-Floor Contact Drop Shadows (Heroes of Hammerwatch depth!)
        if (!isWallTile) {
          const wallNorth = this.isSolidWallLike(floor, x, y - 1);
          const wallWest = this.isSolidWallLike(floor, x - 1, y);
          const wallEast = this.isSolidWallLike(floor, x + 1, y);

          if (wallNorth) {
            ctx.fillStyle = 'rgba(5, 7, 12, 0.42)';
            ctx.fillRect(sx, sy, TILE_PX, 9);
            ctx.fillStyle = 'rgba(5, 7, 12, 0.18)';
            ctx.fillRect(sx, sy + 9, TILE_PX, 5);
          }
          if (wallWest) {
            ctx.fillStyle = 'rgba(5, 7, 12, 0.28)';
            ctx.fillRect(sx, sy, 7, TILE_PX);
          }

          // Subtle corner cobwebs in select room corners
          if (tile === 'floor' && wallNorth && wallWest && (x + y) % 3 === 0) {
            ctx.globalAlpha = 0.42;
            ctx.drawImage(atlas.canvases.cobweb_nw, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
            ctx.globalAlpha = 1;
          } else if (tile === 'floor' && wallNorth && wallEast && (x + y) % 4 === 1) {
            ctx.globalAlpha = 0.42;
            ctx.drawImage(atlas.canvases.cobweb_ne, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
            ctx.globalAlpha = 1;
          }
        }
      }
    }

    // 2. Props: Traps (with subtle visual tells before detection!), Interactive POIs, Braziers, Chests
    for (const trap of floor.traps) {
      if (!floor.explored[trap.y][trap.x]) continue;
      const sx = trap.x * TILE_PX - camX;
      const sy = trap.y * TILE_PX - camY;
      if (!trap.detected && !trap.triggered && !trap.disarmed) {
        // Subtle OSR environmental tells on visible untriggered traps (no unfair "gotcha" traps!)
        if (!visible.has(`${trap.x},${trap.y}`)) continue;
        if (trap.kind === 'pit') {
          // Faint hairline stone seam + pebble specks around slab edge
          ctx.fillStyle = 'rgba(8, 11, 18, 0.58)';
          ctx.fillRect(sx + 8, sy + 10, TILE_PX - 16, 2);
          ctx.fillRect(sx + 8, sy + TILE_PX - 12, TILE_PX - 16, 2);
          ctx.fillStyle = 'rgba(130, 145, 170, 0.35)';
          ctx.fillRect(sx + 10, sy + 12, 3, 2);
          ctx.fillRect(sx + TILE_PX - 15, sy + TILE_PX - 15, 2, 2);
        } else if (trap.kind === 'poison_needle') {
          // Tiny pinhole dots & faint greenish smudge
          ctx.fillStyle = 'rgba(10, 14, 18, 0.72)';
          ctx.fillRect(sx + 12, sy + 16, 3, 3);
          ctx.fillRect(sx + TILE_PX - 16, sy + 28, 3, 3);
          ctx.fillStyle = 'rgba(105, 224, 92, 0.32)';
          ctx.fillRect(sx + 15, sy + 17, 3, 2);
        } else {
          // Recessed vent grate slit + tiny rising pale-green mist pixel
          ctx.fillStyle = 'rgba(12, 18, 22, 0.72)';
          ctx.fillRect(sx + 16, sy + 20, 16, 3);
          ctx.fillRect(sx + 16, sy + 26, 16, 3);
          const wispY = sy + 18 - Math.round(((now * 0.015 + trap.x * 5) % 8));
          ctx.fillStyle = 'rgba(125, 255, 142, 0.42)';
          ctx.fillRect(sx + 22, wispY, 3, 3);
        }
        continue;
      }
      const sp = trap.triggered || trap.disarmed ? 'trap_triggered' : 'trap_detected';
      if (trap.disarmed) {
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
        ctx.restore();
      } else {
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
        if (trap.kind === 'gas_vent' && !trap.triggered) {
          ctx.fillStyle = 'rgba(125, 255, 142, 0.55)';
          ctx.fillRect(sx + 18, sy + 18, 12, 4);
        }
      }
    }

    // Interactive Dungeon POIs (Notes, Levers, Volatile Oil Casks, Shrines, Iron Key Caches, Toan Eggs, Obstacles)
    for (const prop of floor.props ?? []) {
      if (!floor.explored[prop.y]?.[prop.x]) continue;
      if (prop.used && (prop.kind === 'oil_barrel' || prop.kind === 'key_cache' || prop.kind === 'toan_egg' || prop.kind === 'obstacle')) continue;
      const sx = prop.x * TILE_PX - camX;
      const sy = prop.y * TILE_PX - camY;
      let sp: SpriteKey = 'prop_note';
      if (prop.kind === 'lever') sp = prop.used ? 'prop_lever_on' : 'prop_lever_off';
      else if (prop.kind === 'oil_barrel') sp = 'prop_oil_barrel';
      else if (prop.kind === 'shrine') sp = 'prop_shrine';
      else if (prop.kind === 'key_cache') sp = 'prop_key_cache';
      else if (prop.kind === 'toan_egg') sp = 'prop_toan_egg';
      else if (prop.kind === 'obstacle') sp = 'prop_obstacle';

      ctx.save();
      if (prop.used && (prop.kind === 'shrine' || prop.kind === 'note')) {
        ctx.globalAlpha = 0.58;
      }
      ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
      ctx.restore();

      // Subtle animated glint on unread notes, active shrines, and keys!
      if (!prop.used && visible.has(`${prop.x},${prop.y}`) && (prop.kind === 'shrine' || prop.kind === 'key_cache' || prop.kind === 'note' || prop.kind === 'obstacle')) {
        const spark = (now * 0.005 + prop.x * 2.1) % 6.28;
        const px = sx + 14 + Math.round((Math.sin(spark) * 0.5 + 0.5) * 18);
        const py = sy + 10 + Math.round((Math.cos(spark * 1.4) * 0.5 + 0.5) * 16);
        ctx.fillStyle = prop.kind === 'shrine' ? '#62e5ff' : '#ffe98a';
        ctx.fillRect(px, py, 3, 3);
      }
    }

    // Non-Linear Portals, Tentacle Elevators & Teleportation Eggs
    for (const portal of floor.portals ?? []) {
      if (!floor.explored[portal.y]?.[portal.x]) continue;
      const sx = portal.x * TILE_PX - camX;
      const sy = portal.y * TILE_PX - camY;
      const sp: SpriteKey = portal.kind === 'elevator' ? 'portal_elevator' : 'portal_arcane';
      ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
      const pulse = 0.35 + 0.3 * Math.sin(now * 0.006 + portal.x);
      ctx.strokeStyle =
        portal.kind === 'elevator'
          ? `rgba(255, 133, 208, ${pulse.toFixed(2)})`
          : `rgba(98, 229, 255, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
    }

    for (const br of floor.braziers) {
      if (!floor.explored[br.y][br.x]) continue;
      const sx = br.x * TILE_PX - camX;
      const sy = br.y * TILE_PX - camY;
      const sp: SpriteKey = animFrame === 0 ? 'brazier_0' : 'brazier_1';
      ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
    }

    for (const chest of floor.chests) {
      if (!floor.explored[chest.y][chest.x]) continue;
      const sx = chest.x * TILE_PX - camX;
      const sy = chest.y * TILE_PX - camY;
      const sp: SpriteKey = chest.opened
        ? 'chest_open'
        : chest.locked
          ? 'chest_locked'
          : 'chest_closed';
      ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);

      // Subtle iridescent sparkle on unopened magic vault chests!
      if (!chest.opened && chest.lootItem && visible.has(`${chest.x},${chest.y}`)) {
        const sparkPhase = (now * 0.004 + chest.x * 1.3) % 6.28;
        const px = sx + 12 + Math.round((Math.sin(sparkPhase) * 0.5 + 0.5) * 22);
        const py = sy + 10 + Math.round((Math.cos(sparkPhase * 1.3) * 0.5 + 0.5) * 18);
        ctx.fillStyle = Math.sin(sparkPhase * 2) > 0 ? '#ffe98a' : '#8ceeff';
        ctx.fillRect(px, py, 3, 3);
      }
    }

    // Lingering Oil Fire & Toxic Gas Hazard Tiles
    for (const h of floor.hazards ?? []) {
      if (!visible.has(`${h.x},${h.y}`)) continue;
      const sx = h.x * TILE_PX - camX;
      const sy = h.y * TILE_PX - camY;
      if (h.kind === 'fire') {
        const colors = ['#c93b3b', '#ff7b29', '#ffd859', '#fff6cc'];
        for (let i = 0; i < 6; i++) {
          const phase = now * 0.015 + i * 1.7 + h.x;
          const fx = sx + 8 + ((i * 7) % 30);
          const fy = sy + 18 + Math.round(Math.sin(phase) * 7);
          const fh = 8 + Math.round((Math.cos(phase * 1.3) * 0.5 + 0.5) * 10);
          ctx.fillStyle = colors[i % colors.length];
          ctx.fillRect(fx, fy - fh + 14, 5, fh);
        }
      } else if (h.kind === 'web') {
        ctx.fillStyle = 'rgba(220, 232, 248, 0.22)';
        ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        ctx.strokeStyle = 'rgba(235, 245, 255, 0.78)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        // Diagonal + cross spiderweb strands
        ctx.moveTo(sx + 4, sy + 4);
        ctx.lineTo(sx + TILE_PX - 4, sy + TILE_PX - 4);
        ctx.moveTo(sx + TILE_PX - 4, sy + 4);
        ctx.lineTo(sx + 4, sy + TILE_PX - 4);
        ctx.moveTo(sx + TILE_PX / 2, sy + 3);
        ctx.lineTo(sx + TILE_PX / 2, sy + TILE_PX - 3);
        ctx.moveTo(sx + 3, sy + TILE_PX / 2);
        ctx.lineTo(sx + TILE_PX - 3, sy + TILE_PX / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2, 11, 0, Math.PI * 2);
        ctx.stroke();
      } else if (h.kind === 'gas') {
        ctx.fillStyle = 'rgba(72, 200, 95, 0.24)';
        ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        for (let i = 0; i < 5; i++) {
          const phase = now * 0.008 + i * 2.1 + h.y;
          const gx = sx + 8 + Math.round((Math.sin(phase) * 0.5 + 0.5) * 26);
          const gy = sy + 8 + Math.round((Math.cos(phase * 1.2) * 0.5 + 0.5) * 26);
          ctx.fillStyle = i % 2 === 0 ? 'rgba(135, 255, 140, 0.58)' : 'rgba(84, 195, 102, 0.48)';
          ctx.fillRect(gx, gy, 6, 6);
        }
      }
    }

    // 3. Tactical Combat Grid Overlays
    if (this.controller.state.combat.active && this.controller.state.combat.phase === 'party') {
      const reachable = this.controller.getReachableTilesForActive().tiles;
      const targetables = this.controller.getTargetableTilesForActive();
      const isHealMode =
        this.controller.state.combat.actionMode === 'cast_cure' ||
        this.controller.state.combat.actionMode === 'cast_prot_evil' ||
        this.controller.state.combat.actionMode === 'cast_invis';

      for (const key of reachable.keys()) {
        const [tx, ty] = key.split(',').map(Number);
        const sx = tx * TILE_PX - camX;
        const sy = ty * TILE_PX - camY;
        ctx.fillStyle = 'rgba(72, 182, 255, 0.22)';
        ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        ctx.strokeStyle = 'rgba(110, 212, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
      }

      for (const key of targetables) {
        const [tx, ty] = key.split(',').map(Number);
        const sx = tx * TILE_PX - camX;
        const sy = ty * TILE_PX - camY;
        ctx.fillStyle = isHealMode ? 'rgba(88, 201, 107, 0.30)' : 'rgba(255, 86, 72, 0.30)';
        ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        ctx.strokeStyle = isHealMode ? 'rgba(120, 235, 140, 0.95)' : 'rgba(255, 110, 92, 0.95)';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
      }
    }

    if (this.hoveredTile && floor.explored[this.hoveredTile.y]?.[this.hoveredTile.x]) {
      const sx = this.hoveredTile.x * TILE_PX - camX;
      const sy = this.hoveredTile.y * TILE_PX - camY;
      ctx.strokeStyle = 'rgba(255, 224, 125, 0.62)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, TILE_PX - 2, TILE_PX - 2);
    }

    // 3b. Friendly Dungeon NPCs (Rescuables, Scouts, Hermits)
    for (const npc of floor.npcs ?? []) {
      if (npc.removed) continue;
      if (!visible.has(`${npc.x},${npc.y}`)) continue;
      const sx = npc.x * TILE_PX - camX;
      const sy = npc.y * TILE_PX - camY;
      const nBob = Math.floor((now + npc.x * 110) / 480) % 2 === 0 ? 0 : -2;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(sx + 10, sy + TILE_PX - 8, TILE_PX - 20, 5);
      const spKey = (npc.sprite in atlas.canvases ? npc.sprite : 'halfling') as keyof typeof atlas.canvases;
      ctx.drawImage(atlas.canvases[spKey], 0, 0, 16, 16, sx, sy + nBob, TILE_PX, TILE_PX);
      ctx.strokeStyle = 'rgba(255, 224, 102, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#ffe066';
      ctx.fillText('TALK', sx + 10, sy + 10);
    }

    // 4. Monsters (with gentle idle bob & lunge/recoil offsets!)
    for (const m of floor.monsters) {
      if (!m.alive) continue;
      if (!visible.has(`${m.x},${m.y}`)) continue;
      const off = this.controller.vfx.getEntityOffset(m.id, now);
      const mBob = m.asleep || (m.heldRounds ?? 0) > 0 ? 0 : (Math.floor((now + m.x * 130) / 480) % 2 === 0 ? 0 : -2);
      const sx = m.x * TILE_PX - camX + off.dx;
      const sy = m.y * TILE_PX - camY + off.dy;

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(sx + 10, sy + TILE_PX - 8, TILE_PX - 20, 5);

      const sprite = atlas.canvases[m.kind] ?? atlas.canvases.goblin;
      ctx.drawImage(sprite, 0, 0, 16, 16, sx, sy + mBob, TILE_PX, TILE_PX);

      if (m.boss) {
        // Iridescent opal/gold boss shimmer aura!
        const hue = (now * 0.09) % 360;
        ctx.strokeStyle = `hsl(${hue.toFixed(0)}, 85%, 65%)`;
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
      }

      if (m.hp < m.maxHp) {
        const ratio = Math.max(0, m.hp / m.maxHp);
        ctx.fillStyle = '#141923';
        ctx.fillRect(sx + 6, sy + 2, TILE_PX - 12, 5);
        ctx.fillStyle = '#e04f4f';
        ctx.fillRect(sx + 7, sy + 3, Math.round((TILE_PX - 14) * ratio), 3);
      }

      if (m.asleep) {
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = '#73ecff';
        ctx.fillText('ZzZ', sx + TILE_PX - 24, sy + 12);
      } else if ((m.heldRounds ?? 0) > 0) {
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = '#ffe98a';
        ctx.fillText('HELD', sx + 8, sy + 12);
      } else if (m.fleeing) {
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = '#ffd859';
        ctx.fillText('FLEE', sx + 8, sy + 11);
      } else if (m.disposition === 'wary') {
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = m.friendlyReaction ? '#62e5ff' : '#ffd859';
        ctx.fillText('? WARY', sx + 2, sy + 11);
      } else if (m.disposition === 'truce') {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#7dffb2';
        ctx.fillText('TRUCE', sx + 6, sy + 11);
      } else if (m.disposition === 'surrendered') {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#ffe98a';
        ctx.fillText('YIELD', sx + 6, sy + 11);
      }
    }

    // 5. Living Party Members (with idle bob, magic aura, and lunge/recoil offsets)
    const activeId = this.controller.state.combat.activeMemberId;
    const living = this.controller.getLivingParty();
    for (let i = living.length - 1; i >= 0; i--) {
      const m = living[i];
      const off = this.controller.vfx.getEntityOffset(m.id, now);
      const pBob = (m.paralyzedRounds ?? 0) > 0 ? 0 : i % 2 === 0 ? bobOffset : -bobOffset;
      const sx = m.x * TILE_PX - camX + off.dx;
      const sy = m.y * TILE_PX - camY + off.dy;

      if (this.controller.state.combat.active && m.id === activeId) {
        ctx.fillStyle = 'rgba(255, 216, 89, 0.24)';
        ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
      }

      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(sx + 10, sy + TILE_PX - 8, TILE_PX - 20, 5);

      const sp = this.memberSpriteKey(m);
      // Mirror Image phantom decoys shimmer slightly offset beside the caster
      if ((m.mirrorImages ?? 0) > 0) {
        const echoShift = Math.round(Math.sin(now * 0.008) * 5) + 6;
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx - echoShift, sy + pBob, TILE_PX, TILE_PX);
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx + echoShift, sy + pBob, TILE_PX, TILE_PX);
        ctx.restore();
      }
      if (m.invisible) {
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy + pBob, TILE_PX, TILE_PX);
        ctx.restore();
      } else {
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy + pBob, TILE_PX, TILE_PX);
      }

      // Protection from Evil golden halo
      if ((m.protEvilRounds ?? 0) > 0) {
        ctx.strokeStyle = 'rgba(255, 224, 102, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2, 22, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Arcane Shield aura ring
      if ((m.shieldBuffRounds ?? 0) > 0) {
        ctx.strokeStyle = 'rgba(103, 220, 255, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2, 20, 0, Math.PI * 2);
        ctx.stroke();
      }

      if ((m.paralyzedRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#c89bff';
        ctx.fillText('PARA', sx + 10, sy + 10);
      } else if (m.poisoned) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#6be04c';
        ctx.fillText('PSN', sx + 14, sy + 10);
      } else if (m.invisible) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#9ad8ff';
        ctx.fillText('INV', sx + 14, sy + 10);
      } else if ((m.mirrorImages ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#67dcff';
        ctx.fillText(`IMGx${m.mirrorImages}`, sx + 8, sy + 10);
      } else if (m.guarding || (m.shieldBuffRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#7fd4ff';
        ctx.fillText((m.shieldBuffRounds ?? 0) > 0 ? 'SHD' : 'GRD', sx + 12, sy + 10);
      } else if ((m.protEvilRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#ffe98a';
        ctx.fillText('PROT', sx + 10, sy + 10);
      }
    }

    // 6. Smooth Dynamic Colored Lightmap Compositing (Heroes of Hammerwatch Lighting!)
    this.renderDynamicLightmap(floor, camX, camY, viewW, viewH, flicker, now, biome.torchTintRgb);

    // 7. Ambient Dust Motes Drifting in Torchlight
    this.renderDustMotes(now, camX, camY, viewW, viewH);

    // 8. Legacy Effects + New Crisp Pixel Particle & Weapon Slash VFX
    for (const fx of this.controller.effects) {
      const t = Math.min(1, (now - fx.createdAt) / fx.durationMs);
      const x1 = fx.fromX * TILE_PX + TILE_PX / 2 - camX;
      const y1 = fx.fromY * TILE_PX + TILE_PX / 2 - camY;
      const x2 = fx.toX * TILE_PX + TILE_PX / 2 - camX;
      const y2 = fx.toY * TILE_PX + TILE_PX / 2 - camY;

      if (fx.kind === 'hit_flash') {
        ctx.fillStyle = fx.color;
        ctx.globalAlpha = (1 - t) * 0.55;
        ctx.fillRect(x2 - TILE_PX / 2 + 4, y2 - TILE_PX / 2 + 4, TILE_PX - 8, TILE_PX - 8);
        ctx.globalAlpha = 1;
      } else if (fx.kind === 'spell_arc' || fx.kind === 'oil_burst') {
        const px = x1 + (x2 - x1) * t;
        const py = y1 + (y2 - y1) * t - Math.sin(t * Math.PI) * 26;
        // Glowing trail
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(x1 + (px - x1) * 0.5, y1 + (py - y1) * 0.5);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(px) - 3, Math.round(py) - 3, 6, 6);
        ctx.fillStyle = fx.color;
        ctx.fillRect(Math.round(px) - 5, Math.round(py) - 5, 10, 10);
      } else if (fx.kind === 'turn_wave') {
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 4;
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        ctx.arc(x1, y1, TILE_PX * (0.6 + t * 3.6), 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    this.controller.vfx.render(ctx, camX, camY, now);

    // 9. Crisp Floating Damage & Status Numbers
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    for (const ft of this.controller.floatingTexts) {
      const t = Math.min(1, (now - ft.createdAt) / ft.durationMs);
      const fx = ft.x * TILE_PX + TILE_PX / 2 - camX;
      const fy = ft.y * TILE_PX + 10 - t * 30 - camY;
      ctx.globalAlpha = Math.max(0, 1 - t * 0.9);
      ctx.fillStyle = '#090c12';
      ctx.fillText(ft.text, fx + 2, fy + 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, fx, fy);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'start';
  }

  /** Authentic 1981 B/X Infravision thermal classification: warm-blooded & fiery creatures glow red/orange; undead, oozes, constructs & cold-blooded vermin stay cold blue-gray! */
  private getMonsterThermalClass(m: MonsterEntity): 'hot' | 'warm' | 'cold' {
    if (m.kind === 'red_dragon' || m.kind === 'lava_lizard') return 'hot';
    if (m.undead || m.faction === 'ooze') return 'cold';
    const coldKinds = new Set([
      'living_statue',
      'gargoyle',
      'archer_bush',
      'vampire_rose',
      'sirenflower',
      'giant_spider',
      'giant_centipede',
      'fire_beetle',
      'cave_locust',
      'killer_bee',
      'robber_fly',
      'carrion_crawler',
      'spitting_cobra',
      'lizard_man',
      'basilisk',
      'troglodyte',
      'steam_weevil',
      'mineral_muncher',
      'octo_mass',
      'toan',
      'giant_tentacle',
      'decapus',
      'shrieker',
      'zargon',
    ]);
    if (coldKinds.has(m.kind)) return 'cold';
    return 'warm';
  }

  /**
   * Smooth offscreen colored lightmap composited via 'multiply' + additive bloom.
   * Respects line-of-sight visibility while creating rich warm-vs-cool shadows —
   * and switches to authentic 1981 B/X Thermal Infravision (cold blue-gray stone + crimson heat signatures) in Pitch Darkness!
   */
  private renderDynamicLightmap(
    floor: DungeonFloor,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    flicker: number,
    now: number,
    torchRgb: string
  ): void {
    const lctx = this.lightCtx;
    const { visible } = this.controller.visibility;
    const currDungeon = getCurrentDungeon(this.controller.state);
    const theme = currDungeon?.theme ?? 'crypt';
    const inDark = this.controller.isPartyInDarkness();
    const living = this.controller.getLivingParty();
    const hasPartyInfra = living.some(
      (m) => m.heroClass && CLASS_META[m.heroClass].hasInfravision
    );

    // 1981 B/X Pitch Darkness / Infravision: Desaturate the entire dungeon canvas to stark monochrome BEFORE lighting!
    if (inDark) {
      this.ctx.save();
      this.ctx.globalCompositeOperation = 'saturation';
      this.ctx.fillStyle = '#808080';
      this.ctx.fillRect(0, 0, viewW, viewH);
      this.ctx.restore();
    }

    // Cool/eerie biome ambient darkness base — drops to oppressive pitch black when out of light!
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = inDark
      ? '#030408'
      : theme === 'cavern'
        ? '#261a14'
        : theme === 'ruins'
          ? '#142620'
          : theme === 'pit'
            ? '#1c122b'
            : '#161e33';
    lctx.fillRect(0, 0, viewW, viewH);

    // Paint smooth radial lights additively onto the lightmap
    lctx.globalCompositeOperation = 'lighter';

    const paintRadial = (wx: number, wy: number, radiusPx: number, innerColor: string) => {
      const sx = wx - camX;
      const sy = wy - camY;
      if (sx + radiusPx < 0 || sy + radiusPx < 0 || sx - radiusPx > viewW || sy - radiusPx > viewH) {
        return;
      }
      const g = lctx.createRadialGradient(sx, sy, 6, sx, sy, radiusPx);
      g.addColorStop(0, innerColor);
      g.addColorStop(0.55, innerColor.replace(/[\d.]+\)$/, '0.45)'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.fillRect(sx - radiusPx, sy - radiusPx, radiusPx * 2, radiusPx * 2);
    };

    const hasMagicLight =
      !inDark &&
      this.controller.state.supplies.torchTurnsLeft <= 0 &&
      ((this.controller.state.supplies.lightSpellTurns ?? 0) > 0 ||
        this.controller.hasPartyTrait('glowing_light') ||
        this.controller.hasPartyTrait('revealing'));
    const activeLightRgb = hasMagicLight ? '160, 224, 255' : torchRgb;
    const torchRadiusPx = this.controller.getTorchLightRadius() * TILE_PX * 1.05 * flicker;

    for (const m of living) {
      const cx = m.x * TILE_PX + TILE_PX / 2;
      const cy = m.y * TILE_PX + TILE_PX / 2;
      if (inDark) {
        // 1981 B/X Thermal Infravision: Dwarves & Elves sense cold blue-gray stonework outlines; Humans are blind beyond arm's reach!
        const hasInfra = Boolean(m.heroClass && CLASS_META[m.heroClass].hasInfravision);
        if (hasInfra) {
          paintRadial(cx, cy, TILE_PX * 2.35, 'rgba(92, 126, 198, 0.78)');
        } else {
          paintRadial(cx, cy, TILE_PX * 0.9, 'rgba(52, 62, 88, 0.34)');
        }
      } else {
        const isBearer = m.kind === 'hireling' && m.hirelingRole === 'torchbearer';
        const r = isBearer ? torchRadiusPx * 1.15 : torchRadiusPx * 0.85;
        paintRadial(cx, cy, r, `rgba(${activeLightRgb}, 0.92)`);

        // Subtle cool arcane shimmer on magic weapons/shield only when not in pitch darkness
        if ((m.weaponMagicBonus ?? 0) > 0 || (m.shieldBuffRounds ?? 0) > 0) {
          paintRadial(cx, cy, TILE_PX * 1.6, 'rgba(95, 205, 255, 0.35)');
        }
      }
    }

    // Warm flickering Braziers & Lingering Oil Fire Tiles
    for (const br of floor.braziers) {
      if (!visible.has(`${br.x},${br.y}`)) continue;
      paintRadial(
        br.x * TILE_PX + TILE_PX / 2,
        br.y * TILE_PX + TILE_PX / 2,
        TILE_PX * 3.4 * flicker,
        'rgba(255, 165, 65, 0.92)'
      );
    }
    for (const h of floor.hazards ?? []) {
      if (h.kind === 'fire' && visible.has(`${h.x},${h.y}`)) {
        paintRadial(
          h.x * TILE_PX + TILE_PX / 2,
          h.y * TILE_PX + TILE_PX / 2,
          TILE_PX * 3.2 * flicker,
          'rgba(255, 130, 35, 0.95)'
        );
      }
    }

    // Dynamic Colored Spell / Combat Flash Lights
    for (const fl of this.controller.vfx.flashLights) {
      const t = Math.min(1, (now - fl.createdAt) / fl.durationMs);
      const alpha = Math.max(0, (1 - t) * fl.intensity);
      paintRadial(
        fl.x * TILE_PX + TILE_PX / 2,
        fl.y * TILE_PX + TILE_PX / 2,
        fl.radius * TILE_PX,
        `rgba(${fl.rgb}, ${alpha.toFixed(2)})`
      );
    }

    // Re-mask out-of-FOV explored tiles cleanly so Fog of War remains strictly faithful
    lctx.globalCompositeOperation = 'source-over';
    const minTileX = Math.max(0, Math.floor(camX / TILE_PX) - 1);
    const maxTileX = Math.min(floor.width - 1, Math.ceil((camX + viewW) / TILE_PX) + 1);
    const minTileY = Math.max(0, Math.floor(camY / TILE_PX) - 1);
    const maxTileY = Math.min(floor.height - 1, Math.ceil((camY + viewH) / TILE_PX) + 1);

    for (let y = minTileY; y <= maxTileY; y++) {
      for (let x = minTileX; x <= maxTileX; x++) {
        if (!floor.explored[y][x]) continue;
        if (!visible.has(`${x},${y}`)) {
          lctx.fillStyle = inDark ? '#0b0f1c' : '#2d3548';
          lctx.fillRect(x * TILE_PX - camX, y * TILE_PX - camY, TILE_PX, TILE_PX);
        }
      }
    }

    // Composite Lightmap onto main canvas with MULTIPLY!
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'multiply';
    this.ctx.drawImage(this.lightCanvas, 0, 0, viewW, viewH);

    // 1981 B/X Thermal Infravision Heat Signatures: Warm-blooded living creatures glow crimson/amber against cold blue-gray stone; undead & oozes stay cold!
    if (inDark && hasPartyInfra) {
      this.ctx.globalCompositeOperation = 'lighter';
      const heatPulse = 0.88 + Math.sin(now * 0.006) * 0.12;
      const paintHeatBody = (tx: number, ty: number, intensity: 'warm' | 'hot') => {
        const sx = tx * TILE_PX + TILE_PX / 2 - camX;
        const sy = ty * TILE_PX + TILE_PX / 2 - camY;
        const rOuter = (intensity === 'hot' ? TILE_PX * 1.35 : TILE_PX * 0.82) * heatPulse;
        const g = this.ctx.createRadialGradient(sx, sy, 3, sx, sy, rOuter);
        if (intensity === 'hot') {
          g.addColorStop(0, 'rgba(255, 210, 90, 0.72)');
          g.addColorStop(0.45, 'rgba(255, 78, 30, 0.52)');
          g.addColorStop(1, 'rgba(180, 16, 20, 0)');
        } else {
          g.addColorStop(0, 'rgba(255, 118, 42, 0.56)');
          g.addColorStop(0.52, 'rgba(220, 32, 36, 0.36)');
          g.addColorStop(1, 'rgba(160, 12, 24, 0)');
        }
        this.ctx.fillStyle = g;
        this.ctx.fillRect(sx - rOuter, sy - rOuter, rOuter * 2, rOuter * 2);
      };

      // Living warm-blooded party members glow softly red/orange to Dwarven & Elven thermal sight
      for (const m of living) {
        paintHeatBody(m.x, m.y, 'warm');
      }
      // Living Dungeon NPCs glow warm
      for (const npc of floor.npcs ?? []) {
        if (npc.removed || !visible.has(`${npc.x},${npc.y}`)) continue;
        paintHeatBody(npc.x, npc.y, 'warm');
      }
      // Visible Monsters: Warm-blooded glow red/orange, Fire creatures blaze amber-white, Undead/Oozes/Constructs remain COLD!
      for (const mon of floor.monsters) {
        if (!mon.alive || !visible.has(`${mon.x},${mon.y}`)) continue;
        const thermal = this.getMonsterThermalClass(mon);
        if (thermal !== 'cold') {
          paintHeatBody(mon.x, mon.y, thermal);
        }
      }
    }

    // Subtle additive warm bloom around braziers & active spell flashes
    this.ctx.globalCompositeOperation = 'lighter';
    for (const br of floor.braziers) {
      if (!visible.has(`${br.x},${br.y}`)) continue;
      const sx = br.x * TILE_PX + TILE_PX / 2 - camX;
      const sy = br.y * TILE_PX + TILE_PX / 2 - camY;
      const bg = this.ctx.createRadialGradient(sx, sy, 2, sx, sy, TILE_PX * 1.4 * flicker);
      bg.addColorStop(0, 'rgba(255, 180, 75, 0.24)');
      bg.addColorStop(1, 'rgba(255, 120, 20, 0)');
      this.ctx.fillStyle = bg;
      this.ctx.fillRect(sx - TILE_PX * 1.5, sy - TILE_PX * 1.5, TILE_PX * 3, TILE_PX * 3);
    }
    this.ctx.restore();
  }

  private renderDustMotes(now: number, camX: number, camY: number, viewW: number, viewH: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(255, 226, 158, 0.28)';
    for (let i = 0; i < 18; i++) {
      const seed = i * 97.3;
      const wx = ((seed * 31 + now * 0.012 * (1 + (i % 3) * 0.25)) % (viewW + 120)) - 60;
      const wy = ((seed * 53 + Math.sin(now * 0.001 + i) * 28) % (viewH + 80)) - 40;
      const px = Math.round((wx - (camX * 0.12) % viewW + viewW) % viewW);
      const py = Math.round((wy - (camY * 0.12) % viewH + viewH) % viewH);
      ctx.fillRect(px, py, 2, 2);
    }
  }

  private renderVignetteAndPostFx(viewW: number, viewH: number): void {
    const ctx = this.ctx;
    const vg = ctx.createRadialGradient(
      viewW / 2,
      viewH / 2,
      Math.min(viewW, viewH) * 0.34,
      viewW / 2,
      viewH / 2,
      Math.max(viewW, viewH) * 0.72
    );
    vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vg.addColorStop(1, 'rgba(4, 6, 11, 0.48)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, viewW, viewH);

    if (this.crtEnabled && !this.glPost) {
      this.renderCrtOverlay(viewW, viewH);
    }
  }

  private renderCrtOverlay(viewW: number, viewH: number): void {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
    for (let y = 0; y < viewH; y += 3) {
      ctx.fillRect(0, y, viewW, 1);
    }
  }

  private renderMinimap(floor: DungeonFloor, viewW: number): void {
    const ctx = this.ctx;
    const cell = 4;
    const pad = 6;
    const mapW = floor.width * cell;
    const mapH = floor.height * cell;
    const ox = viewW - mapW - pad * 2 - 10;
    const oy = 10;

    ctx.fillStyle = 'rgba(11, 15, 24, 0.86)';
    ctx.fillRect(ox - pad, oy - pad, mapW + pad * 2, mapH + pad * 2);
    ctx.strokeStyle = '#c99a3b';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - pad, oy - pad, mapW + pad * 2, mapH + pad * 2);

    const { visible } = this.controller.visibility;

    for (let y = 0; y < floor.height; y++) {
      for (let x = 0; x < floor.width; x++) {
        if (!floor.explored[y][x]) continue;
        const tile = floor.tiles[y][x];
        if (tile === 'void') continue;

        let color = '#334057';
        if (tile === 'wall' || tile === 'door_secret' || tile === 'door_secret_oneway' || tile === 'rubble_wall') color = '#5b6a85';
        else if (tile === 'chasm' || tile === 'bridge_closed') color = '#1c0f2b';
        else if (tile === 'bridge_open') color = '#966338';
        else if (tile === 'acid') color = '#3ab54a';
        else if (tile === 'quickcrete') color = '#bf936f';
        else if (tile === 'water_shallow') color = '#2e68a8';
        else if (tile === 'crystal_floor') color = '#7ae4ff';
        else if (tile === 'maze_white') color = '#dbe4f0';
        else if (tile === 'maze_black') color = '#161b26';
        else if (tile === 'door_closed' || tile === 'door_false' || tile === 'door_locked' || tile === 'door_spiked') color = '#c98b3c';
        else if (tile === 'door_open' || tile === 'gate_open') color = '#735334';
        else if (tile === 'gate_closed') color = '#9ba8bd';
        else if (tile === 'door_secret_open') color = '#62e5ff';
        else if (tile === 'stairs_up') color = '#ffd859';
        else if (tile === 'stairs_down') color = '#ff6e59';

        ctx.fillStyle = color;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
      }
    }

    for (const portal of floor.portals ?? []) {
      if (!floor.explored[portal.y]?.[portal.x]) continue;
      ctx.fillStyle = portal.kind === 'elevator' ? '#ff85d0' : '#62e5ff';
      ctx.fillRect(ox + portal.x * cell, oy + portal.y * cell, cell, cell);
    }

    for (const c of floor.chests) {
      if (c.opened || !floor.explored[c.y][c.x]) continue;
      ctx.fillStyle = '#ffe07d';
      ctx.fillRect(ox + c.x * cell, oy + c.y * cell, cell, cell);
    }

    for (const m of floor.monsters) {
      if (!m.alive || !visible.has(`${m.x},${m.y}`)) continue;
      ctx.fillStyle = m.boss ? '#ff3b3b' : '#ff6b6b';
      ctx.fillRect(ox + m.x * cell, oy + m.y * cell, cell, cell);
    }

    for (const p of this.controller.getLivingParty()) {
      ctx.fillStyle = '#67dcff';
      ctx.fillRect(ox + p.x * cell, oy + p.y * cell, cell, cell);
    }
  }

  private renderHoverTooltip(floor: DungeonFloor, viewH: number): void {
    if (!this.hoveredTile) return;
    const { x, y } = this.hoveredTile;
    if (!floor.explored[y]?.[x]) return;

    const { visible } = this.controller.visibility;
    let text = '';

    const mon = floor.monsters.find((m) => m.alive && m.x === x && m.y === y);
    if (mon && visible.has(`${x},${y}`)) {
      const traits: string[] = [getFactionLabel(mon.faction)];
      if (mon.boss) traits.push('BOSS');
      if (mon.disposition === 'wary') traits.push('WARY (Parley!)');
      else if (mon.disposition === 'truce') traits.push('TRUCE (Pass through freely)');
      else if (mon.disposition === 'surrendered') traits.push('SURRENDERED (Pass through freely)');
      if (mon.range > 1) traits.push(`Ranged ${mon.range}`);
      if (mon.special === 'paralyze') traits.push('Paralyze');
      if (mon.special === 'poison' || mon.special === 'assassin_venom') traits.push('Venom');
      if (mon.special === 'petrify_gaze') traits.push('Petrify Gaze');
      if (mon.special === 'gravel_cone') traits.push('Gravel Cone AoE');
      if (mon.special === 'blind_coals') traits.push('Blinding Coals');
      if (mon.special === 'psionic_maw') traits.push('Psionic Maw');
      if (mon.special === 'summon_tentacle') traits.push('Summons Tentacles');
      if (mon.resistMundane === 'immune') traits.push('IMMUNE TO MUNDANE STEEL');
      else if (mon.resistMundane === 'half') traits.push('Half Mundane Dmg');
      if (mon.recoilThreshold) traits.push(`Recoils at ${mon.recoilThreshold}+ dmg`);
      if ((mon.channelingRounds ?? 0) > 0) traits.push('CHANTING (Hit to Interrupt!)');
      if (mon.asleep) traits.push('ASLEEP');
      if ((mon.heldRounds ?? 0) > 0) traits.push('HELD');
      if (mon.fleeing) traits.push('FLEEING');
      text = `${mon.name} | HP ${mon.hp}/${mon.maxHp} | AC ${mon.ac}${traits.length ? ` | ${traits.join(', ')}` : ''}`;
    }

    if (!text) {
      const hero = this.controller.getLivingParty().find((p) => p.x === x && p.y === y);
      if (hero) {
        text = `${hero.name} (${getRoleShortLabel(hero)} Lv${hero.level}) | HP ${hero.hp}/${hero.maxHp} | AC ${getMemberAc(hero)}`;
      }
    }

    if (!text) {
      const chest = floor.chests.find((c) => c.x === x && c.y === y);
      if (chest) {
        text = chest.opened
          ? 'Looted Treasure Chest'
          : chest.locked
            ? 'Locked Treasure Chest (Click or Bump to Pick/Force)'
            : 'Treasure Chest (Click or Bump to Open)';
      }
    }

    if (!text) {
      const portal = (floor.portals ?? []).find((p) => p.x === x && p.y === y);
      if (portal) {
        text = `${portal.name} — Click or Press [E] to travel${portal.requiredKeyName ? ` (Requires ${portal.requiredKeyName})` : ''}`;
      }
    }

    if (!text) {
      const prop = (floor.props ?? []).find(
        (p) => p.x === x && p.y === y && (!p.used || p.kind === 'note' || p.kind === 'lever' || p.kind === 'shrine')
      );
      if (prop) {
        if (prop.kind === 'oil_barrel' && !prop.used) {
          text = `${prop.name} — Click (range 4) or Attack/Oil in combat for 3x3 fire blast!`;
        } else if (prop.kind === 'lever') {
          text = prop.used
            ? `${prop.name} (Pulled — Shortcut Portcullis Raised)`
            : `${prop.name} — Click or Bump [F] to raise barred shortcut portcullis`;
        } else if (prop.kind === 'note') {
          text = `${prop.name} — Click or Bump [F] to read clue`;
        } else if (prop.kind === 'key_cache' && !prop.used) {
          text = `${prop.name} — Click or Bump [F] to take ${prop.keyName ?? 'Iron Key'}`;
        } else if (prop.kind === 'toan_egg' && !prop.used) {
          text = `${prop.name} — Click or Bump [F] to smash before a Yellow Priest hatches it!`;
        } else if (prop.kind === 'obstacle' && !prop.used) {
          text = `${prop.name} — Click or Bump to inspect crossing options!`;
        } else if (prop.kind === 'shrine') {
          text = prop.used ? `${prop.name} (Spent)` : `${prop.name} — Click or Bump [F] to inspect`;
        }
      }
    }

    if (!text) {
      const trap = floor.traps.find((t) => (t.detected || t.triggered || t.disarmed) && t.x === x && t.y === y);
      if (trap) {
        const thief = this.controller.getLivingHeroes().find((m) => m.heroClass === 'thief');
        const disarmHint = thief
          ? `Click or [R] to Disarm (${this.controller.getThiefDisarmChance(thief)}%)`
          : 'Needs Thief to Disarm';
        text = trap.disarmed
          ? 'Disarmed Trap (Safe)'
          : trap.triggered
            ? 'Triggered Trap'
            : trap.kind === 'poison_needle'
              ? `Detected Poison Needle Trap — ${disarmHint}`
              : trap.kind === 'gas_vent'
                ? `Detected Gas Vent Trap — ${disarmHint}`
                : `Detected Pit Trap — ${disarmHint}`;
      }
    }

    if (!text) {
      const tile = floor.tiles[y][x];
      if (tile === 'door_locked') text = 'Locked Iron-Bound Door (Iron Key, Thief Pick, or STR Force — [L] Listen)';
      else if (tile === 'door_spiked') text = 'Spiked Door (Blocks Monsters — Bump to Pry Open)';
      else if (tile === 'door_closed' || tile === 'door_false') text = 'Closed Wooden Door (Bump to Open · [L] Listen)';
      else if (tile === 'water_shallow') text = 'Cold Underground Pool (Overloaded delvers risk undertow!)';
      else if (tile === 'crystal_floor') text = 'Sparkling Crystalline Floor — Faint arcane hum vibrates beneath your boots';
      else if (tile === 'gate_closed') text = 'Barred Iron Portcullis (See-Through — Find Wall Lever to Open · [L] Listen)';
      else if (tile === 'gate_open') text = 'Raised Shortcut Portcullis (Open)';
      else if (tile === 'door_secret_open') text = 'Secret Passage (Hidden Door Revealed)';
      else if (tile === 'stairs_up') text = floor.depth === 1 || floor.scriptState?.collapseActive ? 'Exit / Sunlit Escape Shaft to Town ([E])' : `Stairs Up to Floor ${floor.depth - 1}`;
      else if (tile === 'stairs_down') text = `Stairs Down to Floor ${floor.depth + 1}`;
      else if (tile === 'chasm') text = 'Misty Bottomless Chasm of Palimdybis (Impassable Void)';
      else if (tile === 'bridge_closed') text = 'Chasm Gap / Retracted Drawbridge — Inspect nearby Obstacle or Lever to cross';
      else if (tile === 'bridge_open') text = 'Spanned Chasm Bridge (Walkable)';
      else if (tile === 'acid') text = 'Pool of Purity — Caustic Acid (1d3 dmg/step unless warded by Silvery Elixir!)';
      else if (tile === 'quickcrete') text = 'Elemental Quickcrete — Quicksand (Slows movement; Save vs Breath or sink for 1d6 dmg!)';
      else if (tile === 'maze_white') text = 'Looping Maze White Marble — Trace all white tiles without stepping on black or backtracking!';
      else if (tile === 'maze_black') text = 'Looping Maze Black Marble — Deals 1d4 entropic shock & resets pattern!';
      else if (tile === 'rubble_wall') text = 'Bricked-Up Masonry Wall — Bump to smash open (Iron Crowbar opens instantly!)';
    }

    if (!text) return;

    const ctx = this.ctx;
    ctx.font = 'bold 12px monospace';
    const w = ctx.measureText(text).width + 20;
    const h = 26;
    const tx = 12;
    const ty = viewH - h - 12;

    ctx.fillStyle = 'rgba(13, 18, 29, 0.92)';
    ctx.fillRect(tx, ty, w, h);
    ctx.strokeStyle = '#c99a3b';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx, ty, w, h);
    ctx.fillStyle = '#ffd859';
    ctx.fillText(text, tx + 10, ty + 17);
  }

  private handleRegionMapClick(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    const world = this.controller.state.world;
    const currTown = getCurrentTown(this.controller.state);
    if (!currTown) return;

    for (const town of Object.values(world.towns)) {
      const tx = town.mapX * rect.width;
      const ty = town.mapY * rect.height;
      if (Math.hypot(px - tx, py - ty) <= 32 && town.id !== currTown.id) {
        this.controller.travelToTown(town.id);
        return;
      }
    }

    for (const d of Object.values(world.dungeons)) {
      const dx = d.mapX * rect.width;
      const dy = d.mapY * rect.height;
      if (Math.hypot(px - dx, py - dy) <= 28 && currTown.connectedDungeonIds.includes(d.id)) {
        this.onTownHotspotClick?.({ kind: 'dungeon', dungeonId: d.id });
        return;
      }
    }
  }

  private renderRegionMap(now: number, viewW: number, viewH: number, transparentBg = false): void {
    const ctx = this.ctx;
    const world = this.controller.state.world;
    const currTown = getCurrentTown(this.controller.state);
    const pulse = 0.8 + Math.sin(now * 0.006) * 0.2;

    if (!transparentBg) {
      ctx.fillStyle = '#182420';
      ctx.fillRect(0, 0, viewW, viewH);

      ctx.fillStyle = '#1e2f27';
      for (let y = 24; y < viewH; y += 44) {
        for (let x = 20; x < viewW; x += 64) {
          ctx.fillRect(x + ((y * 5) % 23), y, 22, 8);
        }
      }

      ctx.fillStyle = '#2d3748';
      for (let i = 0; i < 6; i++) {
        const mx = viewW * 0.62 + i * 44;
        const my = viewH * 0.14 + (i % 2) * 18;
        ctx.beginPath();
        ctx.moveTo(mx, my + 34);
        ctx.lineTo(mx + 22, my);
        ctx.lineTo(mx + 44, my + 34);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Subtle Day/Night atmospheric wash across the Borderlands Region Map
    const tod = this.controller.getTimeOfDay();
    if (tod === 'dawn') {
      ctx.fillStyle = 'rgba(255, 195, 145, 0.10)';
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (tod === 'dusk') {
      ctx.fillStyle = 'rgba(26, 36, 74, 0.22)';
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (tod === 'night') {
      ctx.fillStyle = 'rgba(10, 16, 42, 0.42)';
      ctx.fillRect(0, 0, viewW, viewH);
    }

    // Crisp banner strip so region title stays legible over GLSL relief terrain
    ctx.fillStyle = 'rgba(11, 16, 24, 0.78)';
    ctx.fillRect(viewW / 2 - 220, 8, 440, 46);
    ctx.strokeStyle = '#c99a3b';
    ctx.lineWidth = 2;
    ctx.strokeRect(viewW / 2 - 220, 8, 440, 46);

    ctx.font = 'bold 15px monospace';
    ctx.fillStyle = '#ffd859';
    ctx.textAlign = 'center';
    ctx.fillText(`${world.regionName.toUpperCase()} · ${tod.toUpperCase()}`, viewW / 2, 28);
    ctx.font = '11px monospace';
    ctx.fillStyle = tod === 'night' ? '#ffb37a' : '#9aa7bd';
    ctx.fillText(
      tod === 'night'
        ? 'Night travel adds +15% road ambush risk (Watch Lv 2 negates) · Click Town or Dungeon'
        : 'Click a Town to travel (1 day) or a connected Dungeon to delve',
      viewW / 2,
      46
    );

    ctx.strokeStyle = '#7d684c';
    ctx.lineWidth = 4;
    ctx.setLineDash([8, 6]);
    for (const town of Object.values(world.towns)) {
      for (const nextId of town.connectedTownIds) {
        const other = world.towns[nextId];
        if (!other || town.id > other.id) continue;
        ctx.beginPath();
        ctx.moveTo(town.mapX * viewW, town.mapY * viewH);
        ctx.lineTo(other.mapX * viewW, other.mapY * viewH);
        ctx.stroke();
      }
    }

    ctx.strokeStyle = '#586780';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    for (const d of Object.values(world.dungeons)) {
      const t = world.towns[d.connectedTownId];
      if (!t) continue;
      ctx.beginPath();
      ctx.moveTo(t.mapX * viewW, t.mapY * viewH);
      ctx.lineTo(d.mapX * viewW, d.mapY * viewH);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    for (const d of Object.values(world.dungeons)) {
      const dx = d.mapX * viewW;
      const dy = d.mapY * viewH;
      const reachable = currTown?.connectedDungeonIds.includes(d.id) ?? false;
      const mappedCount = Object.keys(d.floors).length;

      ctx.fillStyle = reachable ? '#331d21' : '#1b202b';
      ctx.fillRect(dx - 18, dy - 18, 36, 36);
      ctx.strokeStyle = reachable ? '#ff7b54' : '#4a5568';
      ctx.lineWidth = 2;
      ctx.strokeRect(dx - 18, dy - 18, 36, 36);

      ctx.fillStyle = '#090c12';
      ctx.fillRect(dx - 8, dy - 6, 16, 18);
      ctx.fillStyle = reachable ? '#ffae38' : '#718096';
      ctx.fillRect(dx - 10, dy - 10, 20, 4);

      ctx.font = 'bold 11px monospace';
      ctx.fillStyle = reachable ? '#ffd859' : '#9aa7bd';
      ctx.fillText(d.name, dx, dy + 32);
      ctx.font = '10px monospace';
      ctx.fillStyle = '#a0aec0';
      const skulls = '*'.repeat(d.difficulty);
      ctx.fillText(`[${d.theme.toUpperCase()} ${skulls}] Fl ${mappedCount}/${d.maxDepth}`, dx, dy + 46);
    }

    for (const town of Object.values(world.towns)) {
      const tx = town.mapX * viewW;
      const ty = town.mapY * viewH;
      const isHere = currTown?.id === town.id;

      if (isHere) {
        ctx.strokeStyle = `rgba(255, 216, 89, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(tx - 26, ty - 26, 52, 52);
      }

      ctx.fillStyle = isHere ? '#2d3f59' : '#222c3d';
      ctx.fillRect(tx - 20, ty - 20, 40, 40);
      ctx.strokeStyle = isHere ? '#ffd859' : '#67dcff';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx - 20, ty - 20, 40, 40);

      ctx.fillStyle = '#b5844a';
      ctx.fillRect(tx - 10, ty - 10, 20, 8);
      ctx.fillStyle = '#8c6239';
      ctx.fillRect(tx - 8, ty - 2, 16, 12);
      ctx.fillStyle = '#ffe07d';
      ctx.fillRect(tx - 3, ty + 1, 6, 5);

      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = isHere ? '#ffd859' : '#67dcff';
      ctx.fillText(isHere ? `${town.name} (YOU)` : town.name, tx, ty + 36);
    }

    ctx.textAlign = 'start';
  }
}
