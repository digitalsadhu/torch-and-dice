/**
 * Pixel Particle, Weapon Slash, Spell VFX, Lunge/Recoil & Micro Screen-Shake System.
 * Pure 2D pixel-aligned rendering so every spark, ember, and slash matches the 8-bit grid.
 */

export interface Particle {
  x: number; // world px
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  lifeMs: number;
  ageMs: number;
  gravity: number;
  shape: 'square' | 'cross';
}

export interface SlashEffect {
  x: number; // tile x
  y: number; // tile y
  angle: number;
  color: string;
  secondaryColor: string;
  crit: boolean;
  createdAt: number;
  durationMs: number;
}

export interface DynamicFlashLight {
  x: number; // tile x
  y: number; // tile y
  radius: number; // tiles
  rgb: string; // e.g. '100, 220, 255'
  intensity: number;
  createdAt: number;
  durationMs: number;
}

export interface EntityOffset {
  id: string;
  dx: number; // px offset
  dy: number;
  createdAt: number;
  durationMs: number;
}

interface VisualTileTween {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startAt: number;
  durationMs: number;
}

export type BossDeathTheme =
  | 'fire'
  | 'acid'
  | 'undead'
  | 'eldritch'
  | 'construct'
  | 'warlord'
  | 'subdued';

export interface ShockwaveRing {
  x: number; // tile x
  y: number; // tile y
  color: string;
  innerColor: string;
  startRadius: number;
  endRadius: number;
  lineWidth: number;
  createdAt: number;
  durationMs: number;
}

export interface BossDeathEffect {
  x: number; // tile x
  y: number; // tile y
  sprite: HTMLCanvasElement | null;
  whiteSprite: HTMLCanvasElement | null;
  tintSprite: HTMLCanvasElement | null;
  theme: BossDeathTheme;
  isDungeonLord: boolean;
  createdAt: number;
  durationMs: number;
  stage: number;
}

export interface ScreenFlash {
  color: string;
  maxAlpha: number;
  createdAt: number;
  durationMs: number;
}

export interface LightningBeamEffect {
  points: Array<{ x: number; y: number }>; // tile coordinates along bolt
  createdAt: number;
  durationMs: number;
}

interface BossDeathPalette {
  colors: string[];
  accent: string;
  ringColor: string;
  ringInner: string;
  beamColor: string;
  flashRgb: string;
  screenFlashColor: string;
  particleGravity: number;
  soulShape: 'square' | 'cross';
}

const BOSS_DEATH_PALETTES: Record<BossDeathTheme, BossDeathPalette> = {
  fire: {
    colors: ['#ff5c28', '#ffae38', '#ffd859', '#ff2d2d', '#fff4c2'],
    accent: '#ff8a2b',
    ringColor: '#ff7b29',
    ringInner: '#fff4c2',
    beamColor: 'rgba(255, 138, 43, 0.72)',
    flashRgb: '255, 132, 48',
    screenFlashColor: '255, 152, 64',
    particleGravity: -24,
    soulShape: 'square',
  },
  acid: {
    colors: ['#7dff6b', '#3ab54a', '#c9ff99', '#9c5cff', '#eaffd0'],
    accent: '#7dff6b',
    ringColor: '#6be04c',
    ringInner: '#d8ffb8',
    beamColor: 'rgba(110, 232, 92, 0.68)',
    flashRgb: '112, 238, 96',
    screenFlashColor: '126, 240, 108',
    particleGravity: 18,
    soulShape: 'square',
  },
  undead: {
    colors: ['#67dcff', '#b784ff', '#ffffff', '#6c52b8', '#c8f5ff'],
    accent: '#67dcff',
    ringColor: '#67dcff',
    ringInner: '#ffffff',
    beamColor: 'rgba(116, 218, 255, 0.72)',
    flashRgb: '115, 220, 255',
    screenFlashColor: '132, 224, 255',
    particleGravity: -42,
    soulShape: 'cross',
  },
  eldritch: {
    colors: ['#ff69b4', '#b784ff', '#ffd859', '#ffffff', '#7a33d6'],
    accent: '#e36bff',
    ringColor: '#d96bff',
    ringInner: '#ffe98a',
    beamColor: 'rgba(218, 108, 255, 0.72)',
    flashRgb: '216, 112, 255',
    screenFlashColor: '220, 118, 255',
    particleGravity: -18,
    soulShape: 'cross',
  },
  construct: {
    colors: ['#f0f4fa', '#ffd859', '#98a7bd', '#65758f', '#fff4c2'],
    accent: '#ffd859',
    ringColor: '#ffe38a',
    ringInner: '#ffffff',
    beamColor: 'rgba(255, 228, 138, 0.66)',
    flashRgb: '255, 224, 132',
    screenFlashColor: '255, 236, 168',
    particleGravity: 115,
    soulShape: 'square',
  },
  warlord: {
    colors: ['#ff4d4d', '#ffd859', '#fff4c2', '#ff9438', '#ffffff'],
    accent: '#ffd859',
    ringColor: '#ffd859',
    ringInner: '#ff6e52',
    beamColor: 'rgba(255, 206, 86, 0.72)',
    flashRgb: '255, 188, 72',
    screenFlashColor: '255, 214, 112',
    particleGravity: 32,
    soulShape: 'cross',
  },
  subdued: {
    colors: ['#7ef5a8', '#ffd859', '#67dcff', '#ffffff'],
    accent: '#7ef5a8',
    ringColor: '#7ef5a8',
    ringInner: '#fff4c2',
    beamColor: 'rgba(126, 245, 168, 0.62)',
    flashRgb: '126, 245, 168',
    screenFlashColor: '148, 245, 186',
    particleGravity: -28,
    soulShape: 'cross',
  },
};

