import {
  BrazierEntity,
  ChestEntity,
  DungeonFloor,
  DungeonNpcEntity,
  HazardTile,
  InventoryItem,
  MonsterEntity,
  MonsterKind,
  PortalDestination,
  PortalEntity,
  PropEntity,
  RoomRect,
  SpellId,
  TileKind,
  TilesetId,
  TrapEntity,
  TriggerEntity,
} from '../../engine/types';
import {
  addHauls,
  createLootItem,
  fitMonsterFootprint,
  formatHaulSummary,
  generateTieredChestHaul,
  getHaulGpValue,
  makeId,
  SPELLS,
  spawnMonster,
} from '../../engine/bxRules';
import { hashSeed, SeededRng } from '../../engine/rng';
import { rollBecmiTreasure, type RolledLootSpec, type TreasureTypeCode } from '../../core/treasureTables';
import { instantiateNamedItem } from './items';
import { spawnNamedBoss } from './bosses';
import { B10_B11_B12_BLUEPRINTS } from './modules/b10_b11_b12_blueprints';
import { N1_X2_I1_BLUEPRINTS } from './modules/n1_x2_i1_blueprints';
import { WOLF_PRINCESS_BLUEPRINTS } from './modules/wolfPrincessBlueprints';
import { BARROWMAZE_BLUEPRINTS } from './modules/barrowmazeBlueprints';

export interface BlueprintPortalSpec {
  id: string;
  kind: PortalEntity['kind'];
  name: string;
  shortLabel?: string;
  requiredKeyId?: string;
  requiredKeyName?: string;
  lockState?: PortalEntity['lockState'];
  lockNote?: string;
  linkedPortalId?: string;
  destinations: PortalDestination[];
}

export interface BlueprintAlcoveSpec {
  name: string;
  count: number;
  gold: number;
  itemId?: string;
  monsterKind?: MonsterKind;
  monsterCount?: number;
  text?: string;
}

export interface BlueprintNpcSpec {
  id: string;
  npcId: string;
  name: string;
  title: string;
  sprite: string;
}

export interface BlueprintObstacleSpec {
  name: string;
  text: string;
  dialogueNpcId: string;
}

export interface BlueprintTriggerSpec {
  kind: TriggerEntity['kind'];
  once?: boolean;
  message?: string;
  targetDepth?: number;
  targetX?: number;
  targetY?: number;
  /** Optional pairing ID so two silent_teleport triggers automatically link to each other! */
  pairId?: string;
  /** Optional underlying tile override (e.g. 'crystal_floor' or 'water_shallow'). */
  tileOverride?: TileKind;
}

export interface DynamicStockingSpec {
  monsterPickCount: number;
  monsterPool: MonsterKind[];
  treasurePickCount: number;
  treasurePool: Array<{
    gold: number;
    itemId?: string;
    locked?: boolean;
    bonusItem?: ChestEntity['bonusItem'];
  }>;
}

/**
 * Handcrafted ASCII Floor Blueprint System!
 * World-builders can author classic D&D module-style floors in plain ASCII:
 *   ' ' = void           '#' = stone wall       '.' = floor
 *   '+' = wooden door    'L' = locked door      'S' = secret door
 *   'G' = iron portcullis gate (see-through, opened by nearest 'V' lever!)
 *   '<' = stairs up      '>' = stairs down      'B' = warm brazier
 *   'C' = treasure chest 'K' = locked vault     '*' = quest relic / rare vault chest
 *   'T' = pit trap       'P' = poison trap      'A' = gas vent trap
 *   'O' = oil barrel     'N' = clue note        'F' = shrine/fountain
 *   'V' = portcullis lever 'k' = iron key cache
 *   '~' = misty chasm    '=' = chasm drawbridge '%' = caustic acid pool
 *   'Q' = quickcrete     'w' = maze white tile  'b' = maze black tile
 *   'R' = bricked rubble 'E' = Toan egg         '!' = OSR obstacle prompt
 *   '?' = Dungeon NPC    '@' = Tentacle Elevator '&' = Arcane/Egg/Altar Portal
 *   'g' = goblin         'a' = goblin archer    's' = skeleton
 *   'o' = orc            'h' = ghoul            'p' = giant spider
 *   'U' = ogre           'X' = Floor Boss (uses blueprint/floorSpec bossId)
 *   'c' = gray cultist   'r' = crimson acolyte  'y' = yellow priest
 *   't' = toan           'm' = octo-mass        'W' = giant tentacle
 *   'Z' = basilisk       'M' = mindless ghost   'D' = mineral-muncher
 *   'i' = pit-dweller    'J' = pit assassin
 */
export interface FloorBlueprint {
  id: string;
  name: string;
  defaultBossId?: string;
  /** Optional ordered boss IDs when multiple 'X' markers appear on a single handcrafted floor (e.g., B2 Caves!). */
  extraBossIds?: string[];
  defaultRelicId?: string;
  /** Optional ordered relic IDs if multiple '*' or 'K' special chests exist on the floor. */
  extraRelicIds?: string[];
  /** Custom key ID/name for 'k' key caches on this floor. */
  keyOverride?: { id: string; name: string };
  notes?: string[];
  elevators?: BlueprintPortalSpec[];
  portals?: BlueprintPortalSpec[];
  npcs?: BlueprintNpcSpec[];
  obstacles?: BlueprintObstacleSpec[];
  triggers?: BlueprintTriggerSpec[];
  /** Seeded dynamic "Stock-It-Yourself" keying for 'H' monster slots & '$' treasure slots (B1!). */
  dynamicStocking?: DynamicStockingSpec;
  /** Custom guard-spawn config for 'Y' animated-guardian hoard chests (B1 Area LIV!). */
  waxHoard?: {
    gold: number;
    itemId?: string;
    kind: MonsterKind;
    count: number;
    name?: string;
  };
  /** Optional ordered multi-lever gate group specs for 'V' levers on this floor (e.g., B3 Gatehouse A+B!). */
  leverGroups?: Array<{ leverGroupId: string; leverLabel: string }>;
  /** 0-based indices of 'C' chests on this floor that are royal personal furnishings (B3 Palace Honor check!). */
  royalChestIndices?: number[];
  /** Optional per-blueprint ASCII glyph overrides for specialized monsters (e.g., B4 Shadows, Gargoyles, Trolls, Mummies!). */
  customMonsters?: Record<string, MonsterKind>;
  /** Optional Burial Alcove / Sarcophagus banks placed via '§' glyphs. */
  alcoves?: BlueprintAlcoveSpec[];
  /** Optional tileset override (e.g. 'wilderness_forest' for open-sky Barrow Mounds Floor 0!). */
  tileset?: TilesetId;
  /** Optional open-sky lighting (uses Day/Night sunlight rather than underground darkness). */
  openSky?: boolean;
  /** True for custom Floor 0 exterior staging clearings (allows Cart parking via cartPad!). */
  isExteriorClearing?: boolean;
  /** Explicit Expedition Cart hitching pad coordinates on custom Floor 0 exterior blueprints. */
  cartPad?: { x: number; y: number };
  /** Hide default '<' stairs_up tile when floor uses custom portals/exits instead. */
  hideStairsUp?: boolean;
  /** Optional human-readable Area/Sector label for horizontal megadungeons. */
  sectorName?: string;
  /** Optional treasure tier (1–10, roughly intended hero level) for exponential BECMI chest gold scaling. */
  treasureTier?: number;
  /** Optional 2×2 BECMI Treasure Hoard upgrades indexed by 0-based '*' chest order on this floor. */
  starHoards?: Array<{
    starIndex: number;
    treasureType: TreasureTypeCode;
    name: string;
    minGold?: number;
  }>;
  rows: string[];
}

