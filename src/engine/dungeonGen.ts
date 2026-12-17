import {
  BiomeId,
  BrazierEntity,
  ChestEntity,
  DungeonFloor,
  DungeonState,
  MonsterEntity,
  MonsterKind,
  PropEntity,
  RoomRect,
  TileKind,
  TilesetId,
  TrapEntity,
} from './types';
import { hashSeed, SeededRng } from './rng';
import { createLootItem, makeId, spawnMonster } from './bxRules';
import { spawnNamedBoss } from '../data/bosses';
import { instantiateNamedItem } from '../data/items';

const FLOOR_WIDTH = 34;
const FLOOR_HEIGHT = 24;

export function generateDungeonFloor(
  dungeonSeed: number,
  depth: number,
  maxDepth: number,
  biome: BiomeId = 'crypt',
  bossId?: string,
  relicItemId?: string
): DungeonFloor {
  const floorSeed = hashSeed(dungeonSeed, `floor:${depth}`);
  const rng = new SeededRng(floorSeed);

  const tiles: TileKind[][] = Array.from({ length: FLOOR_HEIGHT }, () =>
    Array.from({ length: FLOOR_WIDTH }, () => 'void' as TileKind)
  );
  const explored: boolean[][] = Array.from({ length: FLOOR_HEIGHT }, () =>
    Array.from({ length: FLOOR_WIDTH }, () => false)
  );

  const rooms: RoomRect[] = [];
  const targetRooms = depth === 1 ? 7 : 8;

  for (let attempt = 0; attempt < 180 && rooms.length < targetRooms; attempt++) {
    const w = rng.int(5, 8);
    const h = rng.int(4, 7);
    const x = rng.int(2, FLOOR_WIDTH - w - 3);
    const y = rng.int(2, FLOOR_HEIGHT - h - 3);

    const overlaps = rooms.some(
      (r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y
    );
    if (overlaps) continue;

    const room: RoomRect = {
      x,
      y,
      w,
      h,
      cx: Math.floor(x + w / 2),
      cy: Math.floor(y + h / 2),
    };
    rooms.push(room);

    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        tiles[ry][rx] = 'floor';
      }
    }
  }

  if (rooms.length < 2) {
    const fallbackA: RoomRect = { x: 3, y: 8, w: 6, h: 6, cx: 6, cy: 11 };
    const fallbackB: RoomRect = { x: 18, y: 8, w: 7, h: 6, cx: 21, cy: 11 };
    for (const r of [fallbackA, fallbackB]) {
      rooms.push(r);
      for (let ry = r.y; ry < r.y + r.h; ry++) {
        for (let rx = r.x; rx < r.x + r.w; rx++) {
          tiles[ry][rx] = 'floor';
        }
      }
    }
  }

  rooms.sort((a, b) => a.cx - b.cx);

  const corridorTiles: Array<{ x: number; y: number }> = [];
  const loopCorridorTiles: Array<{ x: number; y: number }> = [];

  const carveCorridor = (
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    isLoop = false
  ) => {
    let cx = x1;
    let cy = y1;
    const horizFirst = rng.next() < 0.5;
    const record = (x: number, y: number) => {
      corridorTiles.push({ x, y });
      if (isLoop) loopCorridorTiles.push({ x, y });
    };
    if (horizFirst) {
      while (cx !== x2) {
        if (tiles[cy][cx] === 'void') {
          tiles[cy][cx] = 'floor';
          record(cx, cy);
        }
        cx += cx < x2 ? 1 : -1;
      }
      while (cy !== y2) {
        if (tiles[cy][cx] === 'void') {
          tiles[cy][cx] = 'floor';
          record(cx, cy);
        }
        cy += cy < y2 ? 1 : -1;
      }
    } else {
      while (cy !== y2) {
        if (tiles[cy][cx] === 'void') {
          tiles[cy][cx] = 'floor';
          record(cx, cy);
        }
        cy += cy < y2 ? 1 : -1;
      }
      while (cx !== x2) {
        if (tiles[cy][cx] === 'void') {
          tiles[cy][cx] = 'floor';
          record(cx, cy);
        }
        cx += cx < x2 ? 1 : -1;
      }
    }
  };

  for (let i = 1; i < rooms.length; i++) {
    carveCorridor(rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy, false);
  }
  if (rooms.length >= 4) {
    carveCorridor(rooms[0].cx, rooms[0].cy, rooms[2].cx, rooms[2].cy, true);
    if (rooms.length >= 6) {
      carveCorridor(
        rooms[2].cx,
        rooms[2].cy,
        rooms[rooms.length - 1].cx,
        rooms[rooms.length - 1].cy,
        true
      );
    }
  }

  // Surround floors with solid dungeon walls
  for (let y = 1; y < FLOOR_HEIGHT - 1; y++) {
    for (let x = 1; x < FLOOR_WIDTH - 1; x++) {
      if (tiles[y][x] !== 'void') continue;
      let touchesFloor = false;
      for (let dy = -1; dy <= 1 && !touchesFloor; dy++) {
        for (let dx = -1; dx <= 1 && !touchesFloor; dx++) {
          if (tiles[y + dy]?.[x + dx] === 'floor') {
            touchesFloor = true;
          }
        }
      }
      if (touchesFloor) {
        tiles[y][x] = 'wall';
      }
    }
  }

  const isInsideAnyRoom = (x: number, y: number): boolean =>
    rooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

  const placedDoors: Array<{ x: number; y: number; isLoop: boolean }> = [];
  const loopKeySet = new Set(loopCorridorTiles.map((t) => `${t.x},${t.y}`));

  // Place wooden doors at corridor-to-room chokepoints
  for (const ct of corridorTiles) {
    const { x, y } = ct;
    if (tiles[y][x] !== 'floor') continue;
    const nWall = tiles[y - 1]?.[x] === 'wall';
    const sWall = tiles[y + 1]?.[x] === 'wall';
    const wWall = tiles[y]?.[x - 1] === 'wall';
    const eWall = tiles[y]?.[x + 1] === 'wall';

    const horizontalDoorway = nWall && sWall && !wWall && !eWall;
    const verticalDoorway = wWall && eWall && !nWall && !sWall;
    if (!horizontalDoorway && !verticalDoorway) continue;

    const touchesRoom =
      isInsideAnyRoom(x - 1, y) ||
      isInsideAnyRoom(x + 1, y) ||
      isInsideAnyRoom(x, y - 1) ||
      isInsideAnyRoom(x, y + 1);

    const adjacentDoor =
      tiles[y - 1]?.[x]?.startsWith('door_') ||
      tiles[y + 1]?.[x]?.startsWith('door_') ||
      tiles[y]?.[x - 1]?.startsWith('door_') ||
      tiles[y]?.[x + 1]?.startsWith('door_');

    if (touchesRoom && !adjacentDoor && rng.next() < 0.72) {
      tiles[y][x] = 'door_closed';
      placedDoors.push({ x, y, isLoop: loopKeySet.has(`${x},${y}`) });
    }
  }

  // Upgrade 1 loop doorway into a hidden Secret Door (looks like stone wall until spotted/searched!)
  const secretCandidate = placedDoors.find((d) => d.isLoop);
  if (secretCandidate) {
    tiles[secretCandidate.y][secretCandidate.x] = 'door_secret';
  }

  // Upgrade 1 non-secret doorway into a Locked Door (for Thief Open Locks or STR force!)
  const lockCandidates = placedDoors.filter(
    (d) => tiles[d.y][d.x] === 'door_closed' && Math.hypot(d.x - rooms[0].cx, d.y - rooms[0].cy) > 5
  );
  if (lockCandidates.length > 0) {
    const lockedDoor = rng.pick(lockCandidates);
    tiles[lockedDoor.y][lockedDoor.x] = 'door_locked';
  }

  const entryRoom = rooms[0];
  const stairsUp = { x: entryRoom.cx, y: entryRoom.cy };
  tiles[stairsUp.y][stairsUp.x] = 'stairs_up';

  const bossRoom = rooms[rooms.length - 1];
  let stairsDown: { x: number; y: number } | null = null;
  if (depth < maxDepth) {
    stairsDown = { x: bossRoom.cx, y: bossRoom.cy };
    tiles[stairsDown.y][stairsDown.x] = 'stairs_down';
  }

  const occupied = new Set<string>();
  occupied.add(`${stairsUp.x},${stairsUp.y}`);
  if (stairsDown) occupied.add(`${stairsDown.x},${stairsDown.y}`);

  const braziers: BrazierEntity[] = [];
  const chests: ChestEntity[] = [];
  const traps: TrapEntity[] = [];
  const props: PropEntity[] = [];
  const monsters: MonsterEntity[] = [];

  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];

    if (i === 0 || rng.next() < 0.75) {
      const bx = r.x + 1;
      const by = r.y + 1;
      if (tiles[by][bx] === 'floor' && !occupied.has(`${bx},${by}`)) {
        braziers.push({ x: bx, y: by });
        occupied.add(`${bx},${by}`);
      }
    }

    if (i === 0) continue;

    const isVault = i === rooms.length - 1;

    if (isVault || rng.next() < 0.65) {
      const cx = r.x + r.w - 2;
      const cy = r.y + r.h - 2;
      if (tiles[cy][cx] === 'floor' && !occupied.has(`${cx},${cy}`)) {
        const baseGold =
          depth === 1
            ? isVault
              ? rng.int(260, 380)
              : rng.int(110, 210)
            : isVault
              ? rng.int(450, 680)
              : rng.int(220, 360);

        const bonusRoll = rng.next();
        const bonusItem =
          bonusRoll < 0.25 ? 'oil' : bonusRoll < 0.48 ? 'torch' : undefined;

        // Permanent magic items are rare finds in deep vaults (25% Depth 1, 45% Depth 2, 65% Depth 3+)
        // Plus Heavy Treasure Idols (340-420 cn dilemmas!) & occasional mysterious Cursed Blades!
        const vaultRareChance = depth >= 3 ? 0.65 : depth === 2 ? 0.45 : 0.25;
        const hasLoot = isVault || rng.next() < 0.38;
        let lootItem =
          isVault && relicItemId
            ? instantiateNamedItem(relicItemId)
            : undefined;
        if (!lootItem && hasLoot) {
          const specialRoll = rng.next();
          if (isVault && specialRoll < 0.35) {
            lootItem = instantiateNamedItem(rng.next() < 0.55 ? 'golden_sun_idol' : 'jeweled_barrow_crown');
          } else if (depth >= 2 && isVault && specialRoll < 0.47) {
            lootItem = instantiateNamedItem('bloodthirst_blade_2');
          } else {
            lootItem = createLootItem(rng, isVault && rng.next() < vaultRareChance ? 'rare' : 'minor');
          }
        }

        const isLocked = isVault || rng.next() < 0.48;
        const trapPool: Array<'poison_needle' | 'gas_blister' | 'spring_dart'> = [
          'poison_needle',
          'gas_blister',
          'spring_dart',
        ];
        chests.push({
          id: makeId('chest'),
          x: cx,
          y: cy,
          gold: baseGold,
          opened: false,
          locked: isLocked,
          trapped: isLocked && rng.next() < 0.42 ? rng.pick(trapPool) : undefined,
          bonusItem,
          lootItem,
        });
        occupied.add(`${cx},${cy}`);
      }
    }

    // Spawn named Boss in Vault if specified for this floor!
    if (isVault && bossId) {
      const bx = r.cx;
      const by = r.cy;
      const boss = spawnNamedBoss(bossId, bx, by);
      if (boss) {
        if (occupied.has(`${bx},${by}`)) {
          boss.x = Math.max(r.x + 1, bx - 1);
        }
        monsters.push(boss);
        occupied.add(`${boss.x},${boss.y}`);
      }
    }

    // Classic B/X encounter tables by depth & biome
    let groupKinds: MonsterKind[] = [];
    if (depth === 1) {
      if (isVault) {
        groupKinds = biome === 'ruins' ? ['ghoul', 'skeleton', 'skeleton'] : ['orc', 'goblin_archer', 'goblin'];
      } else if (i % 3 === 1) {
        groupKinds = ['goblin', 'goblin', 'goblin_archer'];
      } else if (i % 3 === 2) {
        groupKinds = ['skeleton', 'skeleton', 'skeleton'];
      } else {
        groupKinds = ['giant_spider', 'goblin'];
      }
    } else {
      if (isVault) {
        groupKinds = bossId ? ['goblin_archer', 'orc'] : ['ogre', 'goblin_archer', 'orc'];
      } else if (i % 3 === 1) {
        groupKinds = ['ghoul', 'skeleton', 'skeleton'];
      } else if (i % 3 === 2) {
        groupKinds = ['orc', 'orc', 'goblin_archer'];
      } else {
        groupKinds = ['giant_spider', 'ghoul'];
      }
    }

    const kindCounts: Partial<Record<MonsterKind, number>> = {};
    for (const kind of groupKinds) {
      for (let tries = 0; tries < 25; tries++) {
        const mx = rng.int(r.x + 1, r.x + r.w - 2);
        const my = rng.int(r.y + 1, r.y + r.h - 2);
        if (tiles[my][mx] === 'floor' && !occupied.has(`${mx},${my}`)) {
          kindCounts[kind] = (kindCounts[kind] ?? 0) + 1;
          monsters.push(spawnMonster(kind, mx, my, rng, kindCounts[kind]));
          occupied.add(`${mx},${my}`);
          break;
        }
      }
    }
  }

  // Place 2-3 hidden traps (Pit, Poison Needle & Gas Vent traps with subtle visual clues!)
  const targetTraps = depth === 1 ? 2 : 3;
  const candidateTraps = corridorTiles.filter(
    (t) =>
      tiles[t.y][t.x] === 'floor' &&
      !occupied.has(`${t.x},${t.y}`) &&
      Math.hypot(t.x - stairsUp.x, t.y - stairsUp.y) > 4
  );
  for (let i = 0; i < targetTraps && candidateTraps.length > 0; i++) {
    const idx = rng.int(0, candidateTraps.length - 1);
    const pt = candidateTraps.splice(idx, 1)[0];
    const kind: TrapEntity['kind'] =
      i === 0 ? 'pit' : i === 1 ? (rng.next() < 0.5 ? 'gas_vent' : 'poison_needle') : 'gas_vent';
    traps.push({
      id: makeId('trap'),
      x: pt.x,
      y: pt.y,
      kind,
      detected: false,
      triggered: false,
      damageSides: 6,
    });
    occupied.add(`${pt.x},${pt.y}`);
  }

  // Helper to pick an empty floor tile inside a room
  const pickRoomSpot = (r: RoomRect): { x: number; y: number } | null => {
    for (let tries = 0; tries < 24; tries++) {
      const px = rng.int(r.x + 1, r.x + r.w - 2);
      const py = rng.int(r.y + 1, r.y + r.h - 2);
      if (tiles[py]?.[px] === 'floor' && !occupied.has(`${px},${py}`)) {
        return { x: px, y: py };
      }
    }
    return null;
  };

  // Seed 1-2 volatile Oil Barrels in combat rooms for tactical explosions!
  let barrelsPlaced = 0;
  for (let i = 1; i < rooms.length && barrelsPlaced < 2; i++) {
    if (i === rooms.length - 1 && barrelsPlaced > 0) break;
    if (rng.next() < 0.65 || i === 1) {
      const pt = pickRoomSpot(rooms[i]);
      if (pt) {
        props.push({
          id: makeId('prop'),
          x: pt.x,
          y: pt.y,
          kind: 'oil_barrel',
          name: 'Volatile Oil Cask',
          text: 'Pitch-soaked oil cask — ignite or strike to detonate a 3x3 fire blast!',
          used: false,
        });
        occupied.add(`${pt.x},${pt.y}`);
        barrelsPlaced += 1;
      }
    }
  }

  // Seed 1 mysterious Dungeon Shrine / Fountain in a mid-floor chamber
  if (rooms.length >= 3) {
    const shrineRoom = rooms[Math.min(rooms.length - 2, Math.max(1, Math.floor(rooms.length / 2)))];
    const pt = pickRoomSpot(shrineRoom);
    if (pt) {
      const effects: Array<NonNullable<PropEntity['shrineEffect']>> = ['heal', 'bless', 'torch', 'chill'];
      props.push({
        id: makeId('prop'),
        x: pt.x,
        y: pt.y,
        kind: 'shrine',
        name: biome === 'crypt' ? 'Weeping Font' : biome === 'cavern' ? 'Glowing Spring' : 'Ancient Sun Altar',
        text: 'A weathered dungeon shrine humming with old magic.',
        used: false,
        shrineEffect: rng.pick(effects),
      });
      occupied.add(`${pt.x},${pt.y}`);
    }
  }

  // If a Locked Door exists, place a reachable Iron Key Cache in an earlier room (silent unlock!)
  const hasLockedDoor = tiles.some((row) => row.includes('door_locked'));
  let keyHintText = '';
  if (hasLockedDoor && rooms.length >= 2) {
    // BFS from stairsUp WITHOUT traversing door_locked so the key is ALWAYS reachable!
    const reach = new Set<string>([`${stairsUp.x},${stairsUp.y}`]);
    const q: Array<{ x: number; y: number }> = [{ ...stairsUp }];
    while (q.length > 0) {
      const c = q.shift()!;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = c.x + dx;
        const ny = c.y + dy;
        const nt = tiles[ny]?.[nx];
        if (!nt || nt === 'void' || nt === 'wall' || nt === 'door_locked' || nt === 'gate_closed') continue;
        const nk = `${nx},${ny}`;
        if (reach.has(nk)) continue;
        reach.add(nk);
        q.push({ x: nx, y: ny });
      }
    }
    const keyRooms = rooms.slice(1, rooms.length - 1).filter((r) => reach.has(`${r.cx},${r.cy}`));
    const chosenRoom = keyRooms.length > 0 ? rng.pick(keyRooms) : rooms[0];
    const pt = pickRoomSpot(chosenRoom);
    if (pt) {
      const keyName = depth >= 2 ? `Deep Iron Key (Fl ${depth})` : 'Rusted Iron Key';
      props.push({
        id: makeId('prop'),
        x: pt.x,
        y: pt.y,
        kind: 'key_cache',
        name: 'Fallen Skeleton & Keyring',
        keyId: `floor_key_${floorSeed}`,
        keyName,
        text: `A skeletal hand clutches the ${keyName}.`,
        used: false,
      });
      occupied.add(`${pt.x},${pt.y}`);
      const dirNS = pt.y < stairsUp.y ? 'north' : 'south';
      const dirEW = pt.x < stairsUp.x ? 'west' : 'east';
      keyHintText = `A dead delver dropped the ${keyName} in a ${dirNS}-${dirEW} chamber.`;
    }
  }

  // Try to convert 1 redundant loop doorway into a permanent Shortcut Iron Portcullis + Lever!
  let shortcutHintText = '';
  const gateCandidates = placedDoors.filter(
    (d) => tiles[d.y][d.x] === 'door_closed' && Math.hypot(d.x - stairsUp.x, d.y - stairsUp.y) > 4
  );
  for (const cand of gateCandidates) {
    // Test if removing this doorway leaves all rooms still reachable from stairsUp (i.e. true loop!)
    const prevTile = tiles[cand.y][cand.x];
    tiles[cand.y][cand.x] = 'gate_closed';
    const seen = new Set<string>([`${stairsUp.x},${stairsUp.y}`]);
    const q: Array<{ x: number; y: number }> = [{ ...stairsUp }];
    while (q.length > 0) {
      const c = q.shift()!;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = c.x + dx;
        const ny = c.y + dy;
        const nt = tiles[ny]?.[nx];
        if (!nt || nt === 'void' || nt === 'wall' || nt === 'gate_closed') continue;
        const nk = `${nx},${ny}`;
        if (seen.has(nk)) continue;
        seen.add(nk);
        q.push({ x: nx, y: ny });
      }
    }
    const allRoomsReachable = rooms.every((r) => seen.has(`${r.cx},${r.cy}`));
    if (allRoomsReachable) {
      // Find a reachable room (preferring deeper rooms) to host the Wall Lever!
      const leverRoom = rooms[Math.max(1, rooms.length - 2)];
      const lpt = pickRoomSpot(leverRoom);
      if (lpt) {
        props.push({
          id: makeId('prop'),
          x: lpt.x,
          y: lpt.y,
          kind: 'lever',
          name: 'Iron Portcullis Lever',
          text: 'Heavy iron winch chain linked to a barred shortcut gate.',
          targetGate: { x: cand.x, y: cand.y },
          used: false,
        });
        occupied.add(`${lpt.x},${lpt.y}`);
        shortcutHintText = 'An iron lever deeper on this floor raises a barred shortcut portcullis.';
        break;
      }
    }
    tiles[cand.y][cand.x] = prevTile;
  }

  // Seed 1 actionable Clue Note in or near the entry room!
  const entryNoteSpot = pickRoomSpot(rooms[0]) ?? (rooms[1] ? pickRoomSpot(rooms[1]) : null);
  if (entryNoteSpot) {
    let secretHint = '';
    for (let y = 0; y < FLOOR_HEIGHT && !secretHint; y++) {
      for (let x = 0; x < FLOOR_WIDTH; x++) {
        if (tiles[y][x] === 'door_secret') {
          const ns = y < stairsUp.y ? 'northern' : 'southern';
          const ew = x < stairsUp.x ? 'western' : 'eastern';
          secretHint = `Tap the stonework in the ${ns}-${ew} halls — a secret door is hidden there.`;
          break;
        }
      }
    }
    const noteText =
      shortcutHintText ||
      keyHintText ||
      secretHint ||
      'Watch the floorboards for hairline cracks & iron grates — lure beasts onto their own traps, and press [L] to Listen at closed doors!';
    props.push({
      id: makeId('prop'),
      x: entryNoteSpot.x,
      y: entryNoteSpot.y,
      kind: 'note',
      name: 'Delver’s Scrawled Note',
      text: noteText,
      used: false,
    });
    occupied.add(`${entryNoteSpot.x},${entryNoteSpot.y}`);
  }

  return {
    depth,
    seed: floorSeed,
    width: FLOOR_WIDTH,
    height: FLOOR_HEIGHT,
    tiles,
    explored,
    rooms,
    stairsUp,
    stairsDown,
    traps,
    chests,
    braziers,
    props,
    monsters,
    turnClock: 0,
  };
}

