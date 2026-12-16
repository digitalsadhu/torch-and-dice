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
};

export function getBuildingInterior(buildingId: BuildingId): BuildingInteriorLayout {
  return BUILDING_INTERIORS[buildingId];
}

export interface PlacedInteriorNpc {
  npc: NpcDefinition;
  x: number;
  y: number;
  /** If seated behind a counter (y=1), players can also talk from y=3 across the counter! */
  acrossCounterY?: number;
}

/** Places all NPCs belonging to a town's building onto its interior seats/bar slots cleanly. */
export function placeInteriorNpcs(
  layout: BuildingInteriorLayout,
  buildingNpcs: NpcDefinition[]
): PlacedInteriorNpc[] {
  const placed: PlacedInteriorNpc[] = [];
  const usedSeats = new Set<number>();

  // Prioritize proprietors/innkeepers/keepers on preferProprietor slots
  const isProprietor = (n: NpcDefinition) =>
    /innkeeper|barkeep|keeper|armorer|curate|castellan|duke|vintner|baron/i.test(
      `${n.name} ${n.title}`
    );

  const ordered = [...buildingNpcs].sort((a, b) => Number(isProprietor(b)) - Number(isProprietor(a)));

  for (const npc of ordered) {
    let seatIdx = -1;
    if (isProprietor(npc)) {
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
