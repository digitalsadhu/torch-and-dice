import {
  TownBuildingPlot,
  TownMapLayout,
  TownState,
  TownStreetNpc,
  TownTileKind,
} from '../engine/types';

function parseTownGrid(rows: string[]): TownTileKind[][] {
  const mapChar = (ch: string): TownTileKind => {
    switch (ch) {
      case ',':
        return 'cobble';
      case ':':
        return 'dirt_road';
      case '=':
        return 'planks';
      case '~':
        return 'water';
      case 'T':
        return 'tree';
      case 'f':
        return 'fence';
      case '#':
        return 'wall_stone';
      case 'g':
        return 'garden';
      case 'B':
        return 'bridge';
      case '.':
      default:
        return 'grass';
    }
  };
  return rows.map((row) => Array.from(row).map(mapChar));
}

// ============================================================================
// 1. OAKHAVEN — Flagship Growable Borderland Settlement (34x25)
// Starts as a humble wooden village; expands with Blacksmith, Bakery & 4 Residential Cottages!
// ============================================================================
const OAKHAVEN_GRID = parseTownGrid([
  'TTffffffffff::::ffffffffffffffffffffTT', // y=0  North border (Gate gap x=12..15; upgrades to stone!)
  'f.....::::::::::::::.................f', // y=1  North Gate landing
  'f....................................f', // y=2  North row (Tavern, Watch, Bank, Temple, Blacksmith, Stables)
  'f....................................f', // y=3
  'f....................................f', // y=4
  'f.::::::::::::::::::::::::::::::::::.f', // y=5  North Village Lane (doors at y=5)
  'f.::::::,,::::::,,::::::::::::::::::.f', // y=6
  'f......,,,,,,,,,,,,..................f', // y=7  Cobblestone Village Square
  'f..g...,,,,,,,,,,,,...g..............f', // y=8  Well, Notice Board, Outfitter, Emporium, Bakery, Gatehouse
  'f......,,,,,,,,,,,,..................f', // y=9
  'f......,,,,,,,,,,,,..................f', // y=10 Spawn (13, 10)
  'f.::::::::::::::::::::::::::::::::::.f', // y=11 Main East-West Lane (doors at y=11)
  'f.::::::,,::::::,,::::::::::::::::::.f', // y=12
  'f..g....................g............f', // y=13 Craft & Civic Row (Apothecary, Carpenter, Estate, Mason, Graveyard, Cottage 4)
  'f....................................f', // y=14
  'f....................................f', // y=15
  'f.::::::::::::::::::::::::::::::::::.f', // y=16 South Orchard Lane (doors at y=16)
  'f..g....::::....::::....::::..g......f', // y=17
  'f.::::::::::::::::::::::::::::::::::.f', // y=18 Residential & Civic Quarter Avenue
  'f....................................f', // y=19 South Row (Cottage 1, Cottage 2, Cottage 3, Market Hall, Mage Tower)
  'f....................................f', // y=20
  'f....................................f', // y=21
  'f.::::::::::::::::::::::::::::::::::.f', // y=22 South Walk (doors at y=22)
  'TTfffffffffff::ffffff::fffffffffffffTT', // y=23 Village Timber Fence (upgrades to stone!)
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT', // y=24 Pine Forest Edge
]);

