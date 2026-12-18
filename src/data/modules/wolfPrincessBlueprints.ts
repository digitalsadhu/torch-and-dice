import type { FloorBlueprint } from '../blueprints';

/**
 * Handcrafted 36-column ASCII Floor Blueprints for:
 *   WINTER AND THE WOLF PRINCESS (Adapted for the Oakhaven Borderlands)
 *
 * Two linked sandbox sites northwest of Oakhaven (5,8):
 *   Site A — Frozen Basin & Grandfather Mountain (Hex 3,6):
 *     1. wwp_frozen_valley_f1   — Frost-Locked Brun Basin & Ice-Bound Lake Brun
 *     2. wwp_grandfather_mtn_f2 — Underworld of Grandfather Mountain
 *     3. wwp_summer_meadows_f3  — High Summer Meadows & The Colossal Rosebush
 *
 *   Site B — Twilight Faerie Forest & Fae Manor (Hex 3,5):
 *     4. wwp_fae_forest_f1      — Twilight Faerie Forest & Submerged Very Merry House
 *     5. wwp_fae_manor_f2       — Pastel Fae Manor (Grand Hall, Parlours & Demon Shrine)
 *     6. wwp_fae_roof_f3        — Fae Manor Roof Garden, Hydra Gaol & Treasure Vault
 */
