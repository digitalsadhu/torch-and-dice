import { GameController } from '../engine/gameController';
import { getCurrentDungeon, getCurrentFloor, getCurrentTown } from '../engine/world';
import {
  CLASS_META,
  formatHaulSummary,
  getFactionLabel,
  getHaulWeightCn,
  getMemberAc,
  getMonsterCells,
  getMonsterSize,
  getRoleShortLabel,
  MONSTER_TEMPLATES,
  monsterEuclidDist,
  monsterOccupies,
} from '../engine/bxRules';
import { hasLineOfSight, isWalkableTile } from '../engine/fov';
import { DungeonFloor, FacingDir, MonsterEntity, PartyMember } from '../engine/types';
import { AmbientParticleKind, getFloorEnvironment } from '../core/biomes';
import { DUNGEON_ODDITIES_BY_ID } from '../core/dungeonOddities';
import { getCalendarDate, SEASON_META } from '../core/calendar';
import { drawWeatherOverlay } from '../core/weather';
import { getBiomeTilesetSprites } from './biomeTilesets';
import { getSpriteAtlas, SpriteKey } from './sprites';
import { WebGLPostProcessor } from './webglPost';
import { drawQuestIndicatorBadges, TownHotspotKind, TownRenderer } from './townRenderer';
import { getActiveNpcs } from '../engine/campaignPack';
import { OverworldRenderer } from './overworldRenderer';