const OAKHAVEN_LAYOUT: TownMapLayout = {
  townId: 'oakhaven',
  style: 'village',
  width: 38,
  height: 25,
  spawnX: 13,
  spawnY: 10,
  gateTiles: [
    { x: 12, y: 1 },
    { x: 13, y: 1 },
    { x: 14, y: 1 },
    { x: 15, y: 1 },
  ],
  gateLabel: 'North Borderland Gate (World Map)',
  tiles: OAKHAVEN_GRID,
  buildings: [
    {
      buildingId: 'tavern',
      x: 2,
      y: 2,
      w: 5,
      h: 3,
      doorX: 4,
      doorY: 5,
      roofColor: '#7a2d2d',
      roofHighlight: '#a1433d',
      wallStyle: 'timber',
      shortLabel: 'The Rusty Torch',
    },
    {
      buildingId: 'watch',
      x: 8,
      y: 2,
      w: 3,
      h: 3,
      doorX: 9,
      doorY: 5,
      roofColor: '#485970',
      roofHighlight: '#677e9c',
      wallStyle: 'palisade',
      shortLabel: 'Town Watch',
    },
    {
      buildingId: 'bank',
      x: 16,
      y: 2,
      w: 4,
      h: 3,
      doorX: 18,
      doorY: 5,
      roofColor: '#5c4e32',
      roofHighlight: '#857047',
      wallStyle: 'stone',
      shortLabel: 'Bank & Vault',
    },
    {
      buildingId: 'temple',
      x: 21,
      y: 2,
      w: 5,
      h: 3,
      doorX: 23,
      doorY: 5,
      roofColor: '#3a5980',
      roofHighlight: '#557eb0',
      wallStyle: 'shrine',
      shortLabel: 'Chapel of Dawn',
    },
    {
      buildingId: 'outfitter',
      x: 2,
      y: 8,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 11,
      roofColor: '#6b4c30',
      roofHighlight: '#8f6742',
      wallStyle: 'timber',
      shortLabel: 'Outfitter',
    },
    {
      buildingId: 'emporium',
      x: 21,
      y: 8,
      w: 5,
      h: 3,
      doorX: 23,
      doorY: 11,
      roofColor: '#56397a',
      roofHighlight: '#7a54a8',
      wallStyle: 'manor',
      shortLabel: 'Arcane Emporium',
    },
    {
      buildingId: 'apothecary',
      x: 2,
      y: 13,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 16,
      roofColor: '#2f6b4f',
      roofHighlight: '#47946f',
      wallStyle: 'timber',
      shortLabel: 'Apothecary',
    },
    {
      buildingId: 'carpenter',
      x: 7,
      y: 13,
      w: 3,
      h: 3,
      doorX: 8,
      doorY: 16,
      roofColor: '#7d522d',
      roofHighlight: '#a8703f',
      wallStyle: 'timber',
      shortLabel: 'Carpenter',
    },
    {
      buildingId: 'house',
      x: 11,
      y: 13,
      w: 5,
      h: 3,
      doorX: 13,
      doorY: 16,
      roofColor: '#3c5f78',
      roofHighlight: '#5887a8',
      wallStyle: 'timber',
      shortLabel: 'Adventurer Estate',
    },
    {
      buildingId: 'mason',
      x: 17,
      y: 13,
      w: 3,
      h: 3,
      doorX: 18,
      doorY: 16,
      roofColor: '#566275',
      roofHighlight: '#7a8ba6',
      wallStyle: 'stone',
      shortLabel: 'Stone Mason',
    },
    {
      buildingId: 'graveyard',
      x: 21,
      y: 13,
      w: 5,
      h: 3,
      doorX: 23,
      doorY: 16,
      roofColor: '#39414f',
      roofHighlight: '#525d70',
      wallStyle: 'stone',
      shortLabel: 'Hall of Fallen',
    },
    {
      buildingId: 'blacksmith',
      x: 27,
      y: 2,
      w: 5,
      h: 3,
      doorX: 29,
      doorY: 5,
      roofColor: '#5c3428',
      roofHighlight: '#8c4c38',
      wallStyle: 'timber',
      shortLabel: 'Blacksmith Forge',
    },
    {
      buildingId: 'bakery',
      x: 27,
      y: 8,
      w: 5,
      h: 3,
      doorX: 29,
      doorY: 11,
      roofColor: '#8f5d2c',
      roofHighlight: '#bf8041',
      wallStyle: 'timber',
      shortLabel: 'Bakery & Goods',
    },
    {
      buildingId: 'cottage_4',
      x: 27,
      y: 13,
      w: 5,
      h: 3,
      doorX: 29,
      doorY: 16,
      roofColor: '#4c6346',
      roofHighlight: '#6b8c62',
      wallStyle: 'timber',
      shortLabel: 'East Ward Cottage',
    },
    {
      buildingId: 'cottage_1',
      x: 2,
      y: 19,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 22,
      roofColor: '#69513c',
      roofHighlight: '#8f6f52',
      wallStyle: 'timber',
      shortLabel: 'West Lane Cottage',
    },
    {
      buildingId: 'cottage_2',
      x: 8,
      y: 19,
      w: 4,
      h: 3,
      doorX: 10,
      doorY: 22,
      roofColor: '#526173',
      roofHighlight: '#7388a1',
      wallStyle: 'timber',
      shortLabel: 'South Gate Cottage',
    },
    {
      buildingId: 'cottage_3',
      x: 16,
      y: 19,
      w: 4,
      h: 3,
      doorX: 18,
      doorY: 22,
      roofColor: '#734b45',
      roofHighlight: '#9c6860',
      wallStyle: 'timber',
      shortLabel: 'Millstream Cottage',
    },
    {
      buildingId: 'market_hall',
      x: 21,
      y: 19,
      w: 5,
      h: 3,
      doorX: 23,
      doorY: 22,
      roofColor: '#8c6928',
      roofHighlight: '#bf913b',
      wallStyle: 'timber',
      shortLabel: 'Market Guildhall',
    },
    {
      buildingId: 'mage_tower',
      x: 27,
      y: 19,
      w: 5,
      h: 3,
      doorX: 29,
      doorY: 22,
      roofColor: '#373e82',
      roofHighlight: '#5560bf',
      wallStyle: 'timber',
      shortLabel: 'Mage’s Tower',
    },
    {
      buildingId: 'stables',
      x: 33,
      y: 2,
      w: 4,
      h: 3,
      doorX: 35,
      doorY: 5,
      roofColor: '#704927',
      roofHighlight: '#996436',
      wallStyle: 'timber',
      shortLabel: 'Stables & Coach',
    },
    {
      buildingId: 'walls',
      x: 33,
      y: 8,
      w: 4,
      h: 3,
      doorX: 35,
      doorY: 11,
      roofColor: '#4c5769',
      roofHighlight: '#6f7f99',
      wallStyle: 'palisade',
      shortLabel: 'Wall & Gatehouse',
    },
  ],
  props: [
    { x: 11, y: 1, kind: 'lantern', solid: false },
    { x: 16, y: 1, kind: 'lantern', solid: false },
    { x: 13, y: 8, kind: 'well', solid: true, label: 'Oakhaven Well' },
    { x: 15, y: 8, kind: 'notice_board', solid: true, action: 'quests', label: 'Village Quest Board' },
    { x: 12, y: 2, kind: 'signpost', solid: true, action: 'map', label: 'North Road Signpost' },
    { x: 8, y: 7, kind: 'lantern', solid: false },
    { x: 18, y: 7, kind: 'lantern', solid: false },
    { x: 8, y: 12, kind: 'lantern', solid: false },
    { x: 18, y: 12, kind: 'lantern', solid: false },
    { x: 1, y: 5, kind: 'barrel', solid: true },
    { x: 6, y: 10, kind: 'weapon_rack', solid: true },
    { x: 6, y: 14, kind: 'herb_garden', solid: false },
    { x: 20, y: 14, kind: 'gravestone', solid: true },
    { x: 20, y: 15, kind: 'gravestone', solid: true },
  ],
  streetNpcs: [
    { npcId: 'alderman_vance', x: 12, y: 9 },
    { npcId: 'sage_halvor_quasqueton', x: 16, y: 9 },
    { npcId: 'b8_hakeem_merchant', x: 10, y: 10 },
    { npcId: 'sly_tamsin', x: 6, y: 6 },
    { npcId: 'captain_garrik', x: 10, y: 6, requireBuildingId: 'watch' },
    { npcId: 'bren_tavern', x: 5, y: 6, requireFlag: 'rescued_bren' },
  ],
  portals: [
    {
      dungeonId: 'rusty_torch_cellar',
      depth: 1,
      x: 7,
      y: 5,
      label: 'Tavern Cellar Trapdoor (Lv 1)',
      sublabel: 'Rats in the Rusty Torch Wine Cellar — Starter Crawl',
    },
  ],
};

// ============================================================================
// 2. IRONFORD KEEP — Stone Borderland Fortress (28x20)
// ============================================================================
const IRONFORD_GRID = parseTownGrid([
  '############,,,,#################', // y=0  Stone Battlements (Gate x=12..15)
  '#,,,,,,,,,,:,,,,:,,,,,,,,,,,,,,,#', // y=1  Inner Gatehouse Yard
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=2  North Keep Row
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=3
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=4
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=5  North Parade Walk
  '#,,,,::::::::::::::::::,,,,,,,,,#', // y=6
  '#,,,,:,,,,,,,,,,,,,,,,:,,,,,,,,,#', // y=7  Grand Flagstone Courtyard
  '#,,,,:,,,,,,,,,,,,,,,,:,,,,,,,,,#', // y=8
  '#,,,,:,,,,,,,,,,,,,,,,:,,,,,,,,,#', // y=9
  '#,,,,:,,,,,,,,,,,,,,,,:,,,,,,,,,#', // y=10 Spawn (13, 10)
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=11 Central Bailey Road
  '#,,,,::::::::::::::::::,,,,,,,,,#', // y=12
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=13 South Fortress Row
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=14
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=15
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=16 South Curtain Walk
  '#,,g,,,,g,,,,,,,,,,g,,,,g,,,,,,,#', // y=17
  '#################################', // y=18 South Stone Wall
  '#################################', // y=19
]);

