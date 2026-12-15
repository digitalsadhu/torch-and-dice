import { InventoryItem, ItemTrait } from '../engine/types';
import { makeId } from '../engine/bxRules';

export interface NamedItemTemplate {
  templateId: string;
  category: InventoryItem['category'];
  baseTemplateId: string; // e.g., weapon/armor id in WEAPONS/ARMORS
  name: string;
  unidentifiedName?: string;
  identifiedByDefault?: boolean;
  magicBonus?: number;
  trait?: ItemTrait;
  cursed?: boolean;
  weightCn: number;
  valueGp: number;
  questId?: string;
}

export const NAMED_ITEMS: Record<string, NamedItemTemplate> = {
  sunblade_1: {
    templateId: 'sunblade_1',
    category: 'weapon',
    baseTemplateId: 'longsword',
    name: 'Sunblade +1 (Silvered Longsword)',
    unidentifiedName: 'Runed Longsword',
    magicBonus: 1,
    trait: 'silvered',
    weightCn: 50,
    valueGp: 2500,
  },
  shadowfang_1: {
    templateId: 'shadowfang_1',
    category: 'weapon',
    baseTemplateId: 'shortsword',
    name: 'Shadowfang +1 (Silent Shortsword)',
    unidentifiedName: 'Obsidian Shortsword',
    magicBonus: 1,
    trait: 'silent_step',
    weightCn: 25,
    valueGp: 2200,
  },
  dwarven_hammer_1: {
    templateId: 'dwarven_hammer_1',
    category: 'weapon',
    baseTemplateId: 'warhammer',
    name: 'Ironford Hammer +1 (Silvered)',
    unidentifiedName: 'Runed Warhammer',
    magicBonus: 1,
    trait: 'silvered',
    weightCn: 30,
    valueGp: 2400,
  },
  elven_bow_1: {
    templateId: 'elven_bow_1',
    category: 'weapon',
    baseTemplateId: 'shortbow',
    name: 'Silverleaf Shortbow +1',
    unidentifiedName: 'Pale Yew Shortbow',
    magicBonus: 1,
    weightCn: 25,
    valueGp: 2600,
  },
  ring_prot_1: {
    templateId: 'ring_prot_1',
    category: 'ring',
    baseTemplateId: 'ring_prot_1',
    name: 'Ring of Protection +1',
    unidentifiedName: 'Carved Silver Ring',
    magicBonus: 1,
    weightCn: 2,
    valueGp: 3500,
  },
  oakhaven_shield_1: {
    templateId: 'oakhaven_shield_1',
    category: 'shield',
    baseTemplateId: 'shield_1',
    name: 'Crest of Oakhaven +1 (Shield)',
    unidentifiedName: 'Gilded Iron Shield',
    magicBonus: 1,
    weightCn: 50,
    valueGp: 2200,
  },
  chain_mail_1: {
    templateId: 'chain_mail_1',
    category: 'armor',
    baseTemplateId: 'chain',
    name: 'Elven Chain +1 (Venomward)',
    unidentifiedName: 'Fine Silvered Chain',
    magicBonus: 1,
    trait: 'venomward',
    weightCn: 180,
    valueGp: 4000,
  },
  amulet_of_dawn: {
    templateId: 'amulet_of_dawn',
    category: 'relic',
    baseTemplateId: 'amulet_of_dawn',
    name: 'Amulet of the Dawn',
    identifiedByDefault: true,
    weightCn: 5,
    valueGp: 3000,
    questId: 'quest_amulet_of_dawn',
  },
  // Tier 2 Emporium / Deep Vault Magic Items
  frostbrand_2: {
    templateId: 'frostbrand_2',
    category: 'weapon',
    baseTemplateId: 'shortsword',
    name: 'Frostbrand +2 (Shortsword)',
    unidentifiedName: 'Rime-Etched Shortsword',
    magicBonus: 2,
    weightCn: 25,
    valueGp: 4600,
  },
  aegis_shield_2: {
    templateId: 'aegis_shield_2',
    category: 'shield',
    baseTemplateId: 'shield_1',
    name: 'Aegis Buckler +2 (Shield)',
    unidentifiedName: 'Radiant Steel Shield',
    magicBonus: 2,
    weightCn: 50,
    valueGp: 4400,
  },
  // Tier 3 Emporium / Legendary Artifact Magic Items
  dawnbreaker_2: {
    templateId: 'dawnbreaker_2',
    category: 'weapon',
    baseTemplateId: 'longsword',
    name: 'Dawnbreaker +2 (Silvered)',
    unidentifiedName: 'Sunforged Greatsword',
    magicBonus: 2,
    trait: 'silvered',
    weightCn: 50,
    valueGp: 6800,
  },
  runehammer_2: {
    templateId: 'runehammer_2',
    category: 'weapon',
    baseTemplateId: 'warhammer',
    name: 'Runehammer +2 (Warhammer)',
    unidentifiedName: 'Gilded Runed Warhammer',
    magicBonus: 2,
    weightCn: 30,
    valueGp: 6600,
  },
  starbow_2: {
    templateId: 'starbow_2',
    category: 'weapon',
    baseTemplateId: 'shortbow',
    name: 'Starbow +2 (Shortbow)',
    unidentifiedName: 'Starlight Yew Bow',
    magicBonus: 2,
    weightCn: 25,
    valueGp: 7000,
  },
  ring_prot_2: {
    templateId: 'ring_prot_2',
    category: 'ring',
    baseTemplateId: 'ring_prot_1',
    name: 'Ring of Protection +2',
    unidentifiedName: 'Platinum Signet Ring',
    magicBonus: 2,
    weightCn: 2,
    valueGp: 7500,
  },
  dragonscale_plate_2: {
    templateId: 'dragonscale_plate_2',
    category: 'armor',
    baseTemplateId: 'plate',
    name: 'Dragonscale Plate +2 (Venomward)',
    unidentifiedName: 'Iridescent Plate Mail',
    magicBonus: 2,
    trait: 'venomward',
    weightCn: 400,
    valueGp: 8500,
  },
  // OSR Situational Utility Relics, Cursed Gear & Heavy Treasure Dilemmas
  lantern_revealing: {
    templateId: 'lantern_revealing',
    category: 'trinket',
    baseTemplateId: 'lantern_revealing',
    name: 'Lantern of Revealing (True Sight)',
    unidentifiedName: 'Hooded Brass Relic Lantern',
    magicBonus: 0,
    trait: 'revealing',
    weightCn: 20,
    valueGp: 3200,
  },
  boots_of_silence: {
    templateId: 'boots_of_silence',
    category: 'trinket',
    baseTemplateId: 'boots_of_silence',
    name: 'Boots of Elvenkind (Silent Step +1 AC)',
    unidentifiedName: 'Soft Grey Leather Boots',
    magicBonus: 1,
    trait: 'silent_step',
    weightCn: 10,
    valueGp: 2800,
  },
  bloodthirst_blade_2: {
    templateId: 'bloodthirst_blade_2',
    category: 'weapon',
    baseTemplateId: 'longsword',
    name: 'Bloodthirst Blade +2 [CURSED]',
    unidentifiedName: 'Crimson Runed Longsword',
    magicBonus: 2,
    cursed: true,
    weightCn: 50,
    valueGp: 3000,
  },
  golden_sun_idol: {
    templateId: 'golden_sun_idol',
    category: 'relic',
    baseTemplateId: 'golden_sun_idol',
    name: 'Golden Sun Idol (Heavy Treasure)',
    identifiedByDefault: true,
    trait: 'heavy_idol',
    weightCn: 420,
    valueGp: 1250,
  },
  jeweled_barrow_crown: {
    templateId: 'jeweled_barrow_crown',
    category: 'relic',
    baseTemplateId: 'jeweled_barrow_crown',
    name: 'Jeweled Barrow Crown (Heavy Treasure)',
    identifiedByDefault: true,
    trait: 'heavy_idol',
    weightCn: 340,
    valueGp: 1050,
  },
};

