/**
 * Classic BECMI / 1981 B/X (Old-School Essentials) Treasure Types A–V.
 *
 * Types A–O: Lair & Hoard Treasures (e.g. Type H = Classic Red Dragon Hoard).
 * Types P–T: Individual Monster Treasures.
 * Types U–V: Group / Carried Treasures.
 */

import type { SpellId } from '../engine/types';
import { SPELLS } from '../engine/bxRules';
import { getActiveNamedItems } from '../engine/campaignPack';
import type { SeededRng } from '../engine/rng';

export type TreasureTypeCode =
  | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N' | 'O'
  | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U' | 'V';

export interface DiceChanceSpec {
  chancePct: number;
  dice: number;
  sides: number;
  mult: number;
}

export interface MagicRollSpec {
  chancePct: number;
  anyMagic?: number;
  weaponOrArmor?: number;
  nonWeapon?: number;
  potions?: number;
  scrolls?: number;
}

export interface TreasureTypeDef {
  code: TreasureTypeCode;
  category: 'lair' | 'individual' | 'group';
  label: string;
  avgGp: number;
  examples: string;
  cp?: DiceChanceSpec;
  sp?: DiceChanceSpec;
  ep?: DiceChanceSpec;
  gp?: DiceChanceSpec;
  pp?: DiceChanceSpec;
  gems?: DiceChanceSpec;
  jewelry?: DiceChanceSpec;
  magic?: MagicRollSpec;
}

export interface RolledLootSpec {
  mode: 'named_item' | 'scroll' | 'potion_heal' | 'potion_antidote';
  namedItemId?: string;
  spellId?: SpellId;
}

export interface RolledTreasureResult {
  code: TreasureTypeCode;
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
  gemCount: number;
  gemValueGp: number;
  jewelryCount: number;
  jewelryValueGp: number;
  totalGoldValue: number;
  breakdown: string;
  items: RolledLootSpec[];
}

