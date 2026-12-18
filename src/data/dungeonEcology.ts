import {
  areFactionsRival,
  getDefaultFactionForKind,
  getFactionLabel,
  isIntelligentFaction,
  makeId,
} from '../engine/bxRules';
import type { DungeonFloor, DungeonState, MonsterEntity, MonsterFaction } from '../engine/types';
import { hashSeed, SeededRng } from '../engine/rng';
import { getOdditiesForBiome } from './dungeonOddities';

export interface EcologyReport {
  logs: Array<{ text: string; tone: 'normal' | 'good' | 'warn' | 'gold' }>;
}

function getFac(m: MonsterEntity): MonsterFaction {
  return m.faction ?? getDefaultFactionForKind(m.kind);
}

/**
 * Runs living dungeon ecology checks whenever the party enters a floor:
 * 1. Seeds 1–2 inspectable environmental storytelling wall-chalk warnings / dead delver journals (once per floor).
 * 2. Applies Gygaxian Dungeon Restocking & Fortification when returning after 7+ days while boss still lives.
 * 3. Triggers occasional live Inter-Monster Rival Faction skirmishes on multi-faction floors!
 */
export function runDungeonEcologyOnEntry(
  dungeon: DungeonState,
  floor: DungeonFloor,
  currentDay: number
): EcologyReport {
  const logs: EcologyReport['logs'] = [];

  // 1. Environmental Storytelling: Chalk Marks & Tattered Delver Journals (once per floor)
  if (!floor.ecologySeeded) {
    floor.ecologySeeded = true;
    if (!floor.props) floor.props = [];

    const rng = new SeededRng(hashSeed(dungeon.seed, `ecology:${dungeon.id}:f${floor.depth}`));
    let secretCount = 0;
    for (let y = 0; y < floor.height; y++) {
      for (let x = 0; x < floor.width; x++) {
        if (floor.tiles[y]?.[x] === 'door_secret' || floor.tiles[y]?.[x] === 'door_secret_oneway') secretCount += 1;
      }
    }
    const trapCount = floor.traps.filter((t) => !t.disarmed && !t.triggered).length;
    const boss = floor.monsters.find((m) => m.alive && (m.boss || m.bossId));
    const factions = new Set(floor.monsters.filter((m) => m.alive).map((m) => getFac(m)));
    const hasRivalPair = [...factions].some((a) => [...factions].some((b) => a !== b && areFactionsRival(a, b)));

    const hints: Array<{ name: string; text: string }> = [];
    if (secretCount > 0) {
      hints.push({
        name: 'Chalk Arrow on Stone',
        text: `Faded white chalk scratched by a prior band: "Sounded hollow stone on this floor (${secretCount} secret passage${secretCount === 1 ? '' : 's'}). Put a Thief or Elf on point! — T.V."`,
      });
    }
    if (trapCount > 0) {
      hints.push({
        name: 'Tattered Delver’s Note',
        text: `Pinned under a broken boot: "Lost Aldwin to a floor trigger here. Counted at least ${trapCount} mechanism${trapCount === 1 ? '' : 's'} left armed — watch your step!"`,
      });
    }
    if (boss) {
      hints.push({
        name: 'Charred Warning Scratch',
        text: `Carved hastily with a dagger tip: "${boss.name} rules deeper in these halls. Bring fresh oil, sharp steel, and keep an escape route open!"`,
      });
    }
    if (hasRivalPair) {
      hints.push({
        name: 'Old Scout’s Margin Note',
        text: `Ink-stained parchment: "Rival tribes quarrel over these chambers — parley or bait them into bleeding each other dry!"`,
      });
    }

    if (hints.length > 0) {
      const chosen = rng.pick(hints);
      // Find an open floor tile 2–5 tiles from stairsUp without overlapping existing props/chests/traps
      const candidates: Array<{ x: number; y: number }> = [];
      for (let dy = -5; dy <= 5; dy++) {
        for (let dx = -5; dx <= 5; dx++) {
          const dist = Math.abs(dx) + Math.abs(dy);
          if (dist < 2 || dist > 6) continue;
          const tx = floor.stairsUp.x + dx;
          const ty = floor.stairsUp.y + dy;
          if (tx <= 0 || ty <= 0 || tx >= floor.width - 1 || ty >= floor.height - 1) continue;
          if (floor.tiles[ty]?.[tx] !== 'floor') continue;
          if (floor.props.some((p) => p.x === tx && p.y === ty)) continue;
          if (floor.chests.some((c) => c.x === tx && c.y === ty)) continue;
          if (floor.traps.some((t) => t.x === tx && t.y === ty)) continue;
          candidates.push({ x: tx, y: ty });
        }
      }
      if (candidates.length > 0) {
        const spot = rng.pick(candidates);
        floor.props.push({
          id: makeId('prop'),
          x: spot.x,
          y: spot.y,
          kind: 'note',
          name: chosen.name,
          text: chosen.text,
        });
      }
    }
  }

  // 1b. Seed 1–2 Classic B/X Non-Combat Dungeon Oddities on handcrafted/existing floors that don't have any yet!
  if (
    !floor.isExteriorClearing &&
    dungeon.id !== '__wilderness__' &&
    !(floor.props ?? []).some((p) => p.kind === 'oddity')
  ) {
    if (!floor.props) floor.props = [];
    const oddRng = new SeededRng(hashSeed(dungeon.seed, `oddities:${dungeon.id}:f${floor.depth}`));
    const pool = [...getOdditiesForBiome(dungeon.theme)];
    const targetCount = floor.rooms.length >= 4 ? 2 : 1;
    const isBlocked = (x: number, y: number): boolean => {
      if (x <= 1 || y <= 1 || x >= floor.width - 2 || y >= floor.height - 2) return true;
      if (floor.tiles[y]?.[x] !== 'floor') return true;
      if (floor.stairsUp.x === x && floor.stairsUp.y === y) return true;
      if (floor.stairsDown && floor.stairsDown.x === x && floor.stairsDown.y === y) return true;
      if ((floor.props ?? []).some((p) => p.x === x && p.y === y)) return true;
      if (floor.chests.some((c) => c.x === x && c.y === y)) return true;
      if (floor.traps.some((t) => t.x === x && t.y === y)) return true;
      if (floor.braziers.some((b) => b.x === x && b.y === y)) return true;
      if ((floor.portals ?? []).some((p) => p.x === x && p.y === y)) return true;
      if ((floor.npcs ?? []).some((n) => !n.removed && n.x === x && n.y === y)) return true;
      if (floor.monsters.some((m) => m.alive && m.x === x && m.y === y)) return true;
      // Avoid blocking doorways!
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nt = floor.tiles[y + dy]?.[x + dx];
        if (nt && (nt.startsWith('door_') || nt.startsWith('gate_'))) return true;
      }
      return false;
    };

    const candidateSpots: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < floor.rooms.length; i++) {
      const rm = floor.rooms[i];
      for (let ry = rm.y + 1; ry < rm.y + rm.h - 1; ry++) {
        for (let rx = rm.x + 1; rx < rm.x + rm.w - 1; rx++) {
          if (!isBlocked(rx, ry) && Math.hypot(rx - floor.stairsUp.x, ry - floor.stairsUp.y) >= 3) {
            candidateSpots.push({ x: rx, y: ry });
            break;
          }
        }
        if (candidateSpots.length >= floor.rooms.length) break;
      }
    }
    // Fallback: scan any open room-like floor cell with >= 3 walkable neighbors
    if (candidateSpots.length === 0) {
      for (let y = 2; y < floor.height - 2; y++) {
        for (let x = 2; x < floor.width - 2; x++) {
          if (isBlocked(x, y) || Math.hypot(x - floor.stairsUp.x, y - floor.stairsUp.y) < 3) continue;
          let openAdj = 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (floor.tiles[y + dy]?.[x + dx] === 'floor') openAdj += 1;
          }
          if (openAdj >= 3) candidateSpots.push({ x, y });
        }
      }
    }

    let placed = 0;
    while (placed < targetCount && candidateSpots.length > 0 && pool.length > 0) {
      const sIdx = oddRng.int(0, candidateSpots.length - 1);
      const spot = candidateSpots.splice(sIdx, 1)[0];
      if (isBlocked(spot.x, spot.y)) continue;
      // Keep oddities spaced apart
      if (floor.props.some((p) => p.kind === 'oddity' && Math.hypot(p.x - spot.x, p.y - spot.y) < 5)) {
        continue;
      }
      const pIdx = oddRng.int(0, pool.length - 1);
      const def = pool.splice(pIdx, 1)[0];
      const vRoll = oddRng.next();
      const variant = vRoll < 0.45 ? 0 : vRoll < 0.8 ? 1 : 2;
      floor.props.push({
        id: makeId('oddity'),
        x: spot.x,
        y: spot.y,
        kind: 'oddity',
        oddityId: def.id,
        oddityVariant: variant,
        oddityProbed: false,
        name: def.name,
        text: def.description,
        used: false,
      });
      placed += 1;
    }
  }

  // 2. Gygaxian Dungeon Restocking & Fortification (7+ days absent while dungeon boss lives)
  const prevDay = floor.lastVisitedDay;
  floor.lastVisitedDay = currentDay;
  if (
    prevDay !== undefined &&
    currentDay - prevDay >= 7 &&
    !dungeon.bossDefeated &&
    floor.monsters.some((m) => !m.alive) &&
    floor.monsters.some((m) => m.alive && isIntelligentFaction(getFac(m)))
  ) {
    let reLatched = 0;
    for (let y = 1; y < floor.height - 1 && reLatched < 2; y++) {
      for (let x = 1; x < floor.width - 1 && reLatched < 2; x++) {
        if (floor.tiles[y][x] === 'door_open' || floor.tiles[y][x] === 'door_closed') {
          if (Math.hypot(x - floor.stairsUp.x, y - floor.stairsUp.y) >= 4) {
            floor.tiles[y][x] = 'door_locked';
            reLatched += 1;
          }
        }
      }
    }

    let snareAdded = false;
    if (floor.traps.length < 6) {
      for (const rm of floor.rooms) {
        const tx = Math.floor(rm.x + rm.w / 2);
        const ty = Math.floor(rm.y + rm.h / 2);
        if (
          floor.tiles[ty]?.[tx] === 'floor' &&
          Math.hypot(tx - floor.stairsUp.x, ty - floor.stairsUp.y) >= 5 &&
          !floor.traps.some((t) => t.x === tx && t.y === ty) &&
          !floor.chests.some((c) => c.x === tx && c.y === ty)
        ) {
          floor.traps.push({
            id: makeId('trap'),
            x: tx,
            y: ty,
            kind: 'poison_needle',
            detected: false,
            disarmed: false,
            triggered: false,
            damageSides: 4,
          });
          snareAdded = true;
          break;
        }
      }
    }

    if (reLatched > 0 || snareAdded) {
      logs.push({
        text: `DUNGEON ECOLOGY (${currentDay - prevDay}d elapsed): Surviving intelligent defenders fortified Floor ${floor.depth} — ${reLatched > 0 ? `${reLatched} door(s) bolted shut` : ''}${reLatched > 0 && snareAdded ? ' & ' : ''}${snareAdded ? 'a fresh dart snare rigged' : ''}!`,
        tone: 'warn',
      });
    }
  }

  // 3. Inter-Monster Rival Faction Skirmish Check
  const living = floor.monsters.filter(
    (m) => m.alive && !m.boss && !m.bossId && m.disposition !== 'truce' && m.disposition !== 'surrendered' && !m.charmedInnocent
  );
  if (living.length >= 4 && Math.random() < 0.3) {
    let pair: [MonsterEntity, MonsterEntity] | null = null;
    for (let i = 0; i < living.length && !pair; i++) {
      const fa = getFac(living[i]);
      for (let j = i + 1; j < living.length; j++) {
        const fb = getFac(living[j]);
        if (fa !== fb && areFactionsRival(fa, fb)) {
          pair = [living[i], living[j]];
          break;
        }
      }
    }
    if (pair) {
      const [a, b] = pair;
      a.hp = Math.max(1, Math.floor(a.hp * 0.65));
      b.hp = Math.max(1, Math.floor(b.hp * 0.65));
      a.incitedTarget = { x: b.x, y: b.y };
      b.incitedTarget = { x: a.x, y: a.y };
      logs.push({
        text: `ECHOES OF RIVALRY: Clashing blades ring ahead — rival ${getFactionLabel(getFac(a))} and ${getFactionLabel(getFac(b))} patrols are skirmishing for territory!`,
        tone: 'gold',
      });
    }
  }

  return { logs };
}
