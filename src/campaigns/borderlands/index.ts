import type { CampaignPack } from '../../engine/campaignPack';
import { BORDERLANDS_BACKSTORY_REGISTRY } from './backstories';
import { FLOOR_BLUEPRINTS } from './blueprints';
import { NAMED_BOSSES } from './bosses';
import { WORLD_FACTION_ORDER, WORLD_FACTIONS } from './factions';
import { BOSS_SPELLBOOK_DROPS, EMPORIUM_TIER_POOLS, NAMED_ITEMS } from './items';
import { tickOverworldRoamers } from './livingWorld';
import { NAMED_BORDERLAND_ADVENTURERS } from './namedAdventurers';
import { NPCS } from './npcs';
import {
  DUNGEON_HEXES,
  OVERWORLD_GRID,
  OVERWORLD_HEIGHT,
  OVERWORLD_POIS,
  OVERWORLD_WIDTH,
  STARTER_REVEALED_DUNGEONS,
  TOWN_HEXES,
} from './overworldMap';
import { getTownStreetBarks } from './townLife';
import { TOWN_MAPS } from './townMaps';
import { OVERWORLD_TREASURE_MAPS } from './treasureMaps';
import { BLUEPRINT_WANDERING_TABLES } from './wanderingTables';
import {
  buildBorderlandsWorld,
  QUEST_RECOMMENDED_LEVELS,
  REGIONAL_MAGE_ARCHIVES,
  TOWN_ECONOMY_META,
} from './worldPack';

export const BORDERLANDS_CAMPAIGN: CampaignPack = {
  id: 'borderlands',
  title: 'The Oakhaven Borderlands',
  subtitle: 'Classic B/X Frontier Sandbox · 8 Towns, 16+ Modules & Barrowmaze Megadungeon',
  badge: 'FLAGSHIP CAMPAIGN',
  icon: '🏰',
  description:
    'The complete frontier sandbox from Oakhaven to Specularum, packed with classic dungeon crawls, coastal sea voyages, and regional factions.',
  saveNamespace: '',
  startingTownId: 'oakhaven',
  defaultPartySpecs: [
    { heroClass: 'fighter', name: 'Garen' },
    { heroClass: 'cleric', name: 'Elara' },
    { heroClass: 'thief', name: 'Fen' },
    { heroClass: 'magic-user', name: 'Aldric' },
  ],
  starterHirelingName: 'Tom',
  overworld: {
    width: OVERWORLD_WIDTH,
    height: OVERWORLD_HEIGHT,
    grid: OVERWORLD_GRID,
    townHexes: TOWN_HEXES,
    dungeonHexes: DUNGEON_HEXES,
    starterRevealedDungeons: STARTER_REVEALED_DUNGEONS,
    pois: OVERWORLD_POIS,
    initialRoadHexes: [
      [6, 8],
      [7, 8],
      [8, 7],
      [9, 7],
      [10, 7],
      [11, 7],
      [12, 7],
    ],
    caravanCargoLabels: [
      'Karameikan Silk & Wine',
      'Dwarven Iron Ingots',
      'Apothecary Herb Crates',
      'Minted Borderland Coinage',
      'Elven Silverleaf Timber',
    ],
  },
  townMaps: TOWN_MAPS,
  npcs: NPCS,
  items: NAMED_ITEMS,
  bossSpellbookDrops: BOSS_SPELLBOOK_DROPS,
  emporiumTierPools: EMPORIUM_TIER_POOLS,
  bosses: NAMED_BOSSES,
  blueprints: FLOOR_BLUEPRINTS,
  wanderingTables: BLUEPRINT_WANDERING_TABLES,
  roomNarrations: {},
  treasureMaps: OVERWORLD_TREASURE_MAPS,
  namedAdventurers: NAMED_BORDERLAND_ADVENTURERS,
  factionOrder: WORLD_FACTION_ORDER,
  factions: WORLD_FACTIONS,
  townEconomies: TOWN_ECONOMY_META,
  mageArchives: REGIONAL_MAGE_ARCHIVES,
  questRecommendedLevels: QUEST_RECOMMENDED_LEVELS,
  backstoryRegistry: BORDERLANDS_BACKSTORY_REGISTRY,
  buildWorld: buildBorderlandsWorld,
  getStreetBarks: getTownStreetBarks,
  tickRoamers: tickOverworldRoamers,
};
