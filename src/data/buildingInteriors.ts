import {
  BuildingId,
  BuildingInteriorLayout,
  InteriorStation,
  InteriorTileKind,
  NpcDefinition,
} from '../engine/types';

function parseInteriorGrid(rows: string[]): InteriorTileKind[][] {
  const mapChar = (ch: string): InteriorTileKind => {
    switch (ch) {
      case '#':
        return 'wall';
      case ',':
        return 'stone_floor';
      case 'r':
        return 'carpet';
      case '=':
        return 'counter';
      case 'g':
        return 'grass_yard';
      case 'E':
        return 'exit_mat';
      case ' ':
        return 'void';
      case '.':
      default:
        return 'wood_floor';
    }
  };
  return rows.map((row) => Array.from(row).map(mapChar));
}

// ============================================================================
// 1. TAVERN INTERIOR (15x11) — Warm Hearth, Proprietor Bar, Tables & Recruits
// ============================================================================
const TAVERN_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'tavern',
  width: 15,
  height: 11,
  spawnX: 7,
  spawnY: 8,
  exitTiles: [
    { x: 6, y: 9 },
    { x: 7, y: 9 },
    { x: 8, y: 9 },
  ],
  wallStyle: 'timber',
  ambientRgb: '255, 178, 86',
  tiles: parseInteriorGrid([
    '###############', // y=0
    '#.............#', // y=1  Behind the bar (left) & Hearth alcove (right)
    '#..=====......#', // y=2  Innkeeper Bar Counter (x=3..7, y=2)
    '#.............#', // y=3  Front of Bar (stand 5,3)
    '#..rrr...rrr..#', // y=4  Common Room Dining Tables (West & East)
    '#..rrr...rrr..#', // y=5
    '#.............#', // y=6  Recruits & Hirelings Lounge (East)
    '#..rrr...rrr..#', // y=7  Lower Tables & Warm Rugs
    '#.............#', // y=8  Entry Landing (spawn 7,8)
    '######EEE######', // y=9  Exit Door to Town Streets
    '###############', // y=10
  ]),
  props: [
    { x: 1, y: 1, kind: 'barrel', solid: true },
    { x: 2, y: 1, kind: 'barrel', solid: true },
    { x: 11, y: 1, kind: 'hearth', solid: true, label: 'Crackling Tavern Hearth' },
    { x: 12, y: 1, kind: 'hearth', solid: true, label: 'Crackling Tavern Hearth' },
    { x: 13, y: 1, kind: 'bed', solid: true, label: 'Lodging Stair & Bunks' },
    { x: 3, y: 5, kind: 'table', solid: true, label: 'Tavern Table' },
    { x: 4, y: 5, kind: 'table', solid: true, label: 'Tavern Table' },
    { x: 10, y: 5, kind: 'table', solid: true, label: 'Adventurers’ Recruitment Table' },
    { x: 11, y: 5, kind: 'table', solid: true, label: 'Adventurers’ Recruitment Table' },
    { x: 3, y: 7, kind: 'table', solid: true, label: 'Corner Table' },
    { x: 4, y: 7, kind: 'table', solid: true, label: 'Corner Table' },
    { x: 1, y: 8, kind: 'candle_stand', solid: true },
    { x: 13, y: 8, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'tavern_bar',
      label: 'Innkeeper’s Bar — Rest, Carouse & Rumors',
      shortLabel: 'Bar & Lodging',
      x: 5,
      y: 2,
      standX: 5,
      standY: 3,
      keeperSprite: 'dwarf',
      keeperName: 'Innkeeper',
      keeperX: 5,
      keeperY: 1,
    },
    {
      id: 'tavern_recruits',
      label: 'Adventurer’s Table — Recruit Heroes & Hirelings',
      shortLabel: 'Recruits Table',
      x: 10,
      y: 5,
      standX: 9,
      standY: 5,
      keeperSprite: 'fighter',
      keeperName: 'Mercenary Captain',
      keeperX: 11,
      keeperY: 4,
    },
  ],
  npcSeats: [
    { x: 4, y: 1, preferProprietor: true }, // Behind bar beside proprietor!
    { x: 3, y: 4 }, // North side of NW table
    { x: 5, y: 5 }, // East side of NW table
    { x: 3, y: 6 }, // Between NW and SW tables
    { x: 2, y: 7 }, // West side of SW corner table
    { x: 5, y: 7 }, // East side of SW corner table
    { x: 12, y: 3 }, // Warming hands by the hearth
    { x: 12, y: 6 }, // Near recruitment lounge
  ],
};

const OAKHAVEN_TAVERN_INTERIOR: BuildingInteriorLayout = {
  ...TAVERN_INTERIOR,
  stations: [
    ...TAVERN_INTERIOR.stations,
    {
      id: 'cellar_trapdoor',
      label: 'Wine Cellar Trapdoor — Descend into The Rusty Torch Cellar (Lv 1)',
      shortLabel: 'Cellar Trapdoor',
      x: 9,
      y: 1,
      standX: 9,
      standY: 2,
      dungeonPortal: { dungeonId: 'rusty_torch_cellar', depth: 1 },
    },
  ],
};

// ============================================================================
// 2. OUTFITTER & SMITHY INTERIOR (13x10) — Arms Counter & Delver Supply Rack
// ============================================================================
const OUTFITTER_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'outfitter',
  width: 13,
  height: 10,
  spawnX: 6,
  spawnY: 7,
  exitTiles: [
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ],
  wallStyle: 'timber',
  ambientRgb: '255, 192, 108',
  tiles: parseInteriorGrid([
    '#############', // y=0
    '#...........#', // y=1  Armorer back counter
    '#..=======..#', // y=2  Quartermaster Counter
    '#...........#', // y=3
    '#...rrrrr...#', // y=4  Showroom Rug
    '#...rrrrr...#', // y=5
    '#...........#', // y=6
    '#...........#', // y=7  Spawn (6,7)
    '#####EEE#####', // y=8  Exit
    '#############', // y=9
  ]),
  props: [
    { x: 1, y: 1, kind: 'anvil', solid: true, label: 'Smith’s Anvil' },
    { x: 11, y: 1, kind: 'weapon_rack', solid: true, label: 'Weapon Rack' },
    { x: 1, y: 4, kind: 'armor_stand', solid: true, label: 'Armor Display' },
    { x: 1, y: 5, kind: 'weapon_rack', solid: true, label: 'Arms Rack' },
    { x: 11, y: 4, kind: 'barrel', solid: true, label: 'Delver’s Supply Barrels' },
    { x: 11, y: 5, kind: 'barrel', solid: true, label: 'Torches, Oil & Rations' },
    { x: 2, y: 7, kind: 'candle_stand', solid: true },
    { x: 10, y: 7, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'outfitter_arms',
      label: 'Armorer’s Counter — Buy Weapons, Armor & Sell Loot',
      shortLabel: 'Arms & Sell',
      x: 6,
      y: 2,
      standX: 6,
      standY: 3,
      keeperSprite: 'dwarf',
      keeperName: 'Quartermaster',
      keeperX: 6,
      keeperY: 1,
    },
    {
      id: 'outfitter_supplies',
      label: 'Delver’s Supply Rack — Torches, Oil, Rations & Gear',
      shortLabel: 'Supplies',
      x: 11,
      y: 4,
      standX: 10,
      standY: 4,
    },
  ],
  npcSeats: [
    { x: 5, y: 1, preferProprietor: true },
    { x: 2, y: 4 },
    { x: 9, y: 6 },
  ],
};

