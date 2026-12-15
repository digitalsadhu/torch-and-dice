import {
  BrazierEntity,
  ChestEntity,
  DungeonFloor,
  DungeonNpcEntity,
  MonsterEntity,
  MonsterKind,
  PropEntity,
  RoomRect,
  TileKind,
  TrapEntity,
} from '../engine/types';
import { createLootItem, makeId, spawnMonster } from '../engine/bxRules';
import { hashSeed, SeededRng } from '../engine/rng';
import { instantiateNamedItem } from './items';
import { spawnNamedBoss } from './bosses';

/**
 * Handcrafted ASCII Floor Blueprint System!
 * World-builders can author classic D&D module-style floors in plain ASCII:
 *   ' ' = void           '#' = stone wall       '.' = floor
 *   '+' = wooden door    'L' = locked door      'S' = secret door
 *   'G' = iron portcullis gate (see-through, opened by nearest 'V' lever!)
 *   '<' = stairs up      '>' = stairs down      'B' = warm brazier
 *   'C' = treasure chest 'K' = locked vault     '*' = quest relic / rare vault chest
 *   'T' = pit trap       'P' = poison trap      'A' = gas vent trap
 *   'O' = oil barrel     'N' = clue note        'F' = shrine/fountain
 *   'V' = portcullis lever 'k' = iron key cache
 *   'g' = goblin         'a' = goblin archer    's' = skeleton
 *   'o' = orc            'h' = ghoul            'p' = giant spider
 *   'U' = ogre           'X' = Floor Boss (uses blueprint/floorSpec bossId)
 */
export interface FloorBlueprint {
  id: string;
  name: string;
  defaultBossId?: string;
  defaultRelicId?: string;
  notes?: string[];
  rows: string[];
}

