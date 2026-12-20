import type { WorldFactionId } from '../../engine/types';
import type { FactionDef } from '../../core/factionHelpers';

export const SHIFTING_SANDS_FACTION_ORDER: WorldFactionId[] = [
  'crown',
  'merchants',
  'dawn_church',
  'arcane_collegium',
  'rangers',
  'sylvan_elves',
];

export const SHIFTING_SANDS_FACTIONS: Record<WorldFactionId, FactionDef> = {
  crown: {
    id: 'crown',
    name: 'Emirate of the Sun-Throne',
    shortName: 'Sun-Throne',
    icon: '👑',
    motto: 'Oasis Governors, Caravan Magistrates & Dune Garrisons',
    perkSummary: '+10% / +20% / +30% Quest & Bounty GP payouts',
  },
  merchants: {
    id: 'merchants',
    name: 'Saffron Caravan Guild',
    shortName: 'Caravan Guild',
    icon: '⚖️',
    motto: 'Spice Factors, Oasis Bazaar Masters & Salt Traders',
    perkSummary: '-5%/-10%/-15% shop prices & +10%/+15%/+25% loot sell value',
  },
  dawn_church: {
    id: 'dawn_church',
    name: 'Keepers of the Solar Disc',
    shortName: 'Solar Disc',
    icon: '☀️',
    motto: 'Sun-Priests, Tomb-Purifiers & Relic Appraisers',
    perkSummary: '-20% / -35% / -50% Temple Blessings & Relic Identification',
  },
  arcane_collegium: {
    id: 'arcane_collegium',
    name: 'Astral Sand Cabal',
    shortName: 'Astral Cabal',
    icon: '🔮',
    motto: 'Star-Readers, Papyrus Scribes & Spire Magi',
    perkSummary: '-15% / -25% / -35% Spire Archive Spells & Scroll Scribing',
  },
  rangers: {
    id: 'rangers',
    name: 'Dune-Walker Scouts',
    shortName: 'Dune-Walkers',
    icon: '🧭',
    motto: 'Desert Pathfinders, Well-Finders & Canyon Trackers',
    perkSummary: '-5%/-10%/-15% Getting Lost chance & +1/+1/+2 Foraged Rations',
  },
  sylvan_elves: {
    id: 'sylvan_elves',
    name: 'Oasis Well-Wardens',
    shortName: 'Well-Wardens',
    icon: '🌴',
    motto: 'Keepers of Hidden Springs & Ancient Palm Groves',
    perkSummary: '-10% / -15% / -20% prices in allied Oasis settlements',
  },
};