export const BECMI_TREASURE_TYPES: Record<TreasureTypeCode, TreasureTypeDef> = {
  A: {
    code: 'A',
    category: 'lair',
    label: 'Type A — Grand Mixed Hoard',
    avgGp: 18000,
    examples: 'Bandit Camp, High-Level Lair',
    cp: { chancePct: 25, dice: 1, sides: 6, mult: 1000 },
    sp: { chancePct: 30, dice: 1, sides: 6, mult: 1000 },
    ep: { chancePct: 20, dice: 1, sides: 4, mult: 1000 },
    gp: { chancePct: 35, dice: 2, sides: 6, mult: 1000 },
    pp: { chancePct: 25, dice: 1, sides: 2, mult: 1000 },
    gems: { chancePct: 50, dice: 6, sides: 6, mult: 1 },
    jewelry: { chancePct: 50, dice: 6, sides: 6, mult: 1 },
    magic: { chancePct: 30, anyMagic: 3 },
  },
  B: {
    code: 'B',
    category: 'lair',
    label: 'Type B — Raider / Ghoul Lair',
    avgGp: 2000,
    examples: 'Ghouls, Berserkers, Wights, Ogres',
    cp: { chancePct: 50, dice: 1, sides: 8, mult: 1000 },
    sp: { chancePct: 25, dice: 1, sides: 6, mult: 1000 },
    ep: { chancePct: 25, dice: 1, sides: 4, mult: 1000 },
    gp: { chancePct: 25, dice: 1, sides: 3, mult: 1000 },
    gems: { chancePct: 25, dice: 1, sides: 6, mult: 1 },
    jewelry: { chancePct: 25, dice: 1, sides: 6, mult: 1 },
    magic: { chancePct: 10, weaponOrArmor: 1 },
  },
  C: {
    code: 'C',
    category: 'lair',
    label: 'Type C — Minor Cavern Stash',
    avgGp: 1000,
    examples: 'Goblins, Giant Spiders, Minotaurs',
    cp: { chancePct: 20, dice: 1, sides: 12, mult: 1000 },
    sp: { chancePct: 30, dice: 1, sides: 4, mult: 1000 },
    ep: { chancePct: 10, dice: 1, sides: 4, mult: 1000 },
    gems: { chancePct: 25, dice: 1, sides: 4, mult: 1 },
    jewelry: { chancePct: 25, dice: 1, sides: 4, mult: 1 },
    magic: { chancePct: 10, anyMagic: 2 },
  },
  D: {
    code: 'D',
    category: 'lair',
    label: 'Type D — Stronghold Treasury',
    avgGp: 3900,
    examples: 'Orcs, Hobgoblins, Trolls, Mummies',
    cp: { chancePct: 10, dice: 1, sides: 8, mult: 1000 },
    sp: { chancePct: 15, dice: 1, sides: 12, mult: 1000 },
    gp: { chancePct: 60, dice: 1, sides: 6, mult: 1000 },
    gems: { chancePct: 30, dice: 1, sides: 8, mult: 1 },
    jewelry: { chancePct: 30, dice: 1, sides: 8, mult: 1 },
    magic: { chancePct: 15, anyMagic: 2, potions: 1 },
  },
  E: {
    code: 'E',
    category: 'lair',
    label: 'Type E — Warband Vault',
    avgGp: 2300,
    examples: 'Hill Giants, Bugbears, Frost Giants',
    cp: { chancePct: 5, dice: 1, sides: 10, mult: 1000 },
    sp: { chancePct: 30, dice: 1, sides: 12, mult: 1000 },
    ep: { chancePct: 25, dice: 1, sides: 4, mult: 1000 },
    gp: { chancePct: 25, dice: 1, sides: 8, mult: 1000 },
    gems: { chancePct: 10, dice: 1, sides: 10, mult: 1 },
    jewelry: { chancePct: 10, dice: 1, sides: 10, mult: 1 },
    magic: { chancePct: 25, anyMagic: 3, scrolls: 1 },
  },
  F: {
    code: 'F',
    category: 'lair',
    label: 'Type F — Arcane / Monster Lair',
    avgGp: 7700,
    examples: 'Medusa, Basilisk, Vampires, Shadow Lairs',
    sp: { chancePct: 10, dice: 2, sides: 10, mult: 1000 },
    ep: { chancePct: 20, dice: 1, sides: 8, mult: 1000 },
    gp: { chancePct: 45, dice: 1, sides: 12, mult: 1000 },
    pp: { chancePct: 30, dice: 1, sides: 3, mult: 1000 },
    gems: { chancePct: 20, dice: 2, sides: 12, mult: 1 },
    jewelry: { chancePct: 10, dice: 1, sides: 12, mult: 1 },
    magic: { chancePct: 30, nonWeapon: 3, potions: 1, scrolls: 1 },
  },
  G: {
    code: 'G',
    category: 'lair',
    label: 'Type G — Royal / Giant Hoard',
    avgGp: 23000,
    examples: 'Cloud Giants, Storm Giants, Lich Vaults',
    gp: { chancePct: 50, dice: 10, sides: 4, mult: 1000 },
    pp: { chancePct: 50, dice: 1, sides: 6, mult: 1000 },
    gems: { chancePct: 25, dice: 3, sides: 6, mult: 1 },
    jewelry: { chancePct: 25, dice: 1, sides: 10, mult: 1 },
    magic: { chancePct: 35, anyMagic: 4, scrolls: 1 },
  },
  H: {
    code: 'H',
    category: 'lair',
    label: 'Type H — Dragon Hoard (Red / Black / Green)',
    avgGp: 60000,
    examples: 'Adult Red Dragon, Black Dragon, Green Dragon',
    cp: { chancePct: 25, dice: 3, sides: 8, mult: 1000 },
    sp: { chancePct: 50, dice: 1, sides: 100, mult: 1000 },
    ep: { chancePct: 50, dice: 1, sides: 4, mult: 10000 },
    gp: { chancePct: 50, dice: 1, sides: 6, mult: 10000 },
    pp: { chancePct: 25, dice: 5, sides: 4, mult: 1000 },
    gems: { chancePct: 50, dice: 1, sides: 100, mult: 1 },
    jewelry: { chancePct: 50, dice: 1, sides: 4, mult: 10 },
    magic: { chancePct: 15, anyMagic: 4, potions: 1, scrolls: 1 },
  },
  I: {
    code: 'I',
    category: 'lair',
    label: 'Type I — Platinum & Gem Cache',
    avgGp: 11000,
    examples: 'Chimera, Manticore, High-Density Vault',
    pp: { chancePct: 30, dice: 1, sides: 8, mult: 1000 },
    gems: { chancePct: 50, dice: 2, sides: 6, mult: 1 },
    jewelry: { chancePct: 50, dice: 2, sides: 6, mult: 1 },
    magic: { chancePct: 15, anyMagic: 1 },
  },
  J: {
    code: 'J',
    category: 'lair',
    label: 'Type J — Kobold Coin Pile',
    avgGp: 25,
    examples: 'Kobolds, Low-Level Den',
    cp: { chancePct: 25, dice: 1, sides: 4, mult: 1000 },
    sp: { chancePct: 10, dice: 1, sides: 3, mult: 1000 },
  },
  K: {
    code: 'K',
    category: 'lair',
    label: 'Type K — Silver & Electrum Stash',
    avgGp: 180,
    examples: 'Sprites, Small Lairs',
    sp: { chancePct: 30, dice: 1, sides: 6, mult: 1000 },
    ep: { chancePct: 10, dice: 1, sides: 2, mult: 1000 },
  },
  L: {
    code: 'L',
    category: 'lair',
    label: 'Type L — Pure Gem Nest',
    avgGp: 240,
    examples: 'Rats, Stirges, Shiny-Collecting Beasts',
    gems: { chancePct: 50, dice: 1, sides: 4, mult: 1 },
  },
  M: {
    code: 'M',
    category: 'lair',
    label: 'Type M — High-Tier Gold & Jewels',
    avgGp: 50000,
    examples: 'Gargoyles, Ancient Shrines, Aberrations',
    gp: { chancePct: 40, dice: 2, sides: 4, mult: 1000 },
    pp: { chancePct: 50, dice: 5, sides: 6, mult: 1000 },
    gems: { chancePct: 55, dice: 5, sides: 4, mult: 1 },
    jewelry: { chancePct: 45, dice: 2, sides: 6, mult: 1 },
  },
  N: {
    code: 'N',
    category: 'lair',
    label: 'Type N — Alchemist Potion Vault',
    avgGp: 0,
    examples: 'Alchemists, Apothecary Ruins',
    magic: { chancePct: 40, potions: 2 },
  },
  O: {
    code: 'O',
    category: 'lair',
    label: 'Type O — Scroll & Grimoire Archive',
    avgGp: 0,
    examples: 'Wizard Libraries, Scriptoriums',
    magic: { chancePct: 50, scrolls: 2 },
  },
  P: {
    code: 'P',
    category: 'individual',
    label: 'Type P — Individual Copper',
    avgGp: 1,
    examples: 'Kobolds, Goblins',
    cp: { chancePct: 100, dice: 3, sides: 8, mult: 1 },
  },
  Q: {
    code: 'Q',
    category: 'individual',
    label: 'Type Q — Individual Silver',
    avgGp: 1,
    examples: 'Orcs, Skeletons',
    sp: { chancePct: 100, dice: 3, sides: 6, mult: 1 },
  },
  R: {
    code: 'R',
    category: 'individual',
    label: 'Type R — Individual Electrum',
    avgGp: 3,
    examples: 'Hobgoblins, Gnolls',
    ep: { chancePct: 100, dice: 2, sides: 6, mult: 1 },
  },
  S: {
    code: 'S',
    category: 'individual',
    label: 'Type S — Individual Gold',
    avgGp: 5,
    examples: 'Ogres, Veteran Mercenaries',
    gp: { chancePct: 100, dice: 2, sides: 4, mult: 1 },
  },
  T: {
    code: 'T',
    category: 'individual',
    label: 'Type T — Individual Platinum',
    avgGp: 17,
    examples: 'Nobles, Elite Champions',
    pp: { chancePct: 100, dice: 1, sides: 6, mult: 1 },
  },
  U: {
    code: 'U',
    category: 'group',
    label: 'Type U — Small Group Loot',
    avgGp: 160,
    examples: 'Carrion Crawlers, Giant Spiders',
    cp: { chancePct: 10, dice: 1, sides: 100, mult: 1 },
    sp: { chancePct: 10, dice: 1, sides: 100, mult: 1 },
    gp: { chancePct: 5, dice: 1, sides: 100, mult: 1 },
    gems: { chancePct: 5, dice: 1, sides: 4, mult: 1 },
    jewelry: { chancePct: 5, dice: 1, sides: 4, mult: 1 },
    magic: { chancePct: 2, anyMagic: 1 },
  },
  V: {
    code: 'V',
    category: 'group',
    label: 'Type V — Rich Group Loot',
    avgGp: 330,
    examples: 'Gargoyles, Wights, Dungeon Patrols',
    sp: { chancePct: 10, dice: 1, sides: 100, mult: 1 },
    ep: { chancePct: 5, dice: 1, sides: 100, mult: 1 },
    gp: { chancePct: 10, dice: 1, sides: 100, mult: 1 },
    pp: { chancePct: 5, dice: 1, sides: 100, mult: 1 },
    gems: { chancePct: 10, dice: 1, sides: 4, mult: 1 },
    jewelry: { chancePct: 10, dice: 1, sides: 4, mult: 1 },
    magic: { chancePct: 5, anyMagic: 1 },
  },
};

