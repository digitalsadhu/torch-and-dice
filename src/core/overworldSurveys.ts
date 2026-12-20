import { hashSeed, SeededRng } from '../engine/rng';
import { HexTerrain, MapPinIcon, MonsterKind } from '../engine/types';

export type SurveyOutcomeKind =
  | 'vantage_cairn'
  | 'trapper_cache'
  | 'wild_shrine'
  | 'map_milestone'
  | 'sunken_barrow'
  | 'monster_spoor'
  | 'rich_spring'
  | 'coastal_flotsam'
  | 'ranger_blazes'
  | 'quiet_vista';

export interface SurveyDiscoveryDef {
  kind: SurveyOutcomeKind;
  icon: string;
  name: string;
  description: string;
  terrains: HexTerrain[] | 'any';
  weight: number;
  regionalMonsters?: MonsterKind[];
}

export interface CartographyMilestoneDef {
  pct: number;
  title: string;
  rewardGp: number;
  rewardXpEach: number;
  rangerRep: number;
  crownRep: number;
}

export const CARTOGRAPHY_MILESTONES: CartographyMilestoneDef[] = [
  {
    pct: 25,
    title: 'Frontier Scout',
    rewardGp: 150,
    rewardXpEach: 100,
    rangerRep: 8,
    crownRep: 4,
  },
  {
    pct: 50,
    title: 'Master Wayfinder',
    rewardGp: 350,
    rewardXpEach: 250,
    rangerRep: 12,
    crownRep: 8,
  },
  {
    pct: 75,
    title: 'Grand Cartographer',
    rewardGp: 650,
    rewardXpEach: 450,
    rangerRep: 16,
    crownRep: 12,
  },
  {
    pct: 100,
    title: 'Atlas Sovereign',
    rewardGp: 1200,
    rewardXpEach: 800,
    rangerRep: 20,
    crownRep: 20,
  },
];

export const MAP_PIN_META: Record<MapPinIcon, { glyph: string; label: string; color: string }> = {
  danger: { glyph: '☠', label: 'Deadly / Return Later', color: '#ff6b6b' },
  loot: { glyph: '💎', label: 'Treasure / Cache', color: '#ffd859' },
  return: { glyph: '🗝', label: 'Locked / Unfinished', color: '#ffae47' },
  camp: { glyph: '🏕', label: 'Safe Camp / Spring', color: '#69e38a' },
  star: { glyph: '★', label: 'Point of Interest', color: '#62e5ff' },
};

export const OVERWORLD_SURVEY_CATALOG: SurveyDiscoveryDef[] = [
  {
    kind: 'vantage_cairn',
    icon: '⛰️',
    name: 'Ruined Watch-Cairn',
    description:
      'Atop a windswept ridge stands a collapsed frontier signal-cairn. Climbing its mossy stones gives a commanding panorama across the surrounding leagues!',
    terrains: ['hills', 'mountain', 'plains', 'desert'],
    weight: 16,
  },
  {
    kind: 'trapper_cache',
    icon: '🎒',
    name: 'Hidden Trapper’s Cache',
    description:
      'Tucked beneath an overturned root-ball sits a waxed canvas supply bundle marked with old ranger notches — forgotten by a winter expedition.',
    terrains: ['forest', 'plains', 'road', 'hills'],
    weight: 16,
  },
  {
    kind: 'wild_shrine',
    icon: '⛩️',
    name: 'Overgrown Boundary Wayshrine',
    description:
      'Wild ivy drapes an ancient stone wayside altar carved with faded traveler blessings. A cool hush settles over the glade.',
    terrains: ['forest', 'hills', 'swamp', 'desert', 'plains'],
    weight: 13,
  },
  {
    kind: 'map_milestone',
    icon: '🗺️',
    name: 'Weathered Survey Obelisk',
    description:
      'A half-buried brass survey marker holds a rusted copper tube stuffed with old ink charts of uncharted ruins far off the highway!',
    terrains: 'any',
    weight: 12,
  },
  {
    kind: 'sunken_barrow',
    icon: '⚱️',
    name: 'Sunken Frontier Barrow',
    description:
      'Weather-worn capstones jut from the earth above an ancient burial mound. No guardians stir inside — only tarnished silver coins and a forgotten offering.',
    terrains: ['hills', 'swamp', 'desert', 'mountain'],
    weight: 13,
  },
  {
    kind: 'monster_spoor',
    icon: '🐾',
    name: 'Fresh Monster Spoor & Lair Signs',
    description:
      'Your scouts track clawed prints, shed scales, and half-eaten prey across the brush — studying the signs reveals priceless anatomical weaknesses!',
    terrains: ['forest', 'swamp', 'mountain', 'hills', 'desert'],
    weight: 14,
    regionalMonsters: ['owlbear', 'troll', 'basilisk', 'werewolf', 'lizard_man', 'ogre', 'giant_spider', 'gargoyle'],
  },
  {
    kind: 'rich_spring',
    icon: '🌿',
    name: 'Hidden Spring & Wild Orchards',
    description:
      'A sheltered hollow feeds a crystal spring ringed with wild berries, edible roots, and clean cold water.',
    terrains: ['forest', 'plains', 'mountain', 'desert'],
    weight: 14,
  },
  {
    kind: 'coastal_flotsam',
    icon: '⚓',
    name: 'Drifting Wreckage & Tide-Cache',
    description:
      'Splintered hull planks and a corked sea-chest bob along the shoals — salvage from a merchant caravel lost in last season’s squall.',
    terrains: ['coast', 'river', 'deep_sea'],
    weight: 28,
  },
  {
    kind: 'ranger_blazes',
    icon: '🏹',
    name: 'Old Ranger Trail Blazes',
    description:
      'Silver-bark carvings mark an old Rangers’ Lodge patrol route, revealing safe landmarks and pointing toward hidden ruins.',
    terrains: ['forest', 'hills', 'road', 'plains'],
    weight: 13,
  },
  {
    kind: 'quiet_vista',
    icon: '🧭',
    name: 'Charted Wilderness Vantage',
    description:
      'No hidden ruins lie on this exact league, but your band carefully sketches ridge lines, water crossings, and sightlines onto the expedition atlas.',
    terrains: 'any',
    weight: 14,
  },
];

export function rollHexSurveyDiscovery(
  worldSeed: number,
  q: number,
  r: number,
  terrain: HexTerrain,
  hasScoutBonus: boolean
): SurveyDiscoveryDef {
  const rng = new SeededRng(hashSeed(worldSeed, `survey:${q}:${r}`));
  const pool = OVERWORLD_SURVEY_CATALOG.filter(
    (d) => d.terrains === 'any' || d.terrains.includes(terrain)
  );
  // Skilled scouts sharply reduce "empty vista" results so surveying feels extra rewarding!
  const weighted = pool.map((d) => ({
    def: d,
    w: d.kind === 'quiet_vista' && hasScoutBonus ? Math.max(3, Math.floor(d.weight * 0.35)) : d.weight,
  }));
  const total = weighted.reduce((sum, x) => sum + x.w, 0);
  let pick = rng.next() * total;
  for (const item of weighted) {
    pick -= item.w;
    if (pick <= 0) return item.def;
  }
  return weighted[0].def;
}