// ============================================================================
// 3. TEMPLE & CHAPEL INTERIOR (13x11) — Sacred Altar, Pews & Sage Lectern
// ============================================================================
const TEMPLE_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'temple',
  width: 13,
  height: 11,
  spawnX: 6,
  spawnY: 8,
  exitTiles: [
    { x: 5, y: 9 },
    { x: 6, y: 9 },
    { x: 7, y: 9 },
  ],
  wallStyle: 'shrine',
  ambientRgb: '188, 224, 255',
  tiles: parseInteriorGrid([
    '#############', // y=0
    '#,,,,rrr,,,,#', // y=1  Sanctuary Dais
    '#,,,,rrr,,,,#', // y=2  High Altar (6,2)
    '#,,,,,r,,,,,#', // y=3  Altar Step (stand 6,3)
    '#,,,,,r,,,,,#', // y=4  Central Nave Aisle
    '#,,,,,r,,,,,#', // y=5  Pews flanking nave
    '#,,,,,r,,,,,#', // y=6
    '#,,,,,r,,,,,#', // y=7
    '#,,,,,r,,,,,#', // y=8  Spawn (6,8)
    '#####EEE#####', // y=9  Exit
    '#############', // y=10
  ]),
  props: [
    { x: 6, y: 2, kind: 'altar', solid: true, label: 'High Altar of Dawn' },
    { x: 4, y: 1, kind: 'candle_stand', solid: true },
    { x: 8, y: 1, kind: 'candle_stand', solid: true },
    { x: 2, y: 4, kind: 'pew', solid: true },
    { x: 3, y: 4, kind: 'pew', solid: true },
    { x: 2, y: 6, kind: 'pew', solid: true },
    { x: 3, y: 6, kind: 'pew', solid: true },
    { x: 9, y: 4, kind: 'pew', solid: true },
    { x: 10, y: 4, kind: 'pew', solid: true },
    { x: 10, y: 6, kind: 'bookshelf', solid: true, label: 'Chapel Sage’s Reliquary' },
    { x: 10, y: 7, kind: 'scroll_desk', solid: true, label: 'Sage Identification Lectern' },
  ],
  stations: [
    {
      id: 'temple_altar',
      label: 'High Altar — Blessing of Dawn & Purify Curses',
      shortLabel: 'Altar & Bless',
      x: 6,
      y: 2,
      standX: 6,
      standY: 3,
      keeperSprite: 'cleric',
      keeperName: 'High Cleric',
      keeperX: 6,
      keeperY: 1,
    },
    {
      id: 'temple_sage',
      label: 'Chapel Sage’s Lectern — Identify Magic Relics',
      shortLabel: 'Identify Relics',
      x: 10,
      y: 7,
      standX: 9,
      standY: 7,
      keeperSprite: 'magic-user',
      keeperName: 'Chapel Sage',
      keeperX: 11,
      keeperY: 7,
    },
  ],
  npcSeats: [
    { x: 5, y: 2, preferProprietor: true },
    { x: 8, y: 3 },
    { x: 4, y: 7 },
  ],
};

// ============================================================================
// 4. BANK & VAULT INTERIOR (13x10) — Iron Vault Door & Teller Grille
// ============================================================================
const BANK_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'bank',
  width: 13,
  height: 10,
  spawnX: 6,
  spawnY: 7,
  exitTiles: [
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ],
  wallStyle: 'stone',
  ambientRgb: '255, 214, 118',
  tiles: parseInteriorGrid([
    '#############', // y=0
    '#,,,,,,,,,,,#', // y=1  Vault Room & Gold Coffers
    '#,,=======,,#', // y=2  Iron Teller Grille
    '#,,,,,,,,,,,#', // y=3  Teller Line (stand 6,3)
    '#,,,,rrr,,,,#', // y=4  Bank Lobby Carpet
    '#,,,,rrr,,,,#', // y=5
    '#,,,,,,,,,,,#', // y=6
    '#,,,,,,,,,,,#', // y=7  Spawn (6,7)
    '#####EEE#####', // y=8  Exit
    '#############', // y=9
  ]),
  props: [
    { x: 6, y: 1, kind: 'vault_door', solid: true, label: 'Reinforced Treasury Vault' },
    { x: 2, y: 1, kind: 'gold_chest', solid: true, label: 'Bullion Chest' },
    { x: 10, y: 1, kind: 'gold_chest', solid: true, label: 'Bullion Chest' },
    { x: 1, y: 4, kind: 'candle_stand', solid: true },
    { x: 11, y: 4, kind: 'candle_stand', solid: true },
    { x: 2, y: 6, kind: 'table', solid: true, label: 'Counting Desk' },
    { x: 10, y: 6, kind: 'table', solid: true, label: 'Ledger Desk' },
  ],
  stations: [
    {
      id: 'bank_teller',
      label: 'Bank Teller Grille — Deposit, Withdraw & Vault Upgrade',
      shortLabel: 'Bank Vault',
      x: 6,
      y: 2,
      standX: 6,
      standY: 3,
      keeperSprite: 'halfling',
      keeperName: 'Chief Teller',
      keeperX: 5,
      keeperY: 1,
    },
  ],
  npcSeats: [
    { x: 7, y: 1, preferProprietor: true },
    { x: 3, y: 6 },
    { x: 9, y: 6 },
  ],
};

