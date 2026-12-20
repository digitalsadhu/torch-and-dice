import type {
  CampaignState,
  SpellId,
  TimeOfDay,
  TownState,
  WeatherId,
  WorldState,
} from '../../engine/types';
import { hashSeed } from '../../engine/rng';
import { rollTavernRecruits } from '../../engine/world';
import { getCalendarDate } from '../../core/calendar';
import {
  makeStandardTownBuildings,
  rollEmporiumStockFromPools,
  TownEconomyMeta,
} from '../../core/settlementHelpers';
import { SHIFTING_SANDS_EMPORIUM_POOLS } from './items';

export const SHIFTING_SANDS_MAGE_ARCHIVES: Record<string, { title: string; spells: SpellId[] }> = {
  mari: {
    title: 'Astral Star-Spire of Mari',
    spells: [
      'light',
      'shield',
      'magic-missile',
      'floating-disc',
      'detect-magic',
      'sleep',
      'web',
      'mirror-image',
      'knock',
      'fireball',
      'lightning-bolt',
      'invisibility',
    ],
  },
};

export const SHIFTING_SANDS_TOWN_ECONOMIES: Record<string, TownEconomyMeta> = {
  mari: {
    specialty: 'Grand Bazaar, Bronze & River Trade',
    badge: '-10% Supplies · +10% Relic Sales · Full Guild Services',
    desc: 'Ancient Mesopotamian river metropolis — all shops, temples, forges, and caravansaries are already open.',
    outfitterMult: 0.9,
    sellBonus: 0.1,
  },
};

export const SHIFTING_SANDS_QUEST_LEVELS: Record<string, number> = {};

export function buildShiftingSandsWorld(worldSeed: number): WorldState {
  const mariBuildings = makeStandardTownBuildings(
    'Ur-Nammu Alehouse',
    'Grand Bazaar Outfitter',
    'Temple of Shamash',
    2, // tavern (pre-built, veteran recruits!)
    2, // outfitter (pre-built guild bazaar!)
    3, // temple (grand solar ziggurat!)
    2, // watch (South Gate Watch)
    2, // apothecary (Incense & Alchemist)
    2, // emporium (Relic & Curio Tent)
    0, // carpenter (hidden: noConstruction metropolis)
    0, // mason (hidden: noConstruction metropolis)
    2, // blacksmith (Bronze Arms Forge)
    2, // bakery (Flatbread & Dates)
    [0, 0, 0, 0],
    { stables: 2, mageTower: 2, marketHall: 3, walls: 3 }
  );

  // Give Mari's pre-built institutions authentic Mesopotamian names
  mariBuildings.watch.name = 'South Gate Watch';
  mariBuildings.apothecary.name = 'Incense & Alchemist';
  mariBuildings.emporium.name = 'Relic & Curio Tent';
  mariBuildings.bank.name = 'Vault of Silver Scales';
  mariBuildings.blacksmith.name = 'Bronze Arms Forge';
  mariBuildings.bakery.name = 'Flatbread & Dates';
  mariBuildings.stables.name = 'Dockside Caravan Yard';
  mariBuildings.mage_tower.name = 'Astral Star-Spire';
  mariBuildings.market_hall.name = 'Grand Bazaar Exchange';
  mariBuildings.walls.name = 'Mari Mudbrick Walls';
  mariBuildings.house.name = 'Caravanserai Villa';
  mariBuildings.house.level = 1;
  mariBuildings.house.unlocked = true;
  mariBuildings.graveyard.name = 'Sun-Fallen Cairn';

  const mari: TownState = {
    id: 'mari',
    name: 'Mari',
    description:
      'A sprawling Bronze-Age river metropolis ringed by octagonal mudbrick ramparts, bustling bazaars, narrow cutthroat alleys, and the four-tiered Ziggurat of Shamash.',
    style: 'city',
    noConstruction: true,
    mapX: 0.42,
    mapY: 0.36,
    connectedTownIds: [],
    connectedDungeonIds: [],
    buildings: mariBuildings,
    tavernRecruits: rollTavernRecruits(hashSeed(worldSeed, 'recruits:mari:1'), 7, 2),
    emporiumStock: rollEmporiumStockFromPools(worldSeed, 'mari', SHIFTING_SANDS_EMPORIUM_POOLS),
    rumorsHeard: [],
    lastTaxDay: 1,
    houseStash: [],
    houseRoster: [],
  };

  return {
    seed: worldSeed,
    regionName: 'The Shifting Sands',
    day: 1,
    timeOfDay: 'day',
    weather: 'clear',
    currentLocation: { kind: 'town', townId: 'mari' },
    towns: {
      mari,
    },
    dungeons: {},
    quests: {},
    events: [],
    reputation: {
      crown: 10,
      merchants: 15,
      dawn_church: 10,
      arcane_collegium: 5,
      rangers: 10,
      sylvan_elves: 10,
    },
    flags: {},
    chronicle: [
      {
        id: 'chron_ss_start',
        day: 1,
        dateLabel: getCalendarDate(1).formattedDate,
        category: 'world',
        headline: 'Crossing the Great Bridge into Mari',
        body: 'Your company steps onto the sun-baked stone bridge spanning the Great River. Ahead rise the mudbrick ramparts, striped bazaar awnings, and golden ziggurat of Mari.',
      },
    ],
  };
}