const IRONFORD_LAYOUT: TownMapLayout = {
  townId: 'ironford_keep',
  style: 'keep',
  width: 33,
  height: 20,
  spawnX: 13,
  spawnY: 10,
  gateTiles: [
    { x: 12, y: 0 },
    { x: 13, y: 0 },
    { x: 14, y: 0 },
    { x: 15, y: 0 },
    { x: 12, y: 1 },
    { x: 13, y: 1 },
    { x: 14, y: 1 },
    { x: 15, y: 1 },
  ],
  gateLabel: 'Ironford Portcullis Gate (World Map)',
  tiles: IRONFORD_GRID,
  buildings: [
    {
      buildingId: 'watch',
      x: 2,
      y: 2,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 5,
      roofColor: '#414f66',
      roofHighlight: '#5c7091',
      wallStyle: 'stone',
      shortLabel: 'Keep Garrison',
    },
    {
      buildingId: 'tavern',
      x: 7,
      y: 2,
      w: 4,
      h: 3,
      doorX: 9,
      doorY: 5,
      roofColor: '#782b2b',
      roofHighlight: '#9e3e3e',
      wallStyle: 'stone',
      shortLabel: 'The Iron Flagon',
    },
    {
      buildingId: 'temple',
      x: 17,
      y: 2,
      w: 4,
      h: 3,
      doorX: 19,
      doorY: 5,
      roofColor: '#365882',
      roofHighlight: '#517cb3',
      wallStyle: 'shrine',
      shortLabel: 'Sanctuary of Law',
    },
    {
      buildingId: 'emporium',
      x: 22,
      y: 2,
      w: 4,
      h: 3,
      doorX: 24,
      doorY: 5,
      roofColor: '#5a3a82',
      roofHighlight: '#7c53b0',
      wallStyle: 'manor',
      shortLabel: 'Arcane Emporium',
    },
    {
      buildingId: 'outfitter',
      x: 2,
      y: 8,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 11,
      roofColor: '#694a2e',
      roofHighlight: '#8c6540',
      wallStyle: 'stone',
      shortLabel: 'Quartermaster',
    },
    {
      buildingId: 'bank',
      x: 22,
      y: 8,
      w: 4,
      h: 3,
      doorX: 24,
      doorY: 11,
      roofColor: '#615130',
      roofHighlight: '#8a7446',
      wallStyle: 'stone',
      shortLabel: 'Keep Vault',
    },
    {
      buildingId: 'blacksmith',
      x: 7,
      y: 8,
      w: 3,
      h: 3,
      doorX: 8,
      doorY: 11,
      roofColor: '#5c3428',
      roofHighlight: '#8c4c38',
      wallStyle: 'stone',
      shortLabel: 'Keep Forge',
    },
    {
      buildingId: 'bakery',
      x: 18,
      y: 8,
      w: 3,
      h: 3,
      doorX: 19,
      doorY: 11,
      roofColor: '#8f5d2c',
      roofHighlight: '#bf8041',
      wallStyle: 'timber',
      shortLabel: 'Keep Bakery',
    },
    {
      buildingId: 'apothecary',
      x: 2,
      y: 13,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 16,
      roofColor: '#2d694d',
      roofHighlight: '#45916d',
      wallStyle: 'stone',
      shortLabel: 'Apothecary',
    },
    {
      buildingId: 'carpenter',
      x: 7,
      y: 13,
      w: 3,
      h: 3,
      doorX: 8,
      doorY: 16,
      roofColor: '#7d522d',
      roofHighlight: '#a8703f',
      wallStyle: 'timber',
      shortLabel: 'Carpenter',
    },
    {
      buildingId: 'house',
      x: 11,
      y: 13,
      w: 5,
      h: 3,
      doorX: 13,
      doorY: 16,
      roofColor: '#3a5c78',
      roofHighlight: '#5685ab',
      wallStyle: 'timber',
      shortLabel: 'Keep Townhouse',
    },
    {
      buildingId: 'mason',
      x: 17,
      y: 13,
      w: 3,
      h: 3,
      doorX: 18,
      doorY: 16,
      roofColor: '#566275',
      roofHighlight: '#7a8ba6',
      wallStyle: 'stone',
      shortLabel: 'Stone Mason',
    },
    {
      buildingId: 'graveyard',
      x: 22,
      y: 13,
      w: 4,
      h: 3,
      doorX: 24,
      doorY: 16,
      roofColor: '#38404d',
      roofHighlight: '#525e70',
      wallStyle: 'stone',
      shortLabel: 'Hall of Fallen',
    },
    {
      buildingId: 'stables',
      x: 27,
      y: 2,
      w: 4,
      h: 3,
      doorX: 29,
      doorY: 5,
      roofColor: '#704927',
      roofHighlight: '#996436',
      wallStyle: 'timber',
      shortLabel: 'Keep Stables',
    },
    {
      buildingId: 'walls',
      x: 27,
      y: 8,
      w: 4,
      h: 3,
      doorX: 29,
      doorY: 11,
      roofColor: '#4c5769',
      roofHighlight: '#6f7f99',
      wallStyle: 'stone',
      shortLabel: 'Keep Ramparts',
    },
    {
      buildingId: 'cottage_1',
      x: 27,
      y: 13,
      w: 4,
      h: 3,
      doorX: 29,
      doorY: 16,
      roofColor: '#69513c',
      roofHighlight: '#8f6f52',
      wallStyle: 'timber',
      shortLabel: 'West Lane Cottage',
    },
  ],
  props: [
    { x: 11, y: 1, kind: 'lantern', solid: false },
    { x: 16, y: 1, kind: 'lantern', solid: false },
    { x: 13, y: 8, kind: 'fountain', solid: true, label: 'Ironford Banner Fountain' },
    { x: 15, y: 8, kind: 'notice_board', solid: true, action: 'quests', label: 'Warden’s Bounty Board' },
    { x: 9, y: 7, kind: 'lantern', solid: false },
    { x: 18, y: 7, kind: 'lantern', solid: false },
    { x: 9, y: 11, kind: 'lantern', solid: false },
    { x: 18, y: 11, kind: 'lantern', solid: false },
    { x: 6, y: 9, kind: 'weapon_rack', solid: true },
    { x: 6, y: 10, kind: 'barrel', solid: true },
    { x: 21, y: 14, kind: 'gravestone', solid: true },
  ],
  streetNpcs: [
    { npcId: 'lord_halric', x: 12, y: 9 },
    { npcId: 'lyra_protector_b3', x: 16, y: 9 },
    { npcId: 'b9_clifton_caldwell', x: 10, y: 10 },
    { npcId: 'b9_gerard_messenger', x: 16, y: 10 },
    { npcId: 'marek_pit_survivor', x: 10, y: 6 },
    { npcId: 'tariq_caravan_survivor', x: 15, y: 10 },
    { npcId: 'archmage_vaelen', x: 24, y: 6 },
  ],
};

// ============================================================================
// 3. THE BORDERLANDS KEEP (B2) — Iconic Gygax Frontier Bailey (28x20)
// ============================================================================
const BORDERLANDS_KEEP_GRID = parseTownGrid([
  '############,,,,#####################', // y=0  Outer Keep Ramparts (Gate x=12..15)
  '#,,,,,,,,,,:,,,,:,,,,,,,,,,,,,,,,,,,#', // y=1  Barbican Entry
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=2  Outer Bailey North Row
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=3
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=4
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=5  Outer Bailey Walk
  '#,,,,..................,,,,,,,,,,,,,#', // y=6  Keep Green & Stables Yard
  '#,,,,..,,,,,,,,,,,,,,..,,,,,,,,,,,,,#', // y=7  Inner Bailey Cobbles
  '#,,,,..,,,,,,,,,,,,,,..,,,,,,,,,,,,,#', // y=8
  '#,,,,..,,,,,,,,,,,,,,..,,,,,,,,,,,,,#', // y=9
  '#,,,,..,,,,,,,,,,,,,,..,,,,,,,,,,,,,#', // y=10 Spawn (13, 10)
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=11 Inner Bailey Avenue
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=12
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=13 Inner Keep Row
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=14
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=15
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=16 Inner Keep Promenade
  '#,,,,gggg,,,,,,,,,,gggg,,,,,,,,,,,,,#', // y=17
  '#####################################', // y=18 Fortress Cliff Ramparts
  '#####################################', // y=19
]);