export const TREASURE_TYPE_ORDER: TreasureTypeCode[] = [
  'H', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'I', 'J', 'K', 'L', 'M', 'N', 'O',
  'P', 'Q', 'R', 'S', 'T', 'U', 'V',
];

function randInt(min: number, max: number, rng?: SeededRng): number {
  const u = rng ? rng.next() : Math.random();
  return min + Math.floor(u * (max - min + 1));
}

function rollSpec(spec?: DiceChanceSpec, rng?: SeededRng): number {
  if (!spec) return 0;
  if (spec.chancePct < 100 && randInt(1, 100, rng) > spec.chancePct) return 0;
  let total = 0;
  for (let i = 0; i < spec.dice; i++) total += randInt(1, spec.sides, rng);
  return total * spec.mult;
}

/** Authentic 1981 B/X / BECMI Gem Value table (d20): 10 / 50 / 100 / 500 / 1,000 gp. */
function rollBecmiGemValue(rng?: SeededRng): number {
  const r = randInt(1, 20, rng);
  if (r <= 4) return 10;
  if (r <= 9) return 50;
  if (r <= 15) return 100;
  if (r <= 19) return 500;
  return 1000;
}

/** Authentic 1981 B/X / BECMI Jewelry Value: 3d6 × 100 gp. */
function rollBecmiJewelryValue(rng?: SeededRng): number {
  return (randInt(1, 6, rng) + randInt(1, 6, rng) + randInt(1, 6, rng)) * 100;
}