// ============================================================================
// 5. ALCHEMIST APOTHECARY INTERIOR (11x9) — Bubbling Cauldron & Herb Counter
// ============================================================================
const APOTHECARY_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'apothecary',
  width: 11,
  height: 9,
  spawnX: 5,
  spawnY: 6,
  exitTiles: [
    { x: 4, y: 7 },
    { x: 5, y: 7 },
    { x: 6, y: 7 },
  ],
  wallStyle: 'timber',
  ambientRgb: '126, 238, 168',
  tiles: parseInteriorGrid([
    '###########', // y=0
    '#.........#', // y=1  Distillation Shelf
    '#..=====..#', // y=2  Apothecary Counter
    '#.........#', // y=3  Front of Counter (stand 5,3)
    '#...rrr...#', // y=4
    '#.........#', // y=5
    '#.........#', // y=6  Spawn (5,6)
    '####EEE####', // y=7  Exit
    '###########', // y=8
  ]),
  props: [
    { x: 2, y: 1, kind: 'cauldron', solid: true, label: 'Bubbling Alchemical Cauldron' },
    { x: 8, y: 1, kind: 'alchemy_table', solid: true, label: 'Retort & Herb Rack' },
    { x: 1, y: 4, kind: 'bookshelf', solid: true, label: 'Herbal Compendiums' },
    { x: 9, y: 4, kind: 'barrel', solid: true, label: 'Dried Moss & Glass Phials' },
    { x: 1, y: 6, kind: 'candle_stand', solid: true },
    { x: 9, y: 6, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'apothecary_counter',
      label: 'Apothecary Counter — Brew Healing & Antidote Elixirs',
      shortLabel: 'Potions & Brews',
      x: 5,
      y: 2,
      standX: 5,
      standY: 3,
      keeperSprite: 'elf',
      keeperName: 'Master Herbalist',
      keeperX: 5,
      keeperY: 1,
    },
  ],
  npcSeats: [
    { x: 6, y: 1, preferProprietor: true },
    { x: 2, y: 5 },
  ],
};

// ============================================================================
// 6. ARCANE EMPORIUM INTERIOR (13x10) — Magic Curio Circle & Scriptorium Desk
// ============================================================================
const EMPORIUM_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'emporium',
  width: 13,
  height: 10,
  spawnX: 6,
  spawnY: 7,
  exitTiles: [
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ],
  wallStyle: 'manor',
  ambientRgb: '186, 138, 255',
  tiles: parseInteriorGrid([
    '#############', // y=0
    '#,,,,,,,,,,,#', // y=1  Arcane Bookshelves
    '#,,=======,,#', // y=2  Curio Display Counter
    '#,,,,,,,,,,,#', // y=3  Front of Curio Case (stand 6,3)
    '#,,,,rrr,,,,#', // y=4  Glowing Rune Circle
    '#,,,,rrr,,,,#', // y=5
    '#,,,,,,,,,,,#', // y=6
    '#,,,,,,,,,,,#', // y=7  Spawn (6,7)
    '#####EEE#####', // y=8  Exit
    '#############', // y=9
  ]),
  props: [
    { x: 1, y: 1, kind: 'bookshelf', solid: true, label: 'Grimoire Shelf' },
    { x: 11, y: 1, kind: 'bookshelf', solid: true, label: 'Planar Atlas' },
    { x: 6, y: 4, kind: 'arcane_circle', solid: false, label: 'Arcane Identification Circle' },
    { x: 2, y: 5, kind: 'scroll_desk', solid: true, label: 'Scroll Scriptorium Desk' },
    { x: 10, y: 5, kind: 'gold_chest', solid: true, label: 'Curio Display Case' },
    { x: 1, y: 7, kind: 'candle_stand', solid: true },
    { x: 11, y: 7, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'emporium_curios',
      label: 'Curio Counter — Rare Magic Artifacts & Emporium Upgrade',
      shortLabel: 'Magic Curios',
      x: 6,
      y: 2,
      standX: 6,
      standY: 3,
      keeperSprite: 'elf',
      keeperName: 'Arcane Curio Keeper',
      keeperX: 6,
      keeperY: 1,
    },
    {
      id: 'emporium_scribe',
      label: 'Scroll Scriptorium — Scribe Arcane & Divine Spell Scrolls',
      shortLabel: 'Scribe Scrolls',
      x: 2,
      y: 5,
      standX: 3,
      standY: 5,
    },
  ],
  npcSeats: [
    { x: 5, y: 1, preferProprietor: true },
    { x: 9, y: 6 },
  ],
};

// ============================================================================
// 7. TOWN WATCH & GARRISON INTERIOR (13x10) — Tactical War Table & Armory
// ============================================================================
const WATCH_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'watch',
  width: 13,
  height: 10,
  spawnX: 6,
  spawnY: 7,
  exitTiles: [
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ],
  wallStyle: 'stone',
  ambientRgb: '255, 198, 118',
  tiles: parseInteriorGrid([
    '#############', // y=0
    '#,,,,,,,,,,,#', // y=1
    '#,,,,,,,,,,,#', // y=2
    '#,,,,rrr,,,,#', // y=3  War Map Carpet
    '#,,,,rrr,,,,#', // y=4
    '#,,,,,,,,,,,#', // y=5
    '#,,,,,,,,,,,#', // y=6
    '#,,,,,,,,,,,#', // y=7  Spawn (6,7)
    '#####EEE#####', // y=8  Exit
    '#############', // y=9
  ]),
  props: [
    { x: 5, y: 3, kind: 'war_table', solid: true, label: 'Borderlands Threat War Table' },
    { x: 6, y: 3, kind: 'war_table', solid: true, label: 'Borderlands Threat War Table' },
    { x: 7, y: 3, kind: 'war_table', solid: true, label: 'Borderlands Threat War Table' },
    { x: 1, y: 1, kind: 'weapon_rack', solid: true },
    { x: 2, y: 1, kind: 'armor_stand', solid: true },
    { x: 10, y: 1, kind: 'weapon_rack', solid: true },
    { x: 11, y: 1, kind: 'armor_stand', solid: true },
    { x: 1, y: 6, kind: 'candle_stand', solid: true },
    { x: 11, y: 6, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'watch_table',
      label: 'Captain’s War Table — Dispatch Daily Patrol & Upgrade Watch',
      shortLabel: 'Watch Patrols',
      x: 6,
      y: 3,
      standX: 6,
      standY: 4,
      keeperSprite: 'fighter',
      keeperName: 'Watch Sergeant',
      keeperX: 6,
      keeperY: 2,
    },
  ],
  npcSeats: [
    { x: 5, y: 2, preferProprietor: true },
    { x: 8, y: 2 },
    { x: 3, y: 5 },
  ],
};

