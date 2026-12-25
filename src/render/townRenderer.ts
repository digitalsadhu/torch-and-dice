import { GameController, NpcQuestIndicator } from '../engine/gameController';
import { getActiveNpcs, getTownMapLayout, getTownStreetBarks } from '../engine/campaignPack';
import { getCurrentTown } from '../engine/world';
import {
  BuildingId,
  BuildingInteriorLayout,
  InteriorProp,
  PartyMember,
  TimeOfDay,
  TownBazaarTent,
  TownBuildingPlot,
  TownMapLayout,
  TownMonument,
  TownProp,
  TownState,
} from '../engine/types';
import {
  findBuildingDoorAt,
  findBuildingPlotAt,
  findScenicBuildingAt,
  findScenicBuildingDoorAt,
  getActiveTownStreetNpcs,
  getTownDistrictAt,
  isTownGateTile,
} from '../core/townMapHelpers';
import {
  findInteriorStationAt,
  getBuildingInterior,
  isInteriorExitTile,
} from '../core/buildingInteriors';
import { getStrongholdVisualGuards } from '../core/strongholdInterior';
import { STRONGHOLD_TIERS, StrongholdTier } from '../core/strongholdData';
import { FESTIVAL_DECOR_META, FestivalDecorMeta, getCalendarDate, SEASON_META } from '../core/calendar';
import { computeTownPopulation } from '../core/settlementHelpers';
import { getSpriteAtlas, SpriteKey } from './sprites';
import { getTownSprites } from './townSprites';

export type TownHotspotKind =
  | { kind: 'building'; buildingId: BuildingId }
  | { kind: 'quests' }
  | { kind: 'map' }
  | { kind: 'overview' }
  | { kind: 'dungeon'; dungeonId: string };

const TILE_PX = 48;

export function drawQuestIndicatorBadges(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  topY: number,
  indicator: NpcQuestIndicator,
  now: number
): void {
  const badges: Array<'claim' | 'available'> = [];
  if (indicator.hasClaimable) badges.push('claim');
  if (indicator.hasAvailable) badges.push('available');
  if (badges.length === 0) return;

  const bounce = Math.round(Math.sin(now * 0.007) * 2.5);
  const w = 16;
  const h = 15;
  const gap = 3;
  const totalW = badges.length * w + (badges.length - 1) * gap;
  let bx = Math.round(centerX - totalW / 2);
  const by = Math.round(topY + bounce);

  ctx.save();
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const kind of badges) {
    if (kind === 'claim') {
      // Turn-in ready (?): luminous Quest Jade plaque + bright jade border + crisp white '?'
      ctx.fillStyle = '#14473d';
      ctx.fillRect(bx, by, w, h);
      ctx.strokeStyle = '#38e8b8';
      ctx.lineWidth = 1.75;
      ctx.strokeRect(bx, by, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('?', bx + w / 2, by + h / 2 + 0.5);
    } else {
      // New quest available (!): deep jade plaque + Quest Jade border + bright jade '!'
      ctx.fillStyle = '#0d2824';
      ctx.fillRect(bx, by, w, h);
      ctx.strokeStyle = '#38e8b8';
      ctx.lineWidth = 1.75;
      ctx.strokeRect(bx, by, w, h);
      ctx.fillStyle = '#8ffce0';
      ctx.fillText('!', bx + w / 2, by + h / 2 + 0.5);
    }
    bx += w + gap;
  }
  ctx.restore();
}