function pickRandomMagicItem(filter: 'any' | 'weapon_armor' | 'non_weapon', rng?: SeededRng): RolledLootSpec {
  const named = getActiveNamedItems();
  // Prefer classic BECMI magic items (`becmi_*`) on BECMI Treasure Tables when available!
  const allEntries = Object.entries(named).filter(([, item]) => {
    if (item.questId) return false;
    if (filter === 'weapon_armor') {
      return item.category === 'weapon' || item.category === 'armor' || item.category === 'shield';
    }
    if (filter === 'non_weapon') {
      return item.category !== 'weapon';
    }
    return true;
  });
  const becmiEntries = allEntries.filter(([id]) => id.startsWith('becmi_'));
  const entries = becmiEntries.length > 0 ? becmiEntries : allEntries;
  if (entries.length === 0) {
    return { mode: 'potion_heal' };
  }
  const [id] = entries[randInt(0, entries.length - 1, rng)];
  return { mode: 'named_item', namedItemId: id };
}

function pickRandomBecmiPotion(rng?: SeededRng): RolledLootSpec {
  const named = getActiveNamedItems();
  const potIds = Object.entries(named)
    .filter(([id, item]) => id.startsWith('becmi_potion_') && item.category === 'potion')
    .map(([id]) => id);
  if (potIds.length > 0 && randInt(1, 100, rng) <= 65) {
    return { mode: 'named_item', namedItemId: potIds[randInt(0, potIds.length - 1, rng)] };
  }
  return { mode: randInt(1, 4, rng) === 1 ? 'potion_antidote' : 'potion_heal' };
}

function pickRandomScroll(highTier: boolean, rng?: SeededRng): RolledLootSpec {
  const all = Object.keys(SPELLS) as SpellId[];
  const preferred = highTier
    ? all.filter((id) => SPELLS[id].level >= 3)
    : all.filter((id) => SPELLS[id].level <= 5);
  const pool = preferred.length > 0 ? preferred : all;
  return { mode: 'scroll', spellId: pool[randInt(0, pool.length - 1, rng)] };
}

