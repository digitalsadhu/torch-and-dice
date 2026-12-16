import type { FloorBlueprint } from '../blueprints';

/**
 * Handcrafted ASCII Floor Blueprints for Classic Karameikan B-Series Modules:
 * - B11: King's Festival (2 floors)
 * - B12: Queen's Harvest (3 floors)
 * - B10: Night's Dark Terror (4 floors)
 *
 * Conventions:
 * - Every row is strictly 36 columns wide.
 * - Uses only safe customMonster keys ('3'..'9', '0') — never reserved tile/hazard glyphs ('1','2','u','x','=').
 * - Water features use passable 'u' (shallow water) with '.' stone walkways so every chamber is 100% reachable.
 */
export const B10_B11_B12_BLUEPRINTS: Record<string, FloorBlueprint> = {
  // =========================================================================
  // B11: KING'S FESTIVAL — FLOOR 1: ORC CAVES OF THE WUFWOLDE HILLS
  // =========================================================================
  b11_orc_caves_f1: {
    id: 'b11_orc_caves_f1',
    name: 'Wufwolde Orc Caves (B11 Areas 1–19)',
    defaultBossId: 'b11_ferret_trainer',
    extraBossIds: ['b11_bugbear_envoy', 'b11_orc_mage', 'b11_orc_chief'],
    defaultRelicId: 'b11_orc_chief_sword_1',
    extraRelicIds: ['b11_orc_mage_dagger_1', 'b11_bugbear_ring_1'],
    customMonsters: {
      '3': 'giant_rat',
      '4': 'kobold',
      '5': 'lizard_man',
      '6': 'bugbear',
    },
    npcs: [
      {
        id: 'b11_harribal_npc',
        npcId: 'b11_harribal_prisoner',
        name: 'Harribal Flatfeet',
        title: 'Chained Halfling Scout',
        sprite: 'halfling',
      },
      {
        id: 'b11_coward_orc_npc',
        npcId: 'b11_coward_orc',
        name: 'Gorg, Cowardly Orc',
        title: 'Turncoat Orc Lieutenant',
        sprite: 'orc',
      },
      {
        id: 'b11_aralic_npc',
        npcId: 'b11_aralic_prisoner',
        name: 'Priest Aralic',
        title: 'Kidnapped Cleric of Stallanford',
        sprite: 'cleric',
      },
    ],
    notes: [
      'Janner’s Chalk Mark (Area 1): "Fresh orc bootprints lead straight into the hill caves. Watch the watery western grotto for a horned chameleon lizard!"',
      'Captured Note (Area 9): "Chief keeps the Stallanford priest locked in the far northeast cell—and swears something far worse stirs behind the secret stone door!"',
      'Aralic’s Scratched Prayer (Area 18): "Praise King Halav! Behind this cell lies a hidden passage down into an ancient chaotic crypt..."',
    ],
    rows: [
      '####################################',
      '#....#...X...#...*...#.....?....S.>#',
      '#.<..+..o.o..+.o.X...L.o..N.....#..#',
      '#..N.#...B...#...B...#..........#..#',
      '###+#####+#######+#######+##########',
      '#....3...#.......T.......#....C....#',
      '#..5..u..+...o...o...o...+..o...o..#',
      '#..u..u..#...............#..B...K..#',
      '###+##########+#####+#######+#######',
      '#..4..C..#...X.*...#...p...#...?.C.#',
      '#........+..6...o..+..?.o..S.......#',
      '#..B.....#....N....#...o...#...K...#',
      '####+#########+#########+###########',
      '#.....3..#...O..B..#.....*...#.....#',
      '#..o..X..+...o..o..+..o..K...+..F..#',
      '#.....C..#.........#.........#.....#',
      '####################################',
    ],
  },

  // =========================================================================
  // B11: KING'S FESTIVAL — FLOOR 2: DEEPER CRYPT OF PETRIDES
  // =========================================================================
  b11_petrides_crypt_f2: {
    id: 'b11_petrides_crypt_f2',
    name: 'Deeper Crypt of Petrides (B11 Areas 20–31)',
    defaultBossId: 'b11_thoul',
    extraBossIds: ['b11_petrides'],
    defaultRelicId: 'b11_petrides_mace_1',
    extraRelicIds: ['b11_petrides_shield_1', 'b11_staff_of_healing'],
    customMonsters: {
      '3': 'giant_centipede',
      '4': 'carrion_crawler',
      '5': 'spitting_cobra',
      '6': 'fire_beetle',
      '7': 'zombie',
    },
    notes: [
      'Carved Lintels (Area 20): "Red Worms burrow through the eastern tombs—keep flame ready and guard your boots!"',
      'Slain Warrior’s Bone Tube (Area 30): "To Wizard Kavorquian near Penhaligon—Penhaligon’s nemesis rises, a dark queen who vows a Harvest of Death! Beware!"',
      'Petrides’ Altar Ledger (Area 31): "The Staff of Healing and Emerald-Ruby Tiara rest behind the dart-trapped lock—let lawful fools bleed for them."',
    ],
    rows: [
      '####################################',
      '#.<..N...#..4..C...#..s..s..#..7.T.#',
      '#...3.3..+.........+..s..s..S..7...#',
      '#........#...B.....#...B....#......#',
      '####+#########+#########+######+####',
      '#...h..h.#....5....#....6...#..X.B.#',
      '#........+..5...5..+..6..6..+..*.*.#',
      '#...C....#....C....#....K...#..N...#',
      '####+#########+#########+######L####',
      '#..s..s..#....X....#...7..7.#..P.*.#',
      '#..s..B..+..h...h..+...O..B.+..N.K.#',
      '#..s..K..#....F....#........#..C...#',
      '####################################',
    ],
  },

  // =========================================================================
  // B12: QUEEN'S HARVEST — FLOOR 1: KAVORQUIAN'S SEALED BASEMENT
  // =========================================================================
  b12_kavorquian_vault_f1: {
    id: 'b12_kavorquian_vault_f1',
    name: 'Kavorquian’s Sealed Basement (B12 Areas 1–22)',
    defaultBossId: 'b12_mordrain',
    defaultRelicId: 'b12_kaerin_sword_2',
    extraRelicIds: ['b12_diamond_tiara', 'b12_mage_slayer_sword_1'],
    customMonsters: {
      '3': 'zombie',
      '4': 'gargoyle',
      '5': 'green_slime',
      '6': 'giant_rat',
      '7': 'living_statue',
      '8': 'shadow',
      '9': 'bandit',
    },
    npcs: [
      {
        id: 'b12_sarrah_npc',
        npcId: 'b12_sarrah_thief',
        name: 'Sarrah of Specularum',
        title: 'Rival Vault Thief',
        sprite: 'thief',
      },
    ],
    notes: [
      'Entry Wall Voice (Area 3): "WHAT IS THE PASSWORD?" — Heavy stone slabs slam shut behind intruders, triggering a concealed pit!',
      'Weapons Plaque (Area 11): "Touch not Kaerin’s Gem-Hilted Sword unless you can best Kavorquian’s stone-winged guardian!"',
      'Kavorquian’s Diary (Area 22): "Ilyana Penhaligon—bastard daughter of Arturus—has fortified Haradraith’s Keep in the Black Peaks with Chaos-bound hordes!"',
    ],
    rows: [
      '####################################',
      '#.<..N.T.#...3..3..#..4..*..S..K...#',
      '#........+...B..3..+..N.....#..C...#',
      '#...V....#...C.....#........#......#',
      '####G#########+#########+###########',
      '#...5....#...8..P..#...6..6.#..9.X.#',
      '#........+...C.....+...6..6.S..9.B.#',
      '#...O....#.........#...A....#..C...#',
      '####+#########+#########+######L####',
      '#...7..F.#....?...C#...8..8.#..*.*.#',
      '#...7..B.+.........+...B..K.+..N.>.#',
      '#...C....#...k.....#........#..P...#',
      '####################################',
    ],
  },

  // =========================================================================
  // B12: QUEEN'S HARVEST — FLOOR 2: HARADRAITH'S KEEP COURTYARD & BATTLEMENTS
  // =========================================================================
  b12_queens_keep_f2: {
    id: 'b12_queens_keep_f2',
    name: 'Haradraith’s Keep — Courtyard & Battlements (B12 Areas 1–21)',
    defaultBossId: 'b12_klossarek',
    extraBossIds: ['b12_skrakkbak', 'b12_hastrissek', 'b12_merkul'],
    defaultRelicId: 'b12_bernal_chain_2',
    customMonsters: {
      '3': 'wolf',
      '4': 'hobgoblin',
      '5': 'gnoll',
      '6': 'bandit',
    },
    npcs: [
      {
        id: 'b12_dyarr_dakk_npc',
        npcId: 'b12_dyarr_dakk',
        name: 'Dyarr-Dakk',
        title: 'Dark Web Orc Captain',
        sprite: 'orc',
      },
    ],
    notes: [
      'Keep Gatehouse (Area 1): "Boiling oil vats line the battlements! The Dark Web Orcs in the west wing despise Ilyana’s favored goblins..."',
      'Commander’s Orders (Area 21): "Only Merkul, Tarrayo, and Queen Ilyana’s inner guard descend the floor trapdoor to the dungeon vaults!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..o..?..o#..g..3..#..4..4#',
      '#..6..6..G..o..B..o+..g..X..+..4.X.#',
      '#..V..O..#..C......#..3..C..#..P.K.#',
      '####+#########+#########+######+####',
      '#...g..a.#.........#........#..5..5#',
      '#........+....B....+...O....+..5.X.#',
      '#...a..g.#....F....#........#..C...#',
      '####+#########+#########+######+####',
      '#...6..6.#..4..4...#..6..6..#..X.B.#',
      '#...C..B.+..4..K...+..6..C..L..*..>#',
      '#........#.........#........#..N...#',
      '####################################',
    ],
  },

  // =========================================================================
  // B12: QUEEN'S HARVEST — FLOOR 3: DUNGEONS OF THE QUEEN'S KEEP
  // =========================================================================
  b12_queens_dungeons_f3: {
    id: 'b12_queens_dungeons_f3',
    name: 'Dungeons of the Queen’s Keep (B12 Areas 22–35)',
    defaultBossId: 'b12_sergreb',
    extraBossIds: ['b12_blackmaer', 'b12_bernal', 'b12_ilyana_queen'],
    defaultRelicId: 'b12_blackmaer_greatsword_1',
    extraRelicIds: ['b12_ilyana_plate_1', 'b12_elendorath_sword_2'],
    customMonsters: {
      '3': 'owlbear',
      '4': 'bandit',
      '5': 'lizard_man',
      '6': 'zombie',
      '7': 'wolf',
    },
    npcs: [
      {
        id: 'b12_sarala_npc',
        npcId: 'b12_sarala_prisoner',
        name: 'Sarala',
        title: 'Caged Shepherdess (Weretigress)',
        sprite: 'elf',
      },
    ],
    notes: [
      'Dried Blood Trail (Area 23): "Sergreb the Ogre wedges the barracks door and unleashes his trained Owl Bear from the flank!"',
      'Throne Room Decree (Area 32): "Ilyana wields Elendorath, Sovereign Blade of Chaos—her court of liveried zombies and Bernal’s dark wards guard the royal hoard."',
    ],
    rows: [
      '####################################',
      '#.<..N...#...X..B..#..4..4..S.5.X..#',
      '#........+......C..+..4..C..#.?.*..#',
      '#...B....#...3..3..#........#.T....#',
      '####+#########+#########+######+####',
      '#...O....#.........#...6..6.#..6..7#',
      '#........+...F..B..+...6..X.+..B..X#',
      '#...C....#.........#...6..7.#..N..*#',
      '####+#########+#########+######L####',
      '#...6..6.#...K..C..#...C..*..#..K..#',
      '#...C....+.........+.........+..C..#',
      '#........#.........#.........#.....#',
      '####################################',
    ],
  },

  // =========================================================================
  // B10: NIGHT'S DARK TERROR — FLOOR 1: SIEGE OF SUKISKYN & WOLFSKULL LAIR
  // =========================================================================
  b10_sukiskyn_wolfskull_f1: {
    id: 'b10_sukiskyn_wolfskull_f1',
    name: 'Sukiskyn Siege & Wolfskull Lair (B10 Part 1)',
    defaultBossId: 'b10_gnhass',
    extraBossIds: ['b10_kloss'],
    defaultRelicId: 'b10_gnhass_axe_1',
    extraRelicIds: ['b10_kloss_shield_2'],
    customMonsters: {
      '3': 'wolf',
      '4': 'stirge',
      '5': 'thoul',
      '6': 'hobgoblin',
    },
    npcs: [
      {
        id: 'b10_babushka_npc',
        npcId: 'b10_babushka_prisoner',
        name: 'Babushka',
        title: 'Rescued Sukiskyn Elder',
        sprite: 'cleric',
      },
    ],
    notes: [
      'Sukiskyn Main Hall (Area 4): "The geometric Hutaakan Tapestry hangs scorched by goblin torches—only a Silver Needle & Golden Thread can weave its glowing map!"',
      'Pyotr’s Secret Hearth (Area 8): "Mind the spring poison dart on Pyotr’s strongbox—the Red-Blades and Wolfskulls are after our tapestry!"',
      'Wolfskull Lair (W16): "Old Babushka whispers that Iron Ring slavers dragged Stephan upriver to the cursed canyon ruins of Xitaqa!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..g..a...#..3..3..#..?...#',
      '#....B...+..g..X...+..g..g..+..N.g.#',
      '#..P.K...#..*..O...#..u..u..#..C...#',
      '####+#########+######u..uu#####+####',
      '#..N.C...#..4..4...#..g..g..#..5..5#',
      '#........+.........+..X..*..+..5.K.#',
      '#..F.....#..B..C...#..3..3..#..T..>#',
      '####+#########+#########+######+####',
      '#..6..6..#..g..a...#..3..4..#..C...#',
      '#..C..B..+..g..g...+..C..O..+......#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // B10: NIGHT'S DARK TERROR — FLOOR 2: RUINS OF XITAQA & GOLTHAR'S TOWER
  // =========================================================================
  b10_xitaqa_golthar_f2: {
    id: 'b10_xitaqa_golthar_f2',
    name: 'Ruins of Xitaqa & Golthar’s Tower (B10 Part 2)',
    defaultBossId: 'b10_plak',
    extraBossIds: ['b10_vlack', 'b10_golthar'],
    defaultRelicId: 'b10_plak_silmar_2',
    extraRelicIds: ['b10_vlack_chain_2', 'b10_golthar_ring_2', 'b10_silver_needle'],
    customMonsters: {
      '3': 'gelatinous_cube',
      '4': 'minotaur',
      '5': 'living_statue',
      '6': 'hobgoblin',
      '7': 'wolf',
    },
    npcs: [
      {
        id: 'b10_stephan_npc',
        npcId: 'b10_stephan_prisoner',
        name: 'Stephan of Sukiskyn',
        title: 'Bound Brother of Pyotr',
        sprite: 'fighter',
      },
    ],
    notes: [
      'Yellow-Fang Canyon (X2): "King Plak bets silver on cockroach races while gripping Silmar, an ancient glowing Elven blade!"',
      'Invisible Maze (X10): "Glass walls shimmer inside an invisibility ward—a horned Minotaur stalks the corridors guarding bound Stephan!"',
      'Golthar’s Art Gallery (X11–X12): "Pink jade living statues flank the secret spy-corridor; behind the iron lock lies Golthar and the Silver Needle!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..g..X..*#..3..C..#..p..p#',
      '#..g..a..+..g..B...+.6...6..+..K...#',
      '#........#..C......#........#..F...#',
      '####+#########+#########+######+####',
      '#..6..7..#..N..4...#..5..5..S..X.B.#',
      '#..X..*..+.....?...+..N..C..+..*.*.#',
      '#..C..B..#..C..B...#..P..A..#..K..>#',
      '####+#########+#########+######L####',
      '#..6..6..#..p..3...#..5..B..#..C...#',
      '#..O..K..+.........+........+......#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // B10: NIGHT'S DARK TERROR — FLOOR 3: FOAMFIRE FALLS & LOST VALLEY OF HUTAAKA
  // =========================================================================
  b10_lost_valley_f3: {
    id: 'b10_lost_valley_f3',
    name: 'Foamfire Pass & Lost Valley of Hutaaka (B10 Part 3)',
    defaultBossId: 'b10_kforedz',
    extraBossIds: ['b10_guri_ben_kaal'],
    defaultRelicId: 'b10_night_mace_undead',
    customMonsters: {
      '3': 'gnoll',
      '4': 'living_statue',
      '5': 'lizard_man',
      '6': 'berserker',
      '7': 'spitting_cobra',
    },
    notes: [
      'Tower on the Bridge (V1): "Steel and Rock Living Statues guard the secret canyon behind Foamfire Falls—the Silver Needle makes them bow!"',
      'Divided Valley (H1–H2): "Jackal-headed Hutaakans of Byxata war against the freed Traldar of Ronkan while the undead stir beneath the Temple of Pflarr!"',
      'Vault of the Elders (H3): "A dread fear-ghoul guards the ancient lore and the Undead-Bane Mace of the Circle of Night."',
    ],
    rows: [
      '####################################',
      '#.<..N...#..4..u..4#..s..h..#..6..6#',
      '#..3..3..+..u.....u+..X..C..+..X..B#',
      '#..C..B..#..4..u..4#..s..B..#..6..K#',
      '####+#########+#########+######+####',
      '#..3..3..#..N..5..5#..h..h..#..7..7#',
      '#........+..5..B..5+..N..*..+..C..F#',
      '#..O..C..#..C......#..K..P..#.....>#',
      '####+#########+#########+######+####',
      '#..4..4..#..5..5...#..6..6..#..s..s#',
      '#..K.....+..B..C...+..O..C..+..B...#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // B10: NIGHT'S DARK TERROR — FLOOR 4: TEMPLE OF PFLARR & CATACOMBS OF KARTOEBA
  // =========================================================================
  b10_temple_pflarr_f4: {
    id: 'b10_temple_pflarr_f4',
    name: 'Temple of Pflarr & Catacombs of Kartoeba (B10 Finale)',
    defaultBossId: 'b10_high_priestess',
    extraBossIds: ['b10_kartoeba'],
    defaultRelicId: 'b10_golden_bowl',
    extraRelicIds: ['b10_priestess_plate_2', 'b10_scarab_protection'],
    customMonsters: {
      '3': 'living_statue',
      '4': 'gray_ooze',
      '5': 'mummy',
      '6': 'wight',
      '7': 'ochre_jelly',
      '8': 'carrion_crawler',
    },
    notes: [
      'Main Temple of Pflarr (H5b): "A thirty-foot jackal statue towers over a pit of blue gas flames! Only Kartoeba’s silver-bar key opens the Imperial Treasury."',
      'Secret Passage (H5d): "The Undead High Priestess clutches the Golden Altar Bowl of Pflarr in tarnished Plate Mail +2!"',
      'Catacombs of Kartoeba (H6b): "Slime-slick tunnels lead straight to the Thing in the Pit—slay Kartoeba and take the secret ladder into the Imperial Vault!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..3..u..3#..h..h..S..X.*.#',
      '#..s..s..+..u.....u+..P..B..#..N.*.#',
      '#..B..C..#..4..u..4#..6..C..#..K...#',
      '####+#########+#########+######+####',
      '#..6..5..#..7..7...#..8..C..#..C.*.#',
      '#..C..B..S..7..O...+..N..X..S..K.C.#',
      '#..P..K..#..4..B...#..T..B..#..F.K.#',
      '####+#########+#########+######L####',
      '#..s..s..#..h..6...#..4..8..#..C...#',
      '#..B..C..+..C..K...+..7..B..+..K...#',
      '#........#.........#........#......#',
      '####################################',
    ],
  },
};
