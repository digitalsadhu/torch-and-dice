import { BiomeId, MonsterKind } from '../engine/types';

export interface BiomeDef {
  id: BiomeId;
  label: string;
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
    tileTint: 'rgba(30, 50, 90, 0.08)',
    torchTintRgb: '255, 166, 66',
    fogColor: 'rgba(7, 10, 18, 0.72)',
    wanderingPool: ['goblin', 'skeleton', 'ghoul'],
  },
  cavern: {
    id: 'cavern',
    label: 'Red Ravine Caverns',
    tileTint: 'rgba(138, 78, 36, 0.16)',
    torchTintRgb: '255, 148, 54',
    fogColor: 'rgba(18, 11, 8, 0.74)',
    wanderingPool: ['goblin', 'goblin_archer', 'orc', 'giant_spider'],
  },
  ruins: {
    id: 'ruins',
    label: 'Sunken Mossy Ruins',
    tileTint: 'rgba(36, 102, 74, 0.15)',
    torchTintRgb: '220, 212, 110',
    fogColor: 'rgba(7, 16, 14, 0.74)',
    wanderingPool: ['skeleton', 'ghoul', 'giant_spider', 'orc'],
  },
  pit: {
    id: 'pit',
    label: 'Misty Abyss of Palimdybis',
    tileTint: 'rgba(74, 42, 110, 0.17)',
    torchTintRgb: '235, 168, 255',
    fogColor: 'rgba(13, 8, 22, 0.78)',
    wanderingPool: ['cultist_gray', 'octo_mass', 'pit_person', 'toan'],
  },
  quasqueton: {
    id: 'quasqueton',
    label: 'Caverns of Quasqueton',
    tileTint: 'rgba(32, 46, 68, 0.14)',
    torchTintRgb: '255, 182, 92',
    fogColor: 'rgba(10, 14, 22, 0.75)',
    wanderingPool: ['kobold', 'goblin', 'orc', 'giant_rat', 'giant_centipede', 'troglodyte', 'stirge'],
  },
  borderlands_wilds: {
    id: 'borderlands_wilds',
    label: 'Borderlands Fens & Forest',
    tileTint: 'rgba(34, 86, 44, 0.16)',
    torchTintRgb: '245, 210, 120',
    fogColor: 'rgba(10, 18, 12, 0.72)',
    wanderingPool: ['bandit', 'giant_spider', 'lizard_man', 'stirge', 'kobold'],
  },
  caves_of_chaos: {
    id: 'caves_of_chaos',
    label: 'The Caves of Chaos',
    tileTint: 'rgba(116, 56, 36, 0.16)',
    torchTintRgb: '255, 152, 66',
    fogColor: 'rgba(18, 10, 10, 0.76)',
    wanderingPool: ['kobold', 'goblin', 'orc', 'hobgoblin', 'gnoll', 'bugbear', 'stirge', 'zombie'],
  },
  silver_palace: {
    id: 'silver_palace',
    label: 'Palace of the Silver Princess',
    tileTint: 'rgba(136, 42, 66, 0.15)',
    torchTintRgb: '255, 198, 212',
    fogColor: 'rgba(22, 9, 18, 0.74)',
    wanderingPool: ['orc', 'giant_rat', 'stirge', 'cave_locust', 'troglodyte', 'zombie', 'spitting_cobra'],
  },
  lost_city: {
    id: 'lost_city',
    label: 'The Lost City of Cynidicea',
    tileTint: 'rgba(156, 114, 46, 0.16)',
    torchTintRgb: '255, 194, 88',
    fogColor: 'rgba(20, 14, 7, 0.76)',
    wanderingPool: ['giant_centipede', 'cave_locust', 'hobgoblin', 'spitting_cobra', 'bandit', 'thoul', 'goblin'],
  },
  horror_hill: {
    id: 'horror_hill',
    label: 'The Steaming Hill & Red Dragon Caverns',
    tileTint: 'rgba(54, 92, 68, 0.16)',
    torchTintRgb: '255, 168, 92',
    fogColor: 'rgba(14, 18, 16, 0.76)',
    wanderingPool: ['hobgoblin', 'goblin', 'steam_weevil', 'piranha_bird', 'giant_rat', 'stirge', 'berserker'],
  },
  city_streets: {
    id: 'city_streets',
    label: 'Specularum Streets, Cellars & Veiled Chambers',
    tileTint: 'rgba(58, 72, 102, 0.14)',
    torchTintRgb: '255, 198, 108',
    fogColor: 'rgba(10, 13, 24, 0.74)',
    wanderingPool: ['bandit', 'giant_rat', 'kobold', 'hobgoblin', 'zombie'],
  },
};