const BORDERLANDS_KEEP_LAYOUT: TownMapLayout = {
  townId: 'borderlands_keep',
  style: 'keep',
  width: 37,
  height: 20,
  spawnX: 13,
  spawnY: 10,
  gateTiles: [
    { x: 12, y: 0 },
    { x: 13, y: 0 },
    { x: 14, y: 0 },
    { x: 15, y: 0 },
    { x: 12, y: 1 },
    { x: 13, y: 1 },
    { x: 14, y: 1 },
    { x: 15, y: 1 },
  ],
  gateLabel: 'Keep Main Gatehouse (World Map)',
  tiles: BORDERLANDS_KEEP_GRID,
  buildings: [
    {
      buildingId: 'outfitter',
      x: 2,
      y: 2,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 5,
      roofColor: '#6e4c2e',
      roofHighlight: '#946841',
      wallStyle: 'stone',
      shortLabel: 'Provisioner & Smith',
    },
    {
      buildingId: 'tavern',
      x: 7,
      y: 2,
      w: 4,
      h: 3,
      doorX: 9,
      doorY: 5,
      roofColor: '#7d2f2f',
      roofHighlight: '#a84444',
      wallStyle: 'timber',
      shortLabel: 'The Keep Tavern',
    },
    {
      buildingId: 'bank',
      x: 17,
      y: 2,
      w: 4,
      h: 3,
      doorX: 19,
      doorY: 5,
      roofColor: '#665532',
      roofHighlight: '#8f7748',
      wallStyle: 'stone',
      shortLabel: 'Keep Loan Bank',
    },
    {
      buildingId: 'apothecary',
      x: 22,
      y: 2,
      w: 4,
      h: 3,
      doorX: 24,
      doorY: 5,
      roofColor: '#2d6b4d',
      roofHighlight: '#45946d',
      wallStyle: 'stone',
      shortLabel: 'Keep Apothecary',
    },
    {
      buildingId: 'watch',
      x: 2,
      y: 8,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 11,
      roofColor: '#3f516b',
      roofHighlight: '#5b7599',
      wallStyle: 'stone',
      shortLabel: 'Castellan Tower',
    },
    {
      buildingId: 'blacksmith',
      x: 7,
      y: 8,
      w: 3,
      h: 3,
      doorX: 8,
      doorY: 11,
      roofColor: '#5c3428',
      roofHighlight: '#8c4c38',
      wallStyle: 'stone',
      shortLabel: 'Keep Smithy',
    },
    {
      buildingId: 'bakery',
      x: 18,
      y: 8,
      w: 3,
      h: 3,
      doorX: 19,
      doorY: 11,
      roofColor: '#8f5d2c',
      roofHighlight: '#bf8041',
      wallStyle: 'timber',
      shortLabel: 'Keep Bakery',
    },
    {
      buildingId: 'temple',
      x: 22,
      y: 8,
      w: 4,
      h: 3,
      doorX: 24,
      doorY: 11,
      roofColor: '#3a5c8a',
      roofHighlight: '#5582bf',
      wallStyle: 'shrine',
      shortLabel: 'Keep Chapel',
    },
    {
      buildingId: 'emporium',
      x: 2,
      y: 13,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 16,
      roofColor: '#5b3c85',
      roofHighlight: '#8157b8',
      wallStyle: 'manor',
      shortLabel: 'Guild Emporium',
    },
    {
      buildingId: 'carpenter',
      x: 7,
      y: 13,
      w: 3,
      h: 3,
      doorX: 8,
      doorY: 16,
      roofColor: '#7d522d',
      roofHighlight: '#a8703f',
      wallStyle: 'timber',
      shortLabel: 'Carpenter',
    },
    {
      buildingId: 'house',
      x: 11,
      y: 13,
      w: 5,
      h: 3,
      doorX: 13,
      doorY: 16,
      roofColor: '#3e6280',
      roofHighlight: '#598bb5',
      wallStyle: 'timber',
      shortLabel: 'Bailey Residence',
    },
    {
      buildingId: 'mason',
      x: 17,
      y: 13,
      w: 3,
      h: 3,
      doorX: 18,
      doorY: 16,
      roofColor: '#566275',
      roofHighlight: '#7a8ba6',
      wallStyle: 'stone',
      shortLabel: 'Stone Mason',
    },
    {
      buildingId: 'graveyard',
      x: 22,
      y: 13,
      w: 4,
      h: 3,
      doorX: 24,
      doorY: 16,
      roofColor: '#38404d',
      roofHighlight: '#525e70',
      wallStyle: 'stone',
      shortLabel: 'Hall of Fallen',
    },
    {
      buildingId: 'stables',
      x: 27,
      y: 2,
      w: 4,
      h: 3,
      doorX: 29,
      doorY: 5,
      roofColor: '#704927',
      roofHighlight: '#996436',
      wallStyle: 'timber',
      shortLabel: 'Keep Stables',
    },
    {
      buildingId: 'walls',
      x: 32,
      y: 2,
      w: 4,
      h: 3,
      doorX: 34,
      doorY: 5,
      roofColor: '#4c5769',
      roofHighlight: '#6f7f99',
      wallStyle: 'stone',
      shortLabel: 'Bailey Ramparts',
    },
    {
      buildingId: 'cottage_1',
      x: 27,
      y: 8,
      w: 4,
      h: 3,
      doorX: 29,
      doorY: 11,
      roofColor: '#69513c',
      roofHighlight: '#8f6f52',
      wallStyle: 'timber',
      shortLabel: 'West Bailey Cottage',
    },
    {
      buildingId: 'cottage_2',
      x: 32,
      y: 8,
      w: 4,
      h: 3,
      doorX: 34,
      doorY: 11,
      roofColor: '#526173',
      roofHighlight: '#7388a1',
      wallStyle: 'timber',
      shortLabel: 'East Bailey Cottage',
    },
    {
      buildingId: 'cottage_3',
      x: 27,
      y: 13,
      w: 4,
      h: 3,
      doorX: 29,
      doorY: 16,
      roofColor: '#734b45',
      roofHighlight: '#9c6860',
      wallStyle: 'timber',
      shortLabel: 'South Bailey Plot',
    },
    {
      buildingId: 'cottage_4',
      x: 32,
      y: 13,
      w: 4,
      h: 3,
      doorX: 34,
      doorY: 16,
      roofColor: '#4c6346',
      roofHighlight: '#6b8c62',
      wallStyle: 'timber',
      shortLabel: 'East Ward Plot',
    },
  ],
  props: [
    { x: 11, y: 1, kind: 'lantern', solid: false },
    { x: 16, y: 1, kind: 'lantern', solid: false },
    { x: 13, y: 8, kind: 'well', solid: true, label: 'Keep Cistern Well' },
    { x: 15, y: 8, kind: 'notice_board', solid: true, action: 'quests', label: 'Castellan’s Notice Board' },
    { x: 9, y: 7, kind: 'lantern', solid: false },
    { x: 18, y: 7, kind: 'lantern', solid: false },
    { x: 9, y: 11, kind: 'lantern', solid: false },
    { x: 18, y: 11, kind: 'lantern', solid: false },
    { x: 6, y: 9, kind: 'weapon_rack', solid: true },
    { x: 6, y: 3, kind: 'barrel', solid: true },
    { x: 21, y: 14, kind: 'gravestone', solid: true },
  ],
  streetNpcs: [
    { npcId: 'b2_castellan', x: 11, y: 9 },
    { npcId: 'b2_curate', x: 21, y: 10 },
    { npcId: 'b2_jovial_priest_7b', x: 11, y: 6 },
    { npcId: 'b2_rescued_merchant', x: 16, y: 9, requireFlag: 'b2_merchant_rescued' },
  ],
};

