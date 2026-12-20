import type { WorldFactionId } from '../engine/types';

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

export function formatActiveFactionPerkText(
  factions: Record<WorldFactionId, FactionDef>,
  id: WorldFactionId,
  score: number
): string {
  if (score < 0) return 'Penalty active — mend standing via quests or deeds';
  if (score < 25) return `Reach 25 (Known) to unlock: ${factions[id]?.perkSummary ?? ''}`;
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
      return `Active: -${pct}% trade prices in allied settlements`;
    }
  }
}
