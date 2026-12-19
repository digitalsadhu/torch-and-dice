import { GameController } from '../engine/gameController';
import { HexTerrain } from '../engine/types';
import {
  DUNGEON_HEXES,
  findDungeonAtHex,
  findOverworldPath,
  findPoiAtHex,
  findTownAtHex,
  getHexNeighbors,
  getHexTerrain,
  hexKey,
  isHexPassable,
  OVERWORLD_HEIGHT,
  OVERWORLD_POIS,
  OVERWORLD_WIDTH,
  TERRAIN_META,
  TOWN_HEXES,
} from '../data/overworldMap';
import { getCalendarDate } from '../data/calendar';
import { OVERWORLD_TREASURE_MAPS } from '../data/treasureMaps';
import { MAP_PIN_META } from '../data/overworldSurveys';
import { getSpriteAtlas, SpriteKey } from './sprites';

const SQRT3 = Math.sqrt(3);

export class OverworldRenderer {
  private lastHexR = 26;
  private lastOriginX = 40;
  private lastOriginY = 40;
  private lastViewW = 800;
  private lastViewH = 600;
  /** Current hex radius (initialized lazily: fit-to-screen on desktop, thumb-friendly zoomed-in on mobile). */
  private currentHexR: number | null = null;
  /** Zoom-invariant camera center in multiples of hex radius r. */
  private camU = ((OVERWORLD_WIDTH - 1) * SQRT3) / 2;
  private camV = ((OVERWORLD_HEIGHT - 1) * 1.5) / 2;
  private followParty = true;
  private lastPartyKey = '';
  private cameraInitialized = false;

  private getFitRadius(viewW: number, viewH: number): number {
    const isNarrow = viewW <= 680;
    const padX = isNarrow ? 10 : 28;
    const padY = isNarrow ? 12 : 38;
    const availW = Math.max(160, viewW - padX * 2);
    const availH = Math.max(140, viewH - padY * 2 - 26);
    const rByW = availW / ((OVERWORLD_WIDTH + 0.5) * SQRT3);
    const rByH = availH / (OVERWORLD_HEIGHT * 1.5 + 0.5);
    return Math.max(11, Math.min(34, Math.min(rByW, rByH)));
  }

  private getDefaultRadius(viewW: number, viewH: number): number {
    const fitR = this.getFitRadius(viewW, viewH);
    // On mobile/compact screens, default to large thumb-friendly hexes (~62px wide) centered on the party!
    if (viewW <= 680) {
      return Math.max(fitR, Math.min(40, Math.round(viewW / 8.6)));
    }
    return Math.max(18, fitR);
  }

  private clampCamera(viewW: number, viewH: number, r: number): void {
    const minU = -SQRT3 * 0.65;
    const maxU = (OVERWORLD_WIDTH - 0.5) * SQRT3 + SQRT3 * 0.65;
    const minV = -1.2;
    const maxV = (OVERWORLD_HEIGHT - 1) * 1.5 + 1.3;
    const spanU = maxU - minU;
    const spanV = maxV - minV;
    const usableH = Math.max(100, viewH - 26);
    const halfViewU = viewW / (2 * r);
    const halfViewV = usableH / (2 * r);

    if (spanU <= halfViewU * 2) {
      this.camU = (minU + maxU) / 2;
    } else {
      this.camU = Math.max(minU + halfViewU, Math.min(maxU - halfViewU, this.camU));
    }
    if (spanV <= halfViewV * 2) {
      this.camV = (minV + maxV) / 2;
    } else {
      this.camV = Math.max(minV + halfViewV, Math.min(maxV - halfViewV, this.camV));
    }
  }

  public panBy(dxPx: number, dyPx: number): void {
    if (this.lastHexR <= 0) return;
    this.followParty = false;
    this.camU -= dxPx / this.lastHexR;
    this.camV -= dyPx / this.lastHexR;
    this.clampCamera(this.lastViewW, this.lastViewH, this.lastHexR);
  }

  public zoomBy(factor: number, anchorX?: number, anchorY?: number): void {
    const viewW = this.lastViewW;
    const viewH = this.lastViewH;
    const fitR = this.getFitRadius(viewW, viewH);
    const minR = Math.max(10, fitR);
    const maxR = 54;
    const oldR = this.currentHexR ?? this.getDefaultRadius(viewW, viewH);
    const newR = Math.max(minR, Math.min(maxR, oldR * factor));
    if (Math.abs(newR - oldR) < 0.05) return;

    if (anchorX !== undefined && anchorY !== undefined) {
      const usableH = Math.max(100, viewH - 26);
      const oldOx = viewW / 2 - this.camU * oldR;
      const oldOy = usableH / 2 - this.camV * oldR;
      const worldU = (anchorX - oldOx) / oldR;
      const worldV = (anchorY - oldOy) / oldR;
      this.camU = worldU - (anchorX - viewW / 2) / newR;
      this.camV = worldV - (anchorY - usableH / 2) / newR;
      this.followParty = false;
    }

    this.currentHexR = newR;
    this.clampCamera(viewW, viewH, newR);
  }

  public centerOnParty(): void {
    this.followParty = true;
    const viewW = this.lastViewW;
    const viewH = this.lastViewH;
    if (viewW <= 680) {
      const defR = this.getDefaultRadius(viewW, viewH);
      if ((this.currentHexR ?? defR) < defR * 0.85) {
        this.currentHexR = defR;
      }
    }
  }