// ============================================================================
// 4. GUIDO'S FORT (B5) — Frontier Palisade on the River Shrill (28x20)
// ============================================================================
const GUIDOS_FORT_GRID = parseTownGrid([
  'TTffffffffff::::ffffffffffTT', // y=0  North Timber Palisade (Gate x=12..15)
  'T.f..........::..........f.T', // y=1  Palisade Entry
  'T.f......................f.T', // y=2  North Fort Row
  'T.f......................f.T', // y=3
  'T.f......................f.T', // y=4
  'T.f::::::::::::::::::::::f.T', // y=5  Fort North Track
  'T.f:::::,,,,,,,,,,,,:::::f.T', // y=6
  'T.f.....,,,,,,,,,,,,.....f.T', // y=7  Fort Parade Square
  'T.f.....,,,,,,,,,,,,.....f.T', // y=8
  'T.f.....,,,,,,,,,,,,.....f.T', // y=9
  'T.f.....,,,,,,,,,,,,.....f.T', // y=10 Spawn (13, 10)
  'T.f::::::::::::::::::::::f.T', // y=11 Main Riverfront Track
  'T.f......................f.T', // y=12
  'T.f......................f.T', // y=13 South Fort Row
  'T.f......................f.T', // y=14
  'T.f......................f.T', // y=15
  'T.========================.T', // y=16 River Shrill Wooden Boardwalk
  '~~~~~~~~~~~~====~~~~~~~~~~~~', // y=17 River Shrill & Ferry Jetty!
  '~~~~~~~~~~~~====~~~~~~~~~~~~', // y=18
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~', // y=19 Mile-wide River Shrill
]);

const GUIDOS_FORT_LAYOUT: TownMapLayout = {
  townId: 'guidos_fort',
  style: 'keep',
  width: 28,
  height: 20,
  spawnX: 13,
  spawnY: 10,
  gateTiles: [
    { x: 12, y: 0 },
    { x: 13, y: 0 },
    { x: 14, y: 0 },
    { x: 15, y: 0 },
    { x: 12, y: 1 },
    { x: 13, y: 1 },
    { x: 14, y: 1 },
    { x: 15, y: 1 },
  ],
  gateLabel: 'North Palisade & Hill Trail (World Map)',
  tiles: GUIDOS_FORT_GRID,
  buildings: [
    {
      buildingId: 'tavern',
      x: 3,
      y: 2,
      w: 4,
      h: 3,
      doorX: 5,
      doorY: 5,
      roofColor: '#7d3028',
      roofHighlight: '#a8483d',
      wallStyle: 'palisade',
      shortLabel: 'The Lion’s Den',
    },
    {
      buildingId: 'watch',
      x: 8,
      y: 2,
      w: 3,
      h: 3,
      doorX: 9,
      doorY: 5,
      roofColor: '#4c5b6e',
      roofHighlight: '#6b8099',
      wallStyle: 'palisade',
      shortLabel: 'Fort Watchtower',
    },
    {
      buildingId: 'bank',
      x: 16,
      y: 2,
      w: 4,
      h: 3,
      doorX: 18,
      doorY: 5,
      roofColor: '#615030',
      roofHighlight: '#8a7245',
      wallStyle: 'timber',
      shortLabel: 'River Vault',
    },
    {
      buildingId: 'temple',
      x: 21,
      y: 2,
      w: 4,
      h: 3,
      doorX: 23,
      doorY: 5,
      roofColor: '#3a5c85',
      roofHighlight: '#5583bd',
      wallStyle: 'shrine',
      shortLabel: 'Fort Shrine',
    },
    {
      buildingId: 'outfitter',
      x: 3,
      y: 8,
      w: 4,
      h: 3,
      doorX: 5,
      doorY: 11,
      roofColor: '#6b4d30',
      roofHighlight: '#916842',
      wallStyle: 'timber',
      shortLabel: 'Frontier Outfitter',
    },
    {
      buildingId: 'emporium',
      x: 21,
      y: 8,
      w: 4,
      h: 3,
      doorX: 23,
      doorY: 11,
      roofColor: '#583b80',
      roofHighlight: '#7d56b3',
      wallStyle: 'timber',
      shortLabel: 'Arcane Emporium',
    },
    {
      buildingId: 'apothecary',
      x: 3,
      y: 13,
      w: 4,
      h: 3,
      doorX: 5,
      doorY: 16,
      roofColor: '#2d6b4e',
      roofHighlight: '#459670',
      wallStyle: 'timber',
      shortLabel: 'Apothecary',
    },
    {
      buildingId: 'carpenter',
      x: 8,
      y: 13,
      w: 3,
      h: 3,
      doorX: 9,
      doorY: 16,
      roofColor: '#7d522d',
      roofHighlight: '#a8703f',
      wallStyle: 'palisade',
      shortLabel: 'Carpenter',
    },
    {
      buildingId: 'house',
      x: 12,
      y: 13,
      w: 4,
      h: 3,
      doorX: 14,
      doorY: 16,
      roofColor: '#3b5f7a',
      roofHighlight: '#5688ad',
      wallStyle: 'timber',
      shortLabel: 'Riverfront Lodge',
    },
    {
      buildingId: 'mason',
      x: 17,
      y: 13,
      w: 3,
      h: 3,
      doorX: 18,
      doorY: 16,
      roofColor: '#566275',
      roofHighlight: '#7a8ba6',
      wallStyle: 'stone',
      shortLabel: 'Stone Mason',
    },
    {
      buildingId: 'graveyard',
      x: 21,
      y: 13,
      w: 4,
      h: 3,
      doorX: 23,
      doorY: 16,
      roofColor: '#38404d',
      roofHighlight: '#525e70',
      wallStyle: 'stone',
      shortLabel: 'Hall of Fallen',
    },
  ],
  props: [
    { x: 11, y: 1, kind: 'lantern', solid: false },
    { x: 16, y: 1, kind: 'lantern', solid: false },
    { x: 13, y: 8, kind: 'well', solid: true, label: 'Fort Well' },
    { x: 15, y: 8, kind: 'notice_board', solid: true, action: 'quests', label: 'Guido’s Bounty Board' },
    { x: 8, y: 7, kind: 'lantern', solid: false },
    { x: 19, y: 7, kind: 'lantern', solid: false },
    { x: 11, y: 16, kind: 'lantern', solid: false },
    { x: 16, y: 16, kind: 'lantern', solid: false },
    { x: 7, y: 10, kind: 'weapon_rack', solid: true },
    { x: 12, y: 18, kind: 'crate_stack', solid: true },
    { x: 20, y: 14, kind: 'gravestone', solid: true },
  ],
  streetNpcs: [
    { npcId: 'b5_old_timer', x: 12, y: 9 },
    { npcId: 'b5_sisters_guido_epilogue', x: 15, y: 10, requireFlag: 'b5_sisters_deal' },
  ],
};

// ============================================================================
// 5. SPECULARUM (B6) — Coastal Capital City of Karameikos (32x22)
// ============================================================================
const SPECULARUM_GRID = parseTownGrid([
  '##############,,,,############################', // y=0  Grand North City Wall (Gate x=14..17)
  '#,,,,,,,,,,,,:,,,,:,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=1  Gatehouse & Customs Yard
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=2  North City Quarter
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=3
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=4
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=5  North Boulevard (doors at y=5)
  '#,,,,::::::::::::::::::::::,,,,,,,,,,,,,,,,,,#', // y=6
  '#,,,,:,,,,,,,,,,,,,,,,,,,,:,,,,,,,,,,,,,,,,,,#', // y=7  Festival of Lucor Plaza
  '#,,,,:,,,,,,,,,,,,,,,,,,,,:,,,,,,,,,,,,,,,,,,#', // y=8
  '#,,,,:,,,,,,,,,,,,,,,,,,,,:,,,,,,,,,,,,,,,,,,#', // y=9  Fountain & Quest Board
  '#,,,,:,,,,,,,,,,,,,,,,,,,,:,,,,,,,,,,,,,,,,,,#', // y=10 Spawn (15, 10)
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=11 Vinter's Lane & Old Town Avenue
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=12
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=13 South City Quarter
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=14
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=15
  '#,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,,#', // y=16 South Harborfront Walk
  '#============================================#', // y=17 Specularum Harbor Wharf
  '~~~~~~~~~~~~~======~~~~~~~~~~~~~~~~~~~~~~~~~~~', // y=18 Harbor Waters & Pier of the Jade Sea
  '~~~~~~~~~~~~~======~~~~~~~~~~~~~~~~~~~~~~~~~~~', // y=19
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~', // y=20 Bay of Specularum
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~', // y=21
]);

