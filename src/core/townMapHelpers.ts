import {
  TownBuildingPlot,
  TownDistrictZone,
  TownMapLayout,
  TownScenicBuilding,
  TownState,
  TownStreetNpc,
  TownTileKind,
} from '../engine/types';

export function parseTownGrid(rows: string[]): TownTileKind[][] {
  const mapChar = (ch: string): TownTileKind => {
    switch (ch) {
      case ',':
        return 'cobble';
      case ':':
        return 'dirt_road';
      case '=':
        return 'planks';
      case '~':
        return 'water';
      case 'T':
        return 'tree';
      case 'f':
        return 'fence';
      case '#':
        return 'wall_stone';
      case 'g':
        return 'garden';
      case 'B':
        return 'bridge';
      case '.':
      default:
        return 'grass';
    }
  };
  return rows.map((row) => Array.from(row).map(mapChar));
}

export function isBaseTownTileWalkable(tile: TownTileKind): boolean {
  return (
    tile === 'grass' ||
    tile === 'dirt_road' ||
    tile === 'cobble' ||
    tile === 'planks' ||
    tile === 'garden' ||
    tile === 'bridge'
  );
}

export function findBuildingPlotAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownBuildingPlot | null {
  for (const b of layout.buildings) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
      return b;
    }
  }
  return null;
}

export function findBuildingDoorAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownBuildingPlot | null {
  for (const b of layout.buildings) {
    if (b.doorX === x && b.doorY === y) return b;
  }
  return null;
}

/** Matches the exact recessed doorway tile on the building's front wall directly north of (doorX, doorY). */
export function findBuildingDoorwayAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownBuildingPlot | null {
  for (const b of layout.buildings) {
    const doorwayY = b.y + b.h - 1;
    if (b.doorX === x && doorwayY === y) return b;
  }
  return null;
}

export function findScenicBuildingAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownScenicBuilding | null {
  for (const b of layout.scenicBuildings ?? []) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
      return b;
    }
  }
  return null;
}

export function findScenicBuildingDoorAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownScenicBuilding | null {
  for (const b of layout.scenicBuildings ?? []) {
    if (b.doorX === x && b.doorY === y) return b;
  }
  return null;
}

export function findScenicBuildingDoorwayAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownScenicBuilding | null {
  for (const b of layout.scenicBuildings ?? []) {
    const doorwayY = b.y + b.h - 1;
    if (b.doorX === x && doorwayY === y) return b;
  }
  return null;
}

export function isTownGateTile(layout: TownMapLayout, x: number, y: number): boolean {
  return layout.gateTiles.some((g) => g.x === x && g.y === y);
}

export function getActiveTownStreetNpcs(
  layout: TownMapLayout,
  town: TownState,
  flags: Record<string, boolean | number | string> | undefined
): TownStreetNpc[] {
  return layout.streetNpcs.filter((n) => {
    if (n.requireFlag && !flags?.[n.requireFlag]) return false;
    if (n.requireBuildingId && (town.buildings[n.requireBuildingId]?.level ?? 0) < 1) {
      return false;
    }
    return true;
  });
}

export function getTownDistrictAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownDistrictZone | null {
  if (!layout.districts) return null;
  // Prefer smaller / more specific zones (e.g. a shady alley nested inside a broader quarter)
  let best: TownDistrictZone | null = null;
  let bestArea = Infinity;
  for (const d of layout.districts) {
    if (x >= d.x && x < d.x + d.w && y >= d.y && y < d.y + d.h) {
      const area = d.w * d.h;
      if (area < bestArea) {
        best = d;
        bestArea = area;
      }
    }
  }
  return best;
}