  public isZoomedOutOverview(): boolean {
    const fitR = this.getFitRadius(this.lastViewW, this.lastViewH);
    return (this.currentHexR ?? fitR) <= fitR * 1.15;
  }

  private computeLayout(
    viewW: number,
    viewH: number,
    partyHex: { q: number; r: number }
  ): { r: number; ox: number; oy: number } {
    const prevW = this.lastViewW;
    this.lastViewW = viewW;
    this.lastViewH = viewH;

    // Re-initialize default zoom if first frame or crossing mobile/desktop breakpoint
    if (this.currentHexR === null || (prevW <= 680) !== (viewW <= 680)) {
      this.currentHexR = this.getDefaultRadius(viewW, viewH);
      this.followParty = true;
      this.cameraInitialized = false;
    }

    const fitR = this.getFitRadius(viewW, viewH);
    const r = Math.max(Math.max(10, fitR), Math.min(54, this.currentHexR));
    this.currentHexR = r;

    const pKey = `${partyHex.q},${partyHex.r}`;
    if (pKey !== this.lastPartyKey) {
      this.lastPartyKey = pKey;
      this.followParty = true;
    }

    const targetU = (partyHex.q + 0.5 * (partyHex.r & 1)) * SQRT3;
    const targetV = partyHex.r * 1.5;
    if (!this.cameraInitialized) {
      this.camU = targetU;
      this.camV = targetV;
      this.cameraInitialized = true;
    } else if (this.followParty) {
      this.camU += (targetU - this.camU) * 0.22;
      this.camV += (targetV - this.camV) * 0.22;
      if (Math.hypot(targetU - this.camU, targetV - this.camV) < 0.02) {
        this.camU = targetU;
        this.camV = targetV;
      }
    }

    this.clampCamera(viewW, viewH, r);

    const usableH = Math.max(100, viewH - 26);
    const ox = Math.round(viewW / 2 - this.camU * r);
    const oy = Math.round(usableH / 2 - this.camV * r);
    this.lastHexR = r;
    this.lastOriginX = ox;
    this.lastOriginY = oy;
    return { r, ox, oy };
  }

  public hexToPixel(q: number, rRow: number, hexR = this.lastHexR, ox = this.lastOriginX, oy = this.lastOriginY): { x: number; y: number } {
    const x = ox + hexR * SQRT3 * (q + 0.5 * (rRow & 1));
    const y = oy + hexR * 1.5 * rRow;
    return { x, y };
  }

  public screenToHex(px: number, py: number): { q: number; r: number } | null {
    const r = this.lastHexR;
    let best: { q: number; r: number } | null = null;
    let bestDist = r * 1.04;
    for (let row = 0; row < OVERWORLD_HEIGHT; row++) {
      for (let col = 0; col < OVERWORLD_WIDTH; col++) {
        const c = this.hexToPixel(col, row);
        const d = Math.hypot(px - c.x, py - c.y);
        if (d < bestDist) {
          bestDist = d;
          best = { q: col, r: row };
        }
      }
    }
    return best;
  }