export const FLOOR_BLUEPRINTS: Record<string, FloorBlueprint> = {
  /**
   * Classic B2 "Caves of Chaos" inspired layout:
   * South ravine entry splits West (Goblin Lair + Secret Back Tunnel) and East (Orc Watchpost),
   * converging on Vex the Ravine Chieftain's central war-hall and stairs down to the Deep Caverns.
   */
  ravine_of_chaos_f1: {
    id: 'ravine_of_chaos_f1',
    name: 'Mouth of the Red Ravine',
    defaultBossId: 'vex_goblin_chief',
    notes: [
      'Scout’s chalk note: "West warren hides a secret tunnel behind the north wall, and oil casks sit near Vex’s guards — ignite them!"',
    ],
    rows: [
      '                                    ',
      '   #########         #########      ',
      '   #B..a..K#         #K..o..B#      ',
      '   #.g.O.g.###########..o.a..#      ',
      '   #.......+....T....+.......#      ',
      '   ####S#################+####      ',
      '      #.#               #.#         ',
      '   ####+####         ####+####      ',
      '   #C..g..B#         #B..X..*#      ',
      '   #.k.g...#         #.a.O.g.#      ',
      '   #.......#         #...>...#      ',
      '   ####+####         ####L####      ',
      '      #.#               #.#         ',
      '      #.#################.#         ',
      '      #....A..............#         ',
      '      ######.##############         ',
      '           #.#                      ',
      '        ####+####                   ',
      '        #B..N..B#                   ',
      '        #...<...#                   ',
      '        #.......#                   ',
      '        #########                   ',
      '                                    ',
    ],
  },

  /**
   * Classic Barrow King's Sanctum (Floor 3 of Sunken Barrow Ruins):
   * Symmetrical crypt nave with flanking undead alcoves, a locked reliquary holding
   * the Amulet of the Dawn, and Krell the Barrow Wight awaiting at the northern altar.
   */
  sunken_barrow_f3: {
    id: 'sunken_barrow_f3',
    name: 'Sanctum of the Barrow Wight',
    defaultBossId: 'krell_barrow_wight',
    defaultRelicId: 'amulet_of_dawn',
    notes: [
      'Abbot’s warning: "The side alcoves hold the Sanctum Key and a sacred font — beware the vents along the nave!"',
    ],
    rows: [
      '                                  ',
      '          #############           ',
      '          #B....*....B#           ',
      '          #...s.X.s...#           ',
      '          #..O.....O..#           ',
      '          ######L######           ',
      '               #.#                ',
      '   #######    ##.##    #######    ',
      '   #B.h.C######...######K.h.B#    ',
      '   #.ks..+..T.......A..+..sF.#    ',
      '   #.....######...######.....#    ',
      '   #######    ##.##    #######    ',
      '               #.#                ',
      '          ######+######           ',
      '          #B...N.....B#           ',
      '          #.....<.....#           ',
      '          #...........#           ',
      '          #############           ',
      '                                  ',
    ],
  },

  /**
   * FLAGSHIP MEGADUNGEON — THE FORGOTTEN UNDERKEEP (4 Interconnected Handcrafted Levels!)
   * Level 1: The Abandoned Mines — Loopable tunnels, barred shortcut portcullis + lever,
   * goblin miners (parley/bribe!) vs. restless skeletons, oil casks, iron key & secret tunnel.
   */
  underkeep_f1: {
    id: 'underkeep_f1',
    name: 'Underkeep L1: The Abandoned Mines',
    notes: [
      'Foreman’s ledger: "Pull the north gallery winch (V) to raise the iron shortcut portcullis back to the mine entrance! Goblin scavengers hold the west drift — rations calm them faster than steel."',
    ],
    rows: [
      '                                    ',
      '     ##########      ##########     ',
      '     #B..K...C#      #B..V...>#     ',
      '     #...o....########..g..O..#     ',
      '     #........+..L.T.+........#     ',
      '     ####S######.#####+########     ',
      '        #.#    #.#   #.#            ',
      '   ######+###  #.#  ##+#######      ',
      '   #B.g..O..#  #.#  #..s..F.B#      ',
      '   #.k...a..####G####...p....#      ',
      '   #..g.....+.......+....s...#      ',
      '   #############.#############      ',
      '               #.#                  ',
      '          ######+######             ',
      '          #B.........B#             ',
      '          #..N..<.....#             ',
      '          #...........#             ',
      '          #############             ',
      '                                    ',
    ],
  },

  /**
   * Level 2: The Goblin Warrens — Classic OSR Faction Playground!
   * Organized Goblinoid war-hall (West) bordering a breached Undead catacomb (East).
   * Parley/Incite the Goblins against the Undead, sneak the secret smuggler drift, or pull the shortcut lever!
   */
  underkeep_f2: {
    id: 'underkeep_f2',
    name: 'Underkeep L2: The Goblin Warrens',
    defaultRelicId: 'boots_of_silence',
    notes: [
      'Captured map: "Orcs & Goblins fortify the west barracks against tomb-dead pouring from the east breach! Offer gold or rations to incite a war—or slip through the north-west secret drift."',
    ],
    rows: [
      '                                    ',
      '           #############            ',
      '           #B..*...V..B#            ',
      '           #...o...>...#            ',
      '           #.....O.....#            ',
      '           ######L######            ',
      '                #.#                 ',
      '   #########   ##.##   #########    ',
      '   #B.g.a.C#####...#####K.h.F.B#    ',
      '   #.o..O..+....T.A....+..s..k.#    ',
      '   #..g....#####.G.#####...s...#    ',
      '   ####S####   ##.##   #########    ',
      '      #.#       #.#                 ',
      '      #.#########.#                 ',
      '      #...........#                 ',
      '      ######+######                 ',
      '          #B...B#                   ',
      '          #.N<..#                   ',
      '          #######                   ',
      '                                    ',
    ],
  },

  /**
   * Level 3: The Drowned Temple — Cistern shrines, gas vents, Ogre guardian & Heavy Golden Sun Idol!
   */
  underkeep_f3: {
    id: 'underkeep_f3',
    name: 'Underkeep L3: The Drowned Temple',
    defaultRelicId: 'golden_sun_idol',
    notes: [
      'Drowned tablet: "The Golden Sun Idol (420 cn) rests in the northern sanctum behind a brute Ogre—parley with food or lure it onto the nave vents! Find the Temple Key in the west cistern."',
    ],
    rows: [
      '                                    ',
      '           #############            ',
      '           #B..*...>...#            ',
      '           #..O..U..V..#            ',
      '           #...........#            ',
      '           ######L######            ',
      '                #.#                 ',
      '   #########   ##.##   #########    ',
      '   #B.p.k.F#####...#####K.h.C.B#    ',
      '   #...O...+...A...T...+..s..h.#    ',
      '   #..p....#####.G.#####.......#    ',
      '   #########   ##.##   ####S####    ',
      '                #.#       #.#       ',
      '           ######.#########.#       ',
      '           #......A.........#       ',
      '           ######+###########       ',
      '           #B......B#               ',
      '           #.N..<...#               ',
      '           ##########               ',
      '                                    ',
    ],
  },

  /**
   * Level 4: The Ancient Crypt — Flagship Tomb of Malakor, Underkeep Lich-Lord!
   * Mundane steel deals half damage to Wights — bring Silvered or Magic blades & ignite the throne oil casks!
   */
  underkeep_f4: {
    id: 'underkeep_f4',
    name: 'Underkeep L4: The Ancient Crypt',
    defaultBossId: 'malakor_underkeep_lord',
    defaultRelicId: 'lantern_revealing',
    notes: [
      'Final testament: "Malakor shrugs off ordinary iron! Wield Silvered or Magic steel, ignite the oil casks flanking his throne, and search the east crypt masonry for a hidden reliquary!"',
    ],
    rows: [
      '                                    ',
      '          ###############           ',
      '          #B.....*.....B#           ',
      '          #...s..X..s...#           ',
      '          #..O.......O..#           ',
      '          #######L#######           ',
      '                #.#                 ',
      '   ########    ##.##    ########    ',
      '   #B.h.kF######...######C.h..B#    ',
      '   #..s...+..T.......A..+..s...#    ',
      '   #......######...######...K..#    ',
      '   ########    ##.##    ###S####    ',
      '                #.#       #.#       ',
      '          #######.#########.#       ',
      '          #B................#       ',
      '          #..N..<...........#       ',
      '          ###################       ',
      '                                    ',
    ],
  },
};