export const WOLF_PRINCESS_BLUEPRINTS: Record<string, FloorBlueprint> = {
  // =========================================================================
  // SITE A, FLOOR 1: FROST-LOCKED BRUN BASIN & ICE-BOUND LAKE BRUN
  // =========================================================================
  wwp_frozen_valley_f1: {
    id: 'wwp_frozen_valley_f1',
    name: 'Frost-Locked Brun Basin & Lake Brun',
    defaultBossId: 'wwp_roynia',
    extraBossIds: ['wwp_muller'],
    defaultRelicId: 'wwp_blood_flail',
    extraRelicIds: ['wwp_pearl_opalescence', 'wwp_gemini_medallion'],
    customMonsters: {
      '3': 'zombie',
      '4': 'wolf',
      '5': 'berserker',
      '6': 'troll',
      '7': 'doppelganger',
      '8': 'werewolf',
    },
    npcs: [
      {
        id: 'wwp_bolero_npc',
        npcId: 'wwp_druid_bolero',
        name: 'Bolero the Frozen Druid',
        title: 'Polymorphed Warden of the Grove',
        sprite: 'elf',
      },
      {
        id: 'wwp_bozark_npc',
        npcId: 'wwp_bozark_trapper',
        name: 'Bozark of Grunder Farm',
        title: 'Frostbitten Borderland Trapper',
        sprite: 'fighter',
      },
    ],
    obstacles: [
      {
        name: 'Frost-Veiled Shrine of Mother Night',
        text: 'A black obsidian cairn draped in star-woven frost murmurs with a mother’s cold grief.',
        dialogueNpcId: 'wwp_valley_night_shrine',
      },
    ],
    notes: [
      'Harby Milestone: "Endless winter fell the day the colossal rosebush eclipsed the mountain sun. Three rival love-cults now fight in the Wolf Princess’s name!"',
      'Logbook of the Merry Allegro: "Ice locked our hull mid-lake. Entropy claimed the crew—search the hold for silvered blades and wolfsbane before facing Müller’s pack!"',
      'Trapper’s Scratchings: "A faerie trail forks north into eternal rose twilight (Hex 3,5). They say the Faerie Queen keeps a stolen heart locked in her pastel manor!"',
    ],
    rows: [
      '####################################',
      '#.<..N..B#..u..3..u#..4..?..#..5..X#',
      '#........+..u..N..u+..4..F..+..5..*#',
      '#..C.....#..u..C..u#........#..B..C#',
      '####+#########+#########+######+####',
      '#..?..O..#..6..T..6#..7..7..#..8..X#',
      '#..C..B..+..N..*...+.K...*..+..8..K#',
      '#........#..6......#..7.....#..8...#',
      '####+#########+#########+######+####',
      '#..!..C..#..4..4..B#..5..5..#..V..>#',
      '#..B.....+..O..C...+..5..C..G.....B#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // SITE A, FLOOR 2: UNDERWORLD OF GRANDFATHER MOUNTAIN
  // =========================================================================
  wwp_grandfather_mtn_f2: {
    id: 'wwp_grandfather_mtn_f2',
    name: 'Underworld of Grandfather Mountain',
    defaultBossId: 'wwp_grandmother',
    extraBossIds: ['wwp_craz', 'wwp_wolf_princess'],
    defaultRelicId: 'wwp_resonant_blade',
    extraRelicIds: ['wwp_shadowgurgle'],
    customMonsters: {
      '3': 'living_statue',
      '4': 'doppelganger',
      '5': 'shadow',
      '6': 'wight',
      '7': 'ghoul',
      '8': 'berserker',
      '9': 'wolf',
    },
    npcs: [
      {
        id: 'wwp_solace_npc',
        npcId: 'wwp_pilgrim_solace',
        name: 'Pilgrim Solace of Almasi',
        title: 'Wounded Bearer of the Lawful Flame',
        sprite: 'cleric',
      },
    ],
    obstacles: [
      {
        name: 'Almasi’s Rolling Altar',
        text: 'A wheeled silver-bound altar bearing a hooded divine lantern. Kindling it pushes back Chaos across the mountain.',
        dialogueNpcId: 'wwp_rolling_altar',
      },
    ],
    notes: [
      'Hall of Six Masks: "Painted mirrors link the upper mountain chambers—watch for secret masonry beside the living statues!"',
      'Painter’s Studio Ledger: "Never trust a doorway drawn in wet pigment. Behind the easel hangs a humming Resonant Blade forged for duels of Law."',
      'Wolf-Cult Chronicle: "The Wolf Princess is half-beast only because the Faerie Queen tricked her out of her Literal Heart. Return it—or steel yourselves to shatter her!"',
    ],
    rows: [
      '####################################',
      '#.<..?...#..3..N..3#..4..4..#..5..6#',
      '#..B..!..+..3..C...S..N..*..+..5..K#',
      '#........#.........#..C.....#..6..*#',
      '####+#########+#########+######+####',
      '#..7..O..#..7..X..7#..8..X..#..9..9#',
      '#..P..C..+..F..C...+..8..B..+..N..C#',
      '#..7.....#.........#..K.....#..9...#',
      '####+#########+#########+######+####',
      '#..B..V..S..9..9..B#..C..B..#..X..>#',
      '#..C.....+..C..T...+..B.....G.....B#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // SITE A, FLOOR 3: HIGH SUMMER MEADOWS & THE COLOSSAL ROSEBUSH
  // =========================================================================
  wwp_summer_meadows_f3: {
    id: 'wwp_summer_meadows_f3',
    name: 'Summer Meadows & The Colossal Rosebush',
    defaultBossId: 'wwp_flower_prince',
    defaultRelicId: 'wwp_mind_blade',
    extraRelicIds: ['wwp_fire_bolts'],
    customMonsters: {
      '3': 'killer_bee',
      '4': 'vampire_rose',
      '5': 'archer_bush',
      '6': 'troll',
    },
    npcs: [
      {
        id: 'wwp_frost_giant_npc',
        npcId: 'wwp_jamboree_giant',
        name: 'Krug of the Jamboree',
        title: 'Merry Frost Giant Sledder',
        sprite: 'ogre',
      },
      {
        id: 'wwp_darcia_ghost_npc',
        npcId: 'wwp_ghost_darcia',
        name: 'Ghost of Darcia',
        title: 'Weeping Spirit of the Meadows',
        sprite: 'mindless_ghost',
      },
    ],
    obstacles: [
      {
        name: 'Great Alpenhorn of the Peak',
        text: 'A twenty-foot carved brass-and-pine horn overlooking the valley. One pure note would shake Chaos from the peaks.',
        dialogueNpcId: 'wwp_peak_alpenhorn',
      },
      {
        name: 'The Living Thorn Wall',
        text: 'An impenetrable rampart of iron-hard crimson briars sealing the Flower Prince’s Cradle.',
        dialogueNpcId: 'wwp_thorn_wall',
      },
    ],
    notes: [
      'Chimney Overlook: "Above the frost line, an impossible mile-high Rosebush spreads crimson petals across the sun, drinking every drop of warmth from the basin below."',
      'Darcia’s Whisper: "The Thorn Wall parts gently for the Wolf Princess’s silver hair—or burns before the Demon Lord’s Black Flame from Fae Manor!"',
    ],
    rows: [
      '####################################',
      '#.<..N..B#..3..3..3#..?..O..#..!..*#',
      '#........+..C..F...+..B..C..+..6..K#',
      '#..C.....#..3......#........#......#',
      '####+#########+#########+###########',
      '#..?..N..#..4..P..5#..5..4..#..4..4#',
      '#..B.....+..K..C...+..C..!..G..4..X#',
      '#........#..4..5...#........#..B..*#',
      '####+#########+#########+###########',
      '#..3..3..#..6..O..6#..4..5..#..K..C#',
      '#..C..B..+..C..T...+..B..C..+..F..B#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // SITE B, FLOOR 1: TWILIGHT FAERIE FOREST & VERY MERRY HOUSE
  // =========================================================================
  wwp_fae_forest_f1: {
    id: 'wwp_fae_forest_f1',
    name: 'Twilight Faerie Forest & Very Merry House',
    defaultBossId: 'wwp_carpenter',
    defaultRelicId: 'wwp_silver_wolfsbane_blade',
    extraRelicIds: ['wwp_tony_shadow_ring'],
    customMonsters: {
      '3': 'harpy',
      '4': 'shadow',
      '5': 'giant_spider',
      '6': 'water_weird',
      '7': 'troll',
    },
    npcs: [
      {
        id: 'wwp_glenneth_npc',
        npcId: 'wwp_baker_glenneth',
        name: 'Glenneth the Faerie Baker',
        title: 'Hostess of the Cookie Glade',
        sprite: 'elf',
      },
      {
        id: 'wwp_tony_npc',
        npcId: 'wwp_thief_tony',
        name: 'Tony the Nimble',
        title: 'Captive Thief in the Very Merry House',
        sprite: 'thief',
      },
    ],
    obstacles: [
      {
        name: 'Mother Night’s Pitch-Black Shrine',
        text: 'A circle of absolute darkness beneath star-draped pines. Even torchlight bends respectfully around its obsidian basin.',
        dialogueNpcId: 'wwp_mother_night_shrine',
      },
    ],
    notes: [
      'Twilight Signpost: "Refuse every honey-cake offered beneath pink skies! Eaters wake submerged in the Carpenter’s Very Merry House, slated to become chairs!"',
      'Manor Gate Gossip: "The Faerie Troll guarding Fae Manor’s pastel doors cannot read a single word—flash any fancy parchment or invitation and walk right in!"',
    ],
    rows: [
      '####################################',
      '#.<..N..B#..?..3..3#..4..5..#..!..B#',
      '#........+..C..B...+..K..*..+..C...#',
      '#..C.....#..3......#..4..5..#......#',
      '####+#########+#########+######+####',
      '#..u..6..#..u..u..u#..3..5..#..7..7#',
      '#..u..C..+..u..X..u+..C..P..+..N..C#',
      '#..u..6..#..u..?..*#..5.....#..7...#',
      '####+#########+#########+######+####',
      '#..4..4..#..6..u..6#..7..O..#..C..>#',
      '#..B..C..+..K..u...+..T..B..+.....B#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // SITE B, FLOOR 2: PASTEL FAE MANOR — GRAND HALL & DEMON SHRINE
  // =========================================================================
  wwp_fae_manor_f2: {
    id: 'wwp_fae_manor_f2',
    name: 'Fae Manor — Grand Hall, Parlours & Shrine',
    defaultBossId: 'wwp_troll_bouncer',
    extraBossIds: ['wwp_chalmers'],
    defaultRelicId: 'wwp_the_lopper',
    extraRelicIds: ['wwp_demon_canker_mail'],
    customMonsters: {
      '3': 'spitting_cobra',
      '4': 'doppelganger',
      '5': 'wolf',
      '6': 'wight',
      '7': 'living_statue',
      '8': 'gargoyle',
    },
    obstacles: [
      {
        name: 'Shrine of the Black Flame',
        text: 'A blackened brazier inside a painted fake-courtyard burns with cold sootless fire—a gift of the Demon Lord.',
        dialogueNpcId: 'wwp_demon_black_flame',
      },
    ],
    notes: [
      'Ballroom Program: "Beware the Giant Constrictor coiled beneath the chandeliers and Butler Chalmers—his psychic hum turns manor hounds into assassins!"',
      'Countess Yorga’s Guestbook: "In the Fake Outside lies a Shrine of Black Flame. Its fire can burn the Flower Prince’s Thorn Wall—at the price of feeding Chaos."',
    ],
    rows: [
      '####################################',
      '#.<..B..X#..3..4..4#..5..X..#..6..6#',
      '#........+..N..C...+..5..*..+..P..K#',
      '#..C.....#..4......#..B.....#..6...#',
      '####+#########+#########+######+####',
      '#..7..7..#..O..!..*#..4..4..#..8..8#',
      '#..K..N..+..C..B...+..C..T..+..V..C#',
      '#..7.....#.........#........#..8...#',
      '####+#########+#########+######+####',
      '#..3..4..#..5..5..B#..7..7..#..C..>#',
      '#..B..C..+..C..K...+..F..C..G.....B#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // SITE B, FLOOR 3: FAE MANOR ROOF GARDEN, HYDRA GAOL & VAULT
  // =========================================================================
  wwp_fae_roof_f3: {
    id: 'wwp_fae_roof_f3',
    name: 'Fae Manor Roof, Hydra Gaol & Treasure Vault',
    defaultBossId: 'wwp_garden_knight',
    extraBossIds: ['wwp_jail_hydra', 'wwp_faerie_queen'],
    defaultRelicId: 'wwp_wolf_princess_heart',
    extraRelicIds: ['wwp_floating_disc_ring'],
    customMonsters: {
      '3': 'vampire_rose',
      '4': 'spitting_cobra',
      '5': 'living_statue',
      '6': 'harpy',
    },
    notes: [
      'Roof Garden Plaques: "The Garden Knight patrols the manicured hedges while the Six-Headed Jail Hydra guards the vault lever. Pull it to unlock the Treasure Vault!"',
      'Gravitational Thimble Note: "Inside the Pleasure Dome sits the Faerie Queen herself—tricky, lethal, and holding the key to lifting the eternal twilight."',
    ],
    rows: [
      '####################################',
      '#.<..N..B#..3..X..3#..4..X..#..V..K#',
      '#........+..C..B...+..4..C..+..4..C#',
      '#..C.....#..3......#........#......#',
      '####+#########+#########+###########',
      '#..u..5..#..6..X..6#..3..3..#..P..*#',
      '#..F..N..+..6..B...+..C..T..G..*..K#',
      '#..u..5..#..C......#........#..B...#',
      '####+#########+#########+######S####',
      '#..5..5..#..3..4..B#..6..6..#..C..K#',
      '#..C..B..+..C..O...+..C..F..+..C..B#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },
};