const TILE_PX = 48;
const CRT_KEY = 'torch_and_dice_crt_on';
const FX_KEY = 'torch_and_dice_glsl_fx';
const MINIMAP_KEY = 'torch_and_dice_minimap_on';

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
  private wasInCombat = false;
  private combatCamTargetX = 0;
  private combatCamTargetY = 0;
  private lastFrameTime = 0;
  private lastSceneKey = '';
  private rafId: number | null = null;
  private hoveredTile: { x: number; y: number } | null = null;
  private mousePos: { x: number; y: number } | null = null;
  private townRenderer = new TownRenderer();
  private overworldRenderer = new OverworldRenderer();
  public selectedTownHotspotId: string | null = null;
  public showRegionMap = false;
  public crtEnabled = false;
  public shaderFxEnabled = true;
  public minimapEnabled = true;
  private owPointers = new Map<number, { x: number; y: number }>();
  private owDragStart: { x: number; y: number } | null = null;
  private owDragMoved = false;
  private owLastPinchDist: number | null = null;
  private owLastPinchMid: { x: number; y: number } | null = null;
  private owSuppressClickUntil = 0;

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

    const isMobileDefault =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(max-width: 860px)').matches);
    try {
      this.crtEnabled = localStorage.getItem(CRT_KEY) === '1';
      this.shaderFxEnabled = localStorage.getItem(FX_KEY) !== '0';
      const savedMm = localStorage.getItem(MINIMAP_KEY);
      this.minimapEnabled = savedMm === null ? !isMobileDefault : savedMm === '1';
    } catch {
      this.crtEnabled = false;
      this.shaderFxEnabled = true;
      this.minimapEnabled = !isMobileDefault;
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

  public toggleMinimap(): boolean {
    this.minimapEnabled = !this.minimapEnabled;
    try {
      localStorage.setItem(MINIMAP_KEY, this.minimapEnabled ? '1' : '0');
    } catch {
      // ignore
    }
    return this.minimapEnabled;
  }

  public zoomOverworld(factor: number): void {
    this.overworldRenderer.zoomBy(factor);
  }

  public centerOverworldOnParty(): void {
    this.overworldRenderer.centerOnParty();
  }

  public toggleOverworldAtlasView(): void {
    this.overworldRenderer.toggleAtlasView();
  }

  private attachPointerListeners(): void {
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mousePos = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      this.hoveredTile = this.clientToTile(e.clientX, e.clientY);
      const locKind = this.controller.state.world.currentLocation.kind;
      if (locKind === 'overworld') {
        const hex = this.overworldRenderer.screenToHex(this.mousePos.x, this.mousePos.y);
        this.canvas.style.cursor = hex ? 'pointer' : 'default';
      } else if (locKind === 'town' && !this.showRegionMap) {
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

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.controller.state.world.currentLocation.kind !== 'overworld') return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      this.owPointers.set(e.pointerId, { x: px, y: py });
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore unsupported capture
      }
      if (this.owPointers.size === 1) {
        this.owDragStart = { x: px, y: py };
        this.owDragMoved = false;
        this.owLastPinchDist = null;
        this.owLastPinchMid = null;
      } else if (this.owPointers.size === 2) {
        const pts = [...this.owPointers.values()];
        this.owLastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        this.owLastPinchMid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        this.owDragMoved = true;
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.controller.state.world.currentLocation.kind !== 'overworld') return;
      const prev = this.owPointers.get(e.pointerId);
      if (!prev) return;
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;

      if (this.owPointers.size === 1) {
        const dx = px - prev.x;
        const dy = py - prev.y;
        this.owPointers.set(e.pointerId, { x: px, y: py });
        if (!this.owDragMoved && this.owDragStart) {
          if (Math.hypot(px - this.owDragStart.x, py - this.owDragStart.y) > 9) {
            this.owDragMoved = true;
          }
        }
        if (this.owDragMoved) {
          this.overworldRenderer.panBy(dx, dy);
        }
      } else if (this.owPointers.size >= 2) {
        this.owPointers.set(e.pointerId, { x: px, y: py });
        const pts = [...this.owPointers.values()].slice(0, 2);
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
        if (this.owLastPinchMid) {
          this.overworldRenderer.panBy(mid.x - this.owLastPinchMid.x, mid.y - this.owLastPinchMid.y);
        }
        if (this.owLastPinchDist && this.owLastPinchDist > 8 && dist > 8) {
          this.overworldRenderer.zoomBy(dist / this.owLastPinchDist, mid.x, mid.y);
        }
        this.owLastPinchDist = dist;
        this.owLastPinchMid = mid;
        this.owDragMoved = true;
      }
    });

    const endOwPointer = (e: PointerEvent) => {
      if (!this.owPointers.has(e.pointerId)) return;
      this.owPointers.delete(e.pointerId);
      if (this.owDragMoved) {
        this.owSuppressClickUntil = performance.now() + 260;
      }
      if (this.owPointers.size < 2) {
        this.owLastPinchDist = null;
        this.owLastPinchMid = null;
      }
      if (this.owPointers.size === 1) {
        const [only] = [...this.owPointers.values()];
        this.owDragStart = { x: only.x, y: only.y };
      } else if (this.owPointers.size === 0) {
        this.owDragStart = null;
        this.owDragMoved = false;
      }
    };
    this.canvas.addEventListener('pointerup', endOwPointer);
    this.canvas.addEventListener('pointercancel', endOwPointer);

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.controller.state.world.currentLocation.kind !== 'overworld') return;
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        this.overworldRenderer.zoomBy(factor, e.clientX - rect.left, e.clientY - rect.top);
      },
      { passive: false }
    );

    this.canvas.addEventListener('click', (e) => {
      const loc = this.controller.state.world.currentLocation;
      if (loc.kind === 'overworld') {
        if (performance.now() < this.owSuppressClickUntil) return;
        const rect = this.canvas.getBoundingClientRect();
        const hex = this.overworldRenderer.screenToHex(e.clientX - rect.left, e.clientY - rect.top);
        if (hex) {
          this.controller.setOverworldAutoPath(hex.q, hex.r);
        }
        return;
      }
      if (loc.kind === 'town') {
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
      this.controller.tickDungeonAutoWalk(now);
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

  public captureSnapshotDataUrl(): string | null {
    try {
      this.resizeIfNeeded();
      this.render(performance.now());
      const primary = this.canvas.toDataURL('image/webp', 0.85);
      if (primary && primary.length > 200) return primary;
    } catch {
      // Fallback below
    }
    try {
      const fallback = this.sceneCanvas.toDataURL('image/png');
      return fallback && fallback.length > 200 ? fallback : null;
    } catch {
      return null;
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
    const dt = this.lastFrameTime > 0 ? Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000)) : 1 / 60;
    this.lastFrameTime = now;

    const loc = this.controller.state.world.currentLocation;
    const sceneKey =
      loc.kind === 'town'
        ? `town:${loc.townId}:${loc.buildingId ?? 'street'}`
        : loc.kind === 'overworld'
          ? 'overworld:hex'
          : `dungeon:${loc.dungeonId}:${loc.depth}`;
    if (sceneKey !== this.lastSceneKey) {
      this.lastSceneKey = sceneKey;
      this.controller.vfx.resetVisualPositions();
      this.cameraX = 0;
      this.cameraY = 0;
      this.wasInCombat = false;
    }

    const rect = this.canvas.getBoundingClientRect();
    const viewW = rect.width;
    const viewH = rect.height;

    this.ctx.fillStyle = '#070a10';
    this.ctx.fillRect(0, 0, viewW, viewH);

    if (loc.kind === 'overworld') {
      const shake = this.controller.vfx.getShakeOffset(now);
      this.ctx.save();
      this.ctx.translate(shake.x, shake.y);
      this.overworldRenderer.render(this.ctx, viewW, viewH, this.controller, this.mousePos);
      drawWeatherOverlay(this.ctx, viewW, viewH, this.controller.getWeather(), now);
      this.ctx.restore();
      const flash = this.controller.vfx.getScreenFlash(now);
      if (flash) {
        this.ctx.fillStyle = `rgba(${flash.color}, ${flash.alpha.toFixed(3)})`;
        this.ctx.fillRect(0, 0, viewW, viewH);
      }
      if (this.glPost) {
        this.glPost.present(this.sceneCanvas, {
          timeSec: now * 0.001,
          cameraX: 0,
          cameraY: 0,
          mode: 0,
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

    const isTown = loc.kind === 'town';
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
          this.selectedTownHotspotId,
          this.minimapEnabled
        );
        if (!this.controller.getCurrentBuildingId()) {
          drawWeatherOverlay(this.ctx, viewW, viewH, this.controller.getWeather(), now);
        }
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

    this.renderDungeon(floor, now, dt, viewW, viewH);
    const currDungForWeather = getCurrentDungeon(this.controller.state);
    if (getFloorEnvironment(floor, currDungForWeather?.theme ?? 'crypt').openSky) {
      drawWeatherOverlay(this.ctx, viewW, viewH, this.controller.getWeather(), now);
    }
    this.renderVignetteAndPostFx(viewW, viewH);
    if (this.minimapEnabled) {
      this.renderMinimap(floor, viewW);
    }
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
    return m.hirelingRole === 'porter' ? 'porter' : m.hirelingRole === 'warhound' ? 'wolf' : 'torchbearer';
  }

  private isSolidWallLike(floor: DungeonFloor, x: number, y: number): boolean {
    const t = floor.tiles[y]?.[x];
    return !t || t === 'void' || t === 'wall' || t === 'door_secret' || t === 'door_secret_oneway';
  }

  private renderDungeon(floor: DungeonFloor, now: number, dt: number, viewW: number, viewH: number): void {
    const ctx = this.ctx;
    const atlas = getSpriteAtlas();
    const { visible } = this.controller.visibility;
    const currDungeon = getCurrentDungeon(this.controller.state);
    const env = getFloorEnvironment(floor, currDungeon?.theme ?? 'crypt');
    const tilesetSprites = getBiomeTilesetSprites(env.tileset);
    const cal = getCalendarDate(this.controller.state.world.day);
    const seasonMeta = SEASON_META[cal.season];

    const inCombat = this.controller.state.combat.active;
    const focusMember = this.controller.getActiveCombatMember() ?? this.controller.getLeader();
    const focusVis = focusMember
      ? this.controller.vfx.getVisualTilePos(focusMember.id, focusMember.x, focusMember.y, now)
      : { x: floor.stairsUp.x, y: floor.stairsUp.y, hopPx: 0, moving: false };

    let desiredCamX = focusVis.x * TILE_PX + TILE_PX / 2 - viewW / 2;
    let desiredCamY = focusVis.y * TILE_PX + TILE_PX / 2 - viewH / 2;

    if (inCombat) {
      const actorWx = focusVis.x * TILE_PX + TILE_PX / 2;
      const actorWy = focusVis.y * TILE_PX + TILE_PX / 2;
      if (!this.wasInCombat) {
        // On combat start, frame the encounter centroid (party + visible hostiles), clamped so active actor stays well in view
        const pts: Array<{ x: number; y: number }> = [];
        for (const p of this.controller.getLivingParty()) {
          pts.push({ x: p.x * TILE_PX + TILE_PX / 2, y: p.y * TILE_PX + TILE_PX / 2 });
        }
        for (const mon of floor.monsters) {
          if (mon.alive && mon.disposition !== 'truce' && mon.disposition !== 'surrendered' && visible.has(`${mon.x},${mon.y}`)) {
            pts.push({ x: mon.x * TILE_PX + TILE_PX / 2, y: mon.y * TILE_PX + TILE_PX / 2 });
          }
        }
        const avgX = pts.length > 0 ? pts.reduce((s, p) => s + p.x, 0) / pts.length : actorWx;
        const avgY = pts.length > 0 ? pts.reduce((s, p) => s + p.y, 0) / pts.length : actorWy;
        const maxShiftX = Math.max(0, viewW * 0.25);
        const maxShiftY = Math.max(0, viewH * 0.25);
        const clampedX = Math.max(actorWx - maxShiftX, Math.min(actorWx + maxShiftX, avgX));
        const clampedY = Math.max(actorWy - maxShiftY, Math.min(actorWy + maxShiftY, avgY));
        this.combatCamTargetX = clampedX - viewW / 2;
        this.combatCamTargetY = clampedY - viewH / 2;
      } else {
        // Deadzone combat camera: keep targets steady between turns unless the active hero nears viewport edges!
        const marginX = Math.min(viewW * 0.22, TILE_PX * 3);
        const marginY = Math.min(viewH * 0.22, TILE_PX * 2.5);
        const screenX = actorWx - this.combatCamTargetX;
        const screenY = actorWy - this.combatCamTargetY;
        if (screenX < marginX) this.combatCamTargetX = actorWx - marginX;
        else if (screenX > viewW - marginX) this.combatCamTargetX = actorWx - (viewW - marginX);
        if (screenY < marginY) this.combatCamTargetY = actorWy - marginY;
        else if (screenY > viewH - marginY) this.combatCamTargetY = actorWy - (viewH - marginY);
      }
      desiredCamX = this.combatCamTargetX;
      desiredCamY = this.combatCamTargetY;
    }
    this.wasInCombat = inCombat;

    if (this.cameraX === 0 && this.cameraY === 0) {
      this.cameraX = desiredCamX;
      this.cameraY = desiredCamY;
    } else {
      const smooth = 1 - Math.exp(-12 * dt);
      this.cameraX += (desiredCamX - this.cameraX) * smooth;
      this.cameraY += (desiredCamY - this.cameraY) * smooth;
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
        const isWallTile = tile === 'wall' || tile === 'door_secret' || tile === 'door_secret_oneway' || tile === 'rubble_wall' || tile === 'wall_cracked';

        let customTileCanvas: HTMLCanvasElement | null = null;
        if (tile === 'rubble_wall') {
          spriteKey = 'rubble_wall';
        } else if (isWallTile) {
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
          customTileCanvas = hasFloorSouth ? tilesetSprites.wall : tilesetSprites.wallTop;
        } else if (tile === 'floor') {
          const variant = (x * 7 + y * 13) % 5;
          spriteKey = variant === 0 ? 'floor_1' : variant === 3 ? 'floor_2' : 'floor_0';
          customTileCanvas =
            variant === 0 ? tilesetSprites.floors[1] : variant === 3 ? tilesetSprites.floors[2] : tilesetSprites.floors[0];
        } else if (tile === 'chasm') spriteKey = 'chasm';
        else if (tile === 'bridge_closed') spriteKey = 'bridge_closed';
        else if (tile === 'bridge_open') spriteKey = 'bridge_open';
        else if (tile === 'acid') spriteKey = 'acid';
        else if (tile === 'quickcrete') spriteKey = 'quickcrete';
        else if (tile === 'water_shallow') spriteKey = 'water_shallow';
        else if (tile === 'crystal_floor') spriteKey = 'crystal_floor';
        else if (tile === 'maze_white') spriteKey = 'maze_white';
        else if (tile === 'maze_black') spriteKey = 'maze_black';
        else if (tile === 'door_closed' || tile === 'door_false') spriteKey = 'door_closed';
        else if (tile === 'door_locked') spriteKey = 'door_locked';
        else if (tile === 'door_open') spriteKey = 'door_open';
        else if (tile === 'door_secret_open') spriteKey = 'door_secret_open';
        else if (tile === 'door_spiked') spriteKey = 'door_spiked';
        else if (tile === 'gate_closed') spriteKey = 'gate_closed';
        else if (tile === 'gate_open') spriteKey = 'gate_open';
        else if (tile === 'stairs_up') {
          if (floor.blueprintId?.startsWith('wilderness_skirmish_')) {
            spriteKey = 'floor_0';
            customTileCanvas = tilesetSprites.floors[0];
          } else {
            spriteKey = floor.blueprintId === 'b6_streets_f2' ? 'stairs_down' : 'stairs_up';
          }
        } else if (tile === 'stairs_down') {
          spriteKey = floor.blueprintId === 'b6_cellars_f1' ? 'stairs_up' : 'stairs_down';
        }

        ctx.drawImage(customTileCanvas ?? atlas.canvases[spriteKey], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);

        // Unified 2-tile Double Door visual overlay whenever two door leaves sit side-by-side!
        if (
          tile === 'door_closed' ||
          tile === 'door_locked' ||
          tile === 'door_open' ||
          tile === 'door_spiked'
        ) {
          const isPairTile = (t?: string) =>
            t === 'door_closed' || t === 'door_locked' || t === 'door_open' || t === 'door_spiked';
          const pairRight = isPairTile(floor.tiles[y]?.[x + 1]);
          const pairLeft = isPairTile(floor.tiles[y]?.[x - 1]);
          const pairDown = isPairTile(floor.tiles[y + 1]?.[x]);
          const pairUp = isPairTile(floor.tiles[y - 1]?.[x]);
          if (pairRight || pairLeft || pairDown || pairUp) {
            ctx.save();
            const isLocked = tile === 'door_locked';
            const isSpiked = tile === 'door_spiked';
            const isOpen = tile === 'door_open';
            if (pairRight || pairLeft) {
              // Horizontal double door spanning two tiles (left leaf & right leaf)
              const isLeft = pairRight;
              if (!isOpen) {
                // Continuous wooden leaf & iron crossbar spanning the central seam
                ctx.fillStyle = isLocked ? '#4e331f' : '#6b4528';
                ctx.fillRect(sx + (isLeft ? 3 : 0), sy + 6, TILE_PX - 3, TILE_PX - 12);
                ctx.fillStyle = '#3c4558';
                ctx.fillRect(sx + (isLeft ? 2 : 0), sy + 12, TILE_PX - 2, 5);
                ctx.fillRect(sx + (isLeft ? 2 : 0), sy + TILE_PX - 17, TILE_PX - 2, 5);
                // Central split seam & symmetrical pull-rings/padlock
                ctx.fillStyle = '#10141d';
                ctx.fillRect(isLeft ? sx + TILE_PX - 2 : sx, sy + 6, 2, TILE_PX - 12);
                ctx.fillStyle = isLocked ? '#ffd859' : isSpiked ? '#62e5ff' : '#d9a441';
                ctx.fillRect(isLeft ? sx + TILE_PX - 9 : sx + 4, sy + Math.floor(TILE_PX / 2) - 3, 5, 6);
              } else {
                // Open double doors swung cleanly to outer jambs
                ctx.fillStyle = '#5c3b22';
                ctx.fillRect(isLeft ? sx + 2 : sx + TILE_PX - 8, sy + 4, 6, TILE_PX - 8);
              }
            } else {
              // Vertical double door spanning two tiles (top leaf & bottom leaf)
              const isTop = pairDown;
              if (!isOpen) {
                ctx.fillStyle = isLocked ? '#4e331f' : '#6b4528';
                ctx.fillRect(sx + 6, sy + (isTop ? 3 : 0), TILE_PX - 12, TILE_PX - 3);
                ctx.fillStyle = '#3c4558';
                ctx.fillRect(sx + 12, sy + (isTop ? 2 : 0), 5, TILE_PX - 2);
                ctx.fillRect(sx + TILE_PX - 17, sy + (isTop ? 2 : 0), 5, TILE_PX - 2);
                ctx.fillStyle = '#10141d';
                ctx.fillRect(sx + 6, isTop ? sy + TILE_PX - 2 : sy, TILE_PX - 12, 2);
                ctx.fillStyle = isLocked ? '#ffd859' : isSpiked ? '#62e5ff' : '#d9a441';
                ctx.fillRect(sx + Math.floor(TILE_PX / 2) - 3, isTop ? sy + TILE_PX - 9 : sy + 4, 6, 5);
              } else {
                ctx.fillStyle = '#5c3b22';
                ctx.fillRect(sx + 4, isTop ? sy + 2 : sy + TILE_PX - 8, TILE_PX - 8, 6);
              }
            }
            ctx.restore();
          }
        }

        if (env.tileTint) {
          ctx.fillStyle = env.tileTint;
          ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
        }
        if (env.openSky && seasonMeta.openSkyTint) {
          ctx.fillStyle = seasonMeta.openSkyTint;
          ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
        }

        if (tile === 'stairs_up' && floor.blueprintId?.startsWith('wilderness_skirmish_')) {
          const glow = 0.25 + 0.15 * Math.sin(now * 0.005);
          ctx.fillStyle = `rgba(255, 216, 89, ${glow.toFixed(2)})`;
          ctx.fillRect(sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
          ctx.strokeStyle = '#ffd859';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
          ctx.fillStyle = '#ffd859';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('◀ EXIT', sx + TILE_PX / 2, sy + TILE_PX / 2 + 4);
        }
        if (tile === 'door_secret_open') {
          const glow = 0.22 + 0.14 * Math.sin(now * 0.005);
          ctx.strokeStyle = `rgba(98, 229, 255, ${(glow + 0.45).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        }
        if (tile === 'maze_white' && floor.mazeVisited?.includes(`${x},${y}`)) {
          ctx.fillStyle = floor.mazeSolved ? 'rgba(98, 229, 255, 0.34)' : 'rgba(255, 224, 125, 0.36)';
          ctx.fillRect(sx + 3, sy + 3, TILE_PX - 6, TILE_PX - 6);
          ctx.strokeStyle = floor.mazeSolved ? '#62e5ff' : '#ffd859';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 3, sy + 3, TILE_PX - 6, TILE_PX - 6);
        }

        if (spriteKey === 'wall_top') {
          ctx.fillStyle = tilesetSprites.bevelHighlight;
          if (!this.isSolidWallLike(floor, x, y - 1)) ctx.fillRect(sx, sy, TILE_PX, 3);
          if (!this.isSolidWallLike(floor, x - 1, y)) ctx.fillRect(sx, sy, 3, TILE_PX);
          if (!this.isSolidWallLike(floor, x + 1, y)) ctx.fillRect(sx + TILE_PX - 3, sy, 3, TILE_PX);
        }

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
          if (tile === 'floor' && wallNorth && wallWest && (x + y) % 3 === 0 && tilesetSprites.cornerNw) {
            ctx.globalAlpha = env.tileset === 'stone_crypt' ? 0.42 : 0.72;
            ctx.drawImage(tilesetSprites.cornerNw, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
            ctx.globalAlpha = 1;
          } else if (tile === 'floor' && wallNorth && wallEast && (x + y) % 4 === 1 && tilesetSprites.cornerNe) {
            ctx.globalAlpha = env.tileset === 'stone_crypt' ? 0.42 : 0.72;
            ctx.drawImage(tilesetSprites.cornerNe, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
            ctx.globalAlpha = 1;
          }
        }
      }
    }

    // 1b. EX-3 Environmental Storytelling Decals (Tracks, Scorch Marks, Snapped Blades, Slime, Blood & Fallen Comrade Memorials)
    for (const clue of floor.clues ?? []) {
      if (!floor.explored[clue.y]?.[clue.x]) continue;
      const sx = clue.x * TILE_PX - camX;
      const sy = clue.y * TILE_PX - camY;
      ctx.save();
      ctx.globalAlpha = clue.observed ? 0.55 : 0.88;
      if (clue.kind === 'tracks') {
        ctx.fillStyle = 'rgba(20, 16, 12, 0.72)';
        ctx.fillRect(sx + 12, sy + 14, 5, 4);
        ctx.fillRect(sx + 21, sy + 20, 5, 4);
        ctx.fillRect(sx + 15, sy + 28, 5, 4);
        ctx.fillRect(sx + 28, sy + 30, 5, 4);
      } else if (clue.kind === 'scorch') {
        ctx.fillStyle = 'rgba(18, 14, 14, 0.72)';
        ctx.fillRect(sx + 10, sy + 14, 24, 18);
        ctx.fillStyle = 'rgba(55, 32, 22, 0.65)';
        ctx.fillRect(sx + 14, sy + 18, 16, 10);
        if (!clue.observed) {
          ctx.fillStyle = '#ff8c38';
          ctx.fillRect(sx + 20, sy + 22, 3, 3);
        }
      } else if (clue.kind === 'bones') {
        ctx.fillStyle = '#d4ccb8';
        ctx.fillRect(sx + 12, sy + 26, 10, 3);
        ctx.fillRect(sx + 24, sy + 16, 3, 10);
        ctx.fillStyle = '#9db4cc';
        ctx.fillRect(sx + 16, sy + 18, 12, 3);
        ctx.fillStyle = '#ffe98a';
        ctx.fillRect(sx + 25, sy + 17, 3, 3);
      } else if (clue.kind === 'slime_trail') {
        ctx.fillStyle = 'rgba(92, 224, 118, 0.42)';
        ctx.fillRect(sx + 10, sy + 22, 26, 6);
        ctx.fillRect(sx + 18, sy + 14, 8, 18);
        ctx.fillStyle = 'rgba(180, 255, 196, 0.65)';
        ctx.fillRect(sx + 16, sy + 24, 6, 2);
      } else if (clue.kind === 'blood_trail') {
        ctx.fillStyle = 'rgba(150, 24, 28, 0.78)';
        ctx.fillRect(sx + 13, sy + 16, 8, 5);
        ctx.fillRect(sx + 22, sy + 24, 10, 6);
        ctx.fillRect(sx + 16, sy + 31, 5, 4);
      } else if (clue.kind === 'fallen_hero') {
        // Memorial crossed blade + warm flickering candlelight!
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#5c687a';
        ctx.fillRect(sx + 14, sy + 26, 20, 8);
        ctx.fillStyle = '#c8d6e5';
        ctx.fillRect(sx + 22, sy + 11, 4, 18);
        ctx.fillRect(sx + 17, sy + 17, 14, 3);
        const flicker = Math.round(Math.sin(now * 0.01 + clue.x) * 1);
        ctx.fillStyle = '#ffd859';
        ctx.fillRect(sx + 29, sy + 22 + flicker, 4, 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + 30, sy + 23 + flicker, 2, 2);
      }
      if (!clue.observed && clue.kind !== 'fallen_hero' && visible.has(`${clue.x},${clue.y}`)) {
        const twinkle = (now * 0.004 + clue.x * 1.7) % 6.28;
        if (Math.sin(twinkle) > 0.35) {
          ctx.fillStyle = clue.revealsWeakness ? '#62e5ff' : '#ffd859';
          ctx.fillRect(sx + 22, sy + 10, 3, 3);
        }
      }
      ctx.restore();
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
      if (trap.disarmed && trap.kind === 'pit') continue;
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
      if (prop.kind === 'oddity') {
        const def = prop.oddityId ? DUNGEON_ODDITIES_BY_ID[prop.oddityId] : undefined;
        const vis = def?.visual ?? 'pool';
        ctx.save();
        if (prop.used) ctx.globalAlpha = 0.48;
        if (vis === 'pool') {
          ctx.fillStyle = '#56647a';
          ctx.fillRect(sx + 6, sy + 10, TILE_PX - 12, TILE_PX - 18);
          ctx.fillStyle = '#2d93b8';
          ctx.fillRect(sx + 10, sy + 14, TILE_PX - 20, TILE_PX - 26);
          ctx.fillStyle = '#9ef4ff';
          ctx.fillRect(sx + 14 + (Math.round(now * 0.004) % 8), sy + 18, 6, 3);
        } else if (vis === 'statue') {
          ctx.fillStyle = '#5d6575';
          ctx.fillRect(sx + 10, sy + 8, TILE_PX - 20, TILE_PX - 14);
          ctx.fillStyle = '#7b8599';
          ctx.fillRect(sx + 13, sy + 11, TILE_PX - 26, TILE_PX - 24);
          ctx.fillStyle = prop.used ? '#2b3240' : '#ffd859';
          ctx.fillRect(sx + 17, sy + 17, 4, 4);
          ctx.fillRect(sx + 27, sy + 17, 4, 4);
          ctx.fillStyle = '#1b202b';
          ctx.fillRect(sx + 18, sy + 27, 12, 4);
        } else if (vis === 'sarcophagus') {
          ctx.fillStyle = '#5b5f69';
          ctx.fillRect(sx + 8, sy + 10, TILE_PX - 16, TILE_PX - 18);
          ctx.fillStyle = '#858a96';
          ctx.fillRect(sx + 11, sy + 13, TILE_PX - 22, TILE_PX - 24);
          ctx.fillStyle = '#d4b362';
          ctx.fillRect(sx + 22, sy + 16, 4, 16);
          ctx.fillRect(sx + 16, sy + 21, 16, 4);
        } else if (vis === 'well') {
          ctx.fillStyle = '#5f6878';
          ctx.fillRect(sx + 9, sy + 11, TILE_PX - 18, TILE_PX - 18);
          ctx.fillStyle = '#0e1726';
          ctx.fillRect(sx + 14, sy + 16, TILE_PX - 28, TILE_PX - 28);
          ctx.fillStyle = '#62e5ff';
          ctx.fillRect(sx + 19, sy + 23, 8, 3);
        } else if (vis === 'mirror') {
          ctx.fillStyle = '#c29f4c';
          ctx.fillRect(sx + 12, sy + 6, TILE_PX - 24, TILE_PX - 12);
          ctx.fillStyle = '#7bd3eb';
          ctx.fillRect(sx + 16, sy + 10, TILE_PX - 32, TILE_PX - 20);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx + 18, sy + 13, 3, 10);
        } else if (vis === 'workbench') {
          ctx.fillStyle = '#734b2c';
          ctx.fillRect(sx + 6, sy + 16, TILE_PX - 12, TILE_PX - 24);
          ctx.fillStyle = '#58c96b';
          ctx.fillRect(sx + 11, sy + 10, 6, 9);
          ctx.fillStyle = '#c89bff';
          ctx.fillRect(sx + 21, sy + 9, 6, 10);
          ctx.fillStyle = '#ff9447';
          ctx.fillRect(sx + 31, sy + 11, 6, 8);
        } else if (vis === 'camp') {
          ctx.fillStyle = '#6e4e35';
          ctx.fillRect(sx + 8, sy + 22, 16, 12);
          ctx.fillStyle = '#4e5566';
          ctx.fillRect(sx + 26, sy + 18, 12, 12);
          ctx.fillStyle = '#ffd859';
          ctx.fillRect(sx + 14, sy + 12, 10, 8);
        } else if (vis === 'tapestry') {
          ctx.fillStyle = '#8f2737';
          ctx.fillRect(sx + 10, sy + 6, TILE_PX - 20, TILE_PX - 12);
          ctx.fillStyle = '#e6c25a';
          ctx.fillRect(sx + 14, sy + 10, TILE_PX - 28, 3);
          ctx.fillRect(sx + 21, sy + 16, 6, 12);
          ctx.fillRect(sx + 14, sy + TILE_PX - 11, TILE_PX - 28, 3);
        } else if (vis === 'brazier') {
          ctx.fillStyle = '#b58438';
          ctx.fillRect(sx + 12, sy + 18, TILE_PX - 24, 14);
          ctx.fillStyle = '#4d3820';
          ctx.fillRect(sx + 16, sy + 15, TILE_PX - 32, 6);
          ctx.fillStyle = prop.used ? '#ff9d3b' : '#ffe98a';
          ctx.fillRect(sx + 20, sy + 11, 8, 6);
        } else if (vis === 'grate') {
          ctx.fillStyle = '#2d3442';
          ctx.fillRect(sx + 8, sy + 10, TILE_PX - 16, TILE_PX - 20);
          ctx.fillStyle = '#7e899e';
          for (let gx = sx + 12; gx < sx + TILE_PX - 10; gx += 6) {
            ctx.fillRect(gx, sy + 10, 2, TILE_PX - 20);
          }
        } else if (vis === 'orrery') {
          ctx.fillStyle = '#c9a23f';
          ctx.strokeStyle = '#ffd859';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2, 13, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#62e5ff';
          ctx.fillRect(sx + 21, sy + 21, 6, 6);
        } else {
          // Luminous mushroom grotto
          ctx.fillStyle = '#62e5ff';
          ctx.fillRect(sx + 10, sy + 14, 14, 7);
          ctx.fillRect(sx + 25, sy + 20, 12, 6);
          ctx.fillStyle = '#c8d6e5';
          ctx.fillRect(sx + 15, sy + 21, 4, 10);
          ctx.fillRect(sx + 29, sy + 26, 4, 8);
        }
        if (!prop.used && visible.has(`${prop.x},${prop.y}`)) {
          const spark = (now * 0.005 + prop.x * 2.3) % 6.28;
          ctx.fillStyle = prop.oddityProbed ? '#62e5ff' : '#ffd859';
          ctx.fillRect(
            sx + 12 + Math.round((Math.sin(spark) * 0.5 + 0.5) * 20),
            sy + 8 + Math.round((Math.cos(spark * 1.3) * 0.5 + 0.5) * 14),
            3,
            3
          );
        }
        ctx.restore();
        continue;
      }

      if (prop.kind === 'vault_seal') {
        ctx.save();
        // Carved stone rune plinth
        ctx.fillStyle = '#3b4254';
        ctx.fillRect(sx + 10, sy + 14, TILE_PX - 20, TILE_PX - 18);
        ctx.fillStyle = '#5c667d';
        ctx.fillRect(sx + 12, sy + 10, TILE_PX - 24, TILE_PX - 22);
        ctx.fillStyle = '#252a38';
        ctx.fillRect(sx + 15, sy + 15, TILE_PX - 30, TILE_PX - 30);
        // Glowing rune sigil (gold when unlit, bright cyan once awakened!)
        const pulse = 0.65 + 0.35 * Math.sin(now * 0.006 + prop.x);
        ctx.globalAlpha = prop.used ? 1 : pulse;
        ctx.fillStyle = prop.used ? '#62e5ff' : '#ffd859';
        ctx.fillRect(sx + 21, sy + 17, 6, 3);
        ctx.fillRect(sx + 22, sy + 20, 4, 9);
        ctx.fillRect(sx + 19, sy + 23, 10, 3);
        ctx.restore();
        continue;
      }

      if (prop.kind === 'shortcut_shaft') {
        ctx.save();
        // Stone shaft rim
        ctx.fillStyle = '#474e5e';
        ctx.fillRect(sx + 6, sy + 6, TILE_PX - 12, TILE_PX - 12);
        ctx.fillStyle = '#0d111a';
        ctx.fillRect(sx + 10, sy + 10, TILE_PX - 20, TILE_PX - 20);
        if (!prop.used) {
          // Bolted iron grate bars
          ctx.fillStyle = '#8b95a8';
          ctx.fillRect(sx + 15, sy + 10, 3, TILE_PX - 20);
          ctx.fillRect(sx + 22, sy + 10, 3, TILE_PX - 20);
          ctx.fillRect(sx + 30, sy + 10, 3, TILE_PX - 20);
          ctx.fillStyle = '#ffd859';
          ctx.fillRect(sx + 20, sy + 21, 8, 5);
        } else {
          // Unbolted rope-ladder rungs descending into the shaft!
          ctx.fillStyle = '#c89b54';
          ctx.fillRect(sx + 17, sy + 10, 2, TILE_PX - 20);
          ctx.fillRect(sx + 29, sy + 10, 2, TILE_PX - 20);
          for (let ry = sy + 14; ry < sy + TILE_PX - 12; ry += 6) {
            ctx.fillRect(sx + 17, ry, 14, 2);
          }
          ctx.fillStyle = '#62e5ff';
          ctx.fillRect(sx + 8, sy + 8, 4, 4);
        }
        ctx.restore();
        continue;
      }

      let sp: SpriteKey = 'prop_note';
      if (prop.kind === 'lever') sp = prop.used ? 'prop_lever_on' : 'prop_lever_off';
      else if (prop.kind === 'oil_barrel') sp = 'prop_oil_barrel';
      else if (prop.kind === 'shrine') sp = 'prop_shrine';
      else if (prop.kind === 'key_cache') sp = 'prop_key_cache';
      else if (prop.kind === 'library') sp = 'prop_library';
      else if (prop.kind === 'alcove_bank') sp = 'prop_alcove';
      else if (prop.kind === 'toan_egg') sp = 'prop_toan_egg';
      else if (prop.kind === 'obstacle') sp = 'prop_obstacle';

      ctx.save();
      if (prop.used && (prop.kind === 'shrine' || prop.kind === 'note' || prop.kind === 'library' || prop.kind === 'alcove_bank')) {
        ctx.globalAlpha = 0.58;
      }
      ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
      ctx.restore();

      // Subtle animated glint on unread notes, active shrines, libraries, alcoves, and keys!
      if (!prop.used && visible.has(`${prop.x},${prop.y}`) && (prop.kind === 'shrine' || prop.kind === 'key_cache' || prop.kind === 'note' || prop.kind === 'obstacle' || prop.kind === 'library' || prop.kind === 'alcove_bank')) {
        const spark = (now * 0.005 + prop.x * 2.1) % 6.28;
        const px = sx + 14 + Math.round((Math.sin(spark) * 0.5 + 0.5) * 18);
        const py = sy + 10 + Math.round((Math.cos(spark * 1.4) * 0.5 + 0.5) * 16);
        ctx.fillStyle = prop.kind === 'library' ? '#c89bff' : prop.kind === 'shrine' ? '#62e5ff' : '#ffe98a';
        ctx.fillRect(px, py, 3, 3);
      }
    }

    // Non-Linear Portals, Tentacle Elevators & Teleportation Eggs
    for (const portal of floor.portals ?? []) {
      if (!floor.explored[portal.y]?.[portal.x]) continue;
      const sx = portal.x * TILE_PX - camX;
      const sy = portal.y * TILE_PX - camY;
      if (portal.kind === 'cave_mouth' || portal.kind === 'mound_entrance' || portal.kind === 'passage') {
        const isMound = portal.kind === 'mound_entrance';
        const isPassage = portal.kind === 'passage';
        const lockState = portal.lockState ?? 'open';
        ctx.save();
        if (isPassage) {
          // Clean carved stone archway leading horizontally to an adjacent Megadungeon Area!
          ctx.fillStyle = '#4c5973';
          ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
          ctx.fillStyle = '#151c29';
          ctx.fillRect(sx + 9, sy + 8, TILE_PX - 18, TILE_PX - 10);
          const pulse = 0.25 + 0.16 * Math.sin(now * 0.004 + portal.x);
          ctx.fillStyle = `rgba(110, 220, 255, ${pulse.toFixed(2)})`;
          ctx.fillRect(sx + 12, sy + TILE_PX - 10, TILE_PX - 24, 6);
        } else if (isMound) {
          // Grassy/mossy earthen burial mound with stone lintel & lockState visual!
          ctx.fillStyle = lockState === 'covered' ? '#3d4f33' : '#4a5540';
          ctx.fillRect(sx + 2, sy + 4, TILE_PX - 4, TILE_PX - 6);
          ctx.fillStyle = lockState === 'covered' ? '#516645' : '#65705c';
          ctx.fillRect(sx + 6, sy + 2, TILE_PX - 12, 8);
          if (lockState === 'open') {
            ctx.fillStyle = '#07080d';
            ctx.fillRect(sx + 11, sy + 12, TILE_PX - 22, TILE_PX - 14);
            const pulse = 0.28 + 0.16 * Math.sin(now * 0.004 + portal.x * 1.5);
            ctx.fillStyle = `rgba(255, 200, 92, ${pulse.toFixed(2)})`;
            ctx.fillRect(sx + 14, sy + TILE_PX - 9, TILE_PX - 28, 5);
          } else if (lockState === 'sealed') {
            // Heavy gray coverstone slab blocking entrance
            ctx.fillStyle = '#8b95a8';
            ctx.fillRect(sx + 10, sy + 12, TILE_PX - 20, TILE_PX - 15);
            ctx.strokeStyle = '#1d2433';
            ctx.lineWidth = 2;
            ctx.strokeRect(sx + 10, sy + 12, TILE_PX - 20, TILE_PX - 15);
          } else if (lockState === 'covered') {
            // Overgrown peat & earth mound covering the stones
            ctx.fillStyle = '#4e3b28';
            ctx.fillRect(sx + 9, sy + 13, TILE_PX - 18, TILE_PX - 16);
            ctx.fillStyle = '#3d6938';
            ctx.fillRect(sx + 12, sy + 10, TILE_PX - 24, 6);
          } else {
            // Collapsed sinkhole chasm
            ctx.fillStyle = '#140c1f';
            ctx.fillRect(sx + 9, sy + 11, TILE_PX - 18, TILE_PX - 14);
            ctx.strokeStyle = '#c97b3b';
            ctx.lineWidth = 2;
            ctx.strokeRect(sx + 10, sy + 12, TILE_PX - 20, TILE_PX - 16);
          }
        } else {
          // Handcrafted pixel-art rocky cavern archway carved into the ravine cliff!
          ctx.fillStyle = '#4f463d';
          ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
          ctx.fillStyle = '#6c6053';
          ctx.fillRect(sx + 4, sy + 2, TILE_PX - 8, 6);
          ctx.fillRect(sx + 2, sy + 8, 6, TILE_PX - 12);
          ctx.fillRect(sx + TILE_PX - 8, sy + 8, 6, TILE_PX - 12);
          ctx.fillStyle = '#07080d';
          ctx.fillRect(sx + 10, sy + 10, TILE_PX - 20, TILE_PX - 12);
          ctx.fillRect(sx + 14, sy + 6, TILE_PX - 28, 6);
          const pulse = 0.28 + 0.16 * Math.sin(now * 0.004 + portal.x * 1.7);
          ctx.fillStyle = portal.id.includes('shrine')
            ? `rgba(216, 110, 255, ${pulse.toFixed(2)})`
            : `rgba(255, 178, 72, ${pulse.toFixed(2)})`;
          ctx.fillRect(sx + 13, sy + TILE_PX - 9, TILE_PX - 26, 5);
        }
        // Crisp readable sign pill above the entrance/passage!
        const allFlagGated =
          portal.destinations.length > 0 &&
          portal.destinations.every((d) => Boolean(d.requiredFlag) && !this.controller.getWorldFlag(d.requiredFlag!));
        const badgeText = isMound && allFlagGated
          ? `${portal.shortLabel ?? 'MOUND'} [CHOKED]`
          : isMound && lockState !== 'open'
            ? `${portal.shortLabel ?? 'MOUND'} [${lockState.toUpperCase()}]`
            : portal.shortLabel;
        if (badgeText) {
          ctx.font = 'bold 10px monospace';
          const tw = Math.ceil(ctx.measureText(badgeText).width) + 10;
          const bx = Math.round(sx + TILE_PX / 2 - tw / 2);
          const by = sy - 14;
          ctx.fillStyle = 'rgba(10, 12, 18, 0.88)';
          ctx.fillRect(bx, by, tw, 15);
          const strokeCol = isPassage
            ? '#62e5ff'
            : isMound && allFlagGated
              ? '#8d96a8'
              : isMound && lockState !== 'open'
                ? lockState === 'sealed'
                  ? '#c8d1de'
                  : lockState === 'covered'
                    ? '#8bd47e'
                    : '#ff9447'
                : portal.id.includes('shrine')
                  ? '#d882ff'
                  : '#e6b85c';
          ctx.strokeStyle = strokeCol;
          ctx.lineWidth = 1;
          ctx.strokeRect(bx + 0.5, by + 0.5, tw - 1, 14);
          ctx.fillStyle = strokeCol;
          ctx.textAlign = 'center';
          ctx.fillText(badgeText, sx + TILE_PX / 2, by + 11);
          ctx.textAlign = 'start';
        }
        ctx.restore();
      } else {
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
    }

    for (const br of floor.braziers) {
      if (!floor.explored[br.y][br.x]) continue;
      const sx = br.x * TILE_PX - camX;
      const sy = br.y * TILE_PX - camY;
      const sp: SpriteKey = animFrame === 0 ? 'brazier_0' : 'brazier_1';
      ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
    }

    // Floor 0 Exterior Staging Clearing: Hitching Pad, Parked 8-Bit Mule Cart / Ironbound Wagon & Trail Signs
    if (floor.isExteriorClearing && floor.cartPad) {
      const px = floor.cartPad.x * TILE_PX - camX;
      const py = floor.cartPad.y * TILE_PX - camY;
      const cart = this.controller.state.cart;

      ctx.save();
      // Packed-dirt staging pad + wooden hitching rail
      ctx.fillStyle = 'rgba(138, 102, 58, 0.34)';
      ctx.fillRect(px - 6, py - 4, TILE_PX + 12, TILE_PX + 8);
      ctx.strokeStyle = 'rgba(204, 162, 92, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(px - 6, py - 4, TILE_PX + 12, TILE_PX + 8);
      ctx.setLineDash([]);

      // Hitching post
      ctx.fillStyle = '#6f4824';
      ctx.fillRect(px + TILE_PX - 6, py + 4, 4, 18);
      ctx.fillStyle = '#996838';
      ctx.fillRect(px + TILE_PX - 12, py + 8, 14, 3);

      if (cart?.attached) {
        const isWagon = cart.tier === 'ironbound_wagon';
        const totalGp = cart.haulGp + cart.goldGp;
        const guard = this.controller.getCartGuard();
        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.fillRect(px + 2, py + TILE_PX - 8, TILE_PX - 4, 6);

        // Wooden spoked wheels
        ctx.fillStyle = '#5a3618';
        ctx.beginPath();
        ctx.arc(px + 12, py + TILE_PX - 10, 7, 0, Math.PI * 2);
        ctx.arc(px + TILE_PX - 12, py + TILE_PX - 10, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isWagon ? '#a8b6cc' : '#9c6c3b';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Timber cart bed
        ctx.fillStyle = isWagon ? '#5c3b20' : '#8a592b';
        ctx.fillRect(px + 5, py + 18, TILE_PX - 10, 14);
        ctx.strokeStyle = isWagon ? '#9cb0c9' : '#4a2c12';
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 5, py + 18, TILE_PX - 10, 14);

        if (isWagon) {
          // Ribbed covered canvas arch + iron trim
          ctx.fillStyle = '#efe5cd';
          ctx.beginPath();
          ctx.arc(px + TILE_PX / 2, py + 19, 17, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#73859e';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Iron bands across wagon cover
          ctx.fillStyle = '#73859e';
          ctx.fillRect(px + 15, py + 5, 2, 14);
          ctx.fillRect(px + 29, py + 5, 2, 14);
          // Gold lockbox glint
          ctx.fillStyle = '#ffd859';
          ctx.fillRect(px + 21, py + 23, 6, 5);
        } else if (totalGp > 0 || cart.items.length > 0) {
          // Piled treasure sacks & gleaming coins in open Mule Cart bed!
          ctx.fillStyle = '#c49b4f';
          ctx.fillRect(px + 9, py + 12, 12, 8);
          ctx.fillStyle = '#ffd859';
          ctx.fillRect(px + 22, py + 13, 12, 7);
          ctx.fillStyle = '#fff5b8';
          ctx.fillRect(px + 25, py + 14, 3, 2);
          ctx.fillRect(px + 30, py + 16, 2, 2);
        } else {
          // Empty wooden side rails
          ctx.fillStyle = '#b07b42';
          ctx.fillRect(px + 7, py + 14, TILE_PX - 14, 3);
        }

        // Floating status pill above parked Cart / Wagon
        const label =
          totalGp > 0
            ? `${isWagon ? 'WAGON' : 'CART'}: ${totalGp.toLocaleString()} GP`
            : isWagon
              ? 'EXPEDITION WAGON'
              : 'MULE CART';
        ctx.font = 'bold 10px monospace';
        const tw = ctx.measureText(label).width + 10;
        const lx = Math.round(px + TILE_PX / 2 - tw / 2);
        const ly = py - 15;
        ctx.fillStyle = 'rgba(10, 15, 24, 0.9)';
        ctx.fillRect(lx, ly, tw, 14);
        ctx.strokeStyle = guard ? '#67dcff' : totalGp > 0 ? '#ffd859' : '#9aa7bd';
        ctx.lineWidth = 1;
        ctx.strokeRect(lx + 0.5, ly + 0.5, tw - 1, 13);
        ctx.fillStyle = guard ? '#88e7ff' : '#ffd859';
        ctx.fillText(label, lx + 5, ly + 10);

        if (guard) {
          const gLabel = `🛡 ${guard.name.split(' ')[0]}`;
          const gw = ctx.measureText(gLabel).width + 8;
          ctx.fillStyle = 'rgba(14, 28, 42, 0.92)';
          ctx.fillRect(Math.round(px + TILE_PX / 2 - gw / 2), py + TILE_PX + 2, gw, 13);
          ctx.fillStyle = '#7ce2ff';
          ctx.fillText(gLabel, Math.round(px + TILE_PX / 2 - gw / 2) + 4, py + TILE_PX + 12);
        }
      } else {
        ctx.font = 'bold 9px monospace';
        const emptyLbl = 'CART PAD';
        const ew = ctx.measureText(emptyLbl).width + 8;
        ctx.fillStyle = 'rgba(12, 18, 28, 0.78)';
        ctx.fillRect(Math.round(px + TILE_PX / 2 - ew / 2), py + TILE_PX - 12, ew, 13);
        ctx.fillStyle = '#c9b48a';
        ctx.fillText(emptyLbl, Math.round(px + TILE_PX / 2 - ew / 2) + 4, py + TILE_PX - 2);
      }

      // Crisp directional labels for North Entrance Archway & South Overworld Trail
      if (floor.stairsDown) {
        const dx = floor.stairsDown.x * TILE_PX - camX;
        const dy = floor.stairsDown.y * TILE_PX - camY;
        const txt = '▼ DUNGEON ENTRANCE (FL 1)';
        ctx.font = 'bold 10px monospace';
        const w = ctx.measureText(txt).width + 10;
        ctx.fillStyle = 'rgba(16, 12, 12, 0.88)';
        ctx.fillRect(Math.round(dx + TILE_PX / 2 - w / 2), dy - 16, w, 14);
        ctx.fillStyle = '#ff9d5c';
        ctx.fillText(txt, Math.round(dx + TILE_PX / 2 - w / 2) + 5, dy - 6);
      }
      if (floor.stairsUp) {
        const ux = floor.stairsUp.x * TILE_PX - camX;
        const uy = floor.stairsUp.y * TILE_PX - camY;
        const txt = '▲ OVERWORLD TRAIL';
        ctx.font = 'bold 10px monospace';
        const w = ctx.measureText(txt).width + 10;
        ctx.fillStyle = 'rgba(12, 20, 14, 0.88)';
        ctx.fillRect(Math.round(ux + TILE_PX / 2 - w / 2), uy + TILE_PX + 2, w, 14);
        ctx.fillStyle = '#7dffb2';
        ctx.fillText(txt, Math.round(ux + TILE_PX / 2 - w / 2) + 5, uy + TILE_PX + 12);
      }
      ctx.restore();
    }

    for (const chest of floor.chests) {
      const cSz = chest.size === 2 || chest.isHoard ? 2 : 1;
      let anyExplored = false;
      let anyVisible = false;
      for (let dy = 0; dy < cSz; dy++) {
        for (let dx = 0; dx < cSz; dx++) {
          if (floor.explored[chest.y + dy]?.[chest.x + dx]) anyExplored = true;
          if (visible.has(`${chest.x + dx},${chest.y + dy}`)) anyVisible = true;
        }
      }
      if (!anyExplored) continue;
      const sx = chest.x * TILE_PX - camX;
      const sy = chest.y * TILE_PX - camY;
      const spanPx = TILE_PX * cSz;

      if (chest.isHoard) {
        if (!chest.opened && anyVisible) {
          const pulse = 0.55 + 0.35 * Math.sin(now * 0.0045 + chest.x);
          const cx = sx + spanPx / 2;
          const cy = sy + spanPx * 0.56;
          ctx.save();
          const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, spanPx * 0.62);
          grad.addColorStop(0, `rgba(255, 224, 102, ${(0.34 * pulse).toFixed(2)})`);
          grad.addColorStop(0.65, `rgba(255, 174, 48, ${(0.18 * pulse).toFixed(2)})`);
          grad.addColorStop(1, 'rgba(255, 174, 48, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.ellipse(cx, cy, spanPx * 0.62, spanPx * 0.44, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (chest.isGoldPile) {
        if (chest.opened || chest.gold <= 0) continue;
        ctx.drawImage(atlas.canvases.coin_pile, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
        continue;
      }

      const sp: SpriteKey = chest.opened ? 'hoard_looted' : 'hoard_pile';
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, spanPx, spanPx);

        if (!chest.opened && anyVisible) {
          const colors = ['#fff078', '#62e5ff', '#ff6e59', '#ffe07d'];
          for (let i = 0; i < 4; i++) {
            const ph = (now * 0.0045 + chest.x + i * 1.7) % 6.28;
            const px = sx + 14 + Math.round((Math.sin(ph + i) * 0.5 + 0.5) * (spanPx - 28));
            const py = sy + 14 + Math.round((Math.cos(ph * 1.3 + i) * 0.5 + 0.5) * (spanPx - 28));
            ctx.fillStyle = colors[i];
            ctx.fillRect(px, py, 3, 3);
          }
        }
        continue;
      }

      if (chest.isGoldPile) {
        if (chest.opened || chest.gold <= 0) continue;
        ctx.drawImage(atlas.canvases.coin_pile, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
        continue;
      }

      const sp: SpriteKey = chest.opened
        ? 'chest_open'
        : chest.locked
          ? 'chest_locked'
          : 'chest_closed';
      ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);

      // Subtle iridescent sparkle on unopened magic vault chests!
      if (!chest.opened && chest.lootItem && anyVisible) {
        const sparkPhase = (now * 0.004 + chest.x * 1.3) % 6.28;
        const px = sx + 12 + Math.round((Math.sin(sparkPhase) * 0.5 + 0.5) * 22);
        const py = sy + 10 + Math.round((Math.cos(sparkPhase * 1.3) * 0.5 + 0.5) * 18);
        ctx.fillStyle = Math.sin(sparkPhase * 2) > 0 ? '#ffe98a' : '#8ceeff';
        ctx.fillRect(px, py, 3, 3);
      }
      // Detected lock trap warning indicator on chest!
      if (!chest.opened && chest.trapped && chest.trapDetected && !chest.trapDisarmed) {
        const pulse = 0.65 + 0.35 * Math.sin(now * 0.01);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 118, 66, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 5, sy + 5, TILE_PX - 10, TILE_PX - 10);
        ctx.fillStyle = '#ff9447';
        ctx.font = 'bold 10px monospace';
        ctx.fillText('!', sx + TILE_PX - 12, sy + 13);
        ctx.restore();
      }
    }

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

    // 2c. Active Floor Ration Bait Bundles
    for (const bait of floor.baitSpots ?? []) {
      if (!visible.has(`${bait.x},${bait.y}`) && !this.controller.peekedTiles.has(`${bait.x},${bait.y}`)) continue;
      const sx = bait.x * TILE_PX - camX;
      const sy = bait.y * TILE_PX - camY;
      const pulse = 0.22 + 0.14 * Math.sin(now * 0.006 + bait.x);
      ctx.save();
      ctx.fillStyle = `rgba(240, 184, 110, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2 + 4, 13, 0, Math.PI * 2);
      ctx.fill();
      // Tied leather ration parcel + scent wisps
      ctx.fillStyle = '#8b572a';
      ctx.fillRect(sx + 15, sy + 20, 18, 12);
      ctx.fillStyle = '#c98842';
      ctx.fillRect(sx + 17, sy + 22, 14, 8);
      ctx.fillStyle = '#f5d28c';
      ctx.fillRect(sx + 22, sy + 20, 4, 12);
      ctx.fillRect(sx + 15, sy + 24, 18, 3);
      ctx.restore();
    }

    const peeked = this.controller.peekedTiles;

    // 3. Tactical Combat Grid Overlays (and Out-of-Combat Spell & Distraction Aiming!)
    const exploreAim = !this.controller.state.combat.active ? this.controller.exploreSpellAim : null;
    const exploreDistAim = !this.controller.state.combat.active ? this.controller.exploreDistractionAim : null;
    if (exploreDistAim) {
      const distTargets = this.controller.getDistractionTargetableTiles();
      const isBait = exploreDistAim === 'bait';
      for (const key of distTargets) {
        const [tx, ty] = key.split(',').map(Number);
        const sx = tx * TILE_PX - camX;
        const sy = ty * TILE_PX - camY;
        ctx.fillStyle = isBait ? 'rgba(240, 184, 110, 0.22)' : 'rgba(130, 212, 255, 0.18)';
        ctx.fillRect(sx + 3, sy + 3, TILE_PX - 6, TILE_PX - 6);
        ctx.strokeStyle = isBait ? 'rgba(245, 206, 132, 0.78)' : 'rgba(165, 226, 255, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 3, sy + 3, TILE_PX - 6, TILE_PX - 6);
      }
      if (this.hoveredTile && distTargets.has(`${this.hoveredTile.x},${this.hoveredTile.y}`)) {
        const hx = this.hoveredTile.x * TILE_PX + TILE_PX / 2 - camX;
        const hy = this.hoveredTile.y * TILE_PX + TILE_PX / 2 - camY;
        ctx.save();
        ctx.setLineDash([6, 4]);
        ctx.strokeStyle = isBait ? 'rgba(255, 206, 120, 0.85)' : 'rgba(255, 224, 125, 0.82)';
        ctx.fillStyle = isBait ? 'rgba(240, 184, 110, 0.08)' : 'rgba(255, 224, 125, 0.06)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, 7.2 * TILE_PX, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    if (
      (this.controller.state.combat.active && this.controller.state.combat.phase === 'party') ||
      exploreAim
    ) {
      const reachable = exploreAim ? new Map() : this.controller.getReachableTilesForActive().tiles;
      const targetables = this.controller.getTargetableTilesForActive();
      const actMode = exploreAim ? exploreAim.mode : this.controller.state.combat.actionMode;
      const isHealMode =
        actMode === 'cast_cure' ||
        actMode === 'cast_cure_serious' ||
        actMode === 'cast_neutralize_poison' ||
        actMode === 'cast_raise_dead' ||
        actMode === 'cast_prot_evil' ||
        actMode === 'cast_invis' ||
        actMode === 'cast_prot_missiles' ||
        actMode === 'cast_striking' ||
        actMode === 'cast_cure_disease' ||
        actMode === 'cast_remove_curse';
      const isChargeMode = actMode === 'charge';

      if (!isChargeMode) {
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
      } else {
        // Highlight straight-line charge lanes for all valid charge targets!
        const activeHero = this.controller.getActiveCombatMember();
        const chargeMap = this.controller.getChargeTargetsForActive();
        if (activeHero) {
          for (const plan of chargeMap.values()) {
            const dx = Math.sign(plan.stopX - activeHero.x);
            const dy = Math.sign(plan.stopY - activeHero.y);
            const hovered =
              this.hoveredTile &&
              this.hoveredTile.x === plan.monster.x &&
              this.hoveredTile.y === plan.monster.y;
            for (let s = 1; s <= plan.steps; s++) {
              const lx = (activeHero.x + dx * s) * TILE_PX - camX;
              const ly = (activeHero.y + dy * s) * TILE_PX - camY;
              ctx.fillStyle = hovered ? 'rgba(255, 196, 64, 0.32)' : 'rgba(255, 196, 64, 0.14)';
              ctx.fillRect(lx + 4, ly + 4, TILE_PX - 8, TILE_PX - 8);
              ctx.strokeStyle = hovered ? 'rgba(255, 224, 110, 0.92)' : 'rgba(255, 196, 64, 0.45)';
              ctx.lineWidth = 2;
              ctx.strokeRect(lx + 4, ly + 4, TILE_PX - 8, TILE_PX - 8);
            }
          }
        }
      }

      for (const key of targetables) {
        const [tx, ty] = key.split(',').map(Number);
        const sx = tx * TILE_PX - camX;
        const sy = ty * TILE_PX - camY;
        ctx.fillStyle = isHealMode
          ? 'rgba(88, 201, 107, 0.30)'
          : isChargeMode
            ? 'rgba(255, 174, 56, 0.38)'
            : 'rgba(255, 86, 72, 0.30)';
        ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        ctx.strokeStyle = isHealMode
          ? 'rgba(120, 235, 140, 0.95)'
          : isChargeMode
            ? 'rgba(255, 224, 96, 0.98)'
            : 'rgba(255, 110, 92, 0.95)';
        ctx.lineWidth = isChargeMode ? 3 : 2;
        ctx.strokeRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
      }

      // Live Fireball 3x3 & Lightning Bolt 6-tile AoE preview on hover (red warning if an ally would be hit!)
      const activeCaster = exploreAim
        ? this.controller.state.party.find((m) => m.id === exploreAim.casterId && m.alive) ?? null
        : this.controller.getActiveCombatMember();
      if (this.hoveredTile && activeCaster) {
        const hx = this.hoveredTile.x;
        const hy = this.hoveredTile.y;
        const inRange =
          Math.hypot(hx - activeCaster.x, hy - activeCaster.y) <= 6 &&
          this.controller.visibility.visible.has(`${hx},${hy}`);
        if (
          (actMode === 'cast_fireball' ||
            actMode === 'cast_ice_storm' ||
            actMode === 'cast_cloudkill' ||
            actMode === 'cast_flame_strike' ||
            actMode === 'cast_blade_barrier' ||
            actMode === 'cast_delayed_fireball' ||
            actMode === 'cast_horrid_wilting' ||
            actMode === 'cast_sunburst' ||
            actMode === 'cast_meteor_swarm' ||
            actMode === 'cast_storm_of_vengeance' ||
            actMode === 'cast_silence_15' ||
            actMode === 'cast_wall_of_fire' ||
            actMode === 'cast_confusion' ||
            actMode === 'cast_insect_plague' ||
            actMode === 'cast_death_spell' ||
            actMode === 'cast_prismatic_spray' ||
            actMode === 'cast_power_word_blind' ||
            actMode === 'cast_fire_storm') &&
          inRange
        ) {
          const isLarge5x5 =
            actMode === 'cast_meteor_swarm' ||
            actMode === 'cast_storm_of_vengeance' ||
            actMode === 'cast_fire_storm';
          const preview = this.controller.getAreaBlastTiles(floor, hx, hy, isLarge5x5 ? 2 : 1);
          const fillCol =
            actMode === 'cast_ice_storm' || actMode === 'cast_storm_of_vengeance' || actMode === 'cast_silence_15'
              ? 'rgba(98, 212, 255, 0.36)'
              : actMode === 'cast_cloudkill' || actMode === 'cast_insect_plague'
                ? 'rgba(98, 217, 107, 0.34)'
                : actMode === 'cast_horrid_wilting' ||
                    actMode === 'cast_confusion' ||
                    actMode === 'cast_death_spell' ||
                    actMode === 'cast_prismatic_spray' ||
                    actMode === 'cast_power_word_blind'
                  ? 'rgba(182, 107, 255, 0.34)'
                  : actMode === 'cast_sunburst' || actMode === 'cast_blade_barrier' || actMode === 'cast_flame_strike'
                    ? 'rgba(255, 224, 110, 0.36)'
                    : 'rgba(255, 110, 48, 0.38)';
          const foeOnlyAoe =
            actMode === 'cast_horrid_wilting' ||
            actMode === 'cast_sunburst' ||
            actMode === 'cast_meteor_swarm' ||
            actMode === 'cast_storm_of_vengeance' ||
            actMode === 'cast_silence_15' ||
            actMode === 'cast_wall_of_fire' ||
            actMode === 'cast_confusion' ||
            actMode === 'cast_insect_plague' ||
            actMode === 'cast_death_spell' ||
            actMode === 'cast_prismatic_spray' ||
            actMode === 'cast_power_word_blind' ||
            actMode === 'cast_fire_storm';
          const blocked = !foeOnlyAoe && preview.hitsAlly;
          for (const pt of preview.tiles) {
            const px = pt.x * TILE_PX - camX;
            const py = pt.y * TILE_PX - camY;
            ctx.fillStyle = blocked ? 'rgba(255, 42, 42, 0.34)' : fillCol;
            ctx.fillRect(px + 2, py + 2, TILE_PX - 4, TILE_PX - 4);
            ctx.strokeStyle = blocked ? 'rgba(255, 86, 86, 0.95)' : 'rgba(255, 214, 96, 0.95)';
            ctx.lineWidth = 2;
            ctx.strokeRect(px + 2, py + 2, TILE_PX - 4, TILE_PX - 4);
          }
        } else if (
          (actMode === 'cast_lightning' || actMode === 'cast_cone_of_cold') &&
          inRange &&
          (hx !== activeCaster.x || hy !== activeCaster.y)
        ) {
          const preview = this.controller.getLightningLineTiles(floor, activeCaster.x, activeCaster.y, hx, hy);
          for (const pt of preview.tiles) {
            const px = pt.x * TILE_PX - camX;
            const py = pt.y * TILE_PX - camY;
            ctx.fillStyle = preview.hitsAlly ? 'rgba(255, 42, 42, 0.34)' : 'rgba(103, 220, 255, 0.38)';
            ctx.fillRect(px + 2, py + 2, TILE_PX - 4, TILE_PX - 4);
            ctx.strokeStyle = preview.hitsAlly ? 'rgba(255, 86, 86, 0.95)' : 'rgba(190, 245, 255, 0.95)';
            ctx.lineWidth = 2;
            ctx.strokeRect(px + 2, py + 2, TILE_PX - 4, TILE_PX - 4);
          }
        }
      }
    }

    if (this.hoveredTile && floor.explored[this.hoveredTile.y]?.[this.hoveredTile.x]) {
      const sx = this.hoveredTile.x * TILE_PX - camX;
      const sy = this.hoveredTile.y * TILE_PX - camY;
      ctx.strokeStyle = 'rgba(255, 224, 125, 0.62)';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, TILE_PX - 2, TILE_PX - 2);
    }

    // 3a. Dungeon Click-to-Walk Auto-Path Breadcrumbs
    if (!this.controller.state.combat.active && this.controller.dungeonAutoPath.length > 0) {
      const path = this.controller.dungeonAutoPath;
      for (let i = 0; i < path.length; i++) {
        const pt = path[i];
        const px = pt.x * TILE_PX + TILE_PX / 2 - camX;
        const py = pt.y * TILE_PX + TILE_PX / 2 - camY;
        const isLast = i === path.length - 1;
        ctx.fillStyle = isLast ? 'rgba(255, 216, 89, 0.85)' : 'rgba(255, 224, 125, 0.45)';
        ctx.beginPath();
        ctx.arc(px, py, isLast ? 5 : 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3b. Friendly Dungeon NPCs (Rescuables, Scouts, Hermits)
    for (const npc of floor.npcs ?? []) {
      if (npc.removed) continue;
      if (!visible.has(`${npc.x},${npc.y}`)) continue;
      const npcVis = this.controller.vfx.getVisualTilePos(`npc:${npc.id}`, npc.x, npc.y, now);
      const sx = Math.round(npcVis.x * TILE_PX - camX);
      const sy = Math.round(npcVis.y * TILE_PX - camY);
      const nBob = npcVis.moving ? npcVis.hopPx : (Math.floor((now + npc.x * 110) / 480) % 2 === 0 ? 0 : -2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(sx + 10, sy + TILE_PX - 8, TILE_PX - 20, 5);
      const spKey = (npc.sprite in atlas.canvases ? npc.sprite : 'halfling') as keyof typeof atlas.canvases;
      ctx.drawImage(atlas.canvases[spKey], 0, 0, 16, 16, sx, sy + nBob, TILE_PX, TILE_PX);
      const isEscort =
        npc.npcId === 'b6_simion_wharf' &&
        Boolean(this.controller.getWorldFlag('b6_escorting_simion')) &&
        !this.controller.getWorldFlag('b6_flaviare_slain');
      ctx.strokeStyle = isEscort ? 'rgba(103, 220, 255, 0.92)' : 'rgba(255, 224, 102, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = isEscort ? '#67dcff' : '#ffe066';
      ctx.fillText(isEscort ? 'ESCORT' : 'TALK', sx + (isEscort ? 6 : 10), sy + 10);
      const npcDef = getActiveNpcs()[npc.npcId];
      if (npcDef) {
        const qInd = this.controller.getNpcQuestIndicator(npcDef);
        if (qInd.hasAvailable || qInd.hasClaimable) {
          drawQuestIndicatorBadges(ctx, sx + TILE_PX / 2, sy - 14, qInd, now);
        }
      }
    }

    // 4. Monsters (Y-sorted so tall Large & Huge 2×2 creatures cleanly overlap behind-tiles!)
    const visibleMonsters = floor.monsters
      .filter(
        (m) =>
          m.alive &&
          getMonsterCells(m).some((c) => visible.has(`${c.x},${c.y}`) || peeked.has(`${c.x},${c.y}`))
      )
      .sort(
        (a, b) =>
          a.y + getMonsterSize(a) - 1 - (b.y + getMonsterSize(b) - 1) ||
          (a.boss ? 1 : 0) - (b.boss ? 1 : 0)
      );

    for (const m of visibleMonsters) {
      const off = this.controller.vfx.getEntityOffset(m.id, now);
      const mVis = this.controller.vfx.getVisualTilePos(m.id, m.x, m.y, now, 130);
      const mBob = mVis.moving
        ? mVis.hopPx
        : m.asleep || (m.heldRounds ?? 0) > 0
          ? 0
          : Math.floor((now + m.x * 130) / 480) % 2 === 0
            ? 0
            : -2;
      const sx = Math.round(mVis.x * TILE_PX - camX) + off.dx;
      const sy = Math.round(mVis.y * TILE_PX - camY) + off.dy;

      const footTiles = getMonsterSize(m);
      const isHuge = footTiles === 2;
      const footPx = TILE_PX * footTiles;
      const isLarge = Boolean(m.large || MONSTER_TEMPLATES[m.kind]?.large);
      const isBoss = Boolean(m.boss);
      const isMiniBoss = !isBoss && Boolean(m.bossId);
      const scale = isHuge
        ? isBoss
          ? 2.24
          : 2.12
        : isBoss && isLarge
          ? 1.42
          : isMiniBoss && isLarge
            ? 1.34
            : isLarge
              ? 1.28
              : isBoss
                ? 1.18
                : isMiniBoss
                  ? 1.10
                  : 1.0;

      const drawW = Math.round(TILE_PX * scale);
      const drawH = Math.round(TILE_PX * scale);
      const drawX = Math.round(sx + (footPx - drawW) / 2);
      const drawY = Math.round(sy + footPx - drawH + (isHuge ? 5 : scale > 1 ? 3 : 0));
      const footCx = sx + footPx / 2;
      const footCy = sy + footPx - (isHuge ? 8 : 6);

      // Subtle 2×2 tactical footprint rim under Huge creatures so all 4 occupied tiles read clearly!
      if (isHuge) {
        ctx.save();
        ctx.fillStyle = this.controller.state.combat.active
          ? 'rgba(255, 86, 68, 0.12)'
          : 'rgba(255, 198, 86, 0.08)';
        ctx.fillRect(sx + 2, sy + 2, footPx - 4, footPx - 4);
        ctx.strokeStyle = this.controller.state.combat.active
          ? 'rgba(255, 118, 92, 0.42)'
          : 'rgba(255, 214, 110, 0.28)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        ctx.strokeRect(sx + 2, sy + 2, footPx - 4, footPx - 4);
        ctx.restore();
      }

      // Ground aura beneath Bosses & Named Champions (drawn under feet for depth!)
      if (isBoss) {
        const pulse = 0.55 + 0.35 * Math.sin(now * 0.006 + m.x);
        const auraR = isHuge
          ? Math.round(TILE_PX * 0.98)
          : Math.round((TILE_PX * 0.54) * Math.max(1, scale * 0.88));
        ctx.save();
        const grad = ctx.createRadialGradient(footCx, footCy - 2, 4, footCx, footCy - 2, auraR + 6);
        grad.addColorStop(0, `rgba(255, 68, 56, ${(0.34 * pulse).toFixed(2)})`);
        grad.addColorStop(0.65, `rgba(255, 198, 72, ${(0.24 * pulse).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(255, 68, 56, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(footCx, footCy - 2, auraR + 6, Math.round((auraR + 6) * 0.56), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 214, 92, ${(0.65 + 0.3 * pulse).toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(footCx, footCy - 2, auraR, Math.round(auraR * 0.48), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 76, 76, ${(0.75 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(footCx, footCy - 2, auraR - 4, Math.round((auraR - 4) * 0.46), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (isMiniBoss) {
        const pulse = 0.5 + 0.3 * Math.sin(now * 0.005 + m.x);
        const auraR = isHuge
          ? Math.round(TILE_PX * 0.88)
          : Math.round(TILE_PX * 0.44 * Math.max(1, scale * 0.86));
        ctx.save();
        ctx.strokeStyle = `rgba(255, 198, 86, ${(0.55 + 0.25 * pulse).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(footCx, footCy - 2, auraR, Math.round(auraR * 0.45), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = isHuge || isLarge || isBoss ? 'rgba(0,0,0,0.56)' : 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(
        footCx,
        footCy,
        Math.round((TILE_PX * (isHuge ? 0.38 : 0.32)) * scale),
        Math.round((isHuge ? 6.5 : 3.5) * Math.max(1, isHuge ? 1.15 : scale * 0.9)),
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      const sprite = atlas.canvases[m.kind] ?? atlas.canvases.goblin;
      ctx.drawImage(sprite, 0, 0, 16, 16, drawX, drawY + mBob, drawW, drawH);

      const topAnchorY = drawY + mBob;

      if (isBoss) {
        const ratio = Math.max(0, m.hp / Math.max(1, m.maxHp));
        const barW = Math.max(footPx - 4, Math.round(drawW * 0.86));
        const barX = Math.round(footCx - barW / 2);
        const barY = topAnchorY - 7;
        ctx.save();
        ctx.fillStyle = '#111520';
        ctx.fillRect(barX - 1, barY - 1, barW + 2, 7);
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX - 1, barY - 1, barW + 2, 7);
        ctx.fillStyle = '#e53e3e';
        ctx.fillRect(barX, barY, Math.round(barW * ratio), 5);
        ctx.fillStyle = 'rgba(255, 196, 120, 0.45)';
        ctx.fillRect(barX, barY, Math.round(barW * ratio), 1.5);
        const label = `♛ ${m.name}`;
        ctx.font = 'bold 10px monospace';
        const pillW = Math.min(200, ctx.measureText(label).width + 12);
        const pillX = Math.round(footCx - pillW / 2);
        const pillY = barY - 16;
        ctx.fillStyle = 'rgba(14, 10, 18, 0.90)';
        ctx.fillRect(pillX, pillY, pillW, 14);
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(pillX, pillY, pillW, 14);
        ctx.fillStyle = '#ffd859';
        ctx.textAlign = 'center';
        ctx.fillText(label, footCx, pillY + 10.5, pillW - 6);
        ctx.restore();
      } else {
        if (isMiniBoss) {
          ctx.save();
          const badgeY = topAnchorY - 7;
          ctx.fillStyle = 'rgba(14, 16, 24, 0.9)';
          ctx.beginPath();
          ctx.arc(footCx, badgeY, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffd859';
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.fillStyle = '#ffd859';
          ctx.font = 'bold 9.5px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('★', footCx, badgeY + 3.2);
          ctx.restore();
        }
        if (m.hp < m.maxHp) {
          const ratio = Math.max(0, m.hp / m.maxHp);
          const barW = Math.round(footPx - 12);
          const barX = Math.round(footCx - barW / 2);
          const barY = Math.min(sy + 2, topAnchorY + 1);
          ctx.fillStyle = '#141923';
          ctx.fillRect(barX, barY, barW, 5);
          ctx.fillStyle = '#e04f4f';
          ctx.fillRect(barX + 1, barY + 1, Math.round((barW - 2) * ratio), 3);
        }
      }

      if (this.controller.state.combat.active && m.facing && m.disposition !== 'truce' && m.disposition !== 'surrendered') {
        this.drawFacingChevron(
          ctx,
          isHuge ? Math.round(footCx - TILE_PX / 2) : sx,
          isHuge ? Math.round(sy + footPx / 2 - TILE_PX / 2) : sy,
          m.facing,
          'rgba(255, 118, 92, 0.88)'
        );
      }

      const tagY = isBoss ? topAnchorY + 10 : Math.min(sy + 11, topAnchorY + 10);
      if (m.asleep) {
        ctx.font = 'bold 12px monospace';
        ctx.fillStyle = '#73ecff';
        ctx.fillText('ZzZ', footCx - 10, tagY + 1);
      } else if ((m.heldRounds ?? 0) > 0) {
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = '#ffe98a';
        ctx.fillText('HELD', footCx - 14, tagY + 1);
      } else if (m.fleeing) {
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = '#ffd859';
        const isTurned = (m.turnedRounds ?? 0) > 0;
        ctx.fillText(isTurned ? `TURN ${m.turnedRounds}` : 'FLEE', footCx - (isTurned ? 20 : 14), tagY);
      } else if ((m.tauntedRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#ff6e52';
        ctx.fillText('TAUNT', sx + 6, tagY);
      } else if ((m.blindedRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#ffe98a';
        ctx.fillText('BLIND', sx + 6, tagY);
      } else if ((m.baitedTurns ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#f0b86e';
        ctx.fillText('FEED', sx + 10, tagY);
      } else if ((m.suspiciousTurns ?? 0) > 0) {
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = '#ffd859';
        ctx.fillText('? SUS', sx + 5, tagY);
      } else if (m.distracted) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#9ee6b8';
        ctx.fillText('IDLE', sx + 10, tagY);
      } else if (m.disposition === 'wary') {
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = m.friendlyReaction ? '#62e5ff' : '#ffd859';
        ctx.fillText('? WARY', sx + 2, tagY);
      } else if (m.disposition === 'truce') {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#7dffb2';
        ctx.fillText('TRUCE', sx + 6, tagY);
      } else if (m.disposition === 'surrendered') {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#ffe98a';
        ctx.fillText('YIELD', sx + 6, tagY);
      }
    }

    // 5. Living Party Members (with smooth tile glide, walk hop, magic aura & lunge/recoil offsets)
    const activeId = this.controller.state.combat.activeMemberId;
    const soloScout = this.controller.getSoloScout();
    const living = this.controller.getLivingParty();
    for (let i = living.length - 1; i >= 0; i--) {
      const m = living[i];
      const off = this.controller.vfx.getEntityOffset(m.id, now);
      const pVis = this.controller.vfx.getVisualTilePos(m.id, m.x, m.y, now);
      const pBob = pVis.moving
        ? pVis.hopPx
        : (m.paralyzedRounds ?? 0) > 0
          ? 0
          : i % 2 === 0
            ? bobOffset
            : -bobOffset;
      const sx = Math.round(pVis.x * TILE_PX - camX) + off.dx;
      const sy = Math.round(pVis.y * TILE_PX - camY) + off.dy;

      if (this.controller.state.combat.active && m.id === activeId) {
        ctx.fillStyle = 'rgba(255, 216, 89, 0.24)';
        ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 2;
        ctx.strokeRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
      } else if (!this.controller.state.combat.active && soloScout && m.id === soloScout.id) {
        ctx.save();
        ctx.strokeStyle = 'rgba(98, 229, 255, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(sx + 3, sy + 3, TILE_PX - 6, TILE_PX - 6);
        ctx.restore();
      }

      ctx.fillStyle = 'rgba(0,0,0,0.48)';
      ctx.fillRect(sx + 10, sy + TILE_PX - 8, TILE_PX - 20, 5);

      const sp = this.memberSpriteKey(m);
      if ((m.mirrorImages ?? 0) > 0) {
        const echoShift = Math.round(Math.sin(now * 0.008) * 5) + 6;
        ctx.save();
        ctx.globalAlpha = 0.42;
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx - echoShift, sy + pBob, TILE_PX, TILE_PX);
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx + echoShift, sy + pBob, TILE_PX, TILE_PX);
        ctx.restore();
      }
      const partyCreeping =
        !this.controller.state.combat.active &&
        this.controller.isPartyStealthActive() &&
        (!soloScout || m.id === soloScout.id);
      if (m.invisible || m.stealthed || partyCreeping) {
        ctx.save();
        ctx.globalAlpha = m.invisible ? 0.38 : m.stealthed ? 0.54 : 0.62;
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy + pBob, TILE_PX, TILE_PX);
        if (!m.invisible) {
          ctx.strokeStyle = m.stealthed ? 'rgba(183, 132, 255, 0.78)' : 'rgba(143, 182, 255, 0.52)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2, 19, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, sx, sy + pBob, TILE_PX, TILE_PX);
      }

      if (!this.controller.state.combat.active && soloScout) {
        ctx.font = 'bold 9px monospace';
        if (m.id === soloScout.id) {
          ctx.fillStyle = '#62e5ff';
          ctx.fillText('SCOUT', sx + 9, sy + 9);
        } else if (i === 0 || (i === 1 && living[0].id === soloScout.id)) {
          ctx.fillStyle = 'rgba(210, 220, 240, 0.85)';
          ctx.fillText('HOLD', sx + 12, sy + 9);
        }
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

      if (this.controller.state.combat.active && m.facing) {
        this.drawFacingChevron(ctx, sx, sy, m.facing, 'rgba(130, 224, 255, 0.88)');
      } else if (!this.controller.state.combat.active && i === 0 && living.length > 1) {
        // Subtle golden point-leader marker so it's always obvious who is in front after reversing
        const cx = sx + TILE_PX / 2;
        const cy = sy + pBob + 3;
        ctx.fillStyle = '#ffd859';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5);
        ctx.lineTo(cx + 4, cy + 1);
        ctx.lineTo(cx - 4, cy + 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(12, 18, 28, 0.9)';
        ctx.lineWidth = 1;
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
      } else if (m.stealthed) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#c89bff';
        ctx.fillText('HID', sx + 13, sy + 10);
      } else if (!this.controller.state.combat.active && i === 0 && this.controller.state.partySneaking) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#8fb6ff';
        ctx.fillText('SNEAK', sx + 7, sy + 10);
      } else if ((m.mirrorImages ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#67dcff';
        ctx.fillText(`IMGx${m.mirrorImages}`, sx + 8, sy + 10);
      } else if (m.chargeAcPenalty) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#ffae38';
        ctx.fillText('-2AC', sx + 10, sy + 10);
      } else if (m.guarding || (m.shieldBuffRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#7fd4ff';
        ctx.fillText((m.shieldBuffRounds ?? 0) > 0 ? 'SHD' : 'GRD', sx + 12, sy + 10);
      } else if ((m.hasteRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#ffe98a';
        ctx.fillText('HST', sx + 12, sy + 10);
      } else if ((m.strikingRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#ffd859';
        ctx.fillText('STRK', sx + 10, sy + 10);
      } else if ((m.protNormalMissilesRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#67dcff';
        ctx.fillText('MSL', sx + 12, sy + 10);
      } else if ((m.protEvilRounds ?? 0) > 0) {
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#ffe98a';
        ctx.fillText('PROT', sx + 10, sy + 10);
      }
    }

    // 6. Smooth Dynamic Colored Lightmap Compositing (Supports Open-Sky Day/Night Sunlight + Underground Torchlight!)
    this.renderDynamicLightmap(floor, camX, camY, viewW, viewH, flicker, now, env.torchTintRgb, env.openSky);

    // 6b. Crisp LOS-Clipped Enemy Sight Area Outlines (drawn post-lightmap so stealth zones stay clear even in dim light!)
    if (!this.controller.state.combat.active) {
      this.renderEnemySightOutlines(floor, camX, camY, visible, peeked);
    }

    // 7. Ambient Biome & Seasonal Weather Particles (Snow, Autumn Leaves, Petals, Sand, Spores, Embers, Rain!)
    this.renderBiomeParticles(now, camX, camY, viewW, viewH, env.ambientParticle, env.openSky, cal.season);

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

    // 8b. Brief Cinematic Boss-Kill Screen Impact Flash
    const flash = this.controller.vfx.getScreenFlash(now);
    if (flash && flash.alpha > 0.01) {
      ctx.save();
      const grad = ctx.createRadialGradient(
        viewW / 2,
        viewH / 2,
        Math.min(viewW, viewH) * 0.14,
        viewW / 2,
        viewH / 2,
        Math.max(viewW, viewH) * 0.72
      );
      grad.addColorStop(0, `rgba(${flash.color}, ${(flash.alpha * 0.45).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${flash.color}, ${flash.alpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
    }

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

  private drawFacingChevron(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    facing: FacingDir,
    color: string
  ): void {
    const cx = sx + TILE_PX / 2;
    const cy = sy + TILE_PX / 2;
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    if (facing === 'N') {
      ctx.moveTo(cx, sy + 1);
      ctx.lineTo(cx - 5, sy + 6);
      ctx.lineTo(cx + 5, sy + 6);
    } else if (facing === 'S') {
      ctx.moveTo(cx, sy + TILE_PX - 1);
      ctx.lineTo(cx - 5, sy + TILE_PX - 6);
      ctx.lineTo(cx + 5, sy + TILE_PX - 6);
    } else if (facing === 'E') {
      ctx.moveTo(sx + TILE_PX - 1, cy);
      ctx.lineTo(sx + TILE_PX - 6, cy - 5);
      ctx.lineTo(sx + TILE_PX - 6, cy + 5);
    } else {
      ctx.moveTo(sx + 1, cy);
      ctx.lineTo(sx + 6, cy - 5);
      ctx.lineTo(sx + 6, cy + 5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** Authentic 1981 B/X Infravision thermal classification: warm-blooded & fiery creatures glow red/orange; undead, oozes, constructs & cold-blooded vermin stay cold blue-gray! */
  private getMonsterThermalClass(m: MonsterEntity): 'hot' | 'warm' | 'cold' {
    if (m.kind === 'red_dragon' || m.kind === 'adult_red_dragon' || m.kind === 'lava_lizard') return 'hot';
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
  private renderEnemySightOutlines(
    floor: DungeonFloor,
    camX: number,
    camY: number,
    visible: Set<string>,
    peeked: Set<string>
  ): void {
    const ctx = this.ctx;
    const partyStealth = this.controller.isPartyStealthActive();
    const partyInvisible = this.controller.isPartyInvisible();

    const drawTileZone = (
      tiles: Set<string>,
      fillColor: string,
      strokeColor: string,
      dashed: boolean,
      excludeNeighbors?: Set<string>
    ) => {
      if (tiles.size === 0) return;
      ctx.save();
      ctx.fillStyle = fillColor;
      for (const key of tiles) {
        const [tx, ty] = key.split(',').map(Number);
        ctx.fillRect(tx * TILE_PX - camX, ty * TILE_PX - camY, TILE_PX, TILE_PX);
      }
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = dashed ? 1.5 : 2;
      if (dashed) ctx.setLineDash([5, 4]);
      ctx.beginPath();
      for (const key of tiles) {
        const [tx, ty] = key.split(',').map(Number);
        const sx = tx * TILE_PX - camX;
        const sy = ty * TILE_PX - camY;
        const hasTile = (nx: number, ny: number) => {
          const nk = `${nx},${ny}`;
          return tiles.has(nk) || Boolean(excludeNeighbors?.has(nk));
        };
        if (!hasTile(tx, ty - 1)) {
          ctx.moveTo(sx + 1, sy + 1);
          ctx.lineTo(sx + TILE_PX - 1, sy + 1);
        }
        if (!hasTile(tx, ty + 1)) {
          ctx.moveTo(sx + 1, sy + TILE_PX - 1);
          ctx.lineTo(sx + TILE_PX - 1, sy + TILE_PX - 1);
        }
        if (!hasTile(tx - 1, ty)) {
          ctx.moveTo(sx + 1, sy + 1);
          ctx.lineTo(sx + 1, sy + TILE_PX - 1);
        }
        if (!hasTile(tx + 1, ty)) {
          ctx.moveTo(sx + TILE_PX - 1, sy + 1);
          ctx.lineTo(sx + TILE_PX - 1, sy + TILE_PX - 1);
        }
      }
      ctx.stroke();
      ctx.restore();
    };

    for (const m of floor.monsters) {
      if (!m.alive || m.fleeing || m.disposition === 'truce' || m.disposition === 'surrendered') continue;
      const mCells = getMonsterCells(m);
      if (!mCells.some((c) => visible.has(`${c.x},${c.y}`) || peeked.has(`${c.x},${c.y}`))) continue;

      const specialState =
        m.asleep || (m.baitedTurns ?? 0) > 0 || (m.suspiciousTurns ?? 0) > 0 || Boolean(m.distracted);
      if (!partyStealth && peeked.size === 0 && !specialState) continue;

      const detR = this.controller.getMonsterDetectionRadius(m);
      if (detR <= 0 || detR >= 90) continue;

      const showWarnRim =
        partyStealth &&
        !partyInvisible &&
        !m.asleep &&
        (m.baitedTurns ?? 0) <= 0 &&
        (m.suspiciousTurns ?? 0) <= 0 &&
        m.disposition !== 'wary';
      const maxR = showWarnRim ? detR + 1.35 : detR;
      const rCeil = Math.ceil(maxR);
      const sz = getMonsterSize(m);

      const spotTiles = new Set<string>();
      const warnTiles = new Set<string>();

      for (let dy = -rCeil; dy <= rCeil + sz - 1; dy++) {
        for (let dx = -rCeil; dx <= rCeil + sz - 1; dx++) {
          const tx = m.x + dx;
          const ty = m.y + dy;
          if (tx < 0 || ty < 0 || tx >= floor.width || ty >= floor.height) continue;
          const tile = floor.tiles[ty]?.[tx];
          if (!tile || !isWalkableTile(tile)) continue;
          const dist = monsterEuclidDist(m, tx, ty);
          if (dist > maxR) continue;
          if (!mCells.some((c) => hasLineOfSight(floor, c.x, c.y, tx, ty))) continue;
          const key = `${tx},${ty}`;
          if (!visible.has(key) && !peeked.has(key) && !floor.explored[ty]?.[tx]) continue;
          if (dist <= detR) {
            spotTiles.add(key);
          } else if (showWarnRim) {
            warnTiles.add(key);
          }
        }
      }

      if (warnTiles.size > 0) {
        drawTileZone(warnTiles, 'rgba(255, 216, 89, 0.08)', 'rgba(255, 216, 89, 0.62)', true, spotTiles);
      }

      if (m.asleep) {
        drawTileZone(spotTiles, 'rgba(115, 236, 255, 0.11)', 'rgba(115, 236, 255, 0.72)', true);
      } else if ((m.baitedTurns ?? 0) > 0) {
        drawTileZone(spotTiles, 'rgba(240, 184, 110, 0.12)', 'rgba(240, 184, 110, 0.78)', true);
      } else if ((m.suspiciousTurns ?? 0) > 0) {
        drawTileZone(spotTiles, 'rgba(255, 196, 64, 0.16)', 'rgba(255, 216, 89, 0.92)', false);
      } else {
        drawTileZone(spotTiles, 'rgba(255, 76, 68, 0.14)', 'rgba(255, 98, 88, 0.85)', false);
      }
    }
  }

  private renderDynamicLightmap(
    floor: DungeonFloor,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    flicker: number,
    now: number,
    torchRgb: string,
    openSky = false
  ): void {
    const lctx = this.lightCtx;
    const { visible } = this.controller.visibility;
    const currDungeon = getCurrentDungeon(this.controller.state);
    const theme = currDungeon?.theme ?? 'crypt';
    const tod = this.controller.state.world.timeOfDay ?? 'day';
    const isSunlitOutdoor = openSky && tod !== 'night';
    const inDark = this.controller.isPartyInDarkness();
    const soloScout = this.controller.getSoloScout();
    const scoutInDark = Boolean(
      soloScout && !isSunlitOutdoor && !this.controller.isSoloScoutInLight(floor, soloScout)
    );
    const effectiveDark = inDark || scoutInDark;
    const living = this.controller.getLivingParty();
    const hasActiveInfra = soloScout
      ? Boolean(soloScout.heroClass && CLASS_META[soloScout.heroClass].hasInfravision)
      : living.some((m) => m.heroClass && CLASS_META[m.heroClass].hasInfravision);

    // 1981 B/X Pitch Darkness / Infravision: Desaturate the entire dungeon canvas to stark monochrome when in pitch darkness!
    if (inDark) {
      this.ctx.save();
      this.ctx.globalCompositeOperation = 'saturation';
      this.ctx.fillStyle = '#808080';
      this.ctx.fillRect(0, 0, viewW, viewH);
      this.ctx.restore();
    }

    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = isSunlitOutdoor
      ? tod === 'dawn'
        ? '#c7b8a8'
        : tod === 'dusk'
          ? '#b8947a'
          : '#e4e8ef'
      : effectiveDark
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
      const isDarkScout = Boolean(
        soloScout &&
          m.id === soloScout.id &&
          !isSunlitOutdoor &&
          m.weaponTrait !== 'glowing_light' &&
          m.trinketTrait !== 'revealing' &&
          m.ringTrait !== 'revealing'
      );
      if (inDark || isDarkScout) {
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
        const tKey = `${x},${y}`;
        if (!visible.has(tKey)) {
          lctx.fillStyle = this.controller.peekedTiles.has(tKey)
            ? '#8ca8cf'
            : effectiveDark
              ? '#0b0f1c'
              : '#2d3548';
          lctx.fillRect(x * TILE_PX - camX, y * TILE_PX - camY, TILE_PX, TILE_PX);
        }
      }
    }

    // Composite Lightmap onto main canvas with MULTIPLY!
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'multiply';
    this.ctx.drawImage(this.lightCanvas, 0, 0, viewW, viewH);

    // 1981 B/X Thermal Infravision Heat Signatures: Warm-blooded living creatures glow crimson/amber against cold blue-gray stone; undead & oozes stay cold!
    if (effectiveDark && hasActiveInfra) {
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
        if (!mon.alive || !getMonsterCells(mon).some((c) => visible.has(`${c.x},${c.y}`))) continue;
        const thermal = this.getMonsterThermalClass(mon);
        if (thermal !== 'cold') {
          const half = (getMonsterSize(mon) - 1) / 2;
          paintHeatBody(mon.x + half, mon.y + half, thermal);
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

  private renderBiomeParticles(
    now: number,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    kind: AmbientParticleKind,
    openSky: boolean,
    season: 'spring' | 'summer' | 'autumn' | 'winter'
  ): void {
    const ctx = this.ctx;
    // On open-sky outdoor floors, Winter brings drifting snow and Spring brings blossom petals!
    if (openSky && season === 'winter') {
      for (let i = 0; i < 36; i++) {
        const seed = i * 73.1;
        const wx = (seed * 29 + Math.sin(now * 0.0014 + i) * 32 + now * 0.015) % (viewW + 40);
        const wy = (seed * 41 + now * (0.045 + (i % 3) * 0.014)) % (viewH + 40);
        const px = Math.round((wx - (camX * 0.1) % viewW + viewW) % viewW);
        const py = Math.round((wy - (camY * 0.1) % viewH + viewH) % viewH);
        ctx.fillStyle = i % 3 === 0 ? 'rgba(240, 248, 255, 0.72)' : 'rgba(205, 226, 255, 0.52)';
        const sz = i % 4 === 0 ? 3 : 2;
        ctx.fillRect(px, py, sz, sz);
      }
      return;
    }

    if (kind === 'rain') {
      ctx.fillStyle = 'rgba(165, 206, 255, 0.34)';
      for (let i = 0; i < 34; i++) {
        const seed = i * 83.7;
        const wx = (seed * 37 - now * 0.055) % (viewW + 60);
        const wy = (seed * 47 + now * 0.24) % (viewH + 60);
        const px = Math.round(((wx % viewW) + viewW) % viewW);
        const py = Math.round(((wy % viewH) + viewH) % viewH);
        ctx.fillRect(px, py, 1, 7);
      }
      return;
    }

    if (kind === 'sand') {
      ctx.fillStyle = 'rgba(240, 206, 134, 0.36)';
      for (let i = 0; i < 26; i++) {
        const seed = i * 67.3;
        const wx = (seed * 41 + now * (0.09 + (i % 3) * 0.03)) % (viewW + 80);
        const wy = (seed * 59 + Math.sin(now * 0.002 + i) * 14) % (viewH + 40);
        const px = Math.round(((wx % viewW) + viewW) % viewW);
        const py = Math.round(((wy % viewH) + viewH) % viewH);
        ctx.fillRect(px, py, 5, 1);
      }
      return;
    }

    if (kind === 'embers') {
      for (let i = 0; i < 24; i++) {
        const seed = i * 91.3;
        const wx = (seed * 27 + Math.sin(now * 0.0025 + i) * 26) % (viewW + 60);
        const wy = (viewH + 40 - ((seed * 43 + now * (0.032 + (i % 3) * 0.012)) % (viewH + 60))) % (viewH + 40);
        const px = Math.round(((wx % viewW) + viewW) % viewW);
        const py = Math.round(((wy % viewH) + viewH) % viewH);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 136, 48, 0.72)' : 'rgba(255, 224, 118, 0.58)';
        ctx.fillRect(px, py, 2, 2);
      }
      return;
    }

    if (kind === 'leaves') {
      const palette =
        season === 'autumn'
          ? ['rgba(232, 120, 42, 0.72)', 'rgba(214, 72, 48, 0.68)', 'rgba(242, 184, 64, 0.68)']
          : season === 'spring'
            ? ['rgba(255, 198, 220, 0.65)', 'rgba(164, 232, 152, 0.58)', 'rgba(255, 244, 196, 0.62)']
            : ['rgba(128, 214, 118, 0.54)', 'rgba(240, 230, 128, 0.52)', 'rgba(92, 180, 96, 0.50)'];
      for (let i = 0; i < 22; i++) {
        const seed = i * 89.1;
        const wx = (seed * 33 + Math.sin(now * 0.0018 + i) * 34 + now * 0.018) % (viewW + 60);
        const wy = (seed * 47 + now * (0.022 + (i % 3) * 0.008)) % (viewH + 60);
        const px = Math.round((wx - (camX * 0.12) % viewW + viewW) % viewW);
        const py = Math.round((wy - (camY * 0.12) % viewH + viewH) % viewH);
        ctx.fillStyle = palette[i % palette.length];
        ctx.fillRect(px, py, 3, 2);
      }
      return;
    }

    if (kind === 'spores' || kind === 'sparkle') {
      const colA = kind === 'spores' ? 'rgba(186, 132, 255, 0.45)' : 'rgba(255, 240, 178, 0.48)';
      const colB = kind === 'spores' ? 'rgba(120, 224, 168, 0.38)' : 'rgba(162, 232, 255, 0.42)';
      for (let i = 0; i < 20; i++) {
        const seed = i * 97.3;
        const wx = (seed * 31 + Math.sin(now * 0.0012 + i) * 28) % (viewW + 80);
        const wy = (seed * 53 + Math.cos(now * 0.001 + i * 1.4) * 24) % (viewH + 80);
        const px = Math.round((wx - (camX * 0.1) % viewW + viewW) % viewW);
        const py = Math.round((wy - (camY * 0.1) % viewH + viewH) % viewH);
        ctx.fillStyle = i % 2 === 0 ? colA : colB;
        ctx.fillRect(px, py, 2, 2);
      }
      return;
    }

    // Default dungeon dust motes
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
    const isCompact = viewW <= 640;
    const maxMapW = isCompact ? 132 : 216;
    const maxMapH = isCompact ? 104 : 168;
    const cell = floor.width > 52 || floor.height > 38 ? (isCompact ? 2 : 3) : isCompact ? 3 : 4;
    const pad = isCompact ? 4 : 6;
    const visCols = Math.min(floor.width, Math.floor(maxMapW / cell));
    const visRows = Math.min(floor.height, Math.floor(maxMapH / cell));
    const leader = this.controller.getLeader();
    const startX =
      visCols < floor.width && leader
        ? Math.max(0, Math.min(floor.width - visCols, leader.x - Math.floor(visCols / 2)))
        : 0;
    const startY =
      visRows < floor.height && leader
        ? Math.max(0, Math.min(floor.height - visRows, leader.y - Math.floor(visRows / 2)))
        : 0;
    const mapW = visCols * cell;
    const mapH = visRows * cell;
    const ox = viewW - mapW - pad * 2 - 10;
    const oy = 42;

    ctx.fillStyle = 'rgba(11, 15, 24, 0.86)';
    ctx.fillRect(ox - pad, oy - pad, mapW + pad * 2, mapH + pad * 2);
    ctx.strokeStyle = '#c99a3b';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - pad, oy - pad, mapW + pad * 2, mapH + pad * 2);

    const { visible } = this.controller.visibility;
    const currDungeon = getCurrentDungeon(this.controller.state);
    const env = getFloorEnvironment(floor, currDungeon?.theme ?? 'crypt');
    const ts = getBiomeTilesetSprites(env.tileset);

    for (let y = startY; y < startY + visRows; y++) {
      for (let x = startX; x < startX + visCols; x++) {
        if (!floor.explored[y][x]) continue;
        const tile = floor.tiles[y][x];
        if (tile === 'void') continue;

        let color = ts.minimapFloor;
        if (tile === 'wall' || tile === 'door_secret' || tile === 'door_secret_oneway' || tile === 'rubble_wall' || tile === 'wall_cracked') color = ts.minimapWall;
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
        ctx.fillRect(ox + (x - startX) * cell, oy + (y - startY) * cell, cell, cell);
      }
    }

    const inWindow = (tx: number, ty: number) =>
      tx >= startX && tx < startX + visCols && ty >= startY && ty < startY + visRows;

    for (const portal of floor.portals ?? []) {
      if (!inWindow(portal.x, portal.y) || !floor.explored[portal.y]?.[portal.x]) continue;
      ctx.fillStyle =
        portal.kind === 'mound_entrance'
          ? portal.lockState && portal.lockState !== 'open'
            ? '#9ba8bd'
            : '#ffe07d'
          : portal.kind === 'passage'
            ? '#62e5ff'
            : portal.kind === 'cave_mouth'
              ? '#ffae38'
              : portal.kind === 'elevator'
                ? '#ff85d0'
                : '#62e5ff';
      ctx.fillRect(ox + (portal.x - startX) * cell, oy + (portal.y - startY) * cell, cell, cell);
    }

    for (const c of floor.chests) {
      if (c.opened || !inWindow(c.x, c.y) || !floor.explored[c.y][c.x]) continue;
      const sz = c.size === 2 || c.isHoard ? 2 : 1;
      ctx.fillStyle = c.isHoard ? '#ffcf33' : '#ffe07d';
      ctx.fillRect(ox + (c.x - startX) * cell, oy + (c.y - startY) * cell, cell * sz, cell * sz);
    }

    for (const m of floor.monsters) {
      if (!m.alive) continue;
      const cells = getMonsterCells(m);
      if (!cells.some((c) => inWindow(c.x, c.y) && visible.has(`${c.x},${c.y}`))) continue;
      const sz = getMonsterSize(m);
      const pxSize = sz * cell;
      if (m.boss) {
        ctx.fillStyle = '#ffd859';
        ctx.fillRect(ox + (m.x - startX) * cell - 1, oy + (m.y - startY) * cell - 1, pxSize + 2, pxSize + 2);
        ctx.fillStyle = '#ff2e2e';
        ctx.fillRect(ox + (m.x - startX) * cell, oy + (m.y - startY) * cell, pxSize, pxSize);
      } else {
        ctx.fillStyle = m.bossId ? '#ff9d47' : '#ff6b6b';
        ctx.fillRect(ox + (m.x - startX) * cell, oy + (m.y - startY) * cell, pxSize, pxSize);
      }
    }

    for (const p of this.controller.getLivingParty()) {
      if (!inWindow(p.x, p.y)) continue;
      ctx.fillStyle = '#67dcff';
      ctx.fillRect(ox + (p.x - startX) * cell, oy + (p.y - startY) * cell, cell, cell);
    }
  }

  private renderHoverTooltip(floor: DungeonFloor, viewH: number): void {
    if (!this.hoveredTile) return;
    const { x, y } = this.hoveredTile;
    if (!floor.explored[y]?.[x]) return;

    const { visible } = this.controller.visibility;
    let text = '';

    const mon = floor.monsters.find((m) => m.alive && monsterOccupies(m, x, y));
    if (mon && getMonsterCells(mon).some((c) => visible.has(`${c.x},${c.y}`))) {
      const traits: string[] = [getFactionLabel(mon.faction)];
      if (mon.boss) traits.push('♛ BOSS');
      else if (mon.bossId) traits.push('★ NAMED');
      if (getMonsterSize(mon) === 2) traits.push('HUGE 2×2');
      else if (mon.large || MONSTER_TEMPLATES[mon.kind]?.large) traits.push('LARGE');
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
      if (mon.special === 'dragon_fire_breath') traits.push('Fire Breath Cone');
      if (mon.special === 'adult_red_dragon_breath') traits.push("90' Dragonfire Cone · Claw-Claw-Bite");
      if (mon.fireImmune) traits.push('FIRE IMMUNE');
      if (mon.keenSenses || MONSTER_TEMPLATES[mon.kind]?.keenSenses) traits.push('Keen Smell/Hearing');
      if (mon.resistMundane === 'immune') traits.push('IMMUNE TO MUNDANE STEEL');
      else if (mon.resistMundane === 'half') traits.push('Half Mundane Dmg');
      if (mon.recoilThreshold) traits.push(`Recoils at ${mon.recoilThreshold}+ dmg`);
      if ((mon.channelingRounds ?? 0) > 0) traits.push('CHANTING (Hit to Interrupt!)');
      if (mon.asleep) traits.push('ASLEEP');
      if ((mon.heldRounds ?? 0) > 0) traits.push('HELD');
      if (mon.fleeing) traits.push((mon.turnedRounds ?? 0) > 0 ? `TURNED (${mon.turnedRounds}r)` : 'FLEEING');
      let previewSuffix = '';
      if (this.controller.state.combat.active && this.controller.state.combat.phase === 'party') {
        const activeHero = this.controller.getActiveCombatMember();
        if (activeHero) {
          const prev = this.controller.getAttackPreview(activeHero, mon);
          if (prev) {
            previewSuffix = ` | 🎯 Hit ${prev.needRoll}+ (${prev.pct}%) · Dmg ${prev.dmgText}${prev.tags.length ? ` [${prev.tags.join(', ')}]` : ''}`;
          }
        }
      }
      text = `${mon.name} | HP ${mon.hp}/${mon.maxHp} | AC ${mon.ac}${previewSuffix}${traits.length ? ` | ${traits.join(', ')}` : ''}`;
    }

    if (!text) {
      const hero = this.controller.getLivingParty().find((p) => p.x === x && p.y === y);
      if (hero) {
        text = `${hero.name} (${getRoleShortLabel(hero)} Lv${hero.level}) | HP ${hero.hp}/${hero.maxHp} | AC ${getMemberAc(hero)}`;
      }
    }

    if (!text) {
      const chest = floor.chests.find((c) => {
        const sz = c.size === 2 || c.isHoard ? 2 : 1;
        return x >= c.x && x < c.x + sz && y >= c.y && y < c.y + sz;
      });
      if (chest) {
        if (chest.isGoldPile) {
          const pileNote = chest.haul
            ? `${formatHaulSummary(chest.haul, true)} · ${chest.gold.toLocaleString()} GP / ${getHaulWeightCn(chest.haul).toLocaleString()} cn`
            : `${chest.gold.toLocaleString()} GP`;
          text = chest.opened
            ? 'Picked-up Coin Stash'
            : `Dropped Coin Stash (${pileNote}) — Step or Click to Collect`;
        } else if (chest.isHoard) {
          const itemCnt = (chest.lootItem ? 1 : 0) + (chest.extraLootItems?.length ?? 0);
          const typeTag = chest.treasureType ? ` (Type ${chest.treasureType})` : '';
          const weightTag = chest.haul ? ` / ${getHaulWeightCn(chest.haul).toLocaleString()} cn` : '';
          text = chest.opened
            ? `Plundered ${chest.hoardName || 'Treasure Hoard'}`
            : `${chest.hoardName || 'Treasure Hoard'}${typeTag} · ~${chest.gold.toLocaleString()} GP${weightTag}${itemCnt > 0 ? ` · ${itemCnt} Item${itemCnt === 1 ? '' : 's'}` : ''} (Click or Step to Claim!)`;
        } else {
          text = chest.opened
            ? 'Looted Treasure Chest'
            : chest.locked
              ? 'Locked Treasure Chest (Click or Bump to Pick/Force)'
              : 'Treasure Chest (Click or Bump to Open)';
        }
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
        (p) =>
          p.x === x &&
          p.y === y &&
          (!p.used || p.kind === 'note' || p.kind === 'lever' || p.kind === 'shrine' || p.kind === 'vault_seal' || p.kind === 'shortcut_shaft' || p.kind === 'library' || p.kind === 'oddity')
      );
      if (prop) {
        if (prop.kind === 'oddity') {
          text = prop.used
            ? `${prop.name} (Examined)`
            : `${prop.name}${prop.oddityProbed ? ' [TESTED]' : ''} — Click or Bump [E] to investigate!`;
        } else if (prop.kind === 'oil_barrel' && !prop.used) {
          text = `${prop.name} — Bump to roll · Shift+Move to pull out of corners · Click (range 4) to detonate (blasts open adjacent doors!)`;
        } else if (prop.kind === 'lever') {
          text = prop.used
            ? `${prop.name} (Pulled — Shortcut Portcullis Raised)`
            : `${prop.name} — Click or Bump [E] to raise barred shortcut portcullis`;
        } else if (prop.kind === 'vault_seal') {
          text = prop.used
            ? `${prop.name} (Activated — Runes Glowing)`
            : `${prop.name} — Click or Bump to activate this Vault Rune Seal!`;
        } else if (prop.kind === 'shortcut_shaft') {
          text = prop.used
            ? `${prop.name} (Unlocked — Fast-Descent Rope-Shaft Ready from Floor 1)`
            : `${prop.name} — Click or Bump to unbolt permanent vertical shortcut (+35 XP)!`;
        } else if (prop.kind === 'library') {
          text = prop.used
            ? `${prop.name} (Studied)`
            : `${prop.name} — Click or Bump to research arcane spells & Bestiary lore!`;
        } else if (prop.kind === 'note') {
          text = `${prop.name} — Click or Bump to read & record in Field Codex [B]`;
        } else if (prop.kind === 'key_cache' && !prop.used) {
          text = `${prop.name} — Click or Bump to take ${prop.keyName ?? 'Iron Key'}`;
        } else if (prop.kind === 'toan_egg' && !prop.used) {
          text = `${prop.name} — Click or Bump to smash before a Yellow Priest hatches it!`;
        } else if (prop.kind === 'obstacle' && !prop.used) {
          text = `${prop.name} — Click or Bump to inspect crossing options!`;
        } else if (prop.kind === 'shrine') {
          text = prop.used ? `${prop.name} (Spent)` : `${prop.name} — Click or Bump to inspect`;
        }
      }
    }

    if (!text) {
      const brazier = floor.braziers.find((b) => b.x === x && b.y === y);
      if (brazier) {
        text = 'Iron Coal Brazier — Bump to slide forward · Shift+Move to pull back, shifting firelight or igniting webs!';
      }
    }

    if (!text) {
      const clue = (floor.clues ?? []).find((c) => c.x === x && c.y === y);
      if (clue) {
        text = clue.observed
          ? `🔍 ${clue.title}: ${clue.observation}`
          : clue.kind === 'fallen_hero'
            ? `🕯️ ${clue.title} — Step onto memorial to pay respects (+15 XP & resolve)`
            : `🔍 ${clue.title} — Step onto tile to examine ${clue.revealsWeakness ? 'tactical weakness clue' : 'tracks & signs'}!`;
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
          : trap.kind === 'pit' && trap.triggered
            ? `Open Pit Trap (1d${trap.damageSides} dmg if stepped on!) — ${disarmHint}`
            : trap.triggered
              ? 'Triggered Trap'
              : trap.kind === 'poison_needle'
                ? `Detected Poison Needle Trap — ${disarmHint}`
                : trap.kind === 'gas_vent'
                  ? `Detected Gas Vent Trap — ${disarmHint}`
                  : `Detected Pit Trap (1d${trap.damageSides} dmg if stepped on!) — ${disarmHint}`;
      }
    }

    if (!text && floor.isExteriorClearing && floor.cartPad && x === floor.cartPad.x && y === floor.cartPad.y) {
      const cart = this.controller.state.cart;
      text = cart?.attached
        ? `Parked ${cart.tier === 'ironbound_wagon' ? 'Ironbound Expedition Wagon' : 'Mule Cart'} (${(cart.haulGp + cart.goldGp).toLocaleString()} GP · ${cart.items.length} items) — Click or Bump to Load/Unload & Assign Guard!`
        : 'Expedition Hitching Pad — Buy a Mule Cart (150 GP) or Ironbound Wagon (1,500 GP) at any Town Stables!';
    }

    if (!text) {
      const tile = floor.tiles[y][x];
      if (tile === 'door_locked') text = 'Locked Iron-Bound Door (Iron Key, Thief Pick, or STR Force — [L] Listen)';
      else if (tile === 'door_open')
        text = 'Open Wooden Doorway ([O] Close Door · [K] Spike Shut)';
      else if (tile === 'door_spiked') text = 'Spiked Door (Blocks Monsters — Bump to Pry Open)';
      else if (tile === 'door_closed' || tile === 'door_false') text = 'Closed Wooden Door (Bump to Open · [L] Listen)';
      else if (tile === 'water_shallow') text = 'Cold Underground Pool (Overloaded delvers risk undertow!)';
      else if (tile === 'crystal_floor') text = 'Sparkling Crystalline Floor — Faint arcane hum vibrates beneath your boots';
      else if (tile === 'gate_closed') text = 'Barred Iron Portcullis (See-Through — Find Wall Lever to Open · [L] Listen)';
      else if (tile === 'gate_open') text = 'Raised Shortcut Portcullis (Open)';
      else if (tile === 'door_secret_open') text = 'Secret Passage (Hidden Door Revealed · [O] Close Door)';
      else if (tile === 'stairs_up')
        text = floor.isExteriorClearing
          ? 'Wilderness Trailhead — Exit to Borderlands Overworld ([E])'
          : floor.depth === 1 || floor.scriptState?.collapseActive
            ? 'Exit / Sunlit Escape Shaft ([E])'
            : floor.blueprintId === 'b6_streets_f2'
              ? 'Cellar Hatch Down — Return to Specularum Cellars (Act I) ([E])'
              : `Stairs Up to Floor ${floor.depth - 1}`;
      else if (tile === 'stairs_down')
        text = floor.isExteriorClearing
          ? 'Dungeon Entrance Archway — Descend into Floor 1 ([E])'
          : floor.blueprintId === 'b6_cellars_f1'
            ? 'Cellar Stairs Up — Climb out to Specularum Street Level (Act II) ([E])'
            : `Stairs Down to Floor ${floor.depth + 1}`;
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
    const viewW = this.canvas.clientWidth || 640;
    const isTouch =
      viewW <= 640 ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(hover: none) and (pointer: coarse)').matches);
    if (isTouch) {
      text = text
        .replace(/\s*\(\[[A-Z]\]\)/g, '')
        .replace(/\s*\[[A-Z]\]\s*/g, ' ')
        .replace(/Click or Press/gi, 'Tap')
        .replace(/Click or Bump/gi, 'Tap')
        .replace(/\s{2,}/g, ' ')
        .trim();
    }
    ctx.font = isTouch ? 'bold 11px monospace' : 'bold 12px monospace';
    const maxW = Math.max(120, viewW - 20);
    const w = Math.min(maxW, ctx.measureText(text).width + 20);
    const h = 26;
    const tx = 10;
    const ty = viewH - h - 10;

    ctx.fillStyle = 'rgba(13, 18, 29, 0.92)';
    ctx.fillRect(tx, ty, w, h);
    ctx.strokeStyle = '#c99a3b';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx, ty, w, h);
    ctx.fillStyle = '#ffd859';
    ctx.fillText(text, tx + 10, ty + 17, w - 20);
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