const SPECULARUM_LAYOUT: TownMapLayout = {
  townId: 'specularum',
  style: 'city',
  width: 46,
  height: 22,
  spawnX: 15,
  spawnY: 10,
  gateTiles: [
    { x: 14, y: 0 },
    { x: 15, y: 0 },
    { x: 16, y: 0 },
    { x: 17, y: 0 },
    { x: 14, y: 1 },
    { x: 15, y: 1 },
    { x: 16, y: 1 },
    { x: 17, y: 1 },
  ],
  gateLabel: 'Specularum North Gate (World Map)',
  tiles: SPECULARUM_GRID,
  buildings: [
    {
      buildingId: 'tavern',
      x: 2,
      y: 2,
      w: 5,
      h: 3,
      doorX: 4,
      doorY: 5,
      roofColor: '#802b2b',
      roofHighlight: '#ab413b',
      wallStyle: 'manor',
      shortLabel: 'Golden Griffin Inn',
    },
    {
      buildingId: 'watch',
      x: 8,
      y: 2,
      w: 4,
      h: 3,
      doorX: 10,
      doorY: 5,
      roofColor: '#3f526e',
      roofHighlight: '#5d779e',
      wallStyle: 'stone',
      shortLabel: 'Ducal Guardhouse',
    },
    {
      buildingId: 'bank',
      x: 19,
      y: 2,
      w: 4,
      h: 3,
      doorX: 21,
      doorY: 5,
      roofColor: '#665430',
      roofHighlight: '#917846',
      wallStyle: 'stone',
      shortLabel: 'Ducal Treasury',
    },
    {
      buildingId: 'temple',
      x: 25,
      y: 2,
      w: 5,
      h: 3,
      doorX: 27,
      doorY: 5,
      roofColor: '#385b8a',
      roofHighlight: '#5484c4',
      wallStyle: 'shrine',
      shortLabel: 'Cathedral of Lucor',
    },
    {
      buildingId: 'outfitter',
      x: 2,
      y: 8,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 11,
      roofColor: '#6e4c2e',
      roofHighlight: '#966840',
      wallStyle: 'timber',
      shortLabel: 'Market Outfitter',
    },
    {
      buildingId: 'emporium',
      x: 26,
      y: 8,
      w: 4,
      h: 3,
      doorX: 28,
      doorY: 11,
      roofColor: '#5c3b8a',
      roofHighlight: '#8357bf',
      wallStyle: 'manor',
      shortLabel: 'Arcane Guildhall',
    },
    {
      buildingId: 'bakery',
      x: 7,
      y: 8,
      w: 3,
      h: 3,
      doorX: 8,
      doorY: 11,
      roofColor: '#8f5d2c',
      roofHighlight: '#bf8041',
      wallStyle: 'timber',
      shortLabel: 'Grand Bakery',
    },
    {
      buildingId: 'blacksmith',
      x: 22,
      y: 8,
      w: 3,
      h: 3,
      doorX: 23,
      doorY: 11,
      roofColor: '#5c3428',
      roofHighlight: '#8c4c38',
      wallStyle: 'stone',
      shortLabel: 'Master Forge',
    },
    {
      buildingId: 'apothecary',
      x: 2,
      y: 13,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 16,
      roofColor: '#2d6e50',
      roofHighlight: '#479c74',
      wallStyle: 'timber',
      shortLabel: 'City Apothecary',
    },
    {
      buildingId: 'carpenter',
      x: 7,
      y: 13,
      w: 4,
      h: 3,
      doorX: 8,
      doorY: 16,
      roofColor: '#7d522d',
      roofHighlight: '#a8703f',
      wallStyle: 'timber',
      shortLabel: 'Carpenter Guild',
    },
    {
      buildingId: 'house',
      x: 13,
      y: 13,
      w: 6,
      h: 3,
      doorX: 16,
      doorY: 16,
      roofColor: '#3c6180',
      roofHighlight: '#588cb8',
      wallStyle: 'timber',
      shortLabel: 'Noble Townhouse',
    },
    {
      buildingId: 'mason',
      x: 20,
      y: 13,
      w: 4,
      h: 3,
      doorX: 22,
      doorY: 16,
      roofColor: '#566275',
      roofHighlight: '#7a8ba6',
      wallStyle: 'stone',
      shortLabel: 'Stone Mason Guild',
    },
    {
      buildingId: 'graveyard',
      x: 26,
      y: 13,
      w: 4,
      h: 3,
      doorX: 28,
      doorY: 16,
      roofColor: '#38404d',
      roofHighlight: '#535f73',
      wallStyle: 'stone',
      shortLabel: 'Hall of Fallen',
    },
    {
      buildingId: 'stables',
      x: 31,
      y: 2,
      w: 4,
      h: 3,
      doorX: 33,
      doorY: 5,
      roofColor: '#704927',
      roofHighlight: '#996436',
      wallStyle: 'timber',
      shortLabel: 'Ducal Stables',
    },
    {
      buildingId: 'mage_tower',
      x: 31,
      y: 8,
      w: 4,
      h: 3,
      doorX: 33,
      doorY: 11,
      roofColor: '#373e82',
      roofHighlight: '#5560bf',
      wallStyle: 'stone',
      shortLabel: 'Magicians’ Tower',
    },
    {
      buildingId: 'market_hall',
      x: 31,
      y: 13,
      w: 4,
      h: 3,
      doorX: 33,
      doorY: 16,
      roofColor: '#8c6928',
      roofHighlight: '#bf913b',
      wallStyle: 'manor',
      shortLabel: 'Grand Exchange',
    },
    {
      buildingId: 'cottage_1',
      x: 36,
      y: 2,
      w: 4,
      h: 3,
      doorX: 38,
      doorY: 5,
      roofColor: '#69513c',
      roofHighlight: '#8f6f52',
      wallStyle: 'timber',
      shortLabel: 'West Ward Townhouse',
    },
    {
      buildingId: 'cottage_4',
      x: 41,
      y: 2,
      w: 4,
      h: 3,
      doorX: 43,
      doorY: 5,
      roofColor: '#4c6346',
      roofHighlight: '#6b8c62',
      wallStyle: 'timber',
      shortLabel: 'East Ward Cottage',
    },
    {
      buildingId: 'cottage_2',
      x: 36,
      y: 8,
      w: 4,
      h: 3,
      doorX: 38,
      doorY: 11,
      roofColor: '#526173',
      roofHighlight: '#7388a1',
      wallStyle: 'timber',
      shortLabel: 'South Ward Townhouse',
    },
    {
      buildingId: 'walls',
      x: 41,
      y: 8,
      w: 4,
      h: 3,
      doorX: 43,
      doorY: 11,
      roofColor: '#4c5769',
      roofHighlight: '#6f7f99',
      wallStyle: 'stone',
      shortLabel: 'Ducal Ramparts',
    },
    {
      buildingId: 'cottage_3',
      x: 36,
      y: 13,
      w: 4,
      h: 3,
      doorX: 38,
      doorY: 16,
      roofColor: '#734b45',
      roofHighlight: '#9c6860',
      wallStyle: 'timber',
      shortLabel: 'Harbor Ward Cottage',
    },
  ],
  props: [
    { x: 13, y: 1, kind: 'lantern', solid: false },
    { x: 18, y: 1, kind: 'lantern', solid: false },
    { x: 15, y: 8, kind: 'fountain', solid: true, label: 'Plaza of Lucor Fountain' },
    { x: 17, y: 8, kind: 'notice_board', solid: true, action: 'quests', label: 'Ducal Proclamation Board' },
    { x: 10, y: 7, kind: 'festival_banner', solid: true },
    { x: 21, y: 7, kind: 'festival_banner', solid: true },
    { x: 10, y: 11, kind: 'lantern', solid: false },
    { x: 21, y: 11, kind: 'lantern', solid: false },
    { x: 11, y: 9, kind: 'market_stall', solid: true },
    { x: 20, y: 9, kind: 'market_stall', solid: true },
    { x: 12, y: 17, kind: 'lantern', solid: false },
    { x: 19, y: 17, kind: 'lantern', solid: false },
    { x: 15, y: 19, kind: 'ship_prow', solid: true, label: 'Merchant Ship "Jade Sea"' },
    { x: 16, y: 19, kind: 'crate_stack', solid: true },
    { x: 25, y: 14, kind: 'gravestone', solid: true },
  ],
  streetNpcs: [
    { npcId: 'b6_gate_guard', x: 13, y: 2 },
    { npcId: 'b6_festival_lucor', x: 14, y: 9 },
    { npcId: 'b6_goodwife_thanato', x: 23, y: 12 },
    { npcId: 'b6_theosius', x: 11, y: 10 },
    { npcId: 'b6_veiled_courier', x: 7, y: 6 },
    { npcId: 'b6_aristo_wine', x: 8, y: 12 },
    { npcId: 'b6_baron_vorloi', x: 21, y: 10 },
    { npcId: 'b6_duke_stefan', x: 20, y: 6 },
  ],
  portals: [
    {
      dungeonId: 'veiled_society',
      depth: 1,
      x: 24,
      y: 12,
      label: 'Cellar Trapdoor (F1)',
      sublabel: 'Goodwife Thanato’s Root Cellar — Beneath the Floors',
    },
    {
      dungeonId: 'veiled_society',
      depth: 2,
      x: 7,
      y: 12,
      label: 'Vinter’s Lane Alley (F2)',
      sublabel: 'Marketplace Riot, Simion Wharf & The Chase',
      requireFlag: 'b6_found_lucia',
    },
    {
      dungeonId: 'veiled_society',
      depth: 3,
      x: 18,
      y: 17,
      label: 'Blue Water Mead Hall (F3)',
      sublabel: 'Secret Entrance to the Chambers of the Veiled Ones',
      requireFlag: 'b6_knows_mead_hall',
    },
  ],
};

