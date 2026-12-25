import { GameController } from '../engine/gameController';
import { HexTerrain, OverworldPoiDef, StrongholdState, TimeOfDay, TownState, WeatherId } from '../engine/types';
import {
  findDungeonAtHex,
  findOverworldPath,
  findPoiAtHex,
  findTownAtHex,
  getActiveTreasureMaps,
  getDungeonHexes,
  getHexNeighbors,
  getHexTerrain,
  getOverworldHeight,
  getOverworldPois,
  getOverworldWidth,
  getTownHexes,
  hexDistance,
  hexKey,
  isHexPassable,
  TERRAIN_META,
} from '../engine/campaignPack';
import { getCalendarDate } from '../core/calendar';
import { MAP_PIN_META } from '../core/overworldSurveys';
import { getSpriteAtlas, SpriteKey } from './sprites';

const SQRT3 = Math.sqrt(3);
const MAX_HEX_R = 88;

interface TrailMark {
  u: number;
  v: number;
  bornAt: number;
}

export class OverworldRenderer {
  private lastHexR = 58;
  private lastOriginX = 40;
  private lastOriginY = 40;
  private lastViewW = 800;
  private lastViewH = 600;
  private lastMapDimsKey = '';
  /** Current & target hex radius (defaults to intimate close-up Expedition View!). */
  private currentHexR: number | null = null;
  private targetHexR: number | null = null;
  /** Zoom-invariant camera center in multiples of hex radius r. */
  private camU = 10;
  private camV = 10;
  private followParty = true;
  private lastPartyKey = '';
  private cameraInitialized = false;
  /** Smoothly interpolated party visual coordinates (in hex-radius-normalized u/v space). */
  private partyVisU: number | null = null;
  private partyVisV: number | null = null;
  private trailMarks: TrailMark[] = [];

  private getFitRadius(viewW: number, viewH: number): number {
    const isNarrow = viewW <= 680;
    const padX = isNarrow ? 10 : 28;
    const padY = isNarrow ? 12 : 40;
    const availW = Math.max(160, viewW - padX * 2);
    const availH = Math.max(140, viewH - padY * 2 - 26);
    const rByW = availW / ((getOverworldWidth() + 0.5) * SQRT3);
    const rByH = availH / (getOverworldHeight() * 1.5 + 0.5);
    return Math.max(10, Math.min(34, Math.min(rByW, rByH)));
  }

  /** Intimate Expedition View default zoom: ~6–8 hexes across on desktop and mobile! */
  private getDefaultRadius(viewW: number, viewH: number): number {
    const fitR = this.getFitRadius(viewW, viewH);
    if (viewW <= 680) {
      return Math.max(fitR, Math.min(54, Math.round(viewW / 7.2)));
    }
    const expeditionR = Math.round(Math.min(viewW * 0.064, viewH * 0.095));
    return Math.max(fitR * 1.35, Math.max(52, Math.min(72, expeditionR)));
  }

  private clampCamera(viewW: number, viewH: number, r: number): void {
    const minU = -SQRT3 * 0.65;
    const maxU = (getOverworldWidth() - 0.5) * SQRT3 + SQRT3 * 0.65;
    const minV = -1.2;
    const maxV = (getOverworldHeight() - 1) * 1.5 + 1.3;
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
    const oldR = this.currentHexR ?? this.getDefaultRadius(viewW, viewH);
    const baseR = anchorX !== undefined ? oldR : (this.targetHexR ?? oldR);
    const newR = Math.max(minR, Math.min(MAX_HEX_R, baseR * factor));
    if (Math.abs(newR - oldR) < 0.05 && Math.abs(newR - (this.targetHexR ?? oldR)) < 0.05) return;

    if (anchorX !== undefined && anchorY !== undefined) {
      const usableH = Math.max(100, viewH - 26);
      const oldOx = viewW / 2 - this.camU * oldR;
      const oldOy = usableH / 2 - this.camV * oldR;
      const worldU = (anchorX - oldOx) / oldR;
      const worldV = (anchorY - oldOy) / oldR;
      this.camU = worldU - (anchorX - viewW / 2) / newR;
      this.camV = worldV - (anchorY - usableH / 2) / newR;
      this.followParty = false;
      this.currentHexR = newR;
      this.targetHexR = newR;
      this.clampCamera(viewW, viewH, newR);
    } else {
      this.targetHexR = newR;
    }
  }

  public centerOnParty(): void {
    this.followParty = true;
    const defR = this.getDefaultRadius(this.lastViewW, this.lastViewH);
    if ((this.targetHexR ?? this.currentHexR ?? defR) < defR * 0.78) {
      this.targetHexR = defR;
    }
  }

  /** Toggles cleanly between Close-Up Expedition View and Full-Region Atlas Overview! */
  public toggleAtlasView(): void {
    const fitR = this.getFitRadius(this.lastViewW, this.lastViewH);
    const defR = this.getDefaultRadius(this.lastViewW, this.lastViewH);
    if (this.isZoomedOutOverview()) {
      this.targetHexR = defR;
      this.followParty = true;
    } else {
      this.targetHexR = Math.max(10, fitR);
      this.followParty = false;
    }
  }

  public isZoomedOutOverview(): boolean {
    const fitR = this.getFitRadius(this.lastViewW, this.lastViewH);
    const r = this.targetHexR ?? this.currentHexR ?? fitR;
    return r <= fitR * 1.24;
  }

