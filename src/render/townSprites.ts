/**
 * Crisp 16x16 programmatic 8-bit pixel-art sprites for the Town Hub:
 * cobblestones, dirt paths, twilight grass, pine trees, street lanterns,
 * weapon racks, barrels, gravestones, construction plots, herb gardens, and townsfolk.
 */

export type TownSpriteKey =
  | 'grass_0'
  | 'grass_1'
  | 'grass_flower'
  | 'cobble_0'
  | 'cobble_1'
  | 'dirt_path'
  | 'fence_h'
  | 'keep_battlement'
  | 'pine_tree'
  | 'lantern_post'
  | 'barrel_stack'
  | 'weapon_rack'
  | 'gravestone'
  | 'gravestone_named'
  | 'empty_plot'
  | 'herb_garden'
  | 'guard'
  | 'villager_a'
  | 'villager_b'
  | 'notice_board'
  | 'road_signpost';

const PAL: Record<string, string> = {
  '.': '',
  k: '#0e131b',
  g: '#1a2f2a', // dusk grass base
  G: '#233f36', // dusk grass highlight
  t: '#132420', // dusk grass shadow
  f: '#335c45', // pine mid
  F: '#477a58', // pine light
  e: '#193b2e', // pine dark
  s: '#323c4f', // cobble mid
  S: '#46536b', // cobble light
  d: '#202736', // cobble dark
  p: '#594838', // dirt mid
  P: '#705b47', // dirt light
  q: '#423428', // dirt dark
  w: '#6e4729', // wood dark
  W: '#99663c', // wood light
  y: '#d9a441', // gold/thatch mid
  Y: '#ffe180', // lantern bright
  o: '#e87f2c', // lantern orange
  i: '#98a6bd', // iron mid
  I: '#dae3f0', // iron bright
  r: '#c73e3e', // crimson banner/flower
  b: '#4c80c9', // blue cloth/flower
  m: '#9c68c9', // purple herb
  c: '#e3bd9b', // skin
};

