import type { CampaignOverworldConfig } from '../../engine/campaignPack';
import { parseOverworldRows } from '../../core/overworldHelpers';

/**
 * 32x22 ASCII Hex Atlas of "The Shifting Sands" — faithfully adapted from hand-drawn regional map.
 * Every row is strictly 32 characters wide.
 *
 * Regions represented in terrain (unpopulated except Mari, ready to expand site-by-site):
 *  - North: Shadowed Spires (^ mountains & h foothills)
 *  - Northwest: Cedar Forest (f) flanking the upper river tributaries
 *  - Center NW -> SE: Great River (~) lined with fertile riverbanks & palms (., f), passing MARI (13,8)
 *  - Southwest: Scorched Sands (d) & central-south oasis basin (13,15)
 *  - Central-East & Far East: Sinhah Desert & Assuru Shu (d) + eastern oasis basin (26,11)
 *  - Southeast: Mists of Dur-Kur delta marshes (s) splitting south toward Uruk & east toward Xulnath
 */
export const SHIFTING_SANDS_OVERWORLD_ROWS: string[] = [
  'ff^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^', // r=0  Shadowed Spires mountain wall
  'fff~ff~f^^^^^^^^^^^^^^^^^^^^^^^^', // r=1  Twin northern tributaries & high peaks
  'ffff~ff~f^hhhhh^^hhhh^^^hhhhh^hh', // r=2  Foothills below the Shadowed Spires
  'fffff~f~fhhhhhhhhhhhhhhhhhhhhhhh', // r=3  Northern foothills & desert fringe
  'fffff~~ffddddddddddddddddddddddd', // r=4  Tributaries merge leaving the Cedar Forest
  'fffff.~fdddddddddddddddddddddddd', // r=5  Upper river valley & Sinhah Desert
  'fffff.~.dddddddddddddddddddddddd', // r=6  Cedar Forest western flank
  'ffff..~~.=dddddddddddddddddddddd', // r=7  River bends east toward Mari
  'ffff...~~..==ddddddddddddddddddd', // r=8  MARI (13,8) on the Great River bend!
  'fff.....~==..=dddddddddddddddddd', // r=9  Sinhah Desert & Assuru Shu to the east
  'fffdddd..~~..=dddddddddddddddddd', // r=10 River runs southeast through fertile palms
  'fffdddddd.~.ddddddddddddddffdddd', // r=11 Eastern oasis basin (26,11)
  'ffdddddddd~~.ddddddddddddd~fdddd', // r=12 Scorched Sands west, Sinhah east
  'ffddddddddd~fddddddddddddddddddd', // r=13 River nears the southern delta
  'ffdddddddddd~fdddddddddddddddddd', // r=14 Approach to the Mists of Dur-Kur
  'fdddddddddddff~ddddddddddddddddd', // r=15 Southern oasis basin (13,15) & delta mouth
  'fddddddddddd~ff~sssddddddddddddd', // r=16 Great River splits south & east!
  'fdddddddddddddf.~sssss~sssssssss', // r=17 Mists of Dur-Kur marshes & East branch -> Xulnath
  'dddddddddddddddd~ssssss~~~ssssss', // r=18 Delta channels & marsh reeds
  'dddddddddddddddd.~ssssssss~~~sss', // r=19 South channel -> Uruk, East channel -> Xulnath
  'dddddddddddddddd.~sssssssffss~~~', // r=20 Southern marshes & palms
  'dddddddddddddddd.~ssssssfffssss~', // r=21 Southern borderlands
];

export const SHIFTING_SANDS_OVERWORLD: CampaignOverworldConfig = {
  width: 32,
  height: 22,
  grid: parseOverworldRows(SHIFTING_SANDS_OVERWORLD_ROWS),
  townHexes: {
    mari: { q: 13, r: 8, isPort: true },
  },
  dungeonHexes: {},
  starterRevealedDungeons: [],
  initialRoadHexes: [
    [11, 8],
    [12, 8],
    [13, 8],
    [12, 9],
    [13, 9],
  ],
  caravanCargoLabels: [
    'Cedar Timber & Resin',
    'Saffron & River-Salt Crates',
    'Glazed Lapis Bricks & Glass',
    'Stamped Silver Shekels',
    'Date Wine & Sesame Oil',
  ],
  pois: [],
};