/**
 * Generates Floor 0: the sunlit Outdoor Staging Clearing right outside an overland dungeon entrance.
 * Players arrive here from the Overworld, park & load their Expedition Cart/Wagon, assign a Guard,
 * camp by the trailhead fire, or step through the northern archway into Floor 1!
 */
export function generateExteriorClearingFloor(dungeon: DungeonState): DungeonFloor {
  const width = 15;
  const height = 11;
  const floorSeed = hashSeed(dungeon.seed, 'floor:0:exterior_clearing');

  const tiles: TileKind[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (y === 0 || y === height - 1 || x === 0 || x === width - 1) return 'wall';
      return 'floor';
    })
  );

  // Organic wooded/rocky corners so the clearing feels natural & framed
  const cornerWalls: Array<[number, number]> = [
    [1, 1], [2, 1], [3, 1], [1, 2], [2, 2], [1, 3],
    [13, 1], [12, 1], [11, 1], [13, 2], [12, 2], [13, 3],
    [1, 9], [2, 9], [3, 9], [1, 8], [2, 8],
    [13, 9], [12, 9], [11, 9], [13, 8], [12, 8],
    [4, 1], [5, 1], [9, 1], [10, 1],
  ];
  for (const [wx, wy] of cornerWalls) {
    if (tiles[wy]?.[wx]) tiles[wy][wx] = 'wall';
  }

  // North entrance archway down into Floor 1; South road trailhead up/out to the Overworld Hex
  const stairsDown = { x: 7, y: 1 };
  const stairsUp = { x: 7, y: 9 };
  tiles[stairsDown.y][stairsDown.x] = 'stairs_down';
  tiles[stairsUp.y][stairsUp.x] = 'stairs_up';

  const explored: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => true)
  );

  const braziers: BrazierEntity[] = [
    { x: 5, y: 2 },
    { x: 9, y: 2 },
    { x: 4, y: 6 },
  ];

  const isDesert = dungeon.theme === 'lost_city';
  const tileset: TilesetId = isDesert ? 'desert_sandstone' : 'wilderness_forest';

  const props: PropEntity[] = [
    {
      id: makeId('prop'),
      x: 5,
      y: 8,
      kind: 'note',
      name: 'Expedition Trail Marker',
      text: `${dungeon.name} — Staging Camp. North archway descends into Floor 1; South trail returns to the Borderlands Overworld. Park & load your Expedition Cart at the eastern hitching post (or buy a Mule Cart at any Town Stables!).`,
      used: false,
    },
  ];

  return {
    depth: 0,
    seed: floorSeed,
    width,
    height,
    tiles,
    explored,
    rooms: [{ x: 2, y: 2, w: 11, h: 7, cx: 7, cy: 5 }],
    stairsUp,
    stairsDown,
    traps: [],
    chests: [],
    braziers,
    props,
    portals: [],
    triggers: [],
    npcs: [],
    monsters: [],
    wanderingPool: [],
    wanderingPoolMax: 0,
    blueprintId: 'exterior_clearing',
    tileset,
    openSky: true,
    isExteriorClearing: true,
    cartPad: { x: 10, y: 5 },
    turnClock: 0,
    handcrafted: true,
  };
}