// ============================================================================
// 8. ADVENTURER'S ESTATE INTERIOR (15x11) — Hearth, Armory Chest & Hero Bench
// ============================================================================
const HOUSE_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'house',
  width: 15,
  height: 11,
  spawnX: 7,
  spawnY: 8,
  exitTiles: [
    { x: 6, y: 9 },
    { x: 7, y: 9 },
    { x: 8, y: 9 },
  ],
  wallStyle: 'manor',
  ambientRgb: '255, 198, 120',
  tiles: parseInteriorGrid([
    '###############', // y=0
    '#.............#', // y=1  Trophy Wall & Hearth
    '#.............#', // y=2
    '#..rrr...rrr..#', // y=3  Armory Wing (West) & Resting Quarters (East)
    '#..rrr...rrr..#', // y=4
    '#.............#', // y=5
    '#....rrrrr....#', // y=6  Reserve Hero Hall
    '#....rrrrr....#', // y=7
    '#.............#', // y=8  Spawn (7,8)
    '######EEE######', // y=9  Exit
    '###############', // y=10
  ]),
  props: [
    { x: 6, y: 1, kind: 'trophy_mount', solid: true, label: 'Boss Trophy Wall' },
    { x: 7, y: 1, kind: 'hearth', solid: true, label: 'Estate Stone Hearth' },
    { x: 8, y: 1, kind: 'trophy_mount', solid: true, label: 'Boss Trophy Wall' },
    { x: 2, y: 3, kind: 'stash_chest', solid: true, label: 'Estate Armory Chest (0 cn)' },
    { x: 1, y: 4, kind: 'weapon_rack', solid: true },
    { x: 12, y: 3, kind: 'bed', solid: true, label: 'Adventurer’s Quarters' },
    { x: 13, y: 3, kind: 'bed', solid: true, label: 'Adventurer’s Quarters' },
    { x: 7, y: 6, kind: 'table', solid: true, label: 'Reserve Hero Bench & Strategy Table' },
    { x: 1, y: 8, kind: 'candle_stand', solid: true },
    { x: 13, y: 8, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'house_stash',
      label: 'Estate Armory Chest — 0 cn Local Gear Storage',
      shortLabel: 'Armory Stash',
      x: 2,
      y: 3,
      standX: 3,
      standY: 3,
    },
    {
      id: 'house_rest',
      label: 'Estate Hearth & Beds — Free Rest, Pantry & Manor Upgrades',
      shortLabel: 'Rest & Manor',
      x: 12,
      y: 3,
      standX: 11,
      standY: 3,
    },
    {
      id: 'house_roster',
      label: 'Reserve Hero Table — Swap Off-Duty Heroes (Lv 2+)',
      shortLabel: 'Reserve Bench',
      x: 7,
      y: 6,
      standX: 7,
      standY: 7,
    },
  ],
  npcSeats: [
    { x: 5, y: 6 },
    { x: 9, y: 6 },
    { x: 6, y: 5 },
    { x: 8, y: 5 },
  ],
};

// ============================================================================
// 9. HALL OF THE FALLEN (13x10) — Quiet Memorial Courtyard & Gravestones
// ============================================================================
const GRAVEYARD_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'graveyard',
  width: 13,
  height: 10,
  spawnX: 6,
  spawnY: 7,
  exitTiles: [
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ],
  wallStyle: 'stone',
  ambientRgb: '150, 188, 232',
  tiles: parseInteriorGrid([
    '#############', // y=0
    '#gggg,,,gggg#', // y=1  Memorial Obelisk
    '#gggg,,,gggg#', // y=2
    '#gggg,,,gggg#', // y=3
    '#gg,,,,,,,gg#', // y=4
    '#gggg,,,gggg#', // y=5
    '#gggg,,,gggg#', // y=6
    '#,,,,...,,,,#', // y=7  Spawn (6,7)
    '#####EEE#####', // y=8  Exit Gate
    '#############', // y=9
  ]),
  props: [
    { x: 6, y: 2, kind: 'altar', solid: true, label: 'Memorial Obelisk of the Fallen' },
    { x: 2, y: 2, kind: 'gravestone', solid: true },
    { x: 3, y: 2, kind: 'gravestone', solid: true },
    { x: 9, y: 2, kind: 'gravestone', solid: true },
    { x: 10, y: 2, kind: 'gravestone', solid: true },
    { x: 2, y: 5, kind: 'gravestone', solid: true },
    { x: 3, y: 5, kind: 'gravestone', solid: true },
    { x: 9, y: 5, kind: 'gravestone', solid: true },
    { x: 10, y: 5, kind: 'gravestone', solid: true },
    { x: 4, y: 7, kind: 'candle_stand', solid: true },
    { x: 8, y: 7, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'graveyard_memorial',
      label: 'Memorial Obelisk — Honor Fallen Heroes & Retainers',
      shortLabel: 'Memorial Roll',
      x: 6,
      y: 2,
      standX: 6,
      standY: 3,
    },
  ],
  npcSeats: [{ x: 5, y: 3 }],
};

// ============================================================================
// 10. CARPENTER'S WORKSHOP (11x9) — Sawhorse, Timber Planks & Drafting Bench
// ============================================================================
const CARPENTER_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'carpenter',
  width: 11,
  height: 9,
  spawnX: 5,
  spawnY: 6,
  exitTiles: [
    { x: 4, y: 7 },
    { x: 5, y: 7 },
    { x: 6, y: 7 },
  ],
  wallStyle: 'timber',
  ambientRgb: '255, 198, 118',
  tiles: parseInteriorGrid([
    '###########', // y=0
    '#.........#', // y=1  Master Carpenter & Lumber Rack
    '#..=====..#', // y=2  Drafting Counter
    '#.........#', // y=3  Standing Spot (5,3)
    '#...rrr...#', // y=4
    '#.........#', // y=5
    '#.........#', // y=6  Spawn (5,6)
    '####EEE####', // y=7  Exit
    '###########', // y=8
  ]),
  props: [
    { x: 1, y: 1, kind: 'sawhorse', solid: true, label: 'Timber Sawhorse & Planks' },
    { x: 9, y: 1, kind: 'drafting_bench', solid: true, label: 'Timber Framing Blueprints' },
    { x: 1, y: 4, kind: 'sawhorse', solid: true, label: 'Seasoned Oak Beams' },
    { x: 9, y: 4, kind: 'barrel', solid: true, label: 'Iron Nails & Pegs' },
    { x: 1, y: 6, kind: 'candle_stand', solid: true },
    { x: 9, y: 6, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'carpenter_bench',
      label: 'Master Carpenter’s Bench — Timber Construction (Lv 0→2)',
      shortLabel: 'Timber Projects',
      x: 5,
      y: 2,
      standX: 5,
      standY: 3,
      keeperSprite: 'porter',
      keeperName: 'Master Carpenter',
      keeperX: 5,
      keeperY: 1,
    },
  ],
  npcSeats: [{ x: 6, y: 1, preferProprietor: true }],
};

