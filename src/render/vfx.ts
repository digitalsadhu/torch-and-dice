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

const TILE_PX = 48;

export class VfxSystem {
  public particles: Particle[] = [];
  public slashes: SlashEffect[] = [];
  public flashLights: DynamicFlashLight[] = [];
  private offsets: EntityOffset[] = [];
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
    this.offsets = this.offsets.filter((o) => now - o.createdAt < o.durationMs);
  }

  public render(ctx: CanvasRenderingContext2D, camX: number, camY: number, now: number): void {
    // 1. Directional Weapon Slash Arcs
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