/** Curated pools for Arcane Emporium stock: 1 random unique curio per town per Emporium level (Lv 1 < Lv 2 < Lv 3). */
export const EMPORIUM_TIER_POOLS: Record<1 | 2 | 3, string[]> = {
  1: ['sunblade_1', 'shadowfang_1', 'dwarven_hammer_1', 'elven_bow_1', 'boots_of_silence'],
  2: ['lantern_revealing', 'ring_prot_1', 'chain_mail_1', 'frostbrand_2', 'aegis_shield_2'],
  3: ['dawnbreaker_2', 'runehammer_2', 'starbow_2', 'ring_prot_2', 'dragonscale_plate_2'],
};

export function instantiateNamedItem(id: string): InventoryItem | undefined {
  const tpl = NAMED_ITEMS[id];
  if (!tpl) return undefined;
  return {
    id: makeId('item'),
    category: tpl.category,
    templateId: tpl.baseTemplateId,
    name: tpl.name,
    unidentifiedName: tpl.unidentifiedName,
    identified: Boolean(tpl.identifiedByDefault),
    magicBonus: tpl.magicBonus,
    trait: tpl.trait,
    cursed: tpl.cursed,
    weightCn: tpl.weightCn,
    valueGp: tpl.valueGp,
    questId: tpl.questId,
  };
}