// ============================================================================
// 11. STONE MASON'S YARD (11x9) — Quarried Blocks, Chisel Bench & Masonry Plans
// ============================================================================
const MASON_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'mason',
  width: 11,
  height: 9,
  spawnX: 5,
  spawnY: 6,
  exitTiles: [
    { x: 4, y: 7 },
    { x: 5, y: 7 },
    { x: 6, y: 7 },
  ],
  wallStyle: 'stone',
  ambientRgb: '188, 212, 245',
  tiles: parseInteriorGrid([
    '###########', // y=0
    '#,,,,,,,,,#', // y=1  Master Mason & Dressed Stone
    '#,,=====,,#', // y=2  Masonry Blueprint Counter
    '#,,,,,,,,,#', // y=3  Standing Spot (5,3)
    '#,,,rrr,,,#', // y=4
    '#,,,,,,,,,#', // y=5
    '#,,,,,,,,,#', // y=6  Spawn (5,6)
    '####EEE####', // y=7  Exit
    '###########', // y=8
  ]),
  props: [
    { x: 1, y: 1, kind: 'stone_block', solid: true, label: 'Quarried Granite Blocks' },
    { x: 9, y: 1, kind: 'drafting_bench', solid: true, label: 'Stone Fortification Plans' },
    { x: 1, y: 4, kind: 'stone_block', solid: true, label: 'Carved Archway Stones' },
    { x: 9, y: 4, kind: 'anvil', solid: true, label: 'Mason’s Chisel & Mallet' },
    { x: 1, y: 6, kind: 'candle_stand', solid: true },
    { x: 9, y: 6, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'mason_desk',
      label: 'Master Mason’s Desk — Stone Conversions (Lv 3 & Stone Fortifications)',
      shortLabel: 'Stone Masonry',
      x: 5,
      y: 2,
      standX: 5,
      standY: 3,
      keeperSprite: 'dwarf',
      keeperName: 'Master Stone Mason',
      keeperX: 5,
      keeperY: 1,
    },
  ],
  npcSeats: [{ x: 6, y: 1, preferProprietor: true }],
};

// ============================================================================
// 12. BLACKSMITH & ARMORER FORGE (13x10) — Roaring Forge, Anvil & Weapon Racks
// ============================================================================
const BLACKSMITH_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'blacksmith',
  width: 13,
  height: 10,
  spawnX: 6,
  spawnY: 7,
  exitTiles: [
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ],
  wallStyle: 'stone',
  ambientRgb: '255, 132, 54',
  tiles: parseInteriorGrid([
    '#############',
    '#,,,,,,,,,,,#',
    '#,,====,,,,,#',
    '#,,,,,,,,,,,#',
    '#,,,,,,,,,,,#',
    '#,,,,,,,,,,,#',
    '#,,,,,,,,,,,#',
    '#,,,,,,,,,,,#',
    '#####EEE#####',
    '#############',
  ]),
  props: [
    { x: 1, y: 1, kind: 'hearth', solid: true, label: 'Blazing Coal Forge' },
    { x: 2, y: 1, kind: 'hearth', solid: true, label: 'Blazing Coal Forge' },
    { x: 9, y: 2, kind: 'anvil', solid: true, label: 'Master Anvil' },
    { x: 11, y: 1, kind: 'weapon_rack', solid: true, label: 'Silvered Blades Rack' },
    { x: 11, y: 4, kind: 'armor_stand', solid: true, label: 'Masterwork Plate Stand' },
    { x: 1, y: 5, kind: 'barrel', solid: true, label: 'Quenching Trough' },
    { x: 1, y: 7, kind: 'weapon_rack', solid: true },
  ],
  stations: [
    {
      id: 'forge_anvil',
      label: 'Master Blacksmith’s Forge — Silver-Plating, Shield Repair & Masterwork',
      shortLabel: 'Forge & Anvil',
      x: 5,
      y: 2,
      standX: 5,
      standY: 3,
      keeperSprite: 'dwarf',
      keeperName: 'Master Blacksmith',
      keeperX: 5,
      keeperY: 1,
    },
  ],
  npcSeats: [
    { x: 4, y: 1, preferProprietor: true },
    { x: 8, y: 4 },
  ],
};

// ============================================================================
// 13. BAKERY & PROVISIONER (13x10) — Brick Bread Ovens, Flour Barrels & Pitch
// ============================================================================
const BAKERY_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'bakery',
  width: 13,
  height: 10,
  spawnX: 6,
  spawnY: 7,
  exitTiles: [
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ],
  wallStyle: 'timber',
  ambientRgb: '255, 198, 108',
  tiles: parseInteriorGrid([
    '#############',
    '#...........#',
    '#..=====....#',
    '#...........#',
    '#..rrr.rrr..#',
    '#..rrr.rrr..#',
    '#...........#',
    '#...........#',
    '#####EEE#####',
    '#############',
  ]),
  props: [
    { x: 10, y: 1, kind: 'hearth', solid: true, label: 'Brick Bread Oven' },
    { x: 11, y: 1, kind: 'hearth', solid: true, label: 'Brick Bread Oven' },
    { x: 1, y: 1, kind: 'barrel', solid: true, label: 'Flour & Grain Barrels' },
    { x: 2, y: 1, kind: 'barrel', solid: true },
    { x: 3, y: 5, kind: 'table', solid: true, label: 'Fresh Loaves & Trail Rations' },
    { x: 9, y: 5, kind: 'table', solid: true, label: 'Torch Pitch & Ale Casks' },
    { x: 11, y: 7, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'bakery_counter',
      label: 'Baker’s Counter — Hearty Trail Rations, Torch Pitch & Campfire Ale',
      shortLabel: 'Bakery Counter',
      x: 5,
      y: 2,
      standX: 5,
      standY: 3,
      keeperSprite: 'halfling',
      keeperName: 'Master Baker',
      keeperX: 5,
      keeperY: 1,
    },
  ],
  npcSeats: [
    { x: 4, y: 1, preferProprietor: true },
    { x: 8, y: 4 },
  ],
};

