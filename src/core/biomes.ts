import { BiomeId, DungeonFloor, MonsterKind, TilesetId } from '../engine/types';

export type AmbientParticleKind =
  | 'none'
  | 'dust'
  | 'leaves'
  | 'sand'
  | 'spores'
  | 'embers'
  | 'rain'
  | 'sparkle';

export interface BiomeDef {
  id: BiomeId;
  label: string;
  defaultTileset: TilesetId;
  defaultOpenSky?: boolean;
  ambientParticle: AmbientParticleKind;
  biomeRuleLabel: string;
  /** Light radius offset in underground darkness (e.g. -1 for eldritch/abyssal dread). */
  lightRadiusMod?: number;
  /** Echoing caverns amplify door/chest noise slightly (+10% wandering chance on loud actions). */
  echoNoise?: boolean;
  /** Harsh desert sun (warns of dry heat on camp/rest). */
  harshSun?: boolean;
  /** Subtle RGBA tile wash to differentiate dungeon atmospheres cleanly */
  tileTint: string;
  /** Ambient torchlight hue */
  torchTintRgb: string;
  /** Fog-of-war dim color */
  fogColor: string;
  wanderingPool: MonsterKind[];
}

export const BIOMES: Record<BiomeId, BiomeDef> = {
  crypt: {
    id: 'crypt',
    label: 'Ancient Barrow Crypt',
    defaultTileset: 'stone_crypt',
    ambientParticle: 'dust',
    biomeRuleLabel: 'Damp Stone Crypt — Chill draughts & restless tombs',
    tileTint: 'rgba(26, 44, 82, 0.08)',
    torchTintRgb: '255, 166, 66',
    fogColor: 'rgba(7, 10, 18, 0.72)',
    wanderingPool: ['goblin', 'skeleton', 'ghoul'],
  },
  cavern: {
    id: 'cavern',
    label: 'Red Ravine Caverns',
    defaultTileset: 'cavern_rock',
    ambientParticle: 'dust',
    biomeRuleLabel: 'Echoing Caverns — Loud bashes carry farther through rock',
    echoNoise: true,
    tileTint: 'rgba(138, 78, 36, 0.12)',
    torchTintRgb: '255, 148, 54',
    fogColor: 'rgba(18, 11, 8, 0.74)',
    wanderingPool: ['goblin', 'goblin_archer', 'orc', 'giant_spider'],
  },
  ruins: {
    id: 'ruins',
    label: 'Sunken Mossy Ruins',
    defaultTileset: 'stone_crypt',
    ambientParticle: 'spores',
    biomeRuleLabel: 'Sunken Ruins — Mossy masonry & stagnant crypt water',
    tileTint: 'rgba(32, 96, 68, 0.13)',
    torchTintRgb: '220, 212, 110',
    fogColor: 'rgba(7, 16, 14, 0.74)',
    wanderingPool: ['skeleton', 'ghoul', 'giant_spider', 'orc'],
  },
  pit: {
    id: 'pit',
    label: 'Misty Abyss of Palimdybis',
    defaultTileset: 'eldritch_iron',
    ambientParticle: 'spores',
    biomeRuleLabel: 'Eldritch Abyss — Oppressive mist shrinks torchlight (-1 tile)',
    lightRadiusMod: -1,
    tileTint: 'rgba(74, 42, 110, 0.14)',
    torchTintRgb: '235, 168, 255',
    fogColor: 'rgba(13, 8, 22, 0.80)',
    wanderingPool: ['cultist_gray', 'octo_mass', 'pit_person', 'toan'],
  },
  quasqueton: {
    id: 'quasqueton',
    label: 'Caverns of Quasqueton',
    defaultTileset: 'cavern_rock',
    ambientParticle: 'dust',
    biomeRuleLabel: 'Hewn Stronghold Caverns — Echoing chambers & hidden stonework',
    echoNoise: true,
    tileTint: 'rgba(32, 46, 68, 0.10)',
    torchTintRgb: '255, 182, 92',
    fogColor: 'rgba(10, 14, 22, 0.75)',
    wanderingPool: ['kobold', 'goblin', 'orc', 'giant_rat', 'giant_centipede', 'troglodyte', 'stirge'],
  },
  borderlands_wilds: {
    id: 'borderlands_wilds',
    label: 'Borderlands Fens & Forest',
    defaultTileset: 'wilderness_forest',
    defaultOpenSky: true,
    ambientParticle: 'leaves',
    biomeRuleLabel: 'Open-Sky Woodland — Daylight saves torches; Night brings peril',
    tileTint: 'rgba(24, 68, 34, 0.08)',
    torchTintRgb: '245, 210, 120',
    fogColor: 'rgba(10, 18, 12, 0.72)',
    wanderingPool: ['bandit', 'giant_spider', 'lizard_man', 'stirge', 'kobold'],
  },
  caves_of_chaos: {
    id: 'caves_of_chaos',
    label: 'The Caves of Chaos',
    defaultTileset: 'cavern_rock',
    ambientParticle: 'dust',
    biomeRuleLabel: 'Ravine Warrens — Echoing caves & rival humanoid tribes',
    echoNoise: true,
    tileTint: 'rgba(116, 56, 36, 0.12)',
    torchTintRgb: '255, 152, 66',
    fogColor: 'rgba(18, 10, 10, 0.76)',
    wanderingPool: ['kobold', 'goblin', 'orc', 'hobgoblin', 'gnoll', 'bugbear', 'stirge', 'zombie'],
  },
  silver_palace: {
    id: 'silver_palace',
    label: 'Palace of the Silver Princess',
    defaultTileset: 'marble_palace',
    ambientParticle: 'sparkle',
    biomeRuleLabel: 'Ruby-Cursed Marble Palace — Gleaming halls & royal wards',
    tileTint: 'rgba(148, 52, 82, 0.11)',
    torchTintRgb: '255, 198, 212',
    fogColor: 'rgba(22, 9, 18, 0.74)',
    wanderingPool: ['orc', 'giant_rat', 'stirge', 'cave_locust', 'troglodyte', 'zombie', 'spitting_cobra'],
  },
  lost_city: {
    id: 'lost_city',
    label: 'The Lost City of Cynidicea',
    defaultTileset: 'desert_sandstone',
    ambientParticle: 'sand',
    biomeRuleLabel: 'Buried Desert Pyramid — Drifting sands & lotus haze',
    harshSun: true,
    tileTint: 'rgba(156, 114, 46, 0.11)',
    torchTintRgb: '255, 194, 88',
    fogColor: 'rgba(20, 14, 7, 0.76)',
    wanderingPool: ['giant_centipede', 'cave_locust', 'hobgoblin', 'spitting_cobra', 'bandit', 'thoul', 'goblin'],
  },
  horror_hill: {
    id: 'horror_hill',
    label: 'The Steaming Hill & Red Dragon Caverns',
    defaultTileset: 'cavern_rock',
    ambientParticle: 'embers',
    biomeRuleLabel: 'Volcanic Caverns — Rising steam & drifting cinders',
    echoNoise: true,
    tileTint: 'rgba(72, 64, 54, 0.10)',
    torchTintRgb: '255, 168, 92',
    fogColor: 'rgba(14, 18, 16, 0.76)',
    wanderingPool: ['hobgoblin', 'goblin', 'steam_weevil', 'piranha_bird', 'giant_rat', 'stirge', 'berserker'],
  },
  city_streets: {
    id: 'city_streets',
    label: 'Specularum Streets, Cellars & Veiled Chambers',
    defaultTileset: 'urban_street',
    ambientParticle: 'rain',
    biomeRuleLabel: 'Karameikan Port City — Cobblestone alleys & shadow intrigues',
    tileTint: 'rgba(42, 56, 86, 0.10)',
    torchTintRgb: '255, 198, 108',
    fogColor: 'rgba(10, 13, 24, 0.74)',
    wanderingPool: ['bandit', 'giant_rat', 'kobold', 'hobgoblin', 'zombie'],
  },
  rahasia_temple: {
    id: 'rahasia_temple',
    label: 'Temple of Gray Mountain & Elyas’ Tower',
    defaultTileset: 'marble_palace',
    ambientParticle: 'sparkle',
    biomeRuleLabel: 'Elven Sanctuary — Pale temple marble & ancient arcane wards',
    tileTint: 'rgba(38, 94, 86, 0.11)',
    torchTintRgb: '188, 224, 255',
    fogColor: 'rgba(8, 16, 20, 0.75)',
    wanderingPool: ['siswa', 'siswa_guard', 'skeleton', 'giant_rat', 'spitting_cobra', 'giant_spider', 'orc', 'black_panther'],
  },
  journey_rock: {
    id: 'journey_rock',
    label: 'Sylvanhome Trails, The Barrens & The Rock of Tuma',
    defaultTileset: 'wilderness_forest',
    defaultOpenSky: true,
    ambientParticle: 'leaves',
    biomeRuleLabel: 'Overland Expedition — Forests, Barrens Desert & Sunlit Marble Hall',
    tileTint: 'rgba(92, 68, 32, 0.08)',
    torchTintRgb: '255, 206, 118',
    fogColor: 'rgba(16, 13, 10, 0.72)',
    wanderingPool: ['goblin', 'harpy', 'chameleon_man', 'ogre', 'sand_spider', 'rock_man', 'winged_warrior'],
  },
  castle_caldwell: {
    id: 'castle_caldwell',
    label: 'Castle Caldwell, Oliver’s Hill, Enemy Outpost & Elwyn’s Iron Spire',
    defaultTileset: 'stone_crypt',
    ambientParticle: 'dust',
    biomeRuleLabel: 'Borderlands Anthology — Stone keeps, caverns & iron sanctums',
    tileTint: 'rgba(54, 62, 92, 0.10)',
    torchTintRgb: '255, 186, 98',
    fogColor: 'rgba(10, 12, 20, 0.75)',
    wanderingPool: ['goblin', 'bandit', 'kobold', 'stirge', 'wolf', 'lizard_man', 'orc', 'berserker'],
  },
  frozen_basin: {
    id: 'frozen_basin',
    label: 'Frost-Locked Brun Basin & Grandfather Mountain',
    defaultTileset: 'cavern_rock',
    ambientParticle: 'sparkle',
    biomeRuleLabel: 'Unnatural Winter — Glacial draughts, rime-crusted stone & howling wolf cults',
    echoNoise: true,
    tileTint: 'rgba(72, 138, 198, 0.15)',
    torchTintRgb: '188, 224, 255',
    fogColor: 'rgba(8, 16, 28, 0.76)',
    wanderingPool: ['wolf', 'werewolf', 'berserker', 'zombie', 'troll', 'shadow'],
  },
  faerie_twilight: {
    id: 'faerie_twilight',
    label: 'Twilight Faerie Forest & Pastel Fae Manor',
    defaultTileset: 'marble_palace',
    ambientParticle: 'sparkle',
    biomeRuleLabel: 'Eternal Faerie Twilight — Rose-mist glamour, trickster wards & gilded corridors (-1 torch)',
    lightRadiusMod: -1,
    tileTint: 'rgba(176, 88, 148, 0.15)',
    torchTintRgb: '255, 196, 232',
    fogColor: 'rgba(20, 10, 26, 0.78)',
    wanderingPool: ['troll', 'harpy', 'vampire_rose', 'bandit', 'doppelganger', 'living_statue'],
  },
};

