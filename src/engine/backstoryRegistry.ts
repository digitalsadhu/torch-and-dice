import type { HeroClass } from './types';

export type BackstoryPerkId =
  | 'undead_ward'
  | 'hireling_rally'
  | 'scribe_ink'
  | 'poison_ward'
  | 'forage_bonus'
  | 'watch_vigilance'
  | 'merchant_eye'
  | 'parley_charm'
  | 'stone_sense'
  | 'fast_learner'
  | 'camp_herbalist'
  | 'veteran_grit';

export interface BackstoryKeepsakeGrant {
  goldGp?: number;
  torches?: number;
  rations?: number;
  oilFlasks?: number;
  ironSpikes?: number;
  holyWaterVials?: number;
  healPotions?: number;
}

export interface BackstoryDef {
  id: string;
  title: string;
  icon: string;
  perkId: BackstoryPerkId;
  perkSummary: string;
  keepsakeSummary: string;
  keepsake: BackstoryKeepsakeGrant;
  /** False for earned-only origins like a promoted retainer. */
  selectable: boolean;
  preferredClasses: HeroClass[];
  bioTemplates: string[];
  banterLines: string[];
}

export type DelveBondKind =
  | 'banked_gp'
  | 'boss_slain'
  | 'delves_survived'
  | 'undead_slain'
  | 'spells_or_level'
  | 'level_reached'
  | 'floor_cleared'
  | 'gold_hauled';

export interface DelveBondDef {
  id: string;
  title: string;
  icon: string;
  description: string;
  kind: DelveBondKind;
  target: number;
  xpReward: number;
  preferredClasses: HeroClass[];
  banterPending: string;
  banterDone: string;
}

export interface StarterHeroBackstoryPreset {
  heroClass: HeroClass;
  name: string;
  backstoryId: string;
  bondId: string;
}

/**
 * Campaign-provided registry of PC Origins, Personal Ambitions, and optional starter presets.
 * Each campaign world pack supplies its own world-specific registry via `setCampaignBackstoryRegistry()`
 * so the core engine and UI never hardcode campaign-specific background IDs or lore.
 */
export interface BackstoryRegistry {
  id: string;
  backstories: Record<string, BackstoryDef>;
  bonds: Record<string, DelveBondDef>;
  /** Optional earned origin ID granted when a veteran hireling is promoted to Level 1 Hero. */
  promotedRetainerId?: string;
  /** Optional default starter party origins/ambitions for the New Campaign builder. */
  starterPresets?: StarterHeroBackstoryPreset[];
}

const FALLBACK_REGISTRY: BackstoryRegistry = {
  id: 'core_fallback',
  backstories: {
    wanderer: {
      id: 'wanderer',
      title: 'Frontier Wanderer',
      icon: '🧭',
      perkId: 'fast_learner',
      perkSummary: '+5% XP earned from delves & foes',
      keepsakeSummary: '+1 Torch & +10 GP',
      keepsake: { torches: 1, goldGp: 10 },
      selectable: true,
      preferredClasses: ['fighter', 'cleric', 'thief', 'magic-user', 'dwarf', 'elf', 'halfling'],
      bioTemplates: ['A seasoned traveler seeking fortune and survival along the frontier.'],
      banterLines: ['Another road, another dark doorway—keep your torch trimmed.'],
    },
  },
  bonds: {
    prove_mettle: {
      id: 'prove_mettle',
      title: 'Prove Your Mettle',
      icon: '🔥',
      description: 'Survive 5 dungeon delves and return alive (+300 XP).',
      kind: 'delves_survived',
      target: 5,
      xpReward: 300,
      preferredClasses: ['fighter', 'cleric', 'thief', 'magic-user', 'dwarf', 'elf', 'halfling'],
      banterPending: 'Five delves under the earth and back—then I will have earned my place.',
      banterDone: 'Five delves survived and still standing!',
    },
  },
};

let activeRegistry: BackstoryRegistry = FALLBACK_REGISTRY;

/** Registers the active campaign's world-specific backstory & ambition registry. */
export function setCampaignBackstoryRegistry(registry: BackstoryRegistry): void {
  activeRegistry = registry;
}

/** Returns the active campaign's backstory & ambition registry. */
export function getActiveBackstoryRegistry(): BackstoryRegistry {
  return activeRegistry;
}

export function getSelectableBackstories(
  registry: BackstoryRegistry = activeRegistry
): BackstoryDef[] {
  return Object.values(registry.backstories).filter((b) => b.selectable);
}

export function getAllDelveBonds(registry: BackstoryRegistry = activeRegistry): DelveBondDef[] {
  return Object.values(registry.bonds);
}

export function getBackstoryDef(
  id?: string,
  registry: BackstoryRegistry = activeRegistry
): BackstoryDef | null {
  if (!id) return null;
  return registry.backstories[id] ?? null;
}

export function getDelveBondDef(
  id?: string,
  registry: BackstoryRegistry = activeRegistry
): DelveBondDef | null {
  if (!id) return null;
  return registry.bonds[id] ?? null;
}

export function getPromotedRetainerBackstory(
  registry: BackstoryRegistry = activeRegistry
): BackstoryDef | null {
  if (!registry.promotedRetainerId) return null;
  return registry.backstories[registry.promotedRetainerId] ?? null;
}

export function pickDefaultBackstoryForClass(
  heroClass: HeroClass,
  seedVal: number,
  excludeIds: string[] = [],
  registry: BackstoryRegistry = activeRegistry
): BackstoryDef {
  const selectable = getSelectableBackstories(registry);
  const preferred = selectable.filter(
    (b) => b.preferredClasses.includes(heroClass) && !excludeIds.includes(b.id)
  );
  const pool =
    preferred.length > 0
      ? preferred
      : selectable.filter((b) => !excludeIds.includes(b.id));
  const finalPool = pool.length > 0 ? pool : selectable;
  const idx = Math.abs(seedVal) % finalPool.length;
  return finalPool[idx];
}

export function pickDefaultBondForClass(
  heroClass: HeroClass,
  seedVal: number,
  excludeIds: string[] = [],
  registry: BackstoryRegistry = activeRegistry
): DelveBondDef {
  const allBonds = getAllDelveBonds(registry);
  const preferred = allBonds.filter(
    (b) => b.preferredClasses.includes(heroClass) && !excludeIds.includes(b.id)
  );
  const pool =
    preferred.length > 0 ? preferred : allBonds.filter((b) => !excludeIds.includes(b.id));
  const finalPool = pool.length > 0 ? pool : allBonds;
  const idx = Math.abs(seedVal) % finalPool.length;
  return finalPool[idx];
}

export function rollBioForBackstory(
  backstoryId: string,
  seedVal: number,
  registry: BackstoryRegistry = activeRegistry
): string {
  const def = registry.backstories[backstoryId];
  if (!def || def.bioTemplates.length === 0) {
    return 'A hardy adventurer seeking fortune and survival along the frontier.';
  }
  const idx = Math.abs(seedVal) % def.bioTemplates.length;
  return def.bioTemplates[idx];
}