export function compileBlueprintFloor(
  blueprintId: string,
  dungeonSeed: number,
  depth: number,
  overrideBossId?: string,
  overrideRelicId?: string
): DungeonFloor | null {
  const bp = FLOOR_BLUEPRINTS[blueprintId];
  if (!bp) return null;

  const floorSeed = hashSeed(dungeonSeed, `bp:${blueprintId}:${depth}`);
  const rng = new SeededRng(floorSeed);

  const height = bp.rows.length;
  const width = Math.max(...bp.rows.map((r) => r.length));

  const tiles: TileKind[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 'void' as TileKind)
  );
  const explored: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false)
  );

  let stairsUp = { x: Math.floor(width / 2), y: Math.floor(height / 2) };
  let stairsDown: { x: number; y: number } | null = null;
  const traps: TrapEntity[] = [];
  const chests: ChestEntity[] = [];
  const braziers: BrazierEntity[] = [];
  const props: PropEntity[] = [];
  const npcs: DungeonNpcEntity[] = [];
  const monsters: MonsterEntity[] = [];
  const gateCoords: Array<{ x: number; y: number }> = [];
  let noteIdx = 0;

  const monsterMap: Record<string, MonsterKind> = {
    g: 'goblin',
    a: 'goblin_archer',
    s: 'skeleton',
    o: 'orc',
    h: 'ghoul',
    p: 'giant_spider',
    U: 'ogre',
  };
  const kindCounts: Partial<Record<MonsterKind, number>> = {};

  for (let y = 0; y < height; y++) {
    const row = bp.rows[y];
    for (let x = 0; x < width; x++) {
      const ch = row[x] ?? ' ';
      if (ch === ' ') {
        tiles[y][x] = 'void';
        continue;
      }
      if (ch === '#') {
        tiles[y][x] = 'wall';
        continue;
      }
      if (ch === '+') {
        tiles[y][x] = 'door_closed';
        continue;
      }
      if (ch === 'L') {
        tiles[y][x] = 'door_locked';
        continue;
      }
      if (ch === 'S') {
        tiles[y][x] = 'door_secret';
        continue;
      }
      if (ch === 'G') {
        tiles[y][x] = 'gate_closed';
        gateCoords.push({ x, y });
        continue;
      }
      if (ch === '<') {
        tiles[y][x] = 'stairs_up';
        stairsUp = { x, y };
        continue;
      }
      if (ch === '>') {
        tiles[y][x] = 'stairs_down';
        stairsDown = { x, y };
        continue;
      }

      // Everything else sits on a walkable stone floor
      tiles[y][x] = 'floor';

      if (ch === 'B') {
        braziers.push({ x, y });
      } else if (ch === 'T') {
        traps.push({
          id: makeId('trap'),
          x,
          y,
          kind: 'pit',
          detected: false,
          triggered: false,
          damageSides: 6,
        });
      } else if (ch === 'P') {
        traps.push({
          id: makeId('trap'),
          x,
          y,
          kind: 'poison_needle',
          detected: false,
          triggered: false,
          damageSides: 6,
        });
      } else if (ch === 'A') {
        traps.push({
          id: makeId('trap'),
          x,
          y,
          kind: 'gas_vent',
          detected: false,
          triggered: false,
          damageSides: 6,
        });
      } else if (ch === 'O') {
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'oil_barrel',
          name: 'Volatile Oil Cask',
          text: 'Pitch-soaked oil cask — ignite or strike to detonate a 3x3 fire blast!',
          used: false,
        });
      } else if (ch === 'N') {
        const text =
          bp.notes?.[noteIdx] ??
          'Scrawled warning: "Press [L] to Listen at closed doors before rushing in!"';
        noteIdx += 1;
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'note',
          name: 'Delver’s Clue Note',
          text,
          used: false,
        });
      } else if (ch === 'F') {
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'shrine',
          name: 'Ancient Dungeon Font',
          text: 'A glowing stone basin offering an uncertain blessing.',
          used: false,
          shrineEffect: rng.pick(['heal', 'bless', 'torch']),
        });
      } else if (ch === 'k') {
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'key_cache',
          name: 'Fallen Delver’s Keyring',
          keyId: `bp_key_${blueprintId}`,
          keyName: `${bp.name} Iron Key`,
          text: `You recover the ${bp.name} Iron Key.`,
          used: false,
        });
      } else if (ch === 'V') {
        props.push({
          id: makeId('prop'),
          x,
          y,
          kind: 'lever',
          name: 'Iron Portcullis Lever',
          text: 'Heavy iron winch chain linked to a barred shortcut gate.',
          used: false,
        });
      } else if (ch === 'C' || ch === 'K' || ch === '*') {
        const relicId = ch === '*' ? (overrideRelicId ?? bp.defaultRelicId) : undefined;
        const lootItem = relicId
          ? instantiateNamedItem(relicId)
          : ch === '*'
            ? createLootItem(rng, 'rare')
            : ch === 'K'
              ? createLootItem(rng, 'minor')
              : undefined;
        chests.push({
          id: makeId('chest'),
          x,
          y,
          gold: ch === '*' ? 380 + depth * 80 : ch === 'K' ? 220 + depth * 40 : 140,
          opened: false,
          locked: ch === 'K' || ch === '*',
          lootItem,
        });
      } else if (ch === 'X') {
        const bossId = overrideBossId ?? bp.defaultBossId;
        const boss = bossId ? spawnNamedBoss(bossId, x, y) : null;
        if (boss) {
          if (bossId === 'vex_goblin_chief') boss.dialogueNpcId = 'vex_chieftain';
          if (bossId === 'malakor_underkeep_lord') boss.dialogueNpcId = 'malakor_lich';
          monsters.push(boss);
        }
      } else if (monsterMap[ch]) {
        const kind = monsterMap[ch];
        kindCounts[kind] = (kindCounts[kind] ?? 0) + 1;
        const spawned = spawnMonster(kind, x, y, rng, kindCounts[kind]);
        // Tag the West Barracks orc leader in Underkeep Floor 2 as Boss Skrag for named Parley!
        if (blueprintId === 'underkeep_f2' && kind === 'orc' && x < Math.floor(width / 2) && !monsters.some((m) => m.dialogueNpcId === 'boss_skrag')) {
          spawned.name = 'Boss Skrag';
          spawned.faction = 'goblinoid';
          spawned.dialogueNpcId = 'boss_skrag';
        }
        monsters.push(spawned);
      }
    }
  }

  // Partition contiguous open floor regions (separated by walls/doors) into clean RoomRects
  // so combat alerts only monsters inside the same chamber!
  const visited = new Set<string>();
  const rooms: RoomRect[] = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (tiles[y][x] !== 'floor' && tiles[y][x] !== 'stairs_up' && tiles[y][x] !== 'stairs_down') {
        continue;
      }
      const key = `${x},${y}`;
      if (visited.has(key)) continue;
      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      const q: Array<{ x: number; y: number }> = [{ x, y }];
      visited.add(key);
      while (q.length > 0) {
        const c = q.shift()!;
        if (c.x < minX) minX = c.x;
        if (c.x > maxX) maxX = c.x;
        if (c.y < minY) minY = c.y;
        if (c.y > maxY) maxY = c.y;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = c.x + dx;
          const ny = c.y + dy;
          const nk = `${nx},${ny}`;
          if (visited.has(nk)) continue;
          const nt = tiles[ny]?.[nx];
          if (nt === 'floor' || nt === 'stairs_up' || nt === 'stairs_down') {
            visited.add(nk);
            q.push({ x: nx, y: ny });
          }
        }
      }
      rooms.push({
        x: minX,
        y: minY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
        cx: Math.floor((minX + maxX) / 2),
        cy: Math.floor((minY + maxY) / 2),
      });
    }
  }

  // Link any blueprint levers ('V') to the nearest iron portcullis gate ('G')
  for (const p of props) {
    if (p.kind === 'lever' && !p.targetGate && gateCoords.length > 0) {
      let best = gateCoords[0];
      let bestDist = Math.hypot(best.x - p.x, best.y - p.y);
      for (const g of gateCoords) {
        const d = Math.hypot(g.x - p.x, g.y - p.y);
        if (d < bestDist) {
          best = g;
          bestDist = d;
        }
      }
      p.targetGate = { ...best };
    }
  }

  // Place handcrafted Dungeon NPCs (guaranteed open floor tile, never blocking doorways)
  if (blueprintId === 'underkeep_f1') {
    const bx = Math.min(width - 2, stairsUp.x + 3);
    const by = stairsUp.y;
    if (tiles[by]?.[bx] === 'floor') {
      npcs.push({
        id: 'npc_bren_underkeep_f1',
        npcId: 'bren_scout_dungeon',
        name: 'Bren the Scout',
        title: 'Cornered Guild Scout',
        sprite: 'halfling',
        x: bx,
        y: by,
      });
    }
  }

  return {
    depth,
    seed: floorSeed,
    width,
    height,
    tiles,
    explored,
    rooms,
    stairsUp,
    stairsDown,
    traps,
    chests,
    braziers,
    props,
    npcs,
    monsters,
    turnClock: 0,
    handcrafted: true,
  };
}