export interface FloorEnvOverride {
  tileset?: TilesetId;
  openSky?: boolean;
  ambientParticle?: AmbientParticleKind;
  biomeRuleLabel?: string;
  lightRadiusMod?: number;
  harshSun?: boolean;
  tileTint?: string;
}

/**
 * Per-floor environment overrides so multi-biome modules shift dramatically floor-by-floor!
 * Works automatically on BOTH new floors and existing saved campaigns!
 */
export const BLUEPRINT_ENVIRONMENT: Record<string, FloorEnvOverride> = {
  // Forgotten Underkeep (4 distinct tiers!)
  underkeep_f1: { tileset: 'cavern_rock', ambientParticle: 'dust', biomeRuleLabel: 'Abandoned Mines — Rough-hewn mine shafts & timber props' },
  underkeep_f2: { tileset: 'cavern_rock', ambientParticle: 'dust', biomeRuleLabel: 'Goblin Warrens — Echoing natural caves & ambush tunnels' },
  underkeep_f3: { tileset: 'marble_palace', ambientParticle: 'sparkle', tileTint: 'rgba(34, 92, 104, 0.14)', biomeRuleLabel: 'Drowned Temple — Flooded ancient marble colonnades' },
  underkeep_f4: { tileset: 'stone_crypt', ambientParticle: 'spores', biomeRuleLabel: 'Ancient Crypt — Tomb of Malakor the Lich-Lord' },

  // B2: Borderlands Wilds & Caves of Chaos
  borderlands_wilds_f1: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'leaves', biomeRuleLabel: 'Borderlands Forest & Fens — Open-sky daylight trails' },
  caves_of_chaos_ravine: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'leaves', biomeRuleLabel: 'Open-Sky Ravine Gorge — Walk the wooded canyon to choose any cave mouth (0 torch burn in daylight!)' },
  caves_of_chaos_f4: { tileset: 'eldritch_iron', ambientParticle: 'spores', lightRadiusMod: -1, biomeRuleLabel: 'Shrine of Evil Chaos — Oppressive dark aura (-1 torch radius)' },

  // B4: Lost City of Cynidicea
  lost_city_f5: { tileset: 'eldritch_iron', ambientParticle: 'embers', tileTint: 'rgba(148, 42, 28, 0.15)', biomeRuleLabel: 'Lower Pyramid & Volcanic Eye — Blistering magma cinders' },

  // B5: Horror on the Hill
  hill_f1: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'leaves', biomeRuleLabel: 'Slopes of The Hill — Open-sky forest & steaming vents' },
  hill_f2: { tileset: 'stone_crypt', ambientParticle: 'dust', biomeRuleLabel: 'Ruined Monastery — Crumbled abbey vaults & ghouls' },
  hill_f5: { tileset: 'cavern_rock', ambientParticle: 'embers', tileTint: 'rgba(156, 48, 24, 0.16)', biomeRuleLabel: 'Red Dragon Volcanic Lair — Drifting embers & sulfur heat' },

  // B6: The Veiled Society
  b6_cellars_f1: { tileset: 'stone_crypt', openSky: false, ambientParticle: 'dust', biomeRuleLabel: 'Old Town Root Cellars — Damp stone vaults beneath Specularum' },
  b6_streets_f2: { tileset: 'urban_street', openSky: true, ambientParticle: 'rain', biomeRuleLabel: 'Specularum Streets — Open-sky cobblestones & festival mist' },
  b6_chambers_f3: { tileset: 'marble_palace', openSky: false, ambientParticle: 'sparkle', tileTint: 'rgba(72, 42, 94, 0.14)', biomeRuleLabel: 'Chambers of the Veiled Ones — Secret marble strongholds' },

  // B7: Rahasia
  b7_upper_temple_f1: { tileset: 'marble_palace', ambientParticle: 'sparkle' },
  b7_middle_temple_f2: { tileset: 'marble_palace', ambientParticle: 'sparkle' },
  b7_lower_temple_f3: { tileset: 'stone_crypt', ambientParticle: 'dust', biomeRuleLabel: 'Lower Temple Cells — Deep stone vaults & dark waters' },
  b7_elyas_tower_f4: { tileset: 'eldritch_iron', ambientParticle: 'spores', biomeRuleLabel: 'Buried Tower of Elyas — Ancient wizardry & drifting spores' },
  b7_treasury_arena_f5: { tileset: 'eldritch_iron', ambientParticle: 'sparkle', biomeRuleLabel: 'Elyas’ Treasury & Arena — Arcane teleport mazes' },
  b7_inner_sanctum_f6: { tileset: 'eldritch_iron', ambientParticle: 'spores', lightRadiusMod: -1, biomeRuleLabel: 'Inner Sanctum of the Black Opal — Arcane dread (-1 torch radius)' },

  // B8: Journey to the Rock (4 distinct environments!)
  b8_sylvanhome_f1: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'leaves', biomeRuleLabel: 'Sylvanhome Forest & Arkayz’s Manor — Open-sky woodland' },
  b8_western_trail_f2: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'leaves', biomeRuleLabel: 'Western Trail & Chameleon Caverns — Open-sky forest ridge' },
  b8_northern_trail_f3: { tileset: 'marble_palace', openSky: true, ambientParticle: 'sparkle', tileTint: 'rgba(130, 168, 210, 0.12)', biomeRuleLabel: 'Ghost City of Tuma — Sunlit doorless metal avenues' },
  b8_southern_trail_f4: { tileset: 'desert_sandstone', openSky: true, ambientParticle: 'sand', harshSun: true, tileTint: 'rgba(196, 146, 56, 0.10)', biomeRuleLabel: 'The Barrens Desert — Open-sky sun & blowing desert sands' },
  b8_the_rock_f5: { tileset: 'marble_palace', openSky: true, ambientParticle: 'sparkle', tileTint: 'rgba(255, 224, 150, 0.08)', biomeRuleLabel: 'The Hall of The Rock — Extradimensional sunlit white marble' },

  // B9: Castle Caldwell & Beyond (5 distinct anthology settings!)
  b9_castle_caldwell_f1: { tileset: 'stone_crypt', openSky: true, ambientParticle: 'dust', biomeRuleLabel: 'Castle Caldwell Ground Floor — Skylights & arrow-slits (daylit!)' },
  b9_dungeons_terror_f2: { tileset: 'cavern_rock', openSky: false, ambientParticle: 'spores', biomeRuleLabel: 'Dungeons of Terror — Pitch-dark subterranean caverns' },
  b9_princess_sylvia_f3: { tileset: 'cavern_rock', openSky: false, ambientParticle: 'dust', biomeRuleLabel: 'Oliver of Hom’s Hill Fortress — Packed-earth tunnels' },
  b9_great_escape_f4: { tileset: 'urban_street', openSky: false, ambientParticle: 'dust', biomeRuleLabel: 'Enemy Military Outpost — Timber-and-stone garrison halls' },
  b9_elwyn_sanctuary_f5: { tileset: 'eldritch_iron', openSky: false, ambientParticle: 'embers', lightRadiusMod: -1, tileTint: 'rgba(92, 34, 72, 0.14)', biomeRuleLabel: 'Elwyn’s Black Iron Fortress — Jagged iron spire (-1 torch radius)' },

  // B11: King's Festival
  b11_orc_caves_f1: { tileset: 'cavern_rock', openSky: false, ambientParticle: 'dust', biomeRuleLabel: 'Wufwolde Orc Caves — Echoing hillside warrens & underground streams' },
  b11_petrides_crypt_f2: { tileset: 'stone_crypt', openSky: false, ambientParticle: 'spores', biomeRuleLabel: 'Deeper Crypt of Petrides — Restless barrow vaults & chaotic altars' },

  // B12: Queen's Harvest
  b12_kavorquian_vault_f1: { tileset: 'stone_crypt', openSky: false, ambientParticle: 'sparkle', tileTint: 'rgba(54, 48, 96, 0.12)', biomeRuleLabel: 'Kavorquian’s Sealed Basement — Arcane wizard vault & clockwork traps' },
  b12_queens_keep_f2: { tileset: 'urban_street', openSky: true, ambientParticle: 'embers', biomeRuleLabel: 'Haradraith’s Keep Courtyard — Open-sky battlements & boiling oil vats' },
  b12_queens_dungeons_f3: { tileset: 'eldritch_iron', openSky: false, ambientParticle: 'embers', tileTint: 'rgba(116, 36, 48, 0.14)', biomeRuleLabel: 'Dungeons of Queen Ilyana — Chaotic strongholds & royal tomb vaults' },

  // B10: Night's Dark Terror
  b10_sukiskyn_wolfskull_f1: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'embers', biomeRuleLabel: 'Sukiskyn Siege & Petrified Forest — Burning timber palisades & goblin lairs' },
  b10_xitaqa_golthar_f2: { tileset: 'stone_crypt', openSky: false, ambientParticle: 'sparkle', tileTint: 'rgba(64, 52, 92, 0.12)', biomeRuleLabel: 'Ruins of Xitaqa & Golthar’s Tower — Iron Ring fortress & invisible maze' },
  b10_lost_valley_f3: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'leaves', biomeRuleLabel: 'Foamfire Pass & Lost Valley of Hutaaka — Sunlit hidden canyon & ancient ruins' },
  b10_temple_pflarr_f4: { tileset: 'eldritch_iron', openSky: false, ambientParticle: 'spores', lightRadiusMod: -1, tileTint: 'rgba(42, 72, 108, 0.16)', biomeRuleLabel: 'Temple of Pflarr & Catacombs of Kartoeba — Blue-flame pit (-1 torch radius)' },

  // N1: Against the Cult of the Reptile God
  n1_orlane_cult_f1: { tileset: 'urban_street', openSky: false, ambientParticle: 'rain', biomeRuleLabel: 'Infiltrated Orlane — Secret cellar tunnels & corrupted Temple of Merikka' },
  n1_rushmoors_dike_f2: { tileset: 'cavern_rock', openSky: false, ambientParticle: 'spores', tileTint: 'rgba(34, 86, 56, 0.15)', biomeRuleLabel: 'Rushmoors Dike — Waterlogged mud tunnels & stench-filled trog halls' },
  n1_lair_explictica_f3: { tileset: 'eldritch_iron', openSky: false, ambientParticle: 'spores', lightRadiusMod: -1, tileTint: 'rgba(28, 106, 62, 0.16)', biomeRuleLabel: 'Sunken Lair of Explictica Defilus — Ghostly green-lit naga caverns (-1 torch)' },

  // X2: Castle Amber (Château d'Amberville)
  x2_chateau_west_f1: { tileset: 'marble_palace', openSky: true, ambientParticle: 'sparkle', tileTint: 'rgba(148, 104, 42, 0.12)', biomeRuleLabel: 'Château d’Amberville & Glass-Domed Indoor Forest — Surreal amber halls' },
  x2_chapel_dungeons_f2: { tileset: 'stone_crypt', openSky: false, ambientParticle: 'spores', tileTint: 'rgba(92, 56, 112, 0.14)', biomeRuleLabel: 'Amberville Chapel & Dungeons — Mad nobility, letter squares & Mist Gate' },
  x2_averoigne_f3: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'rain', tileTint: 'rgba(58, 64, 96, 0.12)', biomeRuleLabel: 'Province of Averoigne — Haunted French forests, Sylaire & besieged Vyones' },
  x2_tomb_stephen_f4: { tileset: 'eldritch_iron', openSky: false, ambientParticle: 'sparkle', lightRadiusMod: -1, tileTint: 'rgba(156, 112, 34, 0.15)', biomeRuleLabel: 'Tomb of Stephen Amber — Elemental guardian gauntlet & cursed crypt (-1 torch)' },

  // I1: Dwellers of the Forbidden City
  i1_jungle_gates_f1: { tileset: 'cavern_rock', openSky: false, ambientParticle: 'spores', tileTint: 'rgba(36, 94, 54, 0.14)', biomeRuleLabel: 'Forbidden City Approaches — Yellow musk caves, subterranean river & cliff gates' },
  i1_ruined_city_f2: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'leaves', tileTint: 'rgba(42, 98, 46, 0.11)', biomeRuleLabel: 'Ruined Forbidden City — Sunlit overgrown canopy, bugbear halls & mongrel ruins' },
  i1_bullywug_lake_f3: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'rain', tileTint: 'rgba(24, 82, 74, 0.14)', biomeRuleLabel: 'Bullywug Stockade & Pan Lung Lake — Open-sky black marsh & dragon lagoon' },
  i1_yuan_ti_sanctum_f4: { tileset: 'eldritch_iron', openSky: false, ambientParticle: 'spores', lightRadiusMod: -1, tileTint: 'rgba(38, 108, 48, 0.16)', biomeRuleLabel: 'Court of Horan & Yuan-Ti Serpent Sanctum — Venomous inner ziggurat (-1 torch)' },

  // Winter and the Wolf Princess — Site A: Frozen Basin & Grandfather Mountain
  wwp_frozen_valley_f1: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'sparkle', tileTint: 'rgba(84, 152, 214, 0.16)', biomeRuleLabel: 'Frost-Locked Brun Basin — Open-sky icebound lake, wolf-cult barns & frost shrines' },
  wwp_grandfather_mtn_f2: { tileset: 'cavern_rock', openSky: false, ambientParticle: 'dust', tileTint: 'rgba(54, 108, 162, 0.15)', biomeRuleLabel: 'Underworld of Grandfather Mountain — Echoing Law-vs-Chaos vaults & painted halls' },
  wwp_summer_meadows_f3: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'leaves', tileTint: 'rgba(186, 126, 78, 0.14)', biomeRuleLabel: 'High Summer Meadows & Colossal Rosebush — Sun-eclipsing briars & mountain breeze' },

  // Winter and the Wolf Princess — Site B: Faerie Forest & Fae Manor
  wwp_fae_forest_f1: { tileset: 'wilderness_forest', openSky: true, ambientParticle: 'sparkle', lightRadiusMod: -1, tileTint: 'rgba(154, 84, 146, 0.17)', biomeRuleLabel: 'Twilight Faerie Forest & Very Merry House — Glamour mist & submerged prison (-1 torch)' },
  wwp_fae_manor_f2: { tileset: 'marble_palace', openSky: false, ambientParticle: 'sparkle', tileTint: 'rgba(196, 102, 154, 0.15)', biomeRuleLabel: 'Pastel Fae Manor — Grand Ballroom, Psychic Butler’s parlours & Demon Shrine' },
  wwp_fae_roof_f3: { tileset: 'marble_palace', openSky: true, ambientParticle: 'sparkle', tileTint: 'rgba(128, 72, 164, 0.16)', biomeRuleLabel: 'Fae Manor Roof Garden & Vault — Hedgerow maze, Hydra Gaol & Pleasure Dome' },
};