  private computeLayout(
    viewW: number,
    viewH: number,
    partyHex: { q: number; r: number },
    now: number
  ): { r: number; ox: number; oy: number } {
    const prevW = this.lastViewW;
    this.lastViewW = viewW;
    this.lastViewH = viewH;

    const dimsKey = `${getOverworldWidth()}x${getOverworldHeight()}`;
    const dimsChanged = dimsKey !== this.lastMapDimsKey;
    if (dimsChanged) {
      this.lastMapDimsKey = dimsKey;
      this.currentHexR = null;
      this.targetHexR = null;
      this.cameraInitialized = false;
      this.partyVisU = null;
      this.partyVisV = null;
      this.trailMarks = [];
    }

    // Re-initialize default Expedition zoom on first frame or crossing mobile/desktop breakpoint
    if (this.currentHexR === null || (prevW <= 680) !== (viewW <= 680)) {
      const defR = this.getDefaultRadius(viewW, viewH);
      this.currentHexR = defR;
      this.targetHexR = defR;
      this.followParty = true;
      this.cameraInitialized = false;
    }

    const fitR = this.getFitRadius(viewW, viewH);
    const minR = Math.max(10, fitR);
    const clampedTarget = Math.max(minR, Math.min(MAX_HEX_R, this.targetHexR ?? this.currentHexR));
    this.targetHexR = clampedTarget;

    if (Math.abs(clampedTarget - this.currentHexR) > 0.12) {
      this.currentHexR += (clampedTarget - this.currentHexR) * 0.22;
    } else {
      this.currentHexR = clampedTarget;
    }
    const r = Math.max(minR, Math.min(MAX_HEX_R, this.currentHexR));
    this.currentHexR = r;

    const targetU = (partyHex.q + 0.5 * (partyHex.r & 1)) * SQRT3;
    const targetV = partyHex.r * 1.5;

    const pKey = `${partyHex.q},${partyHex.r}`;
    if (pKey !== this.lastPartyKey) {
      if (this.partyVisU !== null && this.partyVisV !== null && !dimsChanged) {
        const distUV = Math.hypot(targetU - this.partyVisU, targetV - this.partyVisV);
        // Leave subtle footprints/wagon trail when marching adjacent hexes (skip on instant teleports)
        if (distUV > 0.1 && distUV < 4.0) {
          for (let s = 1; s <= 3; s++) {
            const frac = s / 4;
            this.trailMarks.push({
              u: this.partyVisU + (targetU - this.partyVisU) * frac,
              v: this.partyVisV + (targetV - this.partyVisV) * frac,
              bornAt: now - (3 - s) * 140,
            });
          }
          if (this.trailMarks.length > 18) {
            this.trailMarks = this.trailMarks.slice(-18);
          }
        } else {
          this.partyVisU = targetU;
          this.partyVisV = targetV;
        }
      }
      this.lastPartyKey = pKey;
      if (!this.isZoomedOutOverview()) {
        this.followParty = true;
      }
    }

    if (this.partyVisU === null || this.partyVisV === null) {
      this.partyVisU = targetU;
      this.partyVisV = targetV;
    } else {
      this.partyVisU += (targetU - this.partyVisU) * 0.24;
      this.partyVisV += (targetV - this.partyVisV) * 0.24;
      if (Math.hypot(targetU - this.partyVisU, targetV - this.partyVisV) < 0.015) {
        this.partyVisU = targetU;
        this.partyVisV = targetV;
      }
    }

    // Expire old footprints
    this.trailMarks = this.trailMarks.filter((m) => now - m.bornAt < 4200);

    if (!this.cameraInitialized) {
      this.camU = this.partyVisU;
      this.camV = this.partyVisV;
      this.cameraInitialized = true;
    } else if (this.followParty) {
      this.camU += (this.partyVisU - this.camU) * 0.16;
      this.camV += (this.partyVisV - this.camV) * 0.16;
      if (Math.hypot(this.partyVisU - this.camU, this.partyVisV - this.camV) < 0.012) {
        this.camU = this.partyVisU;
        this.camV = this.partyVisV;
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

  public hexToPixel(
    q: number,
    rRow: number,
    hexR = this.lastHexR,
    ox = this.lastOriginX,
    oy = this.lastOriginY
  ): { x: number; y: number } {
    const x = ox + hexR * SQRT3 * (q + 0.5 * (rRow & 1));
    const y = oy + hexR * 1.5 * rRow;
    return { x, y };
  }

  public screenToHex(px: number, py: number): { q: number; r: number } | null {
    const r = this.lastHexR;
    let best: { q: number; r: number } | null = null;
    let bestDist = r * 1.04;
    for (let row = 0; row < getOverworldHeight(); row++) {
      for (let col = 0; col < getOverworldWidth(); col++) {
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

  private isDesertSurrounded(q: number, row: number): boolean {
    const nbs = getHexNeighbors(q, row);
    if (nbs.length === 0) return false;
    let desertCount = 0;
    for (const nb of nbs) {
      if (getHexTerrain(nb.q, nb.r) === 'desert') desertCount++;
    }
    return desertCount >= 2;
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
    const hash = Math.abs((q * 73 + row * 137 + q * row * 19) % 97);
    const isClose = r >= 36;
    const desertRegion = terrain === 'desert' || this.isDesertSurrounded(q, row);

    const fillMap: Record<HexTerrain, [string, string]> = {
      road: isWinter
        ? ['#8c929e', '#6f7582']
        : desertRegion
          ? ['#c49a5a', '#a37b40']
          : ['#8f744c', '#745c3b'],
      plains: isWinter
        ? ['#9cb0c4', '#7e93a8']
        : isAutumn
          ? ['#8e8944', '#6d6932']
          : desertRegion
            ? ['#b89b5a', '#967b42']
            : ['#588a4a', '#426d39'],
      forest: isWinter
        ? ['#54736f', '#3c5754']
        : isAutumn
          ? ['#5a6e34', '#3f4f24']
          : ['#31643c', '#21482b'],
      hills: isWinter
        ? ['#84909f', '#667282']
        : desertRegion
          ? ['#b58652', '#8f6338']
          : ['#7c7651', '#5e593d'],
      swamp: ['#39594c', '#274036'],
      desert: ['#dbb468', '#bf9246'],
      mountain: desertRegion ? ['#8c573e', '#5e3827'] : ['#646c7d', '#474e5c'],
      river: ['#347fb3', '#235e8a'],
      coast: ['#28689e', '#1c4d7a'],
      deep_sea: ['#15375e', '#0d2542'],
    };

    const [lightCol, darkCol] = fillMap[terrain];
    this.traceHexPath(ctx, cx, cy, r + 0.45);
    if (isClose) {
      const grad = ctx.createRadialGradient(cx - r * 0.22, cy - r * 0.25, r * 0.1, cx, cy, r * 1.05);
      grad.addColorStop(0, lightCol);
      grad.addColorStop(1, darkCol);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = lightCol;
    }
    ctx.fill();

    ctx.strokeStyle =
      terrain === 'deep_sea'
        ? 'rgba(255,255,255,0.03)'
        : isClose
          ? 'rgba(12, 16, 24, 0.16)'
          : 'rgba(12, 16, 24, 0.30)';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (terrain === 'plains') {
      ctx.fillStyle = isWinter
        ? 'rgba(235,245,255,0.45)'
        : desertRegion
          ? 'rgba(122, 148, 72, 0.45)'
          : 'rgba(154, 206, 108, 0.42)';
      const tufts = isClose ? 5 : 2;
      for (let i = 0; i < tufts; i++) {
        const ang = ((hash + i * 53) % 360) * (Math.PI / 180);
        const dist = (0.18 + ((hash + i * 29) % 45) / 100) * r;
        const tx = cx + Math.cos(ang) * dist;
        const ty = cy + Math.sin(ang) * dist * 0.85;
        const w = Math.max(2, r * 0.08);
        ctx.fillRect(tx - w, ty, w * 2, Math.max(1.5, r * 0.04));
        if (isClose) {
          ctx.fillRect(tx - w * 0.5, ty - r * 0.05, Math.max(1.5, r * 0.03), r * 0.06);
        }
      }
    } else if (terrain === 'forest') {
      const trees = isClose
        ? [[-0.42, -0.22, 0.92], [0.14, -0.34, 0.88], [0.44, -0.05, 0.96], [-0.12, -0.02, 1.08], [-0.36, 0.28, 0.95], [0.18, 0.30, 1.0]]
        : [[-0.3, -0.15, 0.95], [0.22, -0.2, 0.9], [-0.05, 0.2, 1.0]];
      const baseH = Math.max(6, r * 0.28);
      const baseW = Math.max(4.5, r * 0.22);
      for (const [ox, oy, sc] of trees) {
        const tx = cx + ox * r;
        const ty = cy + oy * r;
        const th = baseH * sc;
        const tw = baseW * sc;
        if (isClose) {
          ctx.fillStyle = 'rgba(10, 22, 14, 0.32)';
          ctx.beginPath();
          ctx.ellipse(tx + 2, ty + th * 0.42, tw * 0.9, th * 0.26, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#3a2818';
        ctx.fillRect(tx - tw * 0.22, ty + th * 0.14, tw * 0.44, th * 0.36);
        ctx.fillStyle = isWinter ? '#35524a' : isAutumn ? '#7d4d20' : '#173a20';
        ctx.beginPath();
        ctx.moveTo(tx, ty - th * 0.65);
        ctx.lineTo(tx - tw, ty + th * 0.24);
        ctx.lineTo(tx + tw, ty + th * 0.24);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = isWinter ? '#4c7066' : isAutumn ? '#b5732b' : '#285e34';
        ctx.beginPath();
        ctx.moveTo(tx, ty - th * 0.72);
        ctx.lineTo(tx - tw * 0.75, ty - th * 0.04);
        ctx.lineTo(tx + tw * 0.65, ty - th * 0.04);
        ctx.closePath();
        ctx.fill();
      }
    } else if (terrain === 'hills') {
      const ridgeLight = isWinter ? '#a8b7c9' : desertRegion ? '#d4a166' : '#968e5e';
      const ridgeDark = isWinter ? '#6c7a8c' : desertRegion ? '#8a5d32' : '#5c5638';
      const mounds = isClose ? [[-0.26, 0.06, 0.36], [0.24, -0.04, 0.32], [0.02, 0.32, 0.34]] : [[-0.2, 0.15, 0.34], [0.24, 0.22, 0.28]];
      for (const [ox, oy, rad] of mounds) {
        const hx = cx + ox * r;
        const hy = cy + oy * r;
        ctx.fillStyle = ridgeDark;
        ctx.beginPath();
        ctx.arc(hx, hy, r * rad, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = ridgeLight;
        ctx.beginPath();
        ctx.arc(hx - r * 0.04, hy, r * rad * 0.84, Math.PI, -0.2);
        ctx.closePath();
        ctx.fill();
      }
    } else if (terrain === 'mountain') {
      const darkFace = desertRegion ? '#5c3423' : '#383e4d';
      const midFace = desertRegion ? '#94583c' : '#6b7387';
      const capColor = desertRegion ? '#d99a6c' : '#e8f2ff';
      ctx.fillStyle = darkFace;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.56, cy + r * 0.34);
      ctx.lineTo(cx - r * 0.16, cy - r * 0.48);
      ctx.lineTo(cx + r * 0.24, cy + r * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = midFace;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.16, cy - r * 0.48);
      ctx.lineTo(cx - r * 0.04, cy + r * 0.34);
      ctx.lineTo(cx + r * 0.24, cy + r * 0.34);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = darkFace;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.02, cy + r * 0.38);
      ctx.lineTo(cx + r * 0.28, cy - r * 0.30);
      ctx.lineTo(cx + r * 0.58, cy + r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = midFace;
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.28, cy - r * 0.30);
      ctx.lineTo(cx + r * 0.36, cy + r * 0.38);
      ctx.lineTo(cx + r * 0.58, cy + r * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = capColor;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.16, cy - r * 0.48);
      ctx.lineTo(cx - r * 0.29, cy - r * 0.17);
      ctx.lineTo(cx - r * 0.16, cy - r * 0.22);
      ctx.lineTo(cx - r * 0.02, cy - r * 0.17);
      ctx.closePath();
      ctx.fill();
    } else if (terrain === 'swamp') {
      ctx.fillStyle = '#1b332b';
      ctx.beginPath();
      ctx.ellipse(cx - r * 0.08, cy + r * 0.12, r * 0.42, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#689152';
      const reedH = Math.max(6, r * 0.22);
      ctx.fillRect(cx - r * 0.32, cy - r * 0.22, 2, reedH);
      ctx.fillRect(cx - r * 0.25, cy - r * 0.16, 2, reedH * 0.85);
      ctx.fillRect(cx + r * 0.22, cy - r * 0.12, 2, reedH * 0.9);
    } else if (terrain === 'desert') {
      const dunes = isClose
        ? [[-0.50, -0.22, 0.0, -0.40, 0.48, -0.18], [-0.54, 0.14, 0.05, -0.08, 0.54, 0.16], [-0.42, 0.42, 0.0, 0.24, 0.44, 0.42]]
        : [[-0.45, 0.1, 0, -0.2, 0.45, 0.1]];
      for (const [x1, y1, mx, my, x2, y2] of dunes) {
        ctx.fillStyle = 'rgba(138, 92, 34, 0.28)';
        ctx.beginPath();
        ctx.moveTo(cx + x1 * r, cy + y1 * r);
        ctx.quadraticCurveTo(cx + mx * r, cy + my * r, cx + x2 * r, cy + y2 * r);
        ctx.lineTo(cx + x2 * r, cy + (y2 + 0.14) * r);
        ctx.quadraticCurveTo(cx + mx * r, cy + (my + 0.12) * r, cx + x1 * r, cy + (y1 + 0.14) * r);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 236, 178, 0.65)';
        ctx.lineWidth = isClose ? 2 : 1.5;
        ctx.beginPath();
        ctx.moveTo(cx + x1 * r, cy + y1 * r);
        ctx.quadraticCurveTo(cx + mx * r, cy + my * r, cx + x2 * r, cy + y2 * r);
        ctx.stroke();
      }
    } else if (terrain === 'river' || terrain === 'coast' || terrain === 'deep_sea') {
      const wave = Math.sin(now * 0.0028 + q * 0.8 + row * 1.1) * (isClose ? 3.5 : 2.2);
      ctx.strokeStyle = terrain === 'deep_sea' ? 'rgba(116, 184, 240, 0.18)' : 'rgba(186, 232, 255, 0.46)';
      ctx.lineWidth = isClose ? 1.8 : 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.36 + wave, cy - r * 0.16);
      ctx.quadraticCurveTo(cx - r * 0.1 + wave, cy - r * 0.22, cx + r * 0.16 + wave, cy - r * 0.16);
      ctx.moveTo(cx - r * 0.16 - wave, cy + r * 0.18);
      ctx.quadraticCurveTo(cx + r * 0.1 - wave, cy + r * 0.12, cx + r * 0.36 - wave, cy + r * 0.18);
      ctx.stroke();
    } else if (terrain === 'road') {
      const roadW = Math.max(4, r * 0.21);
      ctx.strokeStyle = desertRegion ? '#7d5b2c' : '#574328';
      ctx.lineWidth = roadW + 3;
      ctx.lineCap = 'round';
      for (const nb of getHexNeighbors(q, row)) {
        const nbT = getHexTerrain(nb.q, nb.r);
        if (nbT === 'road' || findTownAtHex(nb.q, nb.r)) {
          const nc = this.hexToPixel(nb.q, nb.r, r);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo((cx + nc.x) / 2, (cy + nc.y) / 2);
          ctx.stroke();
        }
      }
      ctx.strokeStyle = desertRegion ? '#edd29c' : '#dec492';
      ctx.lineWidth = roadW;
      for (const nb of getHexNeighbors(q, row)) {
        const nbT = getHexTerrain(nb.q, nb.r);
        if (nbT === 'road' || findTownAtHex(nb.q, nb.r)) {
          const nc = this.hexToPixel(nb.q, nb.r, r);
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo((cx + nc.x) / 2, (cy + nc.y) / 2);
          ctx.stroke();
        }
      }
      ctx.fillStyle = desertRegion ? '#f5dfb0' : '#ebd5a8';
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(2.5, r * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawTownLandmark(
    ctx: CanvasRenderingContext2D,
    tx: number,
    ty: number,
    r: number,
    town: TownState,
    q: number,
    row: number,
    isPort: boolean,
    tod: TimeOfDay,
    now: number
  ): void {
    const sc = Math.max(0.85, Math.min(1.65, r / 34));
    const isDesertTown = this.isDesertSurrounded(q, row) || getHexTerrain(q, row) === 'desert';
    const isNight = tod === 'night' || tod === 'dusk';

    ctx.save();
    ctx.translate(tx, ty);
    ctx.fillStyle = 'rgba(8, 12, 20, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 7 * sc, 16 * sc, 6 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isDesertTown) {
      ctx.fillStyle = '#c9a36b';
      ctx.fillRect(-13 * sc, -5 * sc, 26 * sc, 12 * sc);
      ctx.fillStyle = '#a37c46';
      ctx.fillRect(-14 * sc, -9 * sc, 6 * sc, 16 * sc);
      ctx.fillRect(8 * sc, -9 * sc, 6 * sc, 16 * sc);
      ctx.fillStyle = '#2e8b94';
      ctx.beginPath();
      ctx.arc(0, -5 * sc, 7 * sc, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd859';
      ctx.fillRect(-1 * sc, -14 * sc, 2 * sc, 3 * sc);
      ctx.fillStyle = isNight ? '#ffba52' : '#3a2716';
      ctx.beginPath();
      ctx.arc(0, 7 * sc, 3.2 * sc, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffd859';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-13 * sc, -5 * sc, 26 * sc, 12 * sc);
    } else {
      ctx.fillStyle = '#252c3b';
      ctx.fillRect(-10 * sc, -6 * sc, 20 * sc, 13 * sc);
      ctx.fillStyle = town.style === 'city' ? '#ffd859' : town.style === 'keep' ? '#b8c9e0' : '#d69954';
      ctx.fillRect(-11 * sc, -10 * sc, 5.5 * sc, 6 * sc);
      ctx.fillRect(-2.8 * sc, -12.5 * sc, 5.6 * sc, 8 * sc);
      ctx.fillRect(5.5 * sc, -10 * sc, 5.5 * sc, 6 * sc);
      if (isNight) {
        ctx.fillStyle = '#ffcf66';
        ctx.fillRect(-6 * sc, -2 * sc, 2.5 * sc, 3 * sc);
        ctx.fillRect(3.5 * sc, -2 * sc, 2.5 * sc, 3 * sc);
      }
      if (isPort && sc >= 1.05) {
        ctx.fillStyle = '#f5ecd4';
        ctx.beginPath();
        ctx.moveTo(13 * sc, 4 * sc);
        ctx.lineTo(13 * sc, -8 * sc);
        ctx.lineTo(20 * sc, 2 * sc);
        ctx.closePath();
        ctx.fill();
      }
      ctx.strokeStyle = '#ffd859';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(-10 * sc, -6 * sc, 20 * sc, 13 * sc);
    }
    if (sc >= 1.1) {
      const smokePhase = (now * 0.0007 + q * 0.4) % 1;
      ctx.fillStyle = `rgba(230, 236, 245, ${(0.32 * (1 - smokePhase)).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc((3 + Math.sin(now * 0.002 + q) * 3) * sc, (-13 - smokePhase * 12) * sc, (2.2 + smokePhase * 3) * sc, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawStrongholdLandmark(
    ctx: CanvasRenderingContext2D,
    tx: number,
    ty: number,
    r: number,
    sh: StrongholdState,
    tod: TimeOfDay,
    now: number
  ): void {
    const sc = Math.max(0.9, Math.min(1.75, r / 34));
    const isNight = tod === 'night' || tod === 'dusk';
    const tier = sh.tier ?? 1;
    const wave = Math.sin(now * 0.006) * 2 * sc;

    ctx.save();
    ctx.translate(tx, ty);

    // Golden Dominion hex halo
    const pulse = 0.55 + 0.3 * Math.sin(now * 0.004);
    ctx.strokeStyle = `rgba(255, 216, 89, ${pulse.toFixed(2)})`;
    ctx.lineWidth = tier >= 3 ? 2.6 : 2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i - Math.PI / 6;
      const hx = Math.cos(ang) * (r * 0.86);
      const hy = Math.sin(ang) * (r * 0.86);
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();

    // Ground shadow
    ctx.fillStyle = 'rgba(8, 12, 20, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, 8 * sc, (15 + tier * 2) * sc, 6.5 * sc, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fortress body scaling by Tier 1..4
    const wallFill =
      tier === 1 ? '#8a623c' : tier === 2 ? '#798599' : tier === 3 ? '#98a6bd' : '#d6deeb';
    const trimFill =
      tier === 1 ? '#5c3d22' : tier === 2 ? '#4d586b' : tier === 3 ? '#5e6f8c' : '#ffd859';
    const roofFill =
      tier === 1 ? '#a84432' : tier === 2 ? '#34588a' : tier === 3 ? '#26467a' : '#2f5ba6';

    const halfW = (11 + tier * 1.4) * sc;
    const wallH = (11 + tier * 1.1) * sc;
    ctx.fillStyle = wallFill;
    ctx.fillRect(-halfW, 7 * sc - wallH, halfW * 2, wallH);

    // Side turrets (Tier 2+)
    if (tier >= 2) {
      const tw = 5.5 * sc;
      const th = (14 + tier * 1.5) * sc;
      ctx.fillStyle = wallFill;
      ctx.fillRect(-halfW - 1.5 * sc, 7 * sc - th, tw, th);
      ctx.fillRect(halfW - tw + 1.5 * sc, 7 * sc - th, tw, th);
      // Turret caps
      ctx.fillStyle = roofFill;
      ctx.beginPath();
      ctx.moveTo(-halfW - 2 * sc, 7 * sc - th);
      ctx.lineTo(-halfW + tw / 2 - 1.5 * sc, 7 * sc - th - 5 * sc);
      ctx.lineTo(-halfW + tw - 1 * sc, 7 * sc - th);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(halfW - tw + 1 * sc, 7 * sc - th);
      ctx.lineTo(halfW - tw / 2 + 1.5 * sc, 7 * sc - th - 5 * sc);
      ctx.lineTo(halfW + 2 * sc, 7 * sc - th);
      ctx.closePath();
      ctx.fill();
    }

    // Central keep / donjon tower
    const keepW = (tier >= 3 ? 11 : 8) * sc;
    const keepH = (14 + tier * 2.4) * sc;
    ctx.fillStyle = tier === 4 ? '#edf2fa' : wallFill;
    ctx.fillRect(-keepW / 2, 7 * sc - keepH, keepW, keepH);
    ctx.fillStyle = trimFill;
    for (let cx = -keepW / 2; cx < keepW / 2 - 1; cx += 3.2 * sc) {
      ctx.fillRect(cx, 7 * sc - keepH - 2.4 * sc, 2 * sc, 2.4 * sc);
    }

    // Tier 4 golden spire
    if (tier === 4) {
      ctx.fillStyle = '#ffd859';
      ctx.beginPath();
      ctx.moveTo(-4 * sc, 7 * sc - keepH - 2 * sc);
      ctx.lineTo(0, 7 * sc - keepH - 9 * sc);
      ctx.lineTo(4 * sc, 7 * sc - keepH - 2 * sc);
      ctx.closePath();
      ctx.fill();
    }

    // Arched gatehouse & torchlit windows
    ctx.fillStyle = '#1b1612';
    ctx.beginPath();
    ctx.arc(0, 7 * sc, 3.6 * sc, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = isNight ? '#ffcf66' : '#ffe399';
    ctx.fillRect(-2.5 * sc, 7 * sc - keepH + 4 * sc, 1.8 * sc, 2.6 * sc);
    ctx.fillRect(0.8 * sc, 7 * sc - keepH + 4 * sc, 1.8 * sc, 2.6 * sc);

    // Royal crest flagpole & fluttering crimson-gold banner
    const flagTopY = 7 * sc - keepH - (tier === 4 ? 14 : 9) * sc;
    ctx.strokeStyle = '#ffd859';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 7 * sc - keepH - 2 * sc);
    ctx.lineTo(0, flagTopY);
    ctx.stroke();

    ctx.fillStyle = '#d9383a';
    ctx.beginPath();
    ctx.moveTo(0, flagTopY);
    ctx.lineTo(9 * sc, flagTopY + 2 * sc + wave * 0.4);
    ctx.lineTo(0, flagTopY + 4.8 * sc);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffd859';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Outer gold border highlight
    ctx.strokeStyle = '#ffd859';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-halfW, 7 * sc - wallH, halfW * 2, wallH);

    ctx.restore();
  }

  private drawPoiMarker(
    ctx: CanvasRenderingContext2D,
    poi: OverworldPoiDef,
    px: number,
    py: number,
    r: number,
    visited: boolean
  ): void {
    const isSeaIsland =
      poi.kind === 'sea_smuggler_atoll' ||
      poi.kind === 'sea_wyrm_wreck' ||
      poi.kind === 'sea_storm_beacon' ||
      poi.kind === 'sea_coral_vault';

    if (isSeaIsland) {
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
      ctx.font = `bold ${Math.max(10, Math.floor(r * 0.44))}px sans-serif`;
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
      return;
    }

    const sc = Math.max(0.85, Math.min(1.5, r / 38));
    ctx.save();
    ctx.translate(px, py);
    if (r >= 38) {
      // Evocative miniature POI silhouette in Expedition View!
      ctx.fillStyle = 'rgba(10, 15, 24, 0.36)';
      ctx.beginPath();
      ctx.ellipse(0, 6 * sc, 10 * sc, 4 * sc, 0, 0, Math.PI * 2);
      ctx.fill();

      if (poi.kind === 'desert_oasis' || poi.kind === 'hot_springs') {
        ctx.fillStyle = visited ? '#4f7a85' : '#38b5d6';
        ctx.beginPath();
        ctx.ellipse(0, 2 * sc, 10 * sc, 5 * sc, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#47944a';
        ctx.beginPath();
        ctx.arc(-8 * sc, -3 * sc, 4.5 * sc, 0, Math.PI * 2);
        ctx.arc(8 * sc, -2 * sc, 4 * sc, 0, Math.PI * 2);
        ctx.fill();
      } else if (poi.kind === 'standing_stones' || poi.kind === 'wayfarer_shrine') {
        ctx.fillStyle = visited ? '#8c96a3' : '#e6d4a8';
        ctx.fillRect(-7 * sc, -7 * sc, 3.5 * sc, 12 * sc);
        ctx.fillRect(-1.5 * sc, -10 * sc, 4 * sc, 15 * sc);
        ctx.fillRect(4.5 * sc, -6 * sc, 3.5 * sc, 11 * sc);
      } else if (poi.kind === 'ruined_watchtower') {
        ctx.fillStyle = visited ? '#7a808a' : '#c7b89c';
        ctx.fillRect(-5 * sc, -11 * sc, 10 * sc, 16 * sc);
        ctx.fillStyle = '#232833';
        ctx.fillRect(-2 * sc, -6 * sc, 4 * sc, 4 * sc);
      } else {
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = visited ? 'rgba(120, 145, 165, 0.72)' : '#62e5ff';
        ctx.fillRect(-6 * sc, -6 * sc, 12 * sc, 12 * sc);
        ctx.strokeStyle = '#111722';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(-6 * sc, -6 * sc, 12 * sc, 12 * sc);
      }
      if (!visited) {
        ctx.strokeStyle = '#62e5ff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 13 * sc, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = visited ? 'rgba(120, 145, 165, 0.65)' : '#62e5ff';
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeStyle = '#111722';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-5, -5, 10, 10);
    }
    ctx.restore();
  }

  private drawAtmosphereAndLighting(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    partyPx: number,
    partyPy: number,
    r: number,
    tod: TimeOfDay,
    weather: WeatherId,
    season: string,
    partyTerrain: HexTerrain,
    now: number
  ): void {
    // 1. Time-of-Day atmosphere & Night lantern glow
    ctx.save();
    if (tod === 'dawn') {
      ctx.fillStyle = 'rgba(255, 168, 102, 0.09)';
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (tod === 'dusk') {
      ctx.fillStyle = 'rgba(182, 86, 52, 0.14)';
      ctx.fillRect(0, 0, viewW, viewH);
    } else if (tod === 'night') {
      const lanternFlicker = 1 + Math.sin(now * 0.011) * 0.04;
      const glowR = Math.max(120, r * 3.4) * lanternFlicker;
      const nightGrad = ctx.createRadialGradient(
        partyPx,
        partyPy,
        r * 0.45,
        partyPx,
        partyPy,
        glowR
      );
      nightGrad.addColorStop(0, 'rgba(255, 198, 104, 0.08)');
      nightGrad.addColorStop(0.45, 'rgba(14, 24, 52, 0.24)');
      nightGrad.addColorStop(1, 'rgba(8, 13, 28, 0.44)');
      ctx.fillStyle = nightGrad;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    ctx.restore();

    // 2. Ambient Weather & Biome Particles (Desert sand wisps, rain, snow, seasonal motes)
    ctx.save();
    const isDesert = partyTerrain === 'desert';
    if (weather === 'rain') {
      ctx.strokeStyle = 'rgba(166, 214, 255, 0.34)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 36; i++) {
        const rx = (((i * 97 + now * 0.18) % (viewW + 40)) + viewW + 40) % (viewW + 40) - 20;
        const ry = (((i * 61 + now * 0.42) % (viewH + 30)) + viewH + 30) % (viewH + 30) - 15;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 12);
        ctx.stroke();
      }
    } else if (weather === 'blizzard') {
      ctx.fillStyle = 'rgba(235, 246, 255, 0.65)';
      for (let i = 0; i < 34; i++) {
        const sx = (((i * 89 + now * 0.08 + Math.sin(now * 0.002 + i) * 20) % viewW) + viewW) % viewW;
        const sy = (((i * 67 + now * 0.07) % viewH) + viewH) % viewH;
        ctx.fillRect(Math.round(sx), Math.round(sy), 2.5, 2.5);
      }
    } else if (isDesert || weather === 'heatwave') {
      // Drifting golden wind-blown sand streaks across the frontier
      const count = weather === 'heatwave' ? 24 : 16;
      for (let i = 0; i < count; i++) {
        const sx = (((i * 131 + now * 0.095) % (viewW + 80)) + viewW + 80) % (viewW + 80) - 40;
        const sy = (((i * 73 + Math.sin(now * 0.0018 + i) * 18) % viewH) + viewH) % viewH;
        const len = 16 + (i % 4) * 9;
        ctx.strokeStyle = `rgba(246, 214, 146, ${(0.16 + (i % 3) * 0.07).toFixed(2)})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + len, sy + 2.5);
        ctx.stroke();
      }
    } else if (season === 'autumn') {
      for (let i = 0; i < 16; i++) {
        const lx = (((i * 113 + now * 0.018 + Math.sin(now * 0.002 + i) * 24) % viewW) + viewW) % viewW;
        const ly = (((i * 79 + now * 0.022) % viewH) + viewH) % viewH;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(232, 146, 52, 0.55)' : 'rgba(208, 86, 48, 0.5)';
        ctx.fillRect(Math.round(lx), Math.round(ly), 3, 2);
      }
    } else if (season === 'summer') {
      for (let i = 0; i < 14; i++) {
        const pulse = 0.25 + 0.55 * Math.abs(Math.sin(now * 0.003 + i * 1.4));
        const fx = (((i * 137 + Math.sin(now * 0.001 + i) * 28) % viewW) + viewW) % viewW;
        const fy = (((i * 97 + Math.cos(now * 0.0012 + i) * 20) % viewH) + viewH) % viewH;
        ctx.fillStyle = `rgba(255, 236, 130, ${pulse.toFixed(2)})`;
        ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
      }
    } else if (season === 'spring') {
      for (let i = 0; i < 14; i++) {
        const bx = (((i * 127 + now * 0.014 + Math.sin(now * 0.0018 + i) * 22) % viewW) + viewW) % viewW;
        const by = (((i * 89 + now * 0.016) % viewH) + viewH) % viewH;
        ctx.fillStyle = 'rgba(255, 206, 226, 0.52)';
        ctx.fillRect(Math.round(bx), Math.round(by), 2, 2);
      }
    }
    ctx.restore();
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
    const { r, ox, oy } = this.computeLayout(viewW, viewH, ow.partyHex, now);

    const bgGrad = ctx.createRadialGradient(viewW / 2, viewH / 2, 40, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.78);
    bgGrad.addColorStop(0, '#16202e');
    bgGrad.addColorStop(1, '#090e17');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, viewW, viewH);

    const exploredSet = new Set(ow.exploredHexes);
    const discoveredSet = new Set(ow.discoveredDungeons);
    const visitedPoiSet = new Set(ow.visitedPois);
    const hoverHex = hoverPos ? this.screenToHex(hoverPos.x, hoverPos.y) : null;

    const partyTerrain = getHexTerrain(ow.partyHex.q, ow.partyHex.r);
    const activeSightRadius = partyTerrain === 'hills' ? 3 : 2;
    const mapH = getOverworldHeight();
    const mapW = getOverworldWidth();

    // 1. Draw visible & explored Hexes (with viewport culling for crisp 60fps on larger maps!)
    const unchartedFrontierHexes: Array<{ cx: number; cy: number; col: number; row: number }> = [];
    for (let row = 0; row < mapH; row++) {
      for (let col = 0; col < mapW; col++) {
        const { x: cx, y: cy } = this.hexToPixel(col, row, r, ox, oy);
        if (cx < -r * 2.2 || cx > viewW + r * 2.2 || cy < -r * 2.2 || cy > viewH + r * 2.2) {
          continue;
        }
        const k = hexKey(col, row);
        const isExplored = exploredSet.has(k);
        const terrain = getHexTerrain(col, row);

        if (isExplored || terrain === 'deep_sea') {
          this.drawTerrainArt(ctx, terrain, cx, cy, r, col, row, cal.season, now);

          const distFromParty = hexDistance(ow.partyHex.q, ow.partyHex.r, col, row);
          if (distFromParty > activeSightRadius && terrain !== 'deep_sea') {
            this.traceHexPath(ctx, cx, cy, r + 0.3);
            ctx.fillStyle = 'rgba(14, 19, 28, 0.30)';
            ctx.fill();
          }
        } else {
          // Tier 3 Fog of War: Soft uncharted frontier (no harsh '?' grid spam!)
          const hasExploredNeighbor = getHexNeighbors(col, row).some((nb) =>
            exploredSet.has(hexKey(nb.q, nb.r))
          );
          if (hasExploredNeighbor) {
            unchartedFrontierHexes.push({ cx, cy, col, row });
          }
        }
      }
    }

    if (unchartedFrontierHexes.length > 0) {
      ctx.save();
      for (const f of unchartedFrontierHexes) {
        const drift = Math.sin(now * 0.0008 + f.col * 0.9 + f.row * 1.3) * (r * 0.08);
        const mistGrad = ctx.createRadialGradient(f.cx + drift, f.cy, r * 0.15, f.cx + drift, f.cy, r * 1.25);
        mistGrad.addColorStop(0, 'rgba(24, 32, 46, 0.62)');
        mistGrad.addColorStop(0.55, 'rgba(16, 22, 34, 0.36)');
        mistGrad.addColorStop(1, 'rgba(10, 15, 24, 0)');
        ctx.fillStyle = mistGrad;
        ctx.beginPath();
        ctx.arc(f.cx + drift, f.cy, r * 1.25, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.trailMarks.length > 0) {
      ctx.save();
      for (const m of this.trailMarks) {
        const age = (now - m.bornAt) / 4200;
        const alpha = Math.max(0, 0.55 * (1 - age));
        const mx = ox + m.u * r;
        const my = oy + m.v * r;
        ctx.fillStyle = `rgba(245, 222, 166, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(mx, my + 3, Math.max(1.8, r * 0.065), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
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
        ? activePath.length > 0 ? '#ff5b5b' : 'rgba(255, 96, 96, 0.88)'
        : routeLowFood
          ? activePath.length > 0 ? '#ffae42' : 'rgba(255, 174, 66, 0.85)'
          : activePath.length > 0 ? '#ffd859' : 'rgba(255, 224, 118, 0.82)';
      const pillColor = routeOutOfFood ? '#ff6464' : routeLowFood ? '#ffae42' : '#ffd859';
      const pillText = routeOutOfFood
        ? `${estDays.toFixed(1)}d · ⚠ NO FOOD!`
        : routeLowFood
          ? `${estDays.toFixed(1)}d · ⚠ LOW FOOD`
          : `${estDays.toFixed(1)}d`;

      ctx.save();
      ctx.strokeStyle = pathStroke;
      ctx.lineWidth = r >= 44 ? 3.6 : 2.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      const startP = {
        x: ox + (this.partyVisU ?? 0) * r,
        y: oy + (this.partyVisV ?? 0) * r,
      };
      ctx.moveTo(startP.x, startP.y);
      for (const step of previewPath) {
        const sp = this.hexToPixel(step.q, step.r, r, ox, oy);
        ctx.lineTo(sp.x, sp.y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      const endP = this.hexToPixel(previewPath[previewPath.length - 1].q, previewPath[previewPath.length - 1].r, r, ox, oy);
      ctx.font = 'bold 10.5px monospace';
      const pillW = Math.max(44, ctx.measureText(pillText).width + 12);
      const pillX = Math.max(4, Math.min(viewW - pillW - 4, endP.x - pillW / 2));
      const pillY = Math.max(4, endP.y - r * 0.85 - 14);
      ctx.fillStyle = 'rgba(12, 17, 26, 0.92)';
      ctx.fillRect(pillX, pillY, pillW, 16);
      ctx.strokeStyle = pillColor;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(pillX, pillY, pillW, 16);
      ctx.fillStyle = pillColor;
      ctx.textAlign = 'center';
      ctx.fillText(pillText, pillX + pillW / 2, pillY + 11.5);
      ctx.restore();
    }

    if (hoverHex) {
      const hc = this.hexToPixel(hoverHex.q, hoverHex.r, r, ox, oy);
      const passable = isHexPassable(hoverHex.q, hoverHex.r, Boolean(ow.hasBoat), Boolean(ow.hasSloop));
      this.traceHexPath(ctx, hc.x, hc.y, r - 1.5);
      ctx.strokeStyle = passable ? 'rgba(255, 216, 89, 0.92)' : 'rgba(255, 92, 92, 0.88)';
      ctx.lineWidth = r >= 44 ? 2.6 : 2.0;
      ctx.stroke();
    }

    // 4. Discovered Wilderness POIs
    for (const poi of getOverworldPois()) {
      if (!exploredSet.has(hexKey(poi.q, poi.r))) continue;
      const visited = visitedPoiSet.has(poi.id);
      const { x: px, y: py } = this.hexToPixel(poi.q, poi.r, r, ox, oy);
      this.drawPoiMarker(ctx, poi, px, py, r, visited);
      const hovered = hoverHex?.q === poi.q && hoverHex?.r === poi.r;
      if (hovered || (r >= 52 && !visited && hexDistance(ow.partyHex.q, ow.partyHex.r, poi.q, poi.r) <= activeSightRadius)) {
        this.drawPill(ctx, px, py + r * 0.56, poi.name, visited ? '#9fb4c8' : '#62e5ff');
      }
    }

    // Precompute active/ready quest markers for Dungeons and Towns
    const allWorldQuests = Object.values(world.quests);
    const activeQuestDungeonIds = new Set<string>();
    const readyQuestTownIds = new Set<string>();
    const activeInTownQuestTownIds = new Set<string>();
    for (const q of allWorldQuests) {
      if (q.status === 'completed') {
        readyQuestTownIds.add(q.townId);
      } else if (q.status === 'active') {
        if (q.dungeonId && getDungeonHexes()[q.dungeonId]) {
          activeQuestDungeonIds.add(q.dungeonId);
        } else {
          activeInTownQuestTownIds.add(q.townId);
        }
      }
    }

    // 5. Discovered Dungeons
    for (const [did, pos] of Object.entries(getDungeonHexes())) {
      if (!discoveredSet.has(did)) continue;
      const d = world.dungeons[did];
      if (!d) continue;
      const { x: dx, y: dy } = this.hexToPixel(pos.q, pos.r, r, ox, oy);
      const isPacified = Boolean(d.bossDefeated);
      const highThreat = !isPacified && (d.threat ?? 0) >= 60;
      const hasActiveQuest = activeQuestDungeonIds.has(did);
      const isDesertTomb = getHexTerrain(pos.q, pos.r) === 'desert' || this.isDesertSurrounded(pos.q, pos.r);

      if (hasActiveQuest) {
        const qPulse = 0.55 + 0.4 * Math.sin(now * 0.008 + pos.q);
        ctx.strokeStyle = `rgba(255, 216, 89, ${qPulse.toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(dx, dy, r * 0.54, 0, Math.PI * 2);
        ctx.stroke();
      } else if (highThreat) {
        const pulse = 0.4 + 0.35 * Math.sin(now * 0.008);
        ctx.strokeStyle = `rgba(255, 86, 86, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(dx, dy, r * 0.50, 0, Math.PI * 2);
        ctx.stroke();
      }

      const archR = Math.max(9, Math.min(22, r * 0.34));
      if (isDesertTomb && r >= 36) {
        // Sandstone pylon tomb facade!
        ctx.fillStyle = '#b58d52';
        ctx.beginPath();
        ctx.moveTo(dx - archR * 1.25, dy + archR * 0.85);
        ctx.lineTo(dx - archR * 0.9, dy - archR * 0.95);
        ctx.lineTo(dx + archR * 0.9, dy - archR * 0.95);
        ctx.lineTo(dx + archR * 1.25, dy + archR * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = hasActiveQuest ? '#ffd859' : isPacified ? '#66e088' : '#ff6b57';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = '#141923';
        ctx.fillRect(dx - archR * 0.42, dy - archR * 0.25, archR * 0.84, archR * 1.1);
      } else {
        ctx.fillStyle = '#141923';
        ctx.beginPath();
        ctx.arc(dx, dy + 2, archR, Math.PI, 0);
        ctx.lineTo(dx + archR, dy + archR * 0.85);
        ctx.lineTo(dx - archR, dy + archR * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = hasActiveQuest ? '#ffd859' : isPacified ? '#66e088' : '#ff6b57';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = isPacified ? '#66e088' : '#ffb8a8';
      ctx.font = `bold ${r >= 44 ? 12 : 9}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(isPacified ? '✓' : '⚔', dx, dy + (r >= 44 ? 6 : 5));

      if (hasActiveQuest) {
        const bob = Math.round(Math.sin(now * 0.007 + pos.q) * 1.5);
        ctx.fillStyle = '#101622';
        ctx.beginPath();
        ctx.arc(dx + archR * 0.95, dy - archR * 0.9 + bob, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#ffd859';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('★', dx + archR * 0.95, dy - archR * 0.9 + 3.5 + bob);
      }

      const hovered = hoverHex?.q === pos.q && hoverHex?.r === pos.r;
      const partyHere = ow.partyHex.q === pos.q && ow.partyHex.r === pos.r;
      if (hovered || partyHere || r >= 44 || (hasActiveQuest && r >= 22)) {
        this.drawPill(ctx, dx, dy + Math.max(18, r * 0.60), d.name, hasActiveQuest ? '#ffd859' : isPacified ? '#66e088' : '#ffb8a8');
      }
    }

    // 5c. Active Weathered Treasure Map "X Marks the Spot" Beacons
    const foundMaps = ow.foundTreasureMaps ?? [];
    const dugMaps = ow.dugTreasureMaps ?? [];
    for (const tm of getActiveTreasureMaps()) {
      if (!foundMaps.includes(tm.id) || dugMaps.includes(tm.id)) continue;
      const { x: tx, y: ty } = this.hexToPixel(tm.q, tm.r, r, ox, oy);
      const pulse = 0.65 + 0.35 * Math.sin(now * 0.009 + tm.q);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 216, 89, ${pulse.toFixed(2)})`;
      ctx.lineWidth = 2.8;
      const sz = Math.min(20, r * 0.34);
      ctx.beginPath();
      ctx.moveTo(tx - sz, ty - sz);
      ctx.lineTo(tx + sz, ty + sz);
      ctx.moveTo(tx + sz, ty - sz);
      ctx.lineTo(tx - sz, ty + sz);
      ctx.stroke();
      ctx.restore();
    }

    // 5d. Surveyed Uncharted Micro-Landmarks
    for (const lm of ow.surveyedLandmarks ?? []) {
      const { x: lx, y: ly } = this.hexToPixel(lm.q, lm.r, r, ox, oy);
      ctx.save();
      ctx.fillStyle = 'rgba(14, 22, 34, 0.85)';
      ctx.beginPath();
      ctx.arc(lx, ly + 2, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#9ef2b4';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = '#9ef2b4';
      ctx.font = 'bold 8.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✦', lx, ly + 5);
      const hovered = hoverHex?.q === lm.q && hoverHex?.r === lm.r;
      if (hovered) {
        this.drawPill(ctx, lx, ly - r * 0.56, lm.name, '#9ef2b4');
      }
      ctx.restore();
    }

    // 5e. Custom Player Map Pins
    for (const pin of ow.mapPins ?? []) {
      const { x: pxPin, y: pyPin } = this.hexToPixel(pin.q, pin.r, r, ox, oy);
      const pm = MAP_PIN_META[pin.icon] ?? MAP_PIN_META.star;
      ctx.save();
      ctx.fillStyle = '#101622';
      ctx.beginPath();
      ctx.arc(pxPin - r * 0.32, pyPin - r * 0.32, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pm.color;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = pm.color;
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pm.glyph, pxPin - r * 0.32, pyPin - r * 0.32 + 3.5);
      const hovered = hoverHex?.q === pin.q && hoverHex?.r === pin.r;
      if (hovered || r >= 54) {
        this.drawPill(ctx, pxPin, pyPin - r * 0.64, `📌 ${pin.label}`, pm.color);
      }
      ctx.restore();
    }

    // 5b. Living World Roamers (full crispness inside active sight, faint rumor silhouette in distant explored territory!)
    for (const rm of ow.roamers ?? []) {
      if (rm.resolved) continue;
      const dist = hexDistance(ow.partyHex.q, ow.partyHex.r, rm.q, rm.r);
      const inSight = dist <= activeSightRadius + 1;
      if (!inSight && !exploredSet.has(hexKey(rm.q, rm.r))) continue;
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
      ctx.globalAlpha = inSight ? 1 : 0.58;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, Math.min(24, r * 0.46) * (0.94 + pulse * 0.08), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(14, 18, 28, 0.92)';
      ctx.beginPath();
      ctx.arc(rx, ry, Math.min(16, r * 0.32), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.font = `bold ${r >= 44 ? 13 : 11}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(icon, rx, ry + 4.5);
      const hovered = hoverHex?.q === rm.q && hoverHex?.r === rm.r;
      if (hovered || (ow.partyHex.q === rm.q && ow.partyHex.r === rm.r) || (inSight && r >= 52)) {
        this.drawPill(ctx, rx, ry - Math.max(18, r * 0.56), rm.name, color);
      }
      ctx.restore();
    }

    // 6. Towns & Caravan Destination Beacon
    for (const [tid, pos] of Object.entries(getTownHexes())) {
      const town = world.towns[tid];
      if (!town) continue;
      if (!exploredSet.has(hexKey(pos.q, pos.r))) continue;
      const { x: tx, y: ty } = this.hexToPixel(pos.q, pos.r, r, ox, oy);
      const isCaravanGoal = ow.activeCaravan?.toTownId === tid;

      if (isCaravanGoal) {
        const pulse = 0.5 + 0.45 * Math.sin(now * 0.008);
        ctx.strokeStyle = `rgba(114, 255, 160, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(tx, ty, Math.min(34, r * 0.62), 0, Math.PI * 2);
        ctx.stroke();
      }

      this.drawTownLandmark(ctx, tx, ty, r, town, pos.q, pos.r, Boolean(pos.isPort), world.timeOfDay ?? 'day', now);

      const hasTurnIn = readyQuestTownIds.has(tid);
      const hasLocalQuest = activeInTownQuestTownIds.has(tid);
      if (hasTurnIn || hasLocalQuest) {
        const bob = Math.round(Math.sin(now * 0.007 + pos.q) * 1.5);
        const badgeColor = hasTurnIn ? '#69e38a' : '#ffd859';
        const bx = tx + Math.max(13, r * 0.34);
        const by = ty - Math.max(12, r * 0.30) + bob;
        ctx.fillStyle = '#101622';
        ctx.beginPath();
        ctx.arc(bx, by, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = badgeColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.fillStyle = badgeColor;
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(hasTurnIn ? '?' : '★', bx, by + 3.5);
      }

      const portMark = pos.isPort ? ' ⚓' : '';
      this.drawPill(
        ctx,
        tx,
        ty + Math.max(18, r * 0.58),
        `${town.name}${portMark}`,
        isCaravanGoal ? '#7dffb2' : '#ffd859'
      );
    }

    // 6a. Player's Domain Stronghold Landmark (when founded on an Overworld hex)
    const sh = world.stronghold;
    if (sh?.claimed && sh.hex) {
      const { x: sx, y: sy } = this.hexToPixel(sh.hex.q, sh.hex.r, r, ox, oy);
      this.drawStrongholdLandmark(ctx, sx, sy, r, sh, world.timeOfDay ?? 'day', now);
      this.drawPill(
        ctx,
        sx,
        sy + Math.max(19, r * 0.6),
        `🏰 ${sh.name}`,
        '#ffd859'
      );
    }

    // 6b. Parked Expedition Cart / Wagon Marker
    const expCart = controller.state.cart;
    if (expCart && !expCart.attached && expCart.parkedHex) {
      const { x: cx, y: cy } = this.hexToPixel(expCart.parkedHex.q, expCart.parkedHex.r, r, ox, oy);
      ctx.save();
      const offX = cx + Math.min(26, r * 0.42);
      const offY = cy + Math.min(18, r * 0.25);
      ctx.fillStyle = 'rgba(18, 24, 38, 0.92)';
      ctx.beginPath();
      ctx.arc(offX, offY, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffae42';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = expCart.tier === 'ironbound_wagon' ? '#f0e6ce' : '#c9883a';
      ctx.fillRect(offX - 5, offY - 4, 10, 6);
      ctx.fillStyle = '#5a3618';
      ctx.fillRect(offX - 4, offY + 2, 3, 3);
      ctx.fillRect(offX + 1, offY + 2, 3, 3);
      this.drawPill(
        ctx,
        offX,
        offY + 16,
        expCart.tier === 'ironbound_wagon' ? 'PARKED WAGON' : 'PARKED CART',
        '#ffae42'
      );
      ctx.restore();
    }

    // 7. Gliding Party Token (with Boat/Sloop hull, wake ripples, Cart badge, & Food alerts!)
    const px = ox + (this.partyVisU ?? 0) * r;
    const py = oy + (this.partyVisV ?? 0) * r;
    const onWater = partyTerrain === 'river' || partyTerrain === 'coast' || partyTerrain === 'deep_sea';
    const bob = Math.sin(now * 0.007) * (r >= 44 ? 2.4 : 1.8);
    const atlas = getSpriteAtlas();
    const leader = controller.getLeader();
    const spKey: SpriteKey =
      leader?.kind === 'hero' && leader.heroClass ? leader.heroClass : 'fighter';

    const tokenR = Math.max(13, Math.min(26, r * 0.44));
    ctx.save();
    if (onWater) {
      const wakePhase = (now * 0.0014) % 1;
      ctx.strokeStyle = `rgba(142, 232, 255, ${(0.65 * (1 - wakePhase)).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(px, py + 8, tokenR * (1.0 + wakePhase * 0.8), tokenR * (0.45 + wakePhase * 0.35), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Subtle ground shadow beneath the party medallion
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(px, py + tokenR * 0.72, tokenR * 0.9, tokenR * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    const showFoodAlert = !rationStatus.onTownHex && rationStatus.level !== 'ok';
    const isFoodCrit = rationStatus.level === 'starving' || rationStatus.level === 'empty';
    if (showFoodAlert) {
      const warnPulse = 0.4 + 0.5 * Math.abs(Math.sin(now * (isFoodCrit ? 0.009 : 0.005)));
      ctx.strokeStyle = isFoodCrit
        ? `rgba(255, 76, 76, ${warnPulse.toFixed(2)})`
        : `rgba(255, 174, 66, ${warnPulse.toFixed(2)})`;
      ctx.lineWidth = isFoodCrit ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(px, py - 2, tokenR * 1.28, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(12, 18, 30, 0.90)';
    ctx.beginPath();
    ctx.arc(px, py - 2, tokenR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = showFoodAlert ? (isFoodCrit ? '#ff5555' : '#ffae42') : '#ffd859';
    ctx.lineWidth = showFoodAlert ? 2.8 : 2.5;
    ctx.stroke();

    if (onWater) {
      ctx.fillStyle = '#8f5d32';
      ctx.beginPath();
      ctx.moveTo(px - 12, py + 5);
      ctx.lineTo(px + 12, py + 5);
      ctx.lineTo(px + 8, py + 11);
      ctx.lineTo(px - 8, py + 11);
      ctx.closePath();
      ctx.fill();
      if (ow.hasSloop) {
        ctx.fillStyle = '#f8f0dc';
        ctx.beginPath();
        ctx.moveTo(px + 2, py + 4);
        ctx.lineTo(px + 2, py - 13);
        ctx.lineTo(px + 13, py + 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    const spriteSize = Math.max(20, Math.min(40, Math.round(tokenR * 1.55)));
    ctx.drawImage(atlas.canvases[spKey], 0, 0, 16, 16, px - spriteSize / 2, py - spriteSize / 2 - 3 + bob, spriteSize, spriteSize);

    if (expCart?.attached && !onWater) {
      const tx = px + tokenR * 1.05;
      const ty = py + tokenR * 0.48;
      ctx.fillStyle = 'rgba(12, 18, 30, 0.92)';
      ctx.beginPath();
      ctx.arc(tx, ty, 9.5, 0, Math.PI * 2);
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
      this.drawPill(ctx, px, py - tokenR - 14, 'CARAVAN ESCORT', '#7dffb2');
    }
    if (showFoodAlert) {
      const foodPillY = ow.activeCaravan ? py - tokenR - 30 : py - tokenR - 14;
      const foodPillText =
        rationStatus.level === 'starving'
          ? `☠ STARVING D${rationStatus.starvationDays}`
          : rationStatus.level === 'empty'
            ? '⚠ NO RATIONS!'
            : `⚠ LOW FOOD (${rationStatus.daysLeft.toFixed(1)}d)`;
      this.drawPill(ctx, px, foodPillY, foodPillText, isFoodCrit ? '#ff6464' : '#ffae42');
    }
    ctx.restore();

    // 7b. Time-of-day, Night Lantern Glow & Weather Atmosphere
    this.drawAtmosphereAndLighting(
      ctx,
      viewW,
      viewH,
      px,
      py,
      r,
      world.timeOfDay ?? 'day',
      world.weather ?? 'clear',
      cal.season,
      partyTerrain,
      now
    );

    if (viewW > 640) {
      const isOverview = this.isZoomedOutOverview();
      const modeTag = isOverview ? 'ATLAS OVERVIEW [M]' : 'EXPEDITION VIEW [M]';
      ctx.save();
      ctx.fillStyle = 'rgba(10, 15, 24, 0.72)';
      ctx.fillRect(0, 0, viewW, 28);
      ctx.fillStyle = '#f2d38a';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `${world.regionName.toUpperCase()} · ${cal.seasonIcon} ${cal.formattedDate} · ${modeTag}`,
        viewW / 2,
        19,
        viewW - 24
      );
      ctx.restore();
    }

    // 8. Visible Cartographer Coordinate Index (Top Column q & Left Row r Edge Rulers)
    const rulerTopY = viewW > 640 ? 28 : 0;
    this.drawCoordinateIndexRulers(ctx, viewW, viewH, rulerTopY, mapW, mapH, r, ox, oy, hoverHex, ow.partyHex);

    // 8a. Transient Overworld Event Alert Banner (e.g., LOST IN THE DEEP WOODS!)
    const owNotice = controller.overworldNotice;
    if (owNotice && now < owNotice.untilMs) {
      const fade = Math.min(1, (owNotice.untilMs - now) / 600);
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.font = 'bold 12px monospace';
      const padX = 14;
      const boxW = Math.min(viewW - 44, ctx.measureText(owNotice.text).width + padX * 2);
      const boxH = 30;
      const bx = Math.round((viewW - boxW) / 2);
      const by = rulerTopY + 26;
      ctx.fillStyle = owNotice.tone === 'warn' ? 'rgba(66, 26, 12, 0.94)' : 'rgba(18, 44, 28, 0.94)';
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeStyle = owNotice.tone === 'warn' ? '#ffae42' : '#69e38a';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, by, boxW, boxH);
      ctx.fillStyle = owNotice.tone === 'warn' ? '#ffe099' : '#c2ffcf';
      ctx.textAlign = 'center';
      ctx.fillText(owNotice.text, viewW / 2, by + 19, boxW - 14);
      ctx.restore();
    }

    // 8b. Hover Hex Floating Inspector Card (Coordinates, Feature, and All Quests in Cell)
    const inspectHex = hoverHex ?? ow.partyHex;
    const inspectKey = hexKey(inspectHex.q, inspectHex.r);
    const isExp = exploredSet.has(inspectKey);
    const t = getHexTerrain(inspectHex.q, inspectHex.r);
    const meta = TERRAIN_META[t];
    const tId = findTownAtHex(inspectHex.q, inspectHex.r);
    const dId = findDungeonAtHex(inspectHex.q, inspectHex.r);
    const poi = findPoiAtHex(inspectHex.q, inspectHex.r);
    const shHere =
      world.stronghold?.claimed &&
      world.stronghold.hex &&
      world.stronghold.hex.q === inspectHex.q &&
      world.stronghold.hex.r === inspectHex.r
        ? world.stronghold
        : null;
    const inspectQuests = this.collectHexQuestHints(
      world,
      ow,
      inspectHex.q,
      inspectHex.r,
      discoveredSet,
      exploredSet,
      activeSightRadius
    );

    const isTouch =
      viewW <= 640 ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(hover: none) and (pointer: coarse)').matches);

    if (hoverHex && !isTouch) {
      const hoverPx = this.hexToPixel(hoverHex.q, hoverHex.r, r, ox, oy);
      this.drawHexHoverTooltip(
        ctx,
        viewW,
        viewH,
        rulerTopY + 18,
        hoverPx.x,
        hoverPx.y,
        r,
        hoverHex.q,
        hoverHex.r,
        hexDistance(ow.partyHex.q, ow.partyHex.r, hoverHex.q, hoverHex.r),
        isExp,
        t,
        shHere ? `🏰 ${shHere.name} (Tier ${shHere.tier}/4)` : tId ? world.towns[tId]?.name ?? null : null,
        dId && discoveredSet.has(dId) ? world.dungeons[dId]?.name ?? null : null,
        isExp && poi ? `${poi.name}${visitedPoiSet.has(poi.id) ? ' (Visited)' : ''}` : null,
        isExp ? (ow.surveyedLandmarks ?? []).find((l) => l.q === hoverHex.q && l.r === hoverHex.r)?.name ?? null : null,
        (ow.mapPins ?? []).find((p) => p.q === hoverHex.q && p.r === hoverHex.r)?.label ?? null,
        Boolean(ow.hasBoat),
        inspectQuests
      );
    }

    // 8c. Bottom Info Strip (Hovered Hex or Current Hex Status — always includes Hex (q,r) & Quests)
    let stripText = '';
    const questSummary =
      inspectQuests.length > 0
        ? ` · ${inspectQuests.map((qh) => `${qh.badge} ${qh.text}`).join(' · ')}`
        : '';
    if (!isExp && t !== 'deep_sea') {
      stripText = isTouch
        ? `Hex (${inspectHex.q},${inspectHex.r}) · Uncharted Frontier — Tap to scout!${questSummary}`
        : `Hex (${inspectHex.q},${inspectHex.r}) · Uncharted Frontier — Click or march with WASD to scout!${questSummary}`;
    } else {
      const surveyedLm = (ow.surveyedLandmarks ?? []).find((l) => l.q === inspectHex.q && l.r === inspectHex.r);
      const customPin = (ow.mapPins ?? []).find((p) => p.q === inspectHex.q && p.r === inspectHex.r);
      const isSurveyed = Boolean(ow.surveyedHexes?.includes(inspectKey));
      const feature = shHere
        ? `Stronghold: 🏰 ${shHere.name} (Tier ${shHere.tier}/4)`
        : tId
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
      stripText = `Hex (${inspectHex.q},${inspectHex.r}) · ${meta.label} (${meta.baseDays}d/hex${meta.lostChance > 0 ? ` · ${Math.round(meta.lostChance * 100)}% Lost` : ''}${boatTag}) — ${feature}${pinNote}${questSummary}`;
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

  /** Collects active/ready quests, treasure maps, caravans, and bounties associated with a map hex (q,r). */
  private collectHexQuestHints(
    world: GameController['state']['world'],
    ow: NonNullable<GameController['state']['world']['overworld']>,
    q: number,
    r: number,
    discoveredSet: Set<string>,
    exploredSet: Set<string>,
    activeSightRadius: number
  ): Array<{ badge: string; text: string; color: string }> {
    const hints: Array<{ badge: string; text: string; color: string }> = [];
    const seen = new Set<string>();
    const pushUnique = (badge: string, text: string, color: string) => {
      const k = `${badge}|${text}`;
      if (seen.has(k)) return;
      seen.add(k);
      hints.push({ badge, text, color });
    };

    const tId = findTownAtHex(q, r);
    const dId = findDungeonAtHex(q, r);
    const allQuests = Object.values(world.quests);
    const coordPattern = new RegExp(`\\(\\s*${q}\\s*,\\s*${r}\\s*\\)`);

    let availableHereCount = 0;
    for (const quest of allQuests) {
      if (quest.status === 'completed' && tId && quest.townId === tId) {
        pushUnique('✅', `Turn in: ${quest.title} (${quest.giverName})`, '#66e088');
      } else if (quest.status === 'active') {
        if (dId && discoveredSet.has(dId) && quest.dungeonId === dId) {
          const prog = quest.targetCount > 1 ? ` (${quest.progress}/${quest.targetCount})` : '';
          pushUnique('⚔', `Quest: ${quest.title}${prog}`, '#ffd859');
        } else if (tId && quest.townId === tId && (!quest.dungeonId || !getDungeonHexes()[quest.dungeonId])) {
          pushUnique('★', `Quest: ${quest.title}`, '#ffd859');
        } else if (coordPattern.test(quest.description)) {
          pushUnique('🧭', `Quest: ${quest.title}`, '#ffd859');
        }
      } else if (quest.status === 'available' && tId && quest.townId === tId) {
        availableHereCount++;
      }
    }

    if (availableHereCount > 0 && tId) {
      pushUnique('!', `${availableHereCount} available quest${availableHereCount === 1 ? '' : 's'} in town`, '#7ce2ff');
    }

    // Active Caravan Escort destination hex
    if (ow.activeCaravan && tId && ow.activeCaravan.toTownId === tId) {
      pushUnique(
        '🚚',
        `Caravan Delivery: ${ow.activeCaravan.cargoName} (+${ow.activeCaravan.rewardGp} GP)`,
        '#7dffb2'
      );
    }

    // Active Weathered Treasure Maps pointing to (q, r)
    const foundMaps = ow.foundTreasureMaps ?? [];
    const dugMaps = ow.dugTreasureMaps ?? [];
    for (const tm of getActiveTreasureMaps()) {
      if (tm.q === q && tm.r === r && foundMaps.includes(tm.id) && !dugMaps.includes(tm.id)) {
        pushUnique('🗺️', `Treasure Map: ${tm.title}`, '#ffd859');
      }
    }

    // Active Monster Bounties / Living-World Roamers on this hex
    for (const rm of ow.roamers ?? []) {
      if (rm.resolved || rm.q !== q || rm.r !== r) continue;
      const dist = hexDistance(ow.partyHex.q, ow.partyHex.r, rm.q, rm.r);
      if (dist <= activeSightRadius + 1 || exploredSet.has(hexKey(rm.q, rm.r))) {
        const badge = rm.kind === 'monster_bounty' ? '★' : rm.kind === 'raider_warband' ? '☠' : '⚑';
        const color =
          rm.kind === 'monster_bounty'
            ? '#ffae42'
            : rm.kind === 'raider_warband'
              ? '#ff6b6b'
              : '#7ce2ff';
        pushUnique(badge, rm.name, color);
      }
    }

    return hints;
  }

  /** Draws subtle cartographer column (q) and row (r) coordinate index rulers along the top & left edges. */
  private drawCoordinateIndexRulers(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    topY: number,
    mapW: number,
    mapH: number,
    r: number,
    ox: number,
    oy: number,
    hoverHex: { q: number; r: number } | null,
    partyHex: { q: number; r: number }
  ): void {
    const topBarH = 16;
    const leftBarW = 22;
    const bottomLimit = viewH - 26;

    ctx.save();
    // Top column index strip (q)
    ctx.fillStyle = 'rgba(10, 15, 24, 0.74)';
    ctx.fillRect(0, topY, viewW, topBarH);
    ctx.strokeStyle = 'rgba(218, 178, 96, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, topY + topBarH);
    ctx.lineTo(viewW, topY + topBarH);
    ctx.stroke();

    // Left row index strip (r)
    ctx.fillStyle = 'rgba(10, 15, 24, 0.74)';
    ctx.fillRect(0, topY + topBarH, leftBarW, Math.max(0, bottomLimit - (topY + topBarH)));
    ctx.beginPath();
    ctx.moveTo(leftBarW, topY + topBarH);
    ctx.lineTo(leftBarW, bottomLimit);
    ctx.stroke();

    // Corner label "q,r"
    ctx.fillStyle = '#9fb4c8';
    ctx.font = 'bold 8.5px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('q,r', leftBarW / 2, topY + 11);

    // Column ticks (q = 0..mapW-1)
    const minColStep = r < 14 ? 2 : 1;
    for (let col = 0; col < mapW; col++) {
      const isHover = hoverHex?.q === col;
      const isParty = partyHex.q === col;
      if (!isHover && !isParty && col % minColStep !== 0) continue;
      const px = this.hexToPixel(col, 0, r, ox, oy).x;
      if (px < leftBarW + 8 || px > viewW - 8) continue;
      if (isHover) {
        ctx.fillStyle = 'rgba(255, 216, 89, 0.22)';
        ctx.fillRect(px - 10, topY + 1, 20, topBarH - 2);
      }
      ctx.fillStyle = isHover ? '#ffd859' : isParty ? '#7ce2ff' : 'rgba(205, 218, 236, 0.76)';
      ctx.font = isHover || isParty ? 'bold 10px monospace' : '9.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(col), px, topY + 11.5);
    }

    // Row ticks (r = 0..mapH-1)
    const minRowStep = r < 14 ? 2 : 1;
    for (let row = 0; row < mapH; row++) {
      const isHover = hoverHex?.r === row;
      const isParty = partyHex.r === row;
      if (!isHover && !isParty && row % minRowStep !== 0) continue;
      const py = this.hexToPixel(0, row, r, ox, oy).y;
      if (py < topY + topBarH + 8 || py > bottomLimit - 6) continue;
      if (isHover) {
        ctx.fillStyle = 'rgba(255, 216, 89, 0.22)';
        ctx.fillRect(1, py - 7, leftBarW - 2, 14);
      }
      ctx.fillStyle = isHover ? '#ffd859' : isParty ? '#7ce2ff' : 'rgba(205, 218, 236, 0.76)';
      ctx.font = isHover || isParty ? 'bold 10px monospace' : '9.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(row), leftBarW / 2, py + 3.5);
    }

    ctx.restore();
  }

  /** Renders a crisp floating tooltip near the hovered hex showing coordinates, terrain/feature, and quests. */
  private drawHexHoverTooltip(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    minTopY: number,
    hexX: number,
    hexY: number,
    hexR: number,
    q: number,
    r: number,
    distFromParty: number,
    isExplored: boolean,
    terrain: HexTerrain,
    townName: string | null,
    dungeonName: string | null,
    poiLabel: string | null,
    surveyedName: string | null,
    pinLabel: string | null,
    hasBoat: boolean,
    quests: Array<{ badge: string; text: string; color: string }>
  ): void {
    const meta = TERRAIN_META[terrain];
    const lines: Array<{ text: string; color: string; bold?: boolean }> = [];

    const distTag = distFromParty === 0 ? 'Here' : `${distFromParty} hex${distFromParty === 1 ? '' : 'es'}`;
    if (!isExplored && terrain !== 'deep_sea') {
      lines.push({ text: `Hex (${q}, ${r}) · Uncharted (${distTag})`, color: '#ffd859', bold: true });
    } else {
      lines.push({ text: `Hex (${q}, ${r}) · ${meta.label} (${distTag})`, color: '#ffd859', bold: true });
      const subParts: string[] = [];
      if (townName) subParts.push(`Settlement: ${townName}`);
      else if (dungeonName) subParts.push(`Dungeon: ${dungeonName}`);
      else if (poiLabel) subParts.push(poiLabel);
      else if (surveyedName) subParts.push(`Surveyed: ${surveyedName}`);
      if (meta.impassable) {
        subParts.push('Impassable');
      } else {
        subParts.push(`${meta.baseDays}d/hex`);
        if (meta.requiresBoat) subParts.push(hasBoat ? 'By Boat' : 'Needs Boat');
      }
      if (subParts.length > 0) {
        lines.push({ text: subParts.join(' · '), color: '#cfdcf0' });
      }
      if (pinLabel) {
        lines.push({ text: `📌 ${pinLabel}`, color: '#9ef2b4' });
      }
    }

    for (const qh of quests.slice(0, 5)) {
      lines.push({ text: `${qh.badge} ${qh.text}`, color: qh.color, bold: true });
    }

    ctx.save();
    const padX = 9;
    const padY = 6;
    const lineH = 14;
    let maxW = 0;
    for (const ln of lines) {
      ctx.font = `${ln.bold ? 'bold ' : ''}11px monospace`;
      maxW = Math.max(maxW, ctx.measureText(ln.text).width);
    }
    const boxW = Math.min(viewW - 40, Math.ceil(maxW + padX * 2));
    const boxH = padY * 2 + lines.length * lineH;

    // Position neatly to the right/above the hovered hex, flipping if near screen edges
    let bx = hexX + Math.max(18, hexR * 0.82);
    if (bx + boxW > viewW - 10) {
      bx = hexX - Math.max(18, hexR * 0.82) - boxW;
    }
    bx = Math.max(28, Math.min(viewW - boxW - 8, bx));

    let by = hexY - boxH * 0.5;
    if (by < minTopY + 4) by = minTopY + 4;
    if (by + boxH > viewH - 32) by = viewH - 32 - boxH;

    ctx.fillStyle = 'rgba(10, 15, 24, 0.94)';
    ctx.fillRect(bx, by, boxW, boxH);
    ctx.strokeStyle = quests.length > 0 ? '#ffd859' : 'rgba(218, 178, 96, 0.55)';
    ctx.lineWidth = quests.length > 0 ? 1.5 : 1.1;
    ctx.strokeRect(bx, by, boxW, boxH);

    ctx.textAlign = 'left';
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      ctx.font = `${ln.bold ? 'bold ' : ''}11px monospace`;
      ctx.fillStyle = ln.color;
      ctx.fillText(ln.text, bx + padX, by + padY + 10 + i * lineH, boxW - padX * 2);
    }
    ctx.restore();
  }

  private drawPill(ctx: CanvasRenderingContext2D, cx: number, cy: number, text: string, color: string): void {
    ctx.save();
    const fontPx = this.lastHexR >= 44 ? 11.5 : this.lastHexR >= 30 ? 10.5 : 9.5;
    const pillH = this.lastHexR >= 44 ? 17 : this.lastHexR >= 30 ? 15 : 13;
    ctx.font = `bold ${fontPx}px monospace`;
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = 'rgba(10, 15, 24, 0.90)';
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