export function isTownTileWalkable(
  layout: TownMapLayout,
  town: TownState,
  flags: Record<string, boolean | number | string> | undefined,
  x: number,
  y: number
): boolean {
  if (x < 0 || y < 0 || x >= layout.width || y >= layout.height) return false;
  const tile = layout.tiles[y]?.[x];
  if (!tile || !isBaseTownTileWalkable(tile)) return false;

  const bPlot = findBuildingPlotAt(layout, x, y);
  if (bPlot) {
    const bState = town.buildings[bPlot.buildingId];
    if (bState && (bState.level > 0 || bState.construction)) {
      return false;
    }
  }

  if (findScenicBuildingAt(layout, x, y)) {
    return false;
  }

  if (layout.monuments) {
    for (const mon of layout.monuments) {
      const sr = mon.solidRect;
      if (sr && x >= sr.x && x < sr.x + sr.w && y >= sr.y && y < sr.y + sr.h) {
        return false;
      }
    }
  }

  if (layout.bazaarTents) {
    for (const tent of layout.bazaarTents) {
      if (tent.solid && x >= tent.x && x < tent.x + tent.w && y >= tent.y && y < tent.y + tent.h) {
        return false;
      }
    }
  }

  for (const p of layout.props) {
    if (p.solid && p.kind !== 'lantern' && p.x === x && p.y === y) return false;
  }

  const npcs = getActiveTownStreetNpcs(layout, town, flags);
  for (const n of npcs) {
    if (n.x === x && n.y === y) return false;
  }

  return true;
}

/** Fast A* pathfinder for click-to-walk in large cities (returns steps excluding start). */
export function findTownPath(
  layout: TownMapLayout,
  town: TownState,
  flags: Record<string, boolean | number | string> | undefined,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  stopAdjacent = false
): Array<{ x: number; y: number }> | null {
  if (startX === goalX && startY === goalY) return [];
  if (stopAdjacent && Math.abs(startX - goalX) + Math.abs(startY - goalY) === 1) {
    return [];
  }
  if (!stopAdjacent && !isTownTileWalkable(layout, town, flags, goalX, goalY)) {
    return null;
  }

  const w = layout.width;
  const keyOf = (x: number, y: number) => y * w + x;
  const startK = keyOf(startX, startY);
  const gScore = new Map<number, number>([[startK, 0]]);
  const parent = new Map<number, number>();
  const closed = new Set<number>();

  // Binary min-heap on f = g + manhattan
  const heap: Array<{ x: number; y: number; k: number; f: number }> = [
    { x: startX, y: startY, k: startK, f: Math.abs(startX - goalX) + Math.abs(startY - goalY) },
  ];
  const pushHeap = (node: { x: number; y: number; k: number; f: number }) => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].f <= heap[i].f) break;
      const tmp = heap[p];
      heap[p] = heap[i];
      heap[i] = tmp;
      i = p;
    }
  };
  const popHeap = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      const n = heap.length;
      while (true) {
        let best = i;
        const l = i * 2 + 1;
        const r = l + 1;
        if (l < n && heap[l].f < heap[best].f) best = l;
        if (r < n && heap[r].f < heap[best].f) best = r;
        if (best === i) break;
        const tmp = heap[i];
        heap[i] = heap[best];
        heap[best] = tmp;
        i = best;
      }
    }
    return top;
  };

  let foundK = -1;
  const dirs = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];
  let expanded = 0;
  const maxExpand = Math.max(4000, layout.width * layout.height);

  while (heap.length > 0 && expanded < maxExpand) {
    const cur = popHeap();
    if (closed.has(cur.k)) continue;
    closed.add(cur.k);
    expanded++;

    if ((!stopAdjacent && cur.x === goalX && cur.y === goalY) ||
        (stopAdjacent && Math.abs(cur.x - goalX) + Math.abs(cur.y - goalY) === 1)) {
      foundK = cur.k;
      break;
    }

    const curG = gScore.get(cur.k) ?? Infinity;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= layout.width || ny >= layout.height) continue;
      const nk = keyOf(nx, ny);
      if (closed.has(nk)) continue;
      if (!isTownTileWalkable(layout, town, flags, nx, ny)) continue;
      const ng = curG + 1;
      if (ng < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, ng);
        parent.set(nk, cur.k);
        pushHeap({ x: nx, y: ny, k: nk, f: ng + Math.abs(nx - goalX) + Math.abs(ny - goalY) });
      }
    }
  }

  if (foundK < 0) return null;
  const path: Array<{ x: number; y: number }> = [];
  let trace = foundK;
  while (trace !== startK) {
    path.push({ x: trace % w, y: Math.floor(trace / w) });
    const prev = parent.get(trace);
    if (prev === undefined) break;
    trace = prev;
  }
  path.reverse();
  return path;
}
