import type { SpellId } from '../engine/types';

export interface TreasureMapDef {
  id: string;
  title: string;
  q: number;
  r: number;
  clue: string;
  rewardGp: number;
  rewardItemId?: string;
  rewardScrollId?: SpellId;
  bonusOil?: number;
}

export const OVERWORLD_TREASURE_MAPS: TreasureMapDef[] = [
  {
    id: 'map_oakhaven_oak',
    title: 'The Miller’s Buried Strongbox',
    q: 7,
    r: 9,
    clue: 'Two leagues southeast of Oakhaven’s hearth, buried beneath three crooked oaks beside the south road.',
    rewardGp: 185,
    rewardItemId: 'boots_of_silence',
  },
  {
    id: 'map_barrow_crown',
    title: 'Barrow-Lord’s Silver Cache',
    q: 12,
    r: 6,
    clue: 'In the misty highlands two hexes west of the Sunken Barrow, where lightning split a standing stone.',
    rewardGp: 245,
    rewardItemId: 'sunblade_1',
  },
  {
    id: 'map_shrill_smuggler',
    title: 'River Shrill Smuggler’s Stash',
    q: 4,
    r: 9,
    clue: 'West of Oakhaven along the mossy forest bend just before the River Shrill turns south.',
    rewardGp: 215,
    rewardScrollId: 'invisibility',
    bonusOil: 2,
  },
  {
    id: 'map_swamp_idol',
    title: 'Marsh-King’s Sunken Reliquary',
    q: 19,
    r: 7,
    clue: 'North of the Borderlands Wilds, where bog-fog clings to willow roots above the mire.',
    rewardGp: 295,
    rewardItemId: 'ring_prot_1',
  },
  {
    id: 'map_desert_vault',
    title: 'Cynidicean Caravan Strongbox',
    q: 19,
    r: 11,
    clue: 'Deep in the sun-bleached dunes east of the Palm Oasis, marked by three bleached camel skulls.',
    rewardGp: 365,
    rewardItemId: 'frostbrand_2',
  },
  {
    id: 'map_elven_hollow',
    title: 'Sylvan Archer’s Hidden Quiver',
    q: 7,
    r: 3,
    clue: 'One league southwest of Kota-Hutan’s silver canopy, tucked inside a hollow yew-tree root.',
    rewardGp: 265,
    rewardItemId: 'elven_bow_1',
  },
];

export function getCompassBearing(fromQ: number, fromR: number, toQ: number, toR: number): string {
  const dq = toQ - fromQ;
  const dr = toR - fromR;
  if (dq === 0 && dr === 0) return 'RIGHT HERE!';
  const ns = dr < 0 ? 'N' : dr > 0 ? 'S' : '';
  const ew = dq > 0 ? 'E' : dq < 0 ? 'W' : '';
  return `${ns}${ew}`;
}