function makeTintedSprite(sprite: HTMLCanvasElement, color: string): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = sprite.width || 16;
  c.height = sprite.height || 16;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

const TILE_PX = 48;

export class VfxSystem {
  public particles: Particle[] = [];
  public slashes: SlashEffect[] = [];
  public flashLights: DynamicFlashLight[] = [];
  public shockwaves: ShockwaveRing[] = [];
  public bossDeaths: BossDeathEffect[] = [];
  private lightningBeams: LightningBeamEffect[] = [];
  private screenFlashes: ScreenFlash[] = [];
  private offsets: EntityOffset[] = [];
  private visualPos = new Map<string, VisualTileTween>();
  private shakeIntensity = 0;
  private shakeUntil = 0;
  private lastTick = 0;

  public triggerShake(intensityPx: number, durationMs = 170): void {
    const now = performance.now();
    this.shakeIntensity = Math.max(this.shakeIntensity, intensityPx);
    this.shakeUntil = Math.max(this.shakeUntil, now + durationMs);
  }

  public getShakeOffset(now: number): { x: number; y: number } {
    if (now >= this.shakeUntil || this.shakeIntensity <= 0.1) {
      this.shakeIntensity = 0;
      return { x: 0, y: 0 };
    }
    const rem = Math.min(1, (this.shakeUntil - now) / 180);
    const mag = this.shakeIntensity * rem;
    return {
      x: Math.round((Math.random() * 2 - 1) * mag),
      y: Math.round((Math.random() * 2 - 1) * mag),
    };
  }

  public resetVisualPositions(): void {
    this.visualPos.clear();
  }

  public getVisualTilePos(
    id: string,
    gridX: number,
    gridY: number,
    now: number,
    baseDurationMs = 118
  ): { x: number; y: number; hopPx: number; moving: boolean } {
    const existing = this.visualPos.get(id);
    if (!existing) {
      this.visualPos.set(id, {
        fromX: gridX,
        fromY: gridY,
        toX: gridX,
        toY: gridY,
        startAt: now,
        durationMs: 0,
      });
      return { x: gridX, y: gridY, hopPx: 0, moving: false };
    }

    const evalPos = (tw: VisualTileTween): { x: number; y: number; t: number } => {
      if (tw.durationMs <= 0) return { x: tw.toX, y: tw.toY, t: 1 };
      const t = Math.max(0, Math.min(1, (now - tw.startAt) / tw.durationMs));
      const e = 1 - (1 - t) * (1 - t); // crisp ease-out quad
      return {
        x: tw.fromX + (tw.toX - tw.fromX) * e,
        y: tw.fromY + (tw.toY - tw.fromY) * e,
        t,
      };
    };

    if (existing.toX !== gridX || existing.toY !== gridY) {
      const cur = evalPos(existing);
      const dist = Math.hypot(gridX - cur.x, gridY - cur.y);
      if (dist > 6.5) {
        // Snap cleanly across teleports, stairs, or map transitions
        existing.fromX = gridX;
        existing.fromY = gridY;
        existing.toX = gridX;
        existing.toY = gridY;
        existing.startAt = now;
        existing.durationMs = 0;
        return { x: gridX, y: gridY, hopPx: 0, moving: false };
      }
      existing.fromX = cur.x;
      existing.fromY = cur.y;
      existing.toX = gridX;
      existing.toY = gridY;
      existing.startAt = now;
      existing.durationMs = Math.min(240, Math.round(baseDurationMs + Math.max(0, dist - 1) * 42));
    }

    const pos = evalPos(existing);
    const moving = pos.t < 1;
    const hopPx = moving ? -Math.round(Math.sin(pos.t * Math.PI) * 3.5) : 0;
    return { x: pos.x, y: pos.y, hopPx, moving };
  }

