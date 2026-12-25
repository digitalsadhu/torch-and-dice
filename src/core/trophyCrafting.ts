import type { MonsterKind } from '../engine/types';

export interface TrophyDropRule {
  trophyId: string;
  chance: number; // 0..1
}

export interface TrophyRecipe {
  id: string;
  station: 'apothecary' | 'blacksmith';
  minLevel: number;
  icon: string;
  title: string;
  desc: string;
  trophyId: string;
  trophyLabel: string;
  trophyCount: number;
  baseGp: number;
  resultItemId: string;
}

export const TROPHY_DROP_RULES: Partial<Record<MonsterKind, TrophyDropRule>> = {
  giant_spider: { trophyId: 'trophy_venom_gland', chance: 0.4 },
  sand_spider: { trophyId: 'trophy_venom_gland', chance: 0.45 },
  tarantella: { trophyId: 'trophy_venom_gland', chance: 0.55 },
  spitting_cobra: { trophyId: 'trophy_venom_gland', chance: 0.45 },
  killer_bee: { trophyId: 'trophy_venom_gland', chance: 0.35 },
  troll: { trophyId: 'trophy_troll_blood', chance: 1.0 },
  thoul: { trophyId: 'trophy_troll_blood', chance: 0.7 },
  basilisk: { trophyId: 'trophy_basilisk_eye', chance: 1.0 },
  medusa: { trophyId: 'trophy_basilisk_eye', chance: 1.0 },
  red_dragon: { trophyId: 'trophy_dragon_scale', chance: 1.0 },
  adult_red_dragon: { trophyId: 'trophy_dragon_scale', chance: 1.0 },
  green_dragon: { trophyId: 'trophy_dragon_scale', chance: 1.0 },
  black_dragon: { trophyId: 'trophy_dragon_scale', chance: 1.0 },
  gargoyle: { trophyId: 'trophy_gargoyle_horn', chance: 0.6 },
  minotaur: { trophyId: 'trophy_gargoyle_horn', chance: 0.75 },
  owlbear: { trophyId: 'trophy_gargoyle_horn', chance: 0.55 },
  wight: { trophyId: 'trophy_wight_essence', chance: 0.55 },
  mummy: { trophyId: 'trophy_wight_essence', chance: 0.85 },
  banshee: { trophyId: 'trophy_wight_essence', chance: 0.9 },
};

export const TROPHY_RECIPES: TrophyRecipe[] = [
  // --- Apothecary Monster-Trophy Alchemy ---
  {
    id: 'brew_venom_draught',
    station: 'apothecary',
    minLevel: 1,
    icon: '🧪',
    title: 'Spider-Silk Draught of Haste',
    desc: 'Quaff in battle for +2 ATK, +2 AC & quickened reflexes for 6 rounds.',
    trophyId: 'trophy_venom_gland',
    trophyLabel: 'Venom Gland Trophy',
    trophyCount: 1,
    baseGp: 40,
    resultItemId: 'crafted_venom_draught',
  },
  {
    id: 'brew_trollsalve',
    station: 'apothecary',
    minLevel: 1,
    icon: '🩸',
    title: 'Troll-Blood Regeneration Salve',
    desc: 'Restores FULL HP and purges Poison, Disease & Paralysis instantly.',
    trophyId: 'trophy_troll_blood',
    trophyLabel: 'Vial of Troll Blood',
    trophyCount: 1,
    baseGp: 55,
    resultItemId: 'crafted_trollsalve',
  },
  {
    id: 'brew_wight_mist',
    station: 'apothecary',
    minLevel: 1,
    icon: '👻',
    title: 'Wight-Mist Draught of Invisibility',
    desc: 'Veils the drinker in cold shadow until they strike or cast a spell.',
    trophyId: 'trophy_wight_essence',
    trophyLabel: 'Cold Wight Essence',
    trophyCount: 1,
    baseGp: 65,
    resultItemId: 'crafted_wight_mist',
  },
  {
    id: 'brew_stoneward',
    station: 'apothecary',
    minLevel: 1,
    icon: '👁️',
    title: 'Basilisk Stone-to-Flesh Elixir',
    desc: 'Reverses Basilisk/Medusa petrification and restores full vitality.',
    trophyId: 'trophy_basilisk_eye',
    trophyLabel: 'Petrified Basilisk Eye',
    trophyCount: 1,
    baseGp: 70,
    resultItemId: 'crafted_stoneward_elixir',
  },
  // --- Blacksmith Monster-Hide & Trophy Forging ---
  {
    id: 'forge_venom_dagger',
    station: 'blacksmith',
    minLevel: 1,
    icon: '🗡️',
    title: 'Venomfang Stiletto +1 (Silent)',
    desc: 'Wicked thief-blade etched with monster venom (+1 ATK/DMG, Silent Step).',
    trophyId: 'trophy_venom_gland',
    trophyLabel: 'Venom Gland Trophy',
    trophyCount: 1,
    baseGp: 95,
    resultItemId: 'crafted_venom_dagger_1',
  },
  {
    id: 'forge_gargoyle_hammer',
    station: 'blacksmith',
    minLevel: 1,
    icon: '🔨',
    title: 'Horn-Crusher Warhammer +1 (Silvered)',
    desc: 'Monster-horn & silver warhammer (+1 ATK/DMG, pierces undead/lycanthropes).',
    trophyId: 'trophy_gargoyle_horn',
    trophyLabel: 'Stone-Carved Monster Horn',
    trophyCount: 1,
    baseGp: 135,
    resultItemId: 'crafted_gargoyle_hammer_1',
  },
  {
    id: 'forge_wight_bane',
    station: 'blacksmith',
    minLevel: 2,
    icon: '⚔️',
    title: 'Wight-Bane Runeblade +2 (Silvered)',
    desc: 'Masterwork silvered longsword tempered in wight-frost (+2 ATK/DMG).',
    trophyId: 'trophy_wight_essence',
    trophyLabel: 'Cold Wight Essence',
    trophyCount: 1,
    baseGp: 220,
    resultItemId: 'crafted_wight_bane_2',
  },
  {
    id: 'forge_dragonscale_shield',
    station: 'blacksmith',
    minLevel: 2,
    icon: '🛡️',
    title: 'Wyrmscale Heater Shield +2',
    desc: 'Dragon-scale kite shield granting +3 AC total (Shield +2) & shatter-ward.',
    trophyId: 'trophy_dragon_scale',
    trophyLabel: 'Wyrmscale Plate Trophy',
    trophyCount: 1,
    baseGp: 240,
    resultItemId: 'crafted_dragonscale_shield_2',
  },
  {
    id: 'forge_dragonscale_plate',
    station: 'blacksmith',
    minLevel: 3,
    icon: '🐉',
    title: 'Forged Wyrmscale Plate +2 (Venomward)',
    desc: 'Legendary dragonscale plate mail (+2 AC & Venomward protection).',
    trophyId: 'trophy_dragon_scale',
    trophyLabel: 'Wyrmscale Plate Trophy',
    trophyCount: 1,
    baseGp: 380,
    resultItemId: 'crafted_dragonscale_plate_2',
  },
];
