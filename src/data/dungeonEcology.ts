import {
  areFactionsRival,
  getDefaultFactionForKind,
  getFactionLabel,
  isIntelligentFaction,
  makeId,
  MONSTER_TEMPLATES,
} from '../engine/bxRules';
import type {
  DungeonFloor,
  DungeonState,
  FallenRecord,
  FloorClueDecal,
  FloorClueKind,
  MonsterEntity,
  MonsterFaction,
} from '../engine/types';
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
  currentDay: number,
  fallenRecords: FallenRecord[] = []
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

  // 1c. EX-3 Environmental Storytelling: Telegraphed Boss/Weakness Clues & Monster Tracks (once per floor)
  if (
    !floor.isExteriorClearing &&
    dungeon.id !== '__wilderness__' &&
    (!floor.clues || floor.clues.filter((c) => c.kind !== 'fallen_hero').length === 0)
  ) {
    if (!floor.clues) floor.clues = [];
    const clueRng = new SeededRng(hashSeed(dungeon.seed, `clues:${dungeon.id}:f${floor.depth}`));
    const isClueBlocked = (x: number, y: number): boolean => {
      if (x <= 1 || y <= 1 || x >= floor.width - 2 || y >= floor.height - 2) return true;
      if (floor.tiles[y]?.[x] !== 'floor') return true;
      if (floor.stairsUp.x === x && floor.stairsUp.y === y) return true;
      if (floor.stairsDown && floor.stairsDown.x === x && floor.stairsDown.y === y) return true;
      if ((floor.props ?? []).some((p) => p.x === x && p.y === y)) return true;
      if (floor.chests.some((c) => c.x === x && c.y === y)) return true;
      if (floor.traps.some((t) => t.x === x && t.y === y)) return true;
      if ((floor.clues ?? []).some((c) => c.x === x && c.y === y)) return true;
      return false;
    };

    // Helper: pick an open floor tile positioned roughly between stairsUp and a target monster (3-7 tiles away from target!)
    const pickApproachTile = (targetX: number, targetY: number, minFromTarget = 3, maxFromTarget = 8): { x: number; y: number } | null => {
      const cands: Array<{ x: number; y: number; score: number }> = [];
      for (let y = 2; y < floor.height - 2; y++) {
        for (let x = 2; x < floor.width - 2; x++) {
          if (isClueBlocked(x, y)) continue;
          const dTarget = Math.hypot(x - targetX, y - targetY);
          const dStart = Math.hypot(x - floor.stairsUp.x, y - floor.stairsUp.y);
          if (dTarget < minFromTarget || dTarget > maxFromTarget || dStart < 2) continue;
          // Prefer tiles closer to the path between entry stairs and the monster
          const directDist = Math.hypot(targetX - floor.stairsUp.x, targetY - floor.stairsUp.y);
          const detour = dStart + dTarget - directDist;
          cands.push({ x, y, score: detour });
        }
      }
      if (cands.length === 0) return null;
      cands.sort((a, b) => a.score - b.score);
      const top = cands.slice(0, Math.min(6, cands.length));
      const chosen = clueRng.pick(top);
      return { x: chosen.x, y: chosen.y };
    };

    const describeBearing = (fromX: number, fromY: number, toX: number, toY: number): string => {
      const dy = toY - fromY;
      const dx = toX - fromX;
      const ns = dy < -2 ? 'north' : dy > 2 ? 'south' : '';
      const ew = dx < -2 ? 'west' : dx > 2 ? 'east' : '';
      if (ns && ew) return `${ns}-${ew}`;
      return ns || ew || 'ahead';
    };

    const livingMons = floor.monsters.filter((m) => m.alive);

    // A) Telegraphed Weakness / Boss Clues (up to 2 high-value clues per floor!)
    const specialTargets = livingMons.filter(
      (m) =>
        Boolean(
          m.resistMundane ||
          m.bluntVulnerable ||
          m.weakFire ||
          (m.regenPerRound ?? 0) > 0 ||
          m.fireImmune ||
          m.magicImmune ||
          m.boss ||
          m.bossId
        )
    );
    const seenSpecialKinds = new Set<string>();
    let telegraphsPlaced = 0;
    for (const m of specialTargets) {
      if (telegraphsPlaced >= 2) break;
      if (seenSpecialKinds.has(m.kind)) continue;
      seenSpecialKinds.add(m.kind);
      const spot = pickApproachTile(m.x, m.y, 3, 9);
      if (!spot) continue;
      const dir = describeBearing(spot.x, spot.y, m.x, m.y);
      const tplName = MONSTER_TEMPLATES[m.kind]?.name ?? m.name;

      let kind: FloorClueKind = 'blood_trail';
      let title = `Dread Omen (${dir})`;
      let observation = `Fresh claw-gouges and a splintered shield point ${dir} toward ${m.name}’s lair — check your light, spells, and escape route!`;
      let revealsWeakness = false;
      let weaknessHint: string | undefined;

      if (m.resistMundane) {
        kind = 'bones';
        title = 'Snapped Iron Blade';
        observation = `A veteran’s iron sword lies snapped cleanly in two beside unscratched stone — mundane steel failed against the ${tplName} lurking ${dir}. Bring Silvered or enchanted steel, Holy Water, or spells!`;
        revealsWeakness = true;
        weaknessHint =
          m.resistMundane === 'immune'
            ? 'Immune to mundane steel — requires Silvered/Magic gear, Holy Water, or spells.'
            : 'Takes HALF damage from mundane weapons — use Silvered or enchanted steel.';
      } else if (m.bluntVulnerable) {
        kind = 'bones';
        title = 'Notched Sabers on Stone';
        observation = `Deep sword-cuts score the floor ${dir} without a drop of blood — edged blades barely phase the ${tplName} ahead. Swap to Maces, Hammers, or Clubs!`;
        revealsWeakness = true;
        weaknessHint = 'Resists edged steel (1 dmg) — vulnerable to Blunt weapons (maces/hammers/clubs).';
      } else if (m.weakFire || (m.regenPerRound ?? 0) > 0) {
        kind = 'scorch';
        title = 'Charred Oil Rag & Scorched Claws';
        observation = `Blackened lamp-oil smears the flagstones leading ${dir} — earlier delvers held back the ${tplName} with Fire! Keep Oil Flasks or flame spells ready.`;
        revealsWeakness = true;
        weaknessHint = m.weakFire
          ? 'Takes DOUBLE damage from Fire & Oil!'
          : 'Regenerates every round — Fire & Oil halt its regeneration!';
      } else if (m.fireImmune) {
        kind = 'scorch';
        title = 'Cinder-Blistered Archway';
        observation = `Soot-blistered stone leads ${dir} — flames washed harmlessly over the ${tplName} dwelling deeper inside. Rely on steel or cold magic instead!`;
        revealsWeakness = true;
        weaknessHint = 'Immune to Fire & burning Oil.';
      } else if (m.magicImmune) {
        kind = 'bones';
        title = 'Shattered Spell-Scroll Case';
        observation = `Fizzled arcane scorch-marks and a snapped wand lie on the trail ${dir} — spells failed to touch the ${tplName} ahead!`;
        revealsWeakness = true;
        weaknessHint = 'Immune to offensive & control magic — rely on martial arms.';
      }

      floor.clues.push({
        id: makeId('clue'),
        x: spot.x,
        y: spot.y,
        kind,
        title,
        observation,
        monsterKind: m.kind,
        revealsWeakness,
        weaknessHint,
        observed: false,
      });
      telegraphsPlaced += 1;
    }

    // B) Subtle Environmental Denizen Tracks (2-3 per floor!)
    const trackGroups = new Map<MonsterFaction, MonsterEntity>();
    for (const m of livingMons) {
      if (seenSpecialKinds.has(m.kind)) continue;
      const fac = getFac(m);
      if (!trackGroups.has(fac)) trackGroups.set(fac, m);
    }
    let tracksPlaced = 0;
    for (const [fac, m] of trackGroups.entries()) {
      if (tracksPlaced >= 3) break;
      const spot = pickApproachTile(m.x, m.y, 2, 7);
      if (!spot) continue;
      const dir = describeBearing(spot.x, spot.y, m.x, m.y);
      let kind: FloorClueKind = 'tracks';
      let title = 'Fresh Dungeon Tracks';
      let observation = `Fresh prints lead ${dir} — ${getFactionLabel(fac)} denizens prowl nearby.`;

      if (fac === 'undead') {
        kind = 'bones';
        title = 'Cold Bone Dust & Rusted Links';
        observation = `Dry bone-dust and corroded chain links trail ${dir} — the restless dead patrol ahead (prepare Turn Undead or Holy Water).`;
      } else if (fac === 'ooze' || fac === 'vermin') {
        kind = 'slime_trail';
        title = 'Glistening Trail & Webbed Stone';
        observation = `A faint glistening sheen and stiffened vermin bones smear the masonry ${dir} — oozes or venomous beasts lurk nearby!`;
      } else if (fac === 'goblinoid') {
        kind = 'tracks';
        title = 'Muddy Clawed Bootprints';
        observation = `Small clawed bootprints and a snapped crude arrow shaft point ${dir} — Goblinoid scouts haunt these halls.`;
      } else if (fac === 'giant') {
        kind = 'tracks';
        title = 'Cracked Flagstones & Marrow Bones';
        observation = `Heavy heel-cracks in the flagstones and splintered marrow bones lead ${dir} — something huge stalks the chamber ahead!`;
      } else if (fac === 'cult') {
        kind = 'blood_trail';
        title = 'Tallow Wax & Sandaled Prints';
        observation = `Melted crimson candle-wax and hushed sandal prints lead ${dir} — cultists are active deeper on this floor.`;
      } else if (fac === 'humanoid') {
        kind = 'tracks';
        title = 'Hobnailed Bootprints';
        observation = `Scuffed iron-shod bootprints and spilled dice crumbs trail ${dir} — armed brigands or raiders are camped ahead.`;
      }

      floor.clues.push({
        id: makeId('clue'),
        x: spot.x,
        y: spot.y,
        kind,
        title,
        observation,
        monsterKind: m.kind,
        observed: false,
      });
      tracksPlaced += 1;
    }
  }

  // 1d. EX-3 Fallen Comrade Memorial Sites — honor your own heroes who perished on this exact dungeon floor!
  if (!floor.isExteriorClearing && dungeon.id !== '__wilderness__' && fallenRecords.length > 0) {
    if (!floor.clues) floor.clues = [];
    const matchingFallen = fallenRecords.filter(
      (f) =>
        f.kind === 'hero' &&
        f.floorDepth === floor.depth &&
        (f.dungeonId ? f.dungeonId === dungeon.id : f.dungeonName === dungeon.name)
    );
    for (const f of matchingFallen) {
      if (floor.clues.some((c) => c.kind === 'fallen_hero' && c.fallenHeroId === f.id)) continue;
      let mx = f.x ?? floor.stairsUp.x + 1;
      let my = f.y ?? floor.stairsUp.y;
      if (
        mx <= 0 ||
        my <= 0 ||
        mx >= floor.width - 1 ||
        my >= floor.height - 1 ||
        floor.tiles[my]?.[mx] !== 'floor'
      ) {
        // Fallback to nearest open floor tile near stairsUp
        let found = false;
        for (let rad = 1; rad <= 5 && !found; rad++) {
          for (let dy = -rad; dy <= rad && !found; dy++) {
            for (let dx = -rad; dx <= rad && !found; dx++) {
              const tx = floor.stairsUp.x + dx;
              const ty = floor.stairsUp.y + dy;
              if (floor.tiles[ty]?.[tx] === 'floor' && !floor.clues.some((c) => c.x === tx && c.y === ty)) {
                mx = tx;
                my = ty;
                found = true;
              }
            }
          }
        }
      }
      const memorial: FloorClueDecal = {
        id: makeId('memorial'),
        x: mx,
        y: my,
        kind: 'fallen_hero',
        title: `Fallen Comrade: ${f.name}`,
        observation: `🕯️ You pause beside the quiet memorial of ${f.name} (${f.roleLabel} Lv ${f.level}), who fell here to ${f.causeOfDeath} on Day ${f.day}. Their sacrifice steels your band’s resolve! (+15 Delve XP & steady nerves)`,
        observed: false,
        fallenHeroId: f.id,
        fallenHeroName: f.name,
        fallenCause: f.causeOfDeath,
        fallenDay: f.day,
      };
      floor.clues.push(memorial);
    }
  }

  // 1d. Natural Off-Duty Guard States (Slumbering / Distracted room groups for stealth & heists!)
  if (!floor.isExteriorClearing && dungeon.id !== '__wilderness__' && !floor.guardStatesSeeded) {
    floor.guardStatesSeeded = true;
    const guardRng = new SeededRng(hashSeed(dungeon.seed, `guards:${dungeon.id}:f${floor.depth}`));
    const nonSleepableKinds = new Set([
      'sirenflower',
      'shrieker',
      'archer_bush',
      'vampire_rose',
      'gelatinous_cube',
      'ochre_jelly',
      'gray_ooze',
      'black_pudding',
      'green_slime',
      'yellow_mold',
      'iron_golem',
      'bone_golem',
      'living_statue',
      'gargoyle',
    ]);
    const eligible = floor.monsters.filter((m) => {
      if (!m.alive || m.asleep || m.boss || m.bossId || m.undead || m.charmedInnocent || m.dialogueNpcId) return false;
      if (m.disposition === 'truce' || m.disposition === 'surrendered') return false;
      if (nonSleepableKinds.has(m.kind)) return false;
      if (Math.hypot(m.x - floor.stairsUp.x, m.y - floor.stairsUp.y) < 5) return false;
      return true;
    });

    // Cluster nearby same-faction room-mates into groups (radius <= 4 tiles)
    const visitedIds = new Set<string>();
    const groups: MonsterEntity[][] = [];
    for (const m of eligible) {
      if (visitedIds.has(m.id)) continue;
      const fac = getFac(m);
      const grp = eligible.filter(
        (o) => !visitedIds.has(o.id) && getFac(o) === fac && Math.hypot(o.x - m.x, o.y - m.y) <= 4.2
      );
      for (const o of grp) visitedIds.add(o.id);
      if (grp.length > 0) groups.push(grp);
    }

    let seededGroups = 0;
    const maxSeeded = Math.max(2, Math.min(4, Math.ceil(groups.length * 0.45)));
    for (const grp of groups) {
      if (seededGroups >= maxSeeded) break;
      const roll = guardRng.next();
      if (roll < 0.28) {
        // Slumbering camp/den: if 3+ intelligent guards, keep 1 drowsy/distracted watchman awake!
        const leaveSentry = grp.length >= 3 && isIntelligentFaction(getFac(grp[0]));
        grp.forEach((m, idx) => {
          if (leaveSentry && idx === 0) {
            m.distracted = true;
          } else {
            m.asleep = true;
            m.naturalSleep = true;
          }
        });
        seededGroups += 1;
      } else if (roll < 0.58) {
        // Off-duty / carousing / gnawing bones — reduced detection radius!
        for (const m of grp) {
          m.distracted = true;
        }
        seededGroups += 1;
      }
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
