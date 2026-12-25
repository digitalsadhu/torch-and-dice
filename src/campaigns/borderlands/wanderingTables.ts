/**
 * Per-Floor Classic OSR Wandering Monster Tables & Finite Inhabitant Reserves.
 *
 * Every dungeon level rolls a predetermined reserve of patrolling monster groups
 * from its floor-specific encounter table (3-5 groups per level). Wandering checks,
 * unspiked camp ambushes, and alarm triggers draw from this finite pool — once
 * depleted, the floor stops conjuring patrols out of thin air and only mobilizes
 * real unalerted room inhabitants (if any remain).
 */

import { BiomeId, DungeonFloor, WanderingGroupEntry } from '../../engine/types';
import { hashSeed, SeededRng } from '../../engine/rng';
import { CLASSIC_6_WANDERING_TABLES } from './modules/classicWandering';
import { WOLF_PRINCESS_WANDERING_TABLES } from './modules/wolfPrincessData';
import { BARROWMAZE_WANDERING_TABLES } from './modules/barrowmazeData';

export const BLUEPRINT_WANDERING_TABLES: Record<string, WanderingGroupEntry[]> = {
  // ---- Forgotten Underkeep (4-Floor Megadungeon) ----
  underkeep_f1: [
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '3 Giant Rats', members: [{ kind: 'giant_rat', count: 3 }] },
    { label: '2 Kobolds', members: [{ kind: 'kobold', count: 2 }] },
    { label: '2 Skeletons', members: [{ kind: 'skeleton', count: 2 }] },
    { label: '1 Giant Spider', members: [{ kind: 'giant_spider', count: 1 }] },
    { label: '2 Goblins', members: [{ kind: 'goblin', count: 2 }] },
  ],
  underkeep_f2: [
    { label: '2 Goblins & 1 Hobgoblin', members: [{ kind: 'goblin', count: 2 }, { kind: 'hobgoblin', count: 1 }] },
    { label: '2 Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '2 Giant Centipedes', members: [{ kind: 'giant_centipede', count: 2 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '1 Carrion Crawler', members: [{ kind: 'carrion_crawler', count: 1 }] },
    { label: '1 Ogre', members: [{ kind: 'ogre', count: 1 }] },
  ],
  underkeep_f3: [
    { label: '3 Skeletons', members: [{ kind: 'skeleton', count: 3 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '2 Zombies', members: [{ kind: 'zombie', count: 2 }] },
    { label: '1 Gray Ooze', members: [{ kind: 'gray_ooze', count: 1 }] },
    { label: '2 Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '1 Gargoyle', members: [{ kind: 'gargoyle', count: 1 }] },
  ],
  underkeep_f4: [
    { label: '3 Skeletons & 1 Ghoul', members: [{ kind: 'skeleton', count: 3 }, { kind: 'ghoul', count: 1 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '1 Wight', members: [{ kind: 'wight', count: 1 }] },
    { label: '2 Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '1 Gargoyle', members: [{ kind: 'gargoyle', count: 1 }] },
  ],

  // ---- Oakhaven Early Dungeons ----
  ravine_of_chaos_f1: [
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '3 Kobolds', members: [{ kind: 'kobold', count: 3 }] },
    { label: '2 Wolves', members: [{ kind: 'wolf', count: 2 }] },
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
  ],
  sunken_barrow_f3: [
    { label: '3 Skeletons', members: [{ kind: 'skeleton', count: 3 }] },
    { label: '2 Zombies', members: [{ kind: 'zombie', count: 2 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '1 Wight', members: [{ kind: 'wight', count: 1 }] },
  ],

  // ---- DCC #68: The People of the Pit ----
  pit_f1: [
    { label: '2 Gray-Robed Cultists', members: [{ kind: 'cultist_gray', count: 2 }] },
    { label: '2 Pit-Dwellers', members: [{ kind: 'pit_person', count: 2 }] },
    { label: '2 Stirges', members: [{ kind: 'stirge', count: 2 }] },
    { label: '1 Giant Spider', members: [{ kind: 'giant_spider', count: 1 }] },
    { label: '1 Giant Tentacle', members: [{ kind: 'giant_tentacle', count: 1 }] },
  ],
  pit_f2: [
    { label: '2 Crimson-Robed Acolytes', members: [{ kind: 'cultist_crimson', count: 2 }] },
    { label: '2 Gray-Robed Cultists & 1 Toan', members: [{ kind: 'cultist_gray', count: 2 }, { kind: 'toan', count: 1 }] },
    { label: '2 Blubbery Toans', members: [{ kind: 'toan', count: 2 }] },
    { label: '2 Pit-Dwellers', members: [{ kind: 'pit_person', count: 2 }] },
    { label: '1 Giant Tentacle', members: [{ kind: 'giant_tentacle', count: 1 }] },
  ],
  pit_f3: [
    { label: '2 Yellow-Robed Priests', members: [{ kind: 'cultist_yellow', count: 2 }] },
    { label: '1 Basilisk', members: [{ kind: 'basilisk', count: 1 }] },
    { label: '2 Mindless Ghosts', members: [{ kind: 'mindless_ghost', count: 2 }] },
    { label: '1 Mineral-Muncher', members: [{ kind: 'mineral_muncher', count: 1 }] },
    { label: '2 Crimson-Robed Acolytes', members: [{ kind: 'cultist_crimson', count: 2 }] },
  ],
  pit_f4: [
    { label: '2 Yellow-Robed Priests & 1 Tentacle', members: [{ kind: 'cultist_yellow', count: 2 }, { kind: 'giant_tentacle', count: 1 }] },
    { label: '2 Blubbery Toans', members: [{ kind: 'toan', count: 2 }] },
    { label: '2 Pit-Dwellers & 1 Crimson Acolyte', members: [{ kind: 'pit_person', count: 2 }, { kind: 'cultist_crimson', count: 1 }] },
    { label: '1 Blue-Robed Warlock', members: [{ kind: 'cultist_blue', count: 1 }] },
  ],
  pit_f5: [
    { label: '2 Purple Pit Assassins', members: [{ kind: 'pit_assassin', count: 2 }] },
    { label: '2 Mindless Ghosts', members: [{ kind: 'mindless_ghost', count: 2 }] },
    { label: '1 Pit Assassin & 1 Crimson Acolyte', members: [{ kind: 'pit_assassin', count: 1 }, { kind: 'cultist_crimson', count: 1 }] },
  ],

  // ---- B1: In Search of the Unknown (Quasqueton) ----
  quasqueton_f1: [
    { label: '3 Giant Rats', members: [{ kind: 'giant_rat', count: 3 }] },
    { label: '2 Kobolds', members: [{ kind: 'kobold', count: 2 }] },
    { label: '2 Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '2 Stirges', members: [{ kind: 'stirge', count: 2 }] },
    { label: '2 Giant Centipedes', members: [{ kind: 'giant_centipede', count: 2 }] },
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
  ],
  quasqueton_f2: [
    { label: '2 Troglodytes', members: [{ kind: 'troglodyte', count: 2 }] },
    { label: '2 Skeletons & 1 Zombie', members: [{ kind: 'skeleton', count: 2 }, { kind: 'zombie', count: 1 }] },
    { label: '2 Gnolls', members: [{ kind: 'gnoll', count: 2 }] },
    { label: '1 Carrion Crawler', members: [{ kind: 'carrion_crawler', count: 1 }] },
    { label: '1 Ochre Jelly', members: [{ kind: 'ochre_jelly', count: 1 }] },
    { label: '2 Berserkers', members: [{ kind: 'berserker', count: 2 }] },
  ],

  // ---- B2: The Keep on the Borderlands ----
  borderlands_wilds_f1: [
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
    { label: '2 Wolves', members: [{ kind: 'wolf', count: 2 }] },
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '1 Mountain Lion', members: [{ kind: 'mountain_lion', count: 1 }] },
    { label: '2 Lizard Men', members: [{ kind: 'lizard_man', count: 2 }] },
  ],
  caves_of_chaos_ravine: [
    { label: '2 Kobold Scouts', members: [{ kind: 'kobold', count: 2 }] },
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Orc Foragers', members: [{ kind: 'orc', count: 2 }] },
    { label: '2 Wolves', members: [{ kind: 'wolf', count: 2 }] },
  ],
  caves_of_chaos_f1: [
    { label: '3 Kobolds', members: [{ kind: 'kobold', count: 3 }] },
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '3 Giant Rats', members: [{ kind: 'giant_rat', count: 3 }] },
    { label: '2 Fire Beetles', members: [{ kind: 'fire_beetle', count: 2 }] },
  ],
  caves_of_chaos_f2: [
    { label: '2 Hobgoblins', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '3 Orcs', members: [{ kind: 'orc', count: 3 }] },
    { label: '2 Goblins & 1 Hobgoblin', members: [{ kind: 'goblin', count: 2 }, { kind: 'hobgoblin', count: 1 }] },
    { label: '2 Gnolls', members: [{ kind: 'gnoll', count: 2 }] },
    { label: '1 Ogre', members: [{ kind: 'ogre', count: 1 }] },
  ],
  caves_of_chaos_f3: [
    { label: '2 Bugbears', members: [{ kind: 'bugbear', count: 2 }] },
    { label: '2 Gnolls', members: [{ kind: 'gnoll', count: 2 }] },
    { label: '1 Owlbear', members: [{ kind: 'owlbear', count: 1 }] },
    { label: '1 Gelatinous Cube', members: [{ kind: 'gelatinous_cube', count: 1 }] },
    { label: '1 Minotaur', members: [{ kind: 'minotaur', count: 1 }] },
  ],
  caves_of_chaos_f4: [
    { label: '3 Skeletons', members: [{ kind: 'skeleton', count: 3 }] },
    { label: '2 Zombies & 1 Ghoul', members: [{ kind: 'zombie', count: 2 }, { kind: 'ghoul', count: 1 }] },
    { label: '2 Crimson-Robed Acolytes', members: [{ kind: 'cultist_crimson', count: 2 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '1 Wight', members: [{ kind: 'wight', count: 1 }] },
  ],

  // ---- B3: Palace of the Silver Princess ----
  silver_palace_f1: [
    { label: '2 Fire Beetles', members: [{ kind: 'fire_beetle', count: 2 }] },
    { label: '2 Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '2 Giant Cave Locusts', members: [{ kind: 'cave_locust', count: 2 }] },
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '1 White Ape', members: [{ kind: 'white_ape', count: 1 }] },
    { label: '1 Living Statue', members: [{ kind: 'living_statue', count: 1 }] },
  ],
  silver_palace_f2: [
    { label: '2 Skeletons & 1 Shadow', members: [{ kind: 'skeleton', count: 2 }, { kind: 'shadow', count: 1 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '1 Gargoyle', members: [{ kind: 'gargoyle', count: 1 }] },
    { label: '1 Spitting Cobra', members: [{ kind: 'spitting_cobra', count: 1 }] },
    { label: '1 Decapus', members: [{ kind: 'decapus', count: 1 }] },
    { label: '1 Doppelganger', members: [{ kind: 'doppelganger', count: 1 }] },
  ],

  // ---- B4: The Lost City ----
  lost_city_f1: [
    { label: '2 Killer Bees', members: [{ kind: 'killer_bee', count: 2 }] },
    { label: '2 Giant Centipedes', members: [{ kind: 'giant_centipede', count: 2 }] },
    { label: '2 Gray-Robed Cultists', members: [{ kind: 'cultist_gray', count: 2 }] },
    { label: '2 Skeletons', members: [{ kind: 'skeleton', count: 2 }] },
    { label: '1 Giant Spider', members: [{ kind: 'giant_spider', count: 1 }] },
  ],
  lost_city_f2: [
    { label: '2 Crimson-Robed Acolytes', members: [{ kind: 'cultist_crimson', count: 2 }] },
    { label: '2 Thouls', members: [{ kind: 'thoul', count: 2 }] },
    { label: '2 Hobgoblins', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '1 Gray Ooze', members: [{ kind: 'gray_ooze', count: 1 }] },
  ],
  lost_city_f3: [
    { label: '3 Skeletons', members: [{ kind: 'skeleton', count: 3 }] },
    { label: '2 Zombies & 1 Ghoul', members: [{ kind: 'zombie', count: 2 }, { kind: 'ghoul', count: 1 }] },
    { label: '1 Mummy', members: [{ kind: 'mummy', count: 1 }] },
    { label: '2 Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '1 Wight', members: [{ kind: 'wight', count: 1 }] },
  ],
  lost_city_f4: [
    { label: '2 Yellow-Robed Priests', members: [{ kind: 'cultist_yellow', count: 2 }] },
    { label: '2 Thouls', members: [{ kind: 'thoul', count: 2 }] },
    { label: '2 Crimson-Robed Acolytes', members: [{ kind: 'cultist_crimson', count: 2 }] },
    { label: '1 Troll', members: [{ kind: 'troll', count: 1 }] },
    { label: '1 Gargoyle', members: [{ kind: 'gargoyle', count: 1 }] },
  ],
  lost_city_f5: [
    { label: '2 Yellow-Robed Priests & 1 Thoul', members: [{ kind: 'cultist_yellow', count: 2 }, { kind: 'thoul', count: 1 }] },
    { label: '1 Troll', members: [{ kind: 'troll', count: 1 }] },
    { label: '1 Mummy', members: [{ kind: 'mummy', count: 1 }] },
    { label: '2 Giant Tentacles', members: [{ kind: 'giant_tentacle', count: 2 }] },
  ],

  // ---- B5: Horror on the Hill ----
  hill_f1: [
    { label: '2 Wolves', members: [{ kind: 'wolf', count: 2 }] },
    { label: '3 Goblins', members: [{ kind: 'goblin', count: 3 }] },
    { label: '2 Piranha Birds', members: [{ kind: 'piranha_bird', count: 2 }] },
    { label: '2 Hobgoblins', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '2 Robber Flies', members: [{ kind: 'robber_fly', count: 2 }] },
  ],
  hill_f2: [
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Hobgoblins', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '2 Giant Rats', members: [{ kind: 'giant_rat', count: 2 }] },
    { label: '2 Robber Flies', members: [{ kind: 'robber_fly', count: 2 }] },
  ],
  hill_f3: [
    { label: '2 Hobgoblins & 1 Goblin Archer', members: [{ kind: 'hobgoblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Steam Weevils', members: [{ kind: 'steam_weevil', count: 2 }] },
    { label: '2 Troglodytes', members: [{ kind: 'troglodyte', count: 2 }] },
    { label: '1 Ochre Jelly', members: [{ kind: 'ochre_jelly', count: 1 }] },
  ],
  hill_f4: [
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '3 Skeletons', members: [{ kind: 'skeleton', count: 3 }] },
    { label: '2 Zombies & 1 Ghoul', members: [{ kind: 'zombie', count: 2 }, { kind: 'ghoul', count: 1 }] },
    { label: '1 Wight', members: [{ kind: 'wight', count: 1 }] },
  ],
  hill_f5: [
    { label: '2 Lava Lizards', members: [{ kind: 'lava_lizard', count: 2 }] },
    { label: '2 Steam Weevils', members: [{ kind: 'steam_weevil', count: 2 }] },
    { label: '1 Gargoyle', members: [{ kind: 'gargoyle', count: 1 }] },
    { label: '1 Troll', members: [{ kind: 'troll', count: 1 }] },
  ],

  // ---- B6: The Veiled Society ----
  b6_cellars_f1: [
    { label: '3 Giant Rats', members: [{ kind: 'giant_rat', count: 3 }] },
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
    { label: '2 Giant Centipedes', members: [{ kind: 'giant_centipede', count: 2 }] },
    { label: '1 Gray Ooze', members: [{ kind: 'gray_ooze', count: 1 }] },
  ],
  b6_streets_f2: [
    { label: '2 Veiled Thugs (Bandits)', members: [{ kind: 'bandit', count: 2 }] },
    { label: '1 Pit Assassin & 1 Bandit', members: [{ kind: 'pit_assassin', count: 1 }, { kind: 'bandit', count: 1 }] },
    { label: '2 Berserkers', members: [{ kind: 'berserker', count: 2 }] },
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
  ],
  b6_chambers_f3: [
    { label: '2 Veiled Enforcers (Bandits)', members: [{ kind: 'bandit', count: 2 }] },
    { label: '2 Purple Pit Assassins', members: [{ kind: 'pit_assassin', count: 2 }] },
    { label: '2 Crimson-Robed Acolytes', members: [{ kind: 'cultist_crimson', count: 2 }] },
    { label: '1 Doppelganger', members: [{ kind: 'doppelganger', count: 1 }] },
  ],

  // ---- B7: Rahasia ----
  b7_upper_temple_f1: [
    { label: '2 Siswa Guards', members: [{ kind: 'siswa_guard', count: 2 }] },
    { label: '2 Skeletons', members: [{ kind: 'skeleton', count: 2 }] },
    { label: '1 Black Panther', members: [{ kind: 'black_panther', count: 1 }] },
    { label: '2 Giant Rats', members: [{ kind: 'giant_rat', count: 2 }] },
  ],
  b7_middle_temple_f2: [
    { label: '2 Siswa Guards', members: [{ kind: 'siswa_guard', count: 2 }] },
    { label: '2 Zombies', members: [{ kind: 'zombie', count: 2 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '1 Tarantella', members: [{ kind: 'tarantella', count: 1 }] },
  ],
  b7_lower_temple_f3: [
    { label: '3 Skeletons', members: [{ kind: 'skeleton', count: 3 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '2 Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '1 Wight', members: [{ kind: 'wight', count: 1 }] },
  ],
  b7_elyas_tower_f4: [
    { label: '2 Siswa Guards', members: [{ kind: 'siswa_guard', count: 2 }] },
    { label: '1 Tarantella', members: [{ kind: 'tarantella', count: 1 }] },
    { label: '2 Crimson-Robed Acolytes', members: [{ kind: 'cultist_crimson', count: 2 }] },
    { label: '1 Living Statue', members: [{ kind: 'living_statue', count: 1 }] },
  ],
  b7_treasury_arena_f5: [
    { label: '2 Siswa Guards', members: [{ kind: 'siswa_guard', count: 2 }] },
    { label: '1 Bone Golem', members: [{ kind: 'bone_golem', count: 1 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
  ],
  b7_inner_sanctum_f6: [
    { label: '2 Siswa Guards', members: [{ kind: 'siswa_guard', count: 2 }] },
    { label: '2 Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '1 Wight', members: [{ kind: 'wight', count: 1 }] },
  ],

  // ---- B8: Journey to the Rock ----
  b8_sylvanhome_f1: [
    { label: '2 Wolves', members: [{ kind: 'wolf', count: 2 }] },
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '1 Harpy', members: [{ kind: 'harpy', count: 1 }] },
  ],
  b8_western_trail_f2: [
    { label: '2 Chameleon Men', members: [{ kind: 'chameleon_man', count: 2 }] },
    { label: '2 Giant Centipedes', members: [{ kind: 'giant_centipede', count: 2 }] },
    { label: '1 Giant Spider', members: [{ kind: 'giant_spider', count: 1 }] },
    { label: '2 Orcs', members: [{ kind: 'orc', count: 2 }] },
  ],
  b8_northern_trail_f3: [
    { label: '2 Winged Warriors', members: [{ kind: 'winged_warrior', count: 2 }] },
    { label: '2 Wolves', members: [{ kind: 'wolf', count: 2 }] },
    { label: '1 Harpy', members: [{ kind: 'harpy', count: 1 }] },
    { label: '1 Ghostly Horseman', members: [{ kind: 'ghostly_horseman', count: 1 }] },
  ],
  b8_southern_trail_f4: [
    { label: '2 Sand Spiders', members: [{ kind: 'sand_spider', count: 2 }] },
    { label: '1 Rock Man', members: [{ kind: 'rock_man', count: 1 }] },
    { label: '2 Lizard Men', members: [{ kind: 'lizard_man', count: 2 }] },
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
  ],
  b8_the_rock_f5: [
    { label: '2 Skeletons & 1 Shadow', members: [{ kind: 'skeleton', count: 2 }, { kind: 'shadow', count: 1 }] },
    { label: '1 Dagger of Sorcery', members: [{ kind: 'dagger_of_sorcery', count: 1 }] },
    { label: '1 Living Statue', members: [{ kind: 'living_statue', count: 1 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
  ],

  // ---- B9: Castle Caldwell and Beyond ----
  b9_castle_caldwell_f1: [
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Giant Shrews', members: [{ kind: 'giant_shrew', count: 2 }] },
    { label: '2 Wolves', members: [{ kind: 'wolf', count: 2 }] },
  ],
  b9_dungeons_terror_f2: [
    { label: '2 Berserkers', members: [{ kind: 'berserker', count: 2 }] },
    { label: '3 Skeletons', members: [{ kind: 'skeleton', count: 3 }] },
    { label: '2 Zombies & 1 Ghoul', members: [{ kind: 'zombie', count: 2 }, { kind: 'ghoul', count: 1 }] },
    { label: '1 Wood Golem', members: [{ kind: 'wood_golem', count: 1 }] },
  ],
  b9_princess_sylvia_f3: [
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
    { label: '2 Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '2 Hobgoblins', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '2 Wolves', members: [{ kind: 'wolf', count: 2 }] },
  ],
  b9_great_escape_f4: [
    { label: '2 Hobgoblins', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '2 Orcs & 1 Goblin Archer', members: [{ kind: 'orc', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Gnolls', members: [{ kind: 'gnoll', count: 2 }] },
    { label: '1 Ogre', members: [{ kind: 'ogre', count: 1 }] },
  ],
  b9_elwyn_sanctuary_f5: [
    { label: '2 Crimson-Robed Acolytes', members: [{ kind: 'cultist_crimson', count: 2 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '1 Gargoyle', members: [{ kind: 'gargoyle', count: 1 }] },
    { label: '1 Wight', members: [{ kind: 'wight', count: 1 }] },
  ],
  ...CLASSIC_6_WANDERING_TABLES,
  ...WOLF_PRINCESS_WANDERING_TABLES,
  ...BARROWMAZE_WANDERING_TABLES,
};

const BIOME_FALLBACK_TABLES: Record<BiomeId, WanderingGroupEntry[]> = {
  crypt: [
    { label: '3 Skeletons', members: [{ kind: 'skeleton', count: 3 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '2 Zombies', members: [{ kind: 'zombie', count: 2 }] },
    { label: '2 Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '1 Wight', members: [{ kind: 'wight', count: 1 }] },
  ],
  cavern: [
    { label: '2 Goblins & 1 Goblin Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '2 Giant Centipedes', members: [{ kind: 'giant_centipede', count: 2 }] },
    { label: '1 Giant Spider', members: [{ kind: 'giant_spider', count: 1 }] },
    { label: '1 Ogre', members: [{ kind: 'ogre', count: 1 }] },
  ],
  ruins: [
    { label: '2 Bandits', members: [{ kind: 'bandit', count: 2 }] },
    { label: '2 Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '2 Skeletons', members: [{ kind: 'skeleton', count: 2 }] },
    { label: '1 Gargoyle', members: [{ kind: 'gargoyle', count: 1 }] },
    { label: '2 Hobgoblins', members: [{ kind: 'hobgoblin', count: 2 }] },
  ],
  pit: BLUEPRINT_WANDERING_TABLES.pit_f2,
  quasqueton: BLUEPRINT_WANDERING_TABLES.quasqueton_f1,
  borderlands_wilds: BLUEPRINT_WANDERING_TABLES.borderlands_wilds_f1,
  caves_of_chaos: BLUEPRINT_WANDERING_TABLES.caves_of_chaos_f1,
  silver_palace: BLUEPRINT_WANDERING_TABLES.silver_palace_f1,
  lost_city: BLUEPRINT_WANDERING_TABLES.lost_city_f2,
  horror_hill: BLUEPRINT_WANDERING_TABLES.hill_f2,
  city_streets: BLUEPRINT_WANDERING_TABLES.b6_streets_f2,
  rahasia_temple: BLUEPRINT_WANDERING_TABLES.b7_upper_temple_f1,
  journey_rock: BLUEPRINT_WANDERING_TABLES.b8_sylvanhome_f1,
  castle_caldwell: BLUEPRINT_WANDERING_TABLES.b9_castle_caldwell_f1,
  frozen_basin: WOLF_PRINCESS_WANDERING_TABLES.wwp_frozen_valley_f1,
  faerie_twilight: WOLF_PRINCESS_WANDERING_TABLES.wwp_fae_forest_f1,
};

export function getWanderingTableForFloor(
  floor: Pick<DungeonFloor, 'blueprintId' | 'depth'>,
  theme: BiomeId,
  customTables?: Record<string, WanderingGroupEntry[]>
): WanderingGroupEntry[] {
  if (floor.blueprintId && customTables?.[floor.blueprintId]) {
    return customTables[floor.blueprintId];
  }
  if (floor.blueprintId && BLUEPRINT_WANDERING_TABLES[floor.blueprintId]) {
    return BLUEPRINT_WANDERING_TABLES[floor.blueprintId];
  }
  return BIOME_FALLBACK_TABLES[theme] ?? BIOME_FALLBACK_TABLES.crypt;
}

/**
 * Rolls the predetermined finite wandering patrol pool (3-5 groups) for a floor.
 * Larger rooms/deeper floors start with up to 5 patrolling groups; compact levels start with 3.
 */
export function rollInitialWanderingPool(
  floor: Pick<DungeonFloor, 'blueprintId' | 'depth' | 'width' | 'height' | 'seed'>,
  theme: BiomeId,
  dungeonSeed: number,
  customTables?: Record<string, WanderingGroupEntry[]>
): { pool: WanderingGroupEntry[]; max: number } {
  const table = getWanderingTableForFloor(floor, theme, customTables);
  const area = floor.width * floor.height;
  const max = area >= 1500 ? 5 : area >= 900 ? 4 : 3;
  const rng = new SeededRng(hashSeed(dungeonSeed, `wandering_pool:${floor.depth}:${floor.blueprintId ?? 'proc'}:${floor.seed}`));
  const pool: WanderingGroupEntry[] = [];
  for (let i = 0; i < max; i++) {
    const picked = rng.pick(table);
    pool.push({
      label: picked.label,
      members: picked.members.map((m) => ({ kind: m.kind, count: m.count })),
    });
  }
  return { pool, max };
}

export function rollSingleWanderingGroup(
  floor: Pick<DungeonFloor, 'blueprintId' | 'depth'>,
  theme: BiomeId,
  seed: number,
  customTables?: Record<string, WanderingGroupEntry[]>
): WanderingGroupEntry {
  const table = getWanderingTableForFloor(floor, theme, customTables);
  const rng = new SeededRng(seed);
  const picked = rng.pick(table);
  return {
    label: picked.label,
    members: picked.members.map((m) => ({ kind: m.kind, count: m.count })),
  };
}