// ============================================================================
// 6. KOTA-HUTAN — B7 Enchanted Elven Forest Village (28x20)
// ============================================================================
const KOTA_HUTAN_GRID = parseTownGrid([
  'TTTTTTTTTTTT::::TTTTTTTTTTTT', // y=0  North Mountain Trail to Gray Mountain (x=12..15)
  'TTT..g......::::......g..TTT', // y=1  Roadside Shrine Landing & Gate
  'TT...g......::::......g...TT', // y=2  North Elven Pavilions (Tavern, Temple, Bank, Watch)
  'T.........................~T', // y=3  Woodland Stream along east glade
  'T.........................~T', // y=4
  'T.::::::::::::::::::::::::BT', // y=5  Silverleaf Glade Walk (doors at y=5)
  'T.::::::,,::::::,,::::::::~T', // y=6
  'T..g...,,,,,,,,,,,,...g...~T', // y=7  Starleaf Meadow Plaza
  'T..g...,,,,,,,,,,,,...g...~T', // y=8  Rahasia & Elder Tala
  'T......,,,,,,,,,,,,.......~T', // y=9
  'T......,,,,,,,,,,,,.......~T', // y=10 Spawn (13, 10)
  'T.::::::::::::::::::::::::BT', // y=11 Main Sylvan Trail (Outfitter / Emporium / Apothecary)
  'T.::::::,,::::::,,::::::::~T', // y=12
  'T..g......................~T', // y=13 South Pavilions (Apothecary, Estate, Carpenter, Mason, Fallen)
  'T.........................~T', // y=14
  'T.........................~T', // y=15
  'T.::::::::::::::::::::::::BT', // y=16 South Fern Lane (doors at y=16)
  'TT..g....::::..::::....g..TT', // y=17 South Forest Approach (Fallen Elf Scout clue!)
  'TTTTTggTT::::TT::::TTggTTTTT', // y=18 Enchanted Forest Edge
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTT', // y=19 Deep Hantu Forest
]);

const KOTA_HUTAN_LAYOUT: TownMapLayout = {
  townId: 'kota_hutan',
  style: 'elven',
  width: 28,
  height: 20,
  spawnX: 13,
  spawnY: 10,
  gateTiles: [
    { x: 12, y: 1 },
    { x: 13, y: 1 },
    { x: 14, y: 1 },
    { x: 15, y: 1 },
  ],
  gateLabel: 'Hantu Forest Trail (World Map)',
  tiles: KOTA_HUTAN_GRID,
  buildings: [
    {
      buildingId: 'tavern',
      x: 2,
      y: 2,
      w: 5,
      h: 3,
      doorX: 4,
      doorY: 5,
      roofColor: '#2d6a58',
      roofHighlight: '#4ca68a',
      wallStyle: 'timber',
      shortLabel: 'Silverleaf Hall',
    },
    {
      buildingId: 'watch',
      x: 8,
      y: 2,
      w: 4,
      h: 3,
      doorX: 10,
      doorY: 5,
      roofColor: '#3d5a70',
      roofHighlight: '#5f87a6',
      wallStyle: 'palisade',
      shortLabel: 'Wardens',
    },
    {
      buildingId: 'bank',
      x: 16,
      y: 2,
      w: 4,
      h: 3,
      doorX: 18,
      doorY: 5,
      roofColor: '#7a6330',
      roofHighlight: '#b09148',
      wallStyle: 'stone',
      shortLabel: 'Vault',
    },
    {
      buildingId: 'temple',
      x: 21,
      y: 2,
      w: 4,
      h: 3,
      doorX: 23,
      doorY: 5,
      roofColor: '#3a7a78',
      roofHighlight: '#64bdb9',
      wallStyle: 'shrine',
      shortLabel: 'Quiet Way',
    },
    {
      buildingId: 'outfitter',
      x: 2,
      y: 8,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 11,
      roofColor: '#4c6e3d',
      roofHighlight: '#73a35d',
      wallStyle: 'timber',
      shortLabel: 'Bowyer',
    },
    {
      buildingId: 'emporium',
      x: 21,
      y: 8,
      w: 4,
      h: 3,
      doorX: 23,
      doorY: 11,
      roofColor: '#543c7a',
      roofHighlight: '#8361b8',
      wallStyle: 'shrine',
      shortLabel: 'Arcane',
    },
    {
      buildingId: 'apothecary',
      x: 2,
      y: 13,
      w: 4,
      h: 3,
      doorX: 4,
      doorY: 16,
      roofColor: '#2c7559',
      roofHighlight: '#48b087',
      wallStyle: 'timber',
      shortLabel: 'Herbalist',
    },
    {
      buildingId: 'house',
      x: 7,
      y: 13,
      w: 4,
      h: 3,
      doorX: 9,
      doorY: 16,
      roofColor: '#406954',
      roofHighlight: '#629c7e',
      wallStyle: 'manor',
      shortLabel: 'Tree-Manor',
    },
    {
      buildingId: 'carpenter',
      x: 12,
      y: 13,
      w: 4,
      h: 3,
      doorX: 14,
      doorY: 16,
      roofColor: '#6d5434',
      roofHighlight: '#9c784c',
      wallStyle: 'timber',
      shortLabel: 'Woodshaper',
    },
    {
      buildingId: 'mason',
      x: 17,
      y: 13,
      w: 4,
      h: 3,
      doorX: 19,
      doorY: 16,
      roofColor: '#566473',
      roofHighlight: '#7c90a6',
      wallStyle: 'stone',
      shortLabel: 'Stone Mason',
    },
    {
      buildingId: 'graveyard',
      x: 22,
      y: 13,
      w: 3,
      h: 3,
      doorX: 23,
      doorY: 16,
      roofColor: '#36454f',
      roofHighlight: '#546b7a',
      wallStyle: 'shrine',
      shortLabel: 'Fallen',
    },
  ],
  props: [
    { x: 11, y: 1, kind: 'lantern', solid: false },
    { x: 16, y: 1, kind: 'lantern', solid: false },
    { x: 14, y: 8, kind: 'fountain', solid: true, label: 'Starleaf Spring' },
    { x: 16, y: 8, kind: 'notice_board', solid: true, action: 'quests', label: 'Elven Council Petition Stone' },
    { x: 9, y: 7, kind: 'herb_garden', solid: false },
    { x: 18, y: 7, kind: 'herb_garden', solid: false },
    { x: 9, y: 11, kind: 'lantern', solid: false },
    { x: 18, y: 11, kind: 'lantern', solid: false },
    { x: 11, y: 17, kind: 'signpost', solid: true, action: 'map', label: 'Hantu Valley Trailhead' },
    { x: 21, y: 14, kind: 'gravestone', solid: true },
  ],
  streetNpcs: [
    { npcId: 'b7_rahasia', x: 13, y: 8 },
    { npcId: 'b7_elder_tala', x: 11, y: 9 },
    { npcId: 'b7_roadside_shrine', x: 15, y: 2 },
    { npcId: 'b7_fallen_elf_clue', x: 13, y: 17 },
  ],
  portals: [
    {
      dungeonId: 'temple_of_gray_mountain',
      depth: 1,
      x: 13,
      y: 2,
      label: 'Temple of Gray Mountain (F1)',
      sublabel: 'Follow the mountain path past the Roadside Shrine to the Silver Gates',
    },
  ],
};

