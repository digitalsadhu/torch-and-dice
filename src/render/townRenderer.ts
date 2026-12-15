import { GameController } from '../engine/gameController';
import { getCurrentTown } from '../engine/world';
import { BuildingId, PartyMember, TimeOfDay, TownState } from '../engine/types';
import { getSpriteAtlas, SpriteKey } from './sprites';
import { getTownSprites } from './townSprites';

export type TownHotspotKind =
  | { kind: 'building'; buildingId: BuildingId }
  | { kind: 'quests' }
  | { kind: 'map' }
  | { kind: 'overview' }
  | { kind: 'dungeon'; dungeonId: string };

export interface TownHotspot {
  id: string;
  label: string;
  sublabel: string;
  x: number;
  y: number;
  w: number;
  h: number;
  action: TownHotspotKind;
}

const TILE = 32; // 16x16 crisp 2x pixel scale fits the full twilight village square comfortably!

export class TownRenderer {
  public hotspots: TownHotspot[] = [];
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private currentTod: TimeOfDay = 'dawn';

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    this.lightCtx = this.lightCanvas.getContext('2d')!;
  }

  public hitTest(px: number, py: number): TownHotspot | null {
    for (const h of this.hotspots) {
      if (px >= h.x && px <= h.x + h.w && py >= h.y && py <= h.y + h.h) {
        return h;
      }
    }
    return null;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    controller: GameController,
    now: number,
    viewW: number,
    viewH: number,
    hoverPos: { x: number; y: number } | null,
    selectedHotspotId: string | null = null
  ): void {
    const town = getCurrentTown(controller.state);
    if (!town) return;
    const tod = controller.getTimeOfDay();
    this.currentTod = tod;

    if (this.lightCanvas.width !== Math.max(1, Math.floor(viewW)) ||
        this.lightCanvas.height !== Math.max(1, Math.floor(viewH))) {
      this.lightCanvas.width = Math.max(1, Math.floor(viewW));
      this.lightCanvas.height = Math.max(1, Math.floor(viewH));
    }

    const ts = getTownSprites();
    const atlas = getSpriteAtlas();
    const isKeep = town.style === 'keep';
    const flicker = 0.92 + Math.sin(now * 0.009) * 0.05 + Math.sin(now * 0.021) * 0.03;

    const cols = Math.ceil(viewW / TILE) + 1;
    const rows = Math.ceil(viewH / TILE) + 1;
    const cx = Math.floor(viewW / 2);
    const cy = Math.floor(viewH * 0.54);

    // 1. Tile Ground: Dusk Grass (Village) or Flagstone Courtyard (Keep)
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const px = gx * TILE;
        const py = gy * TILE;
        const hash = (gx * 17 + gy * 31) % 11;
        if (isKeep) {
          const sp = hash % 3 === 0 ? ts.cobble_1 : ts.cobble_0;
          ctx.drawImage(sp, 0, 0, 16, 16, px, py, TILE, TILE);
        } else {
          const sp = hash === 0 ? ts.grass_flower : hash % 2 === 0 ? ts.grass_0 : ts.grass_1;
          ctx.drawImage(sp, 0, 0, 16, 16, px, py, TILE, TILE);
        }
      }
    }

    // 2. Central Road (North Dungeon Arch -> Town Square -> South Road)
    const roadX = Math.floor((cx - TILE) / TILE) * TILE;
    for (let py = TILE; py < viewH; py += TILE) {
      ctx.drawImage(ts.dirt_path, 0, 0, 16, 16, roadX, py, TILE, TILE);
      ctx.drawImage(ts.dirt_path, 0, 0, 16, 16, roadX + TILE, py, TILE, TILE);
    }

    // 3. Cobblestone Town Plaza
    const sqLeft = Math.floor((cx - 112) / TILE) * TILE;
    const sqTop = Math.floor((cy - 68) / TILE) * TILE;
    const sqCols = 7;
    const sqRows = 5;
    for (let ry = 0; ry < sqRows; ry++) {
      for (let rx = 0; rx < sqCols; rx++) {
        const sp = (rx + ry) % 3 === 0 ? ts.cobble_1 : ts.cobble_0;
        ctx.drawImage(sp, 0, 0, 16, 16, sqLeft + rx * TILE, sqTop + ry * TILE, TILE, TILE);
      }
    }
    ctx.strokeStyle = 'rgba(14, 19, 27, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(sqLeft, sqTop, sqCols * TILE, sqRows * TILE);

    // 4. Perimeter Pine Trees (Village) OR Keep Battlements (Ironford Keep)
    if (isKeep) {
      for (let px = 0; px < viewW; px += TILE) {
        if (px < cx - 72 || px > cx + 48) {
          ctx.drawImage(ts.keep_battlement, 0, 0, 16, 16, px, 0, TILE, TILE);
        }
        ctx.drawImage(ts.keep_battlement, 0, 0, 16, 16, px, viewH - TILE, TILE, TILE);
      }
    } else {
      const borderTrees: Array<[number, number]> = [
        [16, 12],
        [56, 8],
        [98, 16],
        [viewW - 48, 12],
        [viewW - 92, 8],
        [viewW - 134, 18],
        [12, 84],
        [viewW - 44, 88],
        [14, viewH - 54],
        [58, viewH - 44],
        [viewW - 48, viewH - 52],
        [viewW - 94, viewH - 44],
      ];
      for (const [tx, ty] of borderTrees) {
        ctx.drawImage(ts.pine_tree, 0, 0, 16, 16, tx, ty, 38, 38);
      }
      // Wooden village fence along south edge
      for (let fx = 96; fx < viewW - 110; fx += TILE) {
        if (fx > cx - 44 && fx < cx + 24) continue;
        ctx.drawImage(ts.fence_h, 0, 0, 16, 16, fx, viewH - 36, TILE, TILE);
      }
    }

    // Collect interactive hotspots + lantern light positions
    this.hotspots = [];
    const lightPoints: Array<{ x: number; y: number; r: number; rgb: string }> = [];

    // 5. North Town Gate (Leads out to the Borderlands World Map)
    const gateX = cx - 64;
    const gateY = 14;
    const gateW = 128;
    const gateH = 56;
    this.drawTownNorthGate(ctx, gateX, gateY, gateW, gateH, isKeep, now);
    lightPoints.push(
      { x: gateX + 18, y: gateY + 34, r: 85 * flicker, rgb: '255, 182, 74' },
      { x: gateX + gateW - 18, y: gateY + 34, r: 85 * flicker, rgb: '255, 182, 74' }
    );
    this.hotspots.push({
      id: 'north_gate',
      label: isKeep ? 'Keep North Gatehouse' : `${town.name} North Gate`,
      sublabel: 'Click to leave town and open the Borderlands World Map',
      x: gateX,
      y: gateY,
      w: gateW,
      h: gateH,
      action: { kind: 'map' },
    });

    // 6. Core Buildings + Visual Lv 1 -> Lv 2 -> Lv 3 Evolution!
    const tav = town.buildings.tavern;
    const outf = town.buildings.outfitter;
    const chap = town.buildings.temple;
    const watch = town.buildings.watch;
    const apoth = town.buildings.apothecary;
    const emp = town.buildings.emporium;
    const bank = town.buildings.bank;
    const house = town.buildings.house;

    const currDay = controller.state.world.day;

    // West-North: Tavern
    const tavRect = { x: Math.max(16, cx - 236), y: cy - 112, w: 112, h: 86 };
    this.drawPixelBuilding(ctx, tavRect, 'tavern', tav.level, tav.name, isKeep, now);
    ctx.drawImage(ts.barrel_stack, 0, 0, 16, 16, tavRect.x - 10, tavRect.y + tavRect.h - 24, 28, 28);
    if (tav.construction) {
      this.drawScaffoldingOverlay(ctx, tavRect, Math.max(1, tav.construction.completeDay - currDay), tav.construction.targetLevel, now);
    }
    lightPoints.push({ x: tavRect.x + tavRect.w / 2, y: tavRect.y + tavRect.h - 18, r: 120 * flicker, rgb: '255, 185, 78' });
    this.hotspots.push({
      id: 'tavern',
      label: tav.construction
        ? `${tav.name} (Upgrading to Lv ${tav.construction.targetLevel} — ${Math.max(1, tav.construction.completeDay - currDay)}d left)`
        : `${tav.name} (Lv ${tav.level})`,
      sublabel: tav.construction
        ? `Completes Day ${tav.construction.completeDay} — click to enter Tavern`
        : 'Click to rest overnight, recruit heroes, hire retainers & carouse',
      ...tavRect,
      action: { kind: 'building', buildingId: 'tavern' },
    });

    // West-South: Outfitter
    const outRect = { x: Math.max(16, cx - 232), y: cy + 16, w: 108, h: 80 };
    this.drawPixelBuilding(ctx, outRect, 'outfitter', outf.level, outf.name, isKeep, now);
    ctx.drawImage(ts.weapon_rack, 0, 0, 16, 16, outRect.x + outRect.w - 4, outRect.y + outRect.h - 30, 30, 30);
    if (outf.construction) {
      this.drawScaffoldingOverlay(ctx, outRect, Math.max(1, outf.construction.completeDay - currDay), outf.construction.targetLevel, now);
    }
    lightPoints.push({ x: outRect.x + outRect.w / 2, y: outRect.y + outRect.h - 16, r: 105 * flicker, rgb: '255, 175, 72' });
    this.hotspots.push({
      id: 'outfitter',
      label: outf.construction
        ? `${outf.name} (Upgrading to Lv ${outf.construction.targetLevel} — ${Math.max(1, outf.construction.completeDay - currDay)}d left)`
        : `${outf.name} (Lv ${outf.level})`,
      sublabel: outf.construction
        ? `Completes Day ${outf.construction.completeDay} — click to enter Outfitter`
        : 'Click to buy delving supplies, arms & armor',
      ...outRect,
      action: { kind: 'building', buildingId: 'outfitter' },
    });

    // East-North: Chapel & Sage
    const chapRect = { x: Math.min(viewW - 130, cx + 124), y: cy - 112, w: 112, h: 88 };
    this.drawPixelBuilding(ctx, chapRect, 'temple', chap.level, chap.name, isKeep, now);
    if (chap.construction) {
      this.drawScaffoldingOverlay(ctx, chapRect, Math.max(1, chap.construction.completeDay - currDay), chap.construction.targetLevel, now);
    }
    lightPoints.push({ x: chapRect.x + chapRect.w / 2, y: chapRect.y + chapRect.h - 20, r: 125 * flicker, rgb: '255, 215, 115' });
    this.hotspots.push({
      id: 'temple',
      label: chap.construction
        ? `${chap.name} (Upgrading to Lv ${chap.construction.targetLevel} — ${Math.max(1, chap.construction.completeDay - currDay)}d left)`
        : `${chap.name} (Lv ${chap.level})`,
      sublabel: chap.construction
        ? `Completes Day ${chap.construction.completeDay} — click to enter Chapel`
        : 'Click to identify magic relics & tithe for blessings',
      ...chapRect,
      action: { kind: 'building', buildingId: 'temple' },
    });

    // East-South: Hall of the Fallen Graveyard
    const gravRect = { x: Math.min(viewW - 128, cx + 124), y: cy + 18, w: 110, h: 78 };
    this.drawGraveyard(ctx, gravRect, controller.state.fallen.length, ts);
    this.hotspots.push({
      id: 'graveyard',
      label: `Hall of the Fallen (${controller.state.fallen.length})`,
      sublabel: 'Click to view memorial stones for fallen adventurers',
      ...gravRect,
      action: { kind: 'building', buildingId: 'graveyard' },
    });

    // North-West Constructible Plot: Town Watch & Palisade
    const watchRect = { x: Math.max(24, cx - 210), y: 22, w: 94, h: 66 };
    if (watch && watch.level > 0) {
      this.drawWatchtower(ctx, watchRect, watch.level, ts);
      lightPoints.push({ x: watchRect.x + watchRect.w / 2, y: watchRect.y + 18, r: 90 * flicker, rgb: '255, 165, 66' });
    } else {
      this.drawEmptyPlot(ctx, watchRect, 'WATCH PLOT', watch?.construction ? 'BUILDING...' : '350 GP', ts);
    }
    if (watch?.construction) {
      this.drawScaffoldingOverlay(ctx, watchRect, Math.max(1, watch.construction.completeDay - currDay), watch.construction.targetLevel, now);
    }
    this.hotspots.push({
      id: 'watch',
      label: watch?.construction
        ? `Town Watch (Building Lv ${watch.construction.targetLevel} — ${Math.max(1, watch.construction.completeDay - currDay)}d left)`
        : watch && watch.level > 0
          ? `Town Watch (Lv ${watch.level})`
          : 'Empty Plot: Town Watch (350 GP · 2d)',
      sublabel: watch?.construction
        ? `Under construction — finishes Day ${watch.construction.completeDay}`
        : watch && watch.level > 0
          ? 'Click to inspect garrison Threat protection & upgrade'
          : 'Click to construct the Town Watch & Palisade',
      ...watchRect,
      action: { kind: 'building', buildingId: 'watch' },
    });

    // North-East Constructible Plot: Alchemist Apothecary
    const apothRect = { x: Math.min(viewW - 118, cx + 116), y: 22, w: 94, h: 66 };
    if (apoth && apoth.level > 0) {
      this.drawPixelBuilding(ctx, apothRect, 'apothecary', apoth.level, 'Apothecary', isKeep, now);
      ctx.drawImage(ts.herb_garden, 0, 0, 16, 16, apothRect.x - 16, apothRect.y + apothRect.h - 24, 26, 26);
      lightPoints.push({ x: apothRect.x + apothRect.w / 2, y: apothRect.y + apothRect.h - 14, r: 95 * flicker, rgb: '125, 240, 165' });
    } else {
      this.drawEmptyPlot(ctx, apothRect, 'APOTHECARY', apoth?.construction ? 'BUILDING...' : '300 GP', ts);
    }
    if (apoth?.construction) {
      this.drawScaffoldingOverlay(ctx, apothRect, Math.max(1, apoth.construction.completeDay - currDay), apoth.construction.targetLevel, now);
    }
    this.hotspots.push({
      id: 'apothecary',
      label: apoth?.construction
        ? `Apothecary (Building Lv ${apoth.construction.targetLevel} — ${Math.max(1, apoth.construction.completeDay - currDay)}d left)`
        : apoth && apoth.level > 0
          ? `Apothecary (Lv ${apoth.level})`
          : 'Empty Plot: Apothecary (300 GP · 2d)',
      sublabel: apoth?.construction
        ? `Under construction — finishes Day ${apoth.construction.completeDay}`
        : apoth && apoth.level > 0
          ? 'Click to buy discounted Healing Potions & Antidotes'
          : 'Click to construct the Alchemist Apothecary',
      ...apothRect,
      action: { kind: 'building', buildingId: 'apothecary' },
    });

    // South-West Constructible Plot: Arcane Emporium (Magic Shop & Scroll Scriptorium)
    const empRect = {
      x: Math.max(16, cx - 236),
      y: Math.min(viewH - 76, cy + 112),
      w: 98,
      h: 66,
    };
    if (emp && emp.level > 0) {
      this.drawPixelBuilding(ctx, empRect, 'emporium', emp.level, 'Emporium', isKeep, now);
      lightPoints.push({
        x: empRect.x + empRect.w / 2,
        y: empRect.y + empRect.h - 14,
        r: 105 * flicker,
        rgb: '175, 130, 255',
      });
    } else {
      this.drawEmptyPlot(ctx, empRect, 'EMPORIUM', emp?.construction ? 'BUILDING...' : '400 GP', ts);
    }
    if (emp?.construction) {
      this.drawScaffoldingOverlay(
        ctx,
        empRect,
        Math.max(1, emp.construction.completeDay - currDay),
        emp.construction.targetLevel,
        now
      );
    }
    this.hotspots.push({
      id: 'emporium',
      label: emp?.construction
        ? `Arcane Emporium (Building Lv ${emp.construction.targetLevel} — ${Math.max(1, emp.construction.completeDay - currDay)}d left)`
        : emp && emp.level > 0
          ? `Arcane Emporium (Lv ${emp.level})`
          : 'Empty Plot: Arcane Emporium (400 GP · 2d)',
      sublabel: emp?.construction
        ? `Under construction — finishes Day ${emp.construction.completeDay}`
        : emp && emp.level > 0
          ? 'Click to browse rare magic curios & scribe arcane scrolls'
          : 'Click to construct the Arcane Emporium',
      ...empRect,
      action: { kind: 'building', buildingId: 'emporium' },
    });

    // South-Center-West Constructible Plot: Player House / Guildhouse / Manor!
    const houseRect = {
      x: Math.max(122, cx - 126),
      y: Math.min(viewH - 76, cy + 112),
      w: 94,
      h: 66,
    };
    const houseTitle =
      (house?.level ?? 0) >= 3
        ? 'Manor'
        : (house?.level ?? 0) === 2
          ? 'Guildhouse'
          : 'Cottage';
    if (house && house.level > 0) {
      this.drawPixelBuilding(ctx, houseRect, 'house', house.level, houseTitle, isKeep, now);
      lightPoints.push({
        x: houseRect.x + houseRect.w / 2,
        y: houseRect.y + houseRect.h - 14,
        r: 105 * flicker,
        rgb: '255, 198, 108',
      });
    } else {
      this.drawEmptyPlot(ctx, houseRect, 'HOUSE PLOT', house?.construction ? 'BUILDING...' : '500 GP', ts);
    }
    if (house?.construction) {
      this.drawScaffoldingOverlay(
        ctx,
        houseRect,
        Math.max(1, house.construction.completeDay - currDay),
        house.construction.targetLevel,
        now
      );
    }
    this.hotspots.push({
      id: 'house',
      label: house?.construction
        ? `Player House (Building Lv ${house.construction.targetLevel} — ${Math.max(1, house.construction.completeDay - currDay)}d left)`
        : house && house.level > 0
          ? `${houseTitle} (Lv ${house.level})`
          : 'Estate For Sale: Buy House (500 GP · 2d)',
      sublabel: house?.construction
        ? `Under construction — finishes Day ${house.construction.completeDay}`
        : house && house.level > 0
          ? 'Click to stash gear (0 cn), rest free & manage reserve heroes'
          : 'Click to buy a deed and build your own Adventurer’s Cottage',
      ...houseRect,
      action: { kind: 'building', buildingId: 'house' },
    });

    // South-East Building: Borderland Bank & Vault (Gold Strongbox)
    const bankRect = {
      x: Math.min(viewW - 114, cx + 106),
      y: Math.min(viewH - 76, cy + 112),
      w: 102,
      h: 66,
    };
    if (bank && bank.level > 0) {
      this.drawPixelBuilding(ctx, bankRect, 'bank', bank.level, 'Bank & Vault', isKeep, now);
      lightPoints.push({
        x: bankRect.x + bankRect.w / 2,
        y: bankRect.y + bankRect.h - 14,
        r: 100 * flicker,
        rgb: '255, 210, 95',
      });
    }
    if (bank?.construction) {
      this.drawScaffoldingOverlay(
        ctx,
        bankRect,
        Math.max(1, bank.construction.completeDay - currDay),
        bank.construction.targetLevel,
        now
      );
    }
    this.hotspots.push({
      id: 'bank',
      label: bank?.construction
        ? `Borderland Bank (Upgrading Lv ${bank.construction.targetLevel} — ${Math.max(1, bank.construction.completeDay - currDay)}d left)`
        : `Borderland Bank & Vault (Lv ${bank?.level ?? 1})`,
      sublabel: 'Click to deposit/withdraw gold coins (0 cn weight in vault)',
      ...bankRect,
      action: { kind: 'building', buildingId: 'bank' },
    });

    // 6b. Interactive Town Square Landmarks: Quest Notice Board & Borderlands Road Signpost
    const townQuests = Object.values(controller.state.world.quests).filter((q) => q.townId === town.id);
    const questAlertCount = townQuests.filter((q) => q.status === 'available' || q.status === 'completed').length;
    const boardRect = { x: cx - 94, y: sqTop - 16, w: 40, h: 40 };
    ctx.drawImage(ts.notice_board, 0, 0, 16, 16, boardRect.x, boardRect.y, boardRect.w, boardRect.h);
    if (questAlertCount > 0) {
      const pulse = Math.round(Math.sin(now * 0.008) * 2);
      ctx.fillStyle = '#0e131b';
      ctx.fillRect(boardRect.x + 12, boardRect.y - 14 + pulse, 16, 15);
      ctx.fillStyle = '#ffd859';
      ctx.fillRect(boardRect.x + 13, boardRect.y - 13 + pulse, 14, 13);
      ctx.fillStyle = '#141923';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('!', boardRect.x + 20, boardRect.y - 3 + pulse);
      ctx.textAlign = 'start';
    }
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090c12';
    ctx.fillText('QUESTS', boardRect.x + boardRect.w / 2 + 1, boardRect.y + boardRect.h + 9);
    ctx.fillStyle = questAlertCount > 0 ? '#ffd859' : '#b8c5d9';
    ctx.fillText('QUESTS', boardRect.x + boardRect.w / 2, boardRect.y + boardRect.h + 8);
    ctx.textAlign = 'start';
    this.hotspots.push({
      id: 'quests',
      label: questAlertCount > 0 ? `Quest Notice Board (${questAlertCount} Notice!)` : 'Quest Notice Board',
      sublabel: 'Click to view town bounties, contracts & rewards',
      ...boardRect,
      action: { kind: 'quests' },
    });

    const signRect = { x: cx + 44, y: Math.min(viewH - 72, cy + 118), w: 42, h: 42 };
    ctx.drawImage(ts.road_signpost, 0, 0, 16, 16, signRect.x, signRect.y, signRect.w, signRect.h);
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090c12';
    ctx.fillText('WORLD MAP', signRect.x + signRect.w / 2 + 1, signRect.y + signRect.h + 9);
    ctx.fillStyle = '#9ddcff';
    ctx.fillText('WORLD MAP', signRect.x + signRect.w / 2, signRect.y + signRect.h + 8);
    ctx.textAlign = 'start';
    this.hotspots.push({
      id: 'map',
      label: 'Borderlands Crossroads Signpost',
      sublabel: 'Click to open the Region Map & travel between towns',
      ...signRect,
      action: { kind: 'map' },
    });

    // 7. Street Lanterns flanking the Town Square
    const lanternPositions: Array<[number, number]> = [
      [sqLeft - 6, sqTop - 10],
      [sqLeft + sqCols * TILE - 22, sqTop - 10],
      [sqLeft - 6, sqTop + sqRows * TILE - 22],
      [sqLeft + sqCols * TILE - 22, sqTop + sqRows * TILE - 22],
    ];
    for (const [lx, ly] of lanternPositions) {
      ctx.drawImage(ts.lantern_post, 0, 0, 16, 16, lx, ly, 28, 28);
      lightPoints.push({ x: lx + 14, y: ly + 8, r: 95 * flicker, rgb: '255, 190, 82' });
    }

    // 8. Strolling Townsfolk & Guards (Villagers head indoors at Night; Guard carries a torch at Dusk/Night!)
    const guardX = cx - 72 + Math.round(Math.sin(now * 0.00055) * 44);
    const guardY = sqTop + sqRows * TILE + 2;
    const gBob = Math.floor(now / 360) % 2 === 0 ? 0 : -2;
    if (isKeep || (watch?.level ?? 0) > 0) {
      ctx.drawImage(ts.guard, 0, 0, 16, 16, guardX, guardY + gBob, 30, 30);
      if (tod === 'dusk' || tod === 'night') {
        // Guard's patrol torch flame + warm moving light pool
        ctx.fillStyle = '#ff9c38';
        ctx.fillRect(guardX + 24, guardY + gBob + 8, 4, 5);
        ctx.fillStyle = '#ffe580';
        ctx.fillRect(guardX + 25, guardY + gBob + 9, 2, 3);
        lightPoints.push({
          x: guardX + 26,
          y: guardY + 12,
          r: (tod === 'night' ? 92 : 72) * flicker,
          rgb: '255, 178, 72',
        });
      }
    }
    if (tod !== 'night') {
      const v1X = sqLeft + 18 + Math.round(Math.cos(now * 0.0004) * 28);
      const v1Y = sqTop + 14;
      ctx.drawImage(ts.villager_a, 0, 0, 16, 16, v1X, v1Y + gBob, 28, 28);

      const v2X = sqLeft + sqCols * TILE - 48;
      const v2Y = sqTop + 26 + Math.round(Math.sin(now * 0.00045) * 20);
      ctx.drawImage(ts.villager_b, 0, 0, 16, 16, v2X, v2Y - gBob, 28, 28);
    }

    // 9. Living Party Heroes & Hirelings gathered in the Cobblestone Square
    const living = controller.getLivingParty();
    const offsets: Array<[number, number]> = [
      [-46, -12],
      [-10, -24],
      [26, -12],
      [-10, 12],
      [-56, 20],
      [34, 20],
    ];
    for (let i = 0; i < living.length; i++) {
      const m = living[i];
      const [ox, oy] = offsets[i] ?? [0, 0];
      const sp = this.memberSpriteKey(m);
      const bob = Math.floor((now + i * 160) / 460) % 2 === 0 ? 0 : -2;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(cx + ox - 13, cy + oy + 16, 26, 5);
      ctx.drawImage(atlas.canvases[sp], 0, 0, 16, 16, cx + ox - 18, cy + oy - 18 + bob, 36, 36);
    }

    // 10. Dynamic 4-Phase Day/Night Lightmap + Warm Lantern Bloom!
    this.applyDayNightLightmap(ctx, viewW, viewH, lightPoints, isKeep, tod);

    // 11. Atmospheric Particles (Sun-motes by Dawn/Day, Golden Fireflies by Dusk, Starlight/Fireflies by Night)
    if (tod === 'day' || tod === 'dawn') {
      ctx.fillStyle = tod === 'dawn' ? 'rgba(255, 222, 168, 0.36)' : 'rgba(255, 252, 224, 0.26)';
      for (let i = 0; i < 8; i++) {
        const fx = Math.round(((i * 119 + now * 0.012 + Math.sin(now * 0.0007 + i) * 26) % viewW + viewW) % viewW);
        const fy = Math.round(((i * 73 + Math.cos(now * 0.0006 + i * 2) * 20) % viewH + viewH) % viewH);
        ctx.fillRect(fx, fy, 2, 2);
      }
    } else {
      const count = tod === 'night' ? 16 : 12;
      for (let i = 0; i < count; i++) {
        const fx = Math.round(((i * 93 + Math.sin(now * 0.0011 + i) * 42) % viewW + viewW) % viewW);
        const fy = Math.round(((i * 67 + Math.cos(now * 0.0009 + i * 2) * 32) % viewH + viewH) % viewH);
        const twinkle = 0.45 + 0.4 * Math.sin(now * 0.004 + i * 1.7);
        ctx.fillStyle =
          tod === 'night' && i % 3 === 0
            ? `rgba(190, 225, 255, ${twinkle.toFixed(2)})`
            : `rgba(255, 232, 130, ${twinkle.toFixed(2)})`;
        ctx.fillRect(fx, fy, 2, 2);
      }
    }

    // 12. Selected Building / Landmark Frame + Hover Highlight & Crisp Tooltip
    if (selectedHotspotId) {
      const sel = this.hotspots.find((h) => h.id === selectedHotspotId);
      if (sel) {
        ctx.strokeStyle = '#62e5ff';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(sel.x - 4, sel.y - 4, sel.w + 8, sel.h + 8);
      }
    }

    if (hoverPos) {
      const hovered = this.hitTest(hoverPos.x, hoverPos.y);
      if (hovered) {
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 2;
        ctx.strokeRect(hovered.x - 3, hovered.y - 3, hovered.w + 6, hovered.h + 6);

        const tip = `${hovered.label} — ${hovered.sublabel}`;
        ctx.font = 'bold 12px monospace';
        const tw = ctx.measureText(tip).width + 20;
        const tx = 12;
        const ty = viewH - 38;
        ctx.fillStyle = 'rgba(13, 18, 29, 0.94)';
        ctx.fillRect(tx, ty, tw, 26);
        ctx.strokeStyle = '#c99a3b';
        ctx.lineWidth = 2;
        ctx.strokeRect(tx, ty, tw, 26);
        ctx.fillStyle = '#ffd859';
        ctx.fillText(tip, tx + 10, ty + 17);
      }
    }

    // Town Title Banner in bottom-right corner
    this.drawSettlementStamp(ctx, town, viewW, viewH);
  }

  private memberSpriteKey(m: PartyMember): SpriteKey {
    if (m.kind === 'hero' && m.heroClass) return m.heroClass;
    return m.hirelingRole === 'porter' ? 'porter' : 'torchbearer';
  }

  private drawTownNorthGate(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    isKeep: boolean,
    now: number
  ): void {
    const fl = Math.floor(now / 160) % 2;
    if (isKeep) {
      // Fortified Stone Gatehouse towers flanking the open road
      ctx.fillStyle = '#3d475c';
      ctx.fillRect(x, y + 6, 36, h - 6);
      ctx.fillRect(x + w - 36, y + 6, 36, h - 6);
      // Overhead stone arch bridge + battlements
      ctx.fillStyle = '#4e5c75';
      ctx.fillRect(x + 28, y + 6, w - 56, 18);
      for (let bx = x + 2; bx < x + w - 8; bx += 14) {
        ctx.fillStyle = '#6c7c99';
        ctx.fillRect(bx, y, 10, 8);
      }
      // Raised iron portcullis teeth
      ctx.fillStyle = '#202736';
      for (let px = x + 40; px < x + w - 38; px += 8) {
        ctx.fillRect(px, y + 22, 3, 9);
      }
      ctx.strokeStyle = '#0e131b';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y + 6, 36, h - 6);
      ctx.strokeRect(x + w - 36, y + 6, 36, h - 6);
    } else {
      // Frontier Timber Palisade Gate Posts + Wooden Crossbeam
      ctx.fillStyle = '#6e4729';
      ctx.fillRect(x + 6, y + 10, 22, h - 10);
      ctx.fillRect(x + w - 28, y + 10, 22, h - 10);
      ctx.fillStyle = '#99663c';
      ctx.fillRect(x + 10, y + 10, 6, h - 10);
      ctx.fillRect(x + w - 24, y + 10, 6, h - 10);
      // Overhead timber lintel beam
      ctx.fillStyle = '#825530';
      ctx.fillRect(x + 2, y + 10, w - 4, 11);
      ctx.fillStyle = '#b07b48';
      ctx.fillRect(x + 4, y + 11, w - 8, 3);
      ctx.strokeStyle = '#0e131b';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, y + 10, w - 4, 11);
    }

    // Warm gate lanterns
    for (const tx of [x + 18, x + w - 18]) {
      ctx.fillStyle = '#e87f2c';
      ctx.fillRect(tx - 4, y + 30 - fl, 8, 8);
      ctx.fillStyle = '#ffe580';
      ctx.fillRect(tx - 2, y + 32 - fl, 4, 4);
    }

    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090c12';
    ctx.fillText('NORTH GATE', x + w / 2 + 1, y + 7);
    ctx.fillStyle = '#9ddcff';
    ctx.fillText('NORTH GATE', x + w / 2, y + 6);
    ctx.textAlign = 'start';
  }

  private drawPixelBuilding(
    ctx: CanvasRenderingContext2D,
    rect: { x: number; y: number; w: number; h: number },
    kind: 'tavern' | 'outfitter' | 'temple' | 'apothecary' | 'emporium' | 'bank' | 'house',
    level: number,
    name: string,
    isKeep: boolean,
    now: number
  ): void {
    const { x, y, w, h } = rect;
    const roofH = Math.floor(h * 0.46);
    const bodyY = y + roofH;
    const bodyH = h - roofH;

    // Ground drop shadow
    ctx.fillStyle = 'rgba(5, 8, 14, 0.48)';
    ctx.fillRect(x + 4, y + h - 4, w + 4, 10);

    // Wall base (evolves from timber/plaster at Lv1 -> stone foundation at Lv2 -> cut stone at Lv3)
    const wallColor =
      kind === 'temple'
        ? '#58647a'
        : kind === 'bank'
          ? '#636c7d'
          : kind === 'house'
            ? level >= 3
              ? '#727c91'
              : level === 2
                ? '#687082'
                : '#967654'
            : kind === 'emporium'
              ? '#4b456b'
              : isKeep || level >= 3
                ? '#657085'
                : kind === 'apothecary'
                  ? '#52495e'
                  : '#8c694a';
    ctx.fillStyle = wallColor;
    ctx.fillRect(x, bodyY, w, bodyH);

    // Stone foundation trim for Lv 2+
    if (level >= 2 || kind === 'temple' || kind === 'emporium' || kind === 'bank') {
      ctx.fillStyle = '#3b4457';
      ctx.fillRect(x, y + h - 10, w, 10);
    }

    // Timber framing beams
    ctx.fillStyle = '#3d2817';
    ctx.fillRect(x, bodyY, 4, bodyH);
    ctx.fillRect(x + w - 4, bodyY, 4, bodyH);
    ctx.fillRect(x, bodyY, w, 3);

    // Roof colors & pixel shingle/thatch stripes
    const roofBase =
      kind === 'tavern'
        ? level >= 2
          ? '#8c4432'
          : '#b58d43'
        : kind === 'outfitter'
          ? level >= 2
            ? '#3d587a'
            : '#7a4a34'
          : kind === 'temple'
            ? '#3b4863'
            : kind === 'bank'
              ? level >= 2
                ? '#9e7424'
                : '#7d5f29'
              : kind === 'house'
                ? level >= 3
                  ? '#2f4b78'
                  : level === 2
                    ? '#7a3434'
                    : '#9c5234'
                : kind === 'emporium'
                  ? level >= 2
                    ? '#4c2c7a'
                    : '#3f2c66'
                  : '#2c5c4a';
    const roofLight =
      kind === 'tavern'
        ? level >= 2
          ? '#ad5a42'
          : '#d4ac59'
        : kind === 'outfitter'
          ? level >= 2
            ? '#52749e'
            : '#996045'
          : kind === 'temple'
            ? '#526387'
            : kind === 'bank'
              ? level >= 2
                ? '#cca03b'
                : '#a8823c'
              : kind === 'house'
                ? level >= 3
                  ? '#456aa6'
                  : level === 2
                    ? '#a34646'
                    : '#bd6944'
                : kind === 'emporium'
                  ? level >= 2
                    ? '#6f47ab'
                    : '#59408c'
                  : '#3e7d65';

    ctx.fillStyle = roofBase;
    ctx.fillRect(x - 5, y + 4, w + 10, roofH - 4);
    // Shingle horizontal courses
    ctx.fillStyle = roofLight;
    for (let sy = y + 8; sy < bodyY - 2; sy += 7) {
      ctx.fillRect(x - 3, sy, w + 6, 3);
    }
    // Roof ridge beam
    ctx.fillStyle = '#e8c47a';
    ctx.fillRect(x - 2, y + 4, w + 4, 3);

    // Chimney + gentle animated pixel smoke on Tavern, Apothecary & Player House
    if (kind === 'tavern' || kind === 'apothecary' || kind === 'house') {
      const chX = x + w - 20;
      ctx.fillStyle = '#475166';
      ctx.fillRect(chX, y - 4, 10, 14);
      ctx.strokeStyle = '#121721';
      ctx.lineWidth = 1;
      ctx.strokeRect(chX, y - 4, 10, 14);
      for (let i = 0; i < 3; i++) {
        const p = ((now * 0.0007 + i * 0.33) % 1);
        const sx = chX + 3 + Math.round(Math.sin(p * 6 + i) * 4);
        const sy = y - 6 - Math.round(p * 18);
        ctx.fillStyle =
          kind === 'apothecary'
            ? `rgba(120, 235, 165, ${(0.55 * (1 - p)).toFixed(2)})`
            : `rgba(195, 205, 220, ${(0.45 * (1 - p)).toFixed(2)})`;
        ctx.fillRect(sx, sy, 5, 5);
      }
    }

    // Chapel Cross / Rose Window
    if (kind === 'temple') {
      const mx = x + Math.floor(w / 2);
      ctx.fillStyle = '#ffd859';
      ctx.fillRect(mx - 2, y - 8, 4, 14);
      ctx.fillRect(mx - 6, y - 4, 12, 4);
      // Glowing stained glass rose
      ctx.fillStyle = '#ffe580';
      ctx.fillRect(mx - 5, y + 14, 10, 10);
      ctx.fillStyle = '#ff9c47';
      ctx.fillRect(mx - 3, y + 16, 6, 6);
    }

    // Arcane Emporium Star Spire & drifting arcane sparks
    if (kind === 'emporium') {
      const mx = x + Math.floor(w / 2);
      ctx.fillStyle = '#b983ff';
      ctx.fillRect(mx - 2, y - 9, 4, 13);
      ctx.fillStyle = '#ffe580';
      ctx.fillRect(mx - 4, y - 7, 8, 3);
      ctx.fillRect(mx - 1, y - 10, 2, 9);
      for (let i = 0; i < 3; i++) {
        const p = (now * 0.001 + i * 0.33) % 1;
        const sx = mx + Math.round(Math.sin(p * 7 + i * 2) * 14);
        const sy = y - 6 - Math.round(p * 14);
        ctx.fillStyle = `rgba(195, 145, 255, ${(0.75 * (1 - p)).toFixed(2)})`;
        ctx.fillRect(sx, sy, 3, 3);
      }
    }

    // Bank Golden Coin Crest above pediment
    if (kind === 'bank') {
      const mx = x + Math.floor(w / 2);
      ctx.fillStyle = '#0e131b';
      ctx.fillRect(mx - 7, y + 10, 14, 14);
      ctx.fillStyle = '#ffd859';
      ctx.fillRect(mx - 5, y + 12, 10, 10);
      ctx.fillStyle = '#b58424';
      ctx.fillRect(mx - 2, y + 14, 4, 6);
    }

    // Lv 3 Player Manor rooftop battlements!
    if (kind === 'house' && level >= 3) {
      for (let bx = x - 2; bx < x + w - 4; bx += 14) {
        ctx.fillStyle = '#8b99b5';
        ctx.fillRect(bx, y - 2, 9, 7);
      }
    }

    // Door
    const dx = x + Math.floor(w / 2) - 9;
    ctx.fillStyle = '#2e1d11';
    ctx.fillRect(dx, y + h - 22, 18, 22);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(dx + 13, y + h - 12, 3, 3);

    // Mullioned Windows (soft sky reflection by Dawn/Day, warm glowing hearthlight by Dusk/Night!)
    const litWindows = this.currentTod === 'dusk' || this.currentTod === 'night';
    const winColor = litWindows
      ? kind === 'apothecary'
        ? '#7dffb2'
        : kind === 'emporium'
          ? '#c792ff'
          : '#ffcf66'
      : kind === 'apothecary'
        ? '#559c78'
        : kind === 'emporium'
          ? '#7f62a8'
          : this.currentTod === 'dawn'
            ? '#9bb4c9'
            : '#7aa4c4';
    for (const wx of [x + 10, x + w - 26]) {
      const wy = bodyY + 10;
      ctx.fillStyle = '#241810';
      ctx.fillRect(wx - 2, wy - 2, 20, 16);
      ctx.fillStyle = winColor;
      ctx.fillRect(wx, wy, 16, 12);
      // Window mullions
      ctx.fillStyle = '#3b2516';
      ctx.fillRect(wx + 7, wy, 2, 12);
      ctx.fillRect(wx, wy + 5, 16, 2);
    }

    // Visual Evolution Banners for Lv 2 and Lv 3!
    if (level >= 2) {
      const banColor = kind === 'temple' ? '#5ea6ff' : kind === 'outfitter' ? '#d9a441' : '#c93b3b';
      for (const bx of [x + 4, x + w - 10]) {
        ctx.fillStyle = banColor;
        ctx.fillRect(bx, bodyY + 3, 6, 16);
        ctx.fillStyle = '#ffe180';
        ctx.fillRect(bx + 2, bodyY + 6, 2, 8);
      }
    }
    if (level >= 3) {
      // Golden crest ornament on Lv 3 grand roof!
      ctx.fillStyle = '#ffe180';
      ctx.fillRect(x + Math.floor(w / 2) - 4, y + 1, 8, 6);
    }

    // Crisp Ink Outlines
    ctx.strokeStyle = '#0e131b';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 5, y + 4, w + 10, roofH - 4);
    ctx.strokeRect(x, bodyY, w, bodyH);

    // Nameplate
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090c12';
    ctx.fillText(`${name.toUpperCase()} L${level}`, x + w / 2 + 1, y - 5);
    ctx.fillStyle = '#f5d782';
    ctx.fillText(`${name.toUpperCase()} L${level}`, x + w / 2, y - 6);
    ctx.textAlign = 'start';
  }

  private drawWatchtower(
    ctx: CanvasRenderingContext2D,
    rect: { x: number; y: number; w: number; h: number },
    level: number,
    ts: ReturnType<typeof getTownSprites>
  ): void {
    const { x, y, w, h } = rect;
    ctx.fillStyle = 'rgba(5, 8, 14, 0.45)';
    ctx.fillRect(x + 4, y + h - 4, w + 4, 8);

    // Stone Watchtower keep
    ctx.fillStyle = level >= 2 ? '#596780' : '#6e5642';
    ctx.fillRect(x + 12, y + 10, w - 24, h - 10);
    // Battlements
    for (let bx = x + 10; bx < x + w - 14; bx += 14) {
      ctx.fillStyle = level >= 2 ? '#7888a6' : '#967452';
      ctx.fillRect(bx, y + 2, 10, 10);
    }
    // Crimson militia banner
    ctx.fillStyle = '#c93b3b';
    ctx.fillRect(x + Math.floor(w / 2) - 5, y + 18, 10, 22);
    ctx.fillStyle = '#ffe180';
    ctx.fillRect(x + Math.floor(w / 2) - 2, y + 22, 4, 10);

    // Torch on tower roof
    ctx.fillStyle = '#ff9d3b';
    ctx.fillRect(x + 20, y - 2, 6, 8);
    ctx.fillStyle = '#ffe580';
    ctx.fillRect(x + 22, y, 2, 4);

    // Guard stationed out front
    ctx.drawImage(ts.guard, 0, 0, 16, 16, x + w - 24, y + h - 26, 26, 26);

    ctx.strokeStyle = '#0e131b';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 12, y + 10, w - 24, h - 10);

    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f5d782';
    ctx.fillText(`WATCH L${level}`, x + w / 2, y - 4);
    ctx.textAlign = 'start';
  }

  private drawScaffoldingOverlay(
    ctx: CanvasRenderingContext2D,
    rect: { x: number; y: number; w: number; h: number },
    daysLeft: number,
    targetLevel: number,
    now: number
  ): void {
    const { x, y, w, h } = rect;
    // Wooden vertical scaffolding poles
    ctx.fillStyle = '#8f6234';
    ctx.fillRect(x + 2, y + 6, 4, h - 6);
    ctx.fillRect(x + w - 6, y + 6, 4, h - 6);
    ctx.fillStyle = '#bd894b';
    ctx.fillRect(x + 3, y + 6, 2, h - 6);
    ctx.fillRect(x + w - 5, y + 6, 2, h - 6);

    // Horizontal timber catwalk planks
    for (const py of [y + Math.floor(h * 0.38), y + Math.floor(h * 0.72)]) {
      ctx.fillStyle = '#5c3c1e';
      ctx.fillRect(x - 2, py, w + 4, 5);
      ctx.fillStyle = '#a8763e';
      ctx.fillRect(x - 1, py + 1, w + 2, 2);
    }

    // Diagonal cross-brace
    ctx.strokeStyle = '#9c6c38';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 4, y + Math.floor(h * 0.72));
    ctx.lineTo(x + w - 4, y + Math.floor(h * 0.38));
    ctx.stroke();

    // Animated hammering sawdust/sparks
    const phase = (now * 0.004) % 1;
    if (phase < 0.45) {
      const sx = x + Math.floor(w * 0.65);
      const sy = y + Math.floor(h * 0.44);
      const rise = Math.round(phase * 14);
      ctx.fillStyle = '#ffe580';
      ctx.fillRect(sx - rise, sy - rise, 3, 3);
      ctx.fillRect(sx + rise, sy - Math.floor(rise * 0.7), 2, 2);
      ctx.fillStyle = '#ff9d3b';
      ctx.fillRect(sx + Math.floor(rise * 0.4), sy - rise - 3, 2, 2);
    }

    // Countdown pill badge at bottom center of building
    const badge = `L${targetLevel} · ${daysLeft}d`;
    ctx.font = 'bold 10px monospace';
    const bw = Math.ceil(ctx.measureText(badge).width) + 10;
    const bx = Math.round(x + (w - bw) / 2);
    const by = y + h - 16;
    ctx.fillStyle = 'rgba(22, 16, 8, 0.92)';
    ctx.fillRect(bx, by, bw, 15);
    ctx.strokeStyle = '#f5a623';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx, by, bw, 15);
    ctx.fillStyle = '#ffd859';
    ctx.textAlign = 'center';
    ctx.fillText(badge, x + w / 2, by + 11);
    ctx.textAlign = 'start';
  }

  private drawEmptyPlot(
    ctx: CanvasRenderingContext2D,
    rect: { x: number; y: number; w: number; h: number },
    title: string,
    costLabel: string,
    ts: ReturnType<typeof getTownSprites>
  ): void {
    const { x, y, w, h } = rect;
    ctx.fillStyle = 'rgba(20, 28, 36, 0.55)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(201, 154, 59, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);

    ctx.drawImage(ts.empty_plot, 0, 0, 16, 16, x + Math.floor(w / 2) - 16, y + 10, 32, 32);

    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b9c4d6';
    ctx.fillText(title, x + w / 2, y + h - 14);
    ctx.fillStyle = '#ffd859';
    ctx.fillText(`BUILD ${costLabel}`, x + w / 2, y + h - 4);
    ctx.textAlign = 'start';
  }

  private drawGraveyard(
    ctx: CanvasRenderingContext2D,
    rect: { x: number; y: number; w: number; h: number },
    fallenCount: number,
    ts: ReturnType<typeof getTownSprites>
  ): void {
    const { x, y, w, h } = rect;
    ctx.fillStyle = '#1b2b28';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = '#586780';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);

    // Wrought-iron gate gap on west side
    ctx.fillStyle = '#1b2b28';
    ctx.fillRect(x - 2, y + 24, 6, 26);

    const total = Math.max(3, Math.min(8, fallenCount + 2));
    for (let i = 0; i < total; i++) {
      const col = i % 4;
      const row = Math.floor(i / 4);
      const gx = x + 6 + col * 24;
      const gy = y + 10 + row * 30;
      const sp = i < fallenCount ? ts.gravestone_named : ts.gravestone;
      ctx.drawImage(sp, 0, 0, 16, 16, gx, gy, 24, 24);
    }

    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#b9c4d6';
    ctx.fillText('HALL OF FALLEN', x + w / 2, y - 5);
    ctx.textAlign = 'start';
  }

  private applyDayNightLightmap(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    lights: Array<{ x: number; y: number; r: number; rgb: string }>,
    isKeep: boolean,
    tod: TimeOfDay
  ): void {
    if (tod === 'day') {
      // Bright crisp daylight — gentle sunlit golden wash, lanterns off!
      ctx.save();
      ctx.fillStyle = 'rgba(255, 248, 224, 0.07)';
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();
      return;
    }

    const lctx = this.lightCtx;
    lctx.globalCompositeOperation = 'source-over';
    if (tod === 'dawn') {
      // Rosy-gold borderland sunrise ambient
      lctx.fillStyle = isKeep ? '#e3cfc7' : '#e8d4c8';
    } else if (tod === 'dusk') {
      // Cozy twilight indigo dusk ambient
      lctx.fillStyle = isKeep ? '#65708a' : '#586782';
    } else {
      // Deep moonlit midnight blue
      lctx.fillStyle = isKeep ? '#2c395e' : '#233054';
    }
    lctx.fillRect(0, 0, viewW, viewH);

    const lightCore = tod === 'night' ? 0.96 : tod === 'dusk' ? 0.85 : 0.28;
    const lightMid = tod === 'night' ? 0.45 : tod === 'dusk' ? 0.35 : 0.1;
    const radiusScale = tod === 'night' ? 1.15 : tod === 'dusk' ? 1.0 : 0.72;
    const bloomAlpha = tod === 'night' ? 0.26 : tod === 'dusk' ? 0.16 : 0.05;

    lctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const r = l.r * radiusScale;
      const g = lctx.createRadialGradient(l.x, l.y, 4, l.x, l.y, r);
      g.addColorStop(0, `rgba(${l.rgb}, ${lightCore})`);
      g.addColorStop(0.55, `rgba(${l.rgb}, ${lightMid})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.fillRect(l.x - r, l.y - r, r * 2, r * 2);
    }

    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.lightCanvas, 0, 0, viewW, viewH);

    ctx.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const r = l.r * radiusScale;
      const bg = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, r * 0.48);
      bg.addColorStop(0, `rgba(${l.rgb}, ${bloomAlpha})`);
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(l.x - r * 0.5, l.y - r * 0.5, r, r);
    }
    ctx.restore();
  }

  private drawSettlementStamp(
    ctx: CanvasRenderingContext2D,
    town: TownState,
    viewW: number,
    viewH: number
  ): void {
    const label = `${town.name.toUpperCase()} · ${town.style === 'keep' ? 'BORDERLAND KEEP' : 'BORDERLAND VILLAGE'} · ${this.currentTod.toUpperCase()}`;
    ctx.font = 'bold 11px monospace';
    const w = ctx.measureText(label).width + 18;
    const x = viewW - w - 12;
    const y = viewH - 34;
    ctx.fillStyle = 'rgba(11, 15, 24, 0.86)';
    ctx.fillRect(x, y, w, 24);
    ctx.strokeStyle = '#c99a3b';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, 24);
    ctx.fillStyle = '#ffd859';
    ctx.fillText(label, x + 9, y + 16);
  }
}
