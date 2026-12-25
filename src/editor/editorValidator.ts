import { MONSTER_TEMPLATES } from '../engine/bxRules';
import {
  cellKey,
  EditorDungeonDocument,
  EditorFloorDraft,
  FloorStats,
  parseCellKey,
  ValidationIssue,
} from './editorTypes';

function isPassableTile(ch: string | undefined): boolean {
  return Boolean(ch && ch !== ' ' && ch !== '#' && ch !== '~');
}

/** Analyze a single floor for walkable stats, difficulty estimate, and BFS reachability. */
export function analyzeFloor(floor: EditorFloorDraft): FloorStats {
  let walkableTiles = 0;
  let monsterCount = 0;
  let totalMonsterHd = 0;
  let chestCount = 0;
  let trapCount = 0;
  let portalCount = 0;
  let bossCount = 0;

  const seeds: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < floor.height; y++) {
    for (let x = 0; x < floor.width; x++) {
      const ch = floor.tiles[y]?.[x] ?? ' ';
      if (isPassableTile(ch)) walkableTiles += 1;
      if (ch === '<') seeds.push({ x, y });
    }
  }

  for (const [k, ent] of Object.entries(floor.entities)) {
    const { x, y } = parseCellKey(k);
    if (ent.kind === 'portal') {
      portalCount += 1;
      seeds.push({ x, y });
    } else if (ent.kind === 'monster') {
      monsterCount += 1;
      const tpl = ent.monsterKind ? MONSTER_TEMPLATES[ent.monsterKind] : undefined;
      totalMonsterHd += tpl?.hitDice ?? 1;
    } else if (ent.kind === 'boss') {
      bossCount += 1;
      totalMonsterHd += 4;
    } else if (ent.kind === 'chest' || ent.kind === 'chest_locked' || ent.kind === 'chest_relic') {
      chestCount += 1;
    } else if (ent.kind === 'trap_pit' || ent.kind === 'trap_poison' || ent.kind === 'trap_gas') {
      trapCount += 1;
    }
  }

  const seen = new Set<string>();
  const q: Array<{ x: number; y: number }> = [];
  for (const s of seeds) {
    const k = cellKey(s.x, s.y);
    if (!seen.has(k)) {
      seen.add(k);
      q.push(s);
    }
  }
  while (q.length > 0) {
    const cur = q.shift()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nk = cellKey(nx, ny);
      if (seen.has(nk)) continue;
      if (!isPassableTile(floor.tiles[ny]?.[nx])) continue;
      seen.add(nk);
      q.push({ x: nx, y: ny });
    }
  }

  const unreachableKeys = new Set<string>();
  if (seeds.length > 0) {
    for (const [k, ent] of Object.entries(floor.entities)) {
      if (ent.kind === 'brazier') continue;
      if (!seen.has(k)) unreachableKeys.add(k);
    }
  }

  const recommendedPartyLevel = Math.max(
    1,
    Math.min(18, Math.round(1 + totalMonsterHd / 14 + bossCount * 0.8))
  );

  return {
    walkableTiles,
    monsterCount,
    totalMonsterHd,
    chestCount,
    trapCount,
    portalCount,
    bossCount,
    recommendedPartyLevel,
    unreachableKeys,
  };
}

/** Validate an entire dungeon document (connectivity, stairs, levers/gates, portal links). */
export function validateDungeonDocument(doc: EditorDungeonDocument): {
  issues: ValidationIssue[];
  statsByDepth: Map<number, FloorStats>;
} {
  const issues: ValidationIssue[] = [];
  const statsByDepth = new Map<number, FloorStats>();
  const depthMap = new Map<number, EditorFloorDraft>();
  for (const f of doc.floors) depthMap.set(f.depth, f);

  for (const f of doc.floors) {
    const stats = analyzeFloor(f);
    statsByDepth.set(f.depth, stats);

    let stairsUpCount = 0;
    let gateCount = 0;
    let leverCount = 0;
    let lockedDoorCount = 0;
    let keyCacheCount = 0;

    for (let y = 0; y < f.height; y++) {
      for (let x = 0; x < f.width; x++) {
        const ch = f.tiles[y]?.[x];
        if (ch === '<') stairsUpCount += 1;
        if (ch === 'G') gateCount += 1;
        if (ch === 'L') lockedDoorCount += 1;
      }
    }
    for (const ent of Object.values(f.entities)) {
      if (ent.kind === 'lever') leverCount += 1;
      if (ent.kind === 'key_cache') keyCacheCount += 1;
    }

    if (stairsUpCount === 0 && stats.portalCount === 0) {
      issues.push({
        severity: 'error',
        floorDepth: f.depth,
        message: `${f.name}: Missing entry point! Place Stairs Up (<) or a Portal (&).`,
      });
    }
    if (stats.walkableTiles < 6) {
      issues.push({
        severity: 'warn',
        floorDepth: f.depth,
        message: `${f.name}: Very few walkable tiles (${stats.walkableTiles}). Carve rooms with [R].`,
      });
    }
    if (gateCount > 0 && leverCount === 0) {
      issues.push({
        severity: 'warn',
        floorDepth: f.depth,
        message: `${f.name}: Has ${gateCount} Iron Portcullis gate(s) but no Lever (V) to open them.`,
      });
    }
    if (lockedDoorCount > 0 && keyCacheCount === 0) {
      issues.push({
        severity: 'warn',
        floorDepth: f.depth,
        message: `${f.name}: Has ${lockedDoorCount} Locked Door(s) with no Key Cache (k) — requires Thief, Crowbar, or Knock.`,
      });
    }
    for (const uk of stats.unreachableKeys) {
      const { x, y } = parseCellKey(uk);
      const ent = f.entities[uk];
      issues.push({
        severity: 'error',
        floorDepth: f.depth,
        x,
        y,
        message: `${f.name}: Unreachable ${ent?.kind ?? 'entity'} at (${x}, ${y}) — blocked from entry.`,
      });
    }

    // Verify portal destinations reference valid floors/portals
    for (const [k, ent] of Object.entries(f.entities)) {
      if (ent.kind !== 'portal') continue;
      const { x, y } = parseCellKey(k);
      if (typeof ent.targetDepth === 'number' && !depthMap.has(ent.targetDepth)) {
        issues.push({
          severity: 'warn',
          floorDepth: f.depth,
          x,
          y,
          message: `${f.name}: Portal "${ent.portalShortLabel || ent.portalId || 'Portal'}" targets Floor ${ent.targetDepth}, which does not exist yet.`,
        });
      }
    }
  }

  return { issues, statsByDepth };
}
