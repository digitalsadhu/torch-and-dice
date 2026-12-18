import type { FloorBlueprint } from '../blueprints';

/**
 * Handcrafted ASCII Floor Blueprints for Classic TSR Modules:
 * - N1: Against the Cult of the Reptile God (3 floors)
 * - X2: Castle Amber / Château d'Amberville (4 floors)
 * - I1: Dwellers of the Forbidden City (4 floors)
 *
 * Conventions:
 * - Every row is strictly 36 columns wide.
 * - Uses only safe customMonster keys ('3'..'9', '0') — never reserved tile/hazard glyphs ('1','2','u','x','=').
 * - Water/marsh/river features use passable 'u' (shallow water) with '.' walkways so every room is reachable.
 */
export const N1_X2_I1_BLUEPRINTS: Record<string, FloorBlueprint> = {
  // =========================================================================
  // N1: AGAINST THE CULT OF THE REPTILE GOD — FLOOR 1: ORLANE CULT HQs
  // =========================================================================
  n1_orlane_cult_f1: {
    id: 'n1_orlane_cult_f1',
    name: 'Infiltrated Orlane — Golden Grain & Temple of Merikka (N1)',
    defaultBossId: 'n1_snigrot',
    extraBossIds: ['n1_derek_desleigh', 'n1_misha_devi', 'n1_abramo'],
    defaultRelicId: 'n1_allard_spear_1',
    extraRelicIds: ['n1_abramo_chain_2', 'n1_brooch_shielding'],
    customMonsters: {
      '3': 'bandit',
      '4': 'spitting_cobra',
      '5': 'wolf',
      '6': 'troglodyte',
      '7': 'shrieker',
      '8': 'ogre',
    },
    npcs: [
      {
        id: 'n1_ramne_npc',
        npcId: 'n1_ramne_hermit',
        name: 'Ramne & Whiskers',
        title: 'Eccentric Hermit Wizard of Orlane',
        sprite: 'magic-user',
      },
      {
        id: 'n1_cirilli_npc',
        npcId: 'n1_cirilli_prisoner',
        name: 'Cirilli Finla',
        title: 'Caged Orlane Villager',
        sprite: 'halfling',
      },
    ],
    notes: [
      'Golden Grain Cellar (N1): "Refuse Bertram’s drugged ale! Pull the cellar torch-socket to find the secret kidnapping tunnels and the ivory Naga statue."',
      'Temple of Merikka (Rooms 10–18): "Pressing right palm to forehead pacifies the temple skeletons—behind Abramo’s secret desk switch lies caged Cirilli Finla!"',
      'Temple Cellar Map (Rooms 20–22): "A starved Ogre and four Troglodytes guard a mud-stained swamp map pinning the Reptile God’s Sunken Lair 5 leagues east of Orlane—past the Dim Forest and deep inside the Rushmoors swamp (20,7)!"',
    ],
    rows: [
      '####################################',
      '#.<..N..?#..3..X...#..4..C..#..h..h#',
      '#....B...+..3..B...S..4..P..+..h..*#',
      '#........#..C..A...#..K.....#..C...#',
      '####+#########+#########+######+####',
      '#..5..5..#..X..3...#..s..s..#..X..B#',
      '#..C..B..+..P..K...+..s..N..+..r..r#',
      '#........#..C......#..g..g..#..C...#',
      '####+#########+#########+######+####',
      '#..8..C..#..7..6..6#..r..X..S..?.. #'.replace(' #', '.#'),
      '#..N..B..+..6..6..*+..B..*..#..K..F#',
      '#........#..K......#..C.....#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // N1: AGAINST THE CULT OF THE REPTILE GOD — FLOOR 2: RUSHMOORS DIKE
  // =========================================================================
  n1_rushmoors_dike_f2: {
    id: 'n1_rushmoors_dike_f2',
    name: 'Rushmoors Dike & Upper Lair (N1 Dungeon Level 1)',
    defaultBossId: 'n1_jarvis_inigar',
    extraBossIds: ['n1_rushmoor_harpy'],
    defaultRelicId: 'n1_scaly_slayer_1',
    extraRelicIds: ['n1_necklace_adaptation'],
    customMonsters: {
      '3': 'bandit',
      '4': 'lizard_man',
      '5': 'green_slime',
      '6': 'troglodyte',
      '7': 'giant_rat',
      '8': 'spitting_cobra',
    },
    notes: [
      'Muddy Entry Stairs (Room 1): "Sixty feet of slick swamp clay! Flooded frog chambers hide a diggable earth-plug leading to brass treasure chests."',
      'Lieutenants’ Quarters (Room 14): "Speak EXPLICITICA to disarm the paralyzing glyph! Benn Griff carries a blade forged to slay scaly creatures!"',
      'Arched Mud Chamber (Room 17): "Beware the siren Harpy above the sucking bog—her clutch holds a platinum Necklace of Adaptation!"',
    ],
    rows: [
      '####################################',
      '#.<..N.T.#..4..u..4S..C..K..#..5..u#',
      '#..3..3..+..u..u..u#..B..C..+..u..3#',
      '#..3..B..#..4..u...#........#..3..C#',
      '####+#########+#########+######+####',
      '#..3..3..#..3..X..3#..4..u..#..u..X#',
      '#..C..O..+..N..*..K+..u..4..+..N..*#',
      '#..T.....#..P..B...#..u..C..#..u..K#',
      '####+#########+#########+######+####',
      '#..7..7..#..8..u..8#..6..6..#..6..6#',
      '#..7..C..+..u..F..u+..6..B..L..6..>#',
      '#........#..C......#..K.....#..C...#',
      '####################################',
    ],
  },

  // =========================================================================
  // N1: AGAINST THE CULT OF THE REPTILE GOD — FLOOR 3: EXPLICTICA'S LAIR
  // =========================================================================
  n1_lair_explictica_f3: {
    id: 'n1_lair_explictica_f3',
    name: 'Sunken Lair of Explictica Defilus (N1 Finale)',
    defaultBossId: 'n1_garath_primo',
    extraBossIds: ['n1_explictica_defilus'],
    defaultRelicId: 'n1_ring_free_action',
    customMonsters: {
      '3': 'giant_centipede',
      '4': 'zombie',
      '5': 'wight',
      '6': 'troglodyte',
      '7': 'spitting_cobra',
      '8': 'lizard_man',
    },
    npcs: [
      {
        id: 'n1_captives_npc',
        npcId: 'n1_orlane_captives',
        name: 'Orlane Captives',
        title: 'Prisoners in the Cells of the Doomed',
        sprite: 'fighter',
      },
    ],
    notes: [
      'Altar of Evil (Room 27): "Rotate the stone naga statue’s head! The north wall drops open toward Explictica’s flooded throne cavern!"',
      'Cells of the Doomed (Room 25): "Un-charmed villagers huddle behind iron bars—free them before Garath Primo feeds them to the reptiles!"',
      'Throne of the Reptile God (Room 37): "Ghostly green light shimmers across the black pool—Explictica Defilus awaits on her skull dais! Slay her to free all Orlane!"',
    ],
    rows: [
      '####################################',
      '#.<..u...#..p..p...S..C..P..#..h..h#',
      '#..u..u..+..B..C...#..u..K..+..B..C#',
      '#..u.....#.........#..u.....#......#',
      '####+#########+#########+######+####',
      '#..?...N.#..4..4...#..5..X..S..u..u#',
      '#..C..F..+..4..4...+..r..N..#..u..X#',
      '#........#..4..B...#..B..C..#..N..*#',
      '####+#########+#########+######u####',
      '#..3..3..#..6..6..7#..8..8..#..u..K#',
      '#..3..C..+..6..6..B+..8..O..+..K..C#',
      '#..T.....#..C..K...#..C.....#..C...#',
      '####################################',
    ],
  },

  // =========================================================================
  // X2: CASTLE AMBER — FLOOR 1: CHÂTEAU WEST WING & INDOOR FOREST
  // =========================================================================
  x2_chateau_west_f1: {
    id: 'x2_chateau_west_f1',
    name: 'Château d’Amberville — West Wing & Indoor Forest (X2)',
    defaultBossId: 'x2_john_louis',
    extraBossIds: ['x2_richard_amber', 'x2_andrew_david'],
    defaultRelicId: 'x2_richard_sword_3',
    extraRelicIds: ['x2_amber_plate_2'],
    customMonsters: {
      '3': 'black_panther',
      '4': 'ochre_jelly',
      '5': 'gray_ooze',
      '6': 'troll',
      '7': 'archer_bush',
      '8': 'vampire_rose',
      '9': 'wolf',
    },
    notes: [
      'Mist-Bound Foyer (Area 1): "Choking Gray Mist seals the château doors! Recover the Silver Keys and pass the Gate into Averoigne to break Prince Stephen’s curse!"',
      'Ghostly Banquet Hall (Area 4): "Twenty-four spectral guests feast upon magical amber wine and deadly spiced courses—while the Hall of Mirrors snuffs all flame!"',
      'Glass-Domed Indoor Forest (Areas 13–22): "Sunlight pours through leaded glass onto Killer Trees, a Troll’s bridge, Vampire Roses, and Andrew David Amber’s Wild Hunt!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..X..B...#..3..3..#..x..x#',
      '#..B.....+..C..K...+..3..k..+..N..F#',
      '#........#.........#..C.....#..x..x#',
      '####+#########+#########+######+####',
      '#..4..5..#..X..*...#..7..7..#..6..u#',
      '#..C..K..+..B..*...+..N..C..+..u..u#',
      '#..O.....#..C......#..7..B..#..K..C#',
      '####+#########+#########+######+####',
      '#..8..8..#..9..X..9#..5..u..#..3..3#',
      '#..8..C..+..9..B..K+..u..k..+..C..>#',
      '#..P.....#..C......#..u..C..#..B...#',
      '####################################',
    ],
  },

  // =========================================================================
  // X2: CASTLE AMBER — FLOOR 2: CHAPEL, EAST WING & AMBERVILLE DUNGEONS
  // =========================================================================
  x2_chapel_dungeons_f2: {
    id: 'x2_chapel_dungeons_f2',
    name: 'Chapel, East Wing & Dungeons of Amberville (X2)',
    defaultBossId: 'x2_simon_amber',
    extraBossIds: ['x2_princess_catherine', 'x2_brain_collector', 'x2_amber_golem'],
    defaultRelicId: 'x2_displacer_cloak',
    extraRelicIds: ['x2_spear_amber_3'],
    customMonsters: {
      '3': 'living_statue',
      '4': 'bone_golem',
      '5': 'white_ape',
      '6': 'wolf',
      '7': 'shadow',
      '8': 'thoul',
    },
    npcs: [
      {
        id: 'x2_madeline_npc',
        npcId: 'x2_madeline_amber',
        name: 'Madeline Amber',
        title: 'Entombed Sister of Charles',
        sprite: 'fighter',
      },
      {
        id: 'x2_claude_npc',
        npcId: 'x2_claude_amber',
        name: 'Claude Amber',
        title: 'Dog-Headed Scholar of House Amber',
        sprite: 'cleric',
      },
    ],
    notes: [
      'Main Chapel (Areas 24–27): "Animated marble statues watch the aisle! Free Madeline Amber from her living tomb and best the Bone Golem for Silver Key #3."',
      'East Wing Library (Area 36): "Claude Amber holds Scroll #3—telling how the Sword of Sylaire, Viper Mirror, Ring of Eibon, and Time Potion summon Stephen’s Tomb!"',
      'Gate of the Silver Keys (Area 57): "Beyond the Brain Collector and Acid Pit stands the towering Amber Golem guarding the Mist Gate to Averoigne!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..3..3...#..s..4..#..X..B#',
      '#..3..B..+..?...C..+..s..k..+..r..K#',
      '#........#.........#..C.....#..C...#',
      '####+#########+#########+######+####',
      '#..X..C..#..5..5...#..?...N.#..6..6#',
      '#..7..B..+..5..K...+..B..F..+..*..C#',
      '#..K.....#..C......#........#..6..B#',
      '####+#########+#########+######+####',
      '#..w..b..#..X..8...#..%..k..#..N..X#',
      '#..b..w..+..8..K...+..%..*..L..B..>#',
      '#..P..C..#..C..B...#..%..C..#..K...#',
      '####################################',
    ],
  },

  // =========================================================================
  // X2: CASTLE AMBER — FLOOR 3: PROVINCE OF AVEROIGNE (FOUR RELIC TRIALS)
  // =========================================================================
  x2_averoigne_f3: {
    id: 'x2_averoigne_f3',
    name: 'Province of Averoigne — Four Relic Trials (X2)',
    defaultBossId: 'x2_malachie',
    extraBossIds: ['x2_colossus_ylourgne', 'x2_beast_averoigne', 'x2_bishop_azedarc'],
    defaultRelicId: 'x2_sword_sylaire_3',
    extraRelicIds: ['x2_viper_mirror', 'x2_ring_eibon'],
    customMonsters: {
      '3': 'werewolf',
      '4': 'wolf',
      '5': 'shadow',
      '6': 'gargoyle',
      '7': 'zombie',
      '8': 'bandit',
    },
    npcs: [
      {
        id: 'x2_gaspard_npc',
        npcId: 'x2_gaspard_du_nord',
        name: 'Gaspard du Nord',
        title: 'Alchemist of Vyones (Bonne Jouissance)',
        sprite: 'magic-user',
      },
    ],
    notes: [
      'Inn of Bonne Jouissance: "Four trials across haunted Averoigne: Tower of Sylaire (Sword), Siege of Vyones (Viper Mirror), Périgon Abbey (Ring of Eibon), and Ximes (Time Potion)!"',
      'Siege of Vyones (Area 59): "Hurl Gaspard’s black-powder casks to stagger Nathaire’s towering Colossus of Ylourgne and claim the Viper-Circled Mirror!"',
      'Périgon Bell-Tower (Area 60): "A crimson comet mutated Abbot Théophile into the Beast of Averoigne—slay it to recover the Ring of Eibon and summon Stephen’s Tomb!"',
    ],
    rows: [
      '####################################',
      '#.<..N..?#..3..4...#..3..X..#..5..5#',
      '#..B..F..+..4..4...+..4..*..+..O..X#',
      '#..C.....#..C......#..K..B..#..N..*#',
      '####+#########+#########+######+####',
      '#..7..7..#..6..6...#..5..X..#..8..8#',
      '#..7..C..+..6..B...+..N..*..+..8..X#',
      '#..O..B..#..K......#..K..B..#..C..K#',
      '####+#########+#########+######+####',
      '#..5..7..#..3..3...#..6..5..#..x..x#',
      '#..C..B..+..C..K...+..B..C..L..x..>#',
      '#........#.........#........#..x...#',
      '####################################',
    ],
  },

  // =========================================================================
  // X2: CASTLE AMBER — FLOOR 4: THE TOMB OF STEPHEN AMBER
  // =========================================================================
  x2_tomb_stephen_f4: {
    id: 'x2_tomb_stephen_f4',
    name: 'The Tomb of Stephen Amber (X2 Elemental Gauntlet)',
    defaultBossId: 'x2_blue_dragon',
    extraBossIds: ['x2_stone_giant', 'x2_five_headed_hydra'],
    defaultRelicId: 'x2_stephen_ring',
    customMonsters: {
      '3': 'lava_lizard',
      '4': 'winged_warrior',
      '5': 'mountain_lion',
      '6': 'living_statue',
      '7': 'water_weird',
    },
    npcs: [
      {
        id: 'x2_stephen_npc',
        npcId: 'x2_stephen_amber',
        name: 'Prince Stephen Amber',
        title: 'Freed Sovereign of House D’Amberville',
        sprite: 'magic-user',
      },
    ],
    notes: [
      'Outer Vault (Area 62): "A sleeping Blue Dragon coils atop 86,000 silver pieces—beyond lie the Elemental Trials of Fire, Air, Earth, and Water!"',
      'Elemental Gauntlet (Areas 63–68): "Pass Flame Salamander, Cloud-Bridge Wyvern, Stone Giant, Manticore, Mud Golem, and Saltwater Pit to reach the Crypt!"',
      'Crypt of Stephen Amber (Areas 69–70): "Slay the Five-Headed Hydra and burn the assassination tapestry beside Prince Stephen’s mahogany casket to break the curse forever!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..X..B...#..3..3..#..4..4#',
      '#..x..x..+..K..C...+..3..O..+..x..x#',
      '#..F.....#..C......#..B..C..#..4..K#',
      '####+#########+#########+######+####',
      '#..X..B..#..5..5...#..6..6..#..7..u#',
      '#..C..K..+..5..N...+..6..T..+..u..7#',
      '#........#..C..B...#..C.....#..u..K#',
      '####+#########+#########+######+####',
      '#..x..x..#..X..B...#..x..x..#..?..*#',
      '#..B..C..+..x..x...L..x..N..+..K..C#',
      '#........#..K......#..B.....#..C...#',
      '####################################',
    ],
  },

  // =========================================================================
  // I1: DWELLERS OF THE FORBIDDEN CITY — FLOOR 1: MOUNTAIN APPROACHES & GATES
  // =========================================================================
  i1_jungle_gates_f1: {
    id: 'i1_jungle_gates_f1',
    name: 'Forbidden City Approaches & Subterranean Gates (I1)',
    defaultBossId: 'i1_aboleth',
    defaultRelicId: 'i1_reptile_slayer_1',
    customMonsters: {
      '3': 'zombie',
      '4': 'archer_bush',
      '5': 'lizard_man',
      '6': 'goblin_archer',
      '7': 'carrion_crawler',
      '8': 'spitting_cobra',
    },
    npcs: [
      {
        id: 'i1_xorn_npc',
        npcId: 'i1_xorn_trader',
        name: 'Shrewd Xorn',
        title: 'Gold-Hungry Fissure Guardian (Area C6)',
        sprite: 'rock_man',
      },
    ],
    notes: [
      'Yellow Musk Cave (Area C4): "Armored Yellow Musk Zombies herd intruders toward a pollen-drifting Creeper—their fallen captain clutches a Serpent-Bane blade!"',
      'Aboleth Underground River & Waterfall of Fire (C1–C2): "Watch for illusory ledges over the Aboleth’s stream and Bullywugs pouring flaming oil behind the falls!"',
      'Main Gate Ambush (Area C3): "Heavy grillwork hides a weighted stake-trap and Tasloi javelin shutters—search the false web wall for the secret bypass!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..3..4..3#..u..u..#..5..u#',
      '#........+..3..*..B+..u..X..+..O..5#',
      '#..F.....#..C......#..u..K..#..u..C#',
      '####+#########+#########+######+####',
      '#..6..T..#..6..6...S..?...N.#..7..C#',
      '#..6..a..+..a..B...#..C..K..+..7..B#',
      '#..C..P..#..K......#........#..p..p#',
      '####+#########+#########+######+####',
      '#..8..u..#..p..p...#..5..5..#..6..6#',
      '#..u..8..+..B..C...+..N..B..+..C..>#',
      '#..u..K..#.........#..C.....#......#',
      '####################################',
    ],
  },

  // =========================================================================
  // I1: DWELLERS OF THE FORBIDDEN CITY — FLOOR 2: RUINED CITY DISTRICTS
  // =========================================================================
  i1_ruined_city_f2: {
    id: 'i1_ruined_city_f2',
    name: 'Forbidden City — Tasloi, Bugbears & Mongrelmen (I1)',
    defaultBossId: 'i1_tasloi_chief',
    extraBossIds: ['i1_bugbear_boss'],
    defaultRelicId: 'i1_sword_wounding',
    extraRelicIds: ['i1_ring_regeneration'],
    customMonsters: {
      '3': 'bugbear',
      '4': 'white_ape',
      '5': 'fire_beetle',
      '6': 'goblin_archer',
      '7': 'kobold',
    },
    npcs: [
      {
        id: 'i1_shruzgrap_npc',
        npcId: 'i1_shruzgrap',
        name: 'Shruzgrap',
        title: 'Scheming Bugbear Rebel (Area I4)',
        sprite: 'bugbear',
      },
      {
        id: 'i1_aratheas_npc',
        npcId: 'i1_aratheas_elf',
        name: 'Aratheas',
        title: 'Stranded Elven Mage (Area J4)',
        sprite: 'elf',
      },
    ],
    notes: [
      'Lair of the Treemen (Area G): "Three-tier camouflaged tree platforms bristle with Tasloi scouts, trained Giant Spiders, and the Drum of the Wasp-Riders!"',
      'Bugbear Brigands (Area I): "Shruzgrap plots to overthrow The Boss, who wields an intelligent Sword of Wounding in the ruined raider hall!"',
      'Mongrelmen Enclave (Area J): "Behind paralyzing-dart rubble hides stranded elf wizard Aratheas and a moss-covered cache holding a Ring of Vitality!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..g..6..g#..p..p..#..g..X#',
      '#..g..a..+..6..B...+..B..C..+..6..K#',
      '#..C.....#.........#........#..C...#',
      '####+#########+#########+######+####',
      '#..3..?..#..3..3...#..3..X..#..4..4#',
      '#..N..B..+..3..O...+..3..*..+..C..B#',
      '#..C.....#..K......#..K..C..#..5..5#',
      '####+#########+#########+######+####',
      '#..P..7..#..7..?...#..7..7..#..3..6#',
      '#..7..N..S..*..F...+..C..B..+..B..>#',
      '#..C.....#..K......#........#..C...#',
      '####################################',
    ],
  },

  // =========================================================================
  // I1: DWELLERS OF THE FORBIDDEN CITY — FLOOR 3: BULLYWUG STOCKADE & PAN LUNG LAKE
  // =========================================================================
  i1_bullywug_lake_f3: {
    id: 'i1_bullywug_lake_f3',
    name: 'Marsh, Bullywug Stockade & Pan Lung Lake (I1)',
    defaultBossId: 'i1_king_groak',
    extraBossIds: ['i1_pan_lung'],
    defaultRelicId: 'i1_groak_spear_2',
    extraRelicIds: ['i1_trident_3'],
    customMonsters: {
      '3': 'lizard_man',
      '4': 'stirge',
      '5': 'ochre_jelly',
      '6': 'archer_bush',
      '7': 'spitting_cobra',
    },
    notes: [
      'Swamp Market (Area M): "Shambling marsh horrors lurk among sunken market stalls—step lightly through the black fen!"',
      'Bullywug Stockade (Area K): "Mud-hidden pungi stake pits ring King Groak’s bamboo hall; his marsh warriors worship the Pan Lung dragon in the black lake!"',
      'Lake of the Bullywug God (Area L): "A crocodile-haunted black lagoon shelters the Pan Lung marsh dragon—guarding a sunken hoard and Trident +3!"',
    ],
    rows: [
      '####################################',
      '#.<..u...#..6..u..6#..3..3..#..3..T#',
      '#..u..N..+..u..B..u+..3..C..+..T..3#',
      '#..u..C..#..6..u...#..B.....#..K...#',
      '####+#########+#########+######+####',
      '#..3..3..#..3..X..3#..4..u..#..5..5#',
      '#..B..O..+..N..*..K+..u..4..+..C..B#',
      '#..T..C..#..C......#..u..F..#..K...#',
      '####+#########+#########+######+####',
      '#..7..u..#..u..3..u#..u..X..#..u..*#',
      '#..u..7..+..3..u..3+..N..u..+..K..>#',
      '#..C..u..#..u..C..u#..u..C..#..C...#',
      '####################################',
    ],
  },

  // =========================================================================
  // I1: DWELLERS OF THE FORBIDDEN CITY — FLOOR 4: COURT OF HORAN & YUAN-TI SANCTUM
  // =========================================================================
  i1_yuan_ti_sanctum_f4: {
    id: 'i1_yuan_ti_sanctum_f4',
    name: 'Court of Horan & Yuan-Ti Serpent Sanctum (I1 Finale)',
    defaultBossId: 'i1_kwairno',
    extraBossIds: ['i1_horan', 'i1_yuan_ti_matriarch'],
    defaultRelicId: 'i1_god_egg',
    extraRelicIds: ['i1_dagger_venom', 'i1_jewel_flawlessness'],
    customMonsters: {
      '3': 'black_panther',
      '4': 'white_ape',
      '5': 'lizard_man',
      '6': 'spitting_cobra',
      '7': 'bugbear',
      '8': 'troglodyte',
    },
    npcs: [
      {
        id: 'i1_zura_npc',
        npcId: 'i1_zura_prisoner',
        name: 'Zura',
        title: 'Abducted Chief’s Son (Hall of the Serpent God)',
        sprite: 'fighter',
      },
    ],
    notes: [
      'Court of Horan (Areas H2–H10): "Trained leopards, carnivorous apes, and the Lily Pond holding the stolen Pan Lung God-Egg guard Archmage Horan’s estate!"',
      'Yuan-Ti Sanctum (Areas A2–A8): "Crocodile sacrifice pools, reverse-gravity meditation vaults, and chained lizards guard the bridge to the Amphitheatre!"',
      'Amphitheatre & Hall of the Serpent God (A9–A10): "Slay the Yuan-Ti Abomination Matriarch and cut Zura free before the Giant Constrictors claim him!"',
    ],
    rows: [
      '####################################',
      '#.<..N...#..3..3...#..4..4..#..u..*#',
      '#..B.....+..3..C...+..B..K..+..u..u#',
      '#..F.....#.........#........#..C...#',
      '####+#########+#########+######+####',
      '#..X..C..#..7..X..7#..P..*..#..5..u#',
      '#..6..B..+..7..*..K+..A..C..+..u..5#',
      '#..C.....#..K..B...#..K.....#..N..C#',
      '####+#########+#########+######+####',
      '#..8..8..#..7..6..6#..6..X..#..6..6#',
      '#..B..O..+..8..B..K+..N..6..L..?..C#',
      '#..K.....#..C......#..K..C..#..K...#',
      '####################################',
    ],
  },
};