  public addEntityBump(id: string, fromX: number, fromY: number, toX: number, toY: number, px = 7): void {
    const ang = Math.atan2(toY - fromY, toX - fromX);
    this.offsets.push({
      id,
      dx: Math.cos(ang) * px,
      dy: Math.sin(ang) * px,
      createdAt: performance.now(),
      durationMs: 140,
    });
  }

  public getEntityOffset(id: string, now: number): { dx: number; dy: number } {
    let dx = 0;
    let dy = 0;
    for (const o of this.offsets) {
      if (o.id !== id) continue;
      const t = (now - o.createdAt) / o.durationMs;
      if (t >= 0 && t < 1) {
        // Out-and-back triangle pulse
        const k = t < 0.4 ? t / 0.4 : (1 - t) / 0.6;
        dx += o.dx * k;
        dy += o.dy * k;
      }
    }
    return { dx: Math.round(dx), dy: Math.round(dy) };
  }

  public spawnSlash(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    crit = false,
    color = '#fff4c2'
  ): void {
    const now = performance.now();
    const angle = Math.atan2(toY - fromY, toX - fromX);
    this.slashes.push({
      x: toX,
      y: toY,
      angle,
      color: crit ? '#ffae38' : color,
      secondaryColor: crit ? '#ff4444' : '#ffffff',
      crit,
      createdAt: now,
      durationMs: crit ? 280 : 190,
    });

    this.spawnBurst(
      toX,
      toY,
      crit ? 18 : 9,
      crit ? ['#ffae38', '#ff4d4d', '#fff4c2'] : ['#ffd859', '#ffffff', '#e8a23a'],
      crit ? 135 : 85,
      crit ? 420 : 280
    );

    if (crit) {
      this.triggerShake(6, 200);
      this.addFlashLight(toX, toY, 2.8, '255, 160, 60', 0.85, 280);
    } else {
      this.triggerShake(2.5, 110);
    }
  }

