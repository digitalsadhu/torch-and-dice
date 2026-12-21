import type { CampaignPack } from '../../engine/campaignPack';
import {
  SHIFTING_SANDS_BACKSTORY_REGISTRY,
  SHIFTING_SANDS_NAMED_ADVENTURERS,
} from './backstories';
import { SHIFTING_SANDS_FACTION_ORDER, SHIFTING_SANDS_FACTIONS } from './factions';
import {
  SHIFTING_SANDS_BOSS_SPELLBOOKS,
  SHIFTING_SANDS_EMPORIUM_POOLS,
  SHIFTING_SANDS_ITEMS,
} from './items';
import { SHIFTING_SANDS_NPCS } from './npcs';
import { SHIFTING_SANDS_OVERWORLD } from './overworld';
import { SHIFTING_SANDS_TOWN_MAPS } from './townMaps';
import {
  buildShiftingSandsWorld,
  getShiftingSandsStreetBarks,
  SHIFTING_SANDS_MAGE_ARCHIVES,
  SHIFTING_SANDS_QUEST_LEVELS,
  SHIFTING_SANDS_TOWN_ECONOMIES,
} from './world';

export const SHIFTING_SANDS_CAMPAIGN: CampaignPack = {
  id: 'shifting_sands',
  title: 'The Shifting Sands',
  subtitle: 'Bronze-Age Desert Sandbox · The Great River City of Mari',
  badge: 'CUSTOM CAMPAIGN',
  icon: '🏜️',
  description:
    'A Conan & Mesopotamian desert campaign anchored by the sprawling river metropolis of Mari — its Grand Bazaar, Temple of Shamash, Ur-Nammu Battle Hall, Palace Lagoon, Docks, and treacherous mudbrick alleys.',
  hidden: true,
  saveNamespace: 'shifting_sands',
  startingTownId: 'mari',
  defaultPartySpecs: [
    { heroClass: 'fighter', name: 'Kamil', backstoryId: 'ss_caravan_guard', bondId: 'ss_bond_slay_jackal' },
    { heroClass: 'cleric', name: 'Nadia', backstoryId: 'ss_sun_acolyte', bondId: 'ss_bond_purge_dead' },
    { heroClass: 'thief', name: 'Zayd', backstoryId: 'ss_dune_scout', bondId: 'ss_bond_saffron_fortune' },
    { heroClass: 'magic-user', name: 'Samira', backstoryId: 'ss_star_scribe', bondId: 'ss_bond_astral_mastery' },
  ],
  starterHirelingName: 'Bilal',
  overworld: SHIFTING_SANDS_OVERWORLD,
  townMaps: SHIFTING_SANDS_TOWN_MAPS,
  npcs: SHIFTING_SANDS_NPCS,
  items: SHIFTING_SANDS_ITEMS,
  bossSpellbookDrops: SHIFTING_SANDS_BOSS_SPELLBOOKS,
  emporiumTierPools: SHIFTING_SANDS_EMPORIUM_POOLS,
  bosses: {},
  blueprints: {},
  wanderingTables: {},
  roomNarrations: {},
  treasureMaps: [],
  namedAdventurers: SHIFTING_SANDS_NAMED_ADVENTURERS,
  factionOrder: SHIFTING_SANDS_FACTION_ORDER,
  factions: SHIFTING_SANDS_FACTIONS,
  townEconomies: SHIFTING_SANDS_TOWN_ECONOMIES,
  mageArchives: SHIFTING_SANDS_MAGE_ARCHIVES,
  questRecommendedLevels: SHIFTING_SANDS_QUEST_LEVELS,
  backstoryRegistry: SHIFTING_SANDS_BACKSTORY_REGISTRY,
  buildWorld: buildShiftingSandsWorld,
  getStreetBarks: getShiftingSandsStreetBarks,
};