export class TownRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private cameraX = 0;
  private cameraY = 0;
  private lastFrameTime = 0;
  private lastTownId: string | null = null;
  private lastViewW = 800;
  private lastViewH = 600;
  private promenadeCache = new Map<string, Array<{ x1: number; y1: number; x2: number; y2: number }>>();
  private minimapCacheCanvas: HTMLCanvasElement | null = null;
  private minimapCacheKey = '';

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;
  }

  public screenToTile(
    px: number,
    py: number,
    controller: GameController
  ): { x: number; y: number } | null {
    const town = getCurrentTown(controller.state);
    if (!town) return null;
    const activeInterior = controller.getActiveInteriorLayout();
    const w = activeInterior ? activeInterior.width : getTownMapLayout(town.id).width;
    const h = activeInterior ? activeInterior.height : getTownMapLayout(town.id).height;
    const tx = Math.floor((px + this.cameraX) / TILE_PX);
    const ty = Math.floor((py + this.cameraY) / TILE_PX);
    if (tx < 0 || ty < 0 || tx >= w || ty >= h) return null;
    return { x: tx, y: ty };
  }

  public isInteractiveTile(
    tx: number,
    ty: number,
    controller: GameController
  ): boolean {
    const town = getCurrentTown(controller.state);
    if (!town) return false;
    const bid = controller.getCurrentBuildingId();
    const activeInterior = controller.getActiveInteriorLayout();
    if (activeInterior) {
      if (isInteriorExitTile(activeInterior, tx, ty)) return true;
      if (findInteriorStationAt(activeInterior, tx, ty)) return true;
      if (bid) {
        const placed = controller.getPlacedInteriorNpcs(bid);
        if (placed.some((pn) => pn.x === tx && pn.y === ty)) return true;
      }
      return false;
    }
    const layout = getTownMapLayout(town.id);
    if (
      findBuildingPlotAt(layout, tx, ty) ||
      findBuildingDoorAt(layout, tx, ty) ||
      findScenicBuildingAt(layout, tx, ty) ||
      findScenicBuildingDoorAt(layout, tx, ty)
    ) {
      return true;
    }
    if (isTownGateTile(layout, tx, ty)) return true;
    if (layout.props.some((p) => p.x === tx && p.y === ty && p.action)) return true;
    if (
      (layout.portals ?? []).some(
        (p) => p.x === tx && p.y === ty && (!p.requireFlag || Boolean(controller.state.world.flags?.[p.requireFlag]))
      )
    ) {
      return true;
    }
    const npcs = getActiveTownStreetNpcs(layout, town, controller.state.world.flags);
    if (npcs.some((n) => n.x === tx && n.y === ty)) return true;
    return false;
  }

  private memberSpriteKey(m: PartyMember): SpriteKey {
    if (m.kind === 'hero' && m.heroClass) return m.heroClass;
    return m.hirelingRole === 'porter' ? 'porter' : m.hirelingRole === 'warhound' ? 'wolf' : 'torchbearer';
  }

  private updateCamera(
    layout: TownMapLayout,
    controller: GameController,
    now: number,
    dt: number,
    viewW: number,
    viewH: number
  ): void {
    this.lastViewW = viewW;
    this.lastViewH = viewH;
    const leader = controller.getLeader();
    const leaderVis = leader
      ? controller.vfx.getVisualTilePos(leader.id, leader.x, leader.y, now, 110)
      : { x: layout.spawnX, y: layout.spawnY, hopPx: 0, moving: false };
    const fx = leaderVis.x * TILE_PX + TILE_PX / 2;
    const fy = leaderVis.y * TILE_PX + TILE_PX / 2;

    const mapPxW = layout.width * TILE_PX;
    const mapPxH = layout.height * TILE_PX;

    let desiredX = fx - viewW / 2;
    let desiredY = fy - viewH / 2;

    if (mapPxW <= viewW) {
      desiredX = -(viewW - mapPxW) / 2;
    } else {
      desiredX = Math.max(0, Math.min(mapPxW - viewW, desiredX));
    }

    if (mapPxH <= viewH) {
      desiredY = -(viewH - mapPxH) / 2;
    } else {
      desiredY = Math.max(0, Math.min(mapPxH - viewH, desiredY));
    }

    if (this.lastTownId !== layout.townId) {
      this.cameraX = desiredX;
      this.cameraY = desiredY;
      this.lastTownId = layout.townId;
    } else {
      const smooth = 1 - Math.exp(-12 * dt);
      this.cameraX += (desiredX - this.cameraX) * smooth;
      this.cameraY += (desiredY - this.cameraY) * smooth;
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    controller: GameController,
    now: number,
    viewW: number,
    viewH: number,
    hoverPos: { x: number; y: number } | null,
    selectedHotspotId: string | null = null,
    showMinimap = true
  ): void {
    const dt = this.lastFrameTime > 0 ? Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000)) : 1 / 60;
    this.lastFrameTime = now;

    const town = getCurrentTown(controller.state);
    if (!town) return;
    controller.ensureTownPartyPositions(false);

    const activeBid = controller.getCurrentBuildingId();
    if (activeBid || controller.isInsideStronghold()) {
      this.renderBuildingInterior(ctx, controller, town, activeBid, now, viewW, viewH, hoverPos);
      return;
    }

    const layout = getTownMapLayout(town.id);
    this.updateCamera(layout, controller, now, dt, viewW, viewH);

    if (
      this.lightCanvas.width !== Math.max(1, Math.floor(viewW)) ||
      this.lightCanvas.height !== Math.max(1, Math.floor(viewH))
    ) {
      this.lightCanvas.width = Math.max(1, Math.floor(viewW));
      this.lightCanvas.height = Math.max(1, Math.floor(viewH));
    }

    const camX = Math.round(this.cameraX);
    const camY = Math.round(this.cameraY);
    const ts = getTownSprites();
    const atlas = getSpriteAtlas();
    const tod = controller.getTimeOfDay();
    const flicker = 0.92 + Math.sin(now * 0.009) * 0.05 + Math.sin(now * 0.021) * 0.03;
    const bobOffset = Math.floor(now / 420) % 2 === 0 ? 0 : -2;

    const hoverTile = hoverPos ? this.screenToTile(hoverPos.x, hoverPos.y, controller) : null;
    const lightPoints: Array<{ x: number; y: number; r: number; rgb: string }> = [];

    // Background outer void
    ctx.fillStyle = '#090e16';
    ctx.fillRect(0, 0, viewW, viewH);

    const minX = Math.max(0, Math.floor(camX / TILE_PX) - 1);
    const maxX = Math.min(layout.width - 1, Math.ceil((camX + viewW) / TILE_PX) + 1);
    const minY = Math.max(0, Math.floor(camY / TILE_PX) - 1);
    const maxY = Math.min(layout.height - 1, Math.ceil((camY + viewH) / TILE_PX) + 1);

    // Count stone-converted buildings in wooden villages so perimeter fences upgrade to stone battlements once 3+ buildings are stone!
    const stoneCount = Object.values(town.buildings).filter((b) =>
      controller.isBuildingStoneConverted(b.id, b.level)
    ).length;
    const villageUpgradedToStone =
      town.style === 'village' &&
      (stoneCount >= 4 || (town.buildings.watch?.level ?? 0) >= 2 || (town.buildings.walls?.level ?? 0) >= 2);
    const pavedCityStreets =
      town.style === 'village' &&
      ((town.buildings.market_hall?.level ?? 0) >= 2 || (town.buildings.walls?.level ?? 0) >= 3);
    const cal = getCalendarDate(controller.state.world.day);
    const seasonMeta = SEASON_META[cal.season];

    const isMeso = layout.theme === 'mesopotamian';

    // 1. Ground & Terrain Tiles (with Seasonal Foliage OR Mesopotamian Desert City palette!)
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const tile = layout.tiles[y][x];
        const sx = x * TILE_PX - camX;
        const sy = y * TILE_PX - camY;
        const hash = (x * 17 + y * 31) % 11;

        if (isMeso) {
          this.drawMesopotamianTile(ctx, tile, sx, sy, x, y, hash, now);
          continue;
        }

        if (tile === 'grass' || tile === 'tree' || tile === 'fence' || tile === 'garden') {
          const sp = hash === 0 || (town.style === 'elven' && hash % 3 === 0) ? ts.grass_flower : hash % 2 === 0 ? ts.grass_0 : ts.grass_1;
          ctx.drawImage(sp, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
          if (town.style === 'elven') {
            ctx.fillStyle = 'rgba(26, 128, 92, 0.14)';
            ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
          }
          if (seasonMeta.townGrassTint) {
            ctx.fillStyle = seasonMeta.townGrassTint;
            ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
          }
          if (tile === 'garden') {
            ctx.drawImage(ts.herb_garden, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
          } else if (tile === 'tree') {
            ctx.drawImage(ts.pine_tree, 0, 0, 16, 16, sx + 2, sy - 4, TILE_PX - 4, TILE_PX + 2);
            if (town.style === 'elven') {
              // Silvery-white elven birch trunk gleam!
              ctx.fillStyle = 'rgba(225, 240, 248, 0.85)';
              ctx.fillRect(sx + TILE_PX * 0.44, sy + TILE_PX * 0.56, 5, TILE_PX * 0.34);
              ctx.fillStyle = 'rgba(130, 235, 195, 0.18)';
              ctx.fillRect(sx + 6, sy + 2, TILE_PX - 12, TILE_PX * 0.52);
            }
            if (cal.season === 'autumn') {
              ctx.fillStyle = 'rgba(224, 114, 38, 0.36)';
              ctx.fillRect(sx + 6, sy + 2, TILE_PX - 12, TILE_PX * 0.58);
            } else if (cal.season === 'winter') {
              ctx.fillStyle = 'rgba(235, 244, 255, 0.52)';
              ctx.fillRect(sx + 10, sy, TILE_PX - 20, 10);
              ctx.fillRect(sx + 6, sy + 10, TILE_PX - 12, 8);
            }
          } else if (tile === 'fence') {
            ctx.drawImage(
              villageUpgradedToStone ? ts.keep_battlement : ts.fence_h,
              0,
              0,
              16,
              16,
              sx,
              sy,
              TILE_PX,
              TILE_PX
            );
          }
        } else if (tile === 'dirt_road') {
          const roadSp = pavedCityStreets ? (hash % 3 === 0 ? ts.cobble_1 : ts.cobble_0) : ts.dirt_path;
          ctx.drawImage(roadSp, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
          if (cal.season === 'winter') {
            ctx.fillStyle = 'rgba(218, 234, 255, 0.22)';
            ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
          }
        } else if (tile === 'cobble') {
          const sp = hash % 3 === 0 ? ts.cobble_1 : ts.cobble_0;
          ctx.drawImage(sp, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
          if (cal.season === 'winter') {
            ctx.fillStyle = 'rgba(218, 234, 255, 0.16)';
            ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
          }
        } else if (tile === 'wall_stone') {
          ctx.drawImage(ts.keep_battlement, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
        } else if (tile === 'planks' || tile === 'bridge') {
          this.drawWoodPlanks(ctx, sx, sy, tile === 'bridge');
        } else if (tile === 'water') {
          this.drawWaterTile(ctx, sx, sy, x, y, now);
        }
      }
    }

    // 1b. Irrigated Riverbank Farm-Fields (hatched Mesopotamian agricultural plots)
    if (layout.fieldZones && layout.fieldZones.length > 0) {
      this.drawFieldZones(ctx, layout, camX, camY, viewW, viewH);
    }

    // 2. Town Gate Arch Highlights (clustered per distinct city gate so multi-gate cities shine!)
    if (layout.gateTiles.length > 0) {
      const clusters: Array<Array<{ x: number; y: number }>> = [];
      for (const g of layout.gateTiles) {
        const existing = clusters.find((cl) =>
          cl.some((p) => Math.abs(p.x - g.x) + Math.abs(p.y - g.y) <= 2)
        );
        if (existing) existing.push(g);
        else clusters.push([g]);
      }
      for (const cl of clusters) {
        const gxMin = Math.min(...cl.map((g) => g.x));
        const gxMax = Math.max(...cl.map((g) => g.x));
        const gyMin = Math.min(...cl.map((g) => g.y));
        const gyMax = Math.max(...cl.map((g) => g.y));
        const gsx = gxMin * TILE_PX - camX;
        const gsy = gyMin * TILE_PX - camY;
        const gw = (gxMax - gxMin + 1) * TILE_PX;
        const gh = (gyMax - gyMin + 1) * TILE_PX;
        if (gsx + gw < -64 || gsx > viewW + 64 || gsy + gh < -64 || gsy > viewH + 64) continue;

        const gateHovered = hoverTile
          ? cl.some((g) => g.x === hoverTile.x && g.y === hoverTile.y)
          : false;
        ctx.fillStyle = gateHovered ? 'rgba(255, 212, 102, 0.24)' : 'rgba(255, 200, 96, 0.12)';
        ctx.fillRect(gsx + 2, gsy + 2, gw - 4, gh - 4);
        ctx.strokeStyle = gateHovered ? '#ffd859' : 'rgba(255, 214, 118, 0.48)';
        ctx.lineWidth = gateHovered ? 2 : 1;
        ctx.strokeRect(gsx + 2, gsy + 2, gw - 4, gh - 4);

        this.drawLabelPill(ctx, gsx + gw / 2, gsy + 14, '▲ WORLD MAP GATE', gateHovered);
        lightPoints.push(
          { x: gsx + 10, y: gsy + gh / 2, r: 95 * flicker, rgb: '255, 190, 92' },
          { x: gsx + gw - 10, y: gsy + gh / 2, r: 95 * flicker, rgb: '255, 190, 92' }
        );
      }
    }

    // 3. Urban Dungeon Portals (e.g. Specularum Cellar / Vinter's Lane / Mead Hall)
    for (const portal of layout.portals ?? []) {
      if (portal.requireFlag && !controller.state.world.flags?.[portal.requireFlag]) continue;
      const psx = portal.x * TILE_PX - camX;
      const psy = portal.y * TILE_PX - camY;
      const hovered = hoverTile?.x === portal.x && hoverTile?.y === portal.y;
      const pulse = 0.25 + 0.16 * Math.sin(now * 0.006);

      ctx.fillStyle = `rgba(255, 178, 72, ${(hovered ? 0.42 : pulse).toFixed(2)})`;
      ctx.fillRect(psx + 4, psy + 4, TILE_PX - 8, TILE_PX - 8);
      ctx.strokeStyle = hovered ? '#fff0a8' : '#f2b84b';
      ctx.lineWidth = 2;
      ctx.strokeRect(psx + 4, psy + 4, TILE_PX - 8, TILE_PX - 8);
      ctx.drawImage(atlas.canvases.stairs_down, 0, 0, 16, 16, psx + 6, psy + 6, TILE_PX - 12, TILE_PX - 12);
      this.drawLabelPill(ctx, psx + TILE_PX / 2, psy - 6, portal.label, hovered, '#ffd859');
      lightPoints.push({
        x: psx + TILE_PX / 2,
        y: psy + TILE_PX / 2,
        r: 76 * flicker,
        rgb: '255, 176, 76',
      });
    }

    const activeWorldFestival = (controller.state.world.events ?? []).find(
      (ev) => ev.effect === 'festival_discount' && (!ev.townId || ev.townId === town.id)
    );
    const festivalDecor: FestivalDecorMeta | null = cal.activeFestival
      ? FESTIVAL_DECOR_META[cal.activeFestival.decorTheme]
      : activeWorldFestival
        ? FESTIVAL_DECOR_META.revels
        : null;

    // 3b. City Wall Watchtower Bastions & Grand Architectural Monuments
    for (const tw of layout.wallTowers ?? []) {
      const tsx = tw.x * TILE_PX - camX;
      const tsy = tw.y * TILE_PX - camY;
      if (tsx < -TILE_PX * 3 || tsx > viewW + TILE_PX * 2 || tsy < -TILE_PX * 3 || tsy > viewH + TILE_PX * 2) continue;
      this.drawWallTower(ctx, tsx, tsy, tod, now, lightPoints, flicker);
    }

    for (const mon of layout.monuments ?? []) {
      const msx = mon.x * TILE_PX - camX;
      const msy = mon.y * TILE_PX - camY;
      const mw = mon.w * TILE_PX;
      const mh = mon.h * TILE_PX;
      if (msx + mw < -96 || msx > viewW + 96 || msy + mh < -96 || msy > viewH + 96) continue;
      this.drawTownMonument(ctx, mon, msx, msy, mw, mh, tod, now, lightPoints, flicker);
    }

    // 4. Buildings & Buildable Plots
    const hoveredBuilding = hoverTile
      ? findBuildingPlotAt(layout, hoverTile.x, hoverTile.y) ??
        findBuildingDoorAt(layout, hoverTile.x, hoverTile.y)
      : null;

    for (const plot of layout.buildings) {
      const bsx = plot.x * TILE_PX - camX;
      const bsy = plot.y * TILE_PX - camY;
      const bpw = plot.w * TILE_PX;
      const bph = plot.h * TILE_PX;
      if (bsx + bpw < -64 || bsx > viewW + 64 || bsy + bph < -64 || bsy > viewH + 64) continue;
      const bState = town.buildings[plot.buildingId];
      if (!bState) continue;
      const isHovered = hoveredBuilding?.buildingId === plot.buildingId;
      const isSelected = selectedHotspotId === plot.buildingId;
      const isStoneConverted = controller.isBuildingStoneConverted(plot.buildingId, bState.level);
      this.drawBuildingPlot(
        ctx,
        plot,
        bState,
        camX,
        camY,
        now,
        tod,
        isHovered,
        isSelected,
        isStoneConverted,
        lightPoints,
        flicker,
        cal.season === 'winter',
        festivalDecor,
        isMeso
      );
      if (bState.level > 0) {
        const bQuest = controller.getBuildingQuestIndicator(town.id, plot.buildingId);
        if (bQuest.hasAvailable || bQuest.hasClaimable) {
          const bCx = Math.round((plot.x + plot.w / 2) * TILE_PX - camX);
          const bTopY = Math.round(plot.y * TILE_PX - camY - 12);
          drawQuestIndicatorBadges(ctx, bCx, bTopY, bQuest, now);
        }
      }
    }

    const hoveredScenic = hoverTile
      ? findScenicBuildingAt(layout, hoverTile.x, hoverTile.y) ??
        findScenicBuildingDoorAt(layout, hoverTile.x, hoverTile.y)
      : null;

    for (const scenic of layout.scenicBuildings ?? []) {
      const ssx = scenic.x * TILE_PX - camX;
      const ssy = scenic.y * TILE_PX - camY;
      const spw = scenic.w * TILE_PX;
      const sph = scenic.h * TILE_PX;
      if (ssx + spw < -64 || ssx > viewW + 64 || ssy + sph < -64 || ssy > viewH + 64) continue;
      const syntheticPlot: TownBuildingPlot = {
        buildingId: 'cottage_1',
        x: scenic.x,
        y: scenic.y,
        w: scenic.w,
        h: scenic.h,
        doorX: scenic.doorX,
        doorY: scenic.doorY,
        roofColor: scenic.roofColor,
        roofHighlight: scenic.roofHighlight,
        wallStyle: scenic.wallStyle,
        shortLabel: scenic.shortLabel,
      };
      const syntheticState: TownState['buildings'][BuildingId] = {
        id: 'cottage_1',
        name: scenic.shortLabel,
        level: 1,
        maxLevel: 1,
        unlocked: true,
        description: scenic.description ?? scenic.shortLabel,
      };
      this.drawBuildingPlot(
        ctx,
        syntheticPlot,
        syntheticState,
        camX,
        camY,
        now,
        scenic.abandoned ? 'day' : tod,
        hoveredScenic?.id === scenic.id,
        false,
        false,
        scenic.abandoned ? [] : lightPoints,
        flicker,
        cal.season === 'winter',
        scenic.abandoned ? null : festivalDecor,
        isMeso,
        true
      );
      if (scenic.abandoned) {
        const dx = scenic.doorX * TILE_PX - camX;
        const dy = (scenic.y + scenic.h - 1) * TILE_PX - camY;
        ctx.save();
        ctx.strokeStyle = '#705130';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(dx + 12, dy + 10);
        ctx.lineTo(dx + TILE_PX - 12, dy + TILE_PX - 6);
        ctx.moveTo(dx + TILE_PX - 12, dy + 10);
        ctx.lineTo(dx + 12, dy + TILE_PX - 6);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4b. Colorful Bazaar Tents & Market Canopies
    for (const tent of layout.bazaarTents ?? []) {
      const tsx = tent.x * TILE_PX - camX;
      const tsy = tent.y * TILE_PX - camY;
      const tw = tent.w * TILE_PX;
      const th = tent.h * TILE_PX;
      if (tsx + tw < -48 || tsx > viewW + 48 || tsy + th < -48 || tsy > viewH + 48) continue;
      this.drawBazaarTent(ctx, tent, tsx, tsy, tw, th, tod, now, lightPoints, flicker);
    }

    // 5. Props & Streetlamps (viewport-culled for large cities!)
    const actionableQuests = Object.values(controller.state.world.quests).filter(
      (q) => q.townId === town.id && (q.status === 'available' || q.status === 'completed')
    ).length;

    for (const prop of layout.props) {
      const psx = prop.x * TILE_PX - camX;
      const psy = prop.y * TILE_PX - camY;
      if (psx < -TILE_PX * 2 || psx > viewW + TILE_PX * 2 || psy < -TILE_PX * 2 || psy > viewH + TILE_PX * 2) continue;
      this.drawTownProp(ctx, prop, camX, camY, now, hoverTile, actionableQuests, lightPoints, flicker, festivalDecor);
    }

    // 6. Auto-Walk Breadcrumb Dots
    if (controller.townAutoPath.length > 0) {
      for (let i = 0; i < controller.townAutoPath.length; i++) {
        const step = controller.townAutoPath[i];
        const sx = step.x * TILE_PX - camX + TILE_PX / 2;
        const sy = step.y * TILE_PX - camY + TILE_PX / 2;
        const isLast = i === controller.townAutoPath.length - 1;
        ctx.fillStyle = isLast ? 'rgba(255, 220, 108, 0.82)' : 'rgba(255, 220, 108, 0.38)';
        ctx.beginPath();
        ctx.arc(sx, sy, isLast ? 6 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 7. Tile Hover Cursor
    if (hoverTile) {
      const hsx = hoverTile.x * TILE_PX - camX;
      const hsy = hoverTile.y * TILE_PX - camY;
      ctx.strokeStyle = 'rgba(255, 226, 138, 0.65)';
      ctx.lineWidth = 2;
      ctx.strokeRect(hsx + 2, hsy + 2, TILE_PX - 4, TILE_PX - 4);
    }

    // 7b. Ambient Strolling Townsfolk, Stray Town Critters & Reactive Street Speech Bubbles!
    this.drawAmbientTownsfolk(ctx, layout, town, controller, camX, camY, now, tod, lightPoints);

    // 8. Street NPCs
    const streetNpcs = getActiveTownStreetNpcs(layout, town, controller.state.world.flags);
    for (const sn of streetNpcs) {
      const def = getActiveNpcs()[sn.npcId];
      if (!def) continue;
      const sx = sn.x * TILE_PX - camX;
      const sy = sn.y * TILE_PX - camY;
      const hovered = hoverTile?.x === sn.x && hoverTile?.y === sn.y;
      const spKey = (def.sprite as SpriteKey) in atlas.canvases ? (def.sprite as SpriteKey) : 'fighter';

      // Ground shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 7, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle teal/gold ring under talkable street NPCs
      ctx.strokeStyle = hovered ? '#ffd859' : 'rgba(116, 220, 255, 0.55)';
      ctx.lineWidth = hovered ? 2 : 1.5;
      ctx.beginPath();
      ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 7, 15, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.drawImage(atlas.canvases[spKey], 0, 0, 16, 16, sx + 4, sy + 2 + bobOffset, TILE_PX - 8, TILE_PX - 8);

      // Quest Giver Overhead [?] (Turn-in) & [!] (Available) Badges
      const questInd = controller.getNpcQuestIndicator(def);
      const hasQuestPip = questInd.hasAvailable || questInd.hasClaimable;
      if (hasQuestPip) {
        drawQuestIndicatorBadges(ctx, sx + TILE_PX / 2, sy - 15, questInd, now);
      }

      if (hovered || hasQuestPip) {
        this.drawLabelPill(ctx, sx + TILE_PX / 2, sy + TILE_PX + 8, def.name, hovered, '#8ee8ff');
      }
    }

    // 9. Walkable Party Heroes (Leader strictly in front; hirelings rest in the Tavern!)
    const living = controller.getTownWalkingParty();
    for (let i = living.length - 1; i >= 0; i--) {
      const m = living[i];
      const vis = controller.vfx.getVisualTilePos(m.id, m.x, m.y, now, 110);
      const sx = Math.round(vis.x * TILE_PX - camX);
      const sy = Math.round(vis.y * TILE_PX - camY);
      const isLeader = i === 0;
      const spKey = this.memberSpriteKey(m);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 6, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isLeader) {
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 6, 16, 6.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        lightPoints.push({
          x: sx + TILE_PX / 2,
          y: sy + TILE_PX / 2,
          r: 110 * flicker,
          rgb: '255, 206, 128',
        });
      }

      const memberBob = vis.moving ? vis.hopPx : (Math.floor((now + i * 130) / 360) % 2 === 0 ? 0 : -2);
      ctx.drawImage(
        atlas.canvases[spKey],
        0,
        0,
        16,
        16,
        sx + 4,
        sy + 2 + memberBob,
        TILE_PX - 8,
        TILE_PX - 8
      );
    }

    // 9b. World-Space Cross-Street Overhead Festival Garlands, Paper Lanterns & Gate Standards!
    if (festivalDecor) {
      this.drawStreetFestivalCanopy(ctx, layout, town, camX, camY, viewW, viewH, now, tod, lightPoints, flicker, festivalDecor);
    }

    // 10. Day/Night Atmospheric Lighting, Warm Streetlamps, Desert Dust & Festival FX!
    this.renderTownLighting(ctx, viewW, viewH, tod, lightPoints);
    if (isMeso) {
      // Drifting sunlit golden desert dust motes & bazaar incense wisps
      ctx.save();
      const dustAlpha = tod === 'night' ? 0.14 : 0.34;
      for (let i = 0; i < 24; i++) {
        const dx = (((i * 139 + now * 0.032) % (viewW + 40)) + viewW + 40) % (viewW + 40) - 20;
        const dy = (((i * 83 + Math.sin(now * 0.0014 + i) * 20) % viewH) + viewH) % viewH;
        ctx.fillStyle = `rgba(248, 220, 152, ${dustAlpha})`;
        ctx.fillRect(Math.round(dx), Math.round(dy), i % 3 === 0 ? 4 : 2, 2);
      }
      ctx.restore();
    } else {
      this.renderTownSeasonAndFestivalFx(ctx, viewW, viewH, now, cal.season, tod, festivalDecor);
    }

    // 10b. District Atmosphere Banner (for large multi-district cities!)
    const leaderForDist = controller.getLeader();
    if (leaderForDist && layout.districts && layout.districts.length > 0) {
      const dist = getTownDistrictAt(layout, leaderForDist.x, leaderForDist.y);
      if (dist) {
        this.drawDistrictBanner(ctx, dist, tod, viewW);
      }
    }

    // 11. Town Minimap (top-right, togglable — hidden by default on mobile!)
    if (showMinimap) {
      this.renderTownMinimap(ctx, layout, town, controller, viewW);
    }

    // 12. Bottom-left Contextual Prompt / Hover Tooltip
    this.renderTownTooltip(ctx, layout, town, controller, hoverTile, viewW, viewH);
  }

  private drawWoodPlanks(ctx: CanvasRenderingContext2D, sx: number, sy: number, isBridge: boolean): void {
    ctx.fillStyle = isBridge ? '#734f30' : '#5e4128';
    ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
    ctx.fillStyle = isBridge ? '#8c633e' : '#735133';
    for (let row = 0; row < 4; row++) {
      ctx.fillRect(sx + 1, sy + row * 12 + 1, TILE_PX - 2, 9);
    }
    ctx.fillStyle = '#362314';
    for (let row = 0; row < 4; row++) {
      ctx.fillRect(sx, sy + row * 12 + 10, TILE_PX, 2);
    }
  }

  private drawWaterTile(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    gx: number,
    gy: number,
    now: number
  ): void {
    ctx.fillStyle = '#183c5e';
    ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
    const wave = Math.sin(now * 0.003 + gx * 0.8 + gy * 0.6);
    ctx.fillStyle = wave > 0.2 ? '#296596' : '#1f4f78';
    ctx.fillRect(sx + 4, sy + 10 + Math.round(wave * 3), 18, 4);
    ctx.fillRect(sx + 24, sy + 28 - Math.round(wave * 3), 16, 4);
    ctx.fillStyle = 'rgba(182, 232, 255, 0.25)';
    ctx.fillRect(sx + 8, sy + 11 + Math.round(wave * 3), 8, 2);
  }

  private renderTownSeasonAndFestivalFx(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    now: number,
    season: 'spring' | 'summer' | 'autumn' | 'winter',
    tod: TimeOfDay,
    festivalDecor: FestivalDecorMeta | null
  ): void {
    const meta = SEASON_META[season];
    if (meta.townAmbientTint) {
      ctx.fillStyle = meta.townAmbientTint;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    if (season === 'winter') {
      for (let i = 0; i < 42; i++) {
        const seed = i * 71.3;
        const x = ((seed * 31 + Math.sin(now * 0.0014 + i) * 28 + now * 0.014) % viewW + viewW) % viewW;
        const y = ((seed * 47 + now * (0.042 + (i % 3) * 0.015)) % viewH + viewH) % viewH;
        ctx.fillStyle = i % 3 === 0 ? 'rgba(244, 250, 255, 0.78)' : 'rgba(202, 224, 255, 0.56)';
        const sz = i % 4 === 0 ? 3 : 2;
        ctx.fillRect(Math.round(x), Math.round(y), sz, sz);
      }
    } else if (season === 'autumn') {
      const cols = ['rgba(232, 118, 38, 0.74)', 'rgba(212, 68, 42, 0.68)', 'rgba(245, 186, 56, 0.72)'];
      for (let i = 0; i < 24; i++) {
        const seed = i * 83.1;
        const x = ((seed * 37 + Math.sin(now * 0.0018 + i) * 34 + now * 0.022) % viewW + viewW) % viewW;
        const y = ((seed * 53 + now * (0.025 + (i % 3) * 0.009)) % viewH + viewH) % viewH;
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(Math.round(x), Math.round(y), 3, 2);
      }
    } else if (season === 'spring') {
      const cols = ['rgba(255, 200, 224, 0.66)', 'rgba(255, 242, 198, 0.56)', 'rgba(182, 240, 186, 0.52)'];
      for (let i = 0; i < 18; i++) {
        const seed = i * 97.7;
        const x = ((seed * 29 + Math.sin(now * 0.0015 + i) * 30 + now * 0.016) % viewW + viewW) % viewW;
        const y = ((seed * 43 + now * (0.018 + (i % 3) * 0.007)) % viewH + viewH) % viewH;
        ctx.fillStyle = cols[i % cols.length];
        ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
    } else if (season === 'summer' && (tod === 'dusk' || tod === 'night')) {
      for (let i = 0; i < 20; i++) {
        const seed = i * 61.9;
        const pulse = 0.35 + 0.55 * Math.abs(Math.sin(now * 0.003 + i));
        const x = ((seed * 41 + Math.sin(now * 0.001 + i) * 26) % viewW + viewW) % viewW;
        const y = ((seed * 59 + Math.cos(now * 0.0012 + i) * 22) % viewH + viewH) % viewH;
        ctx.fillStyle = `rgba(255, 232, 118, ${pulse.toFixed(2)})`;
        ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
    }

    // Celebratory Festival Confetti / Lantern Sparks & Subtle Top Bunting on Festival Days!
    if (festivalDecor) {
      const pennantCols = festivalDecor.pennants;
      const step = 38;
      ctx.save();
      ctx.strokeStyle = festivalDecor.garlandColor;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 5);
      for (let x = 0; x <= viewW; x += step) {
        const sag = 7 + Math.sin((x / Math.max(1, viewW)) * Math.PI * 3) * 3.5;
        ctx.lineTo(x, sag);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.88;
      for (let x = 14, idx = 0; x < viewW - 14; x += step, idx++) {
        const sway = Math.sin(now * 0.004 + idx) * 2;
        const py = 7 + Math.sin((x / Math.max(1, viewW)) * Math.PI * 3) * 3.5;
        ctx.fillStyle = pennantCols[idx % pennantCols.length];
        ctx.beginPath();
        ctx.moveTo(x - 5.5, py);
        ctx.lineTo(x + 5.5, py);
        ctx.lineTo(x + sway, py + 10);
        ctx.closePath();
        ctx.fill();
      }

      // Drifting Festival Celebration Particles (confetti, petals, embers, or golden starlight glints)
      const pCols = festivalDecor.particleColors;
      const count = 20;
      for (let i = 0; i < count; i++) {
        const seed = i * 83.7;
        const rise = festivalDecor.accentKind === 'bonfire' || festivalDecor.accentKind === 'candles' || festivalDecor.accentKind === 'sparks';
        const px = ((seed * 31 + Math.sin(now * 0.0014 + i) * 28 + now * (rise ? 0.006 : 0.014)) % viewW + viewW) % viewW;
        const pyRaw = rise
          ? viewH - ((seed * 23 + now * 0.024) % viewH)
          : (seed * 23 + now * 0.022) % viewH;
        const py = ((pyRaw % viewH) + viewH) % viewH;
        const twinkle = 0.45 + 0.5 * Math.abs(Math.sin(now * 0.005 + i * 1.3));
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = pCols[i % pCols.length];
        if (rise) {
          ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
        } else {
          ctx.fillRect(Math.round(px), Math.round(py), 4, 2);
        }
      }
      ctx.restore();
    }
  }

  private drawStreetFestivalCanopy(
    ctx: CanvasRenderingContext2D,
    layout: TownMapLayout,
    town: TownState,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number,
    now: number,
    tod: TimeOfDay,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>,
    flicker: number,
    decor: FestivalDecorMeta
  ): void {
    const drawCatenary = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      seedOffset: number
    ) => {
      if (
        Math.max(x1, x2) < -40 ||
        Math.min(x1, x2) > viewW + 40 ||
        Math.max(y1, y2) < -40 ||
        Math.min(y1, y2) > viewH + 40
      ) {
        return;
      }
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const sag = Math.min(22, Math.max(8, dist * 0.1));
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2 + sag;

      ctx.save();
      ctx.strokeStyle = decor.garlandColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2);
      ctx.stroke();

      const segs = Math.max(4, Math.min(12, Math.floor(dist / 24)));
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const omt = 1 - t;
        const px = omt * omt * x1 + 2 * omt * t * mx + t * t * x2;
        const py = omt * omt * y1 + 2 * omt * t * my + t * t * y2;
        const sway = Math.sin(now * 0.0045 + seedOffset + i * 0.9) * 2;
        const col = decor.pennants[(i + seedOffset) % decor.pennants.length];

        if (i % 3 === 0) {
          // Glowing hanging paper lantern!
          ctx.fillStyle = '#241b16';
          ctx.fillRect(Math.round(px) - 3, Math.round(py) + 1, 6, 2);
          ctx.fillStyle = decor.lanternColor;
          ctx.fillRect(Math.round(px) - 4, Math.round(py) + 3, 8, 9);
          ctx.fillStyle = '#fff9de';
          ctx.fillRect(Math.round(px) - 2, Math.round(py) + 5, 4, 5);
          ctx.fillStyle = '#241b16';
          ctx.fillRect(Math.round(px) - 3, Math.round(py) + 12, 6, 1.5);
          if (tod === 'dusk' || tod === 'night' || tod === 'dawn') {
            lightPoints.push({
              x: px,
              y: py + 8,
              r: 68 * flicker,
              rgb: decor.lanternRgb,
            });
          }
        } else {
          // Swaying colored pennant triangle
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(px - 5, py);
          ctx.lineTo(px + 5, py);
          ctx.lineTo(px + sway, py + 11);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    };

    // 1. String overhead garlands across main streets between built buildings facing each other
    const builtPlots = layout.buildings.filter((p) => (town.buildings[p.buildingId]?.level ?? 0) > 0);
    const drawnPairs = new Set<string>();
    for (let i = 0; i < builtPlots.length; i++) {
      const a = builtPlots[i];
      for (let j = i + 1; j < builtPlots.length; j++) {
        const b = builtPlots[j];
        // Vertical street span (building A north of building B across a 1-4 tile road)
        const overlapX1 = Math.max(a.x, b.x);
        const overlapX2 = Math.min(a.x + a.w, b.x + b.w);
        if (overlapX2 - overlapX1 >= 1) {
          const north = a.y < b.y ? a : b;
          const south = a.y < b.y ? b : a;
          const gapY = south.y - (north.y + north.h);
          if (gapY >= 1 && gapY <= 4) {
            const anchorTileX = (overlapX1 + overlapX2) / 2;
            const key = `v:${north.buildingId}:${south.buildingId}`;
            if (!drawnPairs.has(key)) {
              drawnPairs.add(key);
              const x1 = anchorTileX * TILE_PX - camX;
              const y1 = (north.y + north.h) * TILE_PX - camY - 10;
              const x2 = anchorTileX * TILE_PX - camX;
              const y2 = south.y * TILE_PX - camY + 12;
              drawCatenary(x1 - 14, y1, x2 + 14, y2, i + j);
            }
          }
        }
        // Horizontal span between neighboring shop eaves across a 1-4 tile lane
        const overlapY1 = Math.max(a.y, b.y);
        const overlapY2 = Math.min(a.y + a.h, b.y + b.h);
        if (overlapY2 - overlapY1 >= 1) {
          const west = a.x < b.x ? a : b;
          const east = a.x < b.x ? b : a;
          const gapX = east.x - (west.x + west.w);
          if (gapX >= 1 && gapX <= 5) {
            const anchorY = (overlapY1 + overlapY2) / 2;
            const key = `h:${west.buildingId}:${east.buildingId}`;
            if (!drawnPairs.has(key)) {
              drawnPairs.add(key);
              const x1 = (west.x + west.w) * TILE_PX - camX - 4;
              const y1 = anchorY * TILE_PX - camY;
              const x2 = east.x * TILE_PX - camX + 4;
              const y2 = anchorY * TILE_PX - camY;
              drawCatenary(x1, y1, x2, y2, i * 3 + j);
            }
          }
        }
      }
    }

    // 2. Connect nearby lantern posts with festive street-spanning pennant cables!
    const lanterns = layout.props.filter((p) => p.kind === 'lantern');
    for (let i = 0; i < lanterns.length; i++) {
      for (let j = i + 1; j < lanterns.length; j++) {
        const la = lanterns[i];
        const lb = lanterns[j];
        const d = Math.hypot(lb.x - la.x, lb.y - la.y);
        if (d >= 2.5 && d <= 7.5 && (Math.abs(lb.x - la.x) <= 1 || Math.abs(lb.y - la.y) <= 1)) {
          drawCatenary(
            la.x * TILE_PX + TILE_PX / 2 - camX,
            la.y * TILE_PX + 10 - camY,
            lb.x * TILE_PX + TILE_PX / 2 - camX,
            lb.y * TILE_PX + 10 - camY,
            17 + i + j
          );
        }
      }
    }

    // 3. Twin Fluttering Festival Entrance Standards flanking the Town Gate!
    if (layout.gateTiles.length > 0) {
      const sortedGates = [...layout.gateTiles].sort((a, b) => a.x - b.x || a.y - b.y);
      const leftGate = sortedGates[0];
      const rightGate = sortedGates[sortedGates.length - 1];
      const gatePosts = [
        { x: leftGate.x * TILE_PX + 4 - camX, y: leftGate.y * TILE_PX + 6 - camY, idx: 0 },
        { x: rightGate.x * TILE_PX + TILE_PX - 8 - camX, y: rightGate.y * TILE_PX + 6 - camY, idx: 1 },
      ];
      for (const gp of gatePosts) {
        const wave = Math.round(Math.sin(now * 0.006 + gp.idx * 2) * 2.5);
        ctx.save();
        ctx.fillStyle = '#5c3c22';
        ctx.fillRect(gp.x, gp.y - 16, 4, 38);
        ctx.fillStyle = '#ffd859';
        ctx.fillRect(gp.x - 1, gp.y - 19, 6, 4);
        ctx.fillStyle = decor.pennants[gp.idx % decor.pennants.length];
        ctx.beginPath();
        ctx.moveTo(gp.x + 4, gp.y - 14);
        ctx.lineTo(gp.x + 22, gp.y - 11 + wave);
        ctx.lineTo(gp.x + 17, gp.y - 5 + wave * 0.6);
        ctx.lineTo(gp.x + 22, gp.y + 1 + wave);
        ctx.lineTo(gp.x + 4, gp.y + 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = decor.pennants[(gp.idx + 1) % decor.pennants.length];
        ctx.fillRect(gp.x + 4, gp.y - 8, 12, 3);
        ctx.restore();
      }
    }
  }

  private getTownPromenades(layout: TownMapLayout): Array<{ x1: number; y1: number; x2: number; y2: number }> {
    const cached = this.promenadeCache.get(layout.townId);
    if (cached) return cached;

    const blocked = new Set<string>();
    for (const b of layout.buildings) {
      for (let by = b.y; by < b.y + b.h; by++) {
        for (let bx = b.x; bx < b.x + b.w; bx++) blocked.add(`${bx},${by}`);
      }
    }
    for (const b of layout.scenicBuildings ?? []) {
      for (let by = b.y; by < b.y + b.h; by++) {
        for (let bx = b.x; bx < b.x + b.w; bx++) blocked.add(`${bx},${by}`);
      }
    }
    for (const p of layout.props) {
      if (p.solid) blocked.add(`${p.x},${p.y}`);
    }

    const isRoadTile = (x: number, y: number): boolean => {
      if (blocked.has(`${x},${y}`)) return false;
      const t = layout.tiles[y]?.[x];
      return t === 'dirt_road' || t === 'cobble';
    };

    const segs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    // Scan horizontal road/cobble corridors of length >= 4
    for (let y = 2; y < layout.height - 2; y++) {
      let runStart = -1;
      for (let x = 2; x <= layout.width - 2; x++) {
        if (x < layout.width - 2 && isRoadTile(x, y)) {
          if (runStart < 0) runStart = x;
        } else {
          if (runStart >= 0 && x - runStart >= 4) {
            const x1 = runStart;
            const x2 = x - 1;
            const mid = Math.floor((x1 + x2) / 2);
            if (x2 - x1 >= 10) {
              segs.push({ x1, y1: y, x2: mid - 1, y2: y });
              segs.push({ x1: mid + 1, y1: y, x2, y2: y });
            } else {
              segs.push({ x1, y1: y, x2, y2: y });
            }
          }
          runStart = -1;
        }
      }
    }
    // Scan vertical avenues of length >= 5
    for (let x = 2; x < layout.width - 2; x += 2) {
      let runStart = -1;
      for (let y = 2; y <= layout.height - 2; y++) {
        if (y < layout.height - 2 && isRoadTile(x, y)) {
          if (runStart < 0) runStart = y;
        } else {
          if (runStart >= 0 && y - runStart >= 5) {
            segs.push({ x1: x, y1: runStart, x2: x, y2: y - 1 });
          }
          runStart = -1;
        }
      }
    }

    this.promenadeCache.set(layout.townId, segs);
    return segs;
  }

  private drawAmbientTownsfolk(
    ctx: CanvasRenderingContext2D,
    layout: TownMapLayout,
    town: TownState,
    controller: GameController,
    camX: number,
    camY: number,
    now: number,
    tod: TimeOfDay,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>
  ): void {
    const segs = this.getTownPromenades(layout);
    if (segs.length === 0) return;

    const pop = computeTownPopulation(town);
    // Schedules: Dawn (early risers), Day (full market), Dusk (tavern-bound), Night (lantern watch patrols!)
    const customMax = layout.ambientCrowdCount;
    const count = customMax
      ? tod === 'night'
        ? Math.max(8, Math.round(customMax * 0.22))
        : tod === 'dawn'
          ? Math.round(customMax * 0.55)
          : tod === 'dusk'
            ? Math.round(customMax * 0.72)
            : customMax
      : tod === 'night'
        ? 2
        : tod === 'dawn'
          ? Math.min(6, Math.max(2, Math.floor(pop / 32)))
          : tod === 'dusk'
            ? Math.min(8, Math.max(3, Math.floor(pop / 26)))
            : Math.min(11, Math.max(3, Math.floor(pop / 20)));
    const atlas = getSpriteAtlas();
    const citizenSprites: SpriteKey[] = [
      'porter',
      'halfling',
      'torchbearer',
      'dwarf',
      'thief',
      'porter',
      'cleric',
      'elf',
      'halfling',
      'torchbearer',
    ];

    const barks = getTownStreetBarks(controller.state, town, tod, controller.getWeather());
    const barkSlot = Math.floor(now / 6500);
    const barkPhase = (now % 6500) / 6500;
    const activeSpeakerIdx = barkSlot % Math.max(1, count);
    let speakerScreenPos: { x: number; y: number; text: string } | null = null;

    ctx.save();
    for (let i = 0; i < count; i++) {
      const seg = segs[(i * 7 + 3) % segs.length];
      const len = Math.max(1, Math.abs(seg.x2 - seg.x1) + Math.abs(seg.y2 - seg.y1));
      const speed = (0.00018 + (i % 4) * 0.00004) / Math.max(1, len / 6);
      const phase = (i * 0.6180339) % 2;
      const cycle = (now * speed + phase) % 2;
      const t = cycle <= 1 ? cycle : 2 - cycle;
      const wx = seg.x1 + (seg.x2 - seg.x1) * t;
      const wy = seg.y1 + (seg.y2 - seg.y1) * t;
      const sx = wx * TILE_PX - camX;
      const sy = wy * TILE_PX - camY;
      if (sx < -TILE_PX || sy < -TILE_PX || sx > this.lastViewW + TILE_PX || sy > this.lastViewH + TILE_PX) {
        continue;
      }

      const stepHop = -Math.abs(Math.sin(now * 0.009 + i * 1.7)) * 2.5;
      const spKey: SpriteKey =
        tod === 'night' || (tod === 'dusk' && i === 0)
          ? 'torchbearer'
          : citizenSprites[i % citizenSprites.length];

      ctx.globalAlpha = 0.36;
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 8, 10, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = tod === 'night' ? 0.94 : 0.88;
      ctx.drawImage(atlas.canvases[spKey], 0, 0, 16, 16, sx + 6, sy + 5 + stepHop, TILE_PX - 12, TILE_PX - 12);

      if (tod === 'night' || (tod === 'dusk' && i === 0)) {
        lightPoints.push({
          x: sx + TILE_PX / 2,
          y: sy + TILE_PX / 2,
          r: tod === 'night' ? 120 : 88,
          rgb: '255, 198, 102',
        });
      }

      if (
        (i === activeSpeakerIdx || (customMax && !speakerScreenPos && (i + barkSlot) % 5 === 0)) &&
        barks.length > 0 &&
        barkPhase < 0.78
      ) {
        speakerScreenPos = {
          x: sx + TILE_PX / 2,
          y: sy - 2,
          text: barks[barkSlot % barks.length],
        };
      }
    }

    // Ambient Stray Town Critters (cats, hounds & pecking chickens during Dawn/Day/Dusk!)
    if (tod !== 'night') {
      const critterCount = Math.min(4, Math.max(2, segs.length));
      for (let c = 0; c < critterCount; c++) {
        const seg = segs[(c * 5 + 1) % segs.length];
        const speed = 0.00013 + (c % 3) * 0.00005;
        const cycle = (now * speed + c * 0.43) % 2;
        const t = cycle <= 1 ? cycle : 2 - cycle;
        const wx = seg.x1 + (seg.x2 - seg.x1) * t + (c % 2 === 0 ? 0.28 : -0.28);
        const wy = seg.y1 + (seg.y2 - seg.y1) * t + 0.22;
        const cx = wx * TILE_PX - camX + TILE_PX / 2;
        const cy = wy * TILE_PX - camY + TILE_PX / 2;
        if (cx < -20 || cy < -20 || cx > this.lastViewW + 20 || cy > this.lastViewH + 20) continue;
        const hop = -Math.abs(Math.sin(now * 0.012 + c * 2.3)) * 2;
        ctx.globalAlpha = 0.9;
        const kind = c % 3;
        ctx.fillStyle = kind === 0 ? '#d88c4a' : kind === 1 ? '#f3efe2' : '#7b6352';
        ctx.fillRect(Math.round(cx - 5), Math.round(cy + hop - 3), 10, 6);
        ctx.fillRect(Math.round(cx + (cycle <= 1 ? 3 : -7)), Math.round(cy + hop - 6), 4, 4);
        if (kind === 1) {
          ctx.fillStyle = '#e04a3a';
          ctx.fillRect(Math.round(cx + (cycle <= 1 ? 5 : -7)), Math.round(cy + hop - 8), 2, 2);
        } else {
          const tailWag = Math.round(Math.sin(now * 0.018 + c) * 2);
          ctx.fillRect(Math.round(cx + (cycle <= 1 ? -7 : 5)), Math.round(cy + hop - 4 + tailWag), 2, 3);
        }
      }
    }

    // Floating Overhead Street Speech Bubble (reactive to hero epithets, weather, festivals, factions!)
    if (speakerScreenPos) {
      const fade =
        barkPhase < 0.08 ? barkPhase / 0.08 : barkPhase > 0.68 ? Math.max(0, (0.78 - barkPhase) / 0.1) : 1;
      ctx.globalAlpha = 0.92 * fade;
      ctx.font = 'bold 10px monospace';
      const padX = 7;
      const tw = ctx.measureText(speakerScreenPos.text).width;
      const bw = Math.min(260, tw + padX * 2);
      const bh = 18;
      const bx = Math.round(speakerScreenPos.x - bw / 2);
      const by = Math.round(speakerScreenPos.y - bh - 4);
      ctx.fillStyle = 'rgba(17, 23, 36, 0.92)';
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#d4b362';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(bx, by, bw, bh);
      ctx.fillStyle = 'rgba(17, 23, 36, 0.92)';
      ctx.beginPath();
      ctx.moveTo(speakerScreenPos.x - 4, by + bh);
      ctx.lineTo(speakerScreenPos.x + 4, by + bh);
      ctx.lineTo(speakerScreenPos.x, by + bh + 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8ecd0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(speakerScreenPos.text, speakerScreenPos.x, by + bh / 2 + 0.5, bw - 8);
    }
    ctx.restore();
  }

  private drawBuildingPlot(
    ctx: CanvasRenderingContext2D,
    plot: TownBuildingPlot,
    bState: TownState['buildings'][BuildingId],
    camX: number,
    camY: number,
    now: number,
    tod: TimeOfDay,
    isHovered: boolean,
    isSelected: boolean,
    isStoneConverted: boolean,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>,
    flicker: number,
    isWinter = false,
    festivalDecor: FestivalDecorMeta | null = null,
    isMesopotamian = false,
    isScenic = false
  ): void {
    if (isMesopotamian) {
      this.drawMesopotamianBuilding(
        ctx,
        plot,
        bState,
        camX,
        camY,
        now,
        tod,
        isHovered,
        isSelected,
        lightPoints,
        flicker,
        isScenic
      );
      return;
    }
    const ts = getTownSprites();
    const sx = plot.x * TILE_PX - camX;
    const sy = plot.y * TILE_PX - camY;
    const pw = plot.w * TILE_PX;
    const ph = plot.h * TILE_PX;
    const dSx = plot.doorX * TILE_PX - camX;
    const dSy = plot.doorY * TILE_PX - camY;

    // Doorstep welcome marker on the walkable doorstep tile
    ctx.fillStyle = isHovered || isSelected ? 'rgba(255, 218, 108, 0.34)' : 'rgba(255, 206, 118, 0.14)';
    ctx.fillRect(dSx + 6, dSy + 4, TILE_PX - 12, TILE_PX - 10);
    ctx.strokeStyle = isHovered || isSelected ? '#ffd859' : 'rgba(255, 214, 128, 0.45)';
    ctx.lineWidth = isHovered || isSelected ? 2 : 1;
    ctx.strokeRect(dSx + 6, dSy + 4, TILE_PX - 12, TILE_PX - 10);

    // Unbuilt empty plot
    if (bState.level === 0 && !bState.construction) {
      ctx.fillStyle = 'rgba(72, 56, 38, 0.55)';
      ctx.fillRect(sx + 4, sy + 4, pw - 8, ph - 8);
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = isHovered || isSelected ? '#ffd859' : 'rgba(218, 178, 96, 0.55)';
      ctx.lineWidth = isHovered || isSelected ? 2 : 1.5;
      ctx.strokeRect(sx + 6, sy + 6, pw - 12, ph - 12);
      ctx.restore();
      ctx.drawImage(ts.empty_plot, 0, 0, 16, 16, sx + pw / 2 - 20, sy + ph / 2 - 20, 40, 40);
      this.drawLabelPill(ctx, sx + pw / 2, sy + 14, `${plot.shortLabel} (Plot)`, isHovered || isSelected, '#b8c4d9');
      return;
    }

    // Under construction scaffolding
    if (bState.level === 0 && bState.construction) {
      ctx.fillStyle = '#4f3a25';
      ctx.fillRect(sx + 6, sy + 12, pw - 12, ph - 16);
      ctx.strokeStyle = '#c49354';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx + 8, sy + 14, pw - 16, ph - 20);
      // Cross scaffolding beams
      ctx.beginPath();
      ctx.moveTo(sx + 8, sy + 14);
      ctx.lineTo(sx + pw - 8, sy + ph - 6);
      ctx.moveTo(sx + pw - 8, sy + 14);
      ctx.lineTo(sx + 8, sy + ph - 6);
      ctx.stroke();
      this.drawLabelPill(
        ctx,
        sx + pw / 2,
        sy + 14,
        `${plot.shortLabel} (Building...)`,
        isHovered || isSelected,
        '#ffd859'
      );
      return;
    }

    // Built 2.5D Pixel Building — bespoke architectural silhouettes per BuildingId!
    const bid = isScenic ? 'cottage_1' : plot.buildingId;
    const roofH = Math.round(ph * 0.52);
    const wallY = sy + roofH;
    const wallH = ph - roofH;
    const warmWindows = tod === 'dusk' || tod === 'night';
    const doorCenterX = dSx + TILE_PX / 2;

    const drawSmokePuffs = (chimX: number, chimY: number, seed: number, rgb = '210, 218, 232') => {
      for (let i = 0; i < 3; i++) {
        const phase = ((now * 0.00055 + seed * 0.37 + i * 0.33) % 1);
        const px = chimX + Math.sin(phase * 5 + seed + i) * (3 + phase * 5);
        const py = chimY - 4 - phase * 22;
        const r = 3 + phase * 4.5;
        const alpha = (1 - phase) * 0.48;
        ctx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // ---- SPECIAL SILHOUETTE 1: ROUND WIZARD'S MAGE TOWER ----
    if (bid === 'mage_tower') {
      const cx = sx + pw / 2;
      const towerR = Math.min(pw * 0.42, TILE_PX * 1.45);
      const baseCy = sy + ph - 10;
      const bodyTopY = sy + Math.round(ph * 0.28);
      const bodyH = baseCy - bodyTopY;
      const spireTipY = sy - Math.min(34, 18 + bState.level * 5);

      // Oval ground shadow
      ctx.fillStyle = 'rgba(4, 7, 13, 0.45)';
      ctx.beginPath();
      ctx.ellipse(cx + 5, baseCy + 4, towerR + 6, Math.max(10, towerR * 0.34), 0, 0, Math.PI * 2);
      ctx.fill();

      // Cylindrical stone tower body with 3D cylindrical shading
      const bodyGrad = ctx.createLinearGradient(cx - towerR, bodyTopY, cx + towerR, bodyTopY);
      bodyGrad.addColorStop(0, '#3e475e');
      bodyGrad.addColorStop(0.32, '#6d7894');
      bodyGrad.addColorStop(0.68, '#55607a');
      bodyGrad.addColorStop(1, '#31384a');
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(cx - towerR, bodyTopY, towerR * 2, bodyH);
      // Curved cylindrical base
      ctx.beginPath();
      ctx.ellipse(cx, baseCy, towerR, Math.max(8, towerR * 0.28), 0, 0, Math.PI);
      ctx.fill();
      ctx.strokeStyle = '#181e2c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - towerR, bodyTopY);
      ctx.lineTo(cx - towerR, baseCy);
      ctx.ellipse(cx, baseCy, towerR, Math.max(8, towerR * 0.28), 0, Math.PI, 0, true);
      ctx.lineTo(cx + towerR, bodyTopY);
      ctx.stroke();

      // Curved horizontal stone mortar rings
      ctx.strokeStyle = 'rgba(20, 26, 38, 0.42)';
      ctx.lineWidth = 1.5;
      for (let ry = bodyTopY + 14; ry < baseCy - 4; ry += 14) {
        ctx.beginPath();
        ctx.ellipse(cx, ry, towerR, Math.max(5, towerR * 0.18), 0, 0, Math.PI);
        ctx.stroke();
      }

      // Flanking glowing arched wizard slit windows
      const winColor = warmWindows ? '#a4f0ff' : '#7cc7ff';
      for (const side of [-1, 1]) {
        const wx = cx + side * Math.round(towerR * 0.56);
        const wy = bodyTopY + Math.round(bodyH * 0.32);
        ctx.fillStyle = '#1b1d2e';
        ctx.beginPath();
        ctx.arc(wx, wy, 6, Math.PI, 0);
        ctx.lineTo(wx + 6, wy + 12);
        ctx.lineTo(wx - 6, wy + 12);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = winColor;
        ctx.beginPath();
        ctx.arc(wx, wy + 1, 4, Math.PI, 0);
        ctx.lineTo(wx + 4, wy + 10);
        ctx.lineTo(wx - 4, wy + 10);
        ctx.closePath();
        ctx.fill();
      }

      // Arched oak portal with arcane rune studs aligned to doorstep
      const doorW = 24;
      const doorH = Math.min(34, Math.round(bodyH * 0.55));
      const doorDrawX = Math.max(cx - towerR + 8, Math.min(cx + towerR - doorW - 8, doorCenterX - doorW / 2));
      const doorDrawY = baseCy + Math.round(towerR * 0.2) - doorH;
      ctx.fillStyle = '#1c1528';
      ctx.beginPath();
      ctx.arc(doorDrawX + doorW / 2, doorDrawY + 9, doorW / 2 + 2, Math.PI, 0);
      ctx.lineTo(doorDrawX + doorW + 2, doorDrawY + doorH);
      ctx.lineTo(doorDrawX - 2, doorDrawY + doorH);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#4e325c';
      ctx.beginPath();
      ctx.arc(doorDrawX + doorW / 2, doorDrawY + 9, doorW / 2 - 1, Math.PI, 0);
      ctx.lineTo(doorDrawX + doorW - 1, doorDrawY + doorH - 1);
      ctx.lineTo(doorDrawX + 1, doorDrawY + doorH - 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#8ef0ff';
      ctx.fillRect(doorDrawX + doorW / 2 - 2, doorDrawY + 12, 4, 4);

      // Conical pointed witch-hat spire roof!
      const eaveR = towerR + 10;
      const eaveY = bodyTopY + 4;
      const spireGrad = ctx.createLinearGradient(cx - eaveR, spireTipY, cx + eaveR, eaveY);
      spireGrad.addColorStop(0, plot.roofHighlight);
      spireGrad.addColorStop(0.55, plot.roofColor);
      spireGrad.addColorStop(1, '#20183a');
      ctx.fillStyle = spireGrad;
      ctx.beginPath();
      ctx.moveTo(cx, spireTipY);
      ctx.lineTo(cx + eaveR, eaveY);
      ctx.ellipse(cx, eaveY, eaveR, Math.max(9, eaveR * 0.26), 0, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Shingle bands & gilded conical trim
      ctx.strokeStyle = 'rgba(255, 224, 130, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, eaveY, eaveR - 1, Math.max(8, eaveR * 0.24), 0, 0, Math.PI);
      ctx.stroke();
      if (isWinter) {
        ctx.fillStyle = 'rgba(236, 246, 255, 0.72)';
        ctx.beginPath();
        ctx.moveTo(cx, spireTipY + 1);
        ctx.lineTo(cx + eaveR * 0.55, spireTipY + (eaveY - spireTipY) * 0.55);
        ctx.lineTo(cx - eaveR * 0.55, spireTipY + (eaveY - spireTipY) * 0.55);
        ctx.closePath();
        ctx.fill();
      }

      // Golden astrolabe star spire & orbiting arcane sparkles!
      ctx.strokeStyle = '#ffd859';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, spireTipY);
      ctx.lineTo(cx, spireTipY - 11);
      ctx.stroke();
      const pulse = 0.7 + 0.3 * Math.sin(now * 0.006 + plot.x);
      ctx.fillStyle = `rgba(148, 240, 255, ${pulse.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(cx, spireTipY - 12, 3.8, 0, Math.PI * 2);
      ctx.fill();
      for (let m = 0; m < 2; m++) {
        const ang = now * 0.0022 + m * Math.PI;
        const mx = cx + Math.cos(ang) * (towerR * 0.85);
        const my = spireTipY + 14 + Math.sin(ang) * 6;
        ctx.fillStyle = m === 0 ? '#ffd859' : '#9eeeff';
        ctx.fillRect(mx - 1.5, my - 1.5, 3, 3);
      }

      lightPoints.push({
        x: cx,
        y: spireTipY - 6,
        r: (warmWindows ? 120 : 65) * flicker,
        rgb: '150, 118, 255',
      });

      if (isHovered || isSelected) {
        ctx.strokeStyle = isSelected ? '#62e5ff' : '#ffd859';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(cx, baseCy + 2, towerR + 8, Math.max(10, towerR * 0.34), 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      const lvTag = bState.maxLevel > 1 ? ` · Lv${bState.level}` : '';
      const projTag = bState.construction ? ' ⚒' : '';
      this.drawLabelPill(ctx, cx, Math.min(sy + 10, spireTipY - 22), `${bState.name || plot.shortLabel}${lvTag}${projTag}`, isHovered || isSelected);
      return;
    }

    // ---- SPECIAL SILHOUETTE 2: WALLED GRAVEYARD & MAUSOLEUM ----
    if (bid === 'graveyard') {
      // Dark mossy cemetery earth
      ctx.fillStyle = isWinter ? '#6c7c8c' : '#2f3d33';
      ctx.fillRect(sx + 4, sy + 6, pw - 8, ph - 10);
      // Low stone perimeter wall + spiky wrought-iron fence pickets
      ctx.strokeStyle = '#535e6e';
      ctx.lineWidth = 5;
      ctx.strokeRect(sx + 5, sy + 8, pw - 10, ph - 12);
      ctx.fillStyle = '#1b2029';
      for (let fx = sx + 8; fx < sx + pw - 8; fx += 9) {
        ctx.fillRect(fx, sy + 2, 2, 9);
        // Leave gap over the entrance gate on the south wall
        if (Math.abs(fx - doorCenterX) > 18) {
          ctx.fillRect(fx, sy + ph - 12, 2, 10);
        }
      }

      // Small peaked stone mausoleum crypt at the back-left
      const mW = Math.min(54, Math.round(pw * 0.36));
      const mH = Math.min(44, Math.round(ph * 0.44));
      const mx = sx + 14;
      const my = sy + 14;
      ctx.fillStyle = '#4c5666';
      ctx.fillRect(mx, my + 12, mW, mH - 12);
      ctx.fillStyle = '#6c778a';
      ctx.beginPath();
      ctx.moveTo(mx - 3, my + 14);
      ctx.lineTo(mx + mW / 2, my);
      ctx.lineTo(mx + mW + 3, my + 14);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#1b212c';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#191f29';
      ctx.fillRect(mx + mW / 2 - 6, my + mH - 14, 12, 14);

      // Rows of weathered stone headstones & Celtic crosses across the yard
      const headstoneStartX = mx + mW + 12;
      for (let gx = headstoneStartX; gx < sx + pw - 16; gx += 18) {
        for (let gy = sy + 22; gy < sy + ph - 26; gy += 22) {
          ctx.fillStyle = '#161b22';
          ctx.fillRect(gx + 1, gy + 11, 10, 3);
          ctx.fillStyle = '#8b96a6';
          ctx.fillRect(gx, gy + 2, 9, 10);
          ctx.beginPath();
          ctx.arc(gx + 4.5, gy + 2, 4.5, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#535e6e';
          ctx.fillRect(gx + 2, gy + 4, 5, 1.5);
        }
      }
      // Also a couple headstones on the lower-left lawn
      for (let gx = sx + 18; gx < Math.min(doorCenterX - 24, sx + pw - 24); gx += 20) {
        const gy = sy + ph - 34;
        ctx.fillStyle = '#8b96a6';
        ctx.fillRect(gx + 3, gy - 2, 3, 13);
        ctx.fillRect(gx, gy + 2, 9, 3);
      }

      // Gnarled cypress tree in upper-right corner
      const tx = sx + pw - 20;
      const ty = sy + 22;
      ctx.fillStyle = '#1f3629';
      ctx.beginPath();
      ctx.ellipse(tx, ty, 9, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2d4d3a';
      ctx.beginPath();
      ctx.ellipse(tx - 2, ty - 3, 5, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tall arched wrought-iron cemetery entrance gate over (doorX, doorY)
      const gateX = Math.max(sx + 18, Math.min(sx + pw - 18, doorCenterX));
      const gateY = sy + ph - 4;
      ctx.fillStyle = '#626d7f';
      ctx.fillRect(gateX - 18, gateY - 22, 6, 22);
      ctx.fillRect(gateX + 12, gateY - 22, 6, 22);
      ctx.strokeStyle = '#1c222e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(gateX, gateY - 20, 15, Math.PI, 0);
      ctx.stroke();
      // Flickering vigil lantern on the gatepost
      ctx.fillStyle = '#ffd859';
      ctx.fillRect(gateX - 17, gateY - 26, 4, 5);
      if (warmWindows) {
        lightPoints.push({ x: gateX - 15, y: gateY - 24, r: 72 * flicker, rgb: '170, 220, 255' });
      }

      if (isHovered || isSelected) {
        ctx.strokeStyle = isSelected ? '#62e5ff' : '#ffd859';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(sx + 2, sy + 4, pw - 4, ph - 6);
      }
      const lvTag = bState.maxLevel > 1 ? ` · Lv${bState.level}` : '';
      const projTag = bState.construction ? ' ⚒' : '';
      this.drawLabelPill(ctx, sx + pw / 2, sy + 14, `${bState.name || plot.shortLabel}${lvTag}${projTag}`, isHovered || isSelected);
      return;
    }

    // ---- STANDARD + ARCHITECTURALLY CUSTOMIZED 2.5D BUILDINGS ----

    // Ground drop shadow
    ctx.fillStyle = 'rgba(4, 7, 13, 0.42)';
    ctx.fillRect(sx + 6, sy + ph - 2, pw, 10);
    ctx.fillRect(sx + pw - 2, sy + 8, 8, ph - 6);

    // Front Facade Wall (dynamically converts from timber to dressed stone when upgraded by the Stone Mason!)
    const effectiveWallStyle =
      isStoneConverted && (plot.wallStyle === 'timber' || plot.wallStyle === 'palisade')
        ? 'stone'
        : plot.wallStyle;
    const wallBase =
      bid === 'bank'
        ? '#b8b2a2'
        : bid === 'temple'
          ? '#828ea3'
          : bid === 'watch'
            ? '#525d70'
            : bid === 'stables'
              ? '#754d2b'
              : bid === 'blacksmith'
                ? '#595350'
                : effectiveWallStyle === 'stone'
                  ? '#586478'
                  : effectiveWallStyle === 'shrine'
                    ? '#6f7c91'
                    : effectiveWallStyle === 'manor'
                      ? '#8f8470'
                      : effectiveWallStyle === 'palisade'
                        ? '#66482f'
                        : '#7d6b52';
    ctx.fillStyle = wallBase;
    ctx.fillRect(sx + 2, wallY, pw - 4, wallH);

    // Timber cross-beams, Tudor bracing, or stone ashlar courses
    ctx.fillStyle =
      effectiveWallStyle === 'stone' || effectiveWallStyle === 'shrine' || bid === 'watch' || bid === 'bank'
        ? '#363f4f'
        : '#3d2817';
    ctx.fillRect(sx + 2, wallY, pw - 4, 4);
    ctx.fillRect(sx + 2, sy + ph - 5, pw - 4, 5);
    for (let bx = sx + 2; bx < sx + pw - 2; bx += TILE_PX) {
      ctx.fillRect(bx, wallY, 4, wallH);
    }
    if (bid === 'tavern') {
      // Classic Tudor diagonal half-timber bracing
      ctx.strokeStyle = '#3d2817';
      ctx.lineWidth = 2.5;
      for (let bx = sx + 6; bx < sx + pw - TILE_PX; bx += TILE_PX) {
        ctx.beginPath();
        ctx.moveTo(bx, wallY + 4);
        ctx.lineTo(bx + TILE_PX - 8, sy + ph - 6);
        ctx.stroke();
      }
    }

    // Glowing Windows (customized by building archetype!)
    const winGlow =
      bid === 'apothecary'
        ? warmWindows ? '#7df5a8' : '#74c99b'
        : bid === 'emporium'
          ? warmWindows ? '#8fe8ff' : '#80b6e8'
          : warmWindows
            ? '#ffcf6b'
            : '#96c4de';
    const winFrame = '#241a14';

    for (let i = 0; i < plot.w; i++) {
      const wx = sx + i * TILE_PX + 14;
      const wy = wallY + 14;
      if (Math.abs(wx + 10 - doorCenterX) < 22) continue; // skip over door
      if (bid === 'watch') {
        // Fortified narrow arrow-slit embrasures
        ctx.fillStyle = '#181e29';
        ctx.fillRect(wx + 7, wy, 6, 18);
        ctx.fillRect(wx + 3, wy + 7, 14, 4);
      } else if (bid === 'temple' || bid === 'emporium') {
        // Arched gothic / stained-glass lancet windows
        ctx.fillStyle = winFrame;
        ctx.beginPath();
        ctx.arc(wx + 10, wy + 6, 11, Math.PI, 0);
        ctx.lineTo(wx + 21, wy + 20);
        ctx.lineTo(wx - 1, wy + 20);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = bid === 'temple' ? (warmWindows ? '#ffd26b' : '#7ab8e8') : winGlow;
        ctx.beginPath();
        ctx.arc(wx + 10, wy + 6, 8.5, Math.PI, 0);
        ctx.lineTo(wx + 18.5, wy + 18);
        ctx.lineTo(wx + 1.5, wy + 18);
        ctx.closePath();
        ctx.fill();
        if (bid === 'temple') {
          ctx.fillStyle = '#d9534f';
          ctx.fillRect(wx + 7, wy + 3, 6, 5);
          ctx.fillStyle = '#5bc0de';
          ctx.fillRect(wx + 7, wy + 10, 6, 5);
        }
      } else if (bid === 'bank') {
        // Iron-barred treasury vault windows
        ctx.fillStyle = winFrame;
        ctx.fillRect(wx - 2, wy - 2, 24, 20);
        ctx.fillStyle = winGlow;
        ctx.fillRect(wx, wy, 20, 16);
        ctx.fillStyle = '#2c3340';
        for (let bar = 4; bar < 20; bar += 5) ctx.fillRect(wx + bar, wy, 2, 16);
      } else if (bid === 'blacksmith' && i === 0) {
        // Glowing open forge hearth on left smithy bay!
        const forgePulse = 0.78 + 0.22 * Math.sin(now * 0.012 + plot.x);
        ctx.fillStyle = '#211c1a';
        ctx.beginPath();
        ctx.arc(wx + 10, wy + 10, 12, Math.PI, 0);
        ctx.lineTo(wx + 22, wy + 24);
        ctx.lineTo(wx - 2, wy + 24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = `rgba(255, 118, 36, ${forgePulse.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(wx + 10, wy + 12, 9, Math.PI, 0);
        ctx.lineTo(wx + 19, wy + 22);
        ctx.lineTo(wx + 1, wy + 22);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff0a8';
        ctx.fillRect(wx + 6, wy + 14, 8, 6);
        lightPoints.push({ x: wx + 10, y: wy + 16, r: 90 * flicker, rgb: '255, 130, 48' });
      } else if (bid === 'apothecary') {
        // Herbalist conservatory bay window with colorful glowing potion vials!
        ctx.fillStyle = winFrame;
        ctx.fillRect(wx - 2, wy - 2, 24, 22);
        ctx.fillStyle = '#1b2b27';
        ctx.fillRect(wx, wy, 20, 18);
        // Tiny glowing red, green, blue potion bottles on the sill
        ctx.fillStyle = '#ff5e78';
        ctx.fillRect(wx + 2, wy + 9, 4, 7);
        ctx.fillStyle = '#6cf08b';
        ctx.fillRect(wx + 8, wy + 7, 4, 9);
        ctx.fillStyle = '#69d4ff';
        ctx.fillRect(wx + 14, wy + 10, 4, 6);
      } else {
        ctx.fillStyle = winFrame;
        ctx.fillRect(wx - 2, wy - 2, 24, 22);
        ctx.fillStyle = winGlow;
        ctx.fillRect(wx, wy, 20, 18);
        ctx.fillStyle = winFrame;
        ctx.fillRect(wx + 9, wy, 2, 18);
        ctx.fillRect(wx, wy + 8, 20, 2);
        if (bid === 'house' || bid.startsWith('cottage')) {
          // Flowerbox beneath cottage/house windows
          ctx.fillStyle = '#5c3c22';
          ctx.fillRect(wx - 2, wy + 19, 24, 4);
          ctx.fillStyle = '#4e9144';
          ctx.fillRect(wx, wy + 17, 20, 3);
          ctx.fillStyle = '#ff7b8a';
          ctx.fillRect(wx + 3, wy + 16, 3, 3);
          ctx.fillStyle = '#ffd859';
          ctx.fillRect(wx + 13, wy + 16, 3, 3);
        }
      }
      if (warmWindows && bid !== 'watch') {
        lightPoints.push({
          x: wx + 10,
          y: wy + 10,
          r: 72 * flicker,
          rgb: bid === 'apothecary' ? '120, 235, 165' : bid === 'emporium' ? '130, 210, 255' : '255, 184, 82',
        });
      }
    }

    // Subtle welcome threshold mat on the doorstep tile (doorX, doorY) so doorways read cleanly!
    ctx.fillStyle = isHovered || isSelected ? 'rgba(255, 216, 89, 0.24)' : 'rgba(255, 214, 128, 0.10)';
    ctx.fillRect(dSx + 8, dSy + 2, TILE_PX - 16, 12);
    ctx.strokeStyle = isHovered || isSelected ? 'rgba(255, 224, 120, 0.72)' : 'rgba(255, 214, 128, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(dSx + 8, dSy + 2, TILE_PX - 16, 12);

    // Recessed Front Door right above (doorX, doorY) — tailored per archetype!
    const doorW = bid === 'stables' ? 38 : bid === 'bank' || bid === 'temple' || bid === 'watch' ? 32 : 28;
    const doorH = Math.min(wallH - 6, 40);
    const doorDrawX = Math.max(sx + 8, Math.min(sx + pw - doorW - 8, doorCenterX - doorW / 2));
    const doorDrawY = sy + ph - doorH - 2;
    ctx.fillStyle = '#241710';
    ctx.fillRect(doorDrawX - 3, doorDrawY - 3, doorW + 6, doorH + 5);
    ctx.fillStyle = bid === 'bank' ? '#4a5568' : bid === 'watch' ? '#3d4554' : '#5c381f';
    ctx.fillRect(doorDrawX, doorDrawY, doorW, doorH);
    if (bid === 'stables') {
      // Wide X-braced double barn doors
      ctx.strokeStyle = '#331d0e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(doorDrawX + doorW / 2, doorDrawY);
      ctx.lineTo(doorDrawX + doorW / 2, doorDrawY + doorH);
      ctx.moveTo(doorDrawX, doorDrawY);
      ctx.lineTo(doorDrawX + doorW / 2, doorDrawY + doorH);
      ctx.moveTo(doorDrawX + doorW / 2, doorDrawY);
      ctx.lineTo(doorDrawX + doorW, doorDrawY + doorH);
      ctx.stroke();
    } else if (bid === 'bank' || bid === 'temple' || bid === 'watch') {
      // Double doors with central seam + brass/iron studs
      ctx.fillStyle = '#1b1d24';
      ctx.fillRect(doorDrawX + doorW / 2 - 1, doorDrawY, 2, doorH);
      ctx.fillStyle = '#ffd859';
      ctx.fillRect(doorDrawX + doorW / 2 - 5, doorDrawY + Math.round(doorH * 0.52), 3, 4);
      ctx.fillRect(doorDrawX + doorW / 2 + 2, doorDrawY + Math.round(doorH * 0.52), 3, 4);
    } else {
      ctx.fillStyle = '#ffd859';
      ctx.fillRect(doorDrawX + doorW - 7, doorDrawY + Math.round(doorH * 0.55), 4, 4);
    }

    // Bank classical fluted columns flanking the entrance!
    if (bid === 'bank') {
      ctx.fillStyle = '#d9d3c3';
      ctx.strokeStyle = '#6c685e';
      ctx.lineWidth = 1;
      for (const colX of [sx + 8, doorDrawX - 9, doorDrawX + doorW + 3, sx + pw - 14]) {
        if (colX < sx + 4 || colX + 6 > sx + pw - 4) continue;
        ctx.fillRect(colX, wallY + 4, 6, wallH - 8);
        ctx.strokeRect(colX, wallY + 4, 6, wallH - 8);
      }
    }

    if (warmWindows) {
      lightPoints.push({
        x: doorDrawX + doorW / 2,
        y: sy + ph + 14,
        r: 82 * flicker,
        rgb: '255, 192, 92',
      });
    }

    // ---- BESPOKE ROOFLINE & UPPER ARCHITECTURE ----
    if (bid === 'watch') {
      // Crenellated flat stone battlement keep + corner watch turret!
      ctx.fillStyle = '#475266';
      ctx.fillRect(sx - 2, sy + 6, pw + 4, roofH - 2);
      ctx.fillStyle = '#5c687d';
      ctx.fillRect(sx + 4, sy + 12, pw - 8, roofH - 12);
      // Battlement merlons along north & south parapet
      ctx.fillStyle = '#6f7c94';
      for (let mx = sx - 2; mx < sx + pw - 4; mx += 16) {
        ctx.fillRect(mx, sy + 1, 10, 8);
        ctx.fillRect(mx, sy + roofH - 2, 10, 7);
      }
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 2, sy + 6, pw + 4, roofH - 2);
      // Raised corner turret + fluttering heraldic pennant
      const turW = 30;
      ctx.fillStyle = '#5d6980';
      ctx.fillRect(sx + pw - turW - 4, sy - 14, turW, 24);
      ctx.strokeRect(sx + pw - turW - 4, sy - 14, turW, 24);
      ctx.fillStyle = '#7b88a1';
      for (let tx = sx + pw - turW - 4; tx < sx + pw - 6; tx += 10) {
        ctx.fillRect(tx, sy - 18, 6, 5);
      }
      const pWave = Math.sin(now * 0.007 + plot.x) * 2;
      ctx.fillStyle = '#241b16';
      ctx.fillRect(sx + pw - turW / 2 - 5, sy - 32, 2, 18);
      ctx.fillStyle = '#d43f3a';
      ctx.beginPath();
      ctx.moveTo(sx + pw - turW / 2 - 3, sy - 31);
      ctx.lineTo(sx + pw - turW / 2 + 13, sy - 27 + pWave);
      ctx.lineTo(sx + pw - turW / 2 - 3, sy - 22);
      ctx.closePath();
      ctx.fill();
    } else if (bid === 'bank') {
      // Classical sloped stone roof + grand triangular marble pediment & gold medallion!
      ctx.fillStyle = plot.roofColor;
      ctx.fillRect(sx - 2, sy + 4, pw + 4, roofH);
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 2, sy + 4, pw + 4, roofH);
      // Classical pediment centered on front facade
      ctx.fillStyle = '#d4cebe';
      ctx.beginPath();
      ctx.moveTo(sx + 6, wallY + 4);
      ctx.lineTo(sx + pw / 2, sy + 8);
      ctx.lineTo(sx + pw - 6, wallY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#363f4f';
      ctx.lineWidth = 2;
      ctx.stroke();
      // Gleaming golden coin/vault emblem in pediment
      ctx.fillStyle = '#ffd859';
      ctx.beginPath();
      ctx.arc(sx + pw / 2, sy + Math.round(roofH * 0.68), 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#7a5912';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (bid === 'emporium') {
      // Ornate manor roof + faceted arcane observatory dome with brass ribs & spire!
      ctx.fillStyle = plot.roofColor;
      ctx.fillRect(sx - 2, sy + 4, pw + 4, roofH);
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 2, sy + 4, pw + 4, roofH);
      const dCx = sx + pw / 2;
      const dCy = sy + Math.round(roofH * 0.62);
      const dR = Math.min(pw * 0.3, 30);
      const domeGrad = ctx.createRadialGradient(dCx - dR * 0.3, dCy - dR * 0.35, 3, dCx, dCy, dR);
      domeGrad.addColorStop(0, '#7ce6ff');
      domeGrad.addColorStop(0.55, '#3b7ea3');
      domeGrad.addColorStop(1, '#1c3852');
      ctx.fillStyle = domeGrad;
      ctx.beginPath();
      ctx.arc(dCx, dCy, dR, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffd859';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dCx, dCy - dR);
      ctx.lineTo(dCx, dCy - dR - 10);
      ctx.stroke();
      ctx.fillStyle = '#ffd859';
      ctx.beginPath();
      ctx.arc(dCx, dCy - dR - 10, 3, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Classic pitched roof base
      ctx.fillStyle = plot.roofColor;
      ctx.fillRect(sx - 2, sy + 2, pw + 4, roofH + 2);
      ctx.fillStyle = plot.roofHighlight;
      ctx.fillRect(sx + 2, sy + 6, pw - 4, 10);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let ry = sy + 22; ry < sy + roofH; ry += 12) {
        ctx.fillRect(sx, ry, pw, 2);
      }
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx - 2, sy + 2, pw + 4, roofH + 2);
    }

    // Crisp Winter snow cap & frosted eaves on rooftops!
    if (isWinter) {
      ctx.fillStyle = 'rgba(232, 242, 255, 0.52)';
      ctx.fillRect(sx, sy + 3, pw, Math.round(roofH * 0.42));
      ctx.fillStyle = 'rgba(244, 250, 255, 0.85)';
      ctx.fillRect(sx - 1, sy + roofH - 3, pw + 2, 5);
    }

    // ---- ICONIC PER-BUILDING ROOFTOP & FACADE SIGNATURES ----
    if (bid === 'temple') {
      // Tall central belfry steeple + glowing rose window + golden sunburst/cross!
      const stW = 32;
      const stX = sx + pw / 2 - stW / 2;
      const stY = sy - 16;
      ctx.fillStyle = '#7c889e';
      ctx.fillRect(stX, stY + 14, stW, 24);
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 2;
      ctx.strokeRect(stX, stY + 14, stW, 24);
      // Steeple spire
      ctx.fillStyle = plot.roofHighlight;
      ctx.beginPath();
      ctx.moveTo(stX - 4, stY + 15);
      ctx.lineTo(sx + pw / 2, stY - 12);
      ctx.lineTo(stX + stW + 4, stY + 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Golden sunburst / cross finial
      ctx.fillStyle = '#ffd859';
      ctx.fillRect(sx + pw / 2 - 2, stY - 24, 4, 14);
      ctx.fillRect(sx + pw / 2 - 6, stY - 20, 12, 3);
      // Stained-glass rose window in belfry
      ctx.fillStyle = warmWindows ? '#ffe27a' : '#8ed6ff';
      ctx.beginPath();
      ctx.arc(sx + pw / 2, stY + 26, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#241a14';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (bid === 'blacksmith') {
      // Tall stone forge chimney + rising forge smoke + hanging anvil sign!
      const chX = sx + 14;
      const chY = sy - 10;
      ctx.fillStyle = '#4b4644';
      ctx.fillRect(chX, chY, 14, 24);
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(chX, chY, 14, 24);
      drawSmokePuffs(chX + 7, chY, plot.x + 1, '195, 198, 208');
      // Hanging iron anvil sign beside the door
      const signX = Math.min(sx + pw - 20, doorDrawX + doorW + 6);
      ctx.fillStyle = '#241a14';
      ctx.fillRect(signX, wallY + 4, 14, 2);
      ctx.fillStyle = '#333b48';
      ctx.fillRect(signX + 2, wallY + 8, 10, 4);
      ctx.fillRect(signX + 4, wallY + 12, 6, 4);
      ctx.fillRect(signX + 1, wallY + 15, 12, 3);
    } else if (bid === 'bakery') {
      // Rounded domed brick bread oven annex + cozy steam chimney + striped awning!
      const chX = sx + pw - 26;
      const chY = sy - 6;
      ctx.fillStyle = '#8a4a32';
      ctx.fillRect(chX, chY, 12, 18);
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(chX, chY, 12, 18);
      drawSmokePuffs(chX + 6, chY, plot.x + 3, '240, 232, 220');
      // Striped warm-ochre shop awning across eaves
      for (let ax = sx + 4; ax < sx + pw - 8; ax += 12) {
        ctx.fillStyle = ((ax - sx) / 12) % 2 === 0 ? '#d98a3b' : '#f4e8cf';
        ctx.fillRect(ax, wallY + 1, 12, 8);
      }
      // Glowing bread oven dome tucked on right side
      ctx.fillStyle = '#965136';
      ctx.beginPath();
      ctx.arc(sx + pw - 14, sy + ph - 10, 11, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#ffb84d';
      ctx.beginPath();
      ctx.arc(sx + pw - 14, sy + ph - 10, 5, Math.PI, 0);
      ctx.fill();
    } else if (bid === 'tavern') {
      // Hearth chimney puffing smoke + gently swaying hanging ale-mug signboard + oak barrels!
      const chX = sx + 16;
      const chY = sy - 8;
      ctx.fillStyle = '#5e5a57';
      ctx.fillRect(chX, chY, 12, 20);
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(chX, chY, 12, 20);
      drawSmokePuffs(chX + 6, chY, plot.x + 5, '225, 228, 238');
      // Swaying hanging signboard beside entrance
      const sway = Math.sin(now * 0.004 + plot.x) * 1.5;
      const sgX = Math.min(sx + pw - 22, doorDrawX + doorW + 5);
      ctx.fillStyle = '#241a14';
      ctx.fillRect(sgX - 2, wallY + 4, 18, 2);
      ctx.fillStyle = '#734a26';
      ctx.fillRect(sgX + sway, wallY + 7, 14, 13);
      ctx.strokeStyle = '#ffd859';
      ctx.lineWidth = 1;
      ctx.strokeRect(sgX + sway, wallY + 7, 14, 13);
      // Golden ale mug icon on sign
      ctx.fillStyle = '#ffd859';
      ctx.fillRect(sgX + 4 + sway, wallY + 10, 6, 7);
      ctx.fillStyle = '#fff9e6';
      ctx.fillRect(sgX + 3 + sway, wallY + 9, 8, 2);
    } else if (bid === 'stables') {
      // Hayloft dormer with golden straw + wooden corral hitching rail out front!
      const hlX = sx + pw / 2 - 14;
      const hlY = sy + Math.round(roofH * 0.36);
      ctx.fillStyle = '#241710';
      ctx.fillRect(hlX, hlY, 28, 18);
      ctx.fillStyle = '#e5bc4f';
      ctx.fillRect(hlX + 3, hlY + 7, 22, 9);
      ctx.fillStyle = '#c49831';
      ctx.fillRect(hlX + 6, hlY + 11, 16, 4);
      // Wooden hitching rail along lower-left wall
      ctx.fillStyle = '#6e4726';
      ctx.fillRect(sx + 6, sy + ph - 12, Math.max(20, doorDrawX - sx - 12), 3);
      ctx.fillRect(sx + 8, sy + ph - 15, 3, 12);
      ctx.fillRect(Math.max(sx + 20, doorDrawX - 10), sy + ph - 15, 3, 12);
    } else if (bid === 'market_hall') {
      // Striped merchant awnings + central bell cupola!
      for (let ax = sx + 4; ax < sx + pw - 8; ax += 14) {
        ctx.fillStyle = ((ax - sx) / 14) % 2 === 0 ? '#c93c3c' : '#f7edd4';
        ctx.fillRect(ax, wallY + 1, 14, 10);
      }
      // Peaked central roof cupola with brass market bell
      const cX = sx + pw / 2;
      ctx.fillStyle = '#5e4328';
      ctx.fillRect(cX - 12, sy - 6, 24, 14);
      ctx.fillStyle = '#ffd859';
      ctx.beginPath();
      ctx.arc(cX, sy + 2, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = plot.roofHighlight;
      ctx.beginPath();
      ctx.moveTo(cX - 16, sy - 5);
      ctx.lineTo(cX, sy - 18);
      ctx.lineTo(cX + 16, sy - 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (bid === 'outfitter') {
      // Frontier green-and-cream canvas awning + supply crates out front
      for (let ax = sx + 4; ax < sx + pw - 8; ax += 12) {
        ctx.fillStyle = ((ax - sx) / 12) % 2 === 0 ? '#3b6b45' : '#e6dec5';
        ctx.fillRect(ax, wallY + 1, 12, 8);
      }
      ctx.fillStyle = '#8c6137';
      ctx.fillRect(sx + 8, sy + ph - 13, 12, 10);
      ctx.strokeStyle = '#3d2817';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 8, sy + ph - 13, 12, 10);
    } else if (bid === 'apothecary') {
      // Hanging herb bundles under the eaves
      for (let hx = sx + 10; hx < sx + pw - 10; hx += 18) {
        ctx.fillStyle = '#477d42';
        ctx.fillRect(hx, wallY + 3, 5, 7);
        ctx.fillStyle = '#c475cf';
        ctx.fillRect(hx + 1, wallY + 8, 3, 3);
      }
    } else if (bid === 'carpenter') {
      // Stacked timber logs beside entrance
      for (let ly = 0; ly < 2; ly++) {
        for (let lx = 0; lx < 3; lx++) {
          ctx.fillStyle = '#9c6b3b';
          ctx.beginPath();
          ctx.arc(sx + 12 + lx * 7 + ly * 3, sy + ph - 6 - ly * 5, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#d4aa74';
          ctx.beginPath();
          ctx.arc(sx + 12 + lx * 7 + ly * 3, sy + ph - 6 - ly * 5, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (bid === 'mason') {
      // Wooden crane hoist boom + stacked cut ashlar stone blocks
      ctx.strokeStyle = '#6e4726';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx + pw - 14, sy + 14);
      ctx.lineTo(sx + pw + 8, sy - 6);
      ctx.stroke();
      ctx.strokeStyle = '#c9b48a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx + pw + 6, sy - 4);
      ctx.lineTo(sx + pw + 6, sy + 14);
      ctx.stroke();
      ctx.fillStyle = '#8b95a8';
      ctx.fillRect(sx + pw + 1, sy + 12, 10, 8);
      ctx.fillRect(sx + 8, sy + ph - 12, 14, 9);
      ctx.strokeStyle = '#363f4f';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 8, sy + ph - 12, 14, 9);
    } else if (bid === 'house' || bid.startsWith('cottage')) {
      // Cozy hearth chimney puffing light smoke
      const chX = sx + pw - 22;
      const chY = sy - 5;
      ctx.fillStyle = '#6e5246';
      ctx.fillRect(chX, chY, 10, 16);
      ctx.strokeStyle = '#141923';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(chX, chY, 10, 16);
      if (bid === 'house') {
        drawSmokePuffs(chX + 5, chY, plot.x + 7, '228, 234, 245');
      }
    }

    // Upgrade Banner / Trim for Lv 2+ buildings!
    if (bState.level >= 2) {
      const wave = Math.round(Math.sin(now * 0.005 + plot.x) * 1.5);
      ctx.fillStyle = bState.level >= 3 ? '#ffd859' : '#c73e3e';
      ctx.fillRect(sx + 8, sy + roofH - 4, 8, 16 + wave);
      ctx.fillRect(sx + pw - 16, sy + roofH - 4, 8, 16 - wave);
    }

    // Festival Eave Bunting, Doorway Wreath, Glowing Lanterns & Themed Doorstep Accents!
    if (festivalDecor) {
      // 1. Draped eave garland + colorful bunting flags along the front roofline
      ctx.save();
      ctx.strokeStyle = festivalDecor.garlandColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 4, wallY + 2);
      const buntingCount = Math.max(4, Math.floor((pw - 8) / 18));
      for (let bi = 1; bi <= buntingCount; bi++) {
        const bx = sx + 4 + ((pw - 8) * bi) / buntingCount;
        const midX = sx + 4 + ((pw - 8) * (bi - 0.5)) / buntingCount;
        ctx.quadraticCurveTo(midX, wallY + 7, bx, wallY + 2);
      }
      ctx.stroke();
      for (let bi = 0; bi < buntingCount; bi++) {
        const px = sx + 4 + ((pw - 8) * (bi + 0.5)) / buntingCount;
        const sway = Math.sin(now * 0.005 + plot.x + bi) * 1.5;
        ctx.fillStyle = festivalDecor.pennants[(bi + plot.x + plot.y) % festivalDecor.pennants.length];
        ctx.beginPath();
        ctx.moveTo(px - 5, wallY + 3);
        ctx.lineTo(px + 5, wallY + 3);
        ctx.lineTo(px + sway, wallY + 12);
        ctx.closePath();
        ctx.fill();
      }

      // 2. Festive Doorway Wreath / Emblem centered above the door
      const wreathY = wallY + 8;
      ctx.fillStyle = festivalDecor.garlandColor;
      ctx.beginPath();
      ctx.arc(doorCenterX, wreathY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = festivalDecor.pennants[0];
      ctx.fillRect(doorCenterX - 2, wreathY - 2, 4, 4);
      ctx.fillStyle = festivalDecor.pennants[1] ?? '#ffd859';
      ctx.fillRect(doorCenterX - 3, wreathY + 4, 6, 3);

      // 3. Twin Glowing Paper Lanterns flanking the doorway
      const lanternXs = [dSx + 5, dSx + TILE_PX - 11];
      for (const lx of lanternXs) {
        const ly = wallY + 10;
        ctx.fillStyle = '#241b16';
        ctx.fillRect(lx, ly - 1, 6, 2);
        ctx.fillStyle = festivalDecor.lanternColor;
        ctx.fillRect(lx, ly + 1, 6, 8);
        ctx.fillStyle = '#fff9de';
        ctx.fillRect(lx + 1.5, ly + 3, 3, 4);
      }
      if (tod === 'dusk' || tod === 'night' || tod === 'dawn') {
        lightPoints.push({
          x: doorCenterX,
          y: wallY + 16,
          r: 86 * flicker,
          rgb: festivalDecor.lanternRgb,
        });
      }

      // 4. Themed Doorstep Props (Pumpkins, Candles, Flowers, or Fire Bowls)
      const stepY = sy + ph - 9;
      if (festivalDecor.accentKind === 'pumpkins') {
        for (const px of [dSx + 4, dSx + TILE_PX - 12]) {
          ctx.fillStyle = '#e76f28';
          ctx.fillRect(px, stepY, 8, 7);
          ctx.fillStyle = '#ffbf47';
          ctx.fillRect(px + 2, stepY + 2, 2, 2);
          ctx.fillRect(px + 5, stepY + 2, 2, 2);
          ctx.fillStyle = '#3b7a3e';
          ctx.fillRect(px + 3, stepY - 2, 2, 2);
        }
      } else if (festivalDecor.accentKind === 'candles') {
        for (const cx of [dSx + 5, dSx + 10, dSx + TILE_PX - 12, dSx + TILE_PX - 7]) {
          ctx.fillStyle = '#f5ecd7';
          ctx.fillRect(cx, stepY + 1, 3, 6);
          ctx.fillStyle = '#ffd859';
          ctx.fillRect(cx, stepY - 2 + Math.round(Math.sin(now * 0.014 + cx) * 0.8), 3, 3);
        }
      } else if (festivalDecor.accentKind === 'flowers' || festivalDecor.accentKind === 'evergreen') {
        for (const fx of [dSx + 3, dSx + TILE_PX - 13]) {
          ctx.fillStyle = '#3a6b35';
          ctx.fillRect(fx, stepY + 1, 10, 6);
          ctx.fillStyle = festivalDecor.pennants[0];
          ctx.fillRect(fx + 1, stepY, 3, 3);
          ctx.fillStyle = festivalDecor.pennants[1] ?? '#ffd859';
          ctx.fillRect(fx + 6, stepY + 1, 3, 3);
        }
      } else if (festivalDecor.accentKind === 'bonfire') {
        for (const bx of [dSx + 4, dSx + TILE_PX - 12]) {
          ctx.fillStyle = '#4a3d35';
          ctx.fillRect(bx, stepY + 2, 8, 5);
          ctx.fillStyle = '#ff9f1c';
          ctx.fillRect(bx + 1, stepY - 2, 6, 4);
          ctx.fillStyle = '#fff3b0';
          ctx.fillRect(bx + 3, stepY - 3, 2, 3);
        }
      }
      ctx.restore();
    }

    // Hover or Selected highlight outline
    if (isHovered || isSelected) {
      ctx.strokeStyle = isSelected ? '#62e5ff' : '#ffd859';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(sx - 3, sy + 1, pw + 6, ph + 1);
    }

    // Nameplate + Level badge
    const lvTag = bState.maxLevel > 1 ? ` · Lv${bState.level}` : '';
    const projTag = bState.construction ? ' ⚒' : '';
    this.drawLabelPill(
      ctx,
      sx + pw / 2,
      sy + 14,
      `${bState.name || plot.shortLabel}${lvTag}${projTag}`,
      isHovered || isSelected
    );
  }

  private drawTownProp(
    ctx: CanvasRenderingContext2D,
    prop: TownProp,
    camX: number,
    camY: number,
    now: number,
    hoverTile: { x: number; y: number } | null,
    actionableQuests: number,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>,
    flicker: number,
    festivalDecor: FestivalDecorMeta | null = null
  ): void {
    const ts = getTownSprites();
    const sx = prop.x * TILE_PX - camX;
    const sy = prop.y * TILE_PX - camY;
    const hovered = hoverTile?.x === prop.x && hoverTile?.y === prop.y;

    switch (prop.kind) {
      case 'lantern':
        ctx.drawImage(ts.lantern_post, 0, 0, 16, 16, sx + 4, sy - 2, TILE_PX - 8, TILE_PX);
        if (festivalDecor) {
          // Festive ribbon wrap + twin colored hanging festival lanterns on every streetlamp!
          ctx.fillStyle = festivalDecor.pennants[0];
          ctx.fillRect(sx + TILE_PX / 2 - 2, sy + 20, 4, 3);
          ctx.fillStyle = festivalDecor.pennants[1] ?? '#ffd859';
          ctx.fillRect(sx + TILE_PX / 2 - 2, sy + 27, 4, 3);
          ctx.fillStyle = festivalDecor.lanternColor;
          ctx.fillRect(sx + 8, sy + 12, 6, 8);
          ctx.fillRect(sx + TILE_PX - 14, sy + 12, 6, 8);
          ctx.fillStyle = '#fff9de';
          ctx.fillRect(sx + 10, sy + 14, 2, 4);
          ctx.fillRect(sx + TILE_PX - 12, sy + 14, 2, 4);
        }
        lightPoints.push({
          x: sx + TILE_PX / 2,
          y: sy + 14,
          r: (festivalDecor ? 145 : 120) * flicker,
          rgb: festivalDecor ? festivalDecor.lanternRgb : '255, 188, 86',
        });
        break;
      case 'well':
        ctx.fillStyle = '#3b4454';
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2 + 2, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1b476e';
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2 + 2, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#6e4729';
        ctx.fillRect(sx + 9, sy + 6, 4, 20);
        ctx.fillRect(sx + TILE_PX - 13, sy + 6, 4, 20);
        ctx.fillStyle = '#8f5a32';
        ctx.fillRect(sx + 6, sy + 4, TILE_PX - 12, 8);
        if (festivalDecor) {
          for (let bi = 0; bi < 4; bi++) {
            ctx.fillStyle = festivalDecor.pennants[bi % festivalDecor.pennants.length];
            ctx.fillRect(sx + 8 + bi * 8, sy + 12, 6, 5);
          }
        }
        break;
      case 'fountain': {
        ctx.fillStyle = '#5f6b7d';
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2 + 2, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2c76ad';
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2 + 2, 13, 0, Math.PI * 2);
        ctx.fill();
        const jet = 3 + Math.round(Math.sin(now * 0.01) * 2);
        ctx.fillStyle = festivalDecor ? festivalDecor.lanternColor : '#9fe6ff';
        ctx.fillRect(sx + TILE_PX / 2 - 2, sy + TILE_PX / 2 - 8 - jet, 4, 10 + jet);
        if (festivalDecor) {
          // Ring the town fountain rim with glowing candles, floating petals, pumpkins, or festive lanterns!
          for (let k = 0; k < 6; k++) {
            const ang = (k / 6) * Math.PI * 2 + now * 0.0005;
            const fx = sx + TILE_PX / 2 + Math.cos(ang) * 16;
            const fy = sy + TILE_PX / 2 + 2 + Math.sin(ang) * 16;
            ctx.fillStyle = festivalDecor.pennants[k % festivalDecor.pennants.length];
            ctx.fillRect(Math.round(fx) - 2, Math.round(fy) - 2, 5, 5);
            if (festivalDecor.accentKind === 'candles' || festivalDecor.accentKind === 'bonfire' || festivalDecor.accentKind === 'sparks') {
              ctx.fillStyle = '#fff9de';
              ctx.fillRect(Math.round(fx) - 1, Math.round(fy) - 4, 2, 3);
            }
          }
          lightPoints.push({
            x: sx + TILE_PX / 2,
            y: sy + TILE_PX / 2,
            r: 110 * flicker,
            rgb: festivalDecor.lanternRgb,
          });
        }
        break;
      }
      case 'notice_board':
        ctx.drawImage(ts.notice_board, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        if (actionableQuests > 0) {
          const bounce = Math.round(Math.sin(now * 0.007) * 2);
          this.drawLabelPill(
            ctx,
            sx + TILE_PX / 2,
            sy - 6 + bounce,
            `! ${actionableQuests} QUEST${actionableQuests > 1 ? 'S' : ''}`,
            hovered,
            '#ffd859'
          );
        } else if (hovered) {
          this.drawLabelPill(ctx, sx + TILE_PX / 2, sy - 6, prop.label ?? 'Quest Board', true);
        }
        break;
      case 'signpost':
        ctx.drawImage(ts.road_signpost, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        if (hovered) {
          this.drawLabelPill(ctx, sx + TILE_PX / 2, sy - 6, prop.label ?? 'World Map', true);
        }
        break;
      case 'barrel':
      case 'crate_stack':
        ctx.drawImage(ts.barrel_stack, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        break;
      case 'weapon_rack':
        ctx.drawImage(ts.weapon_rack, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        break;
      case 'herb_garden':
        ctx.drawImage(ts.herb_garden, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        break;
      case 'gravestone':
        ctx.drawImage(ts.gravestone, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        break;
      case 'market_stall':
        ctx.fillStyle = '#5c3c22';
        ctx.fillRect(sx + 4, sy + 24, TILE_PX - 8, 18);
        for (let stripe = 0; stripe < 4; stripe++) {
          ctx.fillStyle = festivalDecor
            ? festivalDecor.pennants[stripe % Math.min(2, festivalDecor.pennants.length)]
            : stripe % 2 === 0
              ? '#b83535'
              : '#f0d8a8';
          ctx.fillRect(sx + 4 + stripe * 10, sy + 8, 10, 18);
        }
        ctx.strokeStyle = '#181412';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 4, sy + 8, TILE_PX - 8, 18);
        if (festivalDecor) {
          ctx.fillStyle = festivalDecor.lanternColor;
          ctx.fillRect(sx + TILE_PX / 2 - 3, sy + 24, 6, 7);
          ctx.fillStyle = '#fff9de';
          ctx.fillRect(sx + TILE_PX / 2 - 1, sy + 26, 2, 3);
          lightPoints.push({
            x: sx + TILE_PX / 2,
            y: sy + 26,
            r: 72 * flicker,
            rgb: festivalDecor.lanternRgb,
          });
        }
        break;
      case 'festival_banner': {
        const sway = Math.round(Math.sin(now * 0.006 + prop.x) * 2);
        ctx.fillStyle = '#6e4729';
        ctx.fillRect(sx + TILE_PX / 2 - 2, sy + 4, 4, TILE_PX - 8);
        ctx.fillStyle = festivalDecor ? festivalDecor.pennants[0] : '#d4423b';
        ctx.fillRect(sx + TILE_PX / 2 + 2, sy + 6, 16, 10 + sway);
        ctx.fillStyle = festivalDecor ? (festivalDecor.pennants[1] ?? '#ffd859') : '#ffd859';
        ctx.fillRect(sx + TILE_PX / 2 + 2, sy + 10, 16, 3);
        break;
      }
      case 'ship_prow':
        ctx.fillStyle = '#59371e';
        ctx.fillRect(sx + 2, sy + 8, TILE_PX - 4, TILE_PX - 12);
        ctx.fillStyle = '#875732';
        ctx.fillRect(sx + 6, sy + 12, TILE_PX - 12, TILE_PX - 20);
        ctx.fillStyle = '#e8dec5';
        ctx.fillRect(sx + 14, sy + 4, 20, 14);
        break;
    }
  }

  private renderTownLighting(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    tod: TimeOfDay,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>
  ): void {
    const lctx = this.lightCtx;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, viewW, viewH);

    // Subtle day/night wash — Day stays bright & crisp; Dusk/Night glow warmly around lamps!
    const ambientAlpha =
      tod === 'day' ? 0.0 : tod === 'dawn' ? 0.16 : tod === 'dusk' ? 0.36 : 0.62;
    const ambientColor =
      tod === 'dawn'
        ? `rgba(38, 36, 68, ${ambientAlpha})`
        : tod === 'dusk'
          ? `rgba(26, 20, 44, ${ambientAlpha})`
          : `rgba(8, 12, 26, ${ambientAlpha})`;

    if (ambientAlpha > 0) {
      lctx.fillStyle = ambientColor;
      lctx.fillRect(0, 0, viewW, viewH);

      lctx.globalCompositeOperation = 'destination-out';
      for (const pt of lightPoints) {
        const grad = lctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, pt.r);
        grad.addColorStop(0, 'rgba(0,0,0,0.92)');
        grad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = grad;
        lctx.beginPath();
        lctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        lctx.fill();
      }
      ctx.drawImage(this.lightCanvas, 0, 0);
    }

    // Additive warm lantern halos at dusk & night
    if (tod === 'dusk' || tod === 'night') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowAlpha = tod === 'night' ? 0.24 : 0.14;
      for (const pt of lightPoints) {
        const grad = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, pt.r * 0.85);
        grad.addColorStop(0, `rgba(${pt.rgb}, ${glowAlpha})`);
        grad.addColorStop(1, `rgba(${pt.rgb}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderTownMinimap(
    ctx: CanvasRenderingContext2D,
    layout: TownMapLayout,
    town: TownState,
    controller: GameController,
    viewW: number
  ): void {
    const maxW = viewW <= 640 ? 124 : 210;
    const maxH = viewW <= 640 ? 96 : 162;
    const scale = Math.max(1, Math.min(viewW <= 640 ? 3 : 5, Math.min(maxW / layout.width, maxH / layout.height)));
    const mmW = Math.round(layout.width * scale);
    const mmH = Math.round(layout.height * scale);
    const ox = viewW - mmW - 14;
    const oy = 42;
    const isMeso = layout.theme === 'mesopotamian';

    const cacheKey = `${town.id}:${mmW}x${mmH}:${Object.values(town.buildings).map((b) => b.level).join('')}`;
    if (!this.minimapCacheCanvas || this.minimapCacheKey !== cacheKey) {
      const c = document.createElement('canvas');
      c.width = mmW;
      c.height = mmH;
      const mctx = c.getContext('2d')!;
      for (let y = 0; y < layout.height; y++) {
        for (let x = 0; x < layout.width; x++) {
          const t = layout.tiles[y][x];
          if (isMeso) {
            mctx.fillStyle =
              t === 'water'
                ? '#1f5f8c'
                : t === 'wall_stone' || t === 'fence'
                  ? '#5c4228'
                  : t === 'tree' || t === 'garden'
                    ? '#43733e'
                    : t === 'cobble' || t === 'bridge'
                      ? '#cbb07c'
                      : t === 'planks'
                        ? '#7a5230'
                        : t === 'dirt_road'
                          ? '#a8814d'
                          : '#b8945c';
          } else {
            mctx.fillStyle =
              t === 'water'
                ? '#245d8c'
                : t === 'wall_stone' || t === 'fence' || t === 'tree'
                  ? '#242b38'
                  : t === 'cobble' || t === 'planks' || t === 'bridge'
                    ? '#566278'
                    : t === 'dirt_road'
                      ? '#735b43'
                      : '#27453a';
          }
          mctx.fillRect(x * scale, y * scale, Math.ceil(scale), Math.ceil(scale));
        }
      }
      for (const f of layout.fieldZones ?? []) {
        mctx.fillStyle = '#6c8544';
        mctx.fillRect(f.x * scale, f.y * scale, Math.max(1, f.w * scale), Math.max(1, f.h * scale));
      }
      for (const b of layout.scenicBuildings ?? []) {
        mctx.fillStyle = b.abandoned ? 'rgba(122, 114, 106, 0.72)' : b.roofColor;
        mctx.fillRect(b.x * scale, b.y * scale, Math.max(1.5, b.w * scale), Math.max(1.5, b.h * scale));
      }
      for (const mon of layout.monuments ?? []) {
        mctx.fillStyle =
          mon.kind === 'ziggurat'
            ? '#337ab7'
            : mon.kind === 'palace_citadel'
              ? '#e0b85c'
              : mon.kind === 'battle_hall'
                ? '#b85335'
                : '#ffd859';
        mctx.fillRect(mon.x * scale, mon.y * scale, Math.max(2, mon.w * scale), Math.max(2, mon.h * scale));
      }
      for (const t of layout.bazaarTents ?? []) {
        mctx.fillStyle = t.color;
        mctx.fillRect(t.x * scale, t.y * scale, Math.max(1.5, t.w * scale), Math.max(1.5, t.h * scale));
      }
      for (const b of layout.buildings) {
        const bs = town.buildings[b.buildingId];
        mctx.fillStyle =
          bs && bs.level > 0
            ? b.buildingId === 'mage_tower'
              ? '#b784ff'
              : b.buildingId === 'graveyard'
                ? '#7e8fa6'
                : '#ffd859'
            : 'rgba(180, 152, 92, 0.45)';
        if (b.buildingId === 'mage_tower') {
          const r = Math.max(2, Math.min(b.w, b.h) * scale * 0.45);
          mctx.beginPath();
          mctx.arc((b.x + b.w / 2) * scale, (b.y + b.h / 2) * scale, r, 0, Math.PI * 2);
          mctx.fill();
        } else {
          mctx.fillRect(b.x * scale, b.y * scale, Math.max(2, b.w * scale), Math.max(2, b.h * scale));
        }
      }
      for (const g of layout.gateTiles) {
        mctx.fillStyle = '#ffd859';
        mctx.fillRect(g.x * scale, g.y * scale, Math.max(2, scale), Math.max(2, scale));
      }
      this.minimapCacheCanvas = c;
      this.minimapCacheKey = cacheKey;
    }

    ctx.fillStyle = 'rgba(8, 12, 20, 0.84)';
    ctx.fillRect(ox - 4, oy - 4, mmW + 8, mmH + 8);
    ctx.strokeStyle = 'rgba(218, 180, 96, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox - 4, oy - 4, mmW + 8, mmH + 8);
    ctx.drawImage(this.minimapCacheCanvas, ox, oy);

    for (const sn of getActiveTownStreetNpcs(layout, town, controller.state.world.flags)) {
      ctx.fillStyle = '#62e5ff';
      ctx.fillRect(ox + sn.x * scale, oy + sn.y * scale, Math.max(2, scale), Math.max(2, scale));
    }

    const leader = controller.getLeader();
    if (leader) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox + leader.x * scale - 2, oy + leader.y * scale - 2, Math.max(4, scale + 2), Math.max(4, scale + 2));
      ctx.strokeStyle = '#ff5b5b';
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + leader.x * scale - 2, oy + leader.y * scale - 2, Math.max(4, scale + 2), Math.max(4, scale + 2));
    }
  }

  private drawMesopotamianTile(
    ctx: CanvasRenderingContext2D,
    tile: TownMapLayout['tiles'][number][number],
    sx: number,
    sy: number,
    gx: number,
    gy: number,
    hash: number,
    now: number
  ): void {
    if (tile === 'water') {
      ctx.fillStyle = '#184b6e';
      ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
      const wave = Math.sin(now * 0.0028 + gx * 0.7 + gy * 0.55);
      ctx.fillStyle = wave > 0.15 ? '#266d99' : '#1e5b82';
      ctx.fillRect(sx + 4, sy + 10 + Math.round(wave * 3), 20, 4);
      ctx.fillRect(sx + 22, sy + 30 - Math.round(wave * 3), 18, 4);
      ctx.fillStyle = 'rgba(245, 224, 166, 0.22)';
      ctx.fillRect(sx + 9, sy + 11 + Math.round(wave * 3), 8, 2);
      return;
    }

    if (tile === 'bridge') {
      ctx.fillStyle = '#cbb082';
      ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
      ctx.fillStyle = '#dec699';
      ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
      ctx.strokeStyle = 'rgba(92, 66, 38, 0.42)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 1, sy + 1, TILE_PX - 2, TILE_PX / 2 - 1);
      ctx.strokeRect(sx + 1, sy + TILE_PX / 2, TILE_PX - 2, TILE_PX / 2 - 1);
      return;
    }

    if (tile === 'planks') {
      ctx.fillStyle = '#184b6e';
      ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
      ctx.fillStyle = '#6e4929';
      ctx.fillRect(sx + 1, sy + 1, TILE_PX - 2, TILE_PX - 2);
      ctx.fillStyle = '#8a5d36';
      for (let r = 0; r < 4; r++) {
        ctx.fillRect(sx + 2, sy + r * 12 + 2, TILE_PX - 4, 8);
      }
      ctx.fillStyle = '#382210';
      ctx.fillRect(sx + 3, sy + 3, 5, 5);
      ctx.fillRect(sx + TILE_PX - 8, sy + TILE_PX - 8, 5, 5);
      return;
    }

    if (tile === 'wall_stone' || tile === 'fence') {
      ctx.fillStyle = '#c49d64';
      ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
      ctx.fillStyle = 'rgba(34, 20, 8, 0.36)';
      ctx.fillRect(sx + 8, sy + 10, TILE_PX, TILE_PX);
      ctx.fillStyle = '#8c663a';
      ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
      ctx.fillStyle = '#b58c56';
      ctx.fillRect(sx, sy, TILE_PX, TILE_PX - 12);
      ctx.fillStyle = '#d4ae74';
      ctx.fillRect(sx + 2, sy + 2, 12, 8);
      ctx.fillRect(sx + 18, sy + 2, 12, 8);
      ctx.fillRect(sx + 34, sy + 2, 12, 8);
      ctx.fillStyle = '#5c3f20';
      ctx.fillRect(sx, sy + TILE_PX - 12, TILE_PX, 3);
      return;
    }

    if (tile === 'cobble') {
      ctx.fillStyle = hash % 3 === 0 ? '#d9bf8e' : '#cfb380';
      ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
      ctx.strokeStyle = 'rgba(116, 84, 48, 0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + 0.5, sy + 0.5, TILE_PX / 2 - 1, TILE_PX / 2 - 1);
      ctx.strokeRect(sx + TILE_PX / 2 + 0.5, sy + 0.5, TILE_PX / 2 - 1, TILE_PX / 2 - 1);
      ctx.strokeRect(sx + 0.5, sy + TILE_PX / 2 + 0.5, TILE_PX / 2 - 1, TILE_PX / 2 - 1);
      ctx.strokeRect(sx + TILE_PX / 2 + 0.5, sy + TILE_PX / 2 + 0.5, TILE_PX / 2 - 1, TILE_PX / 2 - 1);
      return;
    }

    if (tile === 'dirt_road') {
      ctx.fillStyle = hash % 2 === 0 ? '#bd945b' : '#b58b52';
      ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
      ctx.fillStyle = 'rgba(242, 212, 152, 0.24)';
      ctx.fillRect(sx + ((hash * 5) % 28), sy + ((hash * 7) % 30), 12, 3);
      ctx.fillStyle = 'rgba(112, 74, 34, 0.16)';
      ctx.fillRect(sx + ((hash * 9) % 30), sy + ((hash * 3) % 32), 9, 2);
      return;
    }

    ctx.fillStyle = hash % 2 === 0 ? '#cca76e' : '#c49d64';
    ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
    ctx.fillStyle = 'rgba(245, 220, 166, 0.25)';
    ctx.fillRect(sx + ((hash * 7) % 30), sy + ((hash * 5) % 34), 10, 2);

    if (tile === 'garden') {
      ctx.fillStyle = '#3f7339';
      ctx.fillRect(sx + 3, sy + 3, TILE_PX - 6, TILE_PX - 6);
      ctx.fillStyle = '#5b964c';
      ctx.fillRect(sx + 7, sy + 7, TILE_PX - 14, TILE_PX - 14);
      ctx.fillStyle = '#2d8ba6';
      ctx.fillRect(sx + TILE_PX / 2 - 2, sy + 3, 4, TILE_PX - 6);
      ctx.strokeStyle = '#d4b783';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 3, sy + 3, TILE_PX - 6, TILE_PX - 6);
    } else if (tile === 'tree') {
      const sway = Math.sin(now * 0.002 + gx * 0.9 + gy * 0.7) * 2;
      ctx.fillStyle = 'rgba(42, 26, 10, 0.34)';
      ctx.beginPath();
      ctx.ellipse(sx + TILE_PX / 2 + 8, sy + TILE_PX - 8, 16, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#6e4926';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(sx + TILE_PX / 2 - 1, sy + TILE_PX - 6);
      ctx.quadraticCurveTo(sx + TILE_PX / 2 - 4, sy + TILE_PX / 2, sx + TILE_PX / 2 + sway, sy + 14);
      ctx.stroke();
      ctx.fillStyle = '#d98f2b';
      ctx.fillRect(sx + TILE_PX / 2 - 3 + sway, sy + 16, 6, 5);
      const fronds = [[-18, -6], [-14, 7], [0, -13], [15, -7], [18, 6], [4, 11]];
      for (const [fx, fy] of fronds) {
        ctx.strokeStyle = '#2f6e33';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(sx + TILE_PX / 2 + sway, sy + 14);
        ctx.quadraticCurveTo(sx + TILE_PX / 2 + sway + fx * 0.6, sy + 10 + fy * 0.4, sx + TILE_PX / 2 + sway + fx, sy + 15 + fy);
        ctx.stroke();
        ctx.strokeStyle = '#5da34c';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }

  private drawFieldZones(
    ctx: CanvasRenderingContext2D,
    layout: TownMapLayout,
    camX: number,
    camY: number,
    viewW: number,
    viewH: number
  ): void {
    ctx.save();
    for (const f of layout.fieldZones ?? []) {
      const fx = f.x * TILE_PX - camX;
      const fy = f.y * TILE_PX - camY;
      const fw = f.w * TILE_PX;
      const fh = f.h * TILE_PX;
      if (fx + fw < -16 || fx > viewW + 16 || fy + fh < -16 || fy > viewH + 16) continue;
      ctx.fillStyle = '#8b9948';
      ctx.fillRect(fx + 2, fy + 2, fw - 4, fh - 4);
      ctx.strokeStyle = '#5e6b2c';
      ctx.lineWidth = 2;
      const step = 10;
      ctx.beginPath();
      if (f.orientation === 'h') {
        for (let y = fy + 6; y < fy + fh - 4; y += step) {
          ctx.moveTo(fx + 4, y);
          ctx.lineTo(fx + fw - 4, y);
        }
      } else {
        for (let x = fx + 6; x < fx + fw - 4; x += step) {
          ctx.moveTo(x, fy + 4);
          ctx.lineTo(x, fy + fh - 4);
        }
      }
      ctx.stroke();
      // Narrow canal border around each plot
      ctx.strokeStyle = '#5c4628';
      ctx.lineWidth = 2;
      ctx.strokeRect(fx + 2, fy + 2, fw - 4, fh - 4);
    }
    ctx.restore();
  }

  private drawWallTower(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    tod: TimeOfDay,
    now: number,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>,
    flicker: number
  ): void {
    const sz = TILE_PX * 2;
    ctx.save();
    // Heavy cast shadow
    ctx.fillStyle = 'rgba(26, 14, 6, 0.42)';
    ctx.fillRect(sx + 10, sy + 12, sz, sz);
    // Mudbrick bastion body
    ctx.fillStyle = '#855f34';
    ctx.fillRect(sx - 4, sy - 4, sz + 8, sz + 8);
    ctx.fillStyle = '#ba925c';
    ctx.fillRect(sx, sy, sz, sz - 10);
    // Inner watch deck
    ctx.fillStyle = '#997343';
    ctx.fillRect(sx + 10, sy + 10, sz - 20, sz - 26);
    // Corner crenellations
    ctx.fillStyle = '#dec087';
    for (const [bx, by] of [
      [0, 0],
      [sz - 12, 0],
      [0, sz - 18],
      [sz - 12, sz - 18],
    ]) {
      ctx.fillRect(sx + bx, sy + by, 12, 10);
    }
    // Blazing bronze tower brazier
    const cx = sx + sz / 2;
    const cy = sy + sz / 2 - 4;
    ctx.fillStyle = '#4a3018';
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    const flame = 5 + Math.sin(now * 0.015 + sx) * 1.5;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.arc(cx, cy - 1, flame, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath();
    ctx.arc(cx, cy - 2, flame * 0.48, 0, Math.PI * 2);
    ctx.fill();
    if (tod === 'dusk' || tod === 'night' || tod === 'dawn') {
      lightPoints.push({ x: cx, y: cy, r: 150 * flicker, rgb: '255, 186, 84' });
    }
    ctx.restore();
  }

  private drawMesopotamianBuilding(
    ctx: CanvasRenderingContext2D,
    plot: TownBuildingPlot,
    bState: TownState['buildings'][BuildingId],
    camX: number,
    camY: number,
    _now: number,
    tod: TimeOfDay,
    isHovered: boolean,
    isSelected: boolean,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>,
    flicker: number,
    isScenic: boolean
  ): void {
    const sx = plot.x * TILE_PX - camX;
    const sy = plot.y * TILE_PX - camY;
    const pw = plot.w * TILE_PX;
    const ph = plot.h * TILE_PX;
    const dSx = plot.doorX * TILE_PX - camX;
    const dSy = plot.doorY * TILE_PX - camY;
    const hash = Math.abs((plot.x * 37 + plot.y * 53) % 17);

    if (!isScenic) {
      ctx.fillStyle = isHovered || isSelected ? 'rgba(255, 218, 108, 0.36)' : 'rgba(255, 206, 118, 0.16)';
      ctx.fillRect(dSx + 6, dSy + 4, TILE_PX - 12, TILE_PX - 10);
      ctx.strokeStyle = isHovered || isSelected ? '#ffd859' : 'rgba(255, 214, 128, 0.5)';
      ctx.lineWidth = isHovered || isSelected ? 2 : 1;
      ctx.strokeRect(dSx + 6, dSy + 4, TILE_PX - 12, TILE_PX - 10);
    }

    ctx.save();
    const shadowOffX = isScenic ? 10 : 13;
    const shadowOffY = isScenic ? 12 : 15;
    ctx.fillStyle = 'rgba(24, 14, 6, 0.38)';
    ctx.beginPath();
    ctx.moveTo(sx + pw, sy + 4);
    ctx.lineTo(sx + pw + shadowOffX, sy + shadowOffY);
    ctx.lineTo(sx + pw + shadowOffX, sy + ph + shadowOffY);
    ctx.lineTo(sx + shadowOffX, sy + ph + shadowOffY);
    ctx.lineTo(sx + 4, sy + ph);
    ctx.closePath();
    ctx.fill();

    const wallH = Math.max(22, Math.min(34, Math.round(ph * 0.34)));
    const wallY = sy + ph - wallH;
    ctx.fillStyle = plot.roofColor;
    ctx.fillRect(sx, sy, pw, ph);
    ctx.fillStyle = 'rgba(42, 24, 10, 0.28)';
    ctx.fillRect(sx, wallY, pw, wallH);
    ctx.fillStyle = 'rgba(30, 16, 6, 0.16)';
    for (let cy = wallY + 7; cy < sy + ph - 3; cy += 7) {
      ctx.fillRect(sx + 2, cy, pw - 4, 1);
    }

    const roofH = ph - wallH;
    ctx.fillStyle = plot.roofHighlight;
    ctx.fillRect(sx, sy, pw, roofH);
    const pad = Math.min(10, Math.round(Math.min(pw, roofH) * 0.18));
    if (pw - pad * 2 > 16 && roofH - pad * 2 > 10) {
      ctx.fillStyle = plot.roofColor;
      ctx.fillRect(sx + pad, sy + pad, pw - pad * 2, roofH - pad * 2);
      ctx.strokeStyle = 'rgba(36, 20, 8, 0.32)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(sx + pad, sy + pad, pw - pad * 2, roofH - pad * 2);
      if (!isScenic || hash % 3 === 0) {
        ctx.fillStyle = hash % 2 === 0 ? '#a83828' : '#2c6d82';
        ctx.fillRect(sx + pad + 4, sy + pad + 3, Math.min(28, pw - pad * 2 - 8), Math.min(14, roofH - pad * 2 - 6));
        ctx.fillStyle = 'rgba(255, 232, 180, 0.45)';
        ctx.fillRect(sx + pad + 4, sy + pad + 7, Math.min(28, pw - pad * 2 - 8), 3);
      } else if (hash % 3 === 1) {
        ctx.fillStyle = '#c46c3b';
        ctx.beginPath();
        ctx.arc(sx + pad + 8, sy + pad + 8, 4, 0, Math.PI * 2);
        ctx.arc(sx + pad + 17, sy + pad + 9, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (!isScenic) {
      ctx.fillStyle = plot.wallStyle === 'shrine' ? '#2c7ba8' : '#d9a441';
      ctx.fillRect(sx, wallY - 3, pw, 4);
    }

    const doorCx = Math.max(sx + 14, Math.min(sx + pw - 14, dSx + TILE_PX / 2));
    const isLit = tod === 'dusk' || tod === 'night' || tod === 'dawn';
    ctx.fillStyle = isLit && !isScenic ? '#f5b349' : '#291a0d';
    ctx.beginPath();
    ctx.arc(doorCx, sy + ph - 12, 8, Math.PI, 0);
    ctx.lineTo(doorCx + 8, sy + ph - 1);
    ctx.lineTo(doorCx - 8, sy + ph - 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e0c084';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    for (let wx = sx + 16; wx <= sx + pw - 18; wx += 34) {
      if (Math.abs(wx - doorCx) < 18) continue;
      ctx.fillStyle = isLit && (hash % 2 === 0 || !isScenic) ? '#ffbe55' : '#332214';
      ctx.fillRect(wx - 4, wallY + 7, 8, 9);
      ctx.strokeStyle = '#5c3c1e';
      ctx.lineWidth = 1;
      ctx.strokeRect(wx - 4, wallY + 7, 8, 9);
    }

    if (isLit && (!isScenic || hash % 4 === 0)) {
      lightPoints.push({ x: doorCx, y: sy + ph - 4, r: (isScenic ? 68 : 112) * flicker, rgb: '255, 192, 96' });
    }

    ctx.strokeStyle = isHovered || isSelected ? '#ffd859' : 'rgba(54, 34, 16, 0.65)';
    ctx.lineWidth = isHovered || isSelected ? 2.5 : 1.2;
    ctx.strokeRect(sx + 0.5, sy + 0.5, pw - 1, ph - 1);
    ctx.restore();

    if (!isScenic || (isHovered && plot.shortLabel)) {
      this.drawLabelPill(ctx, sx + pw / 2, sy + 14, bState.name || plot.shortLabel, isHovered || isSelected);
    }
  }

  private drawTownMonument(
    ctx: CanvasRenderingContext2D,
    mon: TownMonument,
    sx: number,
    sy: number,
    mw: number,
    mh: number,
    tod: TimeOfDay,
    now: number,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>,
    flicker: number
  ): void {
    ctx.save();
    const isLit = tod === 'dusk' || tod === 'night' || tod === 'dawn';

    if (mon.kind === 'ziggurat') {
      ctx.fillStyle = 'rgba(20, 12, 4, 0.45)';
      ctx.fillRect(sx + 18, sy + 20, mw, mh);
      const tiers = [
        { inset: 0, fill: '#b88f54', rim: '#dec085', trim: '#25608a' },
        { inset: Math.round(TILE_PX * 1.3), fill: '#c79f62', rim: '#ead099', trim: '#2b73a6' },
        { inset: Math.round(TILE_PX * 2.5), fill: '#d6b072', rim: '#f5dfaa', trim: '#3288c4' },
        { inset: Math.round(TILE_PX * 3.6), fill: '#225e8c', rim: '#ffd859', trim: '#ffd859' },
      ];
      for (const tier of tiers) {
        const tx = sx + tier.inset;
        const ty = sy + tier.inset;
        const tw = mw - tier.inset * 2;
        const th = mh - tier.inset * 2;
        if (tw <= 16 || th <= 16) continue;
        ctx.fillStyle = 'rgba(22, 12, 4, 0.34)';
        ctx.fillRect(tx + 10, ty + 12, tw, th);
        ctx.fillStyle = tier.fill;
        ctx.fillRect(tx, ty, tw, th);
        ctx.strokeStyle = tier.trim;
        ctx.lineWidth = 4;
        ctx.strokeRect(tx + 2, ty + 2, tw - 4, th - 4);
        ctx.strokeStyle = tier.rim;
        ctx.lineWidth = 2;
        ctx.strokeRect(tx + 6, ty + 6, tw - 12, th - 12);
      }
      const stairW = Math.round(TILE_PX * 2.4);
      const cx = sx + mw / 2;
      const cy = sy + mh / 2;
      const drawStairs = (x: number, y: number, w: number, h: number, vertical: boolean) => {
        ctx.fillStyle = '#e2c994';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#25608a';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, w, h);
        ctx.fillStyle = 'rgba(84, 58, 28, 0.45)';
        if (vertical) {
          for (let ry = y + 8; ry < y + h - 4; ry += 10) ctx.fillRect(x + 4, ry, w - 8, 3);
        } else {
          for (let rx = x + 8; rx < x + w - 4; rx += 10) ctx.fillRect(rx, y + 4, 3, h - 8);
        }
      };
      const stairLen = Math.round(TILE_PX * 3.8);
      drawStairs(cx - stairW / 2, sy - TILE_PX * 0.7, stairW, stairLen, true);
      drawStairs(cx - stairW / 2, sy + mh - stairLen + TILE_PX * 0.7, stairW, stairLen, true);
      drawStairs(sx - TILE_PX * 0.7, cy - stairW / 2, stairLen, stairW, false);
      drawStairs(sx + mw - stairLen + TILE_PX * 0.7, cy - stairW / 2, stairLen, stairW, false);

      const sunPulse = 0.85 + 0.15 * Math.sin(now * 0.004);
      ctx.fillStyle = '#ffd859';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.round(TILE_PX * 0.85 * sunPulse), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff3b8';
      ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + now * 0.0004;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * TILE_PX * 0.95, cy + Math.sin(a) * TILE_PX * 0.95);
        ctx.lineTo(cx + Math.cos(a) * TILE_PX * 1.45, cy + Math.sin(a) * TILE_PX * 1.45);
        ctx.stroke();
      }
      for (const [bx, by] of [[cx - TILE_PX * 2.2, cy - TILE_PX * 2.2], [cx + TILE_PX * 2.2, cy - TILE_PX * 2.2], [cx - TILE_PX * 2.2, cy + TILE_PX * 2.2], [cx + TILE_PX * 2.2, cy + TILE_PX * 2.2]]) {
        ctx.fillStyle = '#ff9d2e';
        ctx.beginPath();
        ctx.arc(bx, by, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff6c2';
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
        if (isLit) lightPoints.push({ x: bx, y: by, r: 190 * flicker, rgb: '255, 206, 98' });
      }
      this.drawLabelPill(ctx, cx, sy + 20, `☀ ${mon.label}`, false, '#ffd859');
    } else if (mon.kind === 'palace_citadel') {
      ctx.fillStyle = 'rgba(20, 12, 4, 0.42)';
      ctx.fillRect(sx + 16, sy + 18, mw, mh);
      ctx.fillStyle = '#d1ae73';
      ctx.fillRect(sx, sy, mw, mh);
      ctx.fillStyle = '#e4c995';
      ctx.fillRect(sx + 24, sy + 24, mw - 48, mh - 48);
      for (const [dx, dy] of [[sx + mw * 0.3, sy + mh * 0.35], [sx + mw * 0.7, sy + mh * 0.35], [sx + mw * 0.5, sy + mh * 0.62]]) {
        ctx.fillStyle = 'rgba(20, 12, 4, 0.32)';
        ctx.beginPath();
        ctx.arc(dx + 8, dy + 8, TILE_PX * 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#257985';
        ctx.beginPath();
        ctx.arc(dx, dy, TILE_PX * 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#ffd859';
        ctx.beginPath();
        ctx.arc(dx, dy, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#8c663a';
      ctx.lineWidth = 6;
      ctx.strokeRect(sx + 3, sy + 3, mw - 6, mh - 6);
      if (isLit) lightPoints.push({ x: sx + mw * 0.5, y: sy + 20, r: 210 * flicker, rgb: '255, 204, 112' });
      this.drawLabelPill(ctx, sx + mw / 2, sy + 22, `👑 ${mon.label}`, false, '#ffd859');
    } else if (mon.kind === 'battle_hall') {
      ctx.fillStyle = 'rgba(20, 12, 4, 0.42)';
      ctx.fillRect(sx + 14, sy + 16, mw, mh);
      ctx.fillStyle = '#9e6b43';
      ctx.fillRect(sx, sy, mw, mh);
      const pad = TILE_PX * 1.1;
      ctx.fillStyle = '#dfc185';
      ctx.fillRect(sx + pad, sy + pad, mw - pad * 2, mh - pad * 2);
      ctx.strokeStyle = '#6e4524';
      ctx.lineWidth = 4;
      ctx.strokeRect(sx + pad, sy + pad, mw - pad * 2, mh - pad * 2);
      for (let bx = sx + 24; bx < sx + mw - 24; bx += TILE_PX * 1.8) {
        ctx.fillStyle = '#b52b2b';
        ctx.fillRect(bx, sy + mh - 14, 14, 22);
        ctx.fillStyle = '#ffd859';
        ctx.fillRect(bx + 4, sy + mh - 8, 6, 8);
      }
      if (isLit) {
        lightPoints.push({ x: sx + TILE_PX, y: sy + mh, r: 160 * flicker, rgb: '255, 168, 72' }, { x: sx + mw - TILE_PX, y: sy + mh, r: 160 * flicker, rgb: '255, 168, 72' });
      }
      this.drawLabelPill(ctx, sx + mw / 2, sy + 20, `⚔ ${mon.label}`, false, '#ffb370');
    } else if (mon.kind === 'sun_obelisk') {
      const cx = sx + mw / 2;
      const cy = sy + mh / 2;
      ctx.fillStyle = '#257985';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.min(mw, mh) * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e2c994';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#ffd859';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 26);
      ctx.lineTo(cx + 12, cy + 6);
      ctx.lineTo(cx - 12, cy + 6);
      ctx.closePath();
      ctx.fill();
      if (isLit) lightPoints.push({ x: cx, y: cy, r: 170 * flicker, rgb: '255, 206, 108' });
      this.drawLabelPill(ctx, cx, sy - 4, mon.label, false, '#ffd859');
    }
    ctx.restore();
  }

  private drawBazaarTent(
    ctx: CanvasRenderingContext2D,
    tent: TownBazaarTent,
    sx: number,
    sy: number,
    tw: number,
    th: number,
    tod: TimeOfDay,
    now: number,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>,
    flicker: number
  ): void {
    ctx.save();
    const sway = Math.sin(now * 0.003 + tent.x * 0.7 + tent.y * 0.5) * 1.2;
    ctx.fillStyle = 'rgba(24, 14, 6, 0.36)';
    ctx.fillRect(sx + 7, sy + 9, tw - 4, th - 4);
    ctx.fillStyle = tent.color;
    ctx.fillRect(sx + 2, sy + 2 + sway * 0.4, tw - 4, th - 6);
    ctx.fillStyle = tent.stripeColor;
    for (let x = sx + 6; x < sx + tw - 8; x += 14) {
      ctx.fillRect(x, sy + 2 + sway * 0.4, 5, th - 6);
    }
    ctx.strokeStyle = 'rgba(30, 16, 6, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx + 2, sy + 2 + sway * 0.4, tw - 4, th - 6);
    ctx.fillStyle = '#ffd859';
    ctx.beginPath();
    ctx.arc(sx + tw / 2, sy + th / 2 - 1, 3.5, 0, Math.PI * 2);
    ctx.fill();
    if ((tod === 'dusk' || tod === 'night') && (tent.x + tent.y) % 3 === 0) {
      lightPoints.push({ x: sx + tw / 2, y: sy + th - 2, r: 85 * flicker, rgb: '255, 188, 92' });
    }
    ctx.restore();
  }

  private drawDistrictBanner(
    ctx: CanvasRenderingContext2D,
    dist: NonNullable<TownMapLayout['districts']>[number],
    tod: TimeOfDay,
    viewW: number
  ): void {
    const isRisky =
      dist.dangerLevel === 'cutthroat' ||
      (dist.dangerLevel === 'shady' && (tod === 'dusk' || tod === 'night'));
    const badge = isRisky ? ' · ⚠ WATCH YOUR PURSE' : '';
    const title = `${dist.name.toUpperCase()}${badge}`;
    const sub = dist.subtitle;
    ctx.save();
    ctx.font = 'bold 11.5px monospace';
    const w1 = ctx.measureText(title).width;
    ctx.font = '10px monospace';
    const w2 = ctx.measureText(sub).width;
    const boxW = Math.min(viewW - 24, Math.max(w1, w2) + 26);
    const bx = Math.round((viewW - boxW) / 2);
    const by = 8;
    ctx.fillStyle = isRisky ? 'rgba(34, 14, 18, 0.86)' : 'rgba(14, 16, 24, 0.82)';
    ctx.fillRect(bx, by, boxW, 32);
    ctx.strokeStyle = isRisky ? '#ff6b57' : 'rgba(232, 190, 96, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(bx, by, boxW, 32);
    ctx.fillStyle = isRisky ? '#ff9d8f' : '#ffd859';
    ctx.font = 'bold 11.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(title, viewW / 2, by + 13.5, boxW - 12);
    ctx.fillStyle = '#d4c8ae';
    ctx.font = '10px monospace';
    ctx.fillText(sub, viewW / 2, by + 26, boxW - 12);
    ctx.restore();
  }

  private renderTownTooltip(
    ctx: CanvasRenderingContext2D,
    layout: TownMapLayout,
    town: TownState,
    controller: GameController,
    hoverTile: { x: number; y: number } | null,
    viewW: number,
    viewH: number
  ): void {
    const isTouch =
      viewW <= 640 ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(hover: none) and (pointer: coarse)').matches);
    let text = '';
    const near = controller.getNearbyTownInteraction();
    if (near) {
      const cleanLabel = isTouch
        ? near.label.replace(/\s*\(Press[^)]*\)/gi, '').trim()
        : near.label;
      text = isTouch ? `Tap: ${cleanLabel}` : `[E] ${near.label}`;
    }

    if (hoverTile) {
      const npc = getActiveTownStreetNpcs(layout, town, controller.state.world.flags).find(
        (n) => n.x === hoverTile.x && n.y === hoverTile.y
      );
      if (npc) {
        const def = getActiveNpcs()[npc.npcId];
        text = `Click to Talk: ${def?.name ?? npc.npcId} — ${def?.title ?? ''}`;
      } else {
        const plot =
          findBuildingPlotAt(layout, hoverTile.x, hoverTile.y) ??
          findBuildingDoorAt(layout, hoverTile.x, hoverTile.y);
        if (plot) {
          const bs = town.buildings[plot.buildingId];
          const status = bs?.level === 0 ? 'Unbuilt Plot — Click to Build' : `Lv ${bs?.level} — Click to Visit`;
          text = `${bs?.name ?? plot.shortLabel} (${status})`;
        } else if (findScenicBuildingAt(layout, hoverTile.x, hoverTile.y) || findScenicBuildingDoorAt(layout, hoverTile.x, hoverTile.y)) {
          const sc =
            findScenicBuildingAt(layout, hoverTile.x, hoverTile.y) ??
            findScenicBuildingDoorAt(layout, hoverTile.x, hoverTile.y)!;
          const scLabel = sc.shortLabel || (layout.theme === 'mesopotamian' ? 'Mudbrick Dwelling' : 'Town Dwelling');
          text = `${scLabel} — Step into doorway or Click to ${sc.abandoned ? 'Inspect Ruin' : 'Knock & Talk'}`;
        } else if (isTownGateTile(layout, hoverTile.x, hoverTile.y)) {
          text = `${layout.gateLabel} — Click to Depart`;
        } else {
          const portal = (layout.portals ?? []).find(
            (p) =>
              p.x === hoverTile.x &&
              p.y === hoverTile.y &&
              (!p.requireFlag || Boolean(controller.state.world.flags?.[p.requireFlag]))
          );
          if (portal) {
            text = `${portal.label} — ${portal.sublabel}`;
          } else {
            const mon = (layout.monuments ?? []).find(
              (m) =>
                hoverTile.x >= m.x &&
                hoverTile.x < m.x + m.w &&
                hoverTile.y >= m.y &&
                hoverTile.y < m.y + m.h
            );
            if (mon) {
              text = mon.subtitle ? `${mon.label} — ${mon.subtitle}` : mon.label;
            } else {
              const dist = getTownDistrictAt(layout, hoverTile.x, hoverTile.y);
              if (dist && dist.dangerLevel !== 'safe') {
                text =
                  dist.dangerLevel === 'cutthroat'
                    ? `⚠ ${dist.name} — Cutthroat Alleys (Watch your purse & steel!)`
                    : `⚠ ${dist.name} — Rough Quarter`;
              }
            }
          }
        }
      }
    }

    if (!text) {
      text = isTouch
        ? `${town.name} · Tap to walk · Tap doorways to enter`
        : `${town.name} · WASD / Click to Walk · Step into doorways (W/↑) or press [E] at doorsteps`;
    }

    ctx.font = isTouch ? 'bold 11px monospace' : 'bold 12px monospace';
    const maxW = Math.max(120, viewW - 20);
    const w = Math.min(620, maxW, ctx.measureText(text).width + 20);
    const x = 10;
    const y = viewH - 36;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.86)';
    ctx.fillRect(x, y, w, 26);
    ctx.strokeStyle = near ? '#ffd859' : 'rgba(162, 184, 214, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, 26);
    ctx.fillStyle = near ? '#ffe794' : '#d8e3f2';
    ctx.textAlign = 'left';
    ctx.fillText(text, x + 10, y + 17, w - 20);
  }

  private drawLabelPill(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    text: string,
    highlight: boolean,
    accentColor = '#ffe58f'
  ): void {
    ctx.font = 'bold 11px monospace';
    const tw = ctx.measureText(text).width;
    const pw = tw + 12;
    const ph = 16;
    const x = Math.round(cx - pw / 2);
    const y = Math.round(cy - ph / 2);

    ctx.fillStyle = highlight ? 'rgba(20, 26, 40, 0.95)' : 'rgba(10, 14, 22, 0.78)';
    ctx.fillRect(x, y, pw, ph);
    ctx.strokeStyle = highlight ? accentColor : 'rgba(168, 184, 212, 0.38)';
    ctx.lineWidth = highlight ? 1.5 : 1;
    ctx.strokeRect(x, y, pw, ph);
    ctx.fillStyle = highlight ? accentColor : '#e4ecf7';
    ctx.textAlign = 'center';
    ctx.fillText(text, cx, cy + 4);
  }

  public getLastViewport(): { w: number; h: number } {
    return { w: this.lastViewW, h: this.lastViewH };
  }

  // ---------------------------------------------------------------------------
  // Walkable Building Interior Renderer (Cozy Dungeon-Style Town Interiors!)
  // ---------------------------------------------------------------------------

  private updateInteriorCamera(
    sceneKey: string,
    layout: BuildingInteriorLayout,
    controller: GameController,
    viewW: number,
    viewH: number
  ): void {
    this.lastViewW = viewW;
    this.lastViewH = viewH;
    const leader = controller.getLeader();
    const fx = (leader?.x ?? layout.spawnX) * TILE_PX + TILE_PX / 2;
    const fy = (leader?.y ?? layout.spawnY) * TILE_PX + TILE_PX / 2;
    const mapPxW = layout.width * TILE_PX;
    const mapPxH = layout.height * TILE_PX;

    let desiredX = fx - viewW / 2;
    let desiredY = fy - viewH / 2;
    if (mapPxW <= viewW) desiredX = -(viewW - mapPxW) / 2;
    else desiredX = Math.max(0, Math.min(mapPxW - viewW, desiredX));

    if (mapPxH <= viewH) desiredY = -(viewH - mapPxH) / 2;
    else desiredY = Math.max(0, Math.min(mapPxH - viewH, desiredY));

    if (this.lastTownId !== sceneKey) {
      this.cameraX = desiredX;
      this.cameraY = desiredY;
      this.lastTownId = sceneKey;
    } else {
      this.cameraX += (desiredX - this.cameraX) * 0.18;
      this.cameraY += (desiredY - this.cameraY) * 0.18;
    }
  }

  private renderBuildingInterior(
    ctx: CanvasRenderingContext2D,
    controller: GameController,
    town: TownState,
    bid: BuildingId | null,
    now: number,
    viewW: number,
    viewH: number,
    hoverPos: { x: number; y: number } | null
  ): void {
    const inStronghold = !bid && controller.isInsideStronghold();
    const sh = inStronghold ? controller.state.world.stronghold : undefined;
    const layout = bid ? getBuildingInterior(bid, town.id) : controller.getActiveInteriorLayout();
    if (!layout) return;
    const bState = bid ? town.buildings[bid] : undefined;
    const sceneKey = inStronghold ? `stronghold:${sh?.tier ?? 1}` : `${town.id}:${bid}`;
    this.updateInteriorCamera(sceneKey, layout, controller, viewW, viewH);

    if (
      this.lightCanvas.width !== Math.max(1, Math.floor(viewW)) ||
      this.lightCanvas.height !== Math.max(1, Math.floor(viewH))
    ) {
      this.lightCanvas.width = Math.max(1, Math.floor(viewW));
      this.lightCanvas.height = Math.max(1, Math.floor(viewH));
    }

    const camX = Math.round(this.cameraX);
    const camY = Math.round(this.cameraY);
    const atlas = getSpriteAtlas();
    const ts = getTownSprites();
    const flicker = 0.93 + Math.sin(now * 0.01) * 0.045 + Math.sin(now * 0.023) * 0.025;
    const bobOffset = Math.floor(now / 420) % 2 === 0 ? 0 : -2;
    const hoverTile = hoverPos ? this.screenToTile(hoverPos.x, hoverPos.y, controller) : null;
    const lightPoints: Array<{ x: number; y: number; r: number; rgb: string }> = [];

    // Warm dark outer backdrop
    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, viewW, viewH);

    // 1. Interior Floor, Carpet, Counters & 2.5D Walls (Timber walls convert to dressed stone at Stone Tier!)
    const interiorWallStyle =
      bid && controller.isBuildingStoneConverted(bid, bState?.level ?? 1) && layout.wallStyle === 'timber'
        ? 'stone'
        : layout.wallStyle;
    for (let y = 0; y < layout.height; y++) {
      for (let x = 0; x < layout.width; x++) {
        const t = layout.tiles[y][x];
        if (t === 'void') continue;
        const sx = x * TILE_PX - camX;
        const sy = y * TILE_PX - camY;

        if (t === 'wall') {
          const south = layout.tiles[y + 1]?.[x];
          const hasFloorSouth = Boolean(south && south !== 'wall' && south !== 'void');
          if (hasFloorSouth) {
            ctx.fillStyle =
              interiorWallStyle === 'stone'
                ? '#4c576e'
                : interiorWallStyle === 'shrine'
                  ? '#5c6980'
                  : interiorWallStyle === 'manor'
                    ? '#6e6353'
                    : '#5e4028';
            ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
            ctx.fillStyle = interiorWallStyle === 'timber' ? '#3d2715' : '#2d3444';
            ctx.fillRect(sx, sy, TILE_PX, 12);
            ctx.fillRect(sx, sy + TILE_PX - 5, TILE_PX, 5);
            ctx.fillRect(sx, sy, 3, TILE_PX);
          } else {
            ctx.fillStyle = interiorWallStyle === 'timber' ? '#291b11' : '#1f2533';
            ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
            ctx.strokeStyle = 'rgba(130, 148, 180, 0.16)';
            ctx.strokeRect(sx + 1, sy + 1, TILE_PX - 2, TILE_PX - 2);
          }
          continue;
        }

        if (t === 'wood_floor' || t === 'counter' || t === 'exit_mat') {
          this.drawWoodPlanks(ctx, sx, sy, false);
        } else if (t === 'stone_floor') {
          const sp = (x * 7 + y * 13) % 3 === 0 ? ts.cobble_1 : ts.cobble_0;
          ctx.drawImage(sp, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
        } else if (t === 'carpet') {
          const carpetMain =
            bid === 'temple'
              ? '#314f7d'
              : bid === 'emporium'
                ? '#4d3170'
                : bid === 'apothecary'
                  ? '#265c43'
                  : '#732b2b';
          const carpetTrim =
            bid === 'temple' ? '#6da0e0' : bid === 'emporium' ? '#a274de' : '#d9a441';
          ctx.fillStyle = carpetMain;
          ctx.fillRect(sx, sy, TILE_PX, TILE_PX);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.fillRect(sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
          if (layout.tiles[y - 1]?.[x] !== 'carpet') {
            ctx.fillStyle = carpetTrim;
            ctx.fillRect(sx, sy, TILE_PX, 3);
          }
          if (layout.tiles[y + 1]?.[x] !== 'carpet') {
            ctx.fillStyle = carpetTrim;
            ctx.fillRect(sx, sy + TILE_PX - 3, TILE_PX, 3);
          }
        } else if (t === 'grass_yard') {
          const sp = (x + y) % 2 === 0 ? ts.grass_0 : ts.grass_1;
          ctx.drawImage(sp, 0, 0, 16, 16, sx, sy, TILE_PX, TILE_PX);
        }

        // Contact drop shadow beneath north walls
        if (layout.tiles[y - 1]?.[x] === 'wall') {
          ctx.fillStyle = 'rgba(4, 7, 13, 0.36)';
          ctx.fillRect(sx, sy, TILE_PX, 9);
        }

        // Counter / Bar top
        if (t === 'counter') {
          ctx.fillStyle = '#3b2414';
          ctx.fillRect(sx, sy + 6, TILE_PX, TILE_PX - 8);
          ctx.fillStyle = bid === 'bank' ? '#8591a6' : '#966338';
          ctx.fillRect(sx, sy + 8, TILE_PX, 18);
          ctx.fillStyle = bid === 'bank' ? '#c5d0e3' : '#b8804d';
          ctx.fillRect(sx, sy + 8, TILE_PX, 4);
        }

        // Exit threshold mat
        if (t === 'exit_mat') {
          const hovered = hoverTile ? isInteriorExitTile(layout, hoverTile.x, hoverTile.y) : false;
          ctx.fillStyle = hovered ? 'rgba(255, 216, 89, 0.35)' : 'rgba(255, 200, 96, 0.16)';
          ctx.fillRect(sx + 3, sy + 4, TILE_PX - 6, TILE_PX - 8);
          ctx.strokeStyle = hovered ? '#ffd859' : 'rgba(255, 214, 128, 0.55)';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 3, sy + 4, TILE_PX - 6, TILE_PX - 8);
        }
      }
    }

    // Exit label centered across exit mat
    if (layout.exitTiles.length > 0) {
      const mid = layout.exitTiles[Math.floor(layout.exitTiles.length / 2)];
      const esx = mid.x * TILE_PX - camX + TILE_PX / 2;
      const esy = mid.y * TILE_PX - camY + TILE_PX - 8;
      const hovered = hoverTile ? isInteriorExitTile(layout, hoverTile.x, hoverTile.y) : false;
      const exitLabel = controller.isStrongholdReturningToOverworld()
        ? '▼ EXIT TO WORLD MAP'
        : `▼ EXIT TO ${town.name.toUpperCase()}`;
      this.drawLabelPill(ctx, esx, esy, exitLabel, hovered);
    }

    // 2. Interior Furniture & Decorative Props
    const propTier = inStronghold ? (sh?.tier ?? 1) : (bState?.level ?? 1);
    for (const prop of layout.props) {
      this.drawInteriorProp(ctx, prop, camX, camY, now, propTier, lightPoints, flicker);
    }

    // 3. Interactive Activity Stations (Standing Pads + Floating Labels + Generic Keepers)
    const placedNpcs = bid ? controller.getPlacedInteriorNpcs(bid) : [];
    for (const st of layout.stations) {
      const active = controller.activeInteriorStationId === st.id;
      const hovered =
        hoverTile &&
        ((hoverTile.x === st.x && hoverTile.y === st.y) ||
          (hoverTile.x === st.standX && hoverTile.y === st.standY) ||
          (hoverTile.x === st.keeperX && hoverTile.y === st.keeperY));
      const padX = st.standX * TILE_PX - camX;
      const padY = st.standY * TILE_PX - camY;

      ctx.fillStyle = active
        ? 'rgba(98, 229, 255, 0.24)'
        : st.dungeonPortal
          ? hovered
            ? 'rgba(255, 132, 74, 0.34)'
            : 'rgba(220, 88, 48, 0.18)'
          : hovered
            ? 'rgba(255, 216, 89, 0.25)'
            : 'rgba(255, 214, 128, 0.11)';
      ctx.fillRect(padX + 6, padY + 6, TILE_PX - 12, TILE_PX - 12);
      ctx.strokeStyle = active
        ? '#62e5ff'
        : st.dungeonPortal
          ? hovered
            ? '#ffb07c'
            : '#d96b43'
          : hovered
            ? '#ffd859'
            : 'rgba(255, 214, 128, 0.5)';
      ctx.lineWidth = active || hovered ? 2 : 1;
      ctx.strokeRect(padX + 6, padY + 6, TILE_PX - 12, TILE_PX - 12);

      // Draw a recessed iron-ringed cellar trapdoor on interior dungeon portal stations
      if (st.dungeonPortal) {
        const txPx = st.x * TILE_PX - camX;
        const tyPx = st.y * TILE_PX - camY;
        ctx.fillStyle = '#24140d';
        ctx.fillRect(txPx + 5, tyPx + 5, TILE_PX - 10, TILE_PX - 10);
        ctx.fillStyle = '#5c341d';
        ctx.fillRect(txPx + 8, tyPx + 8, TILE_PX - 16, TILE_PX - 16);
        // Wooden trapdoor plank lines
        ctx.strokeStyle = '#2f190e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(txPx + 8, tyPx + TILE_PX * 0.38);
        ctx.lineTo(txPx + TILE_PX - 8, tyPx + TILE_PX * 0.38);
        ctx.moveTo(txPx + 8, tyPx + TILE_PX * 0.62);
        ctx.lineTo(txPx + TILE_PX - 8, tyPx + TILE_PX * 0.62);
        ctx.stroke();
        // Iron hinges & pull-ring
        ctx.fillStyle = '#9aa3b2';
        ctx.fillRect(txPx + 9, tyPx + 10, 5, 4);
        ctx.fillRect(txPx + 9, tyPx + TILE_PX - 14, 5, 4);
        ctx.strokeStyle = hovered ? '#ffe082' : '#c7cfdc';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(txPx + TILE_PX - 15, tyPx + TILE_PX / 2, 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = hovered ? '#ffb86c' : 'rgba(232, 118, 66, 0.75)';
        ctx.lineWidth = hovered ? 2.5 : 1.5;
        ctx.strokeRect(txPx + 5, tyPx + 5, TILE_PX - 10, TILE_PX - 10);
      }

      // Draw generic station keeper behind counter if no named NPC occupies that exact tile
      if (st.keeperSprite && st.keeperX !== undefined && st.keeperY !== undefined) {
        const occupiedByNamed = placedNpcs.some((pn) => pn.x === st.keeperX && pn.y === st.keeperY);
        if (!occupiedByNamed) {
          const kx = st.keeperX * TILE_PX - camX;
          const ky = st.keeperY * TILE_PX - camY;
          const spKey =
            (st.keeperSprite as SpriteKey) in atlas.canvases
              ? (st.keeperSprite as SpriteKey)
              : 'fighter';
          ctx.drawImage(
            atlas.canvases[spKey],
            0,
            0,
            16,
            16,
            kx + 4,
            ky + 2 + bobOffset,
            TILE_PX - 8,
            TILE_PX - 8
          );
        }
      }

      const lx = st.x * TILE_PX - camX + TILE_PX / 2;
      const ly = st.y * TILE_PX - camY - 6;
      this.drawLabelPill(
        ctx,
        lx,
        ly,
        st.shortLabel,
        Boolean(active || hovered),
        active ? '#62e5ff' : '#ffd859'
      );
      lightPoints.push({
        x: lx,
        y: st.y * TILE_PX - camY + TILE_PX / 2,
        r: 95 * flicker,
        rgb: layout.ambientRgb,
      });
    }

    // Bonus Flavor Sprites: Seated Tavern Recruits around the Recruitment Table & Estate Reserve Heroes!
    if (bid === 'tavern' && town.tavernRecruits.length > 0) {
      const recSpots = [
        [10, 4],
        [12, 5],
        [10, 6],
      ];
      for (let i = 0; i < Math.min(recSpots.length, town.tavernRecruits.length); i++) {
        const [rx, ry] = recSpots[i];
        if (placedNpcs.some((pn) => pn.x === rx && pn.y === ry)) continue;
        const rec = town.tavernRecruits[i].member;
        const spKey = this.memberSpriteKey(rec);
        const sx = rx * TILE_PX - camX;
        const sy = ry * TILE_PX - camY;
        ctx.drawImage(
          atlas.canvases[spKey],
          0,
          0,
          16,
          16,
          sx + 6,
          sy + 4 + (i % 2 === 0 ? bobOffset : 0),
          TILE_PX - 12,
          TILE_PX - 12
        );
      }
    } else if (bid === 'house' && (town.houseRoster?.length ?? 0) > 0) {
      const benchSpots = [
        [6, 6],
        [8, 6],
        [6, 5],
        [8, 5],
      ];
      for (let i = 0; i < Math.min(benchSpots.length, town.houseRoster!.length); i++) {
        const [rx, ry] = benchSpots[i];
        const hero = town.houseRoster![i];
        const spKey = this.memberSpriteKey(hero);
        const sx = rx * TILE_PX - camX;
        const sy = ry * TILE_PX - camY;
        ctx.drawImage(
          atlas.canvases[spKey],
          0,
          0,
          16,
          16,
          sx + 6,
          sy + 4 + bobOffset,
          TILE_PX - 12,
          TILE_PX - 12
        );
      }
    }

    // 4. Auto-Walk Breadcrumbs
    if (controller.townAutoPath.length > 0) {
      for (let i = 0; i < controller.townAutoPath.length; i++) {
        const step = controller.townAutoPath[i];
        const sx = step.x * TILE_PX - camX + TILE_PX / 2;
        const sy = step.y * TILE_PX - camY + TILE_PX / 2;
        const isLast = i === controller.townAutoPath.length - 1;
        ctx.fillStyle = isLast ? 'rgba(255, 220, 108, 0.85)' : 'rgba(255, 220, 108, 0.4)';
        ctx.beginPath();
        ctx.arc(sx, sy, isLast ? 6 : 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 5. Hover Tile Cursor
    if (hoverTile) {
      const hsx = hoverTile.x * TILE_PX - camX;
      const hsy = hoverTile.y * TILE_PX - camY;
      ctx.strokeStyle = 'rgba(255, 226, 138, 0.65)';
      ctx.lineWidth = 2;
      ctx.strokeRect(hsx + 2, hsy + 2, TILE_PX - 4, TILE_PX - 4);
    }

    // 6. Named Interior NPCs (Seated at Tables / Behind Bar / Beside Altar!)
    for (const pn of placedNpcs) {
      const def = pn.npc;
      const sx = pn.x * TILE_PX - camX;
      const sy = pn.y * TILE_PX - camY;
      const hovered = hoverTile?.x === pn.x && hoverTile?.y === pn.y;
      const spKey =
        (def.sprite as SpriteKey) in atlas.canvases ? (def.sprite as SpriteKey) : 'fighter';

      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.beginPath();
      ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 7, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = hovered ? '#ffd859' : 'rgba(116, 220, 255, 0.65)';
      ctx.lineWidth = hovered ? 2 : 1.5;
      ctx.beginPath();
      ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 7, 15, 6, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.drawImage(
        atlas.canvases[spKey],
        0,
        0,
        16,
        16,
        sx + 4,
        sy + 2 + bobOffset,
        TILE_PX - 8,
        TILE_PX - 8
      );

      const questInd = controller.getNpcQuestIndicator(def);
      if (questInd.hasAvailable || questInd.hasClaimable) {
        drawQuestIndicatorBadges(ctx, sx + TILE_PX / 2, sy - 15, questInd, now);
      }

      this.drawLabelPill(ctx, sx + TILE_PX / 2, sy + TILE_PX + 7, def.name, hovered, '#8ee8ff');
    }

    // 6b. Party Hirelings Relaxing by the Tavern Hearth & East Rug!
    if (bid === 'tavern') {
      const hirelings = controller.getLivingHirelings();
      const loungeSpots: Array<{ x: number; y: number }> = [
        { x: 11, y: 2 },
        { x: 12, y: 2 },
        { x: 11, y: 7 },
        { x: 10, y: 7 },
        { x: 12, y: 7 },
        { x: 10, y: 6 },
      ];
      for (let hi = 0; hi < hirelings.length && hi < loungeSpots.length; hi++) {
        const h = hirelings[hi];
        const spot = loungeSpots[hi];
        const sx = spot.x * TILE_PX - camX;
        const sy = spot.y * TILE_PX - camY;
        const spKey = this.memberSpriteKey(h);
        const hBob = Math.floor((now + hi * 170) / 480) % 2 === 0 ? 0 : -1;
        const hovered = hoverTile?.x === spot.x && hoverTile?.y === spot.y;

        ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
        ctx.beginPath();
        ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 6, 12, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.drawImage(
          atlas.canvases[spKey],
          0,
          0,
          16,
          16,
          sx + 4,
          sy + 2 + hBob,
          TILE_PX - 8,
          TILE_PX - 8
        );

        if (hovered) {
          this.drawLabelPill(
            ctx,
            sx + TILE_PX / 2,
            sy + TILE_PX + 7,
            `${h.name} (${h.hirelingRole === 'porter' ? 'Porter' : h.hirelingRole === 'warhound' ? 'Warhound' : 'Torch-Bearer'} · Resting)`,
            true,
            '#ffd859'
          );
        } else {
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffe28a';
          ctx.fillText(h.name.split(' ')[0], sx + TILE_PX / 2, sy + 9);
          ctx.textAlign = 'start';
        }
      }
    }

    // 6c. Stronghold Sworn Garrison Men-at-Arms & Chamber Plaques!
    if (inStronghold && sh) {
      const guards = getStrongholdVisualGuards(sh);
      for (let gi = 0; gi < guards.length; gi++) {
        const g = guards[gi];
        const sx = g.x * TILE_PX - camX;
        const sy = g.y * TILE_PX - camY;
        const gBob = Math.floor((now + gi * 190) / 520) % 2 === 0 ? 0 : -1;
        const hovered = hoverTile?.x === g.x && hoverTile?.y === g.y;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
        ctx.beginPath();
        ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 6, 12, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(
          atlas.canvases.fighter,
          0,
          0,
          16,
          16,
          sx + 4,
          sy + 2 + gBob,
          TILE_PX - 8,
          TILE_PX - 8
        );
        if (hovered) {
          this.drawLabelPill(
            ctx,
            sx + TILE_PX / 2,
            sy - 4,
            `${g.label} (${sh.garrisonCount} Sworn Garrison)`,
            true,
            '#ffd859'
          );
        }
      }

      // Subtle architectural room markers for the 7 Class Wings & Trophy Hall
      const wings = sh.wings ?? {};
      const roomTags: Array<{ x: number; y: number; text: string; built: boolean }> = [
        { x: 3.5, y: 0.5, text: (wings.dwarf ?? 0) > 0 ? `MITHRIL FORGE LV${wings.dwarf}` : 'NW: DWARF WING', built: (wings.dwarf ?? 0) > 0 },
        { x: 12, y: 0.5, text: `TROPHY HALL (${sh.trophies.length})`, built: sh.trophies.length > 0 },
        { x: 20.5, y: 0.5, text: (wings['magic-user'] ?? 0) > 0 ? `ARCANE SPIRE LV${wings['magic-user']}` : 'NE: MAGE WING', built: (wings['magic-user'] ?? 0) > 0 },
        { x: 3.5, y: 6.5, text: (wings.fighter ?? 0) > 0 ? `WAR BARRACKS LV${wings.fighter}` : 'W: FIGHTER WING', built: (wings.fighter ?? 0) > 0 },
        { x: 20.5, y: 6.5, text: (wings.cleric ?? 0) > 0 ? `ABBEY LV${wings.cleric}` : 'E: CLERIC WING', built: (wings.cleric ?? 0) > 0 },
        { x: 3.5, y: 11.5, text: (wings.thief ?? 0) > 0 ? `SHADOW GUILD LV${wings.thief}` : 'SW: THIEF WING', built: (wings.thief ?? 0) > 0 },
        { x: 20.5, y: 11.5, text: (wings.halfling ?? 0) > 0 ? `SHIRE CELLAR LV${wings.halfling}` : 'SE: HALFLING WING', built: (wings.halfling ?? 0) > 0 },
      ];
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      for (const rt of roomTags) {
        const rx = rt.x * TILE_PX - camX + TILE_PX / 2;
        const ry = rt.y * TILE_PX - camY + 12;
        ctx.fillStyle = rt.built ? '#ffe28a' : 'rgba(170, 188, 214, 0.55)';
        ctx.fillText(rt.text, rx, ry);
      }
      ctx.textAlign = 'start';
    }

    // 7. Walkable Party Heroes Inside Building (Leader in front; hirelings stay in Tavern!)
    const living = controller.getTownWalkingParty();
    for (let i = living.length - 1; i >= 0; i--) {
      const m = living[i];
      const vis = controller.vfx.getVisualTilePos(m.id, m.x, m.y, now, 110);
      const sx = Math.round(vis.x * TILE_PX - camX);
      const sy = Math.round(vis.y * TILE_PX - camY);
      const isLeader = i === 0;
      const spKey = this.memberSpriteKey(m);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
      ctx.beginPath();
      ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 6, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isLeader) {
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(sx + TILE_PX / 2, sy + TILE_PX - 6, 16, 6.5, 0, 0, Math.PI * 2);
        ctx.stroke();
        lightPoints.push({
          x: sx + TILE_PX / 2,
          y: sy + TILE_PX / 2,
          r: 130 * flicker,
          rgb: layout.ambientRgb,
        });
      }

      const memberBob = vis.moving ? vis.hopPx : (Math.floor((now + i * 130) / 360) % 2 === 0 ? 0 : -2);
      ctx.drawImage(
        atlas.canvases[spKey],
        0,
        0,
        16,
        16,
        sx + 4,
        sy + 2 + memberBob,
        TILE_PX - 8,
        TILE_PX - 8
      );
    }

    // 8. Warm Cozy Interior Lighting
    this.renderInteriorLighting(ctx, viewW, viewH, lightPoints);

    // 9. Top-Left Building Title Plaque
    const title = inStronghold && sh
      ? `🏰 ${sh.name} — ${(STRONGHOLD_TIERS[sh.tier as StrongholdTier] ?? STRONGHOLD_TIERS[1]).name} (Tier ${sh.tier}/4)`
      : `${bState?.name ?? (bid ?? 'HALL').toUpperCase()} — ${town.name}`;
    ctx.font = 'bold 13px monospace';
    const tw = ctx.measureText(title).width + 24;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.86)';
    ctx.fillRect(14, 14, tw, 28);
    ctx.strokeStyle = 'rgba(218, 180, 96, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(14, 14, tw, 28);
    ctx.fillStyle = '#ffe58f';
    ctx.textAlign = 'left';
    ctx.fillText(title, 26, 32);

    // 10. Bottom-Left Contextual Interior Prompt
    this.renderInteriorTooltip(ctx, layout, town, controller, hoverTile, viewW, viewH);
  }

  private drawInteriorProp(
    ctx: CanvasRenderingContext2D,
    prop: InteriorProp,
    camX: number,
    camY: number,
    now: number,
    buildingLevel: number,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>,
    flicker: number
  ): void {
    const ts = getTownSprites();
    const sx = prop.x * TILE_PX - camX;
    const sy = prop.y * TILE_PX - camY;

    switch (prop.kind) {
      case 'hearth': {
        ctx.fillStyle = '#404859';
        ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 6);
        ctx.fillStyle = '#1b1d24';
        ctx.fillRect(sx + 8, sy + 14, TILE_PX - 16, TILE_PX - 18);
        const flameH = 10 + Math.round(Math.sin(now * 0.015 + prop.x) * 4);
        ctx.fillStyle = '#e85d1a';
        ctx.fillRect(sx + 12, sy + TILE_PX - 8 - flameH, TILE_PX - 24, flameH);
        ctx.fillStyle = '#ffd859';
        ctx.fillRect(sx + 16, sy + TILE_PX - 8 - Math.round(flameH * 0.65), TILE_PX - 32, Math.round(flameH * 0.65));
        lightPoints.push({
          x: sx + TILE_PX / 2,
          y: sy + TILE_PX / 2,
          r: 175 * flicker,
          rgb: '255, 162, 62',
        });
        break;
      }
      case 'table':
      case 'war_table':
        ctx.fillStyle = '#4a2f1a';
        ctx.fillRect(sx + 4, sy + 10, TILE_PX - 8, TILE_PX - 14);
        ctx.fillStyle = prop.kind === 'war_table' ? '#7a5230' : '#855832';
        ctx.fillRect(sx + 6, sy + 10, TILE_PX - 12, TILE_PX - 20);
        if (prop.kind === 'war_table') {
          ctx.fillStyle = '#e6d7b3';
          ctx.fillRect(sx + 11, sy + 14, TILE_PX - 22, TILE_PX - 28);
          ctx.fillStyle = '#c73e3e';
          ctx.fillRect(sx + 18, sy + 19, 5, 5);
        } else {
          // Ale mugs on tavern table
          ctx.fillStyle = '#d9a441';
          ctx.fillRect(sx + 12, sy + 16, 6, 7);
          ctx.fillStyle = '#d8e3f2';
          ctx.fillRect(sx + 28, sy + 18, 6, 6);
        }
        break;
      case 'bed':
        ctx.fillStyle = '#5c381f';
        ctx.fillRect(sx + 6, sy + 4, TILE_PX - 12, TILE_PX - 6);
        ctx.fillStyle = '#e6dfd0';
        ctx.fillRect(sx + 10, sy + 8, TILE_PX - 20, 10);
        ctx.fillStyle = '#993434';
        ctx.fillRect(sx + 10, sy + 18, TILE_PX - 20, TILE_PX - 24);
        break;
      case 'barrel':
        ctx.drawImage(ts.barrel_stack, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        break;
      case 'weapon_rack':
        ctx.drawImage(ts.weapon_rack, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        break;
      case 'anvil':
        ctx.fillStyle = '#323a4a';
        ctx.fillRect(sx + 8, sy + 18, TILE_PX - 16, 14);
        ctx.fillStyle = '#6f7e99';
        ctx.fillRect(sx + 6, sy + 14, TILE_PX - 12, 8);
        break;
      case 'armor_stand':
        ctx.fillStyle = '#5c381f';
        ctx.fillRect(sx + 21, sy + 10, 6, 30);
        ctx.fillStyle = '#8b9bb5';
        ctx.fillRect(sx + 13, sy + 12, 22, 16);
        ctx.fillStyle = '#c5d3e8';
        ctx.fillRect(sx + 16, sy + 6, 16, 8);
        break;
      case 'altar':
        ctx.fillStyle = '#5e697d';
        ctx.fillRect(sx + 4, sy + 8, TILE_PX - 8, TILE_PX - 14);
        ctx.fillStyle = '#e8ecf5';
        ctx.fillRect(sx + 6, sy + 10, TILE_PX - 12, 14);
        ctx.fillStyle = '#ffd859';
        ctx.fillRect(sx + 20, sy + 12, 8, 10);
        lightPoints.push({
          x: sx + TILE_PX / 2,
          y: sy + TILE_PX / 2,
          r: 135 * flicker,
          rgb: '188, 224, 255',
        });
        break;
      case 'pew':
        ctx.fillStyle = '#5c3a21';
        ctx.fillRect(sx + 4, sy + 14, TILE_PX - 8, 18);
        ctx.fillStyle = '#855832';
        ctx.fillRect(sx + 6, sy + 16, TILE_PX - 12, 8);
        break;
      case 'bookshelf':
        ctx.fillStyle = '#4f301a';
        ctx.fillRect(sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        for (let r = 0; r < 3; r++) {
          ctx.fillStyle = r === 0 ? '#a83c3c' : r === 1 ? '#3c6ea8' : '#3ca868';
          ctx.fillRect(sx + 8, sy + 8 + r * 11, TILE_PX - 16, 7);
        }
        break;
      case 'scroll_desk':
        ctx.fillStyle = '#5c381f';
        ctx.fillRect(sx + 6, sy + 10, TILE_PX - 12, TILE_PX - 16);
        ctx.fillStyle = '#f2e6c9';
        ctx.fillRect(sx + 12, sy + 14, TILE_PX - 24, 14);
        ctx.fillStyle = '#8f59d9';
        ctx.fillRect(sx + 16, sy + 18, 12, 3);
        break;
      case 'vault_door':
        ctx.fillStyle = '#323a4a';
        ctx.fillRect(sx + 2, sy + 2, TILE_PX - 4, TILE_PX - 4);
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2, 14, 0, Math.PI * 2);
        ctx.stroke();
        break;
      case 'gold_chest':
      case 'stash_chest':
        ctx.fillStyle = '#5c381f';
        ctx.fillRect(sx + 8, sy + 12, TILE_PX - 16, TILE_PX - 18);
        ctx.fillStyle = prop.kind === 'gold_chest' ? '#ffd859' : '#96a8c4';
        ctx.fillRect(sx + 8, sy + 18, TILE_PX - 16, 5);
        ctx.fillRect(sx + 21, sy + 16, 6, 9);
        break;
      case 'cauldron': {
        ctx.fillStyle = '#242a36';
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2 + 2, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#4ad97c';
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2, 10, 0, Math.PI * 2);
        ctx.fill();
        const bub = Math.round(Math.sin(now * 0.012) * 3);
        ctx.fillStyle = '#b8ffd0';
        ctx.fillRect(sx + 20, sy + 18 + bub, 4, 4);
        lightPoints.push({
          x: sx + TILE_PX / 2,
          y: sy + TILE_PX / 2,
          r: 120 * flicker,
          rgb: '112, 238, 158',
        });
        break;
      }
      case 'alchemy_table':
        ctx.fillStyle = '#5c381f';
        ctx.fillRect(sx + 4, sy + 10, TILE_PX - 8, TILE_PX - 16);
        ctx.fillStyle = '#59c7ff';
        ctx.fillRect(sx + 10, sy + 12, 7, 12);
        ctx.fillStyle = '#e0596e';
        ctx.fillRect(sx + 22, sy + 14, 7, 10);
        ctx.fillStyle = '#6be04c';
        ctx.fillRect(sx + 32, sy + 12, 6, 12);
        break;
      case 'arcane_circle': {
        const pulse = 0.45 + 0.25 * Math.sin(now * 0.005);
        ctx.strokeStyle = `rgba(182, 132, 255, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx + TILE_PX / 2, sy + TILE_PX / 2, 20, 0, Math.PI * 2);
        ctx.stroke();
        lightPoints.push({
          x: sx + TILE_PX / 2,
          y: sy + TILE_PX / 2,
          r: 145 * flicker,
          rgb: '182, 132, 255',
        });
        break;
      }
      case 'trophy_mount':
        ctx.fillStyle = buildingLevel >= 3 ? '#ffd859' : '#6e4f2e';
        ctx.fillRect(sx + 10, sy + 8, TILE_PX - 20, 22);
        ctx.fillStyle = buildingLevel >= 3 ? '#c73e3e' : '#4a3520';
        ctx.fillRect(sx + 15, sy + 13, TILE_PX - 30, 12);
        break;
      case 'gravestone':
        ctx.drawImage(ts.gravestone_named, 0, 0, 16, 16, sx + 4, sy + 4, TILE_PX - 8, TILE_PX - 8);
        break;
      case 'candle_stand':
        ctx.fillStyle = '#735b32';
        ctx.fillRect(sx + 21, sy + 16, 6, 22);
        ctx.fillStyle = '#ffd859';
        ctx.fillRect(sx + 21, sy + 9, 6, 8);
        lightPoints.push({
          x: sx + TILE_PX / 2,
          y: sy + 14,
          r: 120 * flicker,
          rgb: '255, 196, 98',
        });
        break;
      case 'chair':
        ctx.fillStyle = '#6e4729';
        ctx.fillRect(sx + 14, sy + 14, 20, 20);
        break;
      case 'sawhorse':
        ctx.fillStyle = '#4f301a';
        ctx.fillRect(sx + 8, sy + 20, 6, 20);
        ctx.fillRect(sx + 34, sy + 20, 6, 20);
        ctx.fillStyle = '#a8703f';
        ctx.fillRect(sx + 4, sy + 12, TILE_PX - 8, 12);
        ctx.fillStyle = '#d4a36a';
        ctx.fillRect(sx + 6, sy + 14, TILE_PX - 12, 4);
        break;
      case 'stone_block':
        ctx.fillStyle = '#4a5568';
        ctx.fillRect(sx + 6, sy + 10, TILE_PX - 12, TILE_PX - 16);
        ctx.fillStyle = '#75859e';
        ctx.fillRect(sx + 8, sy + 12, TILE_PX - 16, 12);
        ctx.fillStyle = '#9aaac4';
        ctx.fillRect(sx + 8, sy + 12, TILE_PX - 16, 3);
        break;
      case 'drafting_bench':
        ctx.fillStyle = '#5c381f';
        ctx.fillRect(sx + 4, sy + 10, TILE_PX - 8, TILE_PX - 14);
        ctx.fillStyle = '#2d5c94';
        ctx.fillRect(sx + 9, sy + 13, TILE_PX - 18, 16);
        ctx.strokeStyle = '#d4ecff';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx + 13, sy + 16, TILE_PX - 26, 10);
        break;
    }
  }

  private renderInteriorLighting(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    lightPoints: Array<{ x: number; y: number; r: number; rgb: string }>
  ): void {
    const lctx = this.lightCtx;
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, viewW, viewH);
    lctx.fillStyle = 'rgba(10, 11, 20, 0.34)';
    lctx.fillRect(0, 0, viewW, viewH);

    lctx.globalCompositeOperation = 'destination-out';
    for (const pt of lightPoints) {
      const grad = lctx.createRadialGradient(pt.x, pt.y, 8, pt.x, pt.y, pt.r);
      grad.addColorStop(0, 'rgba(0,0,0,0.95)');
      grad.addColorStop(0.65, 'rgba(0,0,0,0.45)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      lctx.fill();
    }
    ctx.drawImage(this.lightCanvas, 0, 0);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const pt of lightPoints) {
      const grad = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, pt.r * 0.8);
      grad.addColorStop(0, `rgba(${pt.rgb}, 0.14)`);
      grad.addColorStop(1, `rgba(${pt.rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderInteriorTooltip(
    ctx: CanvasRenderingContext2D,
    layout: BuildingInteriorLayout,
    town: TownState,
    controller: GameController,
    hoverTile: { x: number; y: number } | null,
    viewW: number,
    viewH: number
  ): void {
    const isTouch =
      viewW <= 640 ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(hover: none) and (pointer: coarse)').matches);
    let text = '';
    const near = controller.getNearbyTownInteraction();
    if (near) {
      const cleanLabel = isTouch
        ? near.label.replace(/\s*\(Press[^)]*\)/gi, '').trim()
        : near.label;
      text = isTouch ? `Tap: ${cleanLabel}` : `[E] ${near.label}`;
    }

    if (hoverTile) {
      const placed = controller.isInsideStronghold() ? [] : controller.getPlacedInteriorNpcs(layout.buildingId);
      const npc = placed.find((pn) => pn.x === hoverTile.x && pn.y === hoverTile.y);
      if (npc) {
        text = `${isTouch ? 'Tap' : 'Click'} to Talk: ${npc.npc.name} — ${npc.npc.title}`;
      } else if (isInteriorExitTile(layout, hoverTile.x, hoverTile.y)) {
        text = isTouch ? `Exit to ${town.name} Streets` : `Exit to ${town.name} Streets [Esc]`;
      } else {
        const st = findInteriorStationAt(layout, hoverTile.x, hoverTile.y);
        if (st) {
          text = `${isTouch ? 'Tap' : 'Click'} to Use: ${st.label}`;
        } else {
          const hoveredProp = layout.props.find((p) => p.x === hoverTile.x && p.y === hoverTile.y && p.label);
          if (hoveredProp?.label) {
            text = hoveredProp.label;
          }
        }
      }
    }

    if (!text) {
      text = isTouch
        ? `Tap counters or NPCs · Walk south to exit to ${town.name}`
        : `Walk to counters, tables & seated NPCs · Walk south or press [Esc] to exit to ${town.name}`;
    }

    ctx.font = isTouch ? 'bold 11px monospace' : 'bold 12px monospace';
    const maxW = Math.max(120, viewW - 20);
    const w = Math.min(640, maxW, ctx.measureText(text).width + 20);
    const x = 10;
    const y = viewH - 36;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.88)';
    ctx.fillRect(x, y, w, 26);
    ctx.strokeStyle = near ? '#ffd859' : 'rgba(162, 184, 214, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, 26);
    ctx.fillStyle = near ? '#ffe794' : '#d8e3f2';
    ctx.textAlign = 'left';
    ctx.fillText(text, x + 10, y + 17, w - 20);
  }
}