export interface ResolvedFloorEnvironment {
  tileset: TilesetId;
  openSky: boolean;
  ambientParticle: AmbientParticleKind;
  biomeRuleLabel: string;
  lightRadiusMod: number;
  echoNoise: boolean;
  harshSun: boolean;
  tileTint: string;
  torchTintRgb: string;
  fogColor: string;
}

export function getFloorEnvironment(
  floor: DungeonFloor | null | undefined,
  dungeonTheme: BiomeId = 'crypt'
): ResolvedFloorEnvironment {
  const base = BIOMES[dungeonTheme] ?? BIOMES.crypt;
  const ov = floor?.blueprintId ? BLUEPRINT_ENVIRONMENT[floor.blueprintId] : undefined;
  return {
    tileset: floor?.tileset ?? ov?.tileset ?? base.defaultTileset,
    openSky: floor?.openSky ?? ov?.openSky ?? Boolean(base.defaultOpenSky),
    ambientParticle: ov?.ambientParticle ?? base.ambientParticle,
    biomeRuleLabel: ov?.biomeRuleLabel ?? base.biomeRuleLabel,
    lightRadiusMod: ov?.lightRadiusMod ?? base.lightRadiusMod ?? 0,
    echoNoise: Boolean(base.echoNoise || (ov?.tileset ?? base.defaultTileset) === 'cavern_rock'),
    harshSun: Boolean(ov?.harshSun ?? base.harshSun),
    tileTint: ov?.tileTint ?? base.tileTint,
    torchTintRgb: base.torchTintRgb,
    fogColor: base.fogColor,
  };
}