export const TOWN_MAPS: Record<string, TownMapLayout> = {
  oakhaven: OAKHAVEN_LAYOUT,
  ironford_keep: IRONFORD_LAYOUT,
  borderlands_keep: BORDERLANDS_KEEP_LAYOUT,
  guidos_fort: GUIDOS_FORT_LAYOUT,
  specularum: SPECULARUM_LAYOUT,
  kota_hutan: KOTA_HUTAN_LAYOUT,
};

export function getTownMapLayout(townId: string): TownMapLayout {
  return TOWN_MAPS[townId] ?? OAKHAVEN_LAYOUT;
}

export function isBaseTownTileWalkable(tile: TownTileKind): boolean {
  return (
    tile === 'grass' ||
    tile === 'dirt_road' ||
    tile === 'cobble' ||
    tile === 'planks' ||
    tile === 'garden' ||
    tile === 'bridge'
  );
}

export function findBuildingPlotAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownBuildingPlot | null {
  for (const b of layout.buildings) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) {
      return b;
    }
  }
  return null;
}

export function findBuildingDoorAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownBuildingPlot | null {
  for (const b of layout.buildings) {
    if (b.doorX === x && b.doorY === y) return b;
  }
  return null;
}

/** Matches the exact recessed doorway tile on the building's front wall directly north of (doorX, doorY). */
export function findBuildingDoorwayAt(
  layout: TownMapLayout,
  x: number,
  y: number
): TownBuildingPlot | null {
  for (const b of layout.buildings) {
    const doorwayY = b.y + b.h - 1;
    if (b.doorX === x && doorwayY === y) return b;
  }
  return null;
}

export function isTownGateTile(layout: TownMapLayout, x: number, y: number): boolean {
  return layout.gateTiles.some((g) => g.x === x && g.y === y);
}

export function getActiveTownStreetNpcs(
  layout: TownMapLayout,
  town: TownState,
  flags: Record<string, boolean | number | string> | undefined
): TownStreetNpc[] {
  return layout.streetNpcs.filter((n) => {
    if (n.requireFlag && !flags?.[n.requireFlag]) return false;
    if (n.requireBuildingId && (town.buildings[n.requireBuildingId]?.level ?? 0) < 1) {
      return false;
    }
    return true;
  });
}

export function isTownTileWalkable(
  layout: TownMapLayout,
  town: TownState,
  flags: Record<string, boolean | number | string> | undefined,
  x: number,
  y: number
): boolean {
  if (x < 0 || y < 0 || x >= layout.width || y >= layout.height) return false;
  const tile = layout.tiles[y]?.[x];
  if (!tile || !isBaseTownTileWalkable(tile)) return false;

  // Built buildings block their footprint; unbuilt plots are open staked lots (walkable up to door)
  const bPlot = findBuildingPlotAt(layout, x, y);
  if (bPlot) {
    const bState = town.buildings[bPlot.buildingId];
    if (bState && (bState.level > 0 || bState.construction)) {
      return false;
    }
  }

  // Solid props block walking (lampposts never block movement)
  for (const p of layout.props) {
    if (p.solid && p.kind !== 'lantern' && p.x === x && p.y === y) return false;
  }

  // Street NPCs block walking (bumping them starts dialogue)
  const npcs = getActiveTownStreetNpcs(layout, town, flags);
  for (const n of npcs) {
    if (n.x === x && n.y === y) return false;
  }

  return true;
}

/** Simple BFS pathfinder for click-to-walk in town (returns steps excluding start). */
export function findTownPath(
  layout: TownMapLayout,
  town: TownState,
  flags: Record<string, boolean | number | string> | undefined,
  startX: number,
  startY: number,
  goalX: number,
  goalY: number,
  stopAdjacent = false
): Array<{ x: number; y: number }> | null {
  if (startX === goalX && startY === goalY) return [];
  if (stopAdjacent && Math.abs(startX - goalX) + Math.abs(startY - goalY) === 1) {
    return [];
  }

  const key = (x: number, y: number) => `${x},${y}`;
  const queue: Array<{ x: number; y: number }> = [{ x: startX, y: startY }];
  const parent = new Map<string, { x: number; y: number } | null>();
  parent.set(key(startX, startY), null);

  let found: { x: number; y: number } | null = null;
  const dirs = [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = key(nx, ny);
      if (parent.has(k)) continue;

      if (stopAdjacent && Math.abs(nx - goalX) + Math.abs(ny - goalY) === 1) {
        if (isTownTileWalkable(layout, town, flags, nx, ny)) {
          parent.set(k, cur);
          found = { x: nx, y: ny };
          break;
        }
      }

      if (!isTownTileWalkable(layout, town, flags, nx, ny)) continue;
      parent.set(k, cur);
      if (!stopAdjacent && nx === goalX && ny === goalY) {
        found = { x: nx, y: ny };
        break;
      }
      queue.push({ x: nx, y: ny });
    }
    if (found) break;
  }

  if (!found) return null;
  const path: Array<{ x: number; y: number }> = [];
  let cur: { x: number; y: number } | null = found;
  while (cur && !(cur.x === startX && cur.y === startY)) {
    path.push(cur);
    cur = parent.get(key(cur.x, cur.y)) ?? null;
  }
  path.reverse();
  return path;
}
