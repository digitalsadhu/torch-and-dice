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
};