// ============================================================================
// 14. RESIDENTIAL COTTAGE / TOWNHOUSE / STONE MANOR (11x9)
// ============================================================================
function makeCottageInterior(buildingId: 'cottage_1' | 'cottage_2' | 'cottage_3' | 'cottage_4'): BuildingInteriorLayout {
  return {
    buildingId,
    width: 11,
    height: 9,
    spawnX: 5,
    spawnY: 6,
    exitTiles: [
      { x: 4, y: 7 },
      { x: 5, y: 7 },
      { x: 6, y: 7 },
    ],
    wallStyle: 'timber',
    ambientRgb: '255, 196, 118',
    tiles: parseInteriorGrid([
      '###########',
      '#.........#',
      '#..rrrrr..#',
      '#..rrrrr..#',
      '#..rrrrr..#',
      '#.........#',
      '#.........#',
      '####EEE####',
      '###########',
    ]),
    props: [
      { x: 5, y: 1, kind: 'hearth', solid: true, label: 'Warm Cottage Hearth' },
      { x: 1, y: 1, kind: 'bed', solid: true },
      { x: 9, y: 1, kind: 'bookshelf', solid: true },
      { x: 3, y: 3, kind: 'table', solid: true, label: 'Family Dining Table' },
      { x: 1, y: 5, kind: 'barrel', solid: true },
      { x: 9, y: 5, kind: 'candle_stand', solid: true },
    ],
    stations: [
      {
        id: 'cottage_hearth',
        label: 'Settler’s Hearth — Residents, Weekly Rent & Housing Tier',
        shortLabel: 'Settler’s Hearth',
        x: 5,
        y: 2,
        standX: 5,
        standY: 3,
        keeperSprite: 'halfling',
        keeperName: 'Town Settler',
        keeperX: 6,
        keeperY: 2,
      },
    ],
    npcSeats: [
      { x: 4, y: 2 },
      { x: 7, y: 4 },
    ],
  };
}

// ============================================================================
// 15. STABLES & COACH HOUSE (13x10) — Tack, Pack Mules & Express Stagecoach
// ============================================================================
const STABLES_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'stables',
  width: 13,
  height: 10,
  spawnX: 6,
  spawnY: 7,
  exitTiles: [
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ],
  wallStyle: 'timber',
  ambientRgb: '255, 206, 128',
  tiles: parseInteriorGrid([
    '#############', // y=0
    '#...........#', // y=1  Stablemaster & Tack Room
    '#..ccccccc..#', // y=2  Coach Dispatch Desk
    '#...........#', // y=3
    '#.,,,,,,,,..#', // y=4  Cobblestone Carriage Bay
    '#.,,,,,,,,..#', // y=5
    '#...........#', // y=6
    '#...........#', // y=7  Spawn (6,7)
    '#####EEE#####', // y=8  Exit
    '#############', // y=9
  ]),
  props: [
    { x: 1, y: 1, kind: 'barrel', solid: true, label: 'Oats & Hay Barrels' },
    { x: 11, y: 1, kind: 'barrel', solid: true },
    { x: 1, y: 4, kind: 'stash_chest', solid: true, label: 'Saddlebags & Harness' },
    { x: 11, y: 4, kind: 'stash_chest', solid: true, label: 'Coach Supplies' },
    { x: 1, y: 6, kind: 'candle_stand', solid: true },
    { x: 11, y: 6, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'stables_yard',
      label: 'Coachmaster’s Desk — Pack Mule, Escorts & Express Stagecoach',
      shortLabel: 'Stables & Coach',
      x: 6,
      y: 2,
      standX: 6,
      standY: 3,
      keeperSprite: 'porter',
      keeperName: 'Stablemaster',
      keeperX: 6,
      keeperY: 1,
    },
  ],
  npcSeats: [
    { x: 4, y: 1, preferProprietor: true },
    { x: 9, y: 4 },
  ],
};

// ============================================================================
// 16. MAGE'S TOWER (13x11) — Scriptorium, Spellbooks & Arcane Waygate
// ============================================================================
const MAGE_TOWER_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'mage_tower',
  width: 13,
  height: 11,
  spawnX: 6,
  spawnY: 8,
  exitTiles: [
    { x: 5, y: 9 },
    { x: 6, y: 9 },
    { x: 7, y: 9 },
  ],
  wallStyle: 'stone',
  ambientRgb: '155, 185, 255',
  tiles: parseInteriorGrid([
    '#############', // y=0
    '#,,,,,,,,,,,#', // y=1  Arcane Grimoire Library
    '#,,rrrrrrr,,#', // y=2  Summoning & Waygate Rug
    '#,,rrrrrrr,,#', // y=3
    '#,,rrrrrrr,,#', // y=4
    '#,,,,,,,,,,,#', // y=5
    '#,,,rrrrr,,,#', // y=6
    '#,,,,,,,,,,,#', // y=7
    '#,,,,,,,,,,,#', // y=8  Spawn (6,8)
    '#####EEE#####', // y=9  Exit
    '#############', // y=10
  ]),
  props: [
    { x: 1, y: 1, kind: 'bookshelf', solid: true, label: 'Tomes of the First Circle' },
    { x: 2, y: 1, kind: 'bookshelf', solid: true },
    { x: 10, y: 1, kind: 'bookshelf', solid: true, label: 'Tomes of the Third Circle' },
    { x: 11, y: 1, kind: 'bookshelf', solid: true },
    { x: 6, y: 2, kind: 'scroll_desk', solid: true, label: 'Archmage’s Scriptorium Desk' },
    { x: 6, y: 6, kind: 'arcane_circle', solid: false, label: 'Arcane Waygate Sigil' },
    { x: 3, y: 5, kind: 'candle_stand', solid: true },
    { x: 9, y: 5, kind: 'candle_stand', solid: true },
    { x: 1, y: 7, kind: 'bookshelf', solid: true },
    { x: 11, y: 7, kind: 'bookshelf', solid: true },
  ],
  stations: [
    {
      id: 'mage_study',
      label: 'Scriptorium & Waygate — Arcane Scrolls, Spellbook Scribing & Teleport',
      shortLabel: 'Arcane Study',
      x: 6,
      y: 2,
      standX: 6,
      standY: 3,
      keeperSprite: 'magic-user',
      keeperName: 'Tower Magus',
      keeperX: 6,
      keeperY: 1,
    },
  ],
  npcSeats: [
    { x: 4, y: 1, preferProprietor: true },
    { x: 8, y: 1 },
  ],
};

