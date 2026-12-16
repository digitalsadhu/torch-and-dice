import { TilesetId } from '../engine/types';
import { getSpriteAtlas } from './sprites';

export interface BiomeTilesetSprites {
  wall: HTMLCanvasElement;
  wallTop: HTMLCanvasElement;
  floors: [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  cornerNw: HTMLCanvasElement | null;
  cornerNe: HTMLCanvasElement | null;
  /** Minimap wall & floor hex colors so even the minimap feels biome-specific! */
  minimapWall: string;
  minimapFloor: string;
  /** Bevel highlight color on roof-cap walls bordering walkable tiles. */
  bevelHighlight: string;
}

function makeCanvas16(draw: (ctx: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  return c;
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, w = 1, h = 1): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function buildCavernRock(): BiomeTilesetSprites {
  const wall = makeCanvas16((ctx) => {
    px(ctx, 0, 0, '#3e332c', 16, 16);
    // Craggy rock strata & ledges
    px(ctx, 0, 0, '#6e5c4f', 16, 2);
    px(ctx, 2, 1, '#857061', 5, 1);
    px(ctx, 10, 1, '#857061', 4, 1);
    px(ctx, 0, 3, '#54453b', 7, 4);
    px(ctx, 8, 2, '#5c4b40', 8, 5);
    px(ctx, 7, 2, '#241c18', 1, 6);
    px(ctx, 0, 7, '#241c18', 16, 1);
    px(ctx, 0, 8, '#4a3d34', 5, 5);
    px(ctx, 6, 8, '#5c4b40', 9, 4);
    px(ctx, 5, 8, '#241c18', 1, 5);
    px(ctx, 0, 12, '#302620', 16, 3);
    px(ctx, 2, 10, '#6e5c4f', 2, 1);
    px(ctx, 9, 9, '#6e5c4f', 3, 2);
    px(ctx, 0, 15, '#1a1411', 16, 1);
  });

  const wallTop = makeCanvas16((ctx) => {
    px(ctx, 0, 0, '#261f1b', 16, 16);
    px(ctx, 1, 1, '#362c26', 6, 5);
    px(ctx, 9, 2, '#3d312a', 6, 6);
    px(ctx, 2, 8, '#3d312a', 7, 6);
    px(ctx, 10, 10, '#332923', 5, 4);
    px(ctx, 3, 3, '#4d3f36', 2, 2);
    px(ctx, 11, 4, '#4d3f36', 2, 2);
    px(ctx, 4, 10, '#4d3f36', 3, 2);
    px(ctx, 0, 15, '#191310', 16, 1);
  });

  const makeFloor = (seed: number) =>
    makeCanvas16((ctx) => {
      px(ctx, 0, 0, '#3b322b', 16, 16);
      // Organic packed-earth & gravel patches
      px(ctx, 1, 1, '#473c33', 6, 5);
      px(ctx, 9, 3, '#453a31', 6, 6);
      px(ctx, 2, 9, '#453a31', 7, 5);
      px(ctx, 10, 11, '#332b24', 5, 4);
      // Scattered cave pebbles
      const pebbles: Array<[number, number, string]> =
        seed === 0
          ? [[3, 3, '#5c4e43'], [12, 6, '#5c4e43'], [6, 12, '#2b231e'], [13, 13, '#52443a']]
          : seed === 1
            ? [[2, 5, '#66564a'], [11, 2, '#2b231e'], [8, 10, '#66564a'], [14, 12, '#2b231e']]
            : [[4, 2, '#2b231e'], [10, 5, '#69584a'], [3, 13, '#5c4e43'], [12, 11, '#5c4e43']];
      for (const [x, y, col] of pebbles) {
        px(ctx, x, y, col, 2, 1);
        px(ctx, x, y + 1, '#261e1a', 2, 1);
      }
    });

  const cornerNw = makeCanvas16((ctx) => {
    // Small jagged cave stalagmite rubble cluster
    px(ctx, 0, 0, '#5c4b40', 4, 2);
    px(ctx, 0, 2, '#4a3d34', 3, 2);
    px(ctx, 1, 0, '#786456', 2, 1);
    px(ctx, 0, 4, '#2b231e', 2, 1);
  });

  const cornerNe = makeCanvas16((ctx) => {
    px(ctx, 12, 0, '#5c4b40', 4, 2);
    px(ctx, 13, 2, '#4a3d34', 3, 2);
    px(ctx, 13, 0, '#786456', 2, 1);
    px(ctx, 14, 4, '#2b231e', 2, 1);
  });

  return {
    wall,
    wallTop,
    floors: [makeFloor(0), makeFloor(1), makeFloor(2)],
    cornerNw,
    cornerNe,
    minimapWall: '#6e5a49',
    minimapFloor: '#362d26',
    bevelHighlight: 'rgba(182, 152, 120, 0.25)',
  };
}

function buildWildernessForest(): BiomeTilesetSprites {
  const wall = makeCanvas16((ctx) => {
    // Deep woodland backdrop + layered pine/oak boughs & bark trunk
    px(ctx, 0, 0, '#18301e', 16, 16);
    // Lush layered tree canopy
    px(ctx, 1, 0, '#2a5934', 14, 9);
    px(ctx, 2, 1, '#3b7a44', 12, 6);
    px(ctx, 4, 1, '#529c53', 4, 3);
    px(ctx, 10, 2, '#529c53', 3, 2);
    px(ctx, 0, 6, '#1f4528', 16, 4);
    px(ctx, 2, 7, '#326b3b', 5, 2);
    px(ctx, 9, 7, '#326b3b', 5, 2);
    // Sturdy tree trunk + roots below canopy
    px(ctx, 5, 10, '#593b25', 6, 6);
    px(ctx, 6, 10, '#785134', 3, 5);
    px(ctx, 4, 14, '#472f1d', 8, 2);
    px(ctx, 1, 11, '#264d2e', 3, 4);
    px(ctx, 12, 11, '#264d2e', 3, 4);
  });

  const wallTop = makeCanvas16((ctx) => {
    // Dense overhead forest canopy
    px(ctx, 0, 0, '#152919', 16, 16);
    px(ctx, 1, 1, '#214228', 14, 14);
    px(ctx, 2, 2, '#2d5c34', 6, 6);
    px(ctx, 8, 3, '#34693a', 6, 6);
    px(ctx, 3, 8, '#2d5c34', 8, 6);
    px(ctx, 4, 3, '#46874a', 3, 2);
    px(ctx, 10, 4, '#46874a', 3, 2);
    px(ctx, 6, 10, '#46874a', 3, 2);
  });

  const makeFloor = (seed: number) =>
    makeCanvas16((ctx) => {
      // Soft meadow grass & packed woodland trail
      px(ctx, 0, 0, '#2e4f31', 16, 16);
      px(ctx, 1, 1, '#365c38', 14, 14);
      px(ctx, 3, 2, '#426b3f', 5, 4);
      px(ctx, 9, 8, '#426b3f', 5, 5);
      // Subtle dirt trail dappling
      px(ctx, 6, 6, '#4f4635', 4, 3);
      if (seed === 0) {
        px(ctx, 2, 11, '#54854d', 2, 1);
        px(ctx, 12, 3, '#54854d', 2, 1);
      } else if (seed === 1) {
        px(ctx, 4, 4, '#54854d', 2, 1);
        px(ctx, 11, 12, '#d9c66a', 1, 1); // tiny wildflower
        px(ctx, 3, 13, '#5c4e38', 3, 2);
      } else {
        px(ctx, 10, 4, '#5c4e38', 3, 2);
        px(ctx, 2, 9, '#d98a8a', 1, 1); // tiny forest blossom
        px(ctx, 13, 10, '#54854d', 2, 1);
      }
    });

  const cornerNw = makeCanvas16((ctx) => {
    // Woodland fern frond
    px(ctx, 0, 0, '#3a753f', 5, 2);
    px(ctx, 0, 2, '#4f9650', 3, 2);
    px(ctx, 0, 4, '#2c5931', 2, 1);
  });

  const cornerNe = makeCanvas16((ctx) => {
    px(ctx, 11, 0, '#3a753f', 5, 2);
    px(ctx, 13, 2, '#4f9650', 3, 2);
    px(ctx, 14, 4, '#2c5931', 2, 1);
  });

  return {
    wall,
    wallTop,
    floors: [makeFloor(0), makeFloor(1), makeFloor(2)],
    cornerNw,
    cornerNe,
    minimapWall: '#2f6e3a',
    minimapFloor: '#2a422b',
    bevelHighlight: 'rgba(130, 215, 138, 0.28)',
  };
}

function buildDesertSandstone(): BiomeTilesetSprites {
  const wall = makeCanvas16((ctx) => {
    // Carved golden-ochre sandstone temple masonry
    px(ctx, 0, 0, '#9e7844', 16, 16);
    px(ctx, 0, 0, '#d9b46e', 16, 2);
    // Top frieze motif
    for (let x = 1; x < 16; x += 4) {
      px(ctx, x, 2, '#6e4e27', 2, 1);
    }
    px(ctx, 0, 4, '#634623', 16, 1);
    px(ctx, 0, 5, '#b88e51', 7, 4);
    px(ctx, 8, 5, '#ad8449', 8, 4);
    px(ctx, 7, 5, '#634623', 1, 4);
    px(ctx, 0, 9, '#634623', 16, 1);
    px(ctx, 0, 10, '#96703c', 4, 5);
    px(ctx, 5, 10, '#ad8449', 7, 5);
    px(ctx, 13, 10, '#8f6a37', 3, 5);
    px(ctx, 4, 10, '#634623', 1, 5);
    px(ctx, 12, 10, '#634623', 1, 5);
    px(ctx, 0, 15, '#473116', 16, 1);
  });

  const wallTop = makeCanvas16((ctx) => {
    px(ctx, 0, 0, '#6e512b', 16, 16);
    px(ctx, 1, 1, '#8c693a', 14, 14);
    px(ctx, 2, 2, '#7d5d32', 5, 5);
    px(ctx, 9, 2, '#7d5d32', 5, 5);
    px(ctx, 2, 9, '#7d5d32', 5, 5);
    px(ctx, 9, 9, '#7d5d32', 5, 5);
    px(ctx, 0, 15, '#473116', 16, 1);
  });

  const makeFloor = (seed: number) =>
    makeCanvas16((ctx) => {
      // Sun-warmed sandstone slabs & wind-rippled sand
      px(ctx, 0, 0, '#8f7245', 16, 16);
      px(ctx, 0, 0, '#a38352', 15, 7);
      px(ctx, 0, 8, '#9c7c4c', 15, 7);
      px(ctx, 0, 7, '#755b35', 16, 1);
      px(ctx, 7, 0, '#755b35', 1, 8);
      px(ctx, 12, 8, '#755b35', 1, 8);
      // Rippled golden sand drifts
      if (seed === 0) {
        px(ctx, 2, 3, '#c4a266', 4, 1);
        px(ctx, 9, 11, '#c4a266', 4, 1);
      } else if (seed === 1) {
        px(ctx, 3, 5, '#c4a266', 5, 1);
        px(ctx, 10, 2, '#b8965a', 3, 1);
        px(ctx, 2, 12, '#755b35', 2, 1);
      } else {
        px(ctx, 1, 10, '#c4a266', 5, 1);
        px(ctx, 9, 4, '#c4a266', 3, 1);
      }
    });

  const cornerNw = makeCanvas16((ctx) => {
    // Wind-blown golden sand drift
    px(ctx, 0, 0, '#d4b272', 5, 2);
    px(ctx, 0, 2, '#bd9a5c', 3, 2);
    px(ctx, 0, 4, '#a8874e', 2, 1);
  });

  const cornerNe = makeCanvas16((ctx) => {
    px(ctx, 11, 0, '#d4b272', 5, 2);
    px(ctx, 13, 2, '#bd9a5c', 3, 2);
    px(ctx, 14, 4, '#a8874e', 2, 1);
  });

  return {
    wall,
    wallTop,
    floors: [makeFloor(0), makeFloor(1), makeFloor(2)],
    cornerNw,
    cornerNe,
    minimapWall: '#c29955',
    minimapFloor: '#695232',
    bevelHighlight: 'rgba(255, 224, 152, 0.30)',
  };
}

function buildMarblePalace(): BiomeTilesetSprites {
  const wall = makeCanvas16((ctx) => {
    // Polished cream/alabaster marble with gilded cornice & fluted pilasters
    px(ctx, 0, 0, '#c2c8d1', 16, 16);
    px(ctx, 0, 0, '#eef2f7', 16, 2);
    px(ctx, 0, 2, '#d4af52', 16, 1); // gold trim strip!
    px(ctx, 0, 3, '#a8b1bf', 16, 1);
    // Fluted column relief
    px(ctx, 1, 4, '#dce2eb', 4, 10);
    px(ctx, 2, 4, '#edf1f7', 1, 10);
    px(ctx, 6, 4, '#cfd6e0', 4, 10);
    px(ctx, 11, 4, '#dce2eb', 4, 10);
    px(ctx, 12, 4, '#edf1f7', 1, 10);
    // Subtle marble vein
    px(ctx, 7, 7, '#99a4b5', 2, 1);
    px(ctx, 8, 8, '#99a4b5', 1, 2);
    px(ctx, 0, 14, '#929dad', 16, 1);
    px(ctx, 0, 15, '#586273', 16, 1);
  });

  const wallTop = makeCanvas16((ctx) => {
    px(ctx, 0, 0, '#747f91', 16, 16);
    px(ctx, 1, 1, '#929eb0', 14, 14);
    px(ctx, 2, 2, '#a7b2c4', 12, 12);
    px(ctx, 3, 3, '#8995a8', 10, 10);
    px(ctx, 1, 1, '#d4af52', 14, 1);
    px(ctx, 0, 15, '#525b6b', 16, 1);
  });

  const makeFloor = (seed: number) =>
    makeCanvas16((ctx) => {
      // Gleaming inlaid checkered marble floor
      px(ctx, 0, 0, '#788496', 16, 16);
      px(ctx, 0, 0, '#9aa6b8', 7, 7);
      px(ctx, 8, 8, '#9aa6b8', 7, 7);
      px(ctx, 8, 0, '#8491a3', 7, 7);
      px(ctx, 0, 8, '#8491a3', 7, 7);
      // Fine gold corner dot
      px(ctx, 7, 7, '#ccb064', 1, 1);
      if (seed === 1) {
        px(ctx, 2, 3, '#b4c0d1', 2, 1);
        px(ctx, 10, 11, '#b4c0d1', 2, 1);
      } else if (seed === 2) {
        px(ctx, 10, 2, '#b4c0d1', 2, 1);
        px(ctx, 2, 12, '#6b7687', 2, 1);
      }
    });

  // Marble palaces have NO cobwebs — clean gilded corner filigree!
  const cornerNw = makeCanvas16((ctx) => {
    px(ctx, 0, 0, '#d4af52', 3, 1);
    px(ctx, 0, 0, '#d4af52', 1, 3);
  });

  const cornerNe = makeCanvas16((ctx) => {
    px(ctx, 13, 0, '#d4af52', 3, 1);
    px(ctx, 15, 0, '#d4af52', 1, 3);
  });

  return {
    wall,
    wallTop,
    floors: [makeFloor(0), makeFloor(1), makeFloor(2)],
    cornerNw,
    cornerNe,
    minimapWall: '#c9d2e0',
    minimapFloor: '#6c778a',
    bevelHighlight: 'rgba(255, 244, 210, 0.36)',
  };
}

function buildUrbanStreet(): BiomeTilesetSprites {
  const wall = makeCanvas16((ctx) => {
    // Karameikan half-timbered plaster & dark timber townhouse facade
    px(ctx, 0, 0, '#594230', 16, 16);
    // Warm limewashed plaster panels
    px(ctx, 1, 2, '#c4b69b', 6, 9);
    px(ctx, 9, 2, '#b8aa8f', 6, 9);
    // Dark oak timber framing
    px(ctx, 0, 0, '#3d2c1e', 16, 2);
    px(ctx, 7, 0, '#3d2c1e', 2, 12);
    px(ctx, 0, 11, '#473425', 16, 1);
    // Stone foundation plinth
    px(ctx, 0, 12, '#5a616e', 16, 3);
    px(ctx, 3, 12, '#737c8c', 4, 2);
    px(ctx, 10, 12, '#737c8c', 4, 2);
    // Warm shuttered window pane
    px(ctx, 3, 4, '#2c221b', 3, 4);
    px(ctx, 4, 5, '#d9a441', 1, 2);
    px(ctx, 0, 15, '#1c1815', 16, 1);
  });

  const wallTop = makeCanvas16((ctx) => {
    // Sloped terracotta-slate city roof shingles
    px(ctx, 0, 0, '#4a2f2b', 16, 16);
    for (let y = 1; y < 15; y += 3) {
      px(ctx, 0, y, '#633e38', 16, 2);
      px(ctx, 0, y + 2, '#331f1c', 16, 1);
      for (let x = (y % 2) * 3; x < 16; x += 4) {
        px(ctx, x, y, '#7a4d45', 1, 2);
      }
    }
    px(ctx, 0, 15, '#241513', 16, 1);
  });

  const makeFloor = (seed: number) =>
    makeCanvas16((ctx) => {
      // Rounded city street cobblestones
      px(ctx, 0, 0, '#2b303b', 16, 16);
      const rows = [
        [0, 0, 5, 3], [6, 0, 5, 3], [12, 0, 4, 3],
        [2, 4, 5, 3], [8, 4, 5, 3], [14, 4, 2, 3],
        [0, 8, 5, 3], [6, 8, 5, 3], [12, 8, 4, 3],
        [3, 12, 5, 3], [9, 12, 5, 3],
      ];
      for (let i = 0; i < rows.length; i++) {
        const [x, y, w, h] = rows[i];
        const shade = (i + seed) % 3 === 0 ? '#555d6e' : (i + seed) % 3 === 1 ? '#48505e' : '#3f4654';
        px(ctx, x, y, shade, w, h);
        px(ctx, x, y, '#646e82', w - 1, 1);
      }
    });

  const cornerNw = makeCanvas16((ctx) => {
    // Street gutter curb stone
    px(ctx, 0, 0, '#6a7487', 4, 1);
    px(ctx, 0, 1, '#3b414d', 3, 1);
  });

  const cornerNe = makeCanvas16((ctx) => {
    px(ctx, 12, 0, '#6a7487', 4, 1);
    px(ctx, 13, 1, '#3b414d', 3, 1);
  });

  return {
    wall,
    wallTop,
    floors: [makeFloor(0), makeFloor(1), makeFloor(2)],
    cornerNw,
    cornerNe,
    minimapWall: '#9c7863',
    minimapFloor: '#424957',
    bevelHighlight: 'rgba(255, 212, 160, 0.25)',
  };
}

function buildEldritchIron(): BiomeTilesetSprites {
  const wall = makeCanvas16((ctx) => {
    // Riveted black-iron / volcanic obsidian fortress walls with eerie rune seams
    px(ctx, 0, 0, '#1b1824', 16, 16);
    px(ctx, 0, 0, '#3e384f', 16, 2);
    px(ctx, 1, 2, '#2a2538', 6, 12);
    px(ctx, 9, 2, '#2a2538', 6, 12);
    // Iron rivets
    for (const [rx, ry] of [[2, 3], [5, 3], [2, 12], [5, 12], [10, 3], [13, 3], [10, 12], [13, 12]]) {
      px(ctx, rx, ry, '#5c5473', 1, 1);
    }
    // Glowing arcane fissure down center seam
    px(ctx, 7, 3, '#6d3fa8', 2, 10);
    px(ctx, 7, 5, '#b784ff', 1, 4);
    px(ctx, 0, 14, '#13101a', 16, 2);
  });

  const wallTop = makeCanvas16((ctx) => {
    px(ctx, 0, 0, '#120f1a', 16, 16);
    px(ctx, 1, 1, '#211c2e', 14, 14);
    px(ctx, 3, 3, '#2c253d', 10, 10);
    px(ctx, 2, 2, '#4a3e66', 1, 1);
    px(ctx, 13, 2, '#4a3e66', 1, 1);
    px(ctx, 2, 13, '#4a3e66', 1, 1);
    px(ctx, 13, 13, '#4a3e66', 1, 1);
  });

  const makeFloor = (seed: number) =>
    makeCanvas16((ctx) => {
      // Dark obsidian-slate floor tiles with faint violet sheen
      px(ctx, 0, 0, '#1d1a26', 16, 16);
      px(ctx, 1, 1, '#292436', 6, 6);
      px(ctx, 9, 1, '#262133', 6, 6);
      px(ctx, 1, 9, '#262133', 6, 6);
      px(ctx, 9, 9, '#292436', 6, 6);
      if (seed === 1) {
        px(ctx, 3, 3, '#583980', 2, 1);
        px(ctx, 11, 11, '#3b334f', 2, 1);
      } else if (seed === 2) {
        px(ctx, 10, 4, '#583980', 2, 1);
        px(ctx, 4, 11, '#3b334f', 2, 1);
      }
    });

  const cornerNw = makeCanvas16((ctx) => {
    // Dark iron floor spike / arcane corner sigil
    px(ctx, 0, 0, '#4c4363', 3, 2);
    px(ctx, 0, 2, '#6d3fa8', 2, 1);
  });

  const cornerNe = makeCanvas16((ctx) => {
    px(ctx, 13, 0, '#4c4363', 3, 2);
    px(ctx, 14, 2, '#6d3fa8', 2, 1);
  });

  return {
    wall,
    wallTop,
    floors: [makeFloor(0), makeFloor(1), makeFloor(2)],
    cornerNw,
    cornerNe,
    minimapWall: '#594a7a',
    minimapFloor: '#241f30',
    bevelHighlight: 'rgba(183, 132, 255, 0.28)',
  };
}

let cachedTilesets: Record<TilesetId, BiomeTilesetSprites> | null = null;

export function getBiomeTilesetSprites(tileset: TilesetId): BiomeTilesetSprites {
  if (!cachedTilesets) {
    const atlas = getSpriteAtlas();
    cachedTilesets = {
      stone_crypt: {
        wall: atlas.canvases.wall,
        wallTop: atlas.canvases.wall_top,
        floors: [atlas.canvases.floor_0, atlas.canvases.floor_1, atlas.canvases.floor_2],
        cornerNw: atlas.canvases.cobweb_nw,
        cornerNe: atlas.canvases.cobweb_ne,
        minimapWall: '#5b6a85',
        minimapFloor: '#283244',
        bevelHighlight: 'rgba(176, 198, 232, 0.25)',
      },
      cavern_rock: buildCavernRock(),
      wilderness_forest: buildWildernessForest(),
      desert_sandstone: buildDesertSandstone(),
      marble_palace: buildMarblePalace(),
      urban_street: buildUrbanStreet(),
      eldritch_iron: buildEldritchIron(),
    };
  }
  return cachedTilesets[tileset] ?? cachedTilesets.stone_crypt;
}