export const FLOOR_BLUEPRINTS: Record<string, FloorBlueprint> = {
  oakhaven_cellar_f1: {
    id: 'oakhaven_cellar_f1',
    name: 'The Rusty Torch Wine Cellar (Lv 1 Starter Crawl)',
    defaultBossId: 'cellar_rat_king',
    defaultRelicId: 'cellar_silver_blade_1',
    notes: [
      'Bramwell’s Chalk Note: "Bless you for coming down! Giant rats chewed through my ale casks. Tip: press [F] to Search suspicious walls, ignite Oil Barrels in combat, and put your Fighter up front!"',
      'Scratched Keg Label: "Watch the loose flagstone drain ahead — and beware the massive white-furred Rat-King nesting in the eastern vault! My grandfather’s silvered blade is still locked down here."',
    ],
    rows: [
      '                         ',
      '  #########   #########  ',
      '  #..K....#   #..B..*.#  ',
      '  #.......#   #...X...#  ',
      '  ####S####   #..e.e..#  ',
      '  #..O..C.#   ####+####  ',
      '  #.e...e.#      #.#     ',
      '  ####+###########.#     ',
      '  #.<..B..+........#     ',
      '  #...N...########+####  ',
      '  ####+####   #..T..O.#  ',
      '  #..e.N..#   #.e...e.#  ',
      '  #..C....#   #.......#  ',
      '  #########   #########  ',
      '                         ',
    ],
  },
  oakhaven_quarry_cellar_f1: {
    id: 'oakhaven_quarry_cellar_f1',
    name: 'Old Quarry Cellar (Lv 1 Starter Crawl)',
    defaultBossId: 'quarry_kobold_sapper',
    defaultRelicId: 'ironhand_silver_tongs',
    notes: [
      'Quarryman’s Tally Board: "Kobolds tunneled in from the dry seam! Tip: press [F] to Search near the north stone wall — old quarrymen bricked up a spare coin niche there."',
    ],
    rows: [
      '                       ',
      '  #######   #########  ',
      '  #..C..#   #..B..*.#  ',
      '  #..K..#   #...X...#  ',
      '  ###S###   #..d.d..#  ',
      '  #..O..#   ####+####  ',
      '  #.d...########.#     ',
      '  #.<.N.+........#     ',
      '  #..B..####+#####     ',
      '  #######  #.e.e.#     ',
      '           #..C..#     ',
      '           #######     ',
      '                       ',
    ],
  },
  hollow_oak_hideout_f1: {
    id: 'hollow_oak_hideout_f1',
    name: 'Hollow Oak Bandit Hideout (Lv 1)',
    defaultBossId: 'hollow_oak_bandit_boss',
    defaultRelicId: 'toll_road_strongbox',
    notes: [
      'Crumpled Highway Note: "Merek’s crew is jumpy and hungry — humanoids roll Reaction on sight! You can Parley, offer Rations, or strike first if they turn hostile."',
    ],
    rows: [
      '                       ',
      '  #########  ########  ',
      '  #..B.,..#  #..*.B.#  ',
      '  #....O..####..X...#  ',
      '  #.......+..+...,..#  ',
      '  ####+##############  ',
      '     #.#               ',
      '  ####+####  #######   ',
      '  #.<.N...####..C..#   ',
      '  #..B....+..S.....#   ',
      '  ##################   ',
      '                       ',
    ],
  },
  /**
   * Classic B2 "Caves of Chaos" inspired layout:
   * South ravine entry splits West (Goblin Lair + Secret Back Tunnel) and East (Orc Watchpost),
   * converging on Vex the Ravine Chieftain's central war-hall and stairs down to the Deep Caverns.
   */
  ravine_of_chaos_f1: {
    id: 'ravine_of_chaos_f1',
    name: 'Mouth of the Red Ravine',
    defaultBossId: 'vex_goblin_chief',
    notes: [
      'Scout’s chalk note: "West warren hides a secret tunnel behind the north wall, and oil casks sit near Vex’s guards — ignite them!"',
    ],
    rows: [
      '                                    ',
      '   #########         #########      ',
      '   #B..a..K#         #K..o..B#      ',
      '   #.g.O.g.###########..o.a..#      ',
      '   #.......+....T....+.......#      ',
      '   ####S#################+####      ',
      '      #.#               #.#         ',
      '   ####+####         ####+####      ',
      '   #C..g..B#         #B..X..*#      ',
      '   #.k.g...#         #.a.O.g.#      ',
      '   #.......#         #...>...#      ',
      '   ####+####         ####L####      ',
      '      #.#               #.#         ',
      '      #.#################.#         ',
      '      #....A..............#         ',
      '      ######.##############         ',
      '           #.#                      ',
      '        ####+####                   ',
      '        #B..N..B#                   ',
      '        #...<...#                   ',
      '        #.......#                   ',
      '        #########                   ',
      '                                    ',
    ],
  },

  /**
   * Classic Barrow King's Sanctum (Floor 3 of Sunken Barrow Ruins):
   * Symmetrical crypt nave with flanking undead alcoves, a locked reliquary holding
   * the Amulet of the Dawn, and Krell the Barrow Wight awaiting at the northern altar.
   */
  sunken_barrow_f3: {
    id: 'sunken_barrow_f3',
    name: 'Sanctum of the Barrow Wight',
    defaultBossId: 'krell_barrow_wight',
    defaultRelicId: 'amulet_of_dawn',
    notes: [
      'Abbot’s warning: "The side alcoves hold the Sanctum Key and a sacred font — beware the vents along the nave!"',
    ],
    rows: [
      '                                  ',
      '          #############           ',
      '          #B....*....B#           ',
      '          #...s.X.s...#           ',
      '          #..O.....O..#           ',
      '          ######L######           ',
      '               #.#                ',
      '   #######    ##.##    #######    ',
      '   #B.h.C######...######K.h.B#    ',
      '   #.ks..+..T.......A..+..sF.#    ',
      '   #.....######...######.....#    ',
      '   #######    ##.##    #######    ',
      '               #.#                ',
      '          ######+######           ',
      '          #B...N.....B#           ',
      '          #.....<.....#           ',
      '          #...........#           ',
      '          #############           ',
      '                                  ',
    ],
  },

  /**
   * FLAGSHIP MEGADUNGEON — THE FORGOTTEN UNDERKEEP (4 Interconnected Handcrafted Levels!)
   * Level 1: The Abandoned Mines — Loopable tunnels, barred shortcut portcullis + lever,
   * goblin miners (parley/bribe!) vs. restless skeletons, oil casks, iron key & secret tunnel.
   */
  underkeep_f1: {
    id: 'underkeep_f1',
    name: 'Underkeep L1: The Abandoned Mines',
    notes: [
      'Foreman’s ledger: "Pull the north gallery winch (V) to raise the iron shortcut portcullis back to the mine entrance! Goblin scavengers hold the west drift — rations calm them faster than steel."',
    ],
    rows: [
      '                                    ',
      '     ##########      ##########     ',
      '     #B..K...C#      #B..V...>#     ',
      '     #...o....########..g..O..#     ',
      '     #........+..L.T.+........#     ',
      '     ####S######.#####+########     ',
      '        #.#    #.#   #.#            ',
      '   ######+###  #.#  ##+#######      ',
      '   #B.g..O..#  #.#  #..s..F.B#      ',
      '   #.k...a..####G####...p....#      ',
      '   #..g.....+.......+....s...#      ',
      '   #############.#############      ',
      '               #.#                  ',
      '          ######+######             ',
      '          #B.........B#             ',
      '          #..N..<.....#             ',
      '          #...........#             ',
      '          #############             ',
      '                                    ',
    ],
  },

  /**
   * Level 2: The Goblin Warrens — Classic OSR Faction Playground!
   * Organized Goblinoid war-hall (West) bordering a breached Undead catacomb (East).
   * Parley/Incite the Goblins against the Undead, sneak the secret smuggler drift, or pull the shortcut lever!
   */
  underkeep_f2: {
    id: 'underkeep_f2',
    name: 'Underkeep L2: The Goblin Warrens',
    defaultRelicId: 'boots_of_silence',
    notes: [
      'Captured map: "Orcs & Goblins fortify the west barracks against tomb-dead pouring from the east breach! Offer gold or rations to incite a war—or slip through the north-west secret drift."',
    ],
    rows: [
      '                                    ',
      '           #############            ',
      '           #B..*...V..B#            ',
      '           #...o...>...#            ',
      '           #.....O.....#            ',
      '           ######L######            ',
      '                #.#                 ',
      '   #########   ##.##   #########    ',
      '   #B.g.a.C#####...#####K.h.F.B#    ',
      '   #.o..O..+....T.A....+..s..k.#    ',
      '   #..g....#####.G.#####...s...#    ',
      '   ####S####   ##.##   #########    ',
      '      #.#       #.#                 ',
      '      #.#########.#                 ',
      '      #...........#                 ',
      '      ######+######                 ',
      '          #B...B#                   ',
      '          #.N<..#                   ',
      '          #######                   ',
      '                                    ',
    ],
  },

  /**
   * Level 3: The Drowned Temple — Cistern shrines, gas vents, Ogre guardian & Heavy Golden Sun Idol!
   */
  underkeep_f3: {
    id: 'underkeep_f3',
    name: 'Underkeep L3: The Drowned Temple',
    defaultRelicId: 'golden_sun_idol',
    notes: [
      'Drowned tablet: "The Golden Sun Idol (420 cn) rests in the northern sanctum behind a brute Ogre—parley with food or lure it onto the nave vents! Find the Temple Key in the west cistern."',
    ],
    rows: [
      '                                    ',
      '           #############            ',
      '           #B..*...>...#            ',
      '           #..O..U..V..#            ',
      '           #...........#            ',
      '           ######L######            ',
      '                #.#                 ',
      '   #########   ##.##   #########    ',
      '   #B.p.k.F#####...#####K.h.C.B#    ',
      '   #...O...+...A...T...+..s..h.#    ',
      '   #..p....#####.G.#####.......#    ',
      '   #########   ##.##   ####S####    ',
      '                #.#       #.#       ',
      '           ######.#########.#       ',
      '           #......A.........#       ',
      '           ######+###########       ',
      '           #B......B#               ',
      '           #.N..<...#               ',
      '           ##########               ',
      '                                    ',
    ],
  },

  /**
   * Level 4: The Ancient Crypt — Flagship Tomb of Malakor, Underkeep Lich-Lord!
   * Mundane steel deals half damage to Wights — bring Silvered or Magic blades & ignite the throne oil casks!
   */
  underkeep_f4: {
    id: 'underkeep_f4',
    name: 'Underkeep L4: The Ancient Crypt',
    defaultBossId: 'malakor_underkeep_lord',
    defaultRelicId: 'lantern_revealing',
    notes: [
      'Final testament: "Malakor shrugs off ordinary iron! Wield Silvered or Magic steel, ignite the oil casks flanking his throne, and search the east crypt masonry for a hidden reliquary!"',
    ],
    rows: [
      '                                    ',
      '          ###############           ',
      '          #B.....*.....B#           ',
      '          #...s..X..s...#           ',
      '          #..O.......O..#           ',
      '          #######L#######           ',
      '                #.#                 ',
      '   ########    ##.##    ########    ',
      '   #B.h.kF######...######C.h..B#    ',
      '   #..s...+..T.......A..+..s...#    ',
      '   #......######...######...K..#    ',
      '   ########    ##.##    ###S####    ',
      '                #.#       #.#       ',
      '          #######.#########.#       ',
      '          #B................#       ',
      '          #..N..<...........#       ',
      '          ###################       ',
      '                                    ',
    ],
  },

  // =========================================================================
  // DCC #68 — THE PEOPLE OF THE PIT (5-FLOOR MEGADUNGEON + BONUS WING!)
  // =========================================================================

  /**
   * Pit Level 1: Into the Pit (Areas 1-1 through 1-25)
   * Spiral cliffside descent around a 100' mist-filled chasm!
   * Includes Cultist Tentacle ambush (1-2), Broken Stair Gap (1-5 -> optional Floor 5 rappel!),
   * Red Acolyte Cave (1-16 Red Glass Wand), Basilisk Lair (1-15), Tentacle Elevator (1-14),
   * Anchorite Cubicle with Brother Aldous (1-17D), Tentacled Drawbridge (1-18),
   * Interactive Looping Maze (1-19), Devil Toad of Bobugbubilz (1-21), Golden Talisman (1-22),
   * Doom of Palimdybis & Pattern Portal (1-23 -> Floor 2), and isolated Old Burial Ground (1-25)!
   */
  pit_f1: {
    id: 'pit_f1',
    name: 'Pit L1: Into the Pit',
    defaultBossId: 'devil_toad_bobugbubilz',
    defaultRelicId: 'shadeslayer_2',
    extraRelicIds: ['red_glass_wand'],
    keyOverride: { id: 'pit_golden_talisman', name: 'Golden Cultist Talisman' },
    notes: [
      'Sacrificial Bluff (1-1): "Beware the faceless cultists! Every robed cultist bursts into a 1-HP Octo-Mass on death. Strike Giant Tentacles for 5+ dmg in one blow to make them recoil!"',
      'Looping Maze (1-19): "Trace a continuous path across the WHITE marble tiles without touching BLACK marble or backtracking to unlock the Great Maw & bless Cleric Turning (+1)!"',
    ],
    elevators: [
      {
        id: 'pit_elev_1_25',
        kind: 'elevator',
        name: 'Tentacle Elevator (1-25 Burial Ground)',
        destinations: [
          { label: 'L1 Abyssal Landing (Area 1-14)', targetDepth: 1, targetPortalId: 'pit_elev_1_14' },
          { label: 'L2 Cult Workshop Shaft (Area 2-13)', targetDepth: 2, targetPortalId: 'pit_elev_2_13' },
          { label: 'L3 Holy Sanctuary Shaft (Area 3-9)', targetDepth: 3, targetPortalId: 'pit_elev_3_9' },
          { label: 'L4 Bottom of the Pit (Area 4-1)', targetDepth: 4, targetPortalId: 'pit_elev_4_1' },
        ],
      },
      {
        id: 'pit_elev_1_14',
        kind: 'elevator',
        name: 'Tentacle Elevator (1-14 Abyssal Shaft)',
        destinations: [
          { label: 'L1 Old Burial Ground (Area 1-25 — Ghosts & Relic!)', targetDepth: 1, targetPortalId: 'pit_elev_1_25' },
          { label: 'L2 Cult Workshop Shaft (Area 2-13)', targetDepth: 2, targetPortalId: 'pit_elev_2_13' },
          { label: 'L3 Holy Sanctuary Shaft (Area 3-9)', targetDepth: 3, targetPortalId: 'pit_elev_3_9' },
          { label: 'L4 Bottom of the Pit (Area 4-1)', targetDepth: 4, targetPortalId: 'pit_elev_4_1' },
        ],
      },
    ],
    portals: [
      {
        id: 'pit_pattern_1_23',
        kind: 'pattern_portal',
        name: 'Glowing Floor Pattern (1-23 → Floor 2)',
        destinations: [
          { label: 'Step onto the Glowing Pattern → Floor 2 Workshop (2-1)', targetDepth: 2, targetPortalId: 'pit_pattern_2_1' },
        ],
      },
    ],
    npcs: [
      {
        id: 'npc_aldous_pit_f1',
        npcId: 'brother_aldous_pit',
        name: 'Brother Aldous',
        title: 'Imprisoned Cleric (1-17D)',
        sprite: 'cleric',
      },
    ],
    obstacles: [
      {
        name: 'Broken Cliff Stair (1-5)',
        text: 'A 15-foot chasm gap! Inspect to cross—or peer down into the mist below.',
        dialogueNpcId: 'pit_gap_obstacle',
      },
      {
        name: 'Tentacled Drawbridge (1-18)',
        text: 'Raised timber drawbridge over writhing tentacles! Inspect to cross or peer into the chasm.',
        dialogueNpcId: 'pit_drawbridge_obstacle',
      },
      {
        name: 'Projection of Vaelor (1-23)',
        text: 'A shimmering yellow-robed apparition hovers above the teleport pattern!',
        dialogueNpcId: 'pit_doom_projection',
      },
    ],
    rows: [
      '                                        ',
      '  ###########     ##############        ',
      '  #B.<..N...#######..c..W..!.=.#        ',
      '  #.........+.....+..c..~~~~~~.#        ',
      '  ###########~~~###~~~~~######.#        ',
      '            #~~~#       #B.p.T.#        ',
      '  #######   #~~~#  ######..C...#        ',
      '  #*.M..#   #~~~#  #*A..S......#        ',
      '  #.M.M.#   #~~~#  ######+######        ',
      '  #..@..#   #~~~#       #.#             ',
      '  #######   #~~~#   #####+#####         ',
      '            #~~~#   #B.Z...Z.K#         ',
      '            #~~~#   #....@....#         ',
      '            #~~~#   #####+#####         ',
      '   ######   #~~~#       #.#             ',
      '   #C.m.#   #~~~#   #####+#####         ',
      '   ##R###   #~~~#   #..N.bwb..#         ',
      '   #..?.R...=...!...+..bwwwbb.#         ',
      '   #....#~~~#####~~~#..bwbbbb.#         ',
      '   ######~~~~~~~~~~~#..bwwwwb.#         ',
      '                    ######G####         ',
      '         ###########     #.#            ',
      '         #&..!..r.t#######.######       ',
      '         #..B.....+..k..S..X..B.#       ',
      '         ###########    #########       ',
      '                                        ',
    ],
  },

  /**
   * Pit Level 2: The Cult's Workshop (Areas 2-1 through 2-17)
   * Pattern Portal arrival (2-1), Meditation Chamber (2-2), Furnaces (2-9),
   * Alchemical Lab (2-10 Silvery & Control Tentacle Elixirs!), Acid Pool of Purity (2-11),
   * Chained Slaves at the Wheel (2-14), Tentacle Elevator (2-13),
   * Cultist Recreation Hall (2-15 vs Vaelor Yellow Overseer + Round 3 Wave!), and Egg Portal (2-12 -> Floor 3)!
   */
  pit_f2: {
    id: 'pit_f2',
    name: 'Pit L2: The Cult’s Workshop',
    defaultBossId: 'yellow_overseer_pit',
    defaultRelicId: 'silvery_elixir',
    extraRelicIds: ['control_tentacle_elixir'],
    notes: [
      'Workshop Ledger (2-1): "Drink the Silvery Elixir from the Alchemical Lab (west) before wading across the Pool of Purity acid! Slaying Vaelor the Yellow Overseer south breaks the Doom of Palimdybis curse."',
    ],
    elevators: [
      {
        id: 'pit_elev_2_13',
        kind: 'elevator',
        name: 'Tentacle Elevator (2-13 Workshop Shaft)',
        destinations: [
          { label: 'L1 Abyssal Landing (Area 1-14)', targetDepth: 1, targetPortalId: 'pit_elev_1_14' },
          { label: 'L1 Old Burial Ground (Area 1-25)', targetDepth: 1, targetPortalId: 'pit_elev_1_25' },
          { label: 'L3 Holy Sanctuary Shaft (Area 3-9)', targetDepth: 3, targetPortalId: 'pit_elev_3_9' },
          { label: 'L4 Bottom of the Pit (Area 4-1)', targetDepth: 4, targetPortalId: 'pit_elev_4_1' },
        ],
      },
    ],
    portals: [
      {
        id: 'pit_pattern_2_1',
        kind: 'pattern_portal',
        name: 'Pattern Portal (2-1 → Floor 1)',
        destinations: [
          { label: 'Return to Floor 1 Doom Chamber (1-23)', targetDepth: 1, targetPortalId: 'pit_pattern_1_23' },
        ],
      },
      {
        id: 'pit_egg_2_12',
        kind: 'egg_portal',
        name: 'Metal Teleportation Egg (2-12 → Floor 3)',
        destinations: [
          { label: 'Climb into the Metal Egg → Floor 3 Holy Sanctuary (3-1)', targetDepth: 3, targetPortalId: 'pit_egg_3_1' },
        ],
      },
    ],
    npcs: [
      {
        id: 'npc_wheel_slaves_pit_f2',
        npcId: 'wheel_slaves_pit',
        name: 'Chained Villagers',
        title: 'Slaves of the Wheel (2-14)',
        sprite: 'porter',
      },
    ],
    rows: [
      '                                      ',
      '   #########      #############       ',
      '   #B.&.<.N+......+..c..C..B..#       ',
      '   #.......#      #..c........#       ',
      '   ####+####      ####S####+###       ',
      '      #.#            #.#  #.#         ',
      '  #####+#####   ######.####+#####     ',
      '  #B.r.O.r.B#   #*..*..#..?...B.#     ',
      '  #..B...B..+...+......#....@...#     ',
      '  #####+#####   ########~~~~###+#     ',
      '      #.#              #~~~~# #.#     ',
      '  #####+#####          #~~~~# #.#     ',
      '  #K..%%%..F#          #~~~~# #.#     ',
      '  #...%%%...#     ######~~~~###+#     ',
      '  ###########     #B.c.r..X..r.B#     ',
      '                  #..O...t...c..#     ',
      '                  #......&......#     ',
      '                  ###############     ',
      '                                      ',
    ],
  },

  /**
   * Pit Level 3: The Holy Sanctuary (Areas 3-1 through 3-9)
   * Return Egg (3-1), Toan Incubation Chambers (3-2..3-5) with smashable Eggs ('E'),
   * Yellow Priest hatchers, Captive Seraphina (gives Golden Talisman!),
   * Talisman-gated Altar Portal (3-5 -> 3-6), Living Altar (3-6), Den of Yellow (3-8),
   * and Tentacle Elevator (3-9 -> Level 4!).
   */
  pit_f3: {
    id: 'pit_f3',
    name: 'Pit L3: The Holy Sanctuary',
    notes: [
      'Sanctuary Rubbing (3-1): "Smash pulsing Toan Eggs before Yellow Priests slice them open! Touch a Golden Cultist Talisman to the eastern Altar Portal to reach the Inner Sanctum & Level 4 Elevator."',
    ],
    elevators: [
      {
        id: 'pit_elev_3_9',
        kind: 'elevator',
        name: 'Tentacle Elevator (3-9 Sanctuary Shaft)',
        destinations: [
          { label: 'L4 Bottom of the Pit — Grand Finale! (Area 4-1)', targetDepth: 4, targetPortalId: 'pit_elev_4_1' },
          { label: 'L2 Cult Workshop Shaft (Area 2-13)', targetDepth: 2, targetPortalId: 'pit_elev_2_13' },
          { label: 'L1 Abyssal Landing (Area 1-14)', targetDepth: 1, targetPortalId: 'pit_elev_1_14' },
        ],
      },
    ],
    portals: [
      {
        id: 'pit_egg_3_1',
        kind: 'egg_portal',
        name: 'Return Metal Egg (3-1 → Floor 2)',
        destinations: [
          { label: 'Return to Floor 2 Egg Chamber (2-12)', targetDepth: 2, targetPortalId: 'pit_egg_2_12' },
        ],
      },
      {
        id: 'pit_altar_3_5',
        kind: 'altar_portal',
        name: 'Egg-Socket Altar Portal (3-5 → 3-6)',
        requiredKeyId: 'pit_golden_talisman',
        requiredKeyName: 'Golden Cultist Talisman',
        destinations: [
          { label: 'Warp to The Living Altar Inner Sanctum (Area 3-6)', targetDepth: 3, targetPortalId: 'pit_altar_3_6' },
        ],
      },
      {
        id: 'pit_altar_3_6',
        kind: 'altar_portal',
        name: 'Living Altar Return Portal (3-6 → 3-5)',
        destinations: [
          { label: 'Return to Incubation Hall (Area 3-5)', targetDepth: 3, targetPortalId: 'pit_altar_3_5' },
        ],
      },
    ],
    npcs: [
      {
        id: 'npc_seraphina_pit_f3',
        npcId: 'captive_maiden_pit',
        name: 'Seraphina of Ironford',
        title: 'Captive Herbalist (3-5)',
        sprite: 'elf',
      },
    ],
    rows: [
      '                                      ',
      '   ############      ##############   ',
      '   #B.&..F...K#      #B..y..t..*..#   ',
      '   #.......A..S......+.....O.....@#   ',
      '   ############      ##############   ',
      '                                      ',
      '   ###############  ###############   ',
      '   #B..E..y..r..C####..E..y..?..B.#   ',
      '   #..E.....O....+..+.....E....&..#   ',
      '   #..r.......T..####..r.......K..#   ',
      '   #######+#######  ###############   ',
      '         #.#                          ',
      '     #####+#####                      ',
      '     #B.&.<.N.B#                      ',
      '     ###########                      ',
      '                                      ',
    ],
  },

  /**
   * Pit Level 4: The People of the Pit — Grand Finale! (Areas 4-1 through 4-9)
   * Reached via Tentacle Elevator (4-1)! Mineral Garden (4-2), Quickcrete quicksand (4-4 -> Mace +1!),
   * Cliffside Village (4-6..4-7 Bound Villagers), and Area 4-9 Consultation with Palimdybis
   * (Blue-Robed High Warlock, 4-round Sacrifice Rescue countdown & Earthquake Collapse Escape!).
   */
  pit_f4: {
    id: 'pit_f4',
    name: 'Pit L4: The People of the Pit',
    defaultBossId: 'blue_warlock_palimdybis',
    defaultRelicId: 'pit_mace_1',
    notes: [
      'Pit Bottom Entry (4-1): "The Mineral Garden north hides a +1 Silvered Mace in shifting Quickcrete. East lies the cliffside village & the High Warlock’s promontory—once battle starts, you have 4 ROUNDS to save the maiden!"',
    ],
    elevators: [
      {
        id: 'pit_elev_4_1',
        kind: 'elevator',
        name: 'Tentacle Elevator (4-1 Bottom of the Pit)',
        destinations: [
          { label: 'L3 Holy Sanctuary Shaft (Area 3-9)', targetDepth: 3, targetPortalId: 'pit_elev_3_9' },
          { label: 'L2 Cult Workshop Shaft (Area 2-13)', targetDepth: 2, targetPortalId: 'pit_elev_2_13' },
          { label: 'L1 Abyssal Landing (Area 1-14)', targetDepth: 1, targetPortalId: 'pit_elev_1_14' },
        ],
      },
    ],
    npcs: [
      {
        id: 'npc_villagers_pit_f4',
        npcId: 'cliff_villagers_pit',
        name: 'Bound Villagers',
        title: 'Cliffside Captives (4-7A)',
        sprite: 'torchbearer',
      },
    ],
    rows: [
      '                                        ',
      '         ###########   #########        ',
      '         #B.D..C..D#####Q.Q.*.K#        ',
      '         #....F....+...Q.Q.Q...#        ',
      '         #####+#####   #########        ',
      '             #.#                        ',
      '   ###########+###########              ',
      '   #B.@.<.N..+...i..?...B#  ~~~~~~~~~~  ',
      '   #.........#...C..i..K.#  ~########~  ',
      '   ###########.......O...+..+..i..y.B~  ',
      '             #############..#..W..X..~  ',
      '                            #..t..i.B~  ',
      '                            ~########~  ',
      '                            ~~~~~~~~~~  ',
      '                                        ',
    ],
  },

  /**
   * Bonus Wing (Floor 5): Assassins of the Pit!
   * Reached by rappelling 150' down Area 1-5 OR descending the 1-18 Chasm Drawbridge!
   * Purple Pit Assassins, Maw of Palimdybis false-floor trap hall, Xoachim Grandfather of Assassins
   * (talkable or duel!), and Forgotten Warrior-Priest Vault holding Venomblade of Xoachim +2!
   */
  pit_f5: {
    id: 'pit_f5',
    name: 'Assassins of the Pit',
    defaultBossId: 'xoachim_assassin_master',
    defaultRelicId: 'venomblade_2',
    notes: [
      'Cliff Ledge Carving: "You have descended into the hidden sanctum of the Purple-Robed Pit Assassins! Beware their venomous blades and the false-marble Maw ahead—Xoachim may parley if you carry heavy gold."',
    ],
    portals: [
      {
        id: 'pit_rope_5_1',
        kind: 'chasm_drop',
        name: 'Cliffside Climbing Rope (→ Floor 1)',
        destinations: [
          { label: 'Climb back up to Floor 1 Abyssal Landing (1-14)', targetDepth: 1, targetPortalId: 'pit_elev_1_14' },
        ],
      },
    ],
    rows: [
      '                                      ',
      '  #########    ###########   #######  ',
      '  #B.&.<.N######.T.m.W.T.#####B.*.K#  ',
      '  #.......+....+....J....+...G..C..#  ',
      '  #########    #####+#####   #######  ',
      '                   #.#                ',
      '              ######+######           ',
      '              #B..J.X.J..B#           ',
      '              #..O.....O..#           ',
      '              #.....V.....#           ',
      '              #############           ',
      '                                      ',
    ],
  },

  /**
   * B1: IN SEARCH OF THE UNKNOWN — Level 1: Upper Stronghold of Quasqueton (Rooms I–XXXVII)
   * Classic Mike Carr (1978/79) exploration playground with Seeded Dynamic Keying ('H' & '$')!
   * Features: Entrance Alcoves w/ One-Way Secret Doors & Magic Mouths, Zelligar's Wing (Illusionary Hoard,
   * Black Cat & Laughing Gas Lab, Coded Journal), Dead-End Portcullis Trap (Area XIII), Twin Crystal Silent
   * Teleporter Rooms (XV↔XVI), Area XIX Rope Shaft, Fungal Garden, Rogahn's Suite (600 cn Tapestry & Skarrak),
   * Wind Corridor, False Doors + Cross-Floor Pit Chute (XXXVI→L), Room of Pools (XXXI) & Marevak's Chamber!
   */
  quasqueton_f1: {
    id: 'quasqueton_f1',
    name: 'Quasqueton L1: Stronghold of Rogahn & Zelligar',
    defaultBossId: 'quasqueton_troglodyte_chief',
    defaultRelicId: 'zelligar_diary',
    extraRelicIds: ['rogahn_tapestry'],
    notes: [
      'Zelligar’s Margin Note: "Keep the northern Implement Room counterweight oiled—foolish intruders trip the corridor portcullis every time! And never touch the gold in my Annex unless you enjoy a good laugh."',
      'Five-Corpse Battle Scene: Five desiccated bodies in rotted mail slump beside the entry—the word "QUASQUETON" is carved deep into the black slate behind an impaled mage.',
    ],
    portals: [
      {
        id: 'quasqueton_shaft_f1',
        kind: 'chasm_drop',
        name: 'Area XIX Rope Shaft (40 ft Drop → Lower Caverns)',
        destinations: [
          {
            label: 'Climb down the 40-foot rope shaft to Lower Caverns (Floor 2)',
            targetDepth: 2,
            targetPortalId: 'quasqueton_shaft_f2',
          },
        ],
      },
    ],
    obstacles: [
      {
        name: 'The Room of Pools (Area XXXI)',
        text: 'Fourteen tiled mosaic basins shimmer with strange liquids—healing spring, green slime, wine, acid, and silent mist!',
        dialogueNpcId: 'quasqueton_room_of_pools',
      },
      {
        name: 'Advisor Marevak’s Trapped Desk (Area XXXII)',
        text: 'A locked mahogany writing desk behind the hidden masonry panel—smells faintly of bitter almond gas.',
        dialogueNpcId: 'quasqueton_marevak_desk',
      },
      {
        name: 'Zelligar’s Alchemical Workroom & Lab (Areas VIII–IX)',
        text: 'Forty dusty chemical jars line the shelves, alongside a stoppered glass jar holding a motionless black cat and a smoked-glass bottle.',
        dialogueNpcId: 'quasqueton_zelligar_lab',
      },
    ],
    triggers: [
      {
        kind: 'portcullis_trap',
        once: true,
        message:
          'CLAAANG!! Stepping into Area XIII trips a hidden plate—a heavy iron portcullis slams shut across the corridor behind you! Search the alcove for the counterweight lever (V)!',
      },
      {
        kind: 'spore_garden',
        once: false,
      },
      {
        kind: 'wind_corridor',
        once: false,
        message:
          'AREA XXXIV WIND CORRIDOR! Closing doors trigger howling ceiling vents—an icy blast tears at your torchlight!',
      },
      {
        kind: 'cross_floor_pit',
        once: true,
        targetDepth: 2,
        message:
          'AREA XXXVI PIT TRAP! Beneath the False Door, the black slate splits wide open—your party plunges 40 feet straight down into a dark underground Water Pit on Floor 2!',
      },
      {
        kind: 'silent_teleport',
        once: false,
        pairId: 'quasqueton_crystal_twin',
        tileOverride: 'crystal_floor',
        message:
          'The sparkling crystalline floor hums softly beneath your boots... a faint chill runs down your spine.',
      },
      {
        kind: 'silent_teleport',
        once: false,
        pairId: 'quasqueton_crystal_twin',
        tileOverride: 'crystal_floor',
        message:
          'The sparkling crystalline floor hums softly beneath your boots... a faint chill runs down your spine.',
      },
      {
        kind: 'magic_mouth',
        once: true,
        message:
          'TWIN MAGIC MOUTHS BOOM FROM THE SLATE WALLS: "TURN BACK, TRESPASSERS! YOU STAND WITHIN QUASQUETON, CITADEL OF ROGAHN THE FEARLESS AND ZELLIGAR THE UNKNOWN!"',
      },
    ],
    dynamicStocking: {
      monsterPickCount: 8,
      monsterPool: [
        'kobold',
        'goblin',
        'orc',
        'hobgoblin',
        'troglodyte',
        'bandit',
        'giant_rat',
        'giant_centipede',
        'zombie',
        'gnome',
        'stirge',
      ],
      treasurePickCount: 5,
      treasurePool: [
        { gold: 185, itemId: 'rogahn_mace_1', locked: true },
        { gold: 140, itemId: 'quasqueton_shield_1', locked: true },
        { gold: 110, itemId: 'potion_invisibility', locked: false },
        { gold: 95, itemId: 'false_magic_wand', locked: false },
        { gold: 160, itemId: 'bag_of_devouring', locked: true },
        { gold: 245, bonusItem: 'oil', locked: false },
        { gold: 190, bonusItem: 'torch', locked: false },
      ],
    },
    rows: [
      '                                       ',
      '  ###########  #########  ###########  ',
      '  #B.V.#.H..#  #B..H..$#  #u.!.u#.$K#  ',
      '  #..^.#...$####..^....####u..u.S.!.#  ',
      '  #..../...+...+...H...+..+.....#...#  ',
      '  #################+###########+#####  ',
      '                  #.#         #.#      ',
      '  ####f#####   ####+####   ####+##f##  ',
      '  #B.I..N..#   #B..&..$#   #B..^..^.#  ',
      '  #....!...#####.......#####..H.....#  ',
      '  #..P..*..+...+..H....+...+..>...H.#  ',
      '  #####+###########+###########+#####  ',
      '      #.#         #.#         #.#      ',
      '  #####+####   ####+####   ####+#####  ',
      '  #x..^..x.#   #H..$..H#   #x..^..x.#  ',
      '  #........#####.......#####........#  ',
      '  #..H..$..+...+...O...+...+..X..*..#  ',
      '  #####+###########+###########S#####  ',
      '      #.#         #.#         #.#      ',
      '     ##.###########.###########.##     ',
      '     #H..$1....+...^...+....1$..H#     ',
      '     ###########B..<..N###########     ',
      '               #########               ',
    ],
  },

  /**
   * B1: IN SEARCH OF THE UNKNOWN — Level 2: The Unfinished Caverns (Rooms XXXVIII–LVI)
   * Features: Unfinished Museum Fresco (XXXIX), Area XIX Rope Shaft Landing, Burnable Webbed Cave (XLII),
   * Cavern of the Mystical Stone (XLV permanent d20 gamble!), Phosphorescent Cave (XLIX w/ Shrieker & Ochre Jelly),
   * Water Pit splashdown (L), Day/Night Grand Cavern of the Bats (LIII), Hidden Wax-Berserker Treasure Cave (LIV),
   * and One-Way Secret Hillside Exit Cave (LV)!
   */
  quasqueton_f2: {
    id: 'quasqueton_f2',
    name: 'Quasqueton L2: The Unfinished Caverns',
    defaultBossId: 'wax_berserker_captain',
    defaultRelicId: 'rogahn_spear_2',
    extraRelicIds: ['quasqueton_chain_1'],
    notes: [
      'Unfinished Museum Fresco (Area XXXIX): Half-painted murals depict Rogahn the Fearless and Zelligar the Unknown riding north to battle a barbarian horde—never to return. Beside the easel sits a scratched map hinting at a secret Exit Cave far to the south-east.',
    ],
    portals: [
      {
        id: 'quasqueton_shaft_f2',
        kind: 'chasm_drop',
        name: 'Area XIX Climbing Rope (→ Upper Stronghold)',
        destinations: [
          {
            label: 'Climb 40 feet back up to Upper Stronghold (Area XIX)',
            targetDepth: 1,
            targetPortalId: 'quasqueton_shaft_f1',
          },
        ],
      },
    ],
    obstacles: [
      {
        name: 'Cavern of the Mystical Stone (Area XLV)',
        text: 'A towering, shimmering boulder of iridescent mica hums with ancient magic. Chipping and tasting a pebble grants each hero one permanent roll of fate!',
        dialogueNpcId: 'quasqueton_mystical_stone',
      },
      {
        name: 'Hidden Hillside Exit Fissure (Area LV)',
        text: 'Fresh pine air and pale sky filter through a narrow, one-way rock cleft leading straight out onto the Oakhaven hills!',
        dialogueNpcId: 'quasqueton_exit_cave',
      },
    ],
    triggers: [
      {
        kind: 'bat_cavern',
        once: false,
      },
    ],
    waxHoard: {
      gold: 480,
      itemId: 'ring_prot_1',
      kind: 'berserker',
      count: 2,
      name: 'Animated Wax Berserker',
    },
    dynamicStocking: {
      monsterPickCount: 6,
      monsterPool: [
        'troglodyte',
        'gnoll',
        'berserker',
        'stirge',
        'carrion_crawler',
        'shrieker',
        'ochre_jelly',
        'green_slime',
        'giant_spider',
        'ghoul',
        'gnome',
      ],
      treasurePickCount: 4,
      treasurePool: [
        { gold: 260, itemId: 'quasqueton_dagger_1', locked: true },
        { gold: 175, itemId: 'potion_invisibility', locked: false },
        { gold: 220, itemId: 'false_magic_wand', locked: false },
        { gold: 310, bonusItem: 'oil', locked: false },
        { gold: 280, bonusItem: 'torch', locked: true },
      ],
    },
    rows: [
      '                                       ',
      '  ###########  #########  ###########  ',
      '  #B..&..H..#  #B..<..N#  #B..l..H..#  ',
      '  #....2.2..####.......####..O....$.#  ',
      '  #..p..2..$+..+.......+..+..j......#  ',
      '  #####+###########+###########+#####  ',
      '      #.#         #.#         #.#      ',
      '  #####+###########+###########+#####  ',
      '  #B..H..$..#  #u.u.u.u#  #B..H..$..#  ',
      '  #.........####.u.u.u.####.........#  ',
      '  #..n..H...+..+..u.u..+..+..8...H..#  ',
      '  #####+###########+###########+#####  ',
      '      #.#         #.#         #.#      ',
      '  #####+###########+###########S#####  ',
      '  #B..!...B.#  #H..^..H#  #B..X..Y..#  ',
      '  #....H....####.......####..*..*...#  ',
      '  #..$..O...+..+..v.$..S..+.........#  ',
      '  #############################1#####  ',
      '                              #.#      ',
      '                          #####.#####  ',
      '                          #B..!...B.#  ',
      '                          ###########  ',
      '                                       ',
    ],
  },

  /**
   * B2: THE KEEP ON THE BORDERLANDS — Outdoor Wilderness Map (All 4 Iconic Encounter Areas!)
   * NW: Area 4 Mad Hermit & Mountain Lion   NE: Area 3 Chaotic Raider Camp
   * SW: Area 2 Tamarack Spiders' Lair       SE: Area 1 Mound of the Lizard Men
   */
  borderlands_wilds_f1: {
    id: 'borderlands_wilds_f1',
    name: 'The Borderlands Wilds',
    defaultRelicId: 'b2_merchant_dagger_1',
    extraRelicIds: ['b2_elf_shield_1', 'potion_invisibility'],
    notes: [
      'Keep Ranger’s Trail Map: "Four hazards ring the Keep: Lizard Men in the muddy SE fens, Black Widow Spiders in the SW tamaracks, Chaotic Raiders camped to the NE, and a strange Mad Hermit hiding in a hollow oak to the NW!"',
    ],
    npcs: [
      {
        id: 'npc_b2_mad_hermit',
        npcId: 'b2_mad_hermit_npc',
        name: '“Holy” Forest Hermit',
        title: 'Wild-Eyed Recluse of the Hollow Oak',
        sprite: 'bandit',
      },
    ],
    rows: [
      '                                       ',
      '  ###########  #########  ###########  ',
      '  #B..?...*.#  #B..N..B#  #B..,..O..#  ',
      '  #...(..C..####.......####..,..K..,#  ',
      '  #.........S..+.......+..+.....,...#  ',
      '  #####+###########+###########+#####  ',
      '      #.#         #.#         #.#      ',
      '  #####+###########+###########+#####  ',
      '  #B..2..p..#  #.......#  #u.u.0.u.u#  ',
      '  #..2..2...####...<...####u..0..0.u#  ',
      '  #..p..*...+..+.......+..+..0..*..u#  ',
      '  ###########  #########  ###########  ',
      '                                       ',
    ],
  },

  /**
   * B2: THE CAVES OF CHAOS — Floor 1: Ravine Floor & Lower Caves (A: Kobolds, B: Orcs I, C: Orcs II)
   * Non-linear Ravine Hub (@) lets players climb to Mid-Ravine (F2), High Rim (F3), or Shrine (F4) at any time!
   */
  /**
   * B2: THE CAVES OF CHAOS — Floor 1: The Ravine of Chaos (Open-Sky Horseshoe Gorge)
   * Walk the wooded ravine, cross the shallow stream, and physically approach all 4 cliff cave mouths!
   */
  caves_of_chaos_ravine: {
    id: 'caves_of_chaos_ravine',
    name: 'Caves of Chaos: The Ravine Gorge',
    notes: [
      'Stacked Skull Cairn: "North-east yawns the dead-end gorge of the Shrine of Evil Chaos (Cave K). East along the crags lurk Owlbears, Bugbears, Gnolls & the Minotaur’s Labyrinth (Caves G–J)."',
      'Weathered Ravine Signpost: "THE RAVINE OF CHAOS — Four dark cave complexes riddle these cliffs! South-West: Kobolds & Orcs (A–C) · North-West Ledge: Goblins, Ogre & Hobgoblins (D–F) · East Rim: High Caves (G–J) · Far North-East: Shrine of Evil Chaos (K)."',
    ],
    portals: [
      {
        id: 'b2_ravine_mouth_df',
        kind: 'cave_mouth',
        shortLabel: 'CAVES D–F',
        name: 'Mid-Ledge Cave Mouth — Caves D–F (Goblins, Ogre & Hobgoblins)',
        destinations: [
          {
            label: 'Enter Caves D–F (Goblins, Mercenary Ogre & Hobgoblins)',
            targetDepth: 3,
            targetPortalId: 'b2_ravine_f2',
          },
        ],
      },
      {
        id: 'b2_ravine_mouth_k',
        kind: 'cave_mouth',
        shortLabel: 'SHRINE K',
        name: 'Obsidian Cliff Cleft — Cave K (The Shrine of Evil Chaos)',
        destinations: [
          {
            label: 'Enter Cave K (The Shrine of Evil Chaos)',
            targetDepth: 5,
            targetPortalId: 'b2_ravine_f4',
          },
        ],
      },
      {
        id: 'b2_ravine_mouth_gj',
        kind: 'cave_mouth',
        shortLabel: 'CAVES G–J',
        name: 'High Rim Cave Mouth — Caves G–J (Owlbear, Bugbears, Minotaur & Gnolls)',
        destinations: [
          {
            label: 'Enter Caves G–J (High Rim & Minotaur Labyrinth)',
            targetDepth: 4,
            targetPortalId: 'b2_ravine_f3',
          },
        ],
      },
      {
        id: 'b2_ravine_mouth_ac',
        kind: 'cave_mouth',
        shortLabel: 'CAVES A–C',
        name: 'Lower Cliff Cave Mouth — Caves A–C (Kobolds & Orc Tribes I–II)',
        destinations: [
          {
            label: 'Enter Caves A–C (Kobold Lair & Orc Caves)',
            targetDepth: 2,
            targetPortalId: 'b2_ravine_f1',
          },
        ],
      },
    ],
    rows: [
      '                                       ',
      '   #################################   ',
      '  ######....#######.......###########  ',
      '  ###...&..###..###..B.&.B....#######  ',
      '  ##..g....##....##...........#######  ',
      '  ##.......#..u..#....#...N...#######  ',
      '  ###........uuu.....###......######   ',
      '  ####....#..uu..#...####....######    ',
      '  ###.....#..u...##.........&..####    ',
      '  ##..C...#..u...##...o........####    ',
      '  ###........u.......##.......#####    ',
      '  #####.....uu..#....###.....######    ',
      '  ####..d...u...##..........#######    ',
      '  ###.&.....u....#...#.....#######     ',
      '  ####......u........#....########     ',
      '  #####....uu....#........#######      ',
      '  ######...u.....##..N...#######       ',
      '  #######..u..........#########        ',
      '  #########...<.....###########        ',
      '  #############################        ',
      '                                       ',
    ],
  },

  caves_of_chaos_f1: {
    id: 'caves_of_chaos_f1',
    name: 'Caves of Chaos: Lower Caves (A–C: Kobolds & Orcs)',
    defaultBossId: 'b2_kobold_chieftain',
    extraBossIds: ['b2_orc_leader_c'],
    defaultRelicId: 'b2_hand_axe_1',
    notes: [
      'Scratched Chalk Mark: "West leads to the Kobold Lair (A), North to Orc Tribe I (B), and East to Orc Tribe II (C). Step back out the cave mouth to return to the Ravine Gorge."',
    ],
    elevators: [
      {
        id: 'b2_ravine_f1',
        kind: 'cave_mouth',
        shortLabel: 'TO RAVINE',
        name: 'Cave Mouth Exit → Ravine of Chaos (Lower Cliff)',
        destinations: [
          { label: 'Step back out into the Ravine of Chaos', targetDepth: 1, targetPortalId: 'b2_ravine_mouth_ac' },
        ],
      },
    ],
    triggers: [
      {
        kind: 'tripwire_net',
        once: true,
        message:
          'AREA C ORC TRIPWIRE NET! Invisible cords snap—a weighted tarred net drops onto the party while clanging tin alerts Orc Tribe II!',
      },
    ],
    rows: [
      '                                       ',
      '  ###########  #########  ###########  ',
      '  #B..X..C..#  #B..o..K#  #B..X..*..#  ',
      '  #..d..d...####..o....####..o..o...#  ',
      '  #..e..e...+..S..C....S..+..o..^...#  ',
      '  #####+###########+###########+#####  ',
      '      #.#         #.#         #.#      ',
      '  #####+###########+###########+#####  ',
      '  #..T..d...#  #..o..O.#  #..o..C...#  ',
      '  #..d..e...####.......####....o....#  ',
      '  #.........+..+..N.<..+..+.........#  ',
      '  ###########  ####@####  ###########  ',
      '               #########               ',
      '                                       ',
    ],
  },

  /**
   * B2: THE CAVES OF CHAOS — Floor 2: Mid-Ravine Caverns (D: Goblins, E: Ogre, F: Hobgoblins)
   * Features: Bree-yark Goblin Lair, Secret Door to Mercenary Ogre (outbid for >20 GP!),
   * Secret Goblin-Hobgoblin Food Raid Passage, Area 24 Torture Chamber (6 interactive prisoners!),
   * and Hobgoblin Warlord guarding the Wand of Paralyzation!
   */
  caves_of_chaos_f2: {
    id: 'caves_of_chaos_f2',
    name: 'Caves of Chaos: Goblinoid & Ogre Caves (D–F)',
    defaultBossId: 'b2_mercenary_ogre',
    extraBossIds: ['b2_hobgoblin_chief'],
    defaultRelicId: 'b2_wand_paralyzation',
    extraRelicIds: ['potion_invisibility'],
    notes: [
      'Scratched Goblin Warning: "BREE-YARK!! Toss 20 gold through the eastern secret wall to hire Gorg the Ogre—and watch the storage room, those sneaky Hobgoblins keep stealing our cheese!"',
    ],
    elevators: [
      {
        id: 'b2_ravine_f2',
        kind: 'cave_mouth',
        shortLabel: 'TO RAVINE',
        name: 'Cave Mouth Exit → Ravine of Chaos (Mid-Ledge)',
        destinations: [
          { label: 'Step back out onto the Mid-Ravine Ledge', targetDepth: 1, targetPortalId: 'b2_ravine_mouth_df' },
        ],
      },
    ],
    obstacles: [
      {
        name: 'Hobgoblin Torture Chamber & Prisoners (Area 24)',
        text: 'Six captives are chained along the firelit stone walls—a plump Keep Merchant, his Wife, two Men-at-Arms, a glaring Orc, and a wild-eyed Gnoll!',
        dialogueNpcId: 'b2_hobgoblin_prisoners',
      },
    ],
    rows: [
      '                                       ',
      '  ###########  #########  ###########  ',
      '  #B..g..K..#  #B..X..*#  #B..X..*..#  ',
      '  #..a..g...####..C....####..;..;...#  ',
      '  #..g..O...S..+.......+..+..;..!..C#  ',
      '  #####+###########+###########+#####  ',
      '      #.#         #.#         #.#      ',
      '  #####+###########+###########+#####  ',
      '  #..g..C...#  #.......#  #..;..;...#  ',
      '  #..a..g...####...<...####..;..K...#  ',
      '  #.........S..+..N.@..+..L.........#  ',
      '  ###########  #########  ###########  ',
      '                                       ',
    ],
  },

  /**
   * B2: THE CAVES OF CHAOS — Floor 3: High Rim & Labyrinth (G: Shunned Cavern, H: Bugbears, I: Minotaur, J: Gnolls)
   * Features: Gray Ooze Shallow Pool + Owlbear Den, Bugbear Trap Sign + Slave Pens (40–41),
   * Fire Beetles + Stirges + Direction-Confusion Minotaur Labyrinth (Spear +1, Staff of Healing, Plate +1),
   * and Gnoll Lair (Ale Temptation, Cursed Sword -1, Boots of Elvenkind & Secret Backdoor to Shrine K-63!).
   */
  caves_of_chaos_f3: {
    id: 'caves_of_chaos_f3',
    name: 'Caves of Chaos: High Rim & Labyrinth (G–J)',
    defaultBossId: 'b2_shunned_owlbear',
    extraBossIds: ['b2_minotaur_lord'],
    defaultRelicId: 'b2_spear_1',
    extraRelicIds: ['b2_staff_healing', 'b2_plate_mail_1', 'b2_cursed_sword_m1', 'boots_of_silence'],
    notes: [
      'Painted Cave Sign (Area H): "SAFETY, SECURITY AND REPOSE FOR ALL HUMANOIDS — WELCOME! Report to the first Bugbear guard for a hot meal!" (Suspiciously stained with blood...)',
    ],
    elevators: [
      {
        id: 'b2_ravine_f3',
        kind: 'cave_mouth',
        shortLabel: 'TO RAVINE',
        name: 'Cave Mouth Exit → Ravine of Chaos (High Rim)',
        destinations: [
          { label: 'Step back out onto the High Ravine Rim', targetDepth: 1, targetPortalId: 'b2_ravine_mouth_gj' },
        ],
      },
    ],
    portals: [
      {
        id: 'b2_gnoll_shrine_secret',
        kind: 'pattern_portal',
        name: 'Hidden Gnoll-to-Shrine Tunnel (Area 50 → Area 63)',
        destinations: [
          { label: 'Slip through the secret back tunnel into Shrine Storage (Cave K, Area 63)', targetDepth: 5, targetPortalId: 'b2_shrine_storage_secret' },
        ],
      },
    ],
    obstacles: [
      {
        name: 'Bugbear Slave Pens (Areas 40–41)',
        text: 'Iron-barred cages hold desperate prisoners—a stout Dwarf Warrior, an Elven Scout, a beaten Rebel Bugbear, and a wild-eyed 4th-level Berserker Hero!',
        dialogueNpcId: 'b2_bugbear_slaves',
      },
      {
        name: 'Leaking Cask of Fine Gnoll Ale (Area 48)',
        text: 'A wonderfully aromatic oak barrel of stolen dwarven ale drips golden foam beside a gleaming longsword.',
        dialogueNpcId: 'b2_gnoll_ale_barrel',
      },
    ],
    triggers: [
      {
        kind: 'labyrinth_haze',
        once: false,
      },
    ],
    rows: [
      '                                       ',
      '  ###########  #########  ###########  ',
      '  #u.7..C.u.#  #B..3..*#  #B..X..*..#  ',
      '  #u..7..u..####..3..!.####...*..*..#  ',
      '  #..X..C...+..+..N.3..S..+..^..)...#  ',
      '  #####+###########+###########+#####  ',
      '      #.#         #.#         #.#      ',
      '  #####+###########+###########+#####  ',
      '  #..v..)...#  #.......#  #..:..:..&#  ',
      '  #.........####...<...####..:..!...#  ',
      '  #..O..C...+..+...@...+..+..*..*...#  ',
      '  ###########  #########  ###########  ',
      '                                       ',
    ],
  },

  /**
   * B2: THE CAVES OF CHAOS — Floor 4: Area K — The Shrine of Evil Chaos (Areas 51–64)
   * Features: Hall of Skeletons (52), Chaos Robes Disguise (54), Cursed Chapel (55),
   * Great Iron Bell Temple (58), High Priest of Evil Chaos w/ Snake Staff & Wardrobe Gold-Spill (59),
   * Barrow Wight Crypt (62, Sword +2), Gelatinous Cube Storage (63, Wand of Enemy Detection & Secret Gnoll Tunnel),
   * and Locked Cell 64 holding the "Fair Maiden" Medusa + Potion of Stone to Flesh!
   */
  caves_of_chaos_f4: {
    id: 'caves_of_chaos_f4',
    name: 'Caves of Chaos: Shrine of Evil Chaos (K)',
    defaultBossId: 'b2_evil_high_priest',
    defaultRelicId: 'b2_snake_staff',
    extraRelicIds: ['b2_sword_2', 'b2_wand_enemy_detection', 'b2_stone_to_flesh'],
    notes: [
      'Blood-Stained Parchment: "Only those wearing crimson Chaos Robes & Amulets (Area 54) may walk unchallenged past the Undead Guards of the Shrine—and never strike the Great Iron Bell in the Temple!"',
    ],
    elevators: [
      {
        id: 'b2_ravine_f4',
        kind: 'cave_mouth',
        shortLabel: 'TO RAVINE',
        name: 'Obsidian Cave Mouth Exit → Ravine of Chaos (Dead-End Gorge)',
        destinations: [
          { label: 'Step back out into the Ravine of Chaos', targetDepth: 1, targetPortalId: 'b2_ravine_mouth_k' },
        ],
      },
    ],
    portals: [
      {
        id: 'b2_shrine_storage_secret',
        kind: 'pattern_portal',
        name: 'Hidden Tunnel back to Gnoll Lair (Area 63 → Area 50)',
        destinations: [
          { label: 'Slip back through the secret tunnel to Gnoll Lair (Caves G–J, Area 50)', targetDepth: 4, targetPortalId: 'b2_gnoll_shrine_secret' },
        ],
      },
    ],
    obstacles: [
      {
        name: 'Blood-Stained Altar & Vessels (Area 55)',
        text: 'Four ancient bronze vessels worth thousands of gold gleam atop a red-veined stone altar—radiating an eerie, covetous chill.',
        dialogueNpcId: 'b2_evil_chapel',
      },
      {
        name: 'Locked Iron Prison Cell — “Fair Maiden” (Area 64)',
        text: 'Through a barred iron peephole, a slender captive woman in torn silk weeps softly from a shadowed corner, begging to be unlocked!',
        dialogueNpcId: 'b2_cell_medusa_prompt',
      },
      {
        name: 'Rack of Chaos Cult Robes & Amulets (Area 54)',
        text: 'Dusty rusty-red robes and skull amulets hang beside the acolytes’ pallets—donning them might fool the Shrine’s Undead Guards!',
        dialogueNpcId: 'b2_chaos_robes',
      },
    ],
    triggers: [
      {
        kind: 'cube_ambush',
        once: true,
        message:
          'SHLURP!! A translucent 10-foot GELATINOUS CUBE glides noiselessly into Area 63 Storage, gleaming with half-digested bones and a magic wand!',
      },
      {
        kind: 'bell_alarm',
        once: true,
        message:
          'BONG!! BONG!! The Great Iron Bell of Chaos booms across Area 58 — Skeletons & Zombies surge out of Hall 57 to defend the Temple!',
      },
      {
        kind: 'throne_skeletons',
        once: true,
        message:
          'CLATTER!! Stepping toward the ruby-studded throne in Area 52 animates the silent mailed Skeletons propped along the walls!',
      },
    ],
    rows: [
      '                                       ',
      '  ###########  #########  ###########  ',
      '  #B..h..*..#  #B..X..*#  #B.&.*.#.*#  ',
      '  #..s..z...####..r..r.####..^...#..#  ',
      '  #..!...c..+..+..^..z.+..+..C...L!.#  ',
      '  #####+###########+###########+#####  ',
      '      #.#         #.#         #.#      ',
      '  #####+###########+###########+#####  ',
      '  #..^..C...#  #..z..z.#  #..r..c...#  ',
      '  #..!...c..####...<...####..s..s...#  ',
      '  #.........+..+..N.@..+..+.........#  ',
      '  ###########  #########  ###########  ',
      '                                       ',
    ],
  },

  /**
   * B3: Palace of the Silver Princess (1981 Green Cover) — Level 1: Gatehouse & Lower Palace
   * Programmed Gatehouse ("A+B" twin portcullis levers!), Chained White Ape, Spitting Cobra & Gold Key,
   * Silverheart's Pink Pedestal, Mosaic Room + Illusionary Black Knight (Ellis's Glowing Sword +1),
   * Giant Tiger Beetle & Argenta's Diary, Rowena's Ice Harp, Zombie Statuette #1, Crazed Guard Travis,
   * Yellow Mold, Cave of Locusts Statuette #2, Purple Ink Pool, Guillotine & Watch Room Iron Ladder up!
   */
  silver_palace_f1: {
    id: 'silver_palace_f1',
    name: 'Palace Gatehouse & Lower Halls (B3 L1)',
    defaultBossId: 'b3_tiger_beetle',
    extraBossIds: ['b3_travis_guard'],
    defaultRelicId: 'b3_silver_statuette',
    extraRelicIds: [
      'b3_silver_statuette',
      'b3_argenta_diary',
      'b3_travis_dagger_2',
      'b3_statue_sword_1',
    ],
    keyOverride: { id: 'b3_gold_key', name: 'Large Gold Key of Haven' },
    leverGroups: [
      { leverGroupId: 'b3_gatehouse_ab', leverLabel: 'Lever A' },
      { leverGroupId: 'b3_gatehouse_ab', leverLabel: 'Lever B' },
    ],
    notes: [
      'Clue Poem clutched by a petrified Cleric (Watch Room 48): "Three crystal notes; Two Silver drakes; One ruby sword; All will smash the Demon’s Eye, And lift the curse from Haven." An iron ladder trap door climbs to Level 2!',
      'Chalk warning in the Spy Room (34): "BEWARE OF TRAVIS! The crazed palace guard lurks in the east cells with a throwing dagger and 2,600 GP of stolen loot—he is no friend of Princess Argenta!"',
      'Bronze Gatehouse Placard (Room 1–3): "TWIN PORTCULLIS MECHANISM — THROW BOTH LEVER A (WEST GUARDROOM) AND LEVER B (EAST GUARDROOM) TO RAISE THE INNER IRON GRILLE (A+B ↑)!"',
    ],
    npcs: [
      {
        id: 'npc_b3_rowena_harp',
        npcId: 'b3_rowena_harp',
        name: 'Crystal Ice Harp',
        title: 'Rowena’s Faerie Chamber (Room 32)',
        sprite: 'elf',
      },
    ],
    obstacles: [
      {
        name: 'Bronze Statue in Purple Ink Pool (Room 45)',
        text: 'A kneeling bronze statue stands waist-deep in swirling purple ink—its head appears loosely threaded!',
        dialogueNpcId: 'b3_purple_ink_pool',
      },
      {
        name: 'Silverheart’s Pink Pedestal (Room 14)',
        text: 'A glowing emerald protector-face shimmers above a silver heart pendant, whispering "Beware!"',
        dialogueNpcId: 'b3_pink_pedestal',
      },
      {
        name: 'Mosaic Floor Keyhole (Room 15)',
        text: 'A radiant floor keyhole glows beneath a mosaic of a Knight and White Dragon—guarded by a towering Black Knight!',
        dialogueNpcId: 'b3_mosaic_room',
      },
      {
        name: 'Chained White Ape (Room 11)',
        text: 'A massive snowy-furred White Ape strains against an iron collar, eyeing your packs hungrily!',
        dialogueNpcId: 'b3_white_ape',
      },
    ],
    triggers: [
      {
        kind: 'oil_pit_trap',
        once: true,
        message: 'WHOOSH!! A balanced floor stone tips into an oil-slicked pit trap as lantern sparks ignite the fumes!',
      },
      {
        kind: 'guillotine_blade',
        once: true,
        message: 'SWOOSH!! A hidden bronze guillotine blade drops from the corridor ceiling!',
      },
      {
        kind: 'ruby_glow_warning',
        once: true,
        message: 'Crimson light pulses behind the outer arch. Faerie Protectors whisper: "We hold open the Ruby Glow breach—shatter the Eye of Arik, and leave Princess Argenta’s royal chambers untouched!"',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #xx?xxx.xx#   #B...z...*#   #.`.{.{..*#  ',
      '  #xx..x..xx#####...z.....#####....!....#  ',
      '  #xx..x..xx+...+.........+...+.........#  ',
      '  #xxxxxxxxx#####....B....#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #*.X#....B#####..^...p..#####..^..q.q.#  ',
      '  #...S....-+...+....C....+...+B..N..>..#  ',
      '  #.B.#..k..#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..!..!..B#####..N...O..#####K...X...*#  ',
      '  #..!......+...+.o....o..+...+....B....#  ',
      '  #.........#####.........#####..*......#  ',
      '  ###########   #####G#####   ###########  ',
      '  ###############...P.....###############  ',
      '  #V..e..N..+...+...^.....+...+s.s.P#..B#  ',
      '  #.........#####....<....#####.V...S..C#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },

  /**
   * B3: Palace of the Silver Princess (1981 Green Cover) — Level 2: Upper Palace, Garden & Throne Room
   * Hall of Fighting Swords, Living Iron Statue, Candella & Duchess (Cutpurse Traitors), Mirabilis
   * Doppelganger (Shapeshifter Traitor), Bugbear Chapel & Plate +1, Haunted Ballroom, Blood-Red Palace
   * Garden (Archer Bushes, Vampire Rose & Statuette #3), The Decapus Great Hall, Catharandamus & Alha
   * the Werewolf (Ruby Sword of Arik), Talking Teacup, Argenta's Royal Chambers (Honor Check!),
   * Wight Vault, Illusionary Red Guards & The Eye of Arik 3-Path Grand Finale!
   */
  silver_palace_f2: {
    id: 'silver_palace_f2',
    name: 'Upper Palace, Garden & Throne of Arik (B3 L2)',
    defaultBossId: 'b3_great_decapus',
    extraBossIds: ['b3_palace_wight', 'b3_catharandamus', 'b3_alha_werewolf'],
    defaultRelicId: 'b3_chapel_plate_1',
    extraRelicIds: [
      'b3_silver_statuette',
      'b2_stone_to_flesh',
      'b3_ruby_sword_arik',
      'b3_catharandamus_mace_2',
    ],
    royalChestIndices: [0, 1],
    notes: [
      'The Book of Arik’s Banishment (Great Hall 65): "Arik of the Hundred Eyes was cast beyond the stars by three ancient seals: the White Dragon Ariksbane, the Crystal Song of the Protectors, and Arik’s own Ruby Blade—for touching Arik’s Sword to Arik’s Eye unmakes both!"',
    ],
    npcs: [
      {
        id: 'npc_b3_eye_of_arik',
        npcId: 'b3_eye_of_arik_throne',
        name: 'The Eye of Arik (Ruby Altar)',
        title: 'Throne Room of the Silver Princess (Room 76)',
        sprite: 'prop_shrine',
      },
      {
        id: 'npc_b3_candella',
        npcId: 'b3_candella_duchess',
        name: 'Candella & Duchess',
        title: '“Novice Fighters” (Room 54)',
        sprite: 'thief',
      },
      {
        id: 'npc_b3_teacup',
        npcId: 'b3_talking_teacup',
        name: 'The Talking Teacup',
        title: 'Enchanted Porcelain Riddle (Room 71)',
        sprite: 'prop_shrine',
      },
      {
        id: 'npc_b3_mirabilis',
        npcId: 'b3_mirabilis_doppelganger',
        name: '“Mirabilis” the Survivor',
        title: 'Mirabilis’s Bedroom (Room 56)',
        sprite: 'magic-user',
      },
    ],
    obstacles: [
      {
        name: 'Illusionary Red Guards (Throne Room 76)',
        text: 'Four tall armored knights in crimson tabards bar the silver throne—yet they cast no shadow upon the marble!',
        dialogueNpcId: 'b3_red_guards_illusion',
      },
      {
        name: 'Floating Fighting Swords (Room 50)',
        text: 'A pair of gleaming blades clash fiercely in mid-air across the doorway, humming with arcane force!',
        dialogueNpcId: 'b3_fighting_swords',
      },
    ],
    triggers: [
      {
        kind: 'haunted_ballroom',
        once: true,
        message: 'Spectral courtiers swirl out of the marble walls in a chilling waltz across the Haunted Ballroom!',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #*S.3..3..#   #..[...[.O#   #B...?.B..#  ',
      '  ###.....B.#####....]....#####....!....#  ',
      '  #.........+..^+....*....+...+.........#  ',
      '  #.........#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..?..B...#####B...N...B#####..?..C..C#  ',
      '  #..?......+...+....X....+...+...X..K..#  ',
      '  #......C..#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..*..._.O#####B..o..o.B#####X...X...*#  ',
      '  #..!..<...+...+....P....+...+...B....*#  ',
      '  #.........#####.........#####.........#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },

  /**
   * B4: The Lost City — Floor 1 (Step-Pyramid Tiers 1–2)
   * Secret entrance behind dead Hobgoblin, Three Hollow Bronze God Statues, Friendly Fireworks Sprites,
   * Stirge Nest, Fire Beetle Storeroom, Green Slime & Geckos, Killer Bee Treasure Cage (Mask of Gorm
   * calms them!), and Grand Master Kanadius & The Brotherhood of Gorm HQ!
   */
  lost_city_f1: {
    id: 'lost_city_f1',
    name: 'Step-Pyramid Tiers 1–2: Three Statues & Gorm (B4 L1)',
    defaultRelicId: 'b4_helm_telepathy',
    customMonsters: {
      j: 'green_slime',
      ';': 'killer_bee',
    },
    notes: [
      'Entry Corridor (Room 1a): A long-dead hobgoblin wedges open the secret pyramid slab with a giant crossbow bolt through its chest. Beyond stand the three hollow bronze statue bases of Gorm, Usamigaras, and Madarua!',
      'Old Priest’s Journal (Room 4): "The giant killer bees guarding the Brotherhood’s treasure cage (Room 7) attack intruders on sight—yet anyone wearing or bearing a Golden Mask of Gorm passes safely past their healing honey!"',
    ],
    npcs: [
      {
        id: 'npc_b4_sprites',
        npcId: 'b4_fireworks_sprites',
        name: 'Friendly Fireworks Sprites',
        title: 'Fireworks Storeroom (Room 5)',
        sprite: 'elf',
      },
      {
        id: 'npc_b4_kanadius',
        npcId: 'b4_kanadius_gorm_npc',
        name: 'Grand Master Kanadius',
        title: 'Brotherhood of Gorm (Rooms 11–12)',
        sprite: 'fighter',
      },
    ],
    obstacles: [
      {
        name: 'Three Hollow Bronze Statues (Room 1)',
        text: 'Giant hollow bronze bases of Gorm, Usamigaras, and Madarua with trapped doors, speaking tubes & ladders down!',
        dialogueNpcId: 'b4_three_statues',
      },
      {
        name: 'Giant Killer-Bee Hive (Room 7)',
        text: 'Golden medicinal honey drips from a massive hive suspended inside the Brotherhood’s treasure cage.',
        dialogueNpcId: 'b4_bee_hive_honey',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #B.?..v..v#####B...!...B#####..j...0..#  ',
      '  #.........+...+....<....+...+.........#  ',
      '  #..C......#####....N....#####....C....#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #...N.....#####..)...O..#####.;..!...;#  ',
      '  #..C......+...+....)....+...+.;...K...#  ',
      '  #.........#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #B...>....#####B...?.B..#####.....S.*.#  ',
      '  #.........+...+.........+...+.....#.B.#  ',
      '  #.........#####.........#####.....#...#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },

  /**
   * B4: The Lost City — Floor 2 (Step-Pyramid Tier 3: Revolving Hub & Three Factions)
   * 8-Way Revolving Turntable Passage, Magi of Usamigaras (Auriga Sirkinos), Warrior Maidens
   * of Madarua (Pandora), Ceremonial Chamber of Gorm (Lightning Door!), Yellow Mold + Water Trap
   * + Pit Vipers, Shifting Statue of Usamigaras + Oil Beetles, and Hinged Ramp to Tier 4!
   */
  lost_city_f2: {
    id: 'lost_city_f2',
    name: 'Step-Pyramid Tier 3: Revolving Faction Hub (B4 L2)',
    defaultRelicId: 'b4_wand_magic_detect',
    notes: [
      'Smashed Chapel Wall (Room 20 / 20a): The word "ZARGON" is scrawled across the ruined altar! A hinged 20-foot floor slab tilts downward into Tier 4, the Royal Tombs of King Alexander and Queen Zenobia!',
    ],
    npcs: [
      {
        id: 'npc_b4_auriga',
        npcId: 'b4_auriga_magi_npc',
        name: 'Auriga Sirkinos',
        title: 'Chief Mage of Usamigaras (Room 14a)',
        sprite: 'magic-user',
      },
      {
        id: 'npc_b4_revolving',
        npcId: 'b4_revolving_passage',
        name: '8-Rune Revolving Turntable',
        title: 'Central Rotating Passage (Tier 3)',
        sprite: 'prop_obstacle',
      },
      {
        id: 'npc_b4_pandora',
        npcId: 'b4_pandora_madarua_npc',
        name: 'Pandora, Madarua’s Champion',
        title: 'Warrior Maidens of Madarua (Room 23)',
        sprite: 'fighter',
      },
    ],
    obstacles: [
      {
        name: 'Bronze Statue of Usamigaras (Room 19)',
        text: 'An 8-foot hollow bronze statue holding a movable wand—pulling left shifts a secret wall, pulling right vents gas!',
        dialogueNpcId: 'b4_shifting_statue',
      },
      {
        name: 'Lightning-Bolt Iron Door (Room 24)',
        text: 'Crackling blue sparks arc across three engraved lightning bolts guarding the Ceremonial Chamber of Gorm!',
        dialogueNpcId: 'b4_gorm_lightning_door',
      },
    ],
    triggers: [
      {
        kind: 'water_trap',
        once: true,
        message: 'SLAAAM!! Stone doors seal shut as torrents of cistern water roar into Room 17a!',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #.`.^..-.C#####B...<...B#####..N...>..#  ',
      '  #......-..+...+.........+...+.........#  ',
      '  #.........#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..?..P..*#####B...?.B..#####..?..B...#  ',
      '  #....C....+...+.........+...+.....K...#  ',
      '  #.........#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..!...C..#####..)...)..#####..!..B...#  ',
      '  #.........+...+....C....+...+.....C...#  ',
      '  #.........#####.........#####.........#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },

  /**
   * B4: The Lost City — Floor 3 (Step-Pyramid Tier 4: Royal Tombs of Alexander & Zenobia)
   * White Apes, Ghostly Haunts, Pendulum Blades, Ghouls, Embalming Room Shadows (magic-only!),
   * THE FALSE COUNTERFEIT TOMB (secret doors north to Queen Zenobia the Wight & south to King
   * Alexander's Banshee!), Dwarven Jester's Jack-in-the-Box, Rolling Boulder & Carrion Crawler!
   */
  lost_city_f3: {
    id: 'lost_city_f3',
    name: 'Step-Pyramid Tier 4: Royal Tombs (B4 L3)',
    defaultBossId: 'b4_queen_zenobia',
    extraBossIds: ['b4_king_alexander_banshee'],
    defaultRelicId: 'b2_wand_paralyzation',
    extraRelicIds: ['b4_alexander_plate_1', 'b4_alexander_sword_2'],
    customMonsters: {
      ';': 'shadow',
    },
    notes: [
      'Bronze Scroll Tube (Noble Lady’s Tomb 39a): A parchment map marks a large black "X" in the west embalming wing—the concealed Bronze-Ring Trap Door (27a) leading down to Tier 5!',
    ],
    obstacles: [
      {
        name: 'False Tomb of Alexander & Zenobia (Room 33)',
        text: 'Two gilded sarcophagi surrounded by mounds of "gold"—yet something rings hollow behind the north and south walls!',
        dialogueNpcId: 'b4_false_tomb',
      },
      {
        name: 'Dwarven Jester’s Coffin & Brass Jars (Room 38)',
        text: 'A brightly painted small coffin flanked by four mysterious brass jars.',
        dialogueNpcId: 'b4_jester_coffin',
      },
    ],
    triggers: [
      {
        kind: 'ghostly_haunts',
        once: true,
        message: 'Shimmering crowned phantoms of King Alexander & Queen Zenobia bar the hall: "Turn back; only death awaits you!"',
      },
      {
        kind: 'pendulum_blades',
        once: true,
        message: 'SWOOSH!! Three slime-coated pendulum scythes drop from ceiling slots!',
      },
      {
        kind: 'rolling_boulder',
        once: true,
        message: 'RUMBLE-CRAAASH!! A 10-foot stone boulder bursts from a hidden niche and thunders down the hall!',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #<..|..^..#####.^..h..h.#####..X...K.*#  ',
      '  #...|..C..+...+....K....+...S.........#  ',
      '  #.........#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####S#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #.;..;..>.#####B...!...B#####.........#  ',
      '  #.;...K...+...+....C....+...+....B....#  ',
      '  #.........#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####S#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..z...z..#####.^...N...#####..X.....*#  ',
      '  #..!...C..+...+..8...C..+...S....B...*#  ',
      '  #.........#####.........#####.........#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },

  /**
   * B4: The Lost City — Floor 4 (Step-Pyramid Tier 5: Base of the Pyramid & Cult of Zargon)
   * Candle-Eating Ogres (Ring of Fire Resistance), Polymar Tapestry, Demetrius's Haunted White Robe,
   * History Mosaics & Secret Entrance to Lower Pyramid, Chapel Werefoxes (Sun-Blade +1), Sinking Acid
   * Vault, Gelatinous Cube, Drunk Owlbear, Gargoyles, Crashing Walls, Cynidicean Dreamers,
   * Room 57 Gambling Wheel of Fortune & Evil High Priest Darius!
   */
  lost_city_f4: {
    id: 'lost_city_f4',
    name: 'Step-Pyramid Tier 5: Dreamers & Darius (B4 L4)',
    defaultBossId: 'b4_darius_zargon',
    defaultRelicId: 'b4_ring_fire_resist',
    extraRelicIds: ['b4_werefox_sword_1'],
    customMonsters: {
      '"': 'gargoyle',
    },
    notes: [
      'The 15 History Mosaics of Cynidicea (Main Entry Chamber 50): "Slaves digging under the great pyramid uncovered a prehistoric temple of a twelve-tentacled, horned lizard monster—ZARGON. The old gods Gorm, Usamigaras, and Madarua were forsaken; masked lotus-dreamers danced as barbarians sacked the city above, driving the survivors underground!"',
    ],
    npcs: [
      {
        id: 'npc_b4_werefox',
        npcId: 'b4_werefox_chapel',
        name: 'Fox-Masked Siblings',
        title: 'Main Chapel of Cynidicea (Room 51)',
        sprite: 'werefox',
      },
      {
        id: 'npc_b4_demetrius',
        npcId: 'b4_demetrius_robe',
        name: 'Demetrius’s White Robe',
        title: 'Elder’s Bedroom (Room 45)',
        sprite: 'cleric',
      },
      {
        id: 'npc_b4_dreamers',
        npcId: 'b4_cynidicean_dreamers',
        name: 'Policrates the Herald & Dreamers',
        title: 'Masked Carnival Hall (Room 55)',
        sprite: 'halfling',
      },
      {
        id: 'npc_b4_gambling',
        npcId: 'b4_gambling_wheel',
        name: 'Cynidicean Wheel of Fortune',
        title: 'Masked Gambling Hall (Room 57)',
        sprite: 'prop_shrine',
      },
    ],
    obstacles: [
      {
        name: 'Drunk Owlbear in Wine Cellar (Room 54)',
        text: 'A huge, staggering owlbear looms among smashed wine casks, ravenously hungry!',
        dialogueNpcId: 'b4_drunk_owlbear',
      },
      {
        name: 'Huge Desert-Scene Tapestry (Room 43)',
        text: 'A suspiciously heavy tapestry hangs behind a padlocked treasure chest—it doesn’t stir in the breeze!',
        dialogueNpcId: 'b4_polymar_tapestry_obs',
      },
    ],
    triggers: [
      {
        kind: 'crashing_walls',
        once: true,
        message: 'BOOM!! Heavy stone walls slam together and spring apart—warning Evil Cleric Darius in Room 58!',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #<..U..U.*#####B...N...>#####..!..6...#  ',
      '  #.........+...+...._....+...+...%K%...#  ',
      '  #.........#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..!..K...#####B...?..*.#####.........#  ',
      '  #..?......+...+.........+...+....?....#  ',
      '  #.........#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #.."..."..#####.^...?...#####..;..X..;#  ',
      '  #....K....+...+.........+...S....B....#  ',
      '  #.........#####.........#####.........#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },

  /**
   * B4: The Lost City — Floor 5 (Expert Expansion: Lower Pyramid Tiers 6–10, Lair of Zargon & Volcanic Crater!)
   * Mummies, Regenerating Trolls & Thouls (halt with Oil/Fire!), Copper-Toll Hellhounds (Room 79),
   * Bribeable Lesser Djinni (Room 87), Slide Trap into Room 100: LAIR OF ZARGON (drops Zargon's Black Horn!),
   * and Underground City Area Q: THE VOLCANIC EYE OF ZARGON to unmake Zargon forever!
   */
  lost_city_f5: {
    id: 'lost_city_f5',
    name: 'Lower Pyramid Tiers 6–10: Zargon’s Lair & Eye of Zargon (B4 L5)',
    defaultBossId: 'b4_zargon_lord',
    defaultRelicId: 'b4_zargon_spear_2',
    extraRelicIds: ['b4_zargon_shield_2'],
    customMonsters: {
      ':': 'mummy',
      '"': 'troll',
      ',': 'thoul',
    },
    notes: [
      'Tablet of the Horn (Tier 9 Mural): "Zargon is no god, yet so long as its Black Horn survives it will slowly regrow from slime! Only the roaring lava pit of Underground Cynidicea—THE EYE OF ZARGON—can consume the Black Horn forever!"',
    ],
    npcs: [
      {
        id: 'npc_b4_hellhounds',
        npcId: 'b4_copper_hellhounds',
        name: 'Grinning Hellhounds & Copper Pile',
        title: 'Tier 7 Ladder Toll (Room 79)',
        sprite: 'mountain_lion',
      },
      {
        id: 'npc_b4_djinni',
        npcId: 'b4_djinni_stair',
        name: 'Lesser Djinni of the Abyss',
        title: 'Tier 8 Spiral Stair (Room 87)',
        sprite: 'gargoyle',
      },
      {
        id: 'npc_b4_eye_crater',
        npcId: 'b4_eye_of_zargon_crater',
        name: 'The Volcanic Eye of Zargon',
        title: 'Underground City Crater (Area Q)',
        sprite: 'prop_shrine',
      },
    ],
    triggers: [
      {
        kind: 'zargon_slide',
        once: true,
        message: 'WHOOOSH!! Room 93’s hallway tilts into a greased chute — tumbling you straight toward Room 100, the slime-covered LAIR OF ZARGON!',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #<..:..:.O#####."..".?.O#####B...?.B..#  ',
      '  #.........+...+....K....+...+.........#  ',
      '  #.........#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..,..,..O#####....N....#####.........#  ',
      '  #....5....+...+....^....+...+....B....#  ',
      '  #....K....#####.........#####.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..B...O..#####B...X...B#####B...?.B..#  ',
      '  #.........+...+.*..K..*.+...+.........#  ',
      '  #.........#####.........#####.........#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },
  // =========================================================================
  // MODULE B5: HORROR ON THE HILL (Douglas Niles, 1983) — ALL 5 HANDCRAFTED FLOORS!
  // =========================================================================
  hill_f1: {
    id: 'hill_f1',
    name: 'Surface of The Hill — Slopes, Cottage & Graveyard',
    defaultBossId: 'b5_hill_ogre',
    defaultRelicId: 'sunblade_1',
    customMonsters: {
      '[': 'killer_bee',
      ']': 'steam_weevil',
      '{': 'piranha_bird',
    },
    notes: [
      'RIVER SHRILL LANDING (#1): Geothermal steam plumes rise from the volcanic Hill ahead. Watch for Killer Bees in the berry glade, Hobgoblin camps on the western slope, a mysterious cottage in the central clearing, and the Haunted Graveyard leading into the Ruined Monastery.',
      'STEAMING RIDGE TRAIL (#8): Razor-beaked Piranha Birds nest above the scree. Just east lies the Haunted Graveyard (#18) and the broken stone steps descending into the Ruined Monastery!',
    ],
    triggers: [
      {
        kind: 'steam_geyser',
        once: true,
        message: 'HSSSSSH!! A volcanic Steam Vent (#10) erupts across the cavern floor, drawing glowing Steam Weevils out of the cracks!',
      },
    ],
    npcs: [
      {
        id: 'npc_b5_sisters_cottage',
        npcId: 'b5_sisters_cottage',
        name: 'Rosabella & Rosalinda',
        title: 'Plump Gray-Haired Sisters of the Cottage',
        sprite: 'cleric',
      },
      {
        id: 'npc_b5_neanderthals',
        npcId: 'b5_neanderthals',
        name: 'Neanderthal Chieftain',
        title: 'Peaceful Cave-Dwellers of The Hill',
        sprite: 'dwarf',
      },
    ],
    obstacles: [
      {
        name: 'Glade of Magical Berries (#6)',
        text: 'Three wild bushes heavy with shimmering crimson berries grow beside the buzzing beehive.',
        dialogueNpcId: 'b5_berry_glade',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #..B...?..#   #..[...C..#   #..]...C..#  ',
      '  #.........#####.........#####.........#  ',
      '  #...<.....+...+....!....+...+....^....#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........#   #....[....#   #....]....#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..;...O..#   #..B...B..#   #.........#  ',
      '  #.........#####.........#####.........#  ',
      '  #...;..*..+...+....N....+...+....N....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....;....#   #.........#   #.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..g...K..#   #..{...?..#   #..h...h..#  ',
      '  #.........#####.........#####.........#  ',
      '  #...X..C..+...+....T....+...+....>....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....g....#   #....{....#   #....h....#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },
  hill_f2: {
    id: 'hill_f2',
    name: 'The Ruined Monastery — Magic Fountain & Ogre Guardroom',
    defaultRelicId: 'b5_dagger_2',
    extraRelicIds: ['b5_bag_of_holding'],
    customMonsters: {
      '_': 'giant_centipede',
    },
    notes: [
      'MONASTIC LIBRARY (#29): Rotting chronicles of the Hill Monks describe the Magic Fountain in the central garden — some drinkers gained wondrous vigor, while unlucky novices withered!',
    ],
    npcs: [
      {
        id: 'npc_b5_monastery_prisoners',
        npcId: 'b5_monastery_prisoners',
        name: 'Captive Neanderthals',
        title: 'Four Imprisoned Cave-Dwellers (#34)',
        sprite: 'dwarf',
      },
    ],
    obstacles: [
      {
        name: 'Garden of the Magic Fountain (#30)',
        text: 'Crystal-clear water bubbles from a mossy stone fountain in the quiet courtyard.',
        dialogueNpcId: 'b5_magic_fountain',
      },
      {
        name: 'Hobgoblin Supply Room (#35)',
        text: 'Stacks of spears, dry rations, and black powder kegs meant for raiding Guido’s Fort.',
        dialogueNpcId: 'b5_supply_room_35',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #..u..._..#   #..g...K..#   #..s...s..#  ',
      '  #.........#####.........#####.........#  ',
      '  #...<..u..+...+....g....S...+...s...*.#  ',
      '  #.........#####.........#####.........#  ',
      '  #...._....#   #....g....#   #.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..e...C..#   #..B...B..#   #..?......#  ',
      '  #.........#####.........#####.........#  ',
      '  #....e....+...+....!....+...+....K....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....e....#   #.........#   #.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..U...O..#   #..N......#   #..;...;..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....*....+...+....!....+...+....>....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....U....#   #.........#   #....;....#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },
  hill_f3: {
    id: 'hill_f3',
    name: 'Dungeon Level I — Stronghold of the Hobgoblin King',
    defaultBossId: 'b5_moray_vaco',
    extraBossIds: ['b5_hobgoblin_king'],
    defaultRelicId: 'b5_bugbear_axe_1',
    extraRelicIds: [
      'b5_moray_mace_1',
      'b5_elven_cloak',
      'b5_longbow_1',
      'b4_ring_fire_resist',
      'b5_hobgoblin_spear_1',
    ],
    customMonsters: {
      '|': 'robber_fly',
      '{': 'piranha_bird',
      '-': 'thoul',
    },
    notes: [
      'IRON TRAPDOOR CHUTE (#62): A greasy iron floor-plate in the corner drops 300 feet straight down into the Twisting Labyrinth (Level II)! Step around it unless you want a one-way express ride.',
    ],
    triggers: [
      {
        kind: 'trapdoor_chute',
        once: true,
        targetDepth: 4,
        message: 'WHOOOSH!! The Trapdoor Chute (#62) drops open beneath your boots — plunging you 300 feet down into the Twisting Labyrinth (Level II)!',
      },
    ],
    npcs: [
      {
        id: 'npc_b5_cullen_defilch',
        npcId: 'b5_cullen_defilch',
        name: 'Cullen DeFilch',
        title: 'Imprisoned Thief (Lv 2, #43)',
        sprite: 'thief',
      },
      {
        id: 'npc_b5_gareth_ironhand',
        npcId: 'b5_gareth_ironhand',
        name: 'Gareth Ironhand',
        title: 'Chained Dwarf Smith (Lv 2, #49)',
        sprite: 'dwarf',
      },
    ],
    obstacles: [
      {
        name: 'Goblin Arena War Dogs (#51)',
        text: 'Two fierce war dogs snarl protectively over the bodies of four fallen adventurers and their magic gear.',
        dialogueNpcId: 'b5_arena_wardogs',
      },
      {
        name: 'Main Hobgoblin War-Stores (#52)',
        text: 'Piled siege crates, lamp oil, and weapon racks supplying the Hobgoblin King’s army.',
        dialogueNpcId: 'b5_supply_room_52',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #..3...*..#   #..*..X..*#   #..;...N..#  ',
      '  #.........#####.........#####.........#  ',
      '  #..<...N..+...+.........+...+....;....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....3....#   #.........#   #.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..T......#   #..?.....^#   #..|...K..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....!....+...+....!....+...+....{....#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........#   #.........#   #..|...{..#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..-......#   #..;...O..#   #..B...*..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....*....+...+....;....+...+...X..>..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....-....#   #....;....#   #..*...B..#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },
  hill_f4: {
    id: 'hill_f4',
    name: 'Dungeon Level II — Twin Octagons & Emperor Derywinki III',
    defaultBossId: 'b5_derywinki_emperor',
    defaultRelicId: 'b5_ghoul_shortsword_2',
    extraRelicIds: ['b4_ring_fire_resist', 'b5_derywinki_shield_2'],
    customMonsters: {
      ']': 'steam_weevil',
      '}': 'lava_lizard',
    },
    notes: [
      'NORTH OCTAGON ROOM (#70): Eight doorways branch out into the Twisting Labyrinth. Scratched into the stone: "Bow to Emperor Derywinki III in the central hall, or he’ll chop you to ribbons!"',
    ],
    triggers: [
      {
        kind: 'steam_geyser',
        once: true,
        message: 'HSSSSSH!! Superheated volcanic steam blasts from Vent #83 as Steam Weevils and a Lava Lizard swarm out!',
      },
    ],
    obstacles: [
      {
        name: 'Phosphorescent Stream Camp (#84)',
        text: 'Glowing pale-blue lichen illuminates a cool underground stream descending toward the Lava Caverns.',
        dialogueNpcId: 'b5_stream_camp',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #..9...?..#   #..h...h..#   #..v...*..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....<....+...+....*....S...+....v....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....9....#   #....h....#   #.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..4...K..#   #..B...*..#   #..6...C..#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........+...+....X....+...+....T....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....4....#   #.........#   #.........#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..9...C..#   #..]...}..#   #..u...u..#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........+...+....^....+...+..!...>..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....9....#   #....]....#   #..u...u..#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },
  hill_f5: {
    id: 'hill_f5',
    name: 'Dungeon Level III — Lava Bridges & Lair of the Red Dragon',
    defaultBossId: 'b5_kobold_chief',
    extraBossIds: ['b5_red_dragon'],
    defaultRelicId: 'b5_kobold_shortsword_2',
    extraRelicIds: [
      'b5_dragonslayer_1',
      'b5_hill_plate_1',
      'b5_rod_cancellation',
      'b5_bag_of_devouring',
    ],
    customMonsters: {
      '}': 'lava_lizard',
      '-': 'spitting_cobra',
    },
    notes: [
      'PHOSPHORESCENT LANDING (#85): Heat shimmers across the Bridges of Death ahead. Rumor holds that a fallen veteran’s cavern to the southwest hides a Dragonslayer blade and a secret back door into the Red Dragon’s lair!',
      'OLD WARRIOR’S JOURNAL (#99): "I broke my shield against the Red wyrm’s breath, yet my Dragonslayer sword bit deep! Take my blade and plate, slip through this secret eastern door, and strike before the beast inhales!"',
    ],
    triggers: [
      {
        kind: 'chamber_darkness',
        once: true,
        message: 'CHAMBER OF DARKNESS (#91): Unnatural darkness snuffs ordinary torchlight! Only a Light spell or radiant weapon pierces the gloom.',
      },
    ],
    obstacles: [
      {
        name: 'Basking Lava Lizards (#98)',
        text: 'Two massive rock-shelled Lava Lizards doze beside a glowing magma vent and a cluster of uncut rubies.',
        dialogueNpcId: 'b5_lava_lizard_sneak',
      },
      {
        name: 'Mile-Long Escape Tunnel (#19)',
        text: 'A cool upward draft carries the smell of pine and River Shrill — the secret dragon-tunnel leading straight back to Guido’s Fort!',
        dialogueNpcId: 'b5_escape_tunnel',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #..u...?..#   #~~d...O~~#   #..d...*..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....<....+...+....d....+...+....X....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....u....#   #~~..d..~~#   #....d....#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #.........#   #..-...C..#   #..}...K..#  ',
      '  #.........#####.........#####.........#  ',
      '  #..^...K..+...+....T....+...+....!....#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........#   #....-....#   #....}....#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #..?...*..#   #..B...B..#   #.........#  ',
      '  #.........#####.........#####.........#  ',
      '  #....*....S...+.*..X..*.+...+....!....#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........#   #..B...B..#   #....C....#  ',
      '  ###########   ###########   ###########  ',
      '                                           ',
    ],
  },
  // ============================================================================
  // MODULE B6: THE VEILED SOCIETY (David "Zeb" Cook, 1984)
  // ============================================================================
  b6_cellars_f1: {
    id: 'b6_cellars_f1',
    name: 'Act I — Beneath the Floors (Specularum Cellars)',
    notes: [
      'GOODWIFE THANATO’S CELLAR (#5): Fresh earth spills from a pried-back masonry slab behind the turnip barrels. Muffled shovels and hushed voices echo from the tunnels ahead!',
      'THE UNBURIED DEAD (#6): A harmless, softly chuckling glow drifts over three collapsed rubble mounds — old buried treasure glints beneath the restless corpses!',
    ],
    triggers: [
      {
        kind: 'b6_collapsing_beam',
        once: true,
        message: 'KOBOLD BEAM TRAP (#3): Sneering kobolds yank the timber prop out from under a cracked cellar beam!',
      },
      {
        kind: 'b6_refuse_pit',
        once: true,
        message: 'INN REFUSE CISTERN (#4): A rotting wooden grate overhead bursts open in a cascade of tavern slops!',
      },
    ],
    npcs: [
      {
        id: 'npc_b6_enslaved_diggers',
        npcId: 'b6_enslaved_diggers',
        name: 'Captured Tunnel-Diggers',
        title: 'Enslaved Specularum Citizens (#1)',
        sprite: 'porter',
      },
    ],
    obstacles: [
      {
        name: 'Fortunato’s Cellar Crime Scene (#2)',
        text: 'A freshly dug trench holds a sailcloth-wrapped bundle — the strangled body of young Lucia Vorloi, surrounded by forensic clues!',
        dialogueNpcId: 'b6_lucia_crime_scene',
      },
      {
        name: 'Turano’s Guest House Table (#7)',
        text: 'Digging tools, a black Society hood, an empty bottle of Trouscan Estates sweet brown wine, and a marked city map of Specularum!',
        dialogueNpcId: 'b6_turano_clues',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #..N......#   #..;...?..#   #..d...C..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....<....+...+....;....+...+....^....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....e....#   #....;....#   #....d....#  ',
      '  #####+#####   #####+#####   #####+#####  ',
      '      #.#           #.#           #.#      ',
      '  #####+#####   #####+#####   #####+#####  ',
      '  #.........#   #..B...,..#   #..N...z..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....^....+...+....!....+...+....z....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....e....#   #....,....#   #..C...z..#  ',
      '  ###########   #####+#####   ###########  ',
      '                    #.#                    ',
      '                #####+#####                ',
      '                #..c...B..#                ',
      '                #.........#                ',
      '                #..!...>..#                ',
      '                #.........#                ',
      '                #....c....#                ',
      '                ###########                ',
      '                                           ',
    ],
  },
  b6_streets_f2: {
    id: 'b6_streets_f2',
    name: 'Act II — Streets of Specularum (Riot, Ambush & Chase)',
    defaultBossId: 'b6_flaviare',
    extraBossIds: ['b6_giant_guard'],
    notes: [
      'MARKETPLACE RIOT SQUARE: Radu agitators scream that House Torenescu murdered Lucia Vorloi! Thirty Ducal horsemen seal the avenues — chase the Veiled Orator down the side tunnel or slip into Coelina’s safe house!',
    ],
    triggers: [
      {
        kind: 'b6_riot_crowd',
        once: true,
        message: 'RIOTING CROWD: Panicked commoners flood the cobblestones as paving stones fly!',
      },
      {
        kind: 'b6_veiled_ambush_lamps',
        once: true,
        message: 'LANTERN ALLEY AMBUSH: Hooded figures snap every streetlamp dark at once!',
      },
      {
        kind: 'b6_collapsing_booth',
        once: true,
        message: 'COLLAPSING VENDOR BOOTH: Fleeing Society bowmen topple a fruit stall into your path!',
      },
      {
        kind: 'b6_runaway_cart',
        once: true,
        message: 'RUNAWAY FISHMONGER’S CART: A heavy cart breaks loose and barrels down the cobbled slope!',
      },
    ],
    npcs: [
      {
        id: 'npc_b6_coelina',
        npcId: 'b6_coelina_safehouse',
        name: 'Coelina',
        title: 'Specularum Citizen (Safe House)',
        sprite: 'halfling',
      },
      {
        id: 'npc_b6_orator',
        npcId: 'b6_veiled_orator',
        name: 'The Veiled Orator',
        title: 'Cornered Riot Instigator (Escape Tunnel)',
        sprite: 'thief',
      },
      {
        id: 'npc_b6_simion',
        npcId: 'b6_simion_wharf',
        name: 'Simion Torenescu',
        title: 'Statesman of House Torenescu (Jade Sea Wharf)',
        sprite: 'fighter',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #..N...?..#   #..B...9..#   #..B...?..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....<....+...+....^....+...+....C....#  ',
      '  #.........#####.........#####.........#  ',
      '  #....,....#   #....,....#   #.........#  ',
      '  #####+#####   #####+#####   ###########  ',
      '      #.#           #.#                    ',
      '  #####+#####   #####+#####   ###########  ',
      '  #..B...?..#   #..^...,..#   #..a...a..#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........+...+....X....+...+....^....#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........#   #....,....#   #.........#  ',
      '  ###########   ###########   #####+#####  ',
      '                                  #.#      ',
      '                ###########   #####+#####  ',
      '                #..B...X..#   #.........#  ',
      '                #.........#####.........#  ',
      '                #....>....+...+....^....#  ',
      '                #.........#####.........#  ',
      '                #....C....#   #....a....#  ',
      '                ###########   ###########  ',
      '                                           ',
    ],
  },
  b6_chambers_f3: {
    id: 'b6_chambers_f3',
    name: 'Act III — Blue Water Mead Hall & Chambers of the Veiled Ones',
    defaultBossId: 'b6_antonito_radu',
    extraBossIds: ['b6_cartha_radu', 'b6_zweis_radu'],
    customMonsters: {
      '}': 'sirenflower',
    },
    notes: [
      'SIRENFLOWER PASSAGE (#4): A dizzying, honey-sweet perfume drifts from a softly glowing violet bloom down this side chamber — its thorny roots clutch gleaming coins! Burn the root with Oil!',
      'THE SECRET CHAMBER (#8): Anton Radu — patriarch of House Radu — lies freshly stabbed across the crimson rug! Usurper Cartha Radu stands over young Zweis Radu with a bloodied sword!',
    ],
    npcs: [
      {
        id: 'npc_b6_akarios',
        npcId: 'b6_akarios_mead_hall',
        name: 'Akarios the Shipwright',
        title: 'Red-Haired Suspect (Blue Water Mead Hall #1)',
        sprite: 'bandit',
      },
      {
        id: 'npc_b6_estaish',
        npcId: 'b6_estaish_cell',
        name: 'Estaish of the Elvenguard',
        title: 'Captive Ducal Witness (#7)',
        sprite: 'elf',
      },
    ],
    obstacles: [
      {
        name: 'Robing Chamber Wardrobe (#3)',
        text: 'Rows of crimson robes and black Veiled Society hoods hang neatly beside an airlock door.',
        dialogueNpcId: 'b6_robing_chamber',
      },
      {
        name: 'Hidden Cellar Exit to Specularum (#8)',
        text: 'A concealed street-level trapdoor leading straight back out to the Plaza of Lucor in Specularum!',
        dialogueNpcId: 'b6_escape_specularum',
      },
    ],
    rows: [
      '                                           ',
      '  ###########   ###########   ###########  ',
      '  #..B...?..#   #..r...C..#   #..B...!..#  ',
      '  #.........#####.........#####.........#  ',
      '  #....<....+...+....,....+...+.........#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........#   #.........#   #.........#  ',
      '  ###########   #####+#####   #####+#####  ',
      '                    #.#           #.#      ',
      '  ###########   #####+#####   #####+#####  ',
      '  #..C...,..#   #..B...c..#   #..N...O..#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........+...+....X....+...+....}....#  ',
      '  #.........#####.........#####.........#  ',
      '  #.........#   #..c...B..#   #....C....#  ',
      '  #####+#####   #####S#####   ###########  ',
      '      #.#           #.#                    ',
      '  #####+#####   #####+#####                ',
      '  #..B...?..#   #..N...X..#                ',
      '  #.........#####.........#                ',
      '  #.........S...+....X....#                ',
      '  #.........#####.........#                ',
      '  #.........#   #..C...!..#                ',
      '  ###########   ###########                ',
      '                                           ',
    ],
  },

  // =========================================================================
  // B7: RAHASIA — 6 HANDCRAFTED FLOORS (Temple of Gray Mountain + Elyas' Tower)
  // =========================================================================
  b7_upper_temple_f1: {
    id: 'b7_upper_temple_f1',
    name: 'Temple of Gray Mountain — Courtyard & Upper Level (Areas 1–24)',
    defaultBossId: 'b7_courtyard_weird',
    defaultRelicId: 'b7_rahasia_pendant',
    customMonsters: {
      m: 'siswa',
      d: 'gargoyle',
    },
    notes: [
      'Compass Rose & Pointing Hand (Area 14): An ornate compass rose is carved into the stone floor; a painted hand on the north wall points EAST, directing Siswa on a counter-clockwise ritual circuit of the temple.',
      'Dusty Footprints (Area 16/17): Tracks in the dust lead north toward shimmering one-way portal halls (Area 18). Remember: Siswa are charmed elves—use SUBDUE mode or Siswa Robes to spare them!',
    ],
    obstacles: [
      {
        name: 'Statue Holding Rahasia’s Golden Pendant (Area 22e)',
        text: 'An elven sage statue wears a glittering golden pendant set with black jade (worth 1,300 GP). An indentation on the back matches a missing ring...',
        dialogueNpcId: 'b7_pendant_statue',
      },
      {
        name: 'The Well of Punishment (Area 23)',
        text: 'Before the giant bearded statue yawns a 4-foot stone altar mouth dropping 50 feet straight down into damp darkness.',
        dialogueNpcId: 'b7_well_of_punishment',
      },
      {
        name: 'Folded Siswa Temple Robes (Area 16)',
        text: 'Ten dusty brown hooded temple robes lie neatly folded before Elyas’s statue.',
        dialogueNpcId: 'b7_siswa_robes_pile',
      },
      {
        name: 'Hungry Gargoyle Shrine (Area 13)',
        text: 'Low rasping breath echoes behind the 15-foot bearded statue beside half-chewed leather sacks stamped with twin black panthers.',
        dialogueNpcId: 'b7_gargoyle_shrine',
      },
    ],
    npcs: [
      {
        id: 'b7_npc_teikus',
        npcId: 'b7_teikus_bandit',
        name: 'Teikus the Lost Bandit',
        title: 'Confused Temple Raider (Area 21)',
        sprite: 'bandit',
      },
      {
        id: 'b7_npc_alki',
        npcId: 'b7_alki_elf',
        name: 'Alki, Elven Warrior-Seer',
        title: 'Stranded Devotee of Rahasia (Area 24)',
        sprite: 'elf',
      },
    ],
    portals: [
      {
        id: 'b7_f1_j21',
        kind: 'pattern_portal',
        name: 'Hall Junction 21 (Receiving Portal)',
        destinations: [
          {
            label: 'Step through the shimmering archway back toward the Middle Temple (Area 32)',
            targetDepth: 2,
            targetPortalId: 'b7_f2_r32',
            description: 'One-way magical hallway shimmer leading down to Floor 2.',
          },
        ],
      },
      {
        id: 'b7_f1_j18',
        kind: 'pattern_portal',
        name: 'Hall Junction 18 (Sending Portals to Floor 2)',
        destinations: [
          {
            label: 'North Portal → Middle Temple Southwest Junction (Area 32)',
            targetDepth: 2,
            targetPortalId: 'b7_f2_r32',
            description: 'You see shadowy lantern-bearers far ahead—silently teleports to Floor 2!',
          },
          {
            label: 'East Portal → Middle Temple Southeast Junction (Area 34)',
            targetDepth: 2,
            targetPortalId: 'b7_f2_t33',
            description: 'One-way silent teleport down into the Great Temple outer ring!',
          },
        ],
      },
    ],
    triggers: [
      {
        kind: 'b7_bandit_ambush',
        once: true,
        message: 'Four ragged bandits burst out of the north wall from a hidden portal, swords raised—then their leader Teikus yells: "Hold! They aren’t Siswa!"',
      },
      {
        kind: 'b7_well_chute',
        once: false,
        targetDepth: 3,
        targetX: 27,
        targetY: 17,
        message: 'You slip into the damp Well of Punishment and plummet 50 feet onto stuffed leather mats in Area 48 (Floor 3)!',
      },
    ],
    rows: [
      '                                 ',
      '  #####   #############   #####  ',
      '  #..&#   #..m..C..m..#   #&..#  ',
      '  #.^.#   #.....m.....#   #...#  ',
      '  #.?.#####.....+.....#####...#  ',
      '  #...+.................+.....#  ',
      '  ##+##   #############   ##+##  ',
      '   #.#                     #.#   ',
      '  ##+###                 ###+##  ',
      '  #!...#   ###########   #..N.#  ',
      '  #....#   #..?...C..#   #....#  ',
      '  ##+###   ##+#####+##   ###+##  ',
      '  #....#   #....N....#   #....#  ',
      '  #.^!.#####...+....+#####.!..#  ',
      '  #....+........+........+....#  ',
      '  ######..#####+#####..########  ',
      '  #..C.#..#.uuuuuuu.#..#......#  ',
      '  #....+..+.uuXCuuu.+..+..!..d#  ',
      '  #..>.#..#.uuuuuuu.#..#...C..#  ',
      '  #....####....<....####......#  ',
      '  #############################  ',
    ],
  },

  b7_middle_temple_f2: {
    id: 'b7_middle_temple_f2',
    name: 'Temple of Gray Mountain — Middle Level & Great Temple (Areas 25–35)',
    defaultBossId: 'b7_bone_golem',
    customMonsters: {
      m: 'siswa',
      M: 'siswa_guard',
    },
    notes: [
      'Great Temple Warning (Area 29): Two Siswa Guards flank the Compass Rose. Beyond lies the Great Temple (Area 35)—wearing Siswa Temple Robes fools both guards and Elyas’s monstrous Bone Golem!',
    ],
    obstacles: [
      {
        name: 'KESINI & KESANA Alcoves (Area 28 — Hall of the Siswa)',
        text: 'Two 10-foot stone alcoves face each other across the stained dining tables: "KESINI" (West — receives food from Floor 3) and "KESANA" (East — magical garbage chute to the northern swamp).',
        dialogueNpcId: 'b7_kesini_middle',
      },
    ],
    portals: [
      {
        id: 'b7_f2_r32',
        kind: 'pattern_portal',
        name: 'Southwest Junction (Area 32 — Portal Receiver)',
        destinations: [
          {
            label: 'Step north through the return shimmer to Upper Temple (Area 21)',
            targetDepth: 1,
            targetPortalId: 'b7_f1_j21',
            description: 'One-way teleport hall returning to Floor 1.',
          },
        ],
      },
      {
        id: 'b7_f2_t33',
        kind: 'pattern_portal',
        name: 'Northeast Junction (Area 33 — Sending Portal)',
        destinations: [
          {
            label: 'Walk into the shadowy north hall → Upper Temple Junction 21 (Floor 1)',
            targetDepth: 1,
            targetPortalId: 'b7_f1_j21',
            description: 'Silent teleport back up to Upper Temple Level.',
          },
        ],
      },
    ],
    triggers: [
      {
        kind: 'b7_rahib_escape',
        once: true,
        message: 'Behind the altar of the Great Temple, a black-robed cleric—THE RAHIB—flings his arms wide and vanishes in a roaring flash of smoke and flame down a secret trapdoor! The 15-foot clay statue cracks open, revealing a FOUR-ARMED BONE GOLEM!',
      },
    ],
    rows: [
      '                                 ',
      '  #############################  ',
      '  #..&.........6...........&..#  ',
      '  #..#######################..#  ',
      '  #..#.........>...........#..#  ',
      '  #..#.......B.X.B.........#..#  ',
      '  #..+........^............+..#  ',
      '  #..#.....................#..#  ',
      '  #..#.........B...........#..#  ',
      '  #..##########+############..#  ',
      '  #..........M.N.M............#  ',
      '  ###########++################  ',
      '  #..P..#             #..m.m..#  ',
      '  #..C..+#############+.......#  ',
      '  #####+#..B...!..B...#+#######  ',
      '  #..m..+.............+..m..m.#  ',
      '  #.....#.............#.......#  ',
      '  #######++++#####++++#########  ',
      '  #....<.......#.......<......#  ',
      '  #............#..............#  ',
      '  #############################  ',
    ],
  },

  b7_lower_temple_f3: {
    id: 'b7_lower_temple_f3',
    name: 'Temple of Gray Mountain — Lower Level, Rahib’s Sanctum & Cells (Areas 36–49)',
    defaultBossId: 'b7_the_rahib',
    defaultRelicId: 'b7_elyas_sword_1',
    extraRelicIds: ['b7_elyas_sword_1', 'b7_elyas_snake_staff', 'b7_ring_animal_control'],
    keyOverride: { id: 'b7_temple_keys', name: 'The Rahib’s Temple Master Keys' },
    customMonsters: {
      p: 'black_panther',
      r: 'giant_rat',
      M: 'siswa_guard',
    },
    notes: [
      'The Rahib’s Study Diagrams (Area 39): Sketches of Merisa, Sylva, and Rahasia alongside maps of Kota-Hutan. Marginal notes reveal the command word "SULIT" opens the secret eastern door in his bedchamber to the Ancient Tunnel!',
      'Stair of Locks Note (Area 45): Three heavy iron-locked doors seal the secret stairway connecting the Great Temple to Rahasia’s Father’s Treasure Room.',
    ],
    obstacles: [
      {
        name: 'Magic-Word Secret Wall (Area 40a — Ancient Tunnel)',
        text: 'Smooth dwarven stone forms the east alcove of the Rahib’s bedchamber. Scuff marks in the plush red carpet stop right at the wall.',
        dialogueNpcId: 'b7_magic_word_door',
      },
      {
        name: 'Reception Room Portals & Iron Gong (Area 41)',
        text: 'Three iron-barred alcoves bear "KESINI" (North — from Roadside Shrine) and "KESANA" (South → Hall of Siswa, West → Kota-Hutan Roadside Shrine). A bronze gong hangs beside them.',
        dialogueNpcId: 'b7_reception_room_portals',
      },
    ],
    npcs: [
      {
        id: 'b7_npc_ular_taman',
        npcId: 'b7_ular_taman_npc',
        name: 'Ular-Taman',
        title: 'Wise Serpent Guardian of Elyas (Area 42)',
        sprite: 'ular_taman',
      },
      {
        id: 'b7_npc_baik_telor',
        npcId: 'b7_baik_telor_npc',
        name: 'Baik Telor',
        title: 'Imprisoned Level 4 Fighter (Cell 49b)',
        sprite: 'fighter',
      },
      {
        id: 'b7_npc_hasan',
        npcId: 'b7_hasan_npc',
        name: 'Hasan',
        title: 'Rahasia’s Betrothed (Cell 49q)',
        sprite: 'elf',
      },
    ],
    portals: [
      {
        id: 'b7_f3_tower_tunnel',
        kind: 'pattern_portal',
        name: 'Tower Tunnel (Area 44a → Gates of Elyas’ Tower)',
        destinations: [
          {
            label: 'Squeeze through the 200-foot narrow tunnel to Elyas’ Buried Tower (Floor 4)',
            targetDepth: 4,
            description: 'The forgotten passage Ular-Taman guarded for generations.',
          },
        ],
      },
    ],
    triggers: [
      {
        kind: 'b7_father_haunt',
        once: true,
        message: 'A stately elven apparition—the Haunt of Rahasia’s Father—materializes and recites: "By the Rahib’s hand was I here penned... Hasan is in the dungeon south; my gold is toward the north. An ally in the dragon guard waits before the gold. The Rahib is but a pawn; a darker evil lies below!"',
      },
    ],
    rows: [
      '                                 ',
      '  #############################  ',
      '  #..k.X..#....<....#...*..K..#  ',
      '  #...B...#....^....#...C..&..#  ',
      '  #.......#.........#...K..N..#  ',
      '  ####+#######+++#######S###L##  ',
      '  #...N...#.........#.........#  ',
      '  #.......+.........+....?....#  ',
      '  ####S####.........#.........#  ',
      '  #..p....#....+....####+######  ',
      '  #....p.!#...r.r...#....!....#  ',
      '  #....>..+...r.r...+.........#  ',
      '  #########+#######+###########  ',
      '  #.....M...M.....#...........#  ',
      '  #...............+...........#  ',
      '  ####L#######L#####L##########  ',
      '  #..?.#....C....#..?..L......#  ',
      '  #....#.........#.....#..B...#  ',
      '  #....+.........+.....#......#  ',
      '  #....................#......#  ',
      '  #############################  ',
    ],
  },

  b7_elyas_tower_f4: {
    id: 'b7_elyas_tower_f4',
    name: 'Elyas’ Buried Tower — Halls of Grandeur (Areas 50–84)',
    defaultBossId: 'b7_karelena',
    defaultRelicId: 'b7_wine_superb',
    extraRelicIds: ['b7_wine_superb', 'b7_merisa_bracelet', 'b7_wine_sour', 'b7_orc_mace_1', 'b7_wine_good'],
    customMonsters: {
      p: 'black_panther',
      r: 'giant_rat',
      s: 'giant_spider',
    },
    notes: [
      'Scorched Parchment in Burned Library (Area 71): "Once the three are snared in the trap I have prepared for them, I... after this, I will take it to the throne and... the destruction shall signal... banished for all eternity."',
      'Upper Hall of Statues (Area 83): Life-sized platinum-coated statues of smiling adventurers running with outstretched arms line the alcoves—victims of Elyas’s Transmuter Trap below!',
    ],
    obstacles: [
      {
        name: 'The Three Sealed Witch Coffins (Area 54A/B/C)',
        text: 'Around a heatless blue-flamed brazier sit three stone coffins: Karelena (sealed in lead), Solorena (seals broken, skeleton clutching a scroll), and Trilena (sealed in lead).',
        dialogueNpcId: 'b7_witch_coffins',
      },
      {
        name: 'Hall of Rubble — Charred Beams (Area 52)',
        text: 'Broken beams and granite rubble from Elyas’s collapsed upper tower lie heaped in the center—glints of gems sparkle beneath the stones.',
        dialogueNpcId: 'b7_rubble_search',
      },
      {
        name: 'Curtain of Blazing Red Light (Area 69)',
        text: 'The entire southern wall blazes with a shimmering crimson curtain of light. Stepping straight into it flashes white and turns you right back around!',
        dialogueNpcId: 'b7_curtain_of_light',
      },
      {
        name: 'Elyas’s Laboratory & Pink-Feathered Hat (Area 70)',
        text: 'Dusty glass coils and cracked alchemical jars line two tables. Between two east alcoves hangs a woman’s flashy hat with a bright pink feather.',
        dialogueNpcId: 'b7_pink_hat_lab',
      },
    ],
    npcs: [
      {
        id: 'b7_npc_miryala',
        npcId: 'b7_miryala_npc',
        name: 'Miryala',
        title: 'Kidnapped Elven Maiden (Cell 63)',
        sprite: 'elf',
      },
      {
        id: 'b7_npc_merdiz',
        npcId: 'b7_merdiz_npc',
        name: 'Merdiz the Magician',
        title: 'Chained Level 4 Wizard (Cell 65)',
        sprite: 'magic-user',
      },
      {
        id: 'b7_npc_book_years',
        npcId: 'b7_book_of_years',
        name: 'Book of Years & Windscribe',
        title: 'Sentient Chronicle & Quill (Area 54)',
        sprite: 'prop_note',
      },
    ],
    elevators: [
      {
        id: 'b7_f4_well_whispers',
        kind: 'elevator',
        name: 'Well of Whispers — Blue Disc Elevator (Area 84)',
        destinations: [
          {
            label: 'Speak "NWAD" — Descend 1,000 ft on the glowing blue disc → Elyas’ Treasury (Floor 5, Area 85)',
            targetDepth: 5,
            targetPortalId: 'b7_f5_well_bottom',
            description: 'Moaning stone statues echo softly as the levitating blue disc sinks smoothly into the earth.',
          },
        ],
      },
    ],
    portals: [
      {
        id: 'b7_f4_throne',
        kind: 'altar_portal',
        name: 'Cast-Iron Receiving Throne (Area 54)',
        destinations: [
          {
            label: 'Examine the Iron Throne (receives travelers from the Inner Sanctum on Floor 6)',
            targetDepth: 4,
            targetPortalId: 'b7_f4_throne',
            description: 'A one-way receiving throne paired with Room 100.',
          },
        ],
      },
    ],
    triggers: [
      {
        kind: 'pendulum_blades',
        once: false,
        message: 'A hidden ceiling slot clicks open in the Inner East Vault (Area 59)—a razor-sharp PENDULUM BLADE swings directly across the doorway!',
      },
      {
        kind: 'b7_slide_stairs',
        once: false,
        message: 'The top step of the East Stairs (Area 60) snaps flat into a greased stone chute! Heroes scramble to avoid sliding back into the Gelatinous Cube vault!',
      },
      {
        kind: 'magic_mouth',
        once: true,
        message: 'EAST ILLUSION ROOM (Area 68): A titanic RED DRAGON rears up and unleashes a blinding torrent of flame! Heroes who fail Save vs. Spells collapse believing they are incinerated—until allies shake them awake from Elyas’s illusion!',
      },
      {
        kind: 'b7_gas_room',
        once: false,
        message: 'A sickening sweet vapor chokes Area 77 (Gas-Filled Room) and torch flames gutter low!',
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #..?.#....?..#.&.?..!..#.^.*..#  ',
      '  #..C.#...2s..#....B....#..S...#  ',
      '  ###+#####+####.........#..6.^.#  ',
      '  #............+.........+......#  ',
      '  ###+#####+####+++++#####++#####  ',
      '  #..I.#..^....#.........#..X.p.#  ',
      '  #....+.......#....!....#......#  ',
      '  #####+########.........###+####  ',
      '  #....!.......#.........#..^r..#  ',
      '  #............#....,..,.#...r..#  ',
      '  ###+##########.........###+####  ',
      '  #....!.......#....<....#..o.K.#  ',
      '  #............###########..o...#  ',
      '  ###+######+###         ###+####  ',
      '  #..N.#..*....#         #..K...#  ',
      '  #....+.......#         #..N...#  ',
      '  ##############         ###+####  ',
      '                         #...@..#  ',
      '                         ########  ',
    ],
  },

  b7_treasury_arena_f5: {
    id: 'b7_treasury_arena_f5',
    name: 'Elyas’ Treasury, Wine Teleport Mazes & The Arena (Areas 85–95, 101–106)',
    defaultBossId: 'b7_solorena',
    defaultRelicId: 'b7_black_opal_eye',
    extraRelicIds: ['b7_potion_gaseous', 'b7_scroll_levitate', 'b7_perfume_cha', 'b7_scroll_levitate'],
    notes: [
      'Ancient Script Above the Silver Arch (Areas 102 & 105): "Once the portal is crossed, make no mistake, a part of my treasury you will make." (Warning: stepping through the glowing silver arches petrifies you into a platinum statue!)',
    ],
    obstacles: [
      {
        name: 'Karelena’s Pink-Hat Alcove (Area 89)',
        text: 'An iron gate bars an east alcove with a wall lever and a wide-brimmed pink-feathered hat on a peg.',
        dialogueNpcId: 'b7_karelena_alcove',
      },
      {
        name: 'Teleport Maze Archways (Areas 92–94)',
        text: 'Four numbered stone archways (1, 2, 3, 4) glow softly beyond the raised portcullis. One sequence reaches the Inner Sanctum; any wrong step drops you into The Arena!',
        dialogueNpcId: 'b7_teleport_maze',
      },
      {
        name: 'The Wine Taster Statue (Area 91)',
        text: 'A colossal cross-legged stone gourmand gapes upward above three lowered steel portcullises (North, West, South). Its plaque reads: "I judge by taste."',
        dialogueNpcId: 'b7_wine_taster',
      },
      {
        name: 'The Hanging Black Opal Eye (Area 105 — South Treasury)',
        text: 'Suspended on a 10-foot silver chain 40 feet above the polished marble floor glitters a fist-sized black opal—the source of the three witches’ power!',
        dialogueNpcId: 'b7_hanging_opal_eye',
      },
    ],
    npcs: [
      {
        id: 'b7_npc_solorena',
        npcId: 'b7_solorena_npc',
        name: '“Sylva” (Solorena)',
        title: 'Weeping Elven Maiden on Silk Pillows (Area 90)',
        sprite: 'witch_sister',
      },
    ],
    elevators: [
      {
        id: 'b7_f5_well_bottom',
        kind: 'elevator',
        name: 'Bottom of the Well — Blue Disc Elevator (Area 85)',
        destinations: [
          {
            label: 'Speak "PAH" — Ascend 1,000 ft on the glowing blue disc → Halls of Grandeur (Floor 4, Area 84)',
            targetDepth: 4,
            targetPortalId: 'b7_f4_well_whispers',
            description: 'The blue disc rises softly up the moaning shaft back to Floor 4.',
          },
        ],
      },
    ],
    portals: [
      {
        id: 'b7_f5_north_treasury_in',
        kind: 'pattern_portal',
        name: 'North Treasury Receiving Platform (Area 101)',
        destinations: [
          {
            label: 'Return to Inner Sanctum (Floor 6, Area 100)',
            targetDepth: 6,
            targetPortalId: 'b7_f6_sanctum_west',
            description: 'Step onto the silver disc back to the Dragon Sanctum.',
          },
        ],
      },
      {
        id: 'b7_f5_north_treasury_out',
        kind: 'pattern_portal',
        name: 'North Treasury Exit Platform (Area 103)',
        destinations: [
          {
            label: 'Teleport back to Inner Sanctum West Alcove (Floor 6, Area 100)',
            targetDepth: 6,
            targetPortalId: 'b7_f6_sanctum_west',
            description: 'Instant warp back to the Inner Sanctum.',
          },
        ],
      },
      {
        id: 'b7_f5_solorena_alcove',
        kind: 'pattern_portal',
        name: 'Solorena’s Lab-Receiving Alcove (Area 90)',
        destinations: [
          {
            label: 'Return via Pink-Hat Teleport to Elyas’ Laboratory (Floor 4, Area 70)',
            targetDepth: 4,
            description: 'Shortcut back up to Elyas’ Laboratory.',
          },
        ],
      },
      {
        id: 'b7_f5_arena_exit',
        kind: 'pattern_portal',
        name: 'North Arena Escape Platform (Area 95)',
        destinations: [
          {
            label: 'Climb onto the North Arena Platform → Teleport back to Wine Taster (Area 91)',
            targetDepth: 5,
            targetX: 8,
            targetY: 9,
            description: 'Escapes the Arena combat pit and returns you to Area 91!',
          },
        ],
      },
      {
        id: 'b7_f5_south_treasury_in',
        kind: 'pattern_portal',
        name: 'South Treasury Receiving Platform (Area 104)',
        destinations: [
          {
            label: 'Return to Inner Sanctum (Floor 6, Area 100)',
            targetDepth: 6,
            targetPortalId: 'b7_f6_sanctum_west',
            description: 'Warp back to the Dragon Sanctum.',
          },
        ],
      },
      {
        id: 'b7_f5_south_treasury_out',
        kind: 'pattern_portal',
        name: 'South Treasury Exit Platform (Area 106)',
        destinations: [
          {
            label: 'Teleport back to Inner Sanctum West Alcove (Floor 6, Area 100)',
            targetDepth: 6,
            targetPortalId: 'b7_f6_sanctum_west',
            description: 'Carry the Black Opal Eye back to the Obelisk on Floor 6!',
          },
        ],
      },
    ],
    triggers: [
      {
        kind: 'b7_transmuter_arch',
        once: false,
        message: 'A blinding silver flash erupts from Elyas’s Transmuter Archway (Area 102)—turning rash trespassers into gleaming PLATINUM STATUES!',
      },
      {
        kind: 'b7_transmuter_arch',
        once: false,
        message: 'A blinding silver flash erupts from the Transmuter Trap (Area 87)—do NOT step through the glowing silver arches!',
      },
      {
        kind: 'b7_transmuter_arch',
        once: false,
        message: 'A blinding silver flash erupts from the South Treasury Silver Archway (Area 105)—the ancient script warned you!',
      },
    ],
    rows: [
      '                                   ',
      '  #############   ###############  ',
      '  #&..K..C..&.#   #..K...!..B...#  ',
      '  #..C..N..K..#   #.............#  ',
      '  #.....^.....#   ######+########  ',
      '  #############        #.#         ',
      '  #############   ######+########  ',
      '  #!..........+...+.....^.....@.#  ',
      '  #.....!.....#   #...........<.#  ',
      '  #...........#   ######L########  ',
      '  #############   #..?.X..K..&..#  ',
      '                  #.............#  ',
      '  #############   ###############  ',
      '  #.....&.....#                    ',
      '  #...........#   ###############  ',
      '  #...........#   #&.....!.....&#  ',
      '  #.....B.....#   #.............#  ',
      '  #...........#   #......^......#  ',
      '  #...........#   #.............#  ',
      '  #############   ###############  ',
      '                                   ',
    ],
  },

  b7_inner_sanctum_f6: {
    id: 'b7_inner_sanctum_f6',
    name: 'Elyas’ Inner Sanctum & Three Elemental Temples (Areas 96–100)',
    defaultBossId: 'b7_trilena',
    customMonsters: {
      p: 'black_panther',
    },
    notes: [
      'Starry Dome of the Outer Temple (Area 96): A constellations fresco gleams overhead. Ask the silent Obelisk a question to awaken its riddle test—and bring the Black Opal Eye here to ignite its purifying spark!',
    ],
    obstacles: [
      {
        name: 'Temple of Fire — Engraved Hand Imprint (Area 97)',
        text: 'Frescoes of raging firestorms surround a stone altar. Behind it, a life-sized right hand is engraved in the west wall.',
        dialogueNpcId: 'b7_temple_of_fire',
      },
      {
        name: 'Three 20-Foot Dragon Head Statues (Area 100)',
        text: 'Three colossal stone dragon heads glare inward around the Dragon Throne. Blue gems glow in the north (Merisa) and south (Sylva) eyes; a pulsing RED gem burns in the west eye (Trilena)!',
        dialogueNpcId: 'b7_dragon_statues',
      },
      {
        name: 'Temple of Earth — Shattered Rubble Wall (Area 99)',
        text: 'Frescoes of towering crags surround a shattered west wall choked with boulders—narrow enough for a Halfling or Dwarf to squeeze through silently!',
        dialogueNpcId: 'b7_temple_of_earth',
      },
      {
        name: 'The Dragon Throne & Empty Right Eye Socket (Area 100)',
        text: 'Within the smaller central dragon’s hollowed neck rests an iron throne. Its left eye holds a black stone; its right eye socket waits empty for the purified Black Opal Eye!',
        dialogueNpcId: 'b7_dragon_throne',
      },
      {
        name: 'The Speaking Obelisk (Area 96 — Outer Temple)',
        text: 'A 15-foot unmarked stone obelisk stands beneath the painted night sky. A tiny depression crowns its apex.',
        dialogueNpcId: 'b7_speaking_obelisk',
      },
      {
        name: 'Temple of Wind — Engraved Hand Imprint (Area 98)',
        text: 'Frescoes of hurricane-bent trees surround a wind-carved altar and a life-sized right hand engraved into the west wall.',
        dialogueNpcId: 'b7_temple_of_wind',
      },
    ],
    portals: [
      {
        id: 'b7_f6_sanctum_north',
        kind: 'pattern_portal',
        name: 'North Sanctum Alcove → North Treasury (Floor 5, Area 101)',
        destinations: [
          {
            label: 'Step into the North Alcove → Teleport to Elyas’ North Treasury (Floor 5)',
            targetDepth: 5,
            targetPortalId: 'b7_f5_north_treasury_in',
            description: 'Leads to the gold-filled North Treasury (watch the Silver Arch!).',
          },
        ],
      },
      {
        id: 'b7_f6_sanctum_west',
        kind: 'altar_portal',
        name: 'West Sanctum Alcove (Treasury Receiver & Throne Warp)',
        destinations: [
          {
            label: 'Sit in the Iron Dragon Throne → Warp up to Tomb of Souls (Floor 4, Area 54)',
            targetDepth: 4,
            targetPortalId: 'b7_f4_throne',
            description: 'Instant escape back up to the Halls of Grandeur!',
          },
        ],
      },
      {
        id: 'b7_f6_outer_return',
        kind: 'pattern_portal',
        name: 'Maze Receiving Alcove (Area 96)',
        destinations: [
          {
            label: 'Step back through the shimmering alcove → Wine Taster Chamber (Floor 5, Area 91)',
            targetDepth: 5,
            targetX: 8,
            targetY: 9,
            description: 'Return to Elyas’ Treasury level.',
          },
        ],
      },
      {
        id: 'b7_f6_sanctum_south',
        kind: 'pattern_portal',
        name: 'South Sanctum Alcove → South Treasury / Black Opal Eye (Floor 5, Area 104)',
        destinations: [
          {
            label: 'Step into the South Alcove → Teleport to South Treasury (Floor 5, Area 104)',
            targetDepth: 5,
            targetPortalId: 'b7_f5_south_treasury_in',
            description: 'Leads to the hanging Black Opal Eye!',
          },
        ],
      },
    ],
    triggers: [
      {
        kind: 'b7_trilena_compulsion',
        once: true,
        message: 'The pulsing RED eye of the western dragon statue locks onto your most charismatic hero—TRILENA’s voice whispers inside their mind, pulling their hand toward the stone!',
      },
    ],
    rows: [
      '                               ',
      '  ###########################  ',
      '  #....&....#..!....B.......#  ',
      '  #.........#...............#  ',
      '  #.........G...............#  ',
      '  #.........########+########  ',
      '  #.........#               #  ',
      '  #..&.!....#   #########   #  ',
      '  #....^....#   #..!..p.#   #  ',
      '  #....!....G...+.......+...#  ',
      '  #....B....#   #.......#.<&#  ',
      '  #.........#   #########..!.# ',
      '  #.........#           #..N.# ',
      '  #.........########+########  ',
      '  #.........G...............#  ',
      '  #.........#...............#  ',
      '  #....&....#..!....B.......#  ',
      '  ###########################  ',
      '                               ',
      '                               ',
      '                               ',
    ],
  },

  // =========================================================================
  // MODULE B8: JOURNEY TO THE ROCK (1984) — 5 HANDCRAFTED OVERLAND & ROCK FLOORS
  // =========================================================================
  b8_sylvanhome_f1: {
    id: 'b8_sylvanhome_f1',
    name: 'Sylvanhome Forest: Arkayz’s Manor & The Divided Trail',
    defaultBossId: 'b8_helgarth_harpy',
    defaultRelicId: 'b8_helgarth_tiara',
    customMonsters: {
      y: 'harpy',
    },
    notes: [
      'HARPY LAIR (W2): Beside the shattered shield of a fallen cleric lie 3 vials of Holy Water, a crumpled prayer scroll, and feathers from Helgarth’s brood.',
      'THE MANOR OF LIRDRIUM ARKAYZ: Lifelike white-marble statues of legendary heroes and monsters line the sunlit courtyard. Speak with Jenlar Temlin before taking the forest road east!',
      'W3 — THE DIVIDED TRAIL: Three weathered milestones point toward The Rock across the distant horizon — NORTH across the eerie Tuma Plain, WEST into Sylvanhome & Barkel Foothills, and SOUTH across the parched Barrens Desert. You may scout any or all three routes!',
    ],
    npcs: [
      {
        id: 'npc_b8_jenlar',
        npcId: 'b8_jenlar_temlin',
        name: 'Jenlar Temlin',
        title: 'Steward of Lirdrium Arkayz',
        sprite: 'fighter',
      },
      {
        id: 'npc_b8_sprites',
        npcId: 'b8_playful_sprites',
        name: 'Playful Forest Sprites',
        title: 'Sylvanhome Mischief-Makers',
        sprite: 'elf',
      },
      {
        id: 'npc_b8_elves',
        npcId: 'b8_elf_patrol',
        name: 'Sylvanhome Elf Patrol',
        title: 'Rangers of the Western Bough',
        sprite: 'elf',
      },
    ],
    portals: [
      {
        id: 'b8_f1_to_north',
        kind: 'pattern_portal',
        name: 'Northern Trailhead (Tuma Plain & Krayzen Mountains)',
        destinations: [
          {
            label: 'Take the Northern Trail → Ogre Camp, Winged Warriors & Ghost City of Tuma (Floor 3)',
            targetDepth: 3,
            targetPortalId: 'b8_f3_entry',
            description: 'Highland road past the Western Bough toward the vanished metal city of Tuma.',
          },
        ],
      },
      {
        id: 'b8_f1_to_west',
        kind: 'pattern_portal',
        name: 'Western Trailhead (Rendwood & Chameleon Caverns)',
        destinations: [
          {
            label: 'Take the Western Trail → Chameleon Men Cavern, Western Bridge & Barkel Foothills (Floor 2)',
            targetDepth: 2,
            targetPortalId: 'b8_f2_entry',
            description: 'Forested winding trail through Chameleon Men territory and Krevilan River.',
          },
        ],
      },
      {
        id: 'b8_f1_to_south',
        kind: 'pattern_portal',
        name: 'Southern Trailhead (The Barrens Desert)',
        destinations: [
          {
            label: 'Take the Southern Trail → The Barrens, Motherlode Rover & Rock Men Toll (Floor 4)',
            targetDepth: 4,
            targetPortalId: 'b8_f4_entry',
            description: 'Sun-scorched desert wastes rumored to hide a land-sailing Gnome ship and living granite spires.',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #......#...C.*.N...#...&......#  ',
      '  #..N...#...........#..........#  ',
      '  #......#####+#######..........#  ',
      '  #..B...#...X..y....#....B.....#  ',
      '  #..?...#...........#..........#  ',
      '  #..<...+...........+....N.....#  ',
      '  #......#...........#..........#  ',
      '  #......#...........#...&......#  ',
      '  ###+####+++++++#####..........#  ',
      '  #.........#........#..........#  ',
      '  #..?..B...#...T....#..........#  ',
      '  #.........#...g..a.#..........#  ',
      '  #.........+........#...&......#  ',
      '  #....?....#...C....#..........#  ',
      '  #.........#........#..........#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },

  b8_western_trail_f2: {
    id: 'b8_western_trail_f2',
    name: 'Western Trail: Chameleon Caverns & Western Bridge',
    defaultBossId: 'b8_chameleon_champion',
    customMonsters: {
      c: 'chameleon_man',
      q: 'water_weird',
    },
    notes: [
      'CAVERN OF THE CHAMELEON MEN (W5): Sunlight shafts pour down onto shimmering rainbow-striped ore walls and towering forest mushrooms. The silent ruler Lemullar the Omnerubesk sits beside a rushing waterfall; the eastern chamber is the Honor Duel Ring.',
      'KREVILAN RIVER APPROACH (W6): An ancient gray-stone arch spans the foaming river ahead. Travelers whisper its Tuman runes demand a humble tribute to the water itself.',
      'BARKEL FOOTHILLS (W7): A stacked stone cairn points east across the ridge — far ahead on the horizon rises the sheer, inexplicable silhouette of THE ROCK!',
    ],
    npcs: [
      {
        id: 'npc_b8_lemullar',
        npcId: 'b8_chameleon_king',
        name: 'Kanreon & Lemullar',
        title: 'Lord of Shade and Hue (W5)',
        sprite: 'chameleon_man',
      },
      {
        id: 'npc_b8_cham_patrol',
        npcId: 'b8_chameleon_patrol',
        name: 'Chameleon Men Patrol',
        title: 'Rainbow-Striped Forest Wardens (W4)',
        sprite: 'chameleon_man',
      },
      {
        id: 'npc_b8_dunnak',
        npcId: 'b8_dunnak_ironhammer',
        name: 'Dunnak Ironhammer',
        title: 'Stealthy Dwarven Armorer (W7)',
        sprite: 'dwarf',
      },
    ],
    obstacles: [
      {
        name: 'The Western Bridge of Krevilan River (W6)',
        text: 'An ancient gray stone bridge & archway carved with Tuman runes spanning rushing water.',
        dialogueNpcId: 'b8_western_bridge',
      },
    ],
    portals: [
      {
        id: 'b8_f2_entry',
        kind: 'pattern_portal',
        name: 'Western Trailhead (Return to Divided Trail)',
        destinations: [
          {
            label: 'Backtrack to The Divided Trail & Arkayz’s Manor (Floor 1)',
            targetDepth: 1,
            targetPortalId: 'b8_f1_to_west',
            description: 'Return east along the Rendwood road.',
          },
        ],
      },
      {
        id: 'b8_f2_to_rock',
        kind: 'pattern_portal',
        name: 'Barkel Ridge Pass → The Rock (Floor 5)',
        destinations: [
          {
            label: 'March up the Barkel Ridge to THE ROCK! (Floor 5)',
            targetDepth: 5,
            targetPortalId: 'b8_f5_entry',
            description: 'Final approach to the monolith of Tuma.',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #....B...?....#....X.....K....#  ',
      '  #....N........+...............#  ',
      '  #.............#...............#  ',
      '  #########+#####################  ',
      '  #......#......#..u.u..#.......#  ',
      '  #..<&..#..?...+..!.u..#..?....#  ',
      '  #......+..c...#..u.u..G.......#  ',
      '  #......#....c.#..u.u..#....B..#  ',
      '  #......#..c...#..u.u..#....&..#  ',
      '  ###+####......#..u.u..#.......#  ',
      '  #......#......#..u.u..#.......#  ',
      '  #..U...#..N...#..u.u..#....N..#  ',
      '  #..C...+......#..u.u..#.......#  ',
      '  #......#......#..u.u..#.......#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },

  b8_northern_trail_f3: {
    id: 'b8_northern_trail_f3',
    name: 'Northern Trail: Ogre Trench & Ghost City of Tuma',
    defaultRelicId: 'b8_potion_invis',
    customMonsters: {
      v: 'winged_warrior',
      z: 'ghostly_horseman',
    },
    notes: [
      'OGRE GARBAGE PIT (N2): Beneath piles of gnawed bones and torn caravan canvas lies a concealed stash of shimmering gems, platinum coins, and an intact Potion of Invisibility!',
      'ABANDONED PEASANT HUT (N6): Bowls of cold stew sit half-eaten on a rough pine table. The family fled in terror the very night the gleaming metal towers of Tuma reappeared out of thin air!',
    ],
    npcs: [
      {
        id: 'npc_b8_winged',
        npcId: 'b8_winged_warriors',
        name: 'Winged Warrior Sentinel',
        title: 'Faceted Crystal Guardian of Tuma (N4)',
        sprite: 'winged_warrior',
      },
      {
        id: 'npc_b8_stiv',
        npcId: 'b8_stiv_jentir',
        name: 'Stiv Jentir',
        title: 'The Mad Hermit of the Bough',
        sprite: 'fighter',
      },
      {
        id: 'npc_b8_dwarf_patrol',
        npcId: 'b8_dwarven_patrol',
        name: 'Krayzen Dwarven Patrol',
        title: 'Mountain Road Wardens',
        sprite: 'dwarf',
      },
    ],
    obstacles: [
      {
        name: 'The Ghostly Horde of Tuma (N5)',
        text: 'Spectral silver-armored horsemen with glowing green sabers charge silently down Tuma’s doorless metal avenue!',
        dialogueNpcId: 'b8_ghostly_horde',
      },
    ],
    triggers: [
      {
        kind: 'b8_avalanche',
        once: true,
        message: 'ROCKSLIDE!! Loose shale and boulders thunder down the Krayzen slope directly across the Northern Trail!',
      },
      {
        kind: 'b8_tuma_fear',
        once: true,
        message: 'A bone-chilling phantom trumpet echoes between the tall, doorless metal towers of TUMA — a ghostly cavalry horde materializes straight ahead!',
      },
    ],
    portals: [
      {
        id: 'b8_f3_entry',
        kind: 'pattern_portal',
        name: 'Northern Trailhead (Return to Divided Trail)',
        destinations: [
          {
            label: 'Backtrack to The Divided Trail & Arkayz’s Manor (Floor 1)',
            targetDepth: 1,
            targetPortalId: 'b8_f1_to_north',
            description: 'Return south through the Western Bough.',
          },
        ],
      },
      {
        id: 'b8_f3_to_rock',
        kind: 'pattern_portal',
        name: 'Tuma Plain Causeway → The Rock (Floor 5)',
        destinations: [
          {
            label: 'Leave the Ghost City of Tuma behind and march to THE ROCK! (Floor 5)',
            targetDepth: 5,
            targetPortalId: 'b8_f5_entry',
            description: 'Final approach across the silent Tuma Plain.',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #..*..K..S..U....#....v..K....#  ',
      '  #..N.....#.....U.#.......v....#  ',
      '  #........#.......####+#########  ',
      '  #############+####............#  ',
      '  #......#.........#....?.......#  ',
      '  #..<&..+...^.....+............#  ',
      '  #......#...?.....#####+########  ',
      '  #......#.........#..x..x..x...#  ',
      '  ###+####....g..a.#..x..^..x...#  ',
      '  #......#.........#..x..!..x...#  ',
      '  #..?..B#....C....#####+########  ',
      '  #......+.........#..N....B..&.#  ',
      '  #......#.........#............#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },

  b8_southern_trail_f4: {
    id: 'b8_southern_trail_f4',
    name: 'Southern Trail: The Barrens, Motherlode Rover & Rock Men',
    defaultRelicId: 'b8_dragonhide_shield',
    customMonsters: {
      p: 'sand_spider',
      r: 'rock_man',
    },
    notes: [
      'THE MOTHERLODE ROVER (S2): Forty exuberant Gnomes are hauling a flat-bottomed wooden ship across the dry desert on rolling logs! Captain Robern "Stubborn Rob" Sternslate insists an ocean lies just over the next dune.',
      'POISONED SPRING (S1): A crooked wooden board beside a white chemical-crusted desert pool reads "DANGER: Bad Water!" Just south of the spring, a recent sandstorm has uncovered a riveted iron chest!',
      'CAVE OF SANCTUARY CLUE (S7): Desert vultures circle a fallen young Gnome courier clutching a charcoal sketch of a hidden cleft right behind the southern canyon wall!',
    ],
    npcs: [
      {
        id: 'npc_b8_robern',
        npcId: 'b8_motherlode_rover',
        name: 'Capt. Robern Sternslate',
        title: 'Master of The Motherlode Rover (S2)',
        sprite: 'gnome',
      },
      {
        id: 'npc_b8_rahg',
        npcId: 'b8_rahg_el_mahr',
        name: 'Rahg El-Mahr',
        title: '“The Enlightened One” (Desert Prophet, S1)',
        sprite: 'cleric',
      },
      {
        id: 'npc_b8_krag',
        npcId: 'b8_rock_men_toll',
        name: 'Krag of the Rock Men',
        title: 'Seven-Foot Living Granite Spire (S5)',
        sprite: 'rock_man',
      },
    ],
    obstacles: [
      {
        name: 'The Singing Skulls Warband (S6)',
        text: 'Two dozen primitive goblins whirl drilled-bone whistles from the ridge, howling for dwarves or "five stuffs"!',
        dialogueNpcId: 'b8_singing_skulls',
      },
      {
        name: 'The Southern Bridge of Krevilan River (S4)',
        text: 'An identical gray-stone Tuman rune arch reading "Let no man cross the bridge without first giving to the water that which is its due."',
        dialogueNpcId: 'b8_southern_bridge',
      },
    ],
    triggers: [
      {
        kind: 'b8_singing_skulls',
        once: true,
        message: 'WHOOO-EEEE!! An unearthly chorus of twirling bone-skull whistles echoes off the canyon rim — 24 superstitious Singing Skulls Goblins leap onto the boulders!',
      },
    ],
    portals: [
      {
        id: 'b8_f4_entry',
        kind: 'pattern_portal',
        name: 'Southern Trailhead (Return to Divided Trail)',
        destinations: [
          {
            label: 'Backtrack to The Divided Trail & Arkayz’s Manor (Floor 1)',
            targetDepth: 1,
            targetPortalId: 'b8_f1_to_south',
            description: 'Return north out of The Barrens.',
          },
        ],
      },
      {
        id: 'b8_f4_to_rock',
        kind: 'pattern_portal',
        name: 'Southern Desert Pass → The Rock (Floor 5)',
        destinations: [
          {
            label: 'Ascend from The Barrens toward THE ROCK! (Floor 5)',
            targetDepth: 5,
            targetPortalId: 'b8_f5_entry',
            description: 'Final approach to the towering stone monolith.',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #....?....n..B..#..^..!....K..#  ',
      '  #....N....n.....#.............#  ',
      '  #...............#.............#  ',
      '  #########+################+####  ',
      '  #......#........#..u.u..#.....#  ',
      '  #..<&..+...?....+..!.u..+..?..#  ',
      '  #......#...N....#..u.u..#.....#  ',
      '  #......#...*..C.#..u.u..#..B..#  ',
      '  ########+++######..u.u..###+###  ',
      '  #...............#..u.u..#.....#  ',
      '  #...p......p....#..u.u..#.N.&.#  ',
      '  #......p...K....#..u.u..###S###  ',
      '  #...............#..u.u..#.C.B.#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },

  b8_the_rock_f5: {
    id: 'b8_the_rock_f5',
    name: 'THE ROCK & The Hall of The Rock (R1–R2)',
    defaultBossId: 'b8_king_alcidaxes',
    extraBossIds: ['b8_king_belkazar', 'b8_king_calobanes', 'b8_king_delophenes'],
    defaultRelicId: 'b8_sword_of_the_rock_2',
    customMonsters: {
      d: 'dagger_of_sorcery',
    },
    notes: [
      'INSCRIPTION ON THE SWORD OF THE ROCK: "Broad and wide the path to nowhere; thin and narrow the way to true riches. Unravel the riddle the riches to win."',
      'HALL OF THE ROCK — FLOOR MOSAIC: Giant gold-inlaid letters read "HUBRELIS TUMASSEN" ("THE GREAT PRIDE OF TUMA"). Notice the left half of the sunlit marble hall is worn and simple, while the right half glitters extravagantly. Remember Arkayz’s Poem — and remember: a Natural 20 knocks a Living King’s animating Crown straight off!',
    ],
    npcs: [
      {
        id: 'npc_b8_crone',
        npcId: 'b8_crone_disguised',
        name: 'Chained Maiden',
        title: 'Weeping Prisoner at The Rock’s Foot (R1)',
        sprite: 'cleric',
      },
    ],
    obstacles: [
      {
        name: 'The Sheer Faces of The Rock (50’ Wide vs. 15’ Narrow)',
        text: 'The towering monolith stands 50 feet broad on its North/South faces and only 15 feet narrow on its East/West faces. Examine the rock to find the entrance!',
        dialogueNpcId: 'b8_rock_entrance',
      },
      {
        name: 'The Seven Chests of Tuma (Ending B)',
        text: 'Seven chests stand upon the sunlit marble dais — from a humble, plain wooden box (#1) up to a blinding jewel-encrusted golden coffer (#7) whispering in your mind!',
        dialogueNpcId: 'b8_seven_chests',
      },
    ],
    portals: [
      {
        id: 'b8_f5_entry',
        kind: 'pattern_portal',
        name: 'Trailhead at the Base of The Rock',
        destinations: [
          {
            label: 'Return directly to Arkayz’s Manor & Jenlar Temlin (Floor 1)',
            targetDepth: 1,
            targetX: 5,
            targetY: 7,
            description: 'Ride your war horses swiftly back to The Manor!',
          },
          {
            label: 'Backtrack via the Western Trail (Floor 2)',
            targetDepth: 2,
            targetPortalId: 'b8_f2_to_rock',
          },
          {
            label: 'Backtrack via the Northern Trail (Floor 3)',
            targetDepth: 3,
            targetPortalId: 'b8_f3_to_rock',
          },
          {
            label: 'Backtrack via the Southern Trail (Floor 4)',
            targetDepth: 4,
            targetPortalId: 'b8_f4_to_rock',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #.........#...x..x..x..x..x...#  ',
      '  #....*....#...x..X.....X..x...#  ',
      '  #....N....#...x...........x...#  ',
      '  #.........#...x..B.....B..x...#  ',
      '  #.........#...x...........x...#  ',
      '  #..<&.....#...x..N........x...#  ',
      '  #......?.!G...x........!..x...#  ',
      '  #.........#...x...........x...#  ',
      '  #.........#...x..B.....B..x...#  ',
      '  #.........#...x...........x...#  ',
      '  #....B....#...x..X.....X..x...#  ',
      '  #.........#...x..x..x..x..x...#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },

  // =========================================================================
  // MODULE B9: CASTLE CALDWELL AND BEYOND (1985) — ALL 5 CLASSIC ADVENTURES!
  // =========================================================================
  b9_castle_caldwell_f1: {
    id: 'b9_castle_caldwell_f1',
    name: 'Adv #1: The Clearing of Castle Caldwell (Ground Level)',
    defaultBossId: 'b9_bandit_leader',
    defaultRelicId: 'b9_trader_axe_1',
    customMonsters: {
      J: 'wolf',
      D: 'giant_shrew',
    },
    notes: [
      'ROOM 21 — WIZARD-LOCKED UTILITY ROOM: Clifton Caldwell’s hired Enchanter recently broke the Wizard Lock, uncovering a dark trapdoor in the floor leading down into Floor 2: Dungeons of Terror!',
      'CASTLE CALDWELL FOYER: Clifton Caldwell overpaid wildly for this stone keep. Check Room 1’s overturned dining tables, speak with the Shepherd Statue in Room 7, parley with the Traders in Rooms 3–5, and root out the Bandits in Room 15!',
    ],
    npcs: [
      {
        id: 'npc_b9_acolyte',
        npcId: 'b9_caldwell_acolyte',
        name: 'Chaotic Acolyte',
        title: 'Kneeling Cleric in Room 11 Chapel',
        sprite: 'cleric',
      },
      {
        id: 'npc_b9_traders',
        npcId: 'b9_caldwell_traders',
        name: 'Three Traveling Traders',
        title: 'Temporary Castle Tenants (Rooms 3–5)',
        sprite: 'fighter',
      },
    ],
    obstacles: [
      {
        name: 'The Speaking Shepherd Statue (Room 7)',
        text: 'A carved stone shepherd stands in the northeast corner—legend says it answers three truthful questions for Lawful visitors!',
        dialogueNpcId: 'b9_shepherd_statue',
      },
    ],
    portals: [
      {
        id: 'b9_f1_trapdoor_21',
        kind: 'chasm_drop',
        name: 'Room 21 Floor Trapdoor → Adv #2: Dungeons of Terror',
        destinations: [
          {
            label: 'Climb down through Room 21’s Trapdoor → Adventure #2: Dungeons of Terror (Floor 2)',
            targetDepth: 2,
            targetPortalId: 'b9_f2_entry',
            description: 'Warning: The trapdoor is magically one-way—you must discover the hidden escape phrase below!',
          },
        ],
      },
      {
        id: 'b9_f1_anthology_hub',
        kind: 'pattern_portal',
        name: 'Castle Caldwell Road Signpost (B9 Anthology Adventures 3–5)',
        destinations: [
          {
            label: 'Ride with Gerard → Adventure #3: Fortress of Oliver of Hom (Abduction of Princess Sylvia, Floor 3)',
            targetDepth: 3,
            targetPortalId: 'b9_f3_entry',
            description: 'Rescue Princess Sylvia from the evil magic-user Oliver of Hom!',
          },
          {
            label: 'March behind Enemy Lines → Adventure #4: Enemy Outpost (The Great Escape, Floor 4)',
            targetDepth: 4,
            targetPortalId: 'b9_f4_entry',
            description: 'Captured by an enemy patrol—outwit the Gnoll Jailer and break out!',
          },
          {
            label: 'Follow the Wilderness Guide → Adventure #5: Sanctuary of Elwyn the Ardent (Floor 5)',
            targetDepth: 5,
            targetPortalId: 'b9_f5_entry',
            description: 'Storm Elwyn’s double-spiral Black Iron Fortress to recover the Sacred Bell of Namyats!',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #..&...#..X.,.K.#..d.p.#..?..C#  ',
      '  #..N...#....,...#..d...#......#  ',
      '  ###+#######+#######+######+####  ',
      '  #.............................#  ',
      '  #########.#####+#####.#########  ',
      '  #..D....#.#.........#.#..v..K.#  ',
      '  #.......+.+..J...J..+.+..v....#  ',
      '  #########.#....B....#.#########  ',
      '  #..).)..#.#.........#.#...!..B#  ',
      '  #.......+.#####+#####.+.......#  ',
      '  #########.#..?..*...#.#########  ',
      '  #..-..A.#.#.........#.#..g.g..#  ',
      '  #..C....+.#####+#####.+..g..C.#  ',
      '  #.............................#  ',
      '  #..C....+...<..&....+...N.....#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },

  b9_dungeons_terror_f2: {
    id: 'b9_dungeons_terror_f2',
    name: 'Adv #2: Dungeons of Terror (Beneath Room 21)',
    defaultBossId: 'b9_berserker_leader',
    defaultRelicId: 'b9_undead_sword_1',
    keyOverride: {
      id: 'b9_teleporter_key',
      name: 'Ornate Chamber Key (Room 5)',
    },
    customMonsters: {
      J: 'robber_fly',
      D: 'thoul',
      M: 'wight',
    },
    notes: [
      'ROOM 1 — ONE-WAY TRAPDOOR: The ceiling trapdoor slammed shut and VANISHED! No spell can reopen it—explore the dark caverns, find the Ornate Key to Room 5, brave the Tomb of Ten Sarcophagi, and discover the secret escape phrase!',
      'ROOM 14 — TOMB OF TEN SARCOPHAGI: No doors or windows pierce this sealed stone tomb—only a glowing green Teleport Circle in the floor and ten heavy stone coffins!',
    ],
    npcs: [
      {
        id: 'npc_b9_doppel',
        npcId: 'b9_doppelganger_guide',
        name: 'Friendly “Fellow Delver”',
        title: 'Stranger Looking Suspiciously Familiar (Rm 1)',
        sprite: 'thief',
      },
    ],
    obstacles: [
      {
        name: 'Ten Ornate Stone Sarcophagi (Room 14)',
        text: 'Ten heavy stone coffins line the sealed tomb—Coffin #1/#10 flips the green Teleport Circle, Coffin #7 holds the Escape Riddle Scroll, while others guard Wights & Rust-Spray!',
        dialogueNpcId: 'b9_ten_coffins',
      },
      {
        name: 'Glowing Green Illusory Treasure Cabinet (Room 5)',
        text: 'A glowing green corner cabinet heaped with dazzling gems and coin sacks hums with teleportation magic!',
        dialogueNpcId: 'b9_teleport_cabinet',
      },
      {
        name: 'Blank Eastern Corridor Wall (Room 15 Escape)',
        text: 'Solid rough-hewn stone blocks the eastern passage—unless you know the magic words from Coffin #7!',
        dialogueNpcId: 'b9_owah_wall',
      },
    ],
    portals: [
      {
        id: 'b9_f2_entry',
        kind: 'chasm_drop',
        name: 'Vanished Ceiling Trapdoor (Room 1)',
        destinations: [
          {
            label: 'Inspect the blank stone ceiling (One-Way Trapdoor — find the Escape Tunnel in Room 15!)',
            targetDepth: 2,
            targetPortalId: 'b9_f2_entry',
          },
        ],
      },
      {
        id: 'b9_f2_tomb_circle',
        kind: 'pattern_portal',
        name: 'Glowing Green Teleport Circle (Room 14 Tomb)',
        destinations: [
          {
            label: 'Step into the green Teleport Circle → Return to Room 5 (Requires Switching Coffin #1/#10 opened!)',
            targetDepth: 2,
            targetX: 25,
            targetY: 7,
            requiredFlag: 'b9_switching_coffin_open',
            description: 'Once Coffin #1 or #10 flips the teleporter direction, this circle returns you safely to Room 5!',
          },
        ],
      },
      {
        id: 'b9_f2_escape_exit',
        kind: 'pattern_portal',
        name: 'Sunlit Forest Escape Door (Room 15)',
        destinations: [
          {
            label: 'Push through the forest brush back up to Castle Caldwell! (Floor 1)',
            targetDepth: 1,
            targetX: 14,
            targetY: 16,
            description: 'You solved "OWAH TAGOO SIAM" and escaped the Dungeons of Terror!',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #..c.K.#..J...J...J..C.#......#  ',
      '  #..c...#...............#......#  ',
      '  ####+#########+++#######+######  ',
      '  #..C.S.#..#.........#..#......#  ',
      '  #..<&..+..#..N..!..B#..L..!..B#  ',
      '  #..?.N.#..#....&....#..#......#  ',
      '  ###+####..###########..###+####  ',
      '  #..6.K.#...............#...####  ',
      '  #......+...............+..!G.&#  ',
      '  ####+#########+++#########+####  ',
      '  #..9.X.#..C.......P.C..#..D.k.#  ',
      '  #..9.*.+...............+..D.C.#  ',
      '  #......#...............#......#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },

  b9_princess_sylvia_f3: {
    id: 'b9_princess_sylvia_f3',
    name: 'Adv #3: Fortress of Oliver of Hom (Abduction of Princess Sylvia)',
    defaultBossId: 'b9_oliver_of_hom',
    extraBossIds: ['b9_goblin_king'],
    defaultRelicId: 'b9_oliver_dagger_1',
    customMonsters: {
      J: 'green_slime',
    },
    notes: [
      'ROOM 13 — OLIVER’S LABORATORY: Toggle Subdue Mode [U] if you wish to capture Oliver of Hom ALIVE for the King’s +500 GP bonus! Beware the 8 unlabeled potion vials under the workbench.',
      'ROOM 4 — OBSERVATION PEEPHOLE: A high wooden stool sits behind a narrow peephole overlooking the Training Room — Oliver watched you enter and cast Phantasmal Force from right here!',
      'ROOM 2 — GUARD POST DESK: A clerical Scroll of Cure Disease lies inside the top desk drawer—kept handy in case someone brushes the Green Slime in Secret Tunnel 2a!',
    ],
    npcs: [
      {
        id: 'npc_b9_kp_goblin',
        npcId: 'b9_kp_goblin',
        name: 'Grumbling KP Goblin',
        title: 'Disgruntled Kitchen & Dish-Duty Goblin (Rm 11/12)',
        sprite: 'goblin',
      },
      {
        id: 'npc_b9_sylvia',
        npcId: 'b9_princess_sylvia',
        name: 'Princess Sylvia',
        title: 'Royal Captive of Oliver of Hom (Rm 13)',
        sprite: 'cleric',
      },
    ],
    obstacles: [
      {
        name: 'Eight Unlabeled Potion Vials (Room 13)',
        text: 'Eight mismatched vials sit beneath Oliver’s alchemy bench (Healing, Invisibility, Diminution, Gaseous, Growth… and 1 Poison!).',
        dialogueNpcId: 'b9_oliver_vials',
      },
      {
        name: 'Metal Sliding-Wall Handle (Room 10 Treasure Vault)',
        text: 'Sacks of gems and jewelry gleam in the corner beside a metal wall and a rotating iron wall-handle currently pointing UP!',
        dialogueNpcId: 'b9_oliver_handle',
      },
      {
        name: '“Princess Sylvia” & “Owlbear” (Room 3 Training Hall)',
        text: 'A bound young woman sits in a chair along the west wall while a towering Owlbear snarls above her—something feels strangely hollow!',
        dialogueNpcId: 'b9_illusory_sylvia',
      },
      {
        name: 'Deep Spring-Fed Pool (Rooms 8–9)',
        text: 'Cold clear water fills an 8-foot-deep domed grotto between the Lizard Men quarters—glints of sunken coins shimmer far below!',
        dialogueNpcId: 'b9_lizard_pool',
      },
    ],
    portals: [
      {
        id: 'b9_f3_entry',
        kind: 'pattern_portal',
        name: 'Hill Fortress Tunnel Exit (Return to Castle Caldwell)',
        destinations: [
          {
            label: 'Escort Princess Sylvia out of the hill → Return to Castle Caldwell (Floor 1)',
            targetDepth: 1,
            targetPortalId: 'b9_f1_anthology_hub',
            description: 'Return to Ironford Keep to claim the King’s reward!',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #..?.#....?..X..4..!.N.#..P...#  ',
      '  #....S........*........S......#  ',
      '  ###+#######+++##########+######  ',
      '  #....#.................#..g.g.#  ',
      '  #....#....!.......S.N..#......#  ',
      '  #.S..+........B........+..g...#  ',
      '  #.!..#.................####+###  ',
      '  #.K..#.................#..X.g.#  ',
      '  ###+#####++#######++####..g.K.#  ',
      '  #..0..#...........#....S...J..#  ',
      '  #..0..+...........+....#......#  ',
      '  #.u!u.#...g...0...#.N..S..`...#  ',
      '  #.0...#...<..&....#....#......#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },

  b9_great_escape_f4: {
    id: 'b9_great_escape_f4',
    name: 'Adv #4: The Great Escape (Enemy Outpost)',
    defaultBossId: 'b9_outpost_commander',
    extraBossIds: ['b9_visiting_officer'],
    defaultRelicId: 'b9_ring_fire_resist',
    extraRelicIds: ['b9_commander_sword_1'],
    keyOverride: {
      id: 'b9_armory_key',
      name: 'Outpost Armory Key (Room 13)',
    },
    notes: [
      'ROOM 1 — PRISON CELL: You were captured behind enemy lines and locked in leg-irons! Outwit your dim-witted Gnoll Jailer when he brings noon rations to grab his keys, then recover your gear from the Locked Armory (Room 13) and break out the East Porch!',
      'ROOM 16 — WINE STORAGE SECRET DOOR: A scrawled steward’s tally notes: "Pull the SECOND wine bottle from the left on the bottom shelf to swing open the Treasury (Room 42)!"',
      'ROOM 20a — COMMANDER’S BATH: A false drawer bottom conceals platinum coins alongside a deceptively gleaming Cursed Dagger -1!',
    ],
    npcs: [
      {
        id: 'npc_b9_gnoll_jailer',
        npcId: 'b9_gnoll_jailer',
        name: 'Distracted Gnoll Jailer',
        title: 'Keeper of the Leg-Iron & Cell Keys (Rm 1)',
        sprite: 'gnoll',
      },
    ],
    portals: [
      {
        id: 'b9_f4_entry',
        kind: 'pattern_portal',
        name: 'Iron Prison Cell Wall (Room 1)',
        destinations: [
          {
            label: 'Backtrack to Castle Caldwell Hub (Floor 1)',
            targetDepth: 1,
            targetPortalId: 'b9_f1_anthology_hub',
            description: 'Abort the Outpost raid and return to the road signpost.',
          },
        ],
      },
      {
        id: 'b9_f4_porch_exit',
        kind: 'pattern_portal',
        name: 'East Porch — Freedom Beyond the Outpost!',
        destinations: [
          {
            label: 'Sprint off the East Porch into friendly woods! (Complete Escape → Castle Caldwell Floor 1)',
            targetDepth: 1,
            targetPortalId: 'b9_f1_anthology_hub',
            description: 'Escape the Enemy Outpost with your gear and intel!',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #..*..K.#..C....#.,..k.#..C...#  ',
      '  #.......L.......#......#......#  ',
      '  ########+####+#####+######+####  ',
      '  #.............................#  ',
      '  #####G######+#########+########  ',
      '  #..<&..?..#..,.,..B...#..X..X.#  ',
      '  #..N......#...........+.......#  ',
      '  ####+######+++++++#####+++#####  ',
      '  #..P.C....#..,....#..N..#..K..#  ',
      '  #.........+.......+.....+....&#  ',
      '  ####+######+++++++#####+++#####  ',
      '  #..N..S..*..K..#..,...C.#..C..#  ',
      '  #.....#........+........+.....#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },

  b9_elwyn_sanctuary_f5: {
    id: 'b9_elwyn_sanctuary_f5',
    name: 'Adv #5: The Sanctuary of Elwyn the Ardent (Black Iron Fortress)',
    defaultBossId: 'b9_black_dragon',
    extraBossIds: ['b9_elwyn_ardent'],
    defaultRelicId: 'b9_elwyn_warhammer_1',
    extraRelicIds: ['b9_staff_of_healing', 'b9_ring_spell_storing', 'b9_wand_paralyzation'],
    customMonsters: {
      J: 'wood_golem',
      D: 'gargoyle',
      M: 'shadow',
    },
    notes: [
      'ROOM 8 — WOOD GOLEM WARNING: The stiff three-foot wooden automaton is immune to mundane blades and sleep/charm spells — strike it with MAGIC WEAPONS or FLAMING OIL (Wood Golems burn fiercely)!',
      'DECOY BELLS OF THE SPIRAL (Rooms 2, 4, 7, 10, 14): Five mahogany pedestals hold ordinary iron, copper, brass, silver, and gold bells—NONE is the clapperless Sacred Platinum Bell of Namyats! Keep pressing inward toward Area 21!',
      'ELWYN’S SECRET OBSERVATION CORRIDOR (Area 16a): Elwyn spied on your every step through these iron spy-walls—defeat her to claim her Mace of Draining +1, her Staff of Healing, and the Fortress Iron Exit Key!',
      'TREASURE MAP #1 (From Troglodyte Lair): Marks a loose waist-high stone on the north wall of Room 5 containing a War Hammer +1, Potion of Polymorph Self, and Treasure Map #2 (pointing to Room 9’s Wand of Paralyzation & Ring of Spell Storing)!',
    ],
    obstacles: [
      {
        name: 'Altar of the Sacred Platinum Bell of Namyats (Area 21)',
        text: 'Upon the innermost marble altar rests the clapperless Sacred Platinum Bell of Namyats—picking it up will make it chime magically!',
        dialogueNpcId: 'b9_sacred_bell',
      },
      {
        name: 'The Four Curtained Murals (Areas 17–20)',
        text: 'Four black curtains conceal vivid murals of a mysterious robed woman, six armed acolytes, Namyats fleeing skyward, and the chaotic beast Leptar!',
        dialogueNpcId: 'b9_elwyn_murals',
      },
      {
        name: 'Solid Bronze Horse Statue (Room 13)',
        text: 'A gleaming golden-bronze horse statue stands in the corner—crackling faintly with trapped static lightning!',
        dialogueNpcId: 'b9_bronze_horse',
      },
      {
        name: 'Elwyn’s Iron Grate Cell Trap (Room 15)',
        text: 'An iron grate slams down with a mocking laugh as a key gleams just outside the bars—solve the trap with Knock, Polymorph, Lasso, or pure Muscle!',
        dialogueNpcId: 'b9_elwyn_cell',
      },
    ],
    triggers: [
      {
        kind: 'b9_elwyn_hinge_floor',
        once: true,
        message: 'HINGED FLOOR TRAP (Room 5)!! The stone floor tilts downward, tumbling your party into the dark Lower Orc Lair (5b) while extinguishing your torches!',
      },
      {
        kind: 'b9_elwyn_trap_door',
        once: true,
        message: 'BOOM!! A musical, low-pitched female voice laughs diabolically: "Who dares enter the Shrine of Elwyn unbidden? TURN BACK NOW, for ahead lies certain death!" An iron exit door slams shut behind you!',
      },
    ],
    portals: [
      {
        id: 'b9_f5_entry',
        kind: 'pattern_portal',
        name: 'Wilderness Path Outside Black Iron Fortress',
        destinations: [
          {
            label: 'Return through the wilderness → Castle Caldwell Hub (Floor 1)',
            targetDepth: 1,
            targetPortalId: 'b9_f1_anthology_hub',
            description: 'Return to Ironford Keep with the Sacred Bell of Namyats!',
          },
        ],
      },
    ],
    rows: [
      '                                   ',
      '  ###############################  ',
      '  #..o.o.C.#..^.*...#..N....J...#  ',
      '  #..o.....+........+...........#  ',
      '  ####+##########+#########++####  ',
      '  #..c.c.#..!...B...#..!.#......#  ',
      '  #..c...#..........#....#..X.C.#  ',
      '  ###+####....!.....###+###..S..#  ',
      '  #..N...#..........#.._.#..X.*.#  ',
      '  #......+..........+....#..K.N.#  ',
      '  ###+####++++++#####..!.###+####  ',
      '  #..^...#..........#...........#  ',
      '  #......+..*.*..C..+...........#  ',
      '  ###+###########################  ',
      '  #.<&..q..q...C..N.............#  ',
      '  ###############################  ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
      '                                   ',
    ],
  },
  ...B10_B11_B12_BLUEPRINTS,
  ...N1_X2_I1_BLUEPRINTS,
  ...WOLF_PRINCESS_BLUEPRINTS,
  ...BARROWMAZE_BLUEPRINTS,
};

export function compileBlueprintFloor(
  blueprintId: string,
  dungeonSeed: number,
  depth: number,
  overrideBossId?: string,
  overrideRelicId?: string,
  opts?: {
    blueprint?: FloorBlueprint;
    instantiateItem?: (id: string) => InventoryItem | undefined;
    spawnBoss?: (bossId: string, x: number, y: number) => MonsterEntity | null;
  }
): DungeonFloor | null {
  const bp = opts?.blueprint ?? FLOOR_BLUEPRINTS[blueprintId];
  if (!bp) return null;
  const resolveItem = opts?.instantiateItem ?? instantiateNamedItem;
  const resolveBoss = opts?.spawnBoss ?? spawnNamedBoss;

  const floorSeed = hashSeed(dungeonSeed, `bp:${blueprintId}:${depth}`);
  const rng = new SeededRng(floorSeed);

  const height = bp.rows.length;
  const width = Math.max(...bp.rows.map((r) => r.length));

  const tiles: TileKind[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 'void' as TileKind)
  );
  const explored: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false)
  );

  let stairsUp = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  let stairsDown: { x: number; y: number } | null = null;
  const traps: TrapEntity[] = [];
  const chests: ChestEntity[] = [];
  const braziers: BrazierEntity[] = [];
  const hazards: HazardTile[] = [];
  const props: PropEntity[] = [];
  const portals: PortalEntity[] = [];
  const triggers: TriggerEntity[] = [];
  const npcs: DungeonNpcEntity[] = [];
  const monsters: MonsterEntity[] = [];
  const gateCoords: Array<{ x: number; y: number }> = [];
  const trapGateCoords: Array<{ x: number; y: number }> = [];
  const dynamicMonsterSlots: Array<{ x: number; y: number }> = [];
  const dynamicTreasureSlots: Array<{ x: number; y: number }> = [];
  const triggerPairs: Record<string, TriggerEntity[]> = {};
  let noteIdx = 0;
  let elevIdx = 0;
  let portalIdx = 0;
  let npcIdx = 0;
  let obsIdx = 0;
  let trigIdx = 0;
  let starChestIdx = 0;
  let bossIdx = 0;
  let leverIdx = 0;
  let normalChestIdx = 0;
  let alcoveIdx = 0;

  const monsterMap: Record<string, MonsterKind> = {
    g: 'goblin',
    a: 'goblin_archer',
    s: 'skeleton',
    o: 'orc',
    h: 'ghoul',
    p: 'giant_spider',
    U: 'ogre',
    c: 'cultist_gray',
    r: 'cultist_crimson',
    y: 'cultist_yellow',
    t: 'toan',
    m: 'octo_mass',
    W: 'giant_tentacle',
    Z: 'basilisk',
    M: 'mindless_ghost',
    D: 'mineral_muncher',
    i: 'pit_person',
    J: 'pit_assassin',
    // Classic B/X Monster Pack glyphs (B1)
    n: 'gnome',
    q: 'troglodyte',
    z: 'zombie',
    v: 'stirge',
    e: 'giant_rat',
    d: 'kobold',
    j: 'ochre_jelly',
    l: 'shrieker',
    '8': 'carrion_crawler',
    '9': 'berserker',
    // Classic B2 Monster Pack glyphs
    '3': 'bugbear',
    '4': 'owlbear',
    '5': 'minotaur',
    '6': 'gelatinous_cube',
    '7': 'gray_ooze',
    '0': 'lizard_man',
    '(': 'mountain_lion',
    ')': 'fire_beetle',
    ';': 'hobgoblin',
    ':': 'gnoll',
    ',': 'bandit',
    // Classic B3: Palace of the Silver Princess Monster Pack glyphs
    '"': 'decapus',
    '[': 'archer_bush',
    ']': 'vampire_rose',
    '{': 'cave_locust',
    '}': 'werewolf',
    '|': 'white_ape',
    '_': 'living_statue',
    '-': 'spitting_cobra',
    '`': 'yellow_mold',
  };
  const kindCounts: Partial<Record<MonsterKind, number>> = {};

  for (let y = 0; y < height; y++) {
    const row = bp.rows[y];
    for (let x = 0; x < width; x++) {
      const ch = row[x] ?? ' ';
      if (ch === ' ') {
        tiles[y][x] = 'void';
        continue;
      }
      if (ch === '#') {
        tiles[y][x] = 'wall';
        continue;
      }
      if (ch === '~') {
        tiles[y][x] = 'chasm';
        continue;
      }
      if (ch === '=') {
        tiles[y][x] = 'bridge_closed';
        continue;
      }
      if (ch === '%') {
        tiles[y][x] = 'acid';
        continue;
      }
      if (ch === 'Q') {
        tiles[y][x] = 'quickcrete';
        continue;
      }
      if (ch === 'w') {
        tiles[y][x] = 'maze_white';
        continue;
      }
      if (ch === 'b') {
        tiles[y][x] = 'maze_black';
        continue;
      }
      if (ch === 'R') {
        tiles[y][x] = 'rubble_wall';
        continue;
      }
      if (ch === '+') {
        tiles[y][x] = 'door_closed';
        continue;
      }
      if (ch === 'L') {
        tiles[y][x] = 'door_locked';
        continue;
      }
      if (ch === 'f') {
        tiles[y][x] = 'door_false';
        continue;
      }
      if (ch === 'S') {
        tiles[y][x] = 'door_secret';
        continue;
      }
      if (ch === '1') {
        tiles[y][x] = 'door_secret_oneway';
        continue;
      }
      if (ch === 'u') {
        tiles[y][x] = 'water_shallow';
        continue;
      }
      if (ch === 'x') {
        tiles[y][x] = 'crystal_floor';
        continue;
      }
      if (ch === 'G') {
        tiles[y][x] = 'gate_closed';
        gateCoords.push({ x, y });
        continue;
      }
      if (ch === '<') {
        // On Pit Floor 4, Caves of Chaos interiors, or blueprints with hideStairsUp, '<' stays normal floor as spawn/retreat anchor!
        const hideStairsUp =
          Boolean(bp.hideStairsUp) ||
          blueprintId === 'pit_f4' ||
          blueprintId === 'caves_of_chaos_f1' ||
          blueprintId === 'caves_of_chaos_f2' ||
          blueprintId === 'caves_of_chaos_f3' ||
          blueprintId === 'caves_of_chaos_f4';
        tiles[y][x] = hideStairsUp ? 'floor' : 'stairs_up';
        stairsUp = { x, y };
        continue;
      }
      if (ch === '>') {
        tiles[y][x] = 'stairs_down';
        stairsDown = { x, y };
        continue;
      }

      // Everything else sits on a walkable stone floor
      tiles[y][x] = 'floor';

      if (ch === 'B') {
        braziers.push({ x, y });
      } else if (ch === '/') {
        trapGateCoords.push({ x, y });
      } else if (ch === '2') {
        hazards.push({ x, y, kind: 'web', roundsLeft: 999 });
      } else if (ch === 'H') {
        dynamicMonsterSlots.push({ x, y });
      } else if (ch === '$') {
        dynamicTreasureSlots.push({ x, y });
      } else if (ch === 'I') {
        chests.push({
          id: makeId('chest'),
          x,
          y,
          gold: 1000,
          opened: false,
          locked: false,
          illusionary: true,
        });
      } else if (ch === 'Y') {
        const wh = bp.waxHoard;
        chests.push({
          id: makeId('chest'),
          x,
          y,
          gold: wh?.gold ?? 400,
          opened: false,
          locked: false,
          lootItem: wh?.itemId ? resolveItem(wh.itemId) : undefined,
          guardSpawn: wh
            ? { kind: wh.kind, count: wh.count, name: wh.name }
            : { kind: 'berserker', count: 2, name: 'Animated Wax Berserker' },
        });
      } else if (ch === '^') {
        const spec = bp.triggers?.[trigIdx];
        trigIdx += 1;
        if (spec) {
          if (spec.tileOverride) {
            tiles[y][x] = spec.tileOverride;
          }
          const ent: TriggerEntity = {
            id: makeId('trig'),
            x,
            y,
            kind: spec.kind,
            once: spec.once,
            triggered: false,
            message: spec.message,
            targetDepth: spec.targetDepth,
            targetX: spec.targetX,
            targetY: spec.targetY,
          };
          triggers.push(ent);
          if (spec.pairId) {
            if (!triggerPairs[spec.pairId]) triggerPairs[spec.pairId] = [];
            triggerPairs[spec.pairId].push(ent);
          }
        }
      } else if (ch === '§') {
        const alc = bp.alcoves?.[alcoveIdx];
        alcoveIdx += 1;
        props.push({
          id: makeId('alcove'),
          x,
          y,
          kind: 'alcove_bank',
          name: alc?.name ?? 'Burial Alcoves',
          text:
            alc?.text ??
            `Rows of dusty stone burial niches (${alc?.count ?? 40} alcoves) holding ancient bones and possible grave goods.`,
          alcoveCount: alc?.count ?? 40,
          alcoveGold: alc?.gold ?? 95,
          alcoveLootItemId: alc?.itemId,
          alcoveMonsterKind: alc?.monsterKind,
          alcoveMonsterCount: alc?.monsterCount,
          used: false,
        });
      } else if (ch === '@') {
        const spec = bp.elevators?.[elevIdx];
        elevIdx += 1;
        if (spec) {
          portals.push({
            id: spec.id,
            x,
            y,
            kind: spec.kind,
            name: spec.name,
            shortLabel: spec.shortLabel,
            requiredKeyId: spec.requiredKeyId,
            requiredKeyName: spec.requiredKeyName,
            lockState: spec.lockState,
            lockNote: spec.lockNote,
            linkedPortalId: spec.linkedPortalId,
            destinations: spec.destinations.map((d) => ({ ...d })),
          });
        }
      } else if (ch === '&') {
        const spec = bp.portals?.[portalIdx];
        portalIdx += 1;
        if (spec) {
          portals.push({
            id: spec.id,
            x,
            y,
            kind: spec.kind,
            name: spec.name,
            shortLabel: spec.shortLabel,
            requiredKeyId: spec.requiredKeyId,
            requiredKeyName: spec.requiredKeyName,
            lockState: spec.lockState,
            lockNote: spec.lockNote,
            linkedPortalId: spec.linkedPortalId,
            destinations: spec.destinations.map((d) => ({ ...d })),
          });
        }
      } else if (ch === '?') {
        const spec = bp.npcs?.[npcIdx];
        npcIdx += 1;
        if (spec) {
          npcs.push({
            id: spec.id,
            npcId: spec.npcId,
            name: spec.name,
            title: spec.title,
            sprite: spec.sprite,
            x,
            y,
          });
        }
      } else if (ch === '!') {
        const spec = bp.obstacles?.[obsIdx];
        obsIdx += 1;
        if (spec) {
          props.push({
            id: makeId('obs'),
            x,
            y,
            kind: 'obstacle',
            name: spec.name,
            text: spec.text,
            dialogueNpcId: spec.dialogueNpcId,
            used: false,
          });
        }
      } else if (ch === 'E') {
        props.push({
          id: makeId('egg'),
          x,
          y,
          kind: 'toan_egg',
          name: 'Pulsing Toan Incubation Egg',
          text: 'A translucent copper-tubed egg throbbing with a half-formed Toan inside!',
          used: false,
        });
      } else if (ch === 'T') {
        traps.push({
          id: makeId('trap'),
          x,
          y,
          kind: 'pit',
          detected: false,
          triggered: false,
          damageSides: 6,
        });
      } else if (ch === 'P') {
        traps.push({
          id: makeId('trap'),
          x,
          y,
          kind: 'poison_needle',
          detected: false,
          triggered: false,
          damageSides: 6,
        });
      } else if (ch === 'A') {
        traps.push({
          id: makeId('trap'),
          x,
          y,
          kind: 'gas_vent',
          detected: false,
          triggered: false,
          damageSides: 6,
        });
      } else if (ch === 'O') {
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'oil_barrel',
          name: 'Volatile Oil Cask',
          text: 'Pitch-soaked oil cask — ignite or strike to detonate a 3x3 fire blast!',
          used: false,
        });
      } else if (ch === 'N') {
        const text =
          bp.notes?.[noteIdx] ??
          'Scrawled warning: "Press [L] to Listen at closed doors before rushing in!"';
        noteIdx += 1;
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'note',
          name: 'Delver’s Clue Note',
          text,
          used: false,
        });
      } else if (ch === 'F') {
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'shrine',
          name: 'Ancient Dungeon Font',
          text: 'A glowing stone basin offering an uncertain blessing.',
          used: false,
          shrineEffect: rng.pick(['heal', 'bless', 'torch']),
        });
      } else if (ch === 'k') {
        const kId = bp.keyOverride?.id ?? `bp_key_${blueprintId}`;
        const kName = bp.keyOverride?.name ?? `${bp.name} Iron Key`;
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'key_cache',
          name: bp.keyOverride ? kName : 'Fallen Delver’s Keyring',
          keyId: kId,
          keyName: kName,
          text: `You recover the ${kName}.`,
          used: false,
        });
      } else if (ch === 'V') {
        const lg = bp.leverGroups?.[leverIdx];
        leverIdx += 1;
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'lever',
          name: lg ? `Portcullis ${lg.leverLabel}` : 'Iron Portcullis Lever',
          text: lg
            ? `Heavy counterweight lever marked "${lg.leverLabel}" — paired with another lever to raise the twin portcullis!`
            : 'Heavy iron winch chain linked to a barred shortcut gate.',
          leverGroupId: lg?.leverGroupId,
          leverLabel: lg?.leverLabel,
          used: false,
        });
      } else if (ch === 'C' || ch === 'K' || ch === '*') {
        let relicId: string | undefined;
        let isRoyalFurnishing = false;
        let currentStarIndex = -1;
        if (ch === 'C') {
          if (bp.royalChestIndices?.includes(normalChestIdx)) {
            isRoyalFurnishing = true;
          }
          normalChestIdx += 1;
        }
        if (ch === '*') {
          currentStarIndex = starChestIdx;
          if (starChestIdx === 0) {
            relicId = overrideRelicId ?? bp.defaultRelicId;
          } else {
            relicId = bp.extraRelicIds?.[starChestIdx - 1];
          }
          starChestIdx += 1;
        }
        const lootItem = relicId
          ? resolveItem(relicId)
          : ch === '*'
            ? createLootItem(rng, 'rare')
            : ch === 'K'
              ? createLootItem(rng, 'minor')
              : undefined;
        const starHoardSpec =
          ch === '*' && bp.starHoards
            ? bp.starHoards.find((h) => h.starIndex === currentStarIndex)
            : undefined;
        const isLocked = starHoardSpec
          ? false
          : ch === 'K' || ch === '*' || (!isRoyalFurnishing && rng.next() < 0.45);
        const trapPool: Array<'poison_needle' | 'gas_blister' | 'spring_dart'> = [
          'poison_needle',
          'gas_blister',
          'spring_dart',
        ];
        const chestTrap =
          isLocked && !isRoyalFurnishing && rng.next() < 0.42 ? rng.pick(trapPool) : undefined;

        const TIER_GOLD_TABLE: Record<number, { c: number; k: number; star: number }> = {
          1: { c: 180, k: 340, star: 550 },
          2: { c: 320, k: 620, star: 1050 },
          3: { c: 550, k: 1100, star: 1900 },
          4: { c: 950, k: 1900, star: 3400 },
          5: { c: 1600, k: 3200, star: 5800 },
          6: { c: 2600, k: 5200, star: 9500 },
          7: { c: 4200, k: 8200, star: 15000 },
          8: { c: 6500, k: 12500, star: 22000 },
          9: { c: 9500, k: 18000, star: 32000 },
          10: { c: 13000, k: 24000, star: 45000 },
        };
        const tierKey = bp.treasureTier ? Math.max(1, Math.min(10, Math.round(bp.treasureTier))) : 0;
        const tierRow = tierKey > 0 ? TIER_GOLD_TABLE[tierKey] : undefined;
        let chestGold = isRoyalFurnishing
          ? 450
          : tierRow
            ? Math.round(
                (ch === '*' ? tierRow.star : ch === 'K' ? tierRow.k : tierRow.c) *
                  (0.88 + rng.next() * 0.24)
              )
            : ch === '*'
              ? 380 + depth * 80
              : ch === 'K'
                ? 220 + depth * 40
                : 140;

        if (starHoardSpec) {
          const rolled = rollBecmiTreasure(starHoardSpec.treasureType, true, rng);
          const hoardHaul = {
            cp: rolled.cp,
            sp: rolled.sp,
            ep: rolled.ep,
            gp: rolled.gp,
            pp: rolled.pp,
            gemsCount: rolled.gemCount,
            gemsGp: rolled.gemValueGp,
            jewelryCount: rolled.jewelryCount,
            jewelryGp: rolled.jewelryValueGp,
          };
          const minGold = starHoardSpec.minGold ?? 0;
          const rolledVal = getHaulGpValue(hoardHaul);
          if (minGold > rolledVal) {
            addHauls(hoardHaul, generateTieredChestHaul(minGold - rolledVal, Math.max(6, tierKey || 7), rng));
          }
          chestGold = getHaulGpValue(hoardHaul);
          const buildRolledItem = (spec: RolledLootSpec): InventoryItem | undefined => {
            if (spec.mode === 'potion_heal') {
              return {
                id: makeId('item'),
                category: 'potion',
                templateId: 'potion_heal',
                name: 'Potion of Healing',
                identified: true,
                weightCn: 5,
                valueGp: 100,
              };
            }
            if (spec.mode === 'potion_antidote') {
              return {
                id: makeId('item'),
                category: 'potion',
                templateId: 'potion_antidote',
                name: 'Antitoxin Vial',
                identified: true,
                weightCn: 5,
                valueGp: 80,
              };
            }
            if (spec.mode === 'scroll' && spec.spellId && SPELLS[spec.spellId]) {
              const spDef = SPELLS[spec.spellId];
              return {
                id: makeId('item'),
                category: 'scroll',
                templateId: `scroll_${spec.spellId}`,
                name: `Scroll of ${spDef.name}`,
                identified: true,
                weightCn: 5,
                valueGp: Math.max(60, spDef.level * 140),
                spellId: spec.spellId,
              };
            }
            if (spec.mode === 'named_item' && spec.namedItemId) {
              return resolveItem(spec.namedItemId);
            }
            return undefined;
          };
          const rolledItems = rolled.items
            .map(buildRolledItem)
            .filter((it): it is InventoryItem => Boolean(it));
          const allHoardItems = lootItem ? [lootItem, ...rolledItems] : rolledItems;

          chests.push({
            id: makeId('chest'),
            x,
            y,
            gold: chestGold,
            haul: hoardHaul,
            opened: false,
            locked: false,
            lootItem: allHoardItems[0],
            extraLootItems: allHoardItems.length > 1 ? allHoardItems.slice(1) : undefined,
            isHoard: true,
            size: 2,
            treasureType: starHoardSpec.treasureType,
            hoardName: starHoardSpec.name,
            hoardBreakdown: `Type ${starHoardSpec.treasureType}: ${formatHaulSummary(hoardHaul)}`,
          });
        } else {
          const chestTier = tierKey > 0 ? tierKey : Math.min(8, Math.max(1, depth));
          const chestHaul = generateTieredChestHaul(chestGold, chestTier, rng);
          chests.push({
            id: makeId('chest'),
            x,
            y,
            gold: getHaulGpValue(chestHaul),
            haul: chestHaul,
            opened: false,
            locked: isLocked,
            trapped: chestTrap,
            lootItem,
            royalFurnishing: isRoyalFurnishing || undefined,
          });
        }
      } else if (ch === 'X') {
        const bossId =
          bossIdx === 0
            ? (overrideBossId ?? bp.defaultBossId)
            : bp.extraBossIds?.[bossIdx - 1];
        bossIdx += 1;
        const boss = bossId ? resolveBoss(bossId, x, y) : null;
        if (boss) {
          if (bossId === 'vex_goblin_chief') boss.dialogueNpcId = 'vex_chieftain';
          if (bossId === 'malakor_underkeep_lord') boss.dialogueNpcId = 'malakor_lich';
          if (bossId === 'devil_toad_bobugbubilz') {
            boss.dialogueNpcId = 'devil_toad_parley';
            boss.disposition = 'wary';
          }
          if (bossId === 'xoachim_assassin_master') {
            boss.dialogueNpcId = 'xoachim_parley';
            boss.disposition = 'wary';
          }
          if (bossId === 'b2_mercenary_ogre') {
            boss.dialogueNpcId = 'b2_ogre_parley';
            boss.disposition = 'wary';
          }
          if (bossId === 'b5_derywinki_emperor') {
            boss.dialogueNpcId = 'b5_derywinki_parley';
            boss.disposition = 'wary';
          }
          if (bossId === 'b5_red_dragon') {
            boss.dialogueNpcId = 'b5_red_dragon_parley';
            boss.disposition = 'wary';
          }
          if (bossId === 'b6_flaviare') {
            boss.dialogueNpcId = 'b6_flaviare_parley';
            boss.disposition = 'wary';
          }
          if (bossId === 'b6_zweis_radu') {
            boss.dialogueNpcId = 'b6_zweis_finale';
            boss.disposition = 'wary';
          }
          if (bossId === 'b9_black_dragon') {
            boss.asleep = true;
          }
          monsters.push(boss);
        }
      } else if (bp.customMonsters?.[ch] || monsterMap[ch]) {
        const kind = bp.customMonsters?.[ch] ?? monsterMap[ch];
        kindCounts[kind] = (kindCounts[kind] ?? 0) + 1;
        const spawned = spawnMonster(kind, x, y, rng, kindCounts[kind]);
        // Tag the West Barracks orc leader in Underkeep Floor 2 as Boss Skrag for named Parley!
        if (blueprintId === 'underkeep_f2' && kind === 'orc' && x < Math.floor(width / 2) && !monsters.some((m) => m.dialogueNpcId === 'boss_skrag')) {
          spawned.name = 'Boss Skrag';
          spawned.faction = 'goblinoid';
          spawned.dialogueNpcId = 'boss_skrag';
        }
        monsters.push(spawned);
      }
    }
  }

  // Partition contiguous open floor regions (separated by walls/doors) into clean RoomRects
  // so combat alerts only monsters inside the same chamber!
  const visited = new Set<string>();
  const rooms: RoomRect[] = [];
  const isRoomFloor = (t?: TileKind): boolean =>
    t === 'floor' ||
    t === 'stairs_up' ||
    t === 'stairs_down' ||
    t === 'acid' ||
    t === 'quickcrete' ||
    t === 'water_shallow' ||
    t === 'crystal_floor' ||
    t === 'maze_white' ||
    t === 'maze_black' ||
    t === 'bridge_open';

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isRoomFloor(tiles[y][x])) {
        continue;
      }
      const key = `${x},${y}`;
      if (visited.has(key)) continue;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      const q: Array<{ x: number; y: number }> = [{ x, y }];
      visited.add(key);
      while (q.length > 0) {
        const c = q.shift()!;
        if (c.x < minX) minX = c.x;
        if (c.x > maxX) maxX = c.x;
        if (c.y < minY) minY = c.y;
        if (c.y > maxY) maxY = c.y;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = c.x + dx;
          const ny = c.y + dy;
          const nk = `${nx},${ny}`;
          if (visited.has(nk)) continue;
          const nt = tiles[ny]?.[nx];
          if (isRoomFloor(nt)) {
            visited.add(nk);
            q.push({ x: nx, y: ny });
          }
        }
      }
      rooms.push({
        x: minX,
        y: minY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
        cx: Math.floor((minX + maxX) / 2),
        cy: Math.floor((minY + maxY) / 2),
      });
    }
  }

  // Cross-link paired silent_teleport triggers (e.g. B1 Twin Crystal Rooms XV ↔ XVI!)
  for (const pair of Object.values(triggerPairs)) {
    if (pair.length >= 2) {
      for (let idx = 0; idx < pair.length; idx++) {
        const next = pair[(idx + 1) % pair.length];
        pair[idx].targetX = next.x;
        pair[idx].targetY = next.y;
      }
    }
  }

  // Bind portcullis_trap triggers & nearest counterweight levers ('V') to '/' trap-gate coordinates!
  for (const trig of triggers) {
    if (trig.kind === 'portcullis_trap' && trig.gateX === undefined && trapGateCoords.length > 0) {
      let best = trapGateCoords[0];
      let bestDist = Math.hypot(best.x - trig.x, best.y - trig.y);
      for (const tg of trapGateCoords) {
        const d = Math.hypot(tg.x - trig.x, tg.y - trig.y);
        if (d < bestDist) {
          best = tg;
          bestDist = d;
        }
      }
      trig.gateX = best.x;
      trig.gateY = best.y;
      gateCoords.push({ ...best });
    }
  }

  // Seeded Dynamic Blueprint Keying ("Stock-It-Yourself" Mode — authentic B1!)
  if (bp.dynamicStocking) {
    const ds = bp.dynamicStocking;
    if (dynamicMonsterSlots.length > 0 && ds.monsterPool.length > 0) {
      const shuffledSlots = [...dynamicMonsterSlots];
      for (let i = shuffledSlots.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        [shuffledSlots[i], shuffledSlots[j]] = [shuffledSlots[j], shuffledSlots[i]];
      }
      const pickN = Math.min(ds.monsterPickCount, shuffledSlots.length);
      for (let i = 0; i < pickN; i++) {
        const slot = shuffledSlots[i];
        const kind = rng.pick(ds.monsterPool);
        kindCounts[kind] = (kindCounts[kind] ?? 0) + 1;
        monsters.push(spawnMonster(kind, slot.x, slot.y, rng, kindCounts[kind]));
      }
    }
    if (dynamicTreasureSlots.length > 0 && ds.treasurePool.length > 0) {
      const shuffledSlots = [...dynamicTreasureSlots];
      for (let i = shuffledSlots.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        [shuffledSlots[i], shuffledSlots[j]] = [shuffledSlots[j], shuffledSlots[i]];
      }
      const shuffledLoot = [...ds.treasurePool];
      for (let i = shuffledLoot.length - 1; i > 0; i--) {
        const j = rng.int(0, i);
        [shuffledLoot[i], shuffledLoot[j]] = [shuffledLoot[j], shuffledLoot[i]];
      }
      const pickN = Math.min(ds.treasurePickCount, shuffledSlots.length, shuffledLoot.length);
      for (let i = 0; i < pickN; i++) {
        const slot = shuffledSlots[i];
        const entry = shuffledLoot[i];
        chests.push({
          id: makeId('chest'),
          x: slot.x,
          y: slot.y,
          gold: entry.gold,
          opened: false,
          locked: Boolean(entry.locked),
          bonusItem: entry.bonusItem,
          lootItem: entry.itemId ? resolveItem(entry.itemId) : undefined,
        });
      }
    }
  }

  // Link any blueprint levers ('V') to the nearest iron portcullis gate ('G' or trap-gate '/')
  for (const p of props) {
    if (p.kind === 'lever' && !p.targetGate && gateCoords.length > 0) {
      let best = gateCoords[0];
      let bestDist = Math.hypot(best.x - p.x, best.y - p.y);
      for (const g of gateCoords) {
        const d = Math.hypot(g.x - p.x, g.y - p.y);
        if (d < bestDist) {
          best = g;
          bestDist = d;
        }
      }
      p.targetGate = { ...best };
    }
  }

  // Place handcrafted Dungeon NPCs (guaranteed open floor tile, never blocking doorways)
  if (blueprintId === 'underkeep_f1') {
    const bx = Math.min(width - 2, stairsUp.x + 3);
    const by = stairsUp.y;
    if (tiles[by]?.[bx] === 'floor') {
      npcs.push({
        id: 'npc_bren_underkeep_f1',
        npcId: 'bren_scout_dungeon',
        name: 'Bren the Scout',
        title: 'Cornered Guild Scout',
        sprite: 'halfling',
        x: bx,
        y: by,
      });
    }
  }

  // Place iconic Ancient Dungeon Libraries / Arcane Archives on wizard floors!
  const DUNGEON_LIBRARY_SPECS: Record<string, { name: string; spells: SpellId[] }> = {
    quasqueton_f1: {
      name: 'Zelligar’s Dusty Study Shelves',
      spells: ['floating-disc', 'detect-magic', 'charm-person', 'knock'],
    },
    underkeep_f3: {
      name: 'Drowned Temple Scriptorium',
      spells: ['protection-from-evil', 'web', 'mirror-image'],
    },
    b7_elyas_tower_f4: {
      name: 'Archmage Elyas’s Buried Library',
      spells: ['invisibility', 'web', 'dispel-magic', 'haste'],
    },
    b12_kavorquian_vault_f1: {
      name: 'Kavorquian’s Arcane Study Desk',
      spells: ['detect-magic', 'knock', 'mirror-image', 'web'],
    },
    b10_xitaqa_golthar_f2: {
      name: 'Xitaqa Spider-Webbed Library',
      spells: ['web', 'invisibility', 'lightning-bolt', 'haste'],
    },
    x2_chapel_dungeons_f2: {
      name: 'House Amber’s East Wing Library',
      spells: ['mirror-image', 'fireball', 'dispel-magic', 'haste'],
    },
    i1_yuan_ti_sanctum_f4: {
      name: 'Horan’s Forbidden City Archive',
      spells: ['fireball', 'lightning-bolt', 'prot-normal-missiles', 'dispel-magic'],
    },
  };
  const libSpec = DUNGEON_LIBRARY_SPECS[blueprintId];
  if (libSpec) {
    // Pick a clean, unobstructed open floor tile inside a deeper room (away from stairsUp, chests, props, monsters, NPCs)
    const occupied = new Set<string>([`${stairsUp.x},${stairsUp.y}`]);
    if (stairsDown) occupied.add(`${stairsDown.x},${stairsDown.y}`);
    for (const c of chests) occupied.add(`${c.x},${c.y}`);
    for (const p of props) occupied.add(`${p.x},${p.y}`);
    for (const m of monsters) occupied.add(`${m.x},${m.y}`);
    for (const n of npcs) occupied.add(`${n.x},${n.y}`);
    for (const b of braziers) occupied.add(`${b.x},${b.y}`);
    for (const tr of traps) occupied.add(`${tr.x},${tr.y}`);

    let bestTile: { x: number; y: number; score: number } | null = null;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (tiles[y][x] !== 'floor' || occupied.has(`${x},${y}`)) continue;
        // Prefer tiles adjacent to a stone wall (looks like a real bookshelf against a wall!) and not blocking doorways
        const neighbors = [tiles[y - 1][x], tiles[y + 1][x], tiles[y][x - 1], tiles[y][x + 1]];
        const hasDoor = neighbors.some((t) => t.startsWith('door_') || t.startsWith('gate_'));
        const wallCount = neighbors.filter((t) => t === 'wall').length;
        if (hasDoor || wallCount < 1 || wallCount > 2) continue;
        const dist = Math.hypot(x - stairsUp.x, y - stairsUp.y);
        if (dist < 6) continue;
        const score = dist + (wallCount === 1 ? 4 : 0);
        if (!bestTile || score > bestTile.score) {
          bestTile = { x, y, score };
        }
      }
    }
    if (bestTile) {
      props.push({
        id: makeId('lib'),
        x: bestTile.x,
        y: bestTile.y,
        kind: 'library',
        name: libSpec.name,
        text: 'Ancient leather-bound grimoires & arcane treatises line these shelves. A Magic-User or Elf may research & copy an unknown spell here (3 exploration turns)!',
        librarySpells: [...libSpec.spells],
        used: false,
      });
    }
  }

  // Ensure classic B/X lock density: if a dungeon floor has fewer than 2 locked doors,
  // deterministically lock 2–3 interior side-room doors (preferring vaults near chests, never the entry room!).
  let existingLockedDoors = 0;
  const candidateDoors: Array<{ x: number; y: number; nearChest: boolean }> = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] === 'door_locked') {
        existingLockedDoors += 1;
      } else if (
        tiles[y][x] === 'door_closed' &&
        Math.hypot(x - stairsUp.x, y - stairsUp.y) >= 5
      ) {
        const nearChest = chests.some((c) => Math.hypot(c.x - x, c.y - y) <= 7);
        candidateDoors.push({ x, y, nearChest });
      }
    }
  }
  if (existingLockedDoors < 2 && candidateDoors.length >= 2) {
    candidateDoors.sort((a, b) => Number(b.nearChest) - Number(a.nearChest));
    const targetTotal = Math.min(3, Math.max(2, Math.floor(candidateDoors.length * 0.3)));
    let toLock = targetTotal - existingLockedDoors;
    for (const d of candidateDoors) {
      if (toLock <= 0) break;
      if (tiles[d.y][d.x] !== 'door_closed') continue;
      if (d.nearChest || rng.next() < 0.45) {
        tiles[d.y][d.x] = 'door_locked';
        // Synchronize paired adjacent double-door leaf so double doors never lock half-and-half!
        for (const [ddx, ddy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (tiles[d.y + ddy]?.[d.x + ddx] === 'door_closed') {
            tiles[d.y + ddy][d.x + ddx] = 'door_locked';
          }
        }
        toLock -= 1;
      }
    }
  }

  // Fit Huge 2×2 monsters (Adult Dragons, Zargon, Colossi) cleanly onto 4 walkable room tiles
  for (const m of monsters) {
    fitMonsterFootprint(tiles, m);
  }

  // Fit 2×2 BECMI Treasure Hoards cleanly onto 4 open walkable floor tiles (fallback to 1×1 if cramped)
  const okHoardTile = (hx: number, hy: number): boolean => {
    const t = tiles[hy]?.[hx];
    return Boolean(
      t &&
        t !== 'void' &&
        t !== 'wall' &&
        t !== 'rubble_wall' &&
        t !== 'chasm' &&
        t !== 'door_false' &&
        t !== 'door_closed' &&
        t !== 'door_locked'
    );
  };
  for (const c of chests) {
    if (!c.isHoard) continue;
    let fitted = false;
    for (const [dx, dy] of [
      [0, 0],
      [-1, 0],
      [0, -1],
      [-1, -1],
    ]) {
      const ax = c.x + dx;
      const ay = c.y + dy;
      if (okHoardTile(ax, ay) && okHoardTile(ax + 1, ay) && okHoardTile(ax, ay + 1) && okHoardTile(ax + 1, ay + 1)) {
        c.x = ax;
        c.y = ay;
        c.size = 2;
        fitted = true;
        break;
      }
    }
    if (!fitted) {
      c.size = 1;
    }
  }

  return {
    depth,
    seed: floorSeed,
    width,
    height,
    tiles,
    explored,
    rooms,
    stairsUp,
    stairsDown,
    traps,
    chests,
    braziers,
    hazards,
    props,
    portals,
    triggers,
    npcs,
    monsters,
    blueprintId,
    tileset: bp.tileset,
    openSky: bp.openSky,
    isExteriorClearing: bp.isExteriorClearing,
    cartPad: bp.cartPad,
    sectorName: bp.sectorName,
    turnClock: 0,
    handcrafted: true,
  };
}