  private traceHexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = ((60 * i - 30) * Math.PI) / 180;
      const vx = cx + radius * Math.cos(angle);
      const vy = cy + radius * Math.sin(angle);
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
  }

  private drawTerrainArt(
    ctx: CanvasRenderingContext2D,
    terrain: HexTerrain,
    cx: number,
    cy: number,
    r: number,
    q: number,
    row: number,
    season: string,
    now: number
  ): void {
    const isWinter = season === 'winter';
    const isAutumn = season === 'autumn';
    const hash = (q * 31 + row * 17) % 13;

    // Base seasonal hex fill
    const fillMap: Record<HexTerrain, string> = {
      road: isWinter ? '#787e8a' : '#856b46',
      plains: isWinter ? '#8ca0b5' : isAutumn ? '#7d7a3c' : '#4a7a42',
      forest: isWinter ? '#4c6966' : isAutumn ? '#4c6330' : '#295735',
      hills: isWinter ? '#768291' : '#6c6848',
      swamp: '#314f44',
      desert: '#c9a259',
      mountain: '#565c6b',
      river: '#2c6f9e',
      coast: '#22598a',
      deep_sea: '#122f52',
    };

    this.traceHexPath(ctx, cx, cy, r - 0.5);
    ctx.fillStyle = fillMap[terrain];
    ctx.fill();

    // Subtle top-left bevel highlight
    ctx.strokeStyle =
      terrain === 'deep_sea' ? 'rgba(255,255,255,0.04)' : 'rgba(12, 16, 24, 0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Pixel terrain details inside the hex
    if (terrain === 'plains') {
      ctx.fillStyle = isWinter ? 'rgba(235,245,255,0.45)' : 'rgba(142, 194, 102, 0.35)';
      ctx.fillRect(cx - r * 0.3, cy - r * 0.1 + (hash % 3), 3, 2);
      ctx.fillRect(cx + r * 0.15, cy + r * 0.2, 3, 2);
    } else if (terrain === 'forest') {
      const trees = [
        [-0.3, -0.15],
        [0.22, -0.2],
        [-0.05, 0.2],
      ];
      for (const [ox, oy] of trees) {
        const tx = cx + ox * r;
        const ty = cy + oy * r;
        ctx.fillStyle = '#3a2818';
        ctx.fillRect(tx - 1.5, ty + 3, 3, 4);
        ctx.fillStyle = isWinter ? '#39574e' : isAutumn ? '#8a5c28' : '#1b3f24';
        ctx.beginPath();
        ctx.moveTo(tx, ty - 6);
        ctx.lineTo(tx - 6, ty + 4);
        ctx.lineTo(tx + 6, ty + 4);
        ctx.closePath();
        ctx.fill();
        if (isWinter) {
          ctx.fillStyle = '#dceaff';
          ctx.fillRect(tx - 2, ty - 5, 4, 2);
        }
      }
    } else if (terrain === 'hills') {
      ctx.fillStyle = isWinter ? '#9aa9ba' : '#857d52';
      ctx.beginPath();
      ctx.arc(cx - r * 0.2, cy + r * 0.15, r * 0.34, Math.PI, 0);
      ctx.arc(cx + r * 0.24, cy + r * 0.22, r * 0.28, Math.PI, 0);
      ctx.fill();
    } else if (terrain === 'mountain') {
      // Twin jagged granite peaks with snowcaps
      ctx.fillStyle = '#3a404f';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.52, cy + r * 0.35);
      ctx.lineTo(cx - r * 0.12, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.28, cy + r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#6b7387';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.05, cy + r * 0.38);
      ctx.lineTo(cx + r * 0.26, cy - r * 0.28);
      ctx.lineTo(cx + r * 0.56, cy + r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e6f0ff';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.12, cy - r * 0.45);
      ctx.lineTo(cx - r * 0.25, cy - r * 0.16);
      ctx.lineTo(cx + r * 0.01, cy - r * 0.16);
      ctx.closePath();
      ctx.fill();
    } else if (terrain === 'swamp') {
      ctx.fillStyle = '#1f3830';
      ctx.beginPath();
      ctx.ellipse(cx, cy + r * 0.12, r * 0.44, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5c8248';
      ctx.fillRect(cx - r * 0.3, cy - r * 0.2, 2, 7);
      ctx.fillRect(cx + r * 0.2, cy - r * 0.12, 2, 6);
    } else if (terrain === 'desert') {
      ctx.strokeStyle = 'rgba(255, 232, 168, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, cy + r * 0.1);
      ctx.quadraticCurveTo(cx, cy - r * 0.2, cx + r * 0.45, cy + r * 0.1);
      ctx.stroke();
    } else if (terrain === 'river' || terrain === 'coast' || terrain === 'deep_sea') {
      const wave = Math.sin(now * 0.003 + q * 0.8 + row * 1.1) * 2.5;
      ctx.strokeStyle =
        terrain === 'deep_sea' ? 'rgba(116, 184, 240, 0.16)' : 'rgba(176, 226, 255, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.35 + wave, cy - r * 0.12);
      ctx.lineTo(cx + r * 0.15 + wave, cy - r * 0.12);
      ctx.moveTo(cx - r * 0.15 - wave, cy + r * 0.18);
      ctx.lineTo(cx + r * 0.35 - wave, cy + r * 0.18);
      ctx.stroke();
    } else if (terrain === 'road') {
      // Draw crisp highway links to neighboring road hexes
      ctx.strokeStyle = '#d9be8b';
      ctx.lineWidth = Math.max(3, r * 0.18);
      ctx.lineCap = 'round';
      for (const nb of getHexNeighbors(q, row)) {
        if (getHexTerrain(nb.q, nb.r) === 'road') {
          const nc = this.hexToPixel(nb.q, nb.r, r);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo((cx + nc.x) / 2, (cy + nc.y) / 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = '#e8d0a0';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2, r * 0.11), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    controller: GameController,
    hoverPos: { x: number; y: number } | null
  ): void {
    const ow = controller.getOverworldState();
    const world = controller.state.world;
    const cal = getCalendarDate(world.day);
    const now = performance.now();
    const { r, ox, oy } = this.computeLayout(viewW, viewH, ow.partyHex);

    // Rich antique maritime parchment-slate background
    const bgGrad = ctx.createRadialGradient(viewW / 2, viewH / 2, 40, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.72);
    bgGrad.addColorStop(0, '#182436');
    bgGrad.addColorStop(1, '#0b111c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    // Title Banner (desktop only — on mobile the top bar already displays Hex Atlas & date)
    if (viewW > 640) {
      ctx.fillStyle = '#f2d38a';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `THE ${world.regionName.toUpperCase()} — HEXCRAWL ATLAS (${cal.seasonIcon} ${cal.formattedDate})`,
        viewW / 2,
        20,
        viewW - 24
      );
    }

    const exploredSet = new Set(ow.exploredHexes);
    const discoveredSet = new Set(ow.discoveredDungeons);
    const visitedPoiSet = new Set(ow.visitedPois);
    const hoverHex = hoverPos ? this.screenToHex(hoverPos.x, hoverPos.y) : null;

    // 1. Draw all Hexes + Fog of War
    for (let row = 0; row < OVERWORLD_HEIGHT; row++) {
      for (let col = 0; col < OVERWORLD_WIDTH; col++) {
        const { x: cx, y: cy } = this.hexToPixel(col, row, r, ox, oy);
        const k = hexKey(col, row);
        const isExplored = exploredSet.has(k);
        const terrain = getHexTerrain(col, row);

        if (isExplored || terrain === 'deep_sea') {
          this.drawTerrainArt(ctx, terrain, cx, cy, r, col, row, cal.season, now);
        } else {
          // Fog of War — uncharted parchment clouds
          this.traceHexPath(ctx, cx, cy, r - 0.5);
          ctx.fillStyle = '#151c29';
          ctx.fill();
          ctx.strokeStyle = 'rgba(130, 150, 185, 0.16)';
          ctx.lineWidth = 1;
          ctx.stroke();
          if ((col + row) % 3 === 0) {
            ctx.fillStyle = 'rgba(170, 188, 220, 0.08)';
            ctx.font = 'bold 10px monospace';
            ctx.textAlign = 'center';
            ctx.fillText('?', cx, cy + 3);
          }
        }
      }
    }

    const rationStatus = controller.getOverworldRationStatus();

    // 2. Preview / Active Auto-March Path
    const activePath = controller.getOverworldAutoPath();
    let previewPath: Array<{ q: number; r: number }> = activePath;
    if (
      previewPath.length === 0 &&
      hoverHex &&
      (hoverHex.q !== ow.partyHex.q || hoverHex.r !== ow.partyHex.r) &&
      isHexPassable(hoverHex.q, hoverHex.r, Boolean(ow.hasBoat), Boolean(ow.hasSloop))
    ) {
      previewPath =
        findOverworldPath(
          ow.partyHex.q,
          ow.partyHex.r,
          hoverHex.q,
          hoverHex.r,
          Boolean(ow.hasBoat),
          Boolean(ow.hasSloop)
        ) ?? [];
    }

    if (previewPath.length > 0) {
      let estDays = 0;
      for (const step of previewPath) {
        estDays += TERRAIN_META[getHexTerrain(step.q, step.r)].baseDays;
      }
      const routeOutOfFood =
        rationStatus.level === 'starving' ||
        rationStatus.level === 'empty' ||
        estDays > rationStatus.daysLeft + 0.5;
      const routeLowFood = !routeOutOfFood && estDays > rationStatus.daysLeft;
      const pathStroke = routeOutOfFood
        ? activePath.length > 0
          ? '#ff5b5b'
          : 'rgba(255, 96, 96, 0.88)'
        : routeLowFood
          ? activePath.length > 0
            ? '#ffae42'
            : 'rgba(255, 174, 66, 0.85)'
          : activePath.length > 0
            ? '#ffd859'
            : 'rgba(255, 224, 118, 0.78)';
      const pillColor = routeOutOfFood ? '#ff6464' : routeLowFood ? '#ffae42' : '#ffd859';
      const pillText = routeOutOfFood
        ? `${estDays.toFixed(1)}d · ⚠ NO FOOD!`
        : routeLowFood
          ? `${estDays.toFixed(1)}d · ⚠ LOW FOOD`
          : `${estDays.toFixed(1)}d`;

      ctx.save();
      ctx.strokeStyle = pathStroke;
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      const startP = this.hexToPixel(ow.partyHex.q, ow.partyHex.r, r, ox, oy);
      ctx.moveTo(startP.x, startP.y);
      for (const step of previewPath) {
        const sp = this.hexToPixel(step.q, step.r, r, ox, oy);
        ctx.lineTo(sp.x, sp.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const endP = this.hexToPixel(
        previewPath[previewPath.length - 1].q,
        previewPath[previewPath.length - 1].r,
        r,
        ox,
        oy
      );
      ctx.font = 'bold 10px monospace';
      const pillW = Math.max(40, ctx.measureText(pillText).width + 12);
      const pillX = Math.max(4, Math.min(viewW - pillW - 4, endP.x - pillW / 2));
      const pillY = Math.max(4, endP.y - r - 14);
      ctx.fillStyle = 'rgba(12, 17, 26, 0.92)';
      ctx.fillRect(pillX, pillY, pillW, 15);
      ctx.strokeStyle = pillColor;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(pillX, pillY, pillW, 15);
      ctx.fillStyle = pillColor;
      ctx.textAlign = 'center';
      ctx.fillText(pillText, pillX + pillW / 2, pillY + 11);
      ctx.restore();
    }

    // 3. Hover Hex Highlight
    if (hoverHex) {
      const hc = this.hexToPixel(hoverHex.q, hoverHex.r, r, ox, oy);
      const passable = isHexPassable(hoverHex.q, hoverHex.r, Boolean(ow.hasBoat));
      this.traceHexPath(ctx, hc.x, hc.y, r - 1.5);
      ctx.strokeStyle = passable ? '#ffd859' : '#ff5c5c';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // 4. Discovered Wilderness POIs
    for (const poi of OVERWORLD_POIS) {
      if (!exploredSet.has(hexKey(poi.q, poi.r))) continue;
      const visited = visitedPoiSet.has(poi.id);
      const { x: px, y: py } = this.hexToPixel(poi.q, poi.r, r, ox, oy);
      const isSeaIsland =
        poi.kind === 'sea_smuggler_atoll' ||
        poi.kind === 'sea_wyrm_wreck' ||
        poi.kind === 'sea_storm_beacon' ||
        poi.kind === 'sea_coral_vault';
      if (isSeaIsland) {
        // Sandy atoll / reef island silhouette rising out of the Sea of Dread!
        ctx.save();
        ctx.fillStyle = visited ? '#8a8268' : '#e0c67a';
        ctx.beginPath();
        ctx.ellipse(px, py + 2, r * 0.56, r * 0.34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#62e5ff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.fillStyle = visited ? '#4f6d52' : '#4fa357';
        ctx.beginPath();
        ctx.arc(px - 2, py, r * 0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = `bold ${Math.max(10, Math.floor(r * 0.48))}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          poi.kind === 'sea_storm_beacon'
            ? '🗼'
            : poi.kind === 'sea_wyrm_wreck'
              ? '⚓'
              : poi.kind === 'sea_coral_vault'
                ? '💎'
                : '🏴‍☠️',
          px,
          py - 3
        );
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = visited ? 'rgba(120, 145, 165, 0.65)' : '#62e5ff';
        ctx.fillRect(-5, -5, 10, 10);
        ctx.strokeStyle = '#111722';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-5, -5, 10, 10);
        ctx.restore();
      }
    }

    // Precompute active/ready quest markers for Dungeons and Towns on the World Map!
    const allWorldQuests = Object.values(world.quests);
    const activeQuestDungeonIds = new Set<string>();
    const readyQuestTownIds = new Set<string>();
    const activeInTownQuestTownIds = new Set<string>();
    for (const q of allWorldQuests) {
      if (q.status === 'completed') {
        readyQuestTownIds.add(q.townId);
      } else if (q.status === 'active') {
        if (q.dungeonId && DUNGEON_HEXES[q.dungeonId]) {
          activeQuestDungeonIds.add(q.dungeonId);
        } else {
          activeInTownQuestTownIds.add(q.townId);
        }
      }
    }

    // 5. Discovered Dungeons
    for (const [did, pos] of Object.entries(DUNGEON_HEXES)) {
      if (!discoveredSet.has(did)) continue;
      const d = world.dungeons[did];
      if (!d) continue;
      const { x: dx, y: dy } = this.hexToPixel(pos.q, pos.r, r, ox, oy);
      const isPacified = Boolean(d.bossDefeated);
      const highThreat = !isPacified && (d.threat ?? 0) >= 60;
      const hasActiveQuest = activeQuestDungeonIds.has(did);

      if (hasActiveQuest) {
        const qPulse = 0.55 + 0.4 * Math.sin(now * 0.008 + pos.q);
        ctx.strokeStyle = `rgba(255, 216, 89, ${qPulse.toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(dx, dy, r * 0.64, 0, Math.PI * 2);
        ctx.stroke();
      } else if (highThreat) {
        const pulse = 0.4 + 0.35 * Math.sin(now * 0.008);
        ctx.strokeStyle = `rgba(255, 86, 86, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dx, dy, r * 0.56, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Dungeon entrance arch icon
      ctx.fillStyle = '#141923';
      ctx.beginPath();
      ctx.arc(dx, dy + 2, r * 0.36, Math.PI, 0);
      ctx.lineTo(dx + r * 0.36, dy + r * 0.32);
      ctx.lineTo(dx - r * 0.36, dy + r * 0.32);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = hasActiveQuest ? '#ffd859' : isPacified ? '#66e088' : '#ff6b57';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = isPacified ? '#66e088' : '#ffb8a8';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(isPacified ? '✓' : '⚔', dx, dy + 5);

      if (hasActiveQuest) {
        const bob = Math.round(Math.sin(now * 0.007 + pos.q) * 1.5);
        ctx.fillStyle = '#101622';
        ctx.beginPath();
        ctx.arc(dx + r * 0.36, dy - r * 0.38 + bob, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffd859';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('★', dx + r * 0.36, dy - r * 0.38 + 3.5 + bob);
      }

      const hovered = hoverHex?.q === pos.q && hoverHex?.r === pos.r;
      const partyHere = ow.partyHex.q === pos.q && ow.partyHex.r === pos.r;
      if (hovered || partyHere || (hasActiveQuest && r >= 22)) {
        this.drawPill(ctx, dx, dy + r * 0.72, d.name, hasActiveQuest ? '#ffd859' : isPacified ? '#66e088' : '#ffb8a8');
      }
    }

    // 5c. Active Weathered Treasure Map "X Marks the Spot" Beacons!
    const foundMaps = ow.foundTreasureMaps ?? [];
    const dugMaps = ow.dugTreasureMaps ?? [];
    for (const tm of OVERWORLD_TREASURE_MAPS) {
      if (!foundMaps.includes(tm.id) || dugMaps.includes(tm.id)) continue;
      const { x: tx, y: ty } = this.hexToPixel(tm.q, tm.r, r, ox, oy);
      const pulse = 0.65 + 0.35 * Math.sin(now * 0.009 + tm.q);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 216, 89, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.6;
      const sz = r * 0.36;
      ctx.beginPath();
      ctx.moveTo(tx - sz, ty - sz);
      ctx.lineTo(tx + sz, ty + sz);
      ctx.moveTo(tx + sz, ty - sz);
      ctx.lineTo(tx - sz, ty + sz);
      ctx.stroke();
      ctx.restore();
    }

    // 5d. EX-2 Surveyed Uncharted Micro-Landmarks (subtle compass cairn marker + hover label)
    for (const lm of ow.surveyedLandmarks ?? []) {
      const { x: lx, y: ly } = this.hexToPixel(lm.q, lm.r, r, ox, oy);
      ctx.save();
      ctx.fillStyle = 'rgba(14, 22, 34, 0.85)';
      ctx.beginPath();
      ctx.arc(lx, ly + 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9ef2b4';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#9ef2b4';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✦', lx, ly + 5);
      const hovered = hoverHex?.q === lm.q && hoverHex?.r === lm.r;
      if (hovered) {
        this.drawPill(ctx, lx, ly - r * 0.68, lm.name, '#9ef2b4');
      }
      ctx.restore();
    }

    // 5e. EX-2 Custom Player Map Pins (colored note badge + label on hover)
    for (const pin of ow.mapPins ?? []) {
      const { x: pxPin, y: pyPin } = this.hexToPixel(pin.q, pin.r, r, ox, oy);
      const pm = MAP_PIN_META[pin.icon] ?? MAP_PIN_META.star;
      ctx.save();
      ctx.fillStyle = '#101622';
      ctx.beginPath();
      ctx.arc(pxPin - r * 0.36, pyPin - r * 0.34, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pm.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = pm.color;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pm.glyph, pxPin - r * 0.36, pyPin - r * 0.34 + 3.5);
      const hovered = hoverHex?.q === pin.q && hoverHex?.r === pin.r;
      if (hovered) {
        this.drawPill(ctx, pxPin, pyPin - r * 0.78, `📌 ${pin.label}`, pm.color);
      }
      ctx.restore();
    }

    // 5b. Living World Roamers (Wandering Tinker, Marching Raiders, Monster Bounties, Rival Bands)
    for (const rm of ow.roamers ?? []) {
      if (rm.resolved) continue;
      const { x: rx, y: ry } = this.hexToPixel(rm.q, rm.r, r, ox, oy);
      const pulse = 0.55 + 0.4 * Math.sin(now * 0.008 + rm.q);
      const color =
        rm.kind === 'raider_warband'
          ? '#ff5b5b'
          : rm.kind === 'monster_bounty'
            ? '#ff9d47'
            : rm.kind === 'tinker_wagon'
              ? '#67dcff'
              : '#c89bff';
      const icon =
        rm.kind === 'raider_warband'
          ? '☠'
          : rm.kind === 'monster_bounty'
            ? '★'
            : rm.kind === 'tinker_wagon'
              ? '🛒'
              : '⚑';
      ctx.save();
      ctx.strokeStyle = color;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, r * 0.56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(14, 18, 28, 0.92)';
      ctx.beginPath();
      ctx.arc(rx, ry, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(icon, rx, ry + 4);
      const hovered = hoverHex?.q === rm.q && hoverHex?.r === rm.r;
      if (hovered || (ow.partyHex.q === rm.q && ow.partyHex.r === rm.r)) {
        this.drawPill(ctx, rx, ry - r * 0.72, rm.name, color);
      }
      ctx.restore();
    }

    // 6. Towns & Caravan Destination Beacon
    for (const [tid, pos] of Object.entries(TOWN_HEXES)) {
      const town = world.towns[tid];
      if (!town) continue;
      const { x: tx, y: ty } = this.hexToPixel(pos.q, pos.r, r, ox, oy);
      const isCaravanGoal = ow.activeCaravan?.toTownId === tid;

      if (isCaravanGoal) {
        const pulse = 0.5 + 0.45 * Math.sin(now * 0.008);
        ctx.strokeStyle = `rgba(114, 255, 160, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tx, ty, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Keep / City / Village turret icon
      ctx.fillStyle = '#252c3b';
      ctx.fillRect(tx - 9, ty - 6, 18, 13);
      ctx.fillStyle = town.style === 'city' ? '#ffd859' : town.style === 'keep' ? '#b8c9e0' : '#d69954';
      ctx.fillRect(tx - 10, ty - 9, 5, 5);
      ctx.fillRect(tx - 2.5, ty - 11, 5, 7);
      ctx.fillRect(tx + 5, ty - 9, 5, 5);
      ctx.strokeStyle = '#ffd859';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx - 9, ty - 6, 18, 13);

      const hasTurnIn = readyQuestTownIds.has(tid);
      const hasLocalQuest = activeInTownQuestTownIds.has(tid);
      if (hasTurnIn || hasLocalQuest) {
        const bob = Math.round(Math.sin(now * 0.007 + pos.q) * 1.5);
        const badgeColor = hasTurnIn ? '#69e38a' : '#ffd859';
        ctx.fillStyle = '#101622';
        ctx.beginPath();
        ctx.arc(tx + 12, ty - 11 + bob, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = badgeColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = badgeColor;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(hasTurnIn ? '?' : '★', tx + 12, ty - 7.5 + bob);
      }

      const portMark = pos.isPort ? ' ⚓' : '';
      this.drawPill(
        ctx,
        tx,
        ty + r * 0.74,
        `${town.name}${portMark}`,
        isCaravanGoal ? '#7dffb2' : '#ffd859'
      );
    }

    // 6b. Parked Expedition Cart / Wagon Marker (when unhitched on a hex or shore)
    const expCart = controller.state.cart;
    if (expCart && !expCart.attached && expCart.parkedHex) {
      const { x: cx, y: cy } = this.hexToPixel(expCart.parkedHex.q, expCart.parkedHex.r, r, ox, oy);
      ctx.save();
      ctx.fillStyle = 'rgba(18, 24, 38, 0.92)';
      ctx.beginPath();
      ctx.arc(cx + r * 0.42, cy + r * 0.25, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffae42';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = expCart.tier === 'ironbound_wagon' ? '#f0e6ce' : '#c9883a';
      ctx.fillRect(cx + r * 0.42 - 5, cy + r * 0.25 - 4, 10, 6);
      ctx.fillStyle = '#5a3618';
      ctx.fillRect(cx + r * 0.42 - 4, cy + r * 0.25 + 2, 3, 3);
      ctx.fillRect(cx + r * 0.42 + 1, cy + r * 0.25 + 2, 3, 3);
      this.drawPill(
        ctx,
        cx + r * 0.42,
        cy + r * 0.25 + 16,
        expCart.tier === 'ironbound_wagon' ? 'PARKED WAGON' : 'PARKED CART',
        '#ffae42'
      );
      ctx.restore();
    }

    // 7. Party Token (with Boat/Sloop hull, animated water wake ripples, Cart badge, or Caravan flag!)
    const { x: px, y: py } = this.hexToPixel(ow.partyHex.q, ow.partyHex.r, r, ox, oy);
    const partyTerrain = getHexTerrain(ow.partyHex.q, ow.partyHex.r);
    const onWater = partyTerrain === 'river' || partyTerrain === 'coast' || partyTerrain === 'deep_sea';
    const bob = Math.sin(now * 0.007) * 2;
    const atlas = getSpriteAtlas();
    const leader = controller.getLeader();
    const spKey: SpriteKey =
      leader?.kind === 'hero' && leader.heroClass ? leader.heroClass : 'fighter';

    ctx.save();
    if (onWater) {
      // Animated expanding sea-wake ripples beneath Skiff / Coastal Sloop!
      const wakePhase = (now * 0.0014) % 1;
      ctx.strokeStyle = `rgba(142, 232, 255, ${(0.65 * (1 - wakePhase)).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(px, py + 7, r * (0.45 + wakePhase * 0.45), r * (0.2 + wakePhase * 0.2), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Pulsing medallion (shifts to pulsing amber/red when rations are low or out!)
    const showFoodAlert = !rationStatus.onTownHex && rationStatus.level !== 'ok';
    const isFoodCrit = rationStatus.level === 'starving' || rationStatus.level === 'empty';
    if (showFoodAlert) {
      const warnPulse = 0.4 + 0.5 * Math.abs(Math.sin(now * (isFoodCrit ? 0.009 : 0.005)));
      ctx.strokeStyle = isFoodCrit
        ? `rgba(255, 76, 76, ${warnPulse.toFixed(2)})`
        : `rgba(255, 174, 66, ${warnPulse.toFixed(2)})`;
      ctx.lineWidth = isFoodCrit ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(px, py - 2, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(12, 18, 30, 0.88)';
    ctx.beginPath();
    ctx.arc(px, py - 2, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = showFoodAlert ? (isFoodCrit ? '#ff5555' : '#ffae42') : '#ffd859';
    ctx.lineWidth = showFoodAlert ? 2.8 : 2.5;
    ctx.stroke();

    if (onWater) {
      // Wooden boat / Coastal Sloop hull & crisp sail
      ctx.fillStyle = '#8f5d32';
      ctx.beginPath();
      ctx.moveTo(px - 11, py + 4);
      ctx.lineTo(px + 11, py + 4);
      ctx.lineTo(px + 7, py + 10);
      ctx.lineTo(px - 7, py + 10);
      ctx.closePath();
      ctx.fill();
      if (ow.hasSloop) {
        ctx.fillStyle = '#f8f0dc';
        ctx.beginPath();
        ctx.moveTo(px + 2, py + 3);
        ctx.lineTo(px + 2, py - 12);
        ctx.lineTo(px + 12, py + 1);
        ctx.closePath();
        ctx.fill();
      }
    }

    const spriteSize = Math.max(18, Math.round(r * 0.92));
    ctx.drawImage(
      atlas.canvases[spKey],
      0,
      0,
      16,
      16,
      px - spriteSize / 2,
      py - spriteSize / 2 - 3 + bob,
      spriteSize,
      spriteSize
    );

    if (expCart?.attached && !onWater) {
      // Crisp trailing 8-bit Cart / Wagon badge beside the party medallion!
      const tx = px + r * 0.56;
      const ty = py + r * 0.28;
      ctx.fillStyle = 'rgba(12, 18, 30, 0.92)';
      ctx.beginPath();
      ctx.arc(tx, ty, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = expCart.haulGp > 0 ? '#ffd859' : '#c99a3b';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = expCart.tier === 'ironbound_wagon' ? '#f0e6ce' : '#b87a38';
      ctx.fillRect(tx - 5, ty - 4, 10, 5);
      if (expCart.haulGp > 0) {
        ctx.fillStyle = '#ffd859';
        ctx.fillRect(tx - 3, ty - 6, 6, 2);
      }
      ctx.fillStyle = '#5a3618';
      ctx.fillRect(tx - 4, ty + 1, 3, 3);
      ctx.fillRect(tx + 1, ty + 1, 3, 3);
    }

    if (ow.activeCaravan) {
      this.drawPill(ctx, px, py - r * 0.82, 'CARAVAN ESCORT', '#7dffb2');
    }
    if (showFoodAlert) {
      const foodPillY = ow.activeCaravan ? py - r * 0.82 - 15 : py - r * 0.82;
      const foodPillText =
        rationStatus.level === 'starving'
          ? `☠ STARVING D${rationStatus.starvationDays}`
          : rationStatus.level === 'empty'
            ? '⚠ NO RATIONS!'
            : `⚠ LOW FOOD (${rationStatus.daysLeft.toFixed(1)}d)`;
      this.drawPill(ctx, px, foodPillY, foodPillText, isFoodCrit ? '#ff6464' : '#ffae42');
    }
    ctx.restore();

    // 7b. Ambient Seasonal Overworld Particles (Summer fireflies, Autumn leaves, Spring blossoms)
    ctx.save();
    const owCal = getCalendarDate(world.day);
    if (owCal.season === 'autumn') {
      for (let i = 0; i < 16; i++) {
        const lx = (((i * 113 + now * 0.018 + Math.sin(now * 0.002 + i) * 24) % viewW) + viewW) % viewW;
        const ly = (((i * 79 + now * 0.022) % viewH) + viewH) % viewH;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 146, 52, 0.55)' : 'rgba(208, 86, 48, 0.5)';
        ctx.fillRect(Math.round(lx), Math.round(ly), 3, 2);
      }
    } else if (owCal.season === 'summer') {
      for (let i = 0; i < 14; i++) {
        const pulse = 0.25 + 0.55 * Math.abs(Math.sin(now * 0.003 + i * 1.4));
        const fx = (((i * 137 + Math.sin(now * 0.001 + i) * 28) % viewW) + viewW) % viewW;
        const fy = (((i * 97 + Math.cos(now * 0.0012 + i) * 20) % viewH) + viewH) % viewH;
        ctx.fillStyle = `rgba(255, 236, 130, ${pulse.toFixed(2)})`;
        ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
      }
    } else if (owCal.season === 'spring') {
      for (let i = 0; i < 14; i++) {
        const bx = (((i * 127 + now * 0.014 + Math.sin(now * 0.0018 + i) * 22) % viewW) + viewW) % viewW;
        const by = (((i * 89 + now * 0.016) % viewH) + viewH) % viewH;
        ctx.fillStyle = 'rgba(255, 206, 226, 0.52)';
        ctx.fillRect(Math.round(bx), Math.round(by), 2, 2);
      }
    }
    ctx.restore();

    // 8. Bottom Info Strip (Hovered Hex or Current Hex Status)
    const inspectHex = hoverHex ?? ow.partyHex;
    const inspectKey = hexKey(inspectHex.q, inspectHex.r);
    const isExp = exploredSet.has(inspectKey);
    const t = getHexTerrain(inspectHex.q, inspectHex.r);
    const meta = TERRAIN_META[t];
    const tId = findTownAtHex(inspectHex.q, inspectHex.r);
    const dId = findDungeonAtHex(inspectHex.q, inspectHex.r);
    const poi = findPoiAtHex(inspectHex.q, inspectHex.r);

    const isTouch =
      viewW <= 640 ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(hover: none) and (pointer: coarse)').matches);
    let stripText = '';
    if (!isExp && t !== 'deep_sea') {
      stripText = isTouch
        ? `Uncharted Frontier (${inspectHex.q},${inspectHex.r}) — Tap to scout!`
        : `Uncharted Frontier (${inspectHex.q},${inspectHex.r}) — Click or march with WASD to scout!`;
    } else {
      const surveyedLm = (ow.surveyedLandmarks ?? []).find((l) => l.q === inspectHex.q && l.r === inspectHex.r);
      const customPin = (ow.mapPins ?? []).find((p) => p.q === inspectHex.q && p.r === inspectHex.r);
      const isSurveyed = Boolean(ow.surveyedHexes?.includes(inspectKey));
      const feature = tId
        ? `Settlement: ${world.towns[tId]?.name}`
        : dId && discoveredSet.has(dId)
          ? `Dungeon: ${world.dungeons[dId]?.name}`
          : poi
            ? `Landmark: ${poi.name}${visitedPoiSet.has(poi.id) ? ' (Visited)' : ''}`
            : surveyedLm
              ? `Surveyed: ${surveyedLm.name} (${surveyedLm.summary})`
              : isSurveyed
                ? `${meta.flavor} (Surveyed)`
                : meta.flavor;
      const pinNote = customPin ? ` · 📌 ${customPin.label}` : '';
      const boatTag = meta.requiresBoat && !meta.impassable ? (ow.hasBoat ? ' · Sailing by Boat!' : ' · Needs River Skiff!') : '';
      stripText = `${meta.label} (${meta.baseDays}d/hex${meta.lostChance > 0 ? ` · ${Math.round(meta.lostChance * 100)}% Lost` : ''}${boatTag}) — ${feature}${pinNote}`;
    }

    ctx.fillStyle = 'rgba(10, 15, 24, 0.92)';
    ctx.fillRect(0, viewH - 26, viewW, 26);
    ctx.strokeStyle = 'rgba(218, 178, 96, 0.35)';
    ctx.beginPath();
    ctx.moveTo(0, viewH - 26);
    ctx.lineTo(viewW, viewH - 26);
    ctx.stroke();
    ctx.fillStyle = '#d7e3f5';
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(stripText, viewW / 2, viewH - 9, Math.max(120, viewW - 16));
  }

  private drawPill(ctx: CanvasRenderingContext2D, cx: number, cy: number, text: string, color: string): void {
    ctx.save();
    const fontPx = this.lastHexR >= 30 ? 11 : 9.5;
    const pillH = this.lastHexR >= 30 ? 16 : 13;
    ctx.font = `bold ${fontPx}px monospace`;
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = 'rgba(10, 15, 24, 0.88)';
    ctx.fillRect(cx - w / 2, cy - pillH * 0.62, w, pillH);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - w / 2, cy - pillH * 0.62, w, pillH);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.fillText(text, cx, cy + pillH * 0.16);
    ctx.restore();
  }
}
