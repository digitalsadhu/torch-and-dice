import { MonsterKind, OverworldRoamer, OverworldState, SpellId, WorldState } from '../../engine/types';
import { hashSeed, SeededRng } from '../../engine/rng';
import {
  DUNGEON_HEXES,
  findOverworldPath,
  getHexTerrain,
  OVERWORLD_HEIGHT,
  OVERWORLD_POIS,
  OVERWORLD_WIDTH,
  TOWN_HEXES,
} from './overworldMap';

const BOUNTY_TEMPLATES: Array<{
  name: string;
  monsterKind: MonsterKind;
  monsterCount: number;
  rewardGp: number;
  terrains: string[];
  desc: string;
}> = [
  {
    name: 'Bounty: Barrow Hills Troll',
    monsterKind: 'troll',
    monsterCount: 1,
    rewardGp: 280,
    terrains: ['hills', 'mountain'],
    desc: 'A regenerating ridge-troll is devouring livestock! Slay it for the Borderland Watch bounty (bring Fire!).',
  },
  {
    name: 'Bounty: Rushmoor Basilisk',
    monsterKind: 'basilisk',
    monsterCount: 1,
    rewardGp: 340,
    terrains: ['swamp', 'hills'],
    desc: 'Petrified shepherds found along the bog road — track down the stony-gazed Basilisk!',
  },
  {
    name: 'Bounty: Timberland Owlbear',
    monsterKind: 'owlbear',
    monsterCount: 1,
    rewardGp: 240,
    terrains: ['forest', 'plains'],
    desc: 'A ferocious feathered Owlbear mauls lumber carts in the deep woods. Clear its den!',
  },
  {
    name: 'Bounty: Spire Gargoyles',
    monsterKind: 'gargoyle',
    monsterCount: 2,
    rewardGp: 310,
    terrains: ['hills', 'desert', 'mountain'],
    desc: 'Two winged stone Gargoyles roost above the borderland pass — magic or silver steel recommended!',
  },
  {
    name: 'Bounty: Red-Fang Werewolves',
    monsterKind: 'werewolf',
    monsterCount: 2,
    rewardGp: 290,
    terrains: ['forest', 'hills'],
    desc: 'A pack of lycanthropes prowls the dusk trails. Bring silvered blades for the Crown bounty!',
  },
];

const RAIDER_TEMPLATES: Array<{
  name: string;
  monsterKind: MonsterKind;
  monsterCount: number;
  rewardGp: number;
}> = [
  { name: 'Goblin War-Band on the March', monsterKind: 'goblin', monsterCount: 5, rewardGp: 150 },
  { name: 'Orc Pillager Column', monsterKind: 'orc', monsterCount: 4, rewardGp: 190 },
  { name: 'Hobgoblin Iron-Raiders', monsterKind: 'hobgoblin', monsterCount: 4, rewardGp: 220 },
  { name: 'Gnoll Slaver Pack', monsterKind: 'gnoll', monsterCount: 4, rewardGp: 230 },
];

const RIVAL_BANDS = [
  { name: 'The Silver Spurs (Rival Delvers)', desc: 'A cocky band of Specularum mercenaries willing to swap maps, torches & dungeon rumors.' },
  { name: 'Kelven Freebooters (Rival Band)', desc: 'Travel-worn northern scouts trading rare wilderness charts and spare provisions.' },
  { name: 'Lantern-Bearers of Halav (Rivals)', desc: 'A rival company of Karameikan delvers resting beside a trailside fire.' },
];

const TINKER_SCROLL_POOL: SpellId[] = [
  'web',
  'knock',
  'invisibility',
  'mirror-image',
  'detect-magic',
  'floating-disc',
  'fireball',
  'haste',
];

function collectOccupiedHexes(ow: OverworldState): Set<string> {
  const occ = new Set<string>();
  for (const t of Object.values(TOWN_HEXES)) occ.add(`${t.q},${t.r}`);
  for (const d of Object.values(DUNGEON_HEXES)) occ.add(`${d.q},${d.r}`);
  for (const p of OVERWORLD_POIS) occ.add(`${p.q},${p.r}`);
  for (const rm of ow.roamers ?? []) {
    if (!rm.resolved) occ.add(`${rm.q},${rm.r}`);
  }
  return occ;
}

function pickOpenHex(
  rng: SeededRng,
  occ: Set<string>,
  preferredTerrains?: string[]
): { q: number; r: number } | null {
  const candidates: Array<{ q: number; r: number }> = [];
  for (let r = 1; r < OVERWORLD_HEIGHT - 2; r++) {
    for (let q = 1; q < OVERWORLD_WIDTH - 1; q++) {
      if (occ.has(`${q},${r}`)) continue;
      const t = getHexTerrain(q, r);
      if (t === 'deep_sea' || t === 'coast' || t === 'river') continue;
      if (preferredTerrains && !preferredTerrains.includes(t)) continue;
      candidates.push({ q, r });
    }
  }
  if (candidates.length === 0) return null;
  const pick = rng.pick(candidates);
  occ.add(`${pick.q},${pick.r}`);
  return pick;
}

/**
 * Advances living-world overworld roamers (Wandering Tinker Wagons, Marching Raider War-Bands,
 * Dynamic Monster Bounties, and Rival Adventuring Parties) on every new day.
 * Returns any headline log messages (e.g., a raider warband striking a town or a new bounty posted).
 */