export function getShiftingSandsStreetBarks(
  state: CampaignState,
  _town: TownState,
  tod: TimeOfDay,
  weather: WeatherId
): string[] {
  const barks: string[] = [];
  const cal = getCalendarDate(state.world.day);
  const leader = state.party.find((m) => m.alive && m.kind === 'hero');

  if (leader?.epithet) {
    barks.push(`Shamash light the road for ${leader.name} ${leader.epithet}!`);
  }
  if (cal.activeFestival) {
    barks.push(`${cal.activeFestival.icon} Oil lamps lit from the Bridge to Shamash’s stairs for ${cal.activeFestival.name}!`);
  }
  if (weather === 'heatwave') {
    barks.push('Blistering noon! Duck under the Grand Bazaar awnings!');
  } else if (weather === 'fog' || weather === 'eerie_mist') {
    barks.push('Hot dust-haze blowing in from the Sinhah Desert...');
  }

  if (tod === 'dawn') {
    barks.push('Fresh flatbread, river figs, and cooled cedar-water!');
    barks.push('Barge-crews unloading cedar logs at the Docks!');
  } else if (tod === 'day') {
    barks.push('Saffron! Lapis! Bronze daggers! Finest goods in Mari!');
    barks.push('Chants rising from the Temple of Shamash — clear skies ahead.');
    barks.push('Champions sparring in the Ur-Nammu Battle Hall today!');
    barks.push('Keep your silver tucked tight if you cut through the Kiln Warrens.');
  } else if (tod === 'dusk') {
    barks.push('Braziers going up! Barley beer & dice at the Ur-Nammu Alehouse!');
    barks.push('Watch your shadows in the east alleys once the sun drops.');
  } else {
    barks.push('Lanterns lit on the Bridge — stay out of the Kiln Warrens after dark!');
    barks.push('Quiet night on Sun-Wheel Plaza... someone’s moving on the rooftops.');
  }

  const unpaid = state.employerRep?.unpaidWergild ?? [];
  if (unpaid.length >= 3) {
    barks.push('Not a spear-bearer in Ur-Nammu Hall will march with that crew until wergild is paid!');
  } else if (unpaid.length >= 1) {
    barks.push(`Word reached the Docks about ${unpaid[0].name} — retainers are demanding hazard silver.`);
  } else if ((state.employerRep?.delvesSurvived ?? 0) >= 3) {
    barks.push('Good captain! Their torchbearers walk back across Mari’s bridge rich and whole!');
  }

  return barks;
}