// ============================================================================
// 17. MARKET SQUARE & TRADE GUILDHALL (15x10) — Appraisals, Tariffs & Exotics
// ============================================================================
const MARKET_HALL_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'market_hall',
  width: 15,
  height: 10,
  spawnX: 7,
  spawnY: 7,
  exitTiles: [
    { x: 6, y: 8 },
    { x: 7, y: 8 },
    { x: 8, y: 8 },
  ],
  wallStyle: 'manor',
  ambientRgb: '255, 214, 134',
  tiles: parseInteriorGrid([
    '###############', // y=0
    '#.............#', // y=1  Guild Scales & Ledgers
    '#..ccccccccc..#', // y=2  Merchant Exchange Counter
    '#.............#', // y=3
    '#...rrrrrrr...#', // y=4  Trade Floor
    '#...rrrrrrr...#', // y=5
    '#.............#', // y=6
    '#.............#', // y=7  Spawn (7,7)
    '######EEE######', // y=8  Exit
    '###############', // y=9
  ]),
  props: [
    { x: 1, y: 1, kind: 'stash_chest', solid: true, label: 'Silk & Spice Chests' },
    { x: 13, y: 1, kind: 'gold_chest', solid: true, label: 'Guild Bullion Chests' },
    { x: 2, y: 5, kind: 'barrel', solid: true },
    { x: 12, y: 5, kind: 'barrel', solid: true },
    { x: 1, y: 7, kind: 'candle_stand', solid: true },
    { x: 13, y: 7, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'market_counter',
      label: 'Trade Guild Exchange — Sell Bonus, Weekly Tariffs & Exotic Stock',
      shortLabel: 'Trade Exchange',
      x: 7,
      y: 2,
      standX: 7,
      standY: 3,
      keeperSprite: 'dwarf',
      keeperName: 'Guild Factor',
      keeperX: 7,
      keeperY: 1,
    },
  ],
  npcSeats: [
    { x: 5, y: 1, preferProprietor: true },
    { x: 9, y: 1 },
  ],
};

// ============================================================================
// 18. TOWN WALLS & GATEHOUSE BARRACKS (13x10) — Fortifications & Threat Ward
// ============================================================================
const WALLS_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'walls',
  width: 13,
  height: 10,
  spawnX: 6,
  spawnY: 7,
  exitTiles: [
    { x: 5, y: 8 },
    { x: 6, y: 8 },
    { x: 7, y: 8 },
  ],
  wallStyle: 'stone',
  ambientRgb: '255, 186, 110',
  tiles: parseInteriorGrid([
    '#############', // y=0
    '#,,,,,,,,,,,#', // y=1  Rampart Portcullis Winch
    '#,,,,,,,,,,,#', // y=2
    '#,,,rrrrr,,,#', // y=3  Gate Captain's Map Table
    '#,,,rrrrr,,,#', // y=4
    '#,,,,,,,,,,,#', // y=5
    '#,,,,,,,,,,,#', // y=6
    '#,,,,,,,,,,,#', // y=7  Spawn (6,7)
    '#####EEE#####', // y=8  Exit
    '#############', // y=9
  ]),
  props: [
    { x: 1, y: 1, kind: 'weapon_rack', solid: true, label: 'Gatehouse Halberds' },
    { x: 2, y: 1, kind: 'armor_stand', solid: true },
    { x: 10, y: 1, kind: 'armor_stand', solid: true },
    { x: 11, y: 1, kind: 'weapon_rack', solid: true },
    { x: 6, y: 3, kind: 'war_table', solid: true, label: 'Rampart Defense Plans' },
    { x: 1, y: 6, kind: 'candle_stand', solid: true },
    { x: 11, y: 6, kind: 'candle_stand', solid: true },
  ],
  stations: [
    {
      id: 'walls_battlement',
      label: 'Gatehouse Defense Table — Fortifications, Threat Reduction & Garrison',
      shortLabel: 'Rampart Command',
      x: 6,
      y: 3,
      standX: 6,
      standY: 4,
      keeperSprite: 'fighter',
      keeperName: 'Gate Captain',
      keeperX: 6,
      keeperY: 2,
    },
  ],
  npcSeats: [
    { x: 5, y: 2, preferProprietor: true },
    { x: 8, y: 2 },
  ],
};

// Custom N1 Interior for #6 The Golden Grain Inn (Orlane):
// Shady taproom with Bertram Beswill behind the bar & the Rug-Hidden Cellar Trapdoor in the back room!
const GOLDEN_GRAIN_INTERIOR: BuildingInteriorLayout = {
  buildingId: 'cottage_4',
  width: 12,
  height: 9,
  spawnX: 5,
  spawnY: 6,
  exitTiles: [
    { x: 5, y: 7 },
    { x: 6, y: 7 },
  ],
  wallStyle: 'timber',
  ambientRgb: '220, 148, 72',
  tiles: parseInteriorGrid([
    '############', // y=0
    '#..f....#.r#', // y=1  Bertram behind the bar (x=4,y=1) · Back room rug-hidden trapdoor (x=10,y=1)
    '#CCCCCC.#..#', // y=2  Taproom bar counter
    '#..........#', // y=3  Open doorway into the east backroom
    '#..r.r..#..#', // y=4  Dim taproom tables & stained rug
    '#..r.r..#..#', // y=5
    '#.......#..#', // y=6
    '#####EE#####', // y=7  Front door back onto Main Road
    '############', // y=8
  ]),
  props: [
    { x: 2, y: 1, kind: 'barrel', solid: true, label: 'Cask of Drugged House Ale' },
    { x: 6, y: 1, kind: 'barrel', solid: true },
    { x: 3, y: 4, kind: 'table', solid: true },
    { x: 5, y: 4, kind: 'table', solid: true },
    { x: 1, y: 5, kind: 'hearth', solid: true, label: 'Smoky Hearth' },
    { x: 9, y: 1, kind: 'candle_stand', solid: false, label: 'Flickering Tallow Candle' },
    { x: 9, y: 5, kind: 'bed', solid: true, label: 'Ambush Guest Bed' },
  ],
  stations: [
    {
      id: 'cottage_hearth',
      label: 'Golden Grain Taproom Bar (Speak to Bertram Beswill)',
      shortLabel: 'Taproom Bar',
      x: 4,
      y: 2,
      standX: 4,
      standY: 3,
      keeperSprite: 'thief',
      keeperName: 'Bertram Beswill',
      keeperX: 4,
      keeperY: 1,
    },
    {
      id: 'cellar_trapdoor',
      label: 'Rug-Hidden Cellar Trapdoor — Descend into Cult Tunnels (N1)',
      shortLabel: 'Cellar Trapdoor',
      x: 10,
      y: 1,
      standX: 10,
      standY: 2,
      dungeonPortal: { dungeonId: 'orlane_cult_hq', depth: 1 },
    },
  ],
  npcSeats: [
    { x: 4, y: 1, preferProprietor: true },
    { x: 2, y: 4 },
    { x: 6, y: 4 },
  ],
};

