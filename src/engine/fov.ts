import { DungeonFloor, TileKind } from './types';

export interface VisibilityResult {
  visible: Set<string>;
  light: Map<string, number>; // 0..1 warm light intensity
}

export function isOpaqueTile(tile: TileKind): boolean {
  return (
    tile === 'void' ||
    tile === 'wall' ||
    tile === 'rubble_wall' ||
    tile === 'wall_cracked' ||
    tile === 'door_closed' ||
    tile === 'door_locked' ||
    tile === 'door_false' ||
    tile === 'door_secret' ||
    tile === 'door_secret_oneway' ||
    tile === 'door_spiked'
  );
}

export function isWalkableTile(tile: TileKind): boolean {
  return (
    tile === 'floor' ||
    tile === 'door_open' ||
    tile === 'door_secret_open' ||
    tile === 'gate_open' ||
    tile === 'stairs_up' ||
    tile === 'stairs_down' ||
    tile === 'bridge_open' ||
    tile === 'acid' ||
    tile === 'quickcrete' ||
    tile === 'water_shallow' ||
    tile === 'crystal_floor' ||
    tile === 'maze_white' ||
    tile === 'maze_black'
  );
}

/** Bresenham line-of-sight check between two grid cells */
export function hasLineOfSight(
  floor: DungeonFloor,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): boolean {
  let cx = x0;
  let cy = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;

  while (!(cx === x1 && cy === y1)) {
    const prevX = cx;
    const prevY = cy;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
    // Block diagonal corner-peeking across two solid orthogonal walls/doors!
    if (cx !== prevX && cy !== prevY) {
      const sideA = floor.tiles[prevY]?.[cx];
      const sideB = floor.tiles[cy]?.[prevX];
      if ((!sideA || isOpaqueTile(sideA)) && (!sideB || isOpaqueTile(sideB))) {
        return false;
      }
    }
    if (cx === x1 && cy === y1) return true;
    const tile = floor.tiles[cy]?.[cx];
    if (!tile || isOpaqueTile(tile)) return false;
  }
  return true;
}

/**
 * Computes line-of-sight visibility and dynamic torchlight intensity
 * from all living party light sources + nearby braziers.
 * Also marks visible tiles as permanently explored on the floor.
 */
export function computeVisibility(
  floor: DungeonFloor,
  sources: Array<{ x: number; y: number; radius: number }>
): VisibilityResult {
  const visible = new Set<string>();
  const light = new Map<string, number>();

  for (const src of sources) {
    const r = Math.ceil(src.radius);
    const minX = Math.max(0, src.x - r);
    const maxX = Math.min(floor.width - 1, src.x + r);
    const minY = Math.max(0, src.y - r);
    const maxY = Math.min(floor.height - 1, src.y + r);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const dist = Math.hypot(x - src.x, y - src.y);
        if (dist > src.radius + 0.4) continue;
        if (!hasLineOfSight(floor, src.x, src.y, x, y)) continue;

        const key = `${x},${y}`;
        visible.add(key);
        floor.explored[y][x] = true;

        const falloff = Math.max(0.18, 1 - dist / (src.radius + 0.8));
        const prev = light.get(key) ?? 0;
        if (falloff > prev) {
          light.set(key, falloff);
        }
      }
    }
  }

  for (const br of floor.braziers) {
    const bKey = `${br.x},${br.y}`;
    if (!visible.has(bKey)) continue;
    const bRadius = 3.6;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const tx = br.x + dx;
        const ty = br.y + dy;
        if (tx < 0 || ty < 0 || tx >= floor.width || ty >= floor.height) continue;
        const key = `${tx},${ty}`;
        if (!visible.has(key)) continue;
        const dist = Math.hypot(dx, dy);
        if (dist > bRadius) continue;
        const glow = Math.max(0, 0.85 * (1 - dist / bRadius));
        light.set(key, Math.min(1, Math.max(light.get(key) ?? 0, glow)));
      }
    }
  }

  return { visible, light };
}
