import type { WanderingGroupEntry } from '../../../engine/types';

/**
 * Per-floor classic OSR wandering monster tables for all 20 floors across:
 * B11 (King's Festival), B12 (Queen's Harvest), B10 (Night's Dark Terror),
 * N1 (Against the Cult of the Reptile God), X2 (Castle Amber), and I1 (Dwellers of the Forbidden City).
 */
export const CLASSIC_6_WANDERING_TABLES: Record<string, WanderingGroupEntry[]> = {
  // ---- B11: King's Festival ----
  b11_orc_caves_f1: [
    { label: '2 Wufwolde Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '3 Giant Rats', members: [{ kind: 'giant_rat', count: 3 }] },
    { label: '2 Kobold Slaves', members: [{ kind: 'kobold', count: 2 }] },
    { label: '1 Giant Spider', members: [{ kind: 'giant_spider', count: 1 }] },
    { label: '1 Orc & 1 Bugbear Scout', members: [{ kind: 'orc', count: 1 }, { kind: 'bugbear', count: 1 }] },
  ],
  b11_petrides_crypt_f2: [
    { label: '3 Skeletons', members: [{ kind: 'skeleton', count: 3 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '2 Giant Centipedes', members: [{ kind: 'giant_centipede', count: 2 }] },
    { label: '2 Fire Beetles', members: [{ kind: 'fire_beetle', count: 2 }] },
    { label: '1 Carrion Crawler', members: [{ kind: 'carrion_crawler', count: 1 }] },
  ],

  // ---- B12: Queen's Harvest ----
  b12_kavorquian_vault_f1: [
    { label: '3 Starving Giant Rats', members: [{ kind: 'giant_rat', count: 3 }] },
    { label: '2 Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '2 Fire Beetles', members: [{ kind: 'fire_beetle', count: 2 }] },
    { label: '1 Wood Golem Construct', members: [{ kind: 'wood_golem', count: 1 }] },
    { label: '2 Kitchen Zombies', members: [{ kind: 'zombie', count: 2 }] },
  ],
  b12_queens_keep_f2: [
    { label: '2 Goblins & 1 Dire Wolf', members: [{ kind: 'goblin', count: 2 }, { kind: 'wolf', count: 1 }] },
    { label: '2 Splintered Skull Hobgoblins', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '2 Dark Web Orcs', members: [{ kind: 'orc', count: 2 }] },
    { label: '2 Faceslasher Gnolls', members: [{ kind: 'gnoll', count: 2 }] },
    { label: '2 Keep Mercenaries', members: [{ kind: 'bandit', count: 2 }] },
  ],
  b12_queens_dungeons_f3: [
    { label: '3 Liveried Zombies', members: [{ kind: 'zombie', count: 3 }] },
    { label: '2 War Dogs & 1 Guard', members: [{ kind: 'wolf', count: 2 }, { kind: 'bandit', count: 1 }] },
    { label: '2 Hobgoblin Elites', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '1 Hunting Chameleon Lizard', members: [{ kind: 'lizard_man', count: 1 }] },
  ],

  // ---- B10: Night's Dark Terror ----
  b10_sukiskyn_wolfskull_f1: [
    { label: '2 Red-Blade Goblins & 1 Archer', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Dire Wolves', members: [{ kind: 'wolf', count: 2 }] },
    { label: '2 Giant Stirges', members: [{ kind: 'stirge', count: 2 }] },
    { label: '2 Bloodhead Hobgoblins', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '1 Regenerating Thoul', members: [{ kind: 'thoul', count: 1 }] },
  ],
  b10_xitaqa_golthar_f2: [
    { label: '3 Yellow-Fang Goblins', members: [{ kind: 'goblin', count: 3 }] },
    { label: '2 Bloodhead Crossbowmen', members: [{ kind: 'hobgoblin', count: 2 }] },
    { label: '2 Giant Black Widows', members: [{ kind: 'giant_spider', count: 2 }] },
    { label: '1 Gelatinous Cube', members: [{ kind: 'gelatinous_cube', count: 1 }] },
    { label: '2 Iron Ring Reavers', members: [{ kind: 'bandit', count: 2 }] },
  ],
  b10_lost_valley_f3: [
    { label: '2 Death’s Head Gnolls', members: [{ kind: 'gnoll', count: 2 }] },
    { label: '2 Foot-Pad Lizards', members: [{ kind: 'lizard_man', count: 2 }] },
    { label: '2 Traldar Raiders', members: [{ kind: 'berserker', count: 2 }] },
    { label: '2 Jackal Skeletons & 1 Ghoul', members: [{ kind: 'skeleton', count: 2 }, { kind: 'ghoul', count: 1 }] },
    { label: '2 Spitting Rattlers', members: [{ kind: 'spitting_cobra', count: 2 }] },
  ],
  b10_temple_pflarr_f4: [
    { label: '3 Jackal Skeletons & 1 Ghoul', members: [{ kind: 'skeleton', count: 3 }, { kind: 'ghoul', count: 1 }] },
    { label: '2 Barrow Wights', members: [{ kind: 'wight', count: 2 }] },
    { label: '1 Ochre Jelly', members: [{ kind: 'ochre_jelly', count: 1 }] },
    { label: '1 Carrion Crawler', members: [{ kind: 'carrion_crawler', count: 1 }] },
    { label: '1 Gray Ooze', members: [{ kind: 'gray_ooze', count: 1 }] },
  ],

  // ---- N1: Against the Cult of the Reptile God ----
  n1_orlane_cult_f1: [
    { label: '2 Cult Lackeys', members: [{ kind: 'bandit', count: 2 }] },
    { label: '2 Trained Wolves', members: [{ kind: 'wolf', count: 2 }] },
    { label: '2 Charmed Goblins', members: [{ kind: 'goblin', count: 2 }] },
    { label: '2 Rushmoors Troglodytes', members: [{ kind: 'troglodyte', count: 2 }] },
    { label: '2 Temple Skeletons', members: [{ kind: 'skeleton', count: 2 }] },
  ],
  n1_rushmoors_dike_f2: [
    { label: '3 Giant Swamp Rats', members: [{ kind: 'giant_rat', count: 3 }] },
    { label: '2 Marsh Lizard-Men', members: [{ kind: 'lizard_man', count: 2 }] },
    { label: '2 Mudvipers', members: [{ kind: 'spitting_cobra', count: 2 }] },
    { label: '2 Troglodyte Guards', members: [{ kind: 'troglodyte', count: 2 }] },
    { label: '2 Cult Spearmen', members: [{ kind: 'bandit', count: 2 }] },
  ],
  n1_lair_explictica_f3: [
    { label: '2 Troglodytes & 1 Mudviper', members: [{ kind: 'troglodyte', count: 2 }, { kind: 'spitting_cobra', count: 1 }] },
    { label: '3 Sunken Zombies', members: [{ kind: 'zombie', count: 3 }] },
    { label: '2 Ghouls', members: [{ kind: 'ghoul', count: 2 }] },
    { label: '2 Huge Spiders', members: [{ kind: 'giant_spider', count: 2 }] },
    { label: '1 Carrion Crawler', members: [{ kind: 'carrion_crawler', count: 1 }] },
  ],

  // ---- X2: Castle Amber ----
  x2_chateau_west_f1: [
    { label: '2 Rakasta Duelists', members: [{ kind: 'black_panther', count: 2 }] },
    { label: '2 Lupin Hounds', members: [{ kind: 'wolf', count: 2 }] },
    { label: '2 Vampire Rose Bushes', members: [{ kind: 'vampire_rose', count: 2 }] },
    { label: '1 Gray Ooze', members: [{ kind: 'gray_ooze', count: 1 }] },
    { label: '2 Thoul Servants', members: [{ kind: 'thoul', count: 2 }] },
  ],
  x2_chapel_dungeons_f2: [
    { label: '2 Animated Marble Statues', members: [{ kind: 'living_statue', count: 2 }] },
    { label: '2 Castle Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '2 Polymorphed White Apes', members: [{ kind: 'white_ape', count: 2 }] },
    { label: '2 Thoul Servants', members: [{ kind: 'thoul', count: 2 }] },
    { label: '1 Bone Golem', members: [{ kind: 'bone_golem', count: 1 }] },
  ],
  x2_averoigne_f3: [
    { label: '2 Averoigne Werewolves', members: [{ kind: 'werewolf', count: 2 }] },
    { label: '2 Haunted Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '2 Abbey Gargoyles', members: [{ kind: 'gargoyle', count: 2 }] },
    { label: '2 Pagan Brigands', members: [{ kind: 'bandit', count: 2 }] },
    { label: '3 Risen Zombies', members: [{ kind: 'zombie', count: 3 }] },
  ],
  x2_tomb_stephen_f4: [
    { label: '2 Flame Salamanders', members: [{ kind: 'lava_lizard', count: 2 }] },
    { label: '2 Cloud-Bridge Winged Guardians', members: [{ kind: 'winged_warrior', count: 2 }] },
    { label: '2 Mud Statues', members: [{ kind: 'living_statue', count: 2 }] },
  ],

  // ---- I1: Dwellers of the Forbidden City ----
  i1_jungle_gates_f1: [
    { label: '3 Tasloi Javelin Scouts', members: [{ kind: 'goblin_archer', count: 3 }] },
    { label: '2 Pariah Bullywugs', members: [{ kind: 'lizard_man', count: 2 }] },
    { label: '2 Giant Jungle Spiders', members: [{ kind: 'giant_spider', count: 2 }] },
    { label: '2 Yellow Musk Zombies', members: [{ kind: 'zombie', count: 2 }] },
    { label: '1 Carrion Crawler', members: [{ kind: 'carrion_crawler', count: 1 }] },
  ],
  i1_ruined_city_f2: [
    { label: '2 Bugbear Patrols', members: [{ kind: 'bugbear', count: 2 }] },
    { label: '3 Pilfering Mongrelmen', members: [{ kind: 'kobold', count: 3 }] },
    { label: '2 Tasloi Night-Raiders', members: [{ kind: 'goblin', count: 2 }, { kind: 'goblin_archer', count: 1 }] },
    { label: '2 Carnivorous Apes', members: [{ kind: 'white_ape', count: 2 }] },
    { label: '2 Jungle Fire Beetles', members: [{ kind: 'fire_beetle', count: 2 }] },
  ],
  i1_bullywug_lake_f3: [
    { label: '3 Bullywug Marsh Warriors', members: [{ kind: 'lizard_man', count: 3 }] },
    { label: '3 Tadpole Stirges', members: [{ kind: 'stirge', count: 3 }] },
    { label: '2 Swamp Vipers', members: [{ kind: 'spitting_cobra', count: 2 }] },
    { label: '1 Fish-Paste Ochre Jelly', members: [{ kind: 'ochre_jelly', count: 1 }] },
  ],
  i1_yuan_ti_sanctum_f4: [
    { label: '2 Bugbear Guards & 1 Cobra', members: [{ kind: 'bugbear', count: 2 }, { kind: 'spitting_cobra', count: 1 }] },
    { label: '2 Trained Jungle Leopards', members: [{ kind: 'black_panther', count: 2 }] },
    { label: '2 Yuan-Ti Troglodyte Thralls', members: [{ kind: 'troglodyte', count: 2 }] },
    { label: '2 Carnivorous Estate Apes', members: [{ kind: 'white_ape', count: 2 }] },
  ],
};
