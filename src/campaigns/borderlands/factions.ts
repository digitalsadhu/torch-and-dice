import type { WorldFactionId } from '../../engine/types';

export interface FactionDef {
  id: WorldFactionId;
  name: string;
  shortName: string;
  icon: string;
  motto: string;
  perkSummary: string;
}

export interface FactionStanding {
  tier: 'Suspicious' | 'Stranger' | 'Known' | 'Respected' | 'Champion';
  color: string;
  nextThreshold: number | null;
}

export const WORLD_FACTION_ORDER: WorldFactionId[] = [
  'crown',
  'merchants',
  'dawn_church',
  'arcane_collegium',
  'rangers',
  'sylvan_elves',
];

export const WORLD_FACTIONS: Record<WorldFactionId, FactionDef> = {
  crown: {
    id: 'crown',
    name: 'Grand Duchy Crown',
    shortName: 'Crown',
    icon: '👑',
    motto: 'Duke Stefan’s Court, Keep Castellans & Borderland Wardens',
    perkSummary: '+10% / +20% / +30% Quest & Bounty GP payouts',
  },
  merchants: {
    id: 'merchants',
    name: 'Borderland Merchants’ Guild',
    shortName: 'Merchants',
    icon: '⚖️',
    motto: 'Specularum Trade Houses, Caravan Masters & Outfitters',
    perkSummary: '-5%/-10%/-15% shop prices & +10%/+15%/+25% loot sell value',
  },
  dawn_church: {
    id: 'dawn_church',
    name: 'Church of the Dawn',
    shortName: 'Dawn Church',
    icon: '☀️',
    motto: 'Chapel Clerics, Reliquary Sages & Undead-Hunters',
    perkSummary: '-20% / -35% / -50% Chapel Blessings & Relic Identification',
  },
  arcane_collegium: {
    id: 'arcane_collegium',
    name: 'Arcane Collegium',
    shortName: 'Collegium',
    icon: '🔮',
    motto: 'Mage’s Towers, Planar Scribes & Library Keepers',
    perkSummary: '-15% / -25% / -35% Mage’s Tower Archive Spells & Scroll Scribing',
  },
  rangers: {
    id: 'rangers',
    name: 'Frontier Rangers’ Lodge',
    shortName: 'Rangers',
    icon: '🧭',
    motto: 'Border Pathfinders, Monster Trackers & River Scouts',
    perkSummary: '-5%/-10%/-15% Getting Lost chance & +1/+1/+2 Foraged Rations',
  },
  sylvan_elves: {
    id: 'sylvan_elves',
    name: 'Sylvan Kin of Kota-Hutan',
    shortName: 'Sylvan Kin',
    icon: '🌿',
    motto: 'Elven Tree-Wardens, Woodland Singers & Ancient Guardians',
    perkSummary: '-10% / -15% / -20% prices in Kota-Hutan & Oakhaven',
  },
};

export function getFactionStanding(score: number): FactionStanding {
  if (score < 0) return { tier: 'Suspicious', color: '#ff7a7a', nextThreshold: 0 };
  if (score < 25) return { tier: 'Stranger', color: '#9cb0c9', nextThreshold: 25 };
  if (score < 50) return { tier: 'Known', color: '#7ce2ff', nextThreshold: 50 };
  if (score < 85) return { tier: 'Respected', color: '#ffd859', nextThreshold: 85 };
  return { tier: 'Champion', color: '#7cf59b', nextThreshold: null };
}

export function getCrownRewardMultiplier(score: number): number {
  if (score >= 85) return 1.3;
  if (score >= 50) return 1.2;
  if (score >= 25) return 1.1;
  if (score < 0) return 0.9;
  return 1.0;
}

export function getMerchantBuyMultiplier(score: number): number {
  if (score >= 85) return 0.85;
  if (score >= 50) return 0.9;
  if (score >= 25) return 0.95;
  if (score < 0) return 1.1;
  return 1.0;
}

export function getMerchantSellBonus(score: number): number {
  if (score >= 85) return 0.25;
  if (score >= 50) return 0.15;
  if (score >= 25) return 0.1;
  return 0;
}

export function getChurchDiscountMultiplier(score: number): number {
  if (score >= 85) return 0.5;
  if (score >= 50) return 0.65;
  if (score >= 25) return 0.8;
  return 1.0;
}

export function getArcaneDiscountMultiplier(score: number): number {
  if (score >= 85) return 0.65;
  if (score >= 50) return 0.75;
  if (score >= 25) return 0.85;
  return 1.0;
}

export function getRangerLostReduction(score: number): number {
  if (score >= 85) return 0.15;
  if (score >= 50) return 0.1;
  if (score >= 25) return 0.05;
  return 0;
}

export function getRangerForageBonus(score: number): number {
  if (score >= 85) return 2;
  if (score >= 25) return 1;
  return 0;
}

export function getSylvanTownMultiplier(score: number, townId?: string): number {
  if (townId !== 'kota_hutan' && townId !== 'oakhaven') return 1.0;
  if (score >= 85) return 0.8;
  if (score >= 50) return 0.85;
  if (score >= 25) return 0.9;
  return 1.0;
}

export function getActiveFactionPerkText(id: WorldFactionId, score: number): string {
  if (score < 0) return 'Penalty active — mend standing via quests or deeds';
  if (score < 25) return `Reach 25 (Known) to unlock: ${WORLD_FACTIONS[id].perkSummary}`;
  switch (id) {
    case 'crown': {
      const pct = Math.round((getCrownRewardMultiplier(score) - 1) * 100);
      return `Active: +${pct}% Quest & Bounty GP payouts`;
    }
    case 'merchants': {
      const buyPct = Math.round((1 - getMerchantBuyMultiplier(score)) * 100);
      const sellPct = Math.round(getMerchantSellBonus(score) * 100);
      return `Active: -${buyPct}% shop prices & +${sellPct}% item sell value`;
    }
    case 'dawn_church': {
      const pct = Math.round((1 - getChurchDiscountMultiplier(score)) * 100);
      return `Active: -${pct}% Chapel Blessings & Relic Identification`;
    }
    case 'arcane_collegium': {
      const pct = Math.round((1 - getArcaneDiscountMultiplier(score)) * 100);
      return `Active: -${pct}% Mage’s Tower Archive Spells & Scroll Scribing`;
    }
    case 'rangers': {
      const lostPct = Math.round(getRangerLostReduction(score) * 100);
      const forage = getRangerForageBonus(score);
      return `Active: -${lostPct}% Getting Lost chance & +${forage} Foraged Rations`;
    }
    case 'sylvan_elves': {
      const pct = Math.round((1 - getSylvanTownMultiplier(score, 'kota_hutan')) * 100);
      return `Active: -${pct}% trade prices in Kota-Hutan & Oakhaven`;
    }
  }
}