/**
 * Roll a complete BECMI / 1981 B/X Treasure Type (A–V) into editable GP + item entries!
 * Pass `guaranteeNonEmpty: true` (default) so rolling a lair hoard in the editor never produces 0 GP.
 * Optionally pass a `SeededRng` for deterministic campaign/blueprint floor generation.
 */
export function rollBecmiTreasure(
  code: TreasureTypeCode,
  guaranteeNonEmpty = true,
  rng?: SeededRng
): RolledTreasureResult {
  const def = BECMI_TREASURE_TYPES[code];
  const highTier = code === 'H' || code === 'G' || code === 'A' || code === 'F' || code === 'M';

  for (let attempt = 0; attempt < 8; attempt++) {
    const cp = rollSpec(def.cp, rng);
    const sp = rollSpec(def.sp, rng);
    const ep = rollSpec(def.ep, rng);
    const gp = rollSpec(def.gp, rng);
    const pp = rollSpec(def.pp, rng);
    const gemCount = rollSpec(def.gems, rng);
    const jewelryCount = rollSpec(def.jewelry, rng);

    let gemValueGp = 0;
    for (let i = 0; i < gemCount; i++) gemValueGp += rollBecmiGemValue(rng);
    let jewelryValueGp = 0;
    for (let i = 0; i < jewelryCount; i++) jewelryValueGp += rollBecmiJewelryValue(rng);

    const items: RolledLootSpec[] = [];
    if (def.magic && randInt(1, 100, rng) <= def.magic.chancePct) {
      for (let i = 0; i < (def.magic.anyMagic ?? 0); i++) {
        items.push(pickRandomMagicItem('any', rng));
      }
      for (let i = 0; i < (def.magic.weaponOrArmor ?? 0); i++) {
        items.push(pickRandomMagicItem('weapon_armor', rng));
      }
      for (let i = 0; i < (def.magic.nonWeapon ?? 0); i++) {
        items.push(pickRandomMagicItem('non_weapon', rng));
      }
      for (let i = 0; i < (def.magic.potions ?? 0); i++) {
        items.push(pickRandomBecmiPotion(rng));
      }
      for (let i = 0; i < (def.magic.scrolls ?? 0); i++) {
        items.push(pickRandomScroll(highTier, rng));
      }
    }

    const coinGp = Math.round(cp / 100 + sp / 10 + ep / 2 + gp + pp * 5);
    const totalGoldValue = coinGp + gemValueGp + jewelryValueGp;

    if (guaranteeNonEmpty && totalGoldValue === 0 && items.length === 0 && attempt < 7) {
      continue;
    }

    const parts: string[] = [];
    if (cp > 0) parts.push(`${cp.toLocaleString()} cp`);
    if (sp > 0) parts.push(`${sp.toLocaleString()} sp`);
    if (ep > 0) parts.push(`${ep.toLocaleString()} ep`);
    if (gp > 0) parts.push(`${gp.toLocaleString()} gp`);
    if (pp > 0) parts.push(`${pp.toLocaleString()} pp`);
    if (gemCount > 0) parts.push(`${gemCount} gems (${gemValueGp.toLocaleString()} gp)`);
    if (jewelryCount > 0) parts.push(`${jewelryCount} jewelry (${jewelryValueGp.toLocaleString()} gp)`);
    const breakdown =
      parts.length > 0 ? `Type ${code}: ${parts.join(' · ')}` : `Type ${code}: Empty roll`;

    return {
      code,
      cp,
      sp,
      ep,
      gp,
      pp,
      gemCount,
      gemValueGp,
      jewelryCount,
      jewelryValueGp,
      totalGoldValue,
      breakdown,
      items,
    };
  }

  return {
    code,
    cp: 0,
    sp: 0,
    ep: 0,
    gp: Math.max(100, Math.round(def.avgGp * 0.25)),
    pp: 0,
    gemCount: 0,
    gemValueGp: 0,
    jewelryCount: 0,
    jewelryValueGp: 0,
    totalGoldValue: Math.max(100, Math.round(def.avgGp * 0.25)),
    breakdown: `Type ${code}: ${Math.max(100, Math.round(def.avgGp * 0.25)).toLocaleString()} gp`,
    items: [],
  };
}
