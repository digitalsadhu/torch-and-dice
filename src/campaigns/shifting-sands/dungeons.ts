import type { WanderingGroupEntry } from '../../engine/types';
import type { BossDef, FloorBlueprint, FloorNarrationScript } from '../../engine/campaignPack';

/**
 * Handcrafted Floor 1 Blueprint for "Tomb of the Sun-Jackal" (28x18).
 * Symbols:
 *   # sandstone wall   . floor   + door   S secret door   B brazier
 *   < stairs up        > stairs down      T trap          K locked chest
 *   * relic chest      s skeleton         h ghoul         p giant spider
 */
export const SHIFTING_SANDS_BLUEPRINTS: Record<string, FloorBlueprint> = {
  ss_jackal_tomb_f1: {
    id: 'ss_jackal_tomb_f1',
    name: 'Antechamber of the Sun-Jackal',
    defaultRelicId: 'ss_sandstone_tablet',
    rows: [
      '############################',
      '#....#......##......#...*..#',
      '#.<..+..B...++..s...S..B...#',
      '#....#......##......#......#',
      '##+######+########+#########',
      '#....#....T....#....#......#',
      '#.p..+.........+....+..s...#',
      '#....#....B....#....#......#',
      '######....#....######+######',
      '#....+....#....+....#......#',
      '#.K..#....#....#..h.#..B...#',
      '#....#....#....#....#......#',
      '######+####....###+####+####',
      '#.........#........#.......#',
      '#..B..s...+....B...+...>...#',
      '#.........#..h.....#.......#',
      '#.........#........#.......#',
      '############################',
    ],
  },
};

export const SHIFTING_SANDS_BOSSES: Record<string, BossDef> = {
  ss_sovereign_khamet: {
    id: 'ss_sovereign_khamet',
    kind: 'skeleton',
    name: 'Sovereign Khamet, Jackal-Priest',
    hp: 26,
    ac: 15,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 450,
    morale: 11,
    undead: true,
    unholy: true,
    hitDice: 3,
    isDungeonLord: true,
  },
};

export const SHIFTING_SANDS_WANDERING: Record<string, WanderingGroupEntry[]> = {
  ss_jackal_tomb_f1: [
    {
      label: 'Tomb-Guard Skeletons',
      members: [{ kind: 'skeleton', count: 3 }],
    },
    {
      label: 'Sand-Crawling Spiders',
      members: [{ kind: 'giant_spider', count: 2 }],
    },
    {
      label: 'Embalmed Tomb Ghouls',
      members: [{ kind: 'ghoul', count: 2 }],
    },
  ],
};

export const SHIFTING_SANDS_ROOM_NARRATIONS: Record<string, FloorNarrationScript> = {
  ss_jackal_tomb_f1: {
    moduleTag: 'TOMB OF THE SUN-JACKAL · FL 1',
    entry: {
      title: 'The Wind-Scoured Portico',
      icon: '🏜️',
      major: true,
      text: 'Dry desert wind hisses down the sandstone steps behind you. Ahead, bronze jackal braziers still smell of myrrh and ancient resin, and faint chisel marks reveal gilded hieroglyphs half-buried in drifted sand.',
    },
    descent: {
      title: 'Stair of the Solar Procession',
      icon: '☀️',
      text: 'A broad sandstone stair spirals downward into cool, breathless darkness. Frescoes of a jackal-masked priest holding aloft a burning golden disc line the descent.',
    },
    chambers: [
      {
        title: 'Hall of Painted Pillars',
        icon: '🏛️',
        text: 'Twin rows of ochre-painted pillars support a ceiling speckled with faded lapis stars. Sand trickles steadily from a hairline crack overhead.',
      },
      {
        title: 'Embalmer’s Side-Vault',
        icon: '🏺',
        text: 'Canopic jars of alabaster and cracked amphorae sit on stone shelves. Something dry scrapes softly behind the far alcove.',
      },
    ],
  },
};