export function tickOverworldRoamers(world: WorldState, ow: OverworldState): string[] {
  const day = world.day;
  const logs: string[] = [];
  const rng = new SeededRng(hashSeed(world.seed, `living_world:day:${day}`));

  // Prune expired or resolved roamers
  let roamers: OverworldRoamer[] = (ow.roamers ?? []).filter(
    (rm) => !rm.resolved && day <= rm.expiresDay
  );

  // Move marching Raider War-Bands 1 hex closer to their target town!
  for (const rm of roamers) {
    if (rm.kind === 'raider_warband' && rm.targetTownId && TOWN_HEXES[rm.targetTownId]) {
      const dest = TOWN_HEXES[rm.targetTownId];
      const path = findOverworldPath(rm.q, rm.r, dest.q, dest.r, false);
      if (path && path.length >= 2) {
        const nextStep = path[1];
        rm.q = nextStep.q;
        rm.r = nextStep.r;
        if (rm.q === dest.q && rm.r === dest.r) {
          rm.resolved = true;
          const townName = world.towns[rm.targetTownId]?.name ?? 'Town';
          // Raise threat on 1 active connected dungeon if unintercepted!
          const connected = Object.values(world.dungeons).find(
            (d) => d.connectedTownId === rm.targetTownId && !d.bossDefeated
          );
          if (connected) {
            connected.threat = Math.min(100, Math.round(((connected.threat ?? 0) + 8) * 10) / 10);
          }
          logs.push(
            `RAID ALERT: ${rm.name} reached the outskirts of ${townName} unintercepted! Local dungeon Threat rose +8%.`
          );
        }
      }
    }
  }
  roamers = roamers.filter((rm) => !rm.resolved);
  ow.roamers = roamers;

  const occ = collectOccupiedHexes(ow);

  // Always maintain 1 Wandering Tinker Wagon on roads/plains
  if (!roamers.some((r) => r.kind === 'tinker_wagon')) {
    const pos = pickOpenHex(rng, occ, ['road', 'plains']) ?? pickOpenHex(rng, occ);
    if (pos) {
      const sp = rng.pick(TINKER_SCROLL_POOL);
      roamers.push({
        id: `roam_tinker_${day}`,
        kind: 'tinker_wagon',
        name: 'Wandering Tinker & Hedge-Mage Wagon',
        description: 'A canvas-topped peddler’s cart trading rare arcane scrolls, healing draughts & trail rations out in the wilds!',
        q: pos.q,
        r: pos.r,
        expiresDay: day + 7,
        offerSpellId: sp,
        offerCostGp: 85,
      });
    }
  }

  // Always maintain 1 Dynamic Monster Bounty
  if (!roamers.some((r) => r.kind === 'monster_bounty')) {
    const tpl = rng.pick(BOUNTY_TEMPLATES);
    const pos = pickOpenHex(rng, occ, tpl.terrains) ?? pickOpenHex(rng, occ);
    if (pos) {
      roamers.push({
        id: `roam_bounty_${day}`,
        kind: 'monster_bounty',
        name: tpl.name,
        description: tpl.desc,
        q: pos.q,
        r: pos.r,
        expiresDay: day + 10,
        rewardGp: tpl.rewardGp,
        monsterKind: tpl.monsterKind,
        monsterCount: tpl.monsterCount,
      });
      if (day > 1) {
        logs.push(`NEW BOUNTY POSTED: ${tpl.name} spotted at (${pos.q},${pos.r}) — ${tpl.rewardGp} GP Watch reward!`);
      }
    }
  }

  // Maintain 1 Marching Raider War-Band OR Rival Adventuring Party (alternates/cycles!)
  if (roamers.length < 3) {
    const spawnRaider = day >= 3 && rng.next() < 0.55;
    if (spawnRaider) {
      const tpl = rng.pick(RAIDER_TEMPLATES);
      const targetTownId = rng.pick(Object.keys(TOWN_HEXES));
      const pos = pickOpenHex(rng, occ, ['hills', 'forest', 'swamp']) ?? pickOpenHex(rng, occ);
      if (pos) {
        const tName = world.towns[targetTownId]?.name ?? 'Town';
        roamers.push({
          id: `roam_raider_${day}`,
          kind: 'raider_warband',
          name: tpl.name,
          description: `Marching toward ${tName}! Intercept on the hex map to win ${tpl.rewardGp} GP Militia pay & cut local Threat!`,
          q: pos.q,
          r: pos.r,
          expiresDay: day + 8,
          targetTownId,
          rewardGp: tpl.rewardGp,
          monsterKind: tpl.monsterKind,
          monsterCount: tpl.monsterCount,
        });
      }
    } else {
      const band = rng.pick(RIVAL_BANDS);
      const pos = pickOpenHex(rng, occ, ['road', 'plains', 'forest']) ?? pickOpenHex(rng, occ);
      if (pos) {
        roamers.push({
          id: `roam_rival_${day}`,
          kind: 'rival_party',
          name: band.name,
          description: band.desc,
          q: pos.q,
          r: pos.r,
          expiresDay: day + 6,
          rewardGp: 0,
        });
      }
    }
  }

  ow.roamers = roamers;
  return logs;
}