function bake(rows: string[]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < 16; y++) {
    const r = rows[y] ?? '';
    for (let x = 0; x < 16; x++) {
      const col = PAL[r[x]];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

const RAW_TOWN_SPRITES: Record<TownSpriteKey, string[]> = {
  grass_0: [
    'gggggggggggggggg',
    'ggGggggggggtgggg',
    'gggggggggggggggg',
    'gggggtggggggGggg',
    'gggggggggggggggg',
    'gggtgggggggggggg',
    'gggggggGgggggggg',
    'ggggggggggggtggg',
    'gggggggggggggggg',
    'gGgggggggggggggg',
    'gggggggggtgggggg',
    'gggggGgggggggggg',
    'ggggggggggggGggg',
    'gggtgggggggggggg',
    'gggggggggGgggggg',
    'gggggggggggggggg',
  ],
  grass_1: [
    'gggggggggggggggg',
    'ggggGggggggggggg',
    'gggtGggggggggtgg',
    'ggggggggggGggggg',
    'gggggggggggggggg',
    'ggggggggggggGggg',
    'ggGggggtgggggggg',
    'gggggggggggggggg',
    'gggggggtggggGggg',
    'gggggggggggggggg',
    'gggtgggggggggggg',
    'ggggggggGggggggg',
    'gggggggggggggtgg',
    'gGgggggggggggggg',
    'gggggtgggggggggg',
    'gggggggggggggggg',
  ],
  grass_flower: [
    'gggggggggggggggg',
    'gggggggggggggggg',
    'gggGgggggggggggg',
    'ggGYGggggggggggg',
    'gggGggggggggtggg',
    'gggggggggggggggg',
    'ggggggggggbggggg',
    'gggggggggbYbgggg',
    'ggggggggggbggggg',
    'gggtgggggggggggg',
    'gggggggggggggggg',
    'gggggrgggggggggg',
    'gggggGggggggGggg',
    'gggggggggggggggg',
    'gggggggggtgggggg',
    'gggggggggggggggg',
  ],
  cobble_0: [
    'dSSSSSSddSSSSSSd',
    'dSssssSddSssssSd',
    'dSssssSddSssssSd',
    'dSssssSddSssssSd',
    'dddddddddddddddd',
    'SSSddSSSSSSddSSS',
    'ssSddSssssSddSss',
    'ssSddSssssSddSss',
    'ssSddSssssSddSss',
    'dddddddddddddddd',
    'dSSSSSSddSSSSSSd',
    'dSssssSddSssssSd',
    'dSssssSddSssssSd',
    'dSssssSddSssssSd',
    'dSssssSddSssssSd',
    'dddddddddddddddd',
  ],
  cobble_1: [
    'dSSSSSSddSSSSSSd',
    'dSssssSddSssssSd',
    'dSsgssSddSssssSd',
    'dSssssSddSssssSd',
    'dddddddddddddddd',
    'SSSddSSSSSSddSSS',
    'ssSddSssssSddSss',
    'ssSddSssdsSddSss',
    'ssSddSssssSddSss',
    'dddddddddddddddd',
    'dSSSSSSddSSSSSSd',
    'dSssssSddSssssSd',
    'dSssssSddSsgssSd',
    'dSssssSddSssssSd',
    'dSssssSddSssssSd',
    'dddddddddddddddd',
  ],
  dirt_path: [
    'pppppppppppppppp',
    'ppPppppppqpppppp',
    'ppppppppppppPppp',
    'ppppqppppppppppp',
    'ppppppppPppppppp',
    'pPppppppppppqppp',
    'pppppppppppppppp',
    'ppppppqppppPpppp',
    'ppqppppppppppppp',
    'ppppppppppqppppp',
    'ppppPppppppppppp',
    'ppppppppppppPppp',
    'ppqppppppPpppppp',
    'ppppppppppppqppp',
    'ppppPppppppppppp',
    'pppppppppppppppp',
  ],
  fence_h: [
    '................',
    '................',
    '................',
    '................',
    '..kk........kk..',
    '.kWWk......kWWk.',
    'kWWWWkkkkkkWWWWk',
    'kwwwwWWWWWWwwwwk',
    '.kWWk......kWWk.',
    'kWWWWkkkkkkWWWWk',
    'kwwwwWWWWWWwwwwk',
    '.kWWk......kWWk.',
    '.kwwk......kwwk.',
    '..kk........kk..',
    '................',
    '................',
  ],
  keep_battlement: [
    'kkkk..kkkk..kkkk',
    'kSSk..kSSk..kSSk',
    'ksskkkksskkkkssk',
    'kSSSSSSSSSSSSSSk',
    'kssssssssssssssk',
    'kssddssssssddssk',
    'kssssssssssssssk',
    'kkkkkkkkkkkkkkkk',
    'kSSSSkSSSSSSkSSk',
    'kssssksssssskssk',
    'kddddkddddddkddk',
    'kkkkkkkkkkkkkkkk',
    'kSSkSSSSSSkSSSSk',
    'kssksssssskssssk',
    'kddkddddddkddddk',
    'kkkkkkkkkkkkkkkk',
  ],
  pine_tree: [
    '.......kk.......',
    '......kFFk......',
    '.....kFffFk.....',
    '....kFffffFk....',
    '.....kfeefk.....',
    '....kFFffFFk....',
    '...kFffffffFk...',
    '..kFffefffefFk..',
    '....kkfeeekk....',
    '...kFFffffFFk...',
    '..kFffffffffFk..',
    '.kFffeffffeffFk.',
    '..kkeeeeeeeeekk.',
    '......kwwk......',
    '......kWWk......',
    '.....kkkkkk.....',
  ],
  lantern_post: [
    '......kkkk......',
    '.....kiiii k....'.replace(' ', 'i'),
    '.....kiYYik.....',
    '.....kYooYk.....',
    '.....kiYYik.....',
    '......kddk......',
    '.......kd.......',
    '.......kd.......',
    '.......kd.......',
    '.......kd.......',
    '.......kd.......',
    '.......kd.......',
    '......kddk......',
    '.....kddddk.....',
    '.....kkkkkk.....',
    '................',
  ],
  barrel_stack: [
    '................',
    '....kkkkkk......',
    '...kWWWWWWk.....',
    '...kiiiiii k....'.replace(' ', 'i'),
    '...kWwWwWWk.....',
    '...kiiiiii k....'.replace(' ', 'i'),
    '.kkkkkkkkkkkk...',
    'kWWWWWkWWWWWWk..',
    'kiiiiikiiiiii k.'.replace(' ', 'i'),
    'kWwWwWkWwWwWWk..',
    'kWwWwWkWwWwWWk..',
    'kiiiiikiiiiii k.'.replace(' ', 'i'),
    'kwwwwwkwwwwwwk..',
    '.kkkkk.kkkkkk...',
    '................',
    '................',
  ],
  weapon_rack: [
    '................',
    '...I....I...I...',
    '...I...II...I...',
    '..kIk.kIIk.kIk..',
    '.kWWWWWWWWWWWWk.',
    '.kWkwWkwWWkwWWk.',
    '..kWk..I...kWk..',
    '..kWk.kIk..kWk..',
    '..kWk.kIk..kWk..',
    '..kWk.krrk.kWk..',
    '..kWk.krYk.kWk..',
    '..kWk.krrk.kWk..',
    '.kWWWWWWWWWWWWk.',
    '.kwwk......kwwk.',
    '..kk........kk..',
    '................',
  ],
  gravestone: [
    '................',
    '................',
    '.....kkkkkk.....',
    '....kSSSSSSk....',
    '...kSssssssSk...',
    '...kSssddssSk...',
    '...kSsddddsSk...',
    '...kSssddssSk...',
    '...kSssddssSk...',
    '...kSssssssSk...',
    '...kSssssssSk...',
    '...kSddddddSk...',
    '..kGGGGGGGGGGk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ],
  gravestone_named: [
    '................',
    '.....kkkkkk.....',
    '....kIIIIIIk....',
    '...kISSSSSSIk...',
    '...kISsYYSsIk...',
    '...kISssssSIk...',
    '...kISsddssIk...',
    '...kISssssSIk...',
    '...kISsddssIk...',
    '...kISssssSIk...',
    '...kISddddSIk...',
    '..kGGrrGGrrGGk..',
    '..kGGGGGGGGGGk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ],
  empty_plot: [
    '................',
    '..kk........kk..',
    '.kWWk......kWWk.',
    '.kwwk......kwwk.',
    '..kk........kk..',
    '.....kkkkkk.....',
    '....kWWWWWWk....',
    '....kwwWWwwk....',
    '....kWWWWWWk....',
    '.....kkkkkk.....',
    '..kk........kk..',
    '.kWWk......kWWk.',
    '.kwwk......kwwk.',
    '..kk........kk..',
    '................',
    '................',
  ],
  herb_garden: [
    '................',
    '..kkkkkkkkkkkk..',
    '.kWWWWWWWWWWWWk.',
    '.kWqqqqqqqqqqWk.',
    '.kWqFFqmmqFFqWk.',
    '.kWqffqmmqffqWk.',
    '.kWqqqqqqqqqqWk.',
    '.kWqmmqFFqYYqWk.',
    '.kWqmmqffqffqWk.',
    '.kWqqqqqqqqqqWk.',
    '.kWWWWWWWWWWWWk.',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
    '................',
  ],
  guard: [
    '.....kkkkkk.....',
    '....kIIIIIIk...I',
    '....kIiiiiIk...I',
    '....kIkcckIk...I',
    '....kkcccckk...W',
    '...kkrrrrrrkk..W',
    '..kIIkrrrrkIIk.W',
    '..kIikrrYrkiiW..',
    '...kkrrrrrrkkW..',
    '....kddddddk.W..',
    '....kddkkddk.W..',
    '....kii..iik....',
    '....kww..wwk....',
    '....kkk..kkk....',
    '................',
    '................',
  ],
  villager_a: [
    '................',
    '.....kkkkkk.....',
    '....kWWWWWWk....',
    '....kWccccWk....',
    '....kkcccckk....',
    '...kkbbbbbbkk...',
    '..kbbkbbbbkbbk..',
    '..kcckbbbbkcck..',
    '...kkbbbbbbkk...',
    '....kbbbbbbk....',
    '....kwwkkwwk....',
    '....kww..wwk....',
    '....kdd..ddk....',
    '....kkk..kkk....',
    '................',
    '................',
  ],
  villager_b: [
    '................',
    '.....kkkkkk.....',
    '....kyyyyyyk....',
    '....kyccccyk....',
    '....kkcccckk....',
    '...kkffffffkk...',
    '..kffkffffkffk..',
    '..kcckffffkcck..',
    '...kkffffffkk...',
    '....kwwwwwwk....',
    '....kwwkkwwk....',
    '....kdd..ddk....',
    '....kww..wwk....',
    '....kkk..kkk....',
    '................',
    '................',
  ],
  notice_board: [
    '................',
    '..kkkkkkkkkkkk..',
    '.kWWWWWWWWWWWWk.',
    '.kWwwwwwwwwwwWk.',
    '.kWwkYYkwkIIkWk.',
    '.kWwkYrkwkIikWk.',
    '.kWwkYYkwkIIkWk.',
    '.kWwwkkwwwkkwWk.',
    '.kWwkIIkwkYYkWk.',
    '.kWwkIikwkYrkWk.',
    '.kWwwwwwwwwwwWk.',
    '.kWWWWWWWWWWWWk.',
    '...kWk....kWk...',
    '...kwk....kwk...',
    '..kkkk....kkkk..',
    '................',
  ],
  road_signpost: [
    '......kkkk......',
    '.....kWWWWk.....',
    '..kkkkkkkkkkkk..',
    '.kWWWWWWWWWWWWk.',
    'kWWyyyyWWyyyyWWk',
    '.kWWWWWWWWWWWWk.',
    '..kkkkkWWkkkkk..',
    '.....kWWWWkkkk..',
    '.....kWWyyyyWWk.',
    '.....kWWWWWWWWWk',
    '.....kWWWWkkkk..',
    '......kWWk......',
    '......kwwk......',
    '......kwwk......',
    '.....kSSSSk.....',
    '.....kkkkkk.....',
  ],
};

let cachedTownSprites: Record<TownSpriteKey, HTMLCanvasElement> | null = null;

export function getTownSprites(): Record<TownSpriteKey, HTMLCanvasElement> {
  if (cachedTownSprites) return cachedTownSprites;
  const out = {} as Record<TownSpriteKey, HTMLCanvasElement>;
  for (const key of Object.keys(RAW_TOWN_SPRITES) as TownSpriteKey[]) {
    out[key] = bake(RAW_TOWN_SPRITES[key]);
  }
  cachedTownSprites = out;
  return out;
}