export const BUILDING_INTERIORS: Record<BuildingId, BuildingInteriorLayout> = {
  tavern: TAVERN_INTERIOR,
  outfitter: OUTFITTER_INTERIOR,
  temple: TEMPLE_INTERIOR,
  bank: BANK_INTERIOR,
  apothecary: APOTHECARY_INTERIOR,
  emporium: EMPORIUM_INTERIOR,
  watch: WATCH_INTERIOR,
  house: HOUSE_INTERIOR,
  graveyard: GRAVEYARD_INTERIOR,
  carpenter: CARPENTER_INTERIOR,
  mason: MASON_INTERIOR,
  blacksmith: BLACKSMITH_INTERIOR,
  bakery: BAKERY_INTERIOR,
  cottage_1: makeCottageInterior('cottage_1'),
  cottage_2: makeCottageInterior('cottage_2'),
  cottage_3: makeCottageInterior('cottage_3'),
  cottage_4: makeCottageInterior('cottage_4'),
  stables: STABLES_INTERIOR,
  mage_tower: MAGE_TOWER_INTERIOR,
  market_hall: MARKET_HALL_INTERIOR,
  walls: WALLS_INTERIOR,
};

export function getBuildingInterior(buildingId: BuildingId, townId?: string): BuildingInteriorLayout {
  if (townId === 'oakhaven' && buildingId === 'tavern') {
    return OAKHAVEN_TAVERN_INTERIOR;
  }
  if (townId === 'orlane' && buildingId === 'cottage_4') {
    return GOLDEN_GRAIN_INTERIOR;
  }
  return BUILDING_INTERIORS[buildingId];
}

export interface PlacedInteriorNpc {
  npc: NpcDefinition;
  x: number;
  y: number;
  /** If seated behind a counter (y=1), players can also talk from y=3 across the counter! */
  acrossCounterY?: number;
}

/** Returns true when an NPC's name or title marks them as a building's proprietor/keeper. */
export function isProprietorNpc(n: NpcDefinition): boolean {
  if (n.id.startsWith('__proprietor__:')) return true;
  return /innkeeper|barkeep|keeper|armorer|outfitter|curate|priest|cleric|castellan|captain|warden|duke|vintner|baron|baker|banker|teller|blacksmith|smith|apothecary|alchemist|stablemaster|carpenter|mason|archmage|merchant|quartermaster|proprietor|master/i.test(
    `${n.name} ${n.title}`
  );
}

/** Places all NPCs belonging to a town's building onto its interior seats/bar slots cleanly. */
export function placeInteriorNpcs(
  layout: BuildingInteriorLayout,
  buildingNpcs: NpcDefinition[]
): PlacedInteriorNpc[] {
  const placed: PlacedInteriorNpc[] = [];
  const usedSeats = new Set<number>();

  // Prioritize proprietors/innkeepers/keepers on preferProprietor slots
  const ordered = [...buildingNpcs].sort((a, b) => Number(isProprietorNpc(b)) - Number(isProprietorNpc(a)));

  for (const npc of ordered) {
    let seatIdx = -1;
    if (isProprietorNpc(npc)) {
      seatIdx = layout.npcSeats.findIndex((s, i) => !usedSeats.has(i) && s.preferProprietor);
    }
    if (seatIdx === -1) {
      seatIdx = layout.npcSeats.findIndex((_, i) => !usedSeats.has(i));
    }
    if (seatIdx === -1) break;
    usedSeats.add(seatIdx);
    const seat = layout.npcSeats[seatIdx];
    const tileSouth = layout.tiles[seat.y + 1]?.[seat.x];
    placed.push({
      npc,
      x: seat.x,
      y: seat.y,
      acrossCounterY: tileSouth === 'counter' ? seat.y + 2 : undefined,
    });
  }

  return placed;
}

export function isInteriorExitTile(layout: BuildingInteriorLayout, x: number, y: number): boolean {
  return layout.exitTiles.some((e) => e.x === x && e.y === y);
}

export function findInteriorStationAt(
  layout: BuildingInteriorLayout,
  x: number,
  y: number
): InteriorStation | null {
  for (const st of layout.stations) {
    if (
      (st.x === x && st.y === y) ||
      (st.keeperX === x && st.keeperY === y)
    ) {
      return st;
    }
  }
  // Clicking any counter tile activates the counter station!
  if (layout.tiles[y]?.[x] === 'counter') {
    const counterSt = layout.stations.find((s) => layout.tiles[s.y]?.[s.x] === 'counter');
    if (counterSt) return counterSt;
  }
  return null;
}

export function isInteriorTileWalkable(
  layout: BuildingInteriorLayout,
  placedNpcs: PlacedInteriorNpc[],
  x: number,
  y: number
): boolean {
  if (x < 0 || y < 0 || x >= layout.width || y >= layout.height) return false;
  const t = layout.tiles[y]?.[x];
  if (!t || t === 'void' || t === 'wall' || t === 'counter') return false;
  for (const p of layout.props) {
    if (p.solid && p.x === x && p.y === y) return false;
  }
  for (const pn of placedNpcs) {
    if (pn.x === x && pn.y === y) return false;
  }
  // Generic station keepers standing on floor tiles also block walking
  for (const st of layout.stations) {
    if (st.keeperX === x && st.keeperY === y) return false;
  }
  return true;
}

export function findInteriorPath(
  layout: BuildingInteriorLayout,
  placedNpcs: PlacedInteriorNpc[],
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
        if (isInteriorTileWalkable(layout, placedNpcs, nx, ny)) {
          parent.set(k, cur);
          found = { x: nx, y: ny };
          break;
        }
      }

      if (!isInteriorTileWalkable(layout, placedNpcs, nx, ny)) continue;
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