  public spawnBurst(
    tileX: number,
    tileY: number,
    count: number,
    colors: string[],
    speed = 90,
    lifeMs = 380,
    shape: 'square' | 'cross' = 'square',
    gravity = 40
  ): void {
    const cx = tileX * TILE_PX + TILE_PX / 2;
    const cy = tileY * TILE_PX + TILE_PX / 2;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 10,
        y: cy + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (shape === 'cross' ? 35 : 10),
        size: Math.random() < 0.4 ? 4 : 3,
        color: colors[i % colors.length],
        alpha: 1,
        lifeMs: lifeMs * (0.7 + Math.random() * 0.6),
        ageMs: 0,
        gravity,
        shape,
      });
    }
  }

  public spawnSleepCloud(tileX: number, tileY: number): void {
    this.spawnBurst(tileX, tileY, 26, ['#67dcff', '#b7f0ff', '#a89bff'], 75, 780, 'square', -14);
    this.addFlashLight(tileX, tileY, 4.0, '103, 220, 255', 0.9, 650);
  }

  public spawnFireBurst(tileX: number, tileY: number): void {
    this.spawnBurst(tileX, tileY, 30, ['#ff5c28', '#ff9d3b', '#ffe580', '#d9381e'], 135, 620, 'square', -22);
    // Lingering floor embers
    this.spawnBurst(tileX, tileY, 14, ['#ff7b29', '#ffd859'], 26, 1500, 'square', -8);
    this.addFlashLight(tileX, tileY, 4.5, '255, 130, 40', 1.0, 950);
    this.triggerShake(7, 250);
  }

  public spawnHealCrosses(tileX: number, tileY: number): void {
    this.spawnBurst(tileX, tileY, 12, ['#58c96b', '#a8f5b4', '#ffffff'], 42, 680, 'cross', -36);
    this.addFlashLight(tileX, tileY, 3.0, '90, 230, 120', 0.8, 520);
  }

  public spawnArcaneImpact(tileX: number, tileY: number, rgb = '195, 135, 255'): void {
    this.spawnBurst(tileX, tileY, 18, ['#c89bff', '#67dcff', '#ffffff'], 115, 420, 'square', 0);
    this.addFlashLight(tileX, tileY, 3.2, rgb, 0.9, 420);
    this.triggerShake(3.5, 130);
  }

  public spawnHolyWave(tileX: number, tileY: number): void {
    this.spawnBurst(tileX, tileY, 24, ['#ffe98a', '#ffffff', '#ffd859'], 125, 560, 'cross', -18);
    this.addFlashLight(tileX, tileY, 5.2, '255, 232, 130', 1.0, 620);
    this.triggerShake(4, 180);
  }

  public spawnPoisonBurst(tileX: number, tileY: number): void {
    this.spawnBurst(tileX, tileY, 16, ['#6be04c', '#3c9c33', '#b8ff7a'], 80, 520, 'square', 28);
    this.addFlashLight(tileX, tileY, 2.5, '107, 224, 76', 0.8, 420);
    this.triggerShake(4, 160);
  }

  public spawnGoldSparkle(tileX: number, tileY: number): void {
    this.spawnBurst(tileX, tileY, 16, ['#ffd859', '#fff4c2', '#e8a23a'], 65, 580, 'square', -26);
    this.addFlashLight(tileX, tileY, 2.8, '255, 220, 100', 0.75, 450);
  }

  public spawnShieldSplinter(tileX: number, tileY: number, magicDischarged = false): void {
    if (magicDischarged) {
      this.spawnBurst(tileX, tileY, 26, ['#67dcff', '#ffe98a', '#ffffff', '#b784ff'], 135, 620, 'cross', -18);
      this.spawnShockwave(tileX, tileY, '#67dcff', '#fff4c2', 88, 420, 4);
      this.addFlashLight(tileX, tileY, 3.8, '103, 220, 255', 0.95, 500);
      this.triggerShake(6, 220);
    } else {
      this.spawnBurst(tileX, tileY, 28, ['#c99658', '#8a5a2b', '#c6d1e0', '#ffd859', '#6e4621'], 140, 680, 'square', 120);
      this.spawnShockwave(tileX, tileY, '#ffd859', '#c6d1e0', 78, 380, 4);
      this.addFlashLight(tileX, tileY, 3.2, '255, 210, 120', 0.85, 420);
      this.triggerShake(7, 250);
    }
  }

  public spawnTauntWave(tileX: number, tileY: number): void {
    this.spawnShockwave(tileX, tileY, '#ff6e52', '#ffd859', 155, 520, 5);
    this.spawnShockwave(tileX, tileY, '#ffd859', '#ffffff', 105, 400, 3);
    this.spawnBurst(tileX, tileY, 20, ['#ff6e52', '#ffd859', '#fff4c2'], 105, 520, 'cross', -22);
    this.addFlashLight(tileX, tileY, 4.5, '255, 130, 72', 0.9, 500);
    this.triggerShake(4.5, 180);
  }

  public spawnAlarmWave(tileX: number, tileY: number): void {
    this.spawnShockwave(tileX, tileY, '#ff9d3b', '#ff3b3b', 180, 620, 5);
    this.spawnShockwave(tileX, tileY, '#ffd859', '#ff5252', 120, 460, 3);
    this.spawnBurst(tileX, tileY, 16, ['#ff5252', '#ffae38', '#ffd859'], 95, 480, 'square', -16);
    this.addFlashLight(tileX, tileY, 4.8, '255, 120, 48', 0.85, 480);
    this.triggerShake(4, 180);
  }

  public spawnFireballNova(tileX: number, tileY: number): void {
    this.spawnShockwave(tileX, tileY, '#ff5c28', '#fff4c2', 136, 480, 6);
    this.spawnShockwave(tileX, tileY, '#ffd859', '#ff3b28', 94, 380, 4);
    this.spawnBurst(tileX, tileY, 44, ['#ff3b1f', '#ff7b29', '#ffd859', '#fff4c2'], 185, 760, 'square', -28);
    this.spawnBurst(tileX, tileY, 20, ['#ffae38', '#ff5252'], 55, 1300, 'square', -10);
    this.addFlashLight(tileX, tileY, 6.2, '255, 132, 42', 1.0, 950);
    this.addScreenFlash('255, 138, 48', 0.22, 260);
    this.triggerShake(10, 340);
  }

  public spawnLightningBolt(fromX: number, fromY: number, lineTiles: Array<{ x: number; y: number }>): void {
    const pts = [{ x: fromX, y: fromY }, ...lineTiles];
    this.lightningBeams.push({
      points: pts,
      createdAt: performance.now(),
      durationMs: 360,
    });
    for (const pt of lineTiles) {
      this.spawnBurst(pt.x, pt.y, 10, ['#67dcff', '#ffffff', '#b8f0ff', '#a89bff'], 125, 360, 'square', 0);
      this.addFlashLight(pt.x, pt.y, 3.2, '125, 226, 255', 0.95, 360);
    }
    this.addScreenFlash('130, 224, 255', 0.18, 200);
    this.triggerShake(7.5, 240);
  }

  public spawnHasteAura(tileX: number, tileY: number): void {
    this.spawnShockwave(tileX, tileY, '#ffe98a', '#67dcff', 135, 480, 4);
    this.spawnBurst(tileX, tileY, 22, ['#ffe98a', '#67dcff', '#ffffff'], 115, 560, 'cross', -32);
    this.addFlashLight(tileX, tileY, 4.4, '255, 232, 132', 0.95, 520);
  }

  public spawnChargeTrail(fromX: number, fromY: number, toX: number, toY: number): void {
    const dx = Math.sign(toX - fromX);
    const dy = Math.sign(toY - fromY);
    const steps = Math.max(Math.abs(toX - fromX), Math.abs(toY - fromY));
    for (let i = 0; i <= steps; i++) {
      this.spawnBurst(fromX + dx * i, fromY + dy * i, 7, ['#ffd859', '#fff4c2', '#d2c29d'], 65, 360, 'square', 20);
    }
    this.triggerShake(5.5, 200);
  }

  public spawnShockwave(
    tileX: number,
    tileY: number,
    color: string,
    innerColor: string,
    endRadius = 115,
    durationMs = 520,
    lineWidth = 4
  ): void {
    this.shockwaves.push({
      x: tileX,
      y: tileY,
      color,
      innerColor,
      startRadius: 10,
      endRadius,
      lineWidth,
      createdAt: performance.now(),
      durationMs,
    });
  }

  public addScreenFlash(colorRgb: string, maxAlpha = 0.24, durationMs = 260): void {
    this.screenFlashes.push({
      color: colorRgb,
      maxAlpha,
      createdAt: performance.now(),
      durationMs,
    });
  }

  public getScreenFlash(now: number): { color: string; alpha: number } | null {
    let best: { color: string; alpha: number } | null = null;
    for (const f of this.screenFlashes) {
      const t = (now - f.createdAt) / f.durationMs;
      if (t < 0 || t >= 1) continue;
      // Fast rise, smooth exponential fade
      const curve = t < 0.16 ? t / 0.16 : Math.pow(1 - (t - 0.16) / 0.84, 1.8);
      const alpha = f.maxAlpha * curve;
      if (!best || alpha > best.alpha) {
        best = { color: f.color, alpha };
      }
    }
    return best;
  }

  public spawnBossDeath(
    tileX: number,
    tileY: number,
    sprite: HTMLCanvasElement | null,
    theme: BossDeathTheme,
    isDungeonLord = false
  ): void {
    const pal = BOSS_DEATH_PALETTES[theme];
    const now = performance.now();
    const durationMs = theme === 'subdued' ? 950 : isDungeonLord ? 1520 : 1240;

    this.bossDeaths.push({
      x: tileX,
      y: tileY,
      sprite,
      whiteSprite: sprite ? makeTintedSprite(sprite, '#ffffff') : null,
      tintSprite: sprite ? makeTintedSprite(sprite, pal.accent) : null,
      theme,
      isDungeonLord,
      createdAt: now,
      durationMs,
      stage: 0,
    });

    if (theme === 'subdued') {
      this.spawnShockwave(tileX, tileY, pal.ringColor, pal.ringInner, 92, 520, 3);
      this.spawnBurst(tileX, tileY, 24, pal.colors, 95, 760, 'cross', -24);
      this.addFlashLight(tileX, tileY, 4.4, pal.flashRgb, 0.95, 750);
      this.triggerShake(4, 220);
      this.addScreenFlash(pal.screenFlashColor, 0.14, 220);
      return;
    }

    // Stage 0: Initial killing blow impact — violent shudder, primary shockwave & spark blast!
    this.spawnShockwave(
      tileX,
      tileY,
      pal.ringColor,
      pal.ringInner,
      isDungeonLord ? 124 : 96,
      460,
      isDungeonLord ? 5 : 4
    );
    this.spawnBurst(tileX, tileY, isDungeonLord ? 28 : 20, pal.colors, 130, 540, 'square', pal.particleGravity);
    this.addFlashLight(tileX, tileY, isDungeonLord ? 5.6 : 4.4, pal.flashRgb, 1.0, 680);
    this.triggerShake(isDungeonLord ? 10 : 7, 360);
    this.addScreenFlash(pal.screenFlashColor, isDungeonLord ? 0.22 : 0.16, 220);
  }

  public addFlashLight(
    x: number,
    y: number,
    radius: number,
    rgb: string,
    intensity: number,
    durationMs: number
  ): void {
    this.flashLights.push({
      x,
      y,
      radius,
      rgb,
      intensity,
      createdAt: performance.now(),
      durationMs,
    });
  }

  public update(now: number): void {
    if (this.lastTick === 0) this.lastTick = now;
    const dt = Math.min(0.05, (now - this.lastTick) / 1000);
    this.lastTick = now;

    for (const p of this.particles) {
      p.ageMs += dt * 1000;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.alpha = Math.max(0, 1 - p.ageMs / p.lifeMs);
    }
    this.particles = this.particles.filter((p) => p.ageMs < p.lifeMs);
    this.slashes = this.slashes.filter((s) => now - s.createdAt < s.durationMs);
    this.flashLights = this.flashLights.filter((l) => now - l.createdAt < l.durationMs);
    this.shockwaves = this.shockwaves.filter((w) => now - w.createdAt < w.durationMs);
    this.lightningBeams = this.lightningBeams.filter((b) => now - b.createdAt < b.durationMs);
    this.screenFlashes = this.screenFlashes.filter((f) => now - f.createdAt < f.durationMs);
    this.offsets = this.offsets.filter((o) => now - o.createdAt < o.durationMs);

    // Advance staggered boss death detonation stages!
    for (const bd of this.bossDeaths) {
      if (bd.theme === 'subdued') continue;
      const elapsed = now - bd.createdAt;
      const pal = BOSS_DEATH_PALETTES[bd.theme];
      const ox = (Math.random() - 0.5) * 0.55;
      const oy = (Math.random() - 0.5) * 0.55;

      if (bd.stage < 1 && elapsed >= 220) {
        bd.stage = 1;
        this.spawnBurst(bd.x + ox, bd.y + oy, bd.isDungeonLord ? 22 : 15, pal.colors, 145, 520, 'square', pal.particleGravity);
        this.addFlashLight(bd.x, bd.y, 4.8, pal.flashRgb, 0.95, 420);
        this.triggerShake(bd.isDungeonLord ? 8 : 6, 240);
      }
      if (bd.stage < 2 && elapsed >= 440) {
        bd.stage = 2;
        this.spawnBurst(bd.x - ox, bd.y - oy, bd.isDungeonLord ? 26 : 18, pal.colors, 160, 560, 'square', pal.particleGravity);
        this.spawnShockwave(bd.x, bd.y, pal.ringColor, pal.ringInner, bd.isDungeonLord ? 118 : 92, 420, 4);
        this.addFlashLight(bd.x, bd.y, 5.2, pal.flashRgb, 1.0, 480);
        this.triggerShake(bd.isDungeonLord ? 9 : 6.5, 280);
      }
      if (bd.stage < 3 && elapsed >= 680) {
        bd.stage = 3;
        // Climax cataclysm nova + double shockwave + ascending victory sparks!
        this.spawnBurst(bd.x, bd.y, bd.isDungeonLord ? 46 : 32, pal.colors, 195, 860, 'square', pal.particleGravity);
        this.spawnBurst(
          bd.x,
          bd.y,
          bd.isDungeonLord ? 24 : 16,
          ['#ffd859', '#ffffff', pal.accent],
          110,
          1050,
          pal.soulShape,
          -46
        );
        this.spawnShockwave(bd.x, bd.y, pal.ringColor, '#ffffff', bd.isDungeonLord ? 172 : 132, 620, bd.isDungeonLord ? 6 : 5);
        this.spawnShockwave(bd.x, bd.y, '#ffd859', pal.ringInner, bd.isDungeonLord ? 120 : 94, 480, 3);
        this.addFlashLight(bd.x, bd.y, bd.isDungeonLord ? 7.2 : 5.6, pal.flashRgb, 1.0, 860);
        this.triggerShake(bd.isDungeonLord ? 13 : 9, 440);
        this.addScreenFlash(pal.screenFlashColor, bd.isDungeonLord ? 0.28 : 0.2, 320);
      }
    }
    this.bossDeaths = this.bossDeaths.filter((bd) => now - bd.createdAt < bd.durationMs);
  }

  public render(ctx: CanvasRenderingContext2D, camX: number, camY: number, now: number): void {
    // 0. Expanding Shockwave Rings (Boss Deaths & Heavy Impacts)
    for (const w of this.shockwaves) {
      const t = Math.min(1, (now - w.createdAt) / w.durationMs);
      const ease = 1 - Math.pow(1 - t, 2.2);
      const radius = w.startRadius + (w.endRadius - w.startRadius) * ease;
      const cx = w.x * TILE_PX + TILE_PX / 2 - camX;
      const cy = w.y * TILE_PX + TILE_PX / 2 - camY;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.92);
      ctx.strokeStyle = w.color;
      ctx.lineWidth = Math.max(1.5, w.lineWidth * (1 - t * 0.55));
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      if (radius > 16) {
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.72);
        ctx.strokeStyle = w.innerColor;
        ctx.lineWidth = Math.max(1, (w.lineWidth - 2) * (1 - t * 0.5));
        ctx.beginPath();
        ctx.arc(cx, cy, radius - 5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 0b. Multi-Stage Boss Death Sprite Shudder, Energy Pillar & Scanline Shatter!
    for (const bd of this.bossDeaths) {
      const t = Math.min(1, (now - bd.createdAt) / bd.durationMs);
      const pal = BOSS_DEATH_PALETTES[bd.theme];
      const baseX = bd.x * TILE_PX - camX;
      const baseY = bd.y * TILE_PX - camY;
      const cx = baseX + TILE_PX / 2;
      const cy = baseY + TILE_PX / 2;

      ctx.save();
      ctx.imageSmoothingEnabled = false;

      if (bd.theme === 'subdued') {
        // Gentle golden-emerald binding rings & fade
        const fade = Math.max(0, 1 - t);
        if (bd.sprite && fade > 0.05) {
          ctx.globalAlpha = fade;
          ctx.drawImage(bd.sprite, 0, 0, 16, 16, baseX, baseY, TILE_PX, TILE_PX);
        }
        ctx.globalAlpha = fade * 0.85;
        ctx.strokeStyle = pal.ringColor;
        ctx.lineWidth = 3;
        ctx.strokeRect(baseX + 4, baseY + 4, TILE_PX - 8, TILE_PX - 8);
        ctx.strokeStyle = '#ffd859';
        ctx.lineWidth = 2;
        const inset = Math.round(t * 10);
        ctx.strokeRect(baseX + 8 - inset * 0.4, baseY + 8 - inset * 0.4, TILE_PX - 16 + inset * 0.8, TILE_PX - 16 + inset * 0.8);
        ctx.restore();
        continue;
      }

      // Radiant vertical energy column peaking at climax (t ~ 0.48 - 0.68)
      const pillarFade = t < 0.52 ? t / 0.52 : Math.max(0, (1 - t) / 0.48);
      if (pillarFade > 0.03) {
        const halfW = (bd.isDungeonLord ? 22 : 15) * (0.35 + pillarFade * 0.95);
        const beamH = (bd.isDungeonLord ? 220 : 165) * (0.5 + pillarFade * 0.6);
        const grad = ctx.createLinearGradient(cx, cy + 20, cx, cy - beamH);
        grad.addColorStop(0, pal.beamColor);
        grad.addColorStop(0.55, pal.beamColor);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.globalAlpha = pillarFade * 0.72;
        ctx.fillStyle = grad;
        ctx.fillRect(Math.round(cx - halfW), Math.round(cy - beamH), Math.round(halfW * 2), Math.round(beamH + 22));

        // Bright white inner core line
        const coreW = Math.max(2, Math.round(halfW * 0.32));
        ctx.globalAlpha = pillarFade * 0.85;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(cx - coreW / 2), Math.round(cy - beamH * 0.82), coreW, Math.round(beamH * 0.82 + 16));
      }

      // Phase 1 (0 -> 0.44): Violent boss sprite shudder & white/accent strobe
      if (bd.sprite && t < 0.44) {
        const phaseT = t / 0.44;
        const amp = (bd.isDungeonLord ? 6 : 4.5) * (0.5 + phaseT * 0.9);
        const jx = Math.round((Math.random() * 2 - 1) * amp);
        const jy = Math.round((Math.random() * 2 - 1) * amp * 0.75);
        const strobe = Math.floor(now / 52) % 3;
        const drawImg =
          strobe === 0 && bd.whiteSprite
            ? bd.whiteSprite
            : strobe === 1 && bd.tintSprite
              ? bd.tintSprite
              : bd.sprite;
        ctx.globalAlpha = 1;
        ctx.drawImage(drawImg, 0, 0, 16, 16, baseX + jx, baseY + jy, TILE_PX, TILE_PX);

        // Crackling pixel star core over the boss
        ctx.globalAlpha = 0.45 + phaseT * 0.55;
        ctx.fillStyle = strobe === 0 ? '#ffffff' : pal.accent;
        const starR = Math.round(6 + phaseT * 14);
        ctx.fillRect(Math.round(cx - starR), Math.round(cy - 1), starR * 2, 3);
        ctx.fillRect(Math.round(cx - 1), Math.round(cy - starR), 3, starR * 2);
      } else if (bd.sprite && t < 0.84) {
        // Phase 2 (0.44 -> 0.84): Classic 8-bit/16-bit horizontal scanline shear & upward dissolution!
        const disT = (t - 0.44) / 0.4;
        const bands = 8;
        const srcBandH = 16 / bands;
        const dstBandH = TILE_PX / bands;
        const flashWhite = Math.floor(now / 60) % 2 === 0;
        const srcImg = disT < 0.35 && flashWhite && bd.whiteSprite ? bd.whiteSprite : (bd.tintSprite ?? bd.sprite);
        ctx.globalAlpha = Math.max(0, 1 - disT * 1.05);

        for (let i = 0; i < bands; i++) {
          const dir = i % 2 === 0 ? 1 : -1;
          const spread = Math.pow(disT, 1.35) * (24 + (i % 3) * 14) * dir;
          const rise = -Math.pow(disT, 1.2) * (16 + (bands - i) * 4);
          const dx = Math.round(baseX + spread);
          const dy = Math.round(baseY + i * dstBandH + rise);
          ctx.drawImage(srcImg, 0, i * srcBandH, 16, srcBandH, dx, dy, TILE_PX, dstBandH);
        }
      }

      ctx.restore();
    }

    // 1. Crackling Jagged Lightning Bolt Beams
    for (const beam of this.lightningBeams) {
      if (beam.points.length < 2) continue;
      const t = Math.min(1, (now - beam.createdAt) / beam.durationMs);
      const alpha = Math.max(0, 1 - t);
      ctx.save();
      ctx.lineJoin = 'miter';
      // Outer cyan-electric glow stroke
      ctx.globalAlpha = alpha * 0.78;
      ctx.strokeStyle = '#67dcff';
      ctx.lineWidth = 7 * (1 - t * 0.4);
      ctx.beginPath();
      for (let i = 0; i < beam.points.length; i++) {
        const px = beam.points[i].x * TILE_PX + TILE_PX / 2 - camX;
        const py = beam.points[i].y * TILE_PX + TILE_PX / 2 - camY;
        const jx = i > 0 && i < beam.points.length - 1 ? (Math.random() - 0.5) * 14 : 0;
        const jy = i > 0 && i < beam.points.length - 1 ? (Math.random() - 0.5) * 14 : 0;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px + jx, py + jy);
      }
      ctx.stroke();

      // Inner razor-white core bolt
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }

    // 1b. Directional Weapon Slash Arcs
    for (const s of this.slashes) {
      const t = Math.min(1, (now - s.createdAt) / s.durationMs);
      const cx = s.x * TILE_PX + TILE_PX / 2 - camX;
      const cy = s.y * TILE_PX + TILE_PX / 2 - camY;
      const radius = (s.crit ? 26 : 20) * (0.7 + t * 0.45);
      const sweep = Math.PI * (s.crit ? 0.95 : 0.72);
      const startAng = s.angle - sweep / 2 + t * 0.5;
      const endAng = startAng + sweep * (1 - t * 0.35);

      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.crit ? 6 : 4;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, startAng, endAng);
      ctx.stroke();

      ctx.strokeStyle = s.secondaryColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius - 3, startAng + 0.1, endAng - 0.1);
      ctx.stroke();

      if (s.crit) {
        // Backstab / Crit X-flash
        const r2 = 16 * (1 - t * 0.3);
        ctx.strokeStyle = '#ff5252';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(cx - r2, cy - r2);
        ctx.lineTo(cx + r2, cy + r2);
        ctx.moveTo(cx + r2, cy - r2);
        ctx.lineTo(cx - r2, cy + r2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Crisp Pixel Particles
    for (const p of this.particles) {
      const px = Math.round(p.x - camX);
      const py = Math.round(p.y - camY);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'cross') {
        ctx.fillRect(px - 1, py - 4, 3, 9);
        ctx.fillRect(px - 4, py - 1, 9, 3);
      } else {
        ctx.fillRect(px, py, p.size, p.size);
      }
    }
    ctx.globalAlpha = 1;
  }
}
