import type {
  TownBazaarTent,
  TownBuildingPlot,
  TownDistrictZone,
  TownFieldZone,
  TownLandmarkWaypoint,
  TownMapLayout,
  TownMonument,
  TownProp,
  TownScenicBuilding,
  TownStreetNpc,
  TownTileKind,
} from '../../engine/types';

const W = 168;
const H = 124;

/**
 * Declarative builder for the 168x124 Bronze-Age Mesopotamian metropolis of MARI.
 * Faithfully translates every landmark, street, diagonal avenue, octagonal wall,
 * South Bridge, Palace + Lagoon, Temple of Shamash, Grand Bazaar, Ur-Nammu Battle Hall,
 * NE Sun-Wheel Plaza, Western Granaries, Docks, Irrigated Farm-Fields, and ~200+ individual
 * mudbrick houses with narrow dark alleys!
 */
export function buildMariLayout(): TownMapLayout {
  const tiles: TownTileKind[][] = Array.from({ length: H }, () =>
    Array.from({ length: W }, () => 'grass' as TownTileKind)
  );

  const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const setTile = (x: number, y: number, t: TownTileKind) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (inBounds(ix, iy)) tiles[iy][ix] = t;
  };
  const fillRect = (x: number, y: number, w: number, h: number, t: TownTileKind) => {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        setTile(xx, yy, t);
      }
    }
  };
  const fillCircle = (cx: number, cy: number, rad: number, t: TownTileKind) => {
    const r2 = rad * rad;
    for (let yy = Math.floor(cy - rad); yy <= Math.ceil(cy + rad); yy++) {
      for (let xx = Math.floor(cx - rad); xx <= Math.ceil(cx + rad); xx++) {
        if ((xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) <= r2) {
          setTile(xx, yy, t);
        }
      }
    }
  };
  const drawBrushLine = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radius: number,
    t: TownTileKind
  ) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const cx = x0 + (x1 - x0) * f;
      const cy = y0 + (y1 - y0) * f;
      fillCircle(cx, cy, radius, t);
    }
  };

  // Track protected tiles (avenues, plazas, monuments, walls, river) so residential houses never block them!
  const reserved: boolean[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => false));
  const markReservedRect = (x: number, y: number, w: number, h: number) => {
    for (let yy = Math.max(0, y); yy < Math.min(H, y + h); yy++) {
      for (let xx = Math.max(0, x); xx < Math.min(W, x + w); xx++) {
        reserved[yy][xx] = true;
      }
    }
  };
  const reserveBrushLine = (x0: number, y0: number, x1: number, y1: number, rad: number) => {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const cx = x0 + (x1 - x0) * f;
      const cy = y0 + (y1 - y0) * f;
      for (let yy = Math.floor(cy - rad); yy <= Math.ceil(cy + rad); yy++) {
        for (let xx = Math.floor(cx - rad); xx <= Math.ceil(cx + rad); xx++) {
          if (inBounds(xx, yy) && (xx - cx) * (xx - cx) + (yy - cy) * (yy - cy) <= rad * rad) {
            reserved[yy][xx] = true;
          }
        }
      }
    }
  };

  // =========================================================================
  // 1. THE GREAT RIVER & PALACE LAGOON (sweeping West -> South -> Docks -> East)
  // =========================================================================
  const riverWaypoints: Array<[number, number, number]> = [
    [10, 0, 5.2],
    [15, 14, 5.0],
    [20, 30, 4.8],
    [22, 48, 4.8],
    [21, 66, 5.0],
    [21, 84, 5.4],
    [25, 96, 5.4],
    [40, 100, 5.2],
    [60, 100, 5.0],
    [83, 99, 5.0],
    [104, 98, 5.2],
    [118, 91, 6.4], // Wide Docks Basin!
    [132, 88, 5.8],
    [148, 89, 5.0],
    [167, 85, 5.0],
  ];
  for (let i = 0; i < riverWaypoints.length - 1; i++) {
    const [x0, y0, r0] = riverWaypoints[i];
    const [x1, y1, r1] = riverWaypoints[i + 1];
    drawBrushLine(x0, y0, x1, y1, (r0 + r1) / 2, 'water');
  }
  // Extra docks embayment pocket
  fillCircle(120, 88, 7.2, 'water');
  fillCircle(128, 87, 6.5, 'water');

  // Palace Canal & Enclosed Turquoise Palace Lagoon (SW corner, fed directly from river!)
  drawBrushLine(23, 74, 38, 76, 2.4, 'water');
  fillCircle(41, 79, 6.2, 'water');
  fillCircle(42, 83, 5.0, 'water');

  // =========================================================================
  // 2. IRRIGATED RIVERBANK FARM-FIELDS (West & Southwest Banks!)
  // =========================================================================
  const fieldZones: TownFieldZone[] = [];
  const tryAddField = (x: number, y: number, w: number, h: number, orientation: 'h' | 'v') => {
    // Only place field plots strictly on dry land outside the river
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) {
        if (!inBounds(xx, yy) || tiles[yy][xx] === 'water') return;
      }
    }
    fieldZones.push({ x, y, w, h, orientation });
  };
  // West bank patchwork
  for (let y = 2; y < 100; y += 9) {
    for (let x = 1; x < 16; x += 7) {
      tryAddField(x, y, 6, 8, (x + y) % 2 === 0 ? 'h' : 'v');
    }
  }
  // Southwest bank patchwork (south of the river, west of the South Bridge road)
  for (let y = 107; y < 121; y += 7) {
    for (let x = 2; x < 76; x += 9) {
      tryAddField(x, y, 8, 6, (x + y) % 2 === 0 ? 'v' : 'h');
    }
  }

  // =========================================================================
  // 3. OCTAGONAL FORTIFIED MUDBRICK CITY WALLS & WATCHTOWERS
  // =========================================================================
  // Polygon defining interior of Mari (excluding SW Palace which has its own fortress wall)
  const insideMariOctagon = (x: number, y: number): boolean => {
    if (y < 9 || y > 86) return false;
    if (x < 33 || x > 133) return false;
    // NW bevel: (48,9) -> (33,24)
    if (x + y < 57) return false;
    // NE bevel: (118,9) -> (133,24)
    if (x - y > 109) return false;
    // SE bevel: (102,86) -> (133,56)
    if (x + y > 189) return false;
    // SW Palace footprint handled separately
    if (x < 68 && y > 65) return false;
    return true;
  };

  // Paint main octagonal city wall perimeter
  const wallEdges: Array<[number, number, number, number]> = [
    [48, 8, 118, 8], // North wall
    [48, 8, 33, 24], // NW diagonal wall
    [33, 24, 33, 65], // West wall
    [33, 65, 68, 65], // Palace North divider wall
    [68, 65, 68, 86], // Palace East divider wall
    [68, 86, 102, 86], // South Bazaar wall
    [102, 86, 133, 56], // SE diagonal wall
    [133, 56, 133, 24], // East wall
    [133, 24, 118, 8], // NE diagonal wall
  ];
  for (const [x0, y0, x1, y1] of wallEdges) {
    drawBrushLine(x0, y0, x1, y1, 1.0, 'wall_stone');
    reserveBrushLine(x0, y0, x1, y1, 2.2);
  }

  // Palace Outer Citadel Wall (wraps SW corner + Palace Lagoon!)
  const palaceWalls: Array<[number, number, number, number]> = [
    [33, 65, 31, 72],
    [33, 81, 33, 89],
    [33, 89, 68, 89],
    [68, 86, 68, 89],
  ];
  for (const [x0, y0, x1, y1] of palaceWalls) {
    drawBrushLine(x0, y0, x1, y1, 0.9, 'wall_stone');
    reserveBrushLine(x0, y0, x1, y1, 1.8);
  }
  // Keep Palace canal flowing openly through the west palace wall
  drawBrushLine(23, 74, 38, 76, 2.2, 'water');

  const wallTowers: Array<{ x: number; y: number }> = [
    { x: 47, y: 7 },
    { x: 76, y: 7 },
    { x: 103, y: 7 },
    { x: 118, y: 7 },
    { x: 132, y: 23 },
    { x: 132, y: 55 },
    { x: 101, y: 85 },
    { x: 67, y: 85 },
    { x: 32, y: 23 },
    { x: 32, y: 64 },
    { x: 78, y: 85 }, // South Gate West Tower
    { x: 87, y: 85 }, // South Gate East Tower
  ];

  // =========================================================================
  // 4. GRAND AVENUES, SOUTH BRIDGE, DOCKS & THREE CITY GATES
  // =========================================================================
  // South Caravan Approach + Grand Stone Bridge across the Great River!
  fillRect(81, 106, 5, 18, 'dirt_road');
  fillRect(81, 86, 5, 9, 'cobble'); // Landing between Bridge & South Gate
  // The Bridge itself (y=94..106)
  fillRect(81, 94, 5, 13, 'bridge');
  // Bridge stone parapets on outer left/right edges
  fillRect(80, 95, 1, 11, 'wall_stone');
  fillRect(86, 95, 1, 11, 'wall_stone');

  // Grand North-South Processional Avenue (South Gate -> Grand Bazaar -> Temple of Shamash -> Battle Hall!)
  fillRect(81, 22, 5, 65, 'cobble');
  markReservedRect(79, 21, 9, 68);

  // Grand East-West Temple Avenue (West Granaries -> Temple of Shamash -> Sun-Wheel Plaza -> East Wall!)
  fillRect(35, 45, 96, 4, 'cobble');
  markReservedRect(34, 44, 98, 6);

  // Palace & Bazaar Boulevard (y=61..63 across city)
  fillRect(35, 61, 86, 3, 'dirt_road');
  markReservedRect(34, 60, 88, 5);
  // Open Palace Grand North Gate (x=52..56, y=64..66)
  fillRect(52, 64, 5, 4, 'cobble');
  markReservedRect(50, 63, 9, 6);

  // NW Diagonal Avenue (NW Gate -> Temple of Shamash NW corner!)
  drawBrushLine(18, 0, 41, 17, 1.5, 'dirt_road'); // Outer NW river road
  drawBrushLine(41, 17, 73, 39, 1.6, 'dirt_road');
  reserveBrushLine(41, 17, 73, 39, 2.8);
  // Clear NW Gate through the diagonal wall
  fillCircle(41, 16, 2.2, 'cobble');

  // SE Diagonal Avenue (SE Gate -> Temple of Shamash & Sun-Wheel Plaza!)
  drawBrushLine(121, 67, 167, 67, 1.5, 'dirt_road'); // Outer East desert road
  drawBrushLine(121, 67, 94, 52, 1.6, 'dirt_road');
  reserveBrushLine(121, 67, 94, 52, 2.8);
  drawBrushLine(121, 67, 115, 34, 1.5, 'dirt_road');
  reserveBrushLine(121, 67, 115, 34, 2.6);
  // Clear SE Gate through the SE diagonal wall
  fillCircle(121, 67, 2.2, 'cobble');

  // NE Sun-Wheel Circular Plaza (centered at x=115, y=32, radius 6) + Radial Spokes!
  fillCircle(115, 32, 6.2, 'cobble');
  reserveBrushLine(115, 32, 115, 32, 7.2);
  const wheelSpokes: Array<[number, number]> = [
    [115, 11], // North spoke
    [129, 25], // NE spoke
    [130, 38], // East spoke
    [94, 42],  // West-SW spoke to Temple of Shamash
    [103, 18], // NW spoke to Ur-Nammu Battle Hall
  ];
  for (const [sx, sy] of wheelSpokes) {
    drawBrushLine(115, 32, sx, sy, 1.3, 'dirt_road');
    reserveBrushLine(115, 32, sx, sy, 2.4);
  }

  // Secondary Street Grid (NW Quarter, West Quarter, North Avenue, East Warrens)
  fillRect(36, 25, 44, 2, 'dirt_road');
  markReservedRect(35, 24, 46, 4);
  fillRect(56, 12, 2, 50, 'dirt_road');
  markReservedRect(55, 11, 4, 52);
  fillRect(102, 12, 2, 72, 'dirt_road');
  markReservedRect(101, 11, 4, 74);

  // Outer Dockside Roads (connecting South Gate <-> The Docks <-> SE Gate!)
  drawBrushLine(85, 89, 112, 82, 1.4, 'dirt_road');
  drawBrushLine(112, 82, 123, 69, 1.4, 'dirt_road');
  // Paved Quay & 4 Wooden Timber Piers jutting into The Docks basin!
  fillRect(107, 78, 26, 4, 'cobble');
  markReservedRect(105, 76, 30, 18);
  for (const px of [110, 116, 122, 128]) {
    fillRect(px, 82, 3, 7, 'planks');
  }

  // =========================================================================
  // 5. GRAND LANDMARK PLAZAS & MONUMENTS
  // =========================================================================
  // A. TEMPLE OF SHAMASH (Dead Center: Solar Courtyard x=71..95, y=35..59; Ziggurat x=74..92, y=38..56)
  fillRect(71, 35, 25, 25, 'cobble');
  markReservedRect(69, 33, 29, 28);

  // B. THE GRAND BAZAAR (South-Center: x=70..100, y=64..84)
  fillRect(70, 64, 31, 21, 'cobble');
  markReservedRect(69, 63, 33, 23);

  // C. UR-NAMMU BATTLE HALL (North Wall: x=80..100, y=10..22)
  fillRect(78, 10, 24, 14, 'cobble');
  markReservedRect(76, 9, 28, 16);

  // D. THE PALACE GROUNDS (SW Enclosure: x=35..67, y=66..88)
  fillRect(47, 66, 20, 22, 'cobble');
  // Lush Palace Palm Gardens around the Lagoon
  for (const [gx, gy] of [
    [36, 68], [39, 68], [43, 68], [46, 68],
    [48, 84], [52, 85], [58, 85], [64, 85],
  ]) {
    setTile(gx, gy, 'garden');
  }
  for (const [tx, ty] of [
    [35, 70], [45, 70], [47, 73], [47, 81], [65, 68], [65, 84],
  ]) {
    setTile(tx, ty, 'tree');
  }
  markReservedRect(33, 65, 36, 25);

  // E. WESTERN PALM GARDENS (double symmetrical row of palms above the Palace wall — from drawing!)
  for (let gy = 48; gy <= 59; gy += 3) {
    setTile(48, gy, 'tree');
    setTile(49, gy, 'garden');
    setTile(52, gy, 'tree');
    setTile(53, gy, 'garden');
  }
  markReservedRect(46, 46, 9, 16);

  // F. WESTERN GRANARY COMPOUND (4 large rectangular storehouses on far west — from drawing!)
  markReservedRect(35, 45, 11, 17);

  const monuments: TownMonument[] = [
    {
      id: 'mon_temple_of_shamash',
      kind: 'ziggurat',
      x: 75,
      y: 39,
      w: 17,
      h: 17,
      label: 'TEMPLE OF SHAMASH',
      subtitle: 'Four-tiered solar ziggurat of lapis & sun-baked brick',
      solidRect: { x: 76, y: 40, w: 15, h: 15 },
    },
    {
      id: 'mon_the_palace',
      kind: 'palace_citadel',
      x: 50,
      y: 69,
      w: 15,
      h: 14,
      label: 'THE PALACE OF MARI',
      subtitle: 'Royal Citadel overlooking the Canal Lagoon',
      solidRect: { x: 51, y: 70, w: 13, h: 12 },
    },
    {
      id: 'mon_ur_nammu_hall',
      kind: 'battle_hall',
      x: 80,
      y: 10,
      w: 20,
      h: 10,
      label: 'UR-NAMMU BATTLE HALL',
      subtitle: 'Bronze-bannered arena & hall of mercenaries',
      solidRect: { x: 81, y: 11, w: 18, h: 8 },
    },
    {
      id: 'mon_sun_wheel_obelisk',
      kind: 'sun_obelisk',
      x: 114,
      y: 31,
      w: 3,
      h: 3,
      label: 'Sun-Wheel Plaza',
      solidRect: { x: 114, y: 31, w: 3, h: 3 },
    },
  ];

  // =========================================================================
  // 6. PRE-BUILT INTERACTIVE CITY SHOPS & SERVICES (ALL ALREADY OPEN!)
  // =========================================================================
  const buildings: TownBuildingPlot[] = [
    // Temple of Shamash Entrance Sanctuary (right at the southern stair landing!)
    {
      buildingId: 'temple',
      x: 81,
      y: 56,
      w: 5,
      h: 2,
      doorX: 83,
      doorY: 58,
      roofColor: '#1f5a87',
      roofHighlight: '#3b8ec4',
      wallStyle: 'shrine',
      shortLabel: 'Temple of Shamash',
    },
    // Ur-Nammu Battle Hall Flanking Halls (Mercenary Tavern & Bronze Forge!)
    {
      buildingId: 'tavern',
      x: 75,
      y: 19,
      w: 5,
      h: 3,
      doorX: 77,
      doorY: 22,
      roofColor: '#9e4d29',
      roofHighlight: '#cf7444',
      wallStyle: 'stone',
      shortLabel: 'Ur-Nammu Alehouse',
    },
    {
      buildingId: 'blacksmith',
      x: 100,
      y: 19,
      w: 5,
      h: 3,
      doorX: 102,
      doorY: 22,
      roofColor: '#6e4532',
      roofHighlight: '#9e684e',
      wallStyle: 'stone',
      shortLabel: 'Bronze Arms Forge',
    },
    // Grand Bazaar Perimeter Guild Shops (Outfitter, Apothecary, Emporium, Bakery, Market Hall!)
    {
      buildingId: 'outfitter',
      x: 70,
      y: 65,
      w: 4,
      h: 3,
      doorX: 72,
      doorY: 68,
      roofColor: '#9e6c38',
      roofHighlight: '#cf9b61',
      wallStyle: 'stone',
      shortLabel: 'Caravan Outfitter',
    },
    {
      buildingId: 'apothecary',
      x: 70,
      y: 72,
      w: 4,
      h: 3,
      doorX: 72,
      doorY: 75,
      roofColor: '#3a7554',
      roofHighlight: '#5fa67e',
      wallStyle: 'stone',
      shortLabel: 'Incense & Alchemist',
    },
    {
      buildingId: 'market_hall',
      x: 70,
      y: 79,
      w: 5,
      h: 3,
      doorX: 72,
      doorY: 82,
      roofColor: '#b34332',
      roofHighlight: '#e3715d',
      wallStyle: 'manor',
      shortLabel: 'Grand Bazaar Exchange',
    },
    {
      buildingId: 'emporium',
      x: 96,
      y: 65,
      w: 4,
      h: 3,
      doorX: 98,
      doorY: 68,
      roofColor: '#5c3c80',
      roofHighlight: '#8e67ba',
      wallStyle: 'manor',
      shortLabel: 'Relic & Curio Tent',
    },
    {
      buildingId: 'bakery',
      x: 96,
      y: 72,
      w: 4,
      h: 3,
      doorX: 98,
      doorY: 75,
      roofColor: '#b87137',
      roofHighlight: '#e6a063',
      wallStyle: 'stone',
      shortLabel: 'Flatbread & Dates',
    },
    {
      buildingId: 'watch',
      x: 94,
      y: 79,
      w: 5,
      h: 3,
      doorX: 96,
      doorY: 82,
      roofColor: '#7d5f3e',
      roofHighlight: '#ad8961',
      wallStyle: 'palisade',
      shortLabel: 'South Gate Watch',
    },
    // Sun-Wheel Plaza (NE) — Bank Vault, Astral Spire (Mage Tower) & Caravanserai House!
    {
      buildingId: 'bank',
      x: 108,
      y: 25,
      w: 4,
      h: 3,
      doorX: 110,
      doorY: 28,
      roofColor: '#a68232',
      roofHighlight: '#deb95b',
      wallStyle: 'manor',
      shortLabel: 'Vault of Silver Scales',
    },
    {
      buildingId: 'mage_tower',
      x: 118,
      y: 25,
      w: 4,
      h: 3,
      doorX: 120,
      doorY: 28,
      roofColor: '#2d5385',
      roofHighlight: '#5c8bc7',
      wallStyle: 'shrine',
      shortLabel: 'Astral Star-Spire',
    },
    {
      buildingId: 'house',
      x: 118,
      y: 35,
      w: 4,
      h: 3,
      doorX: 120,
      doorY: 38,
      roofColor: '#9c7344',
      roofHighlight: '#cfa36e',
      wallStyle: 'manor',
      shortLabel: 'Caravanserai Villa',
    },
    // The Docks — Caravan Stables & River Barge Wharf!
    {
      buildingId: 'stables',
      x: 122,
      y: 74,
      w: 5,
      h: 3,
      doorX: 124,
      doorY: 77,
      roofColor: '#8c5e35',
      roofHighlight: '#bd8859',
      wallStyle: 'stone',
      shortLabel: 'Dockside Caravan Yard',
    },
    // NW Gate — Hall of the Fallen Memorial
    {
      buildingId: 'graveyard',
      x: 47,
      y: 12,
      w: 4,
      h: 3,
      doorX: 49,
      doorY: 15,
      roofColor: '#5c554d',
      roofHighlight: '#8c8379',
      wallStyle: 'stone',
      shortLabel: 'Sun-Fallen Cairn',
    },
  ];
  for (const b of buildings) {
    markReservedRect(b.x - 1, b.y - 1, b.w + 2, b.h + 3);
    // Guarantee doorstep tile is paved and walkable
    setTile(b.doorX, b.doorY, 'cobble');
  }

  // =========================================================================
  // 7. COLORFUL GRAND BAZAAR TENTS & STALLS (40+ striped desert awnings!)
  // =========================================================================
  const tentPalettes: Array<[string, string]> = [
    ['#c43b2b', '#f2cf7e'], // Crimson & Saffron
    ['#266985', '#e8d5a3'], // Lapis & Cream
    ['#cc8b29', '#7d281e'], // Ochre & Rust
    ['#367554', '#f0d88b'], // Emerald & Gold
    ['#753978', '#e6c278'], // Tyrian Purple & Gold
  ];
  const bazaarTents: TownBazaarTent[] = [];
  const tentCoords: Array<[number, number, number, number]> = [
    // West Bazaar Wing (x=75..80)
    [76, 65, 2, 2], [79, 65, 2, 2],
    [76, 69, 2, 2], [79, 70, 2, 2],
    [76, 74, 2, 2], [79, 75, 2, 2],
    [76, 79, 2, 2], [79, 80, 2, 2],
    // East Bazaar Wing (x=87..94)
    [87, 65, 2, 2], [90, 65, 2, 2], [93, 66, 2, 2],
    [87, 70, 2, 2], [91, 69, 2, 2], [93, 72, 2, 2],
    [87, 75, 2, 2], [90, 74, 2, 2], [92, 76, 2, 2],
    [87, 80, 2, 2], [90, 79, 2, 2],
    // Dockside Wharf Canopies
    [108, 75, 2, 2], [112, 75, 2, 2], [116, 75, 2, 2],
  ];
  tentCoords.forEach(([tx, ty, tw, th], idx) => {
    const [color, stripeColor] = tentPalettes[idx % tentPalettes.length];
    bazaarTents.push({ x: tx, y: ty, w: tw, h: th, color, stripeColor, solid: true });
    markReservedRect(tx, ty, tw, th);
  });

  // =========================================================================
  // 8. HUNDREDS OF INDIVIDUAL MUDBRICK HOUSES + DARK ALLEYS (All Quarters!)
  // =========================================================================
  const scenicBuildings: TownScenicBuilding[] = [];

  // 8a. Named Landmark Scenic Buildings (Western Granaries & Dockside Tavern!)
  scenicBuildings.push(
    {
      id: 'ss_granary_1', x: 36, y: 46, w: 6, h: 3, doorX: 39, doorY: 49,
      roofColor: '#a88450', roofHighlight: '#d4b279', wallStyle: 'stone',
      shortLabel: 'Royal Barley Granary',
      description: 'Towering mudbrick grain silos sealed with the wax stamp of Mari’s Steward.',
    },
    {
      id: 'ss_granary_2', x: 36, y: 51, w: 6, h: 3, doorX: 39, doorY: 54,
      roofColor: '#9e7a48', roofHighlight: '#c9a671', wallStyle: 'stone',
      shortLabel: 'River-Salt Warehouse',
      description: 'Cool thick-walled vaults stacked high with salt blocks and sesame-oil amphorae.',
    },
    {
      id: 'ss_granary_3', x: 36, y: 56, w: 6, h: 3, doorX: 39, doorY: 59,
      roofColor: '#ad8954', roofHighlight: '#d9b77e', wallStyle: 'stone',
      shortLabel: 'Cedar Timber Storehouse',
      description: 'Fragrant logs floated downriver from the northern Cedar Forest.',
    },
    {
      id: 'ss_dock_tavern', x: 116, y: 74, w: 4, h: 3, doorX: 118, doorY: 77,
      roofColor: '#8c4427', roofHighlight: '#bd6842', wallStyle: 'stone',
      shortLabel: 'The Reed & Dagger',
      dialogueNpcId: 'ss_dock_captain_nabu',
      description: 'A smoky riverside dive where bargemen, smugglers, and mercenaries trade knives and rumors.',
    }
  );
  for (const sb of scenicBuildings) {
    markReservedRect(sb.x - 1, sb.y - 1, sb.w + 2, sb.h + 2);
  }

  // Reserve street NPC plazas, landmark waypoints, and exit gate paths BEFORE packing mudbrick houses!
  const streetNpcs: TownStreetNpc[] = [
    { npcId: 'ss_bridge_warden_enki', x: 84, y: 92 },
    { npcId: 'ss_bazaar_broker_ishtar', x: 82, y: 69 },
    { npcId: 'ss_high_priest_shamash', x: 85, y: 58 },
    { npcId: 'ss_arena_master_ur', x: 84, y: 23 },
    { npcId: 'ss_palace_herald_sargon', x: 54, y: 63 },
    { npcId: 'ss_dock_captain_nabu', x: 118, y: 78 },
    { npcId: 'ss_alley_fence_kassu', x: 112, y: 54 },
  ];

  const landmarks: TownLandmarkWaypoint[] = [
    { id: 'lm_bridge', label: 'South Bridge & Gate', icon: '🌉', x: 83, y: 92 },
    { id: 'lm_bazaar', label: 'The Grand Bazaar', icon: '⛺', x: 83, y: 72 },
    { id: 'lm_shamash', label: 'Temple of Shamash', icon: '☀', x: 83, y: 59 },
    { id: 'lm_battle_hall', label: 'Ur-Nammu Battle Hall', icon: '⚔', x: 83, y: 23 },
    { id: 'lm_palace', label: 'The Palace Gate', icon: '👑', x: 54, y: 62 },
    { id: 'lm_sun_wheel', label: 'Sun-Wheel Plaza (NE)', icon: '🏛', x: 115, y: 36 },
    { id: 'lm_docks', label: 'The Docks', icon: '⚓', x: 118, y: 79 },
    { id: 'lm_warrens', label: 'The Kiln Warrens', icon: '🗡', x: 111, y: 55 },
  ];

  // 3 Real World-Map Exit Gates (South Bridge Road, NW River Road, SE Desert Road!)
  const gateTiles: Array<{ x: number; y: number }> = [
    // South Bridge Road Exit (bottom edge of bridge approach)
    { x: 81, y: 122 }, { x: 82, y: 122 }, { x: 83, y: 122 }, { x: 84, y: 122 }, { x: 85, y: 122 },
    // Northwest River Gate (outside NW bevel)
    { x: 37, y: 13 }, { x: 38, y: 14 }, { x: 39, y: 14 },
    // Southeast Caravan Gate (outside SE bevel)
    { x: 125, y: 66 }, { x: 125, y: 67 }, { x: 125, y: 68 },
  ];

  for (const npc of streetNpcs) {
    markReservedRect(npc.x - 1, npc.y - 1, 3, 3);
    if (tiles[npc.y]?.[npc.x] === 'grass') setTile(npc.x, npc.y, 'dirt_road');
  }
  for (const lm of landmarks) {
    markReservedRect(lm.x - 1, lm.y - 1, 3, 3);
    if (tiles[lm.y]?.[lm.x] === 'grass') setTile(lm.x, lm.y, 'dirt_road');
  }
  // Connect Kiln Warrens alley square (111,55)-(112,54) cleanly to the east avenue (x=102)
  drawBrushLine(103, 55, 112, 54, 1.1, 'dirt_road');
  reserveBrushLine(103, 55, 112, 54, 1.8);
  for (const gt of gateTiles) {
    markReservedRect(gt.x - 1, gt.y - 1, 3, 3);
    setTile(gt.x, gt.y, 'dirt_road');
  }

  // 8b. Auto-pack individual Mesopotamian mudbrick houses off every street & alley!
  const houseColors: Array<[string, string]> = [
    ['#a8814e', '#d1ad77'], // Sun-baked ochre
    ['#9c7143', '#c79a67'], // Warm clay
    ['#b38c59', '#dbb984'], // Pale sandstone
    ['#94643c', '#bf8c60'], // Terracotta plaster
    ['#a37d52', '#cca678'], // Desert mudbrick
  ];
  const occupiedHouse: boolean[][] = Array.from({ length: H }, () => Array.from({ length: W }, () => false));
  const canPlaceHouse = (hx: number, hy: number, hw: number, hh: number): boolean => {
    // Check 1-tile clearance around every house so narrow 1-tile dark alleys ALWAYS remain walkable!
    for (let yy = hy - 1; yy <= hy + hh; yy++) {
      for (let xx = hx - 1; xx <= hx + hw; xx++) {
        if (!inBounds(xx, yy)) return false;
        if (occupiedHouse[yy][xx]) return false;
      }
    }
    for (let yy = hy; yy < hy + hh; yy++) {
      for (let xx = hx; xx < hx + hw; xx++) {
        if (!insideMariOctagon(xx, yy)) return false;
        if (reserved[yy][xx]) return false;
        if (tiles[yy][xx] !== 'grass') return false;
      }
    }
    // Ensure south doorstep tile is inside the city and walkable
    const doorY = hy + hh;
    const doorX = hx + Math.floor(hw / 2);
    if (!inBounds(doorX, doorY) || tiles[doorY][doorX] === 'water' || tiles[doorY][doorX] === 'wall_stone') {
      return false;
    }
    return true;
  };

  let houseIdx = 0;
  for (let y = 10; y <= 83; y += 1) {
    for (let x = 34; x <= 131; x += 1) {
      const hHash = Math.abs((x * 41 + y * 67 + houseIdx * 13) % 29);
      // Leave occasional tiny sun-courtyards & cross-alley cut-throughs
      if (hHash === 0) continue;
      const hw = hHash % 5 === 0 ? 3 : 2;
      const hh = hHash % 7 === 0 ? 3 : 2;
      if (!canPlaceHouse(x, y, hw, hh)) continue;

      const [roofColor, roofHighlight] = houseColors[houseIdx % houseColors.length];
      for (let yy = y; yy < y + hh; yy++) {
        for (let xx = x; xx < x + hw; xx++) {
          occupiedHouse[yy][xx] = true;
        }
      }
      // Pave the narrow alley right in front of each house doorway with packed desert earth!
      for (let xx = x; xx < x + hw; xx++) {
        if (inBounds(xx, y + hh) && tiles[y + hh][xx] === 'grass') {
          tiles[y + hh][xx] = 'dirt_road';
        }
      }
      scenicBuildings.push({
        id: `mari_house_${houseIdx++}`,
        x,
        y,
        w: hw,
        h: hh,
        doorX: x + Math.floor(hw / 2),
        doorY: y + hh,
        roofColor,
        roofHighlight,
        wallStyle: 'stone',
        shortLabel: '',
        description: 'A sun-baked mudbrick dwelling with shuttered upper windows and clay jars on the roof.',
      });
    }
  }

  // Scatter palm trees along the outer riverbanks & plazas for lush Bronze-Age atmosphere
  for (const [tx, ty] of [
    [28, 30], [27, 42], [28, 56], [28, 68],
    [72, 91], [76, 91], [90, 91], [96, 90], [103, 89],
    [73, 37], [93, 37], [73, 57], [93, 57],
    [110, 32], [120, 32],
    [135, 79], [139, 80], [105, 81],
  ]) {
    if (inBounds(tx, ty) && tiles[ty][tx] === 'grass' && !occupiedHouse[ty][tx]) {
      setTile(tx, ty, 'tree');
    }
  }

  // =========================================================================
  // 9. PROPS, LANTERNS, WELLS, NOTICE BOARD & DOCKSIDE BARGES
  // =========================================================================
  const props: TownProp[] = [
    // South Bridge 4 blazing lantern pylons!
    { kind: 'lantern', x: 81, y: 95, solid: false },
    { kind: 'lantern', x: 85, y: 95, solid: false },
    { kind: 'lantern', x: 81, y: 105, solid: false },
    { kind: 'lantern', x: 85, y: 105, solid: false },
    // South Gate & Grand Bazaar
    { kind: 'lantern', x: 80, y: 87, solid: false },
    { kind: 'lantern', x: 86, y: 87, solid: false },
    { kind: 'notice_board', x: 80, y: 63, solid: true, action: 'quests', label: 'Mari Bazaar Edict Board' },
    { kind: 'well', x: 85, y: 63, solid: true, label: 'Bazaar Cistern Well' },
    { kind: 'lantern', x: 75, y: 67, solid: false },
    { kind: 'lantern', x: 95, y: 67, solid: false },
    { kind: 'lantern', x: 75, y: 78, solid: false },
    { kind: 'lantern', x: 95, y: 78, solid: false },
    // Temple of Shamash Plaza Lanterns
    { kind: 'lantern', x: 73, y: 40, solid: false },
    { kind: 'lantern', x: 93, y: 40, solid: false },
    { kind: 'lantern', x: 73, y: 55, solid: false },
    { kind: 'lantern', x: 93, y: 55, solid: false },
    // Ur-Nammu Battle Hall Torch Braziers & Weapon Racks
    { kind: 'lantern', x: 81, y: 22, solid: false },
    { kind: 'lantern', x: 85, y: 22, solid: false },
    { kind: 'weapon_rack', x: 88, y: 21, solid: true },
    { kind: 'weapon_rack', x: 92, y: 21, solid: true },
    // Palace North Gate Banners & Lamps
    { kind: 'festival_banner', x: 51, y: 64, solid: false },
    { kind: 'festival_banner', x: 57, y: 64, solid: false },
    { kind: 'lantern', x: 51, y: 62, solid: false },
    { kind: 'lantern', x: 57, y: 62, solid: false },
    // Sun-Wheel Plaza Lanterns
    { kind: 'lantern', x: 111, y: 29, solid: false },
    { kind: 'lantern', x: 119, y: 29, solid: false },
    { kind: 'lantern', x: 111, y: 35, solid: false },
    { kind: 'lantern', x: 119, y: 35, solid: false },
    // The Docks — Crates, Barrels, Lanterns & Moored River Barge!
    { kind: 'crate_stack', x: 108, y: 79, solid: true },
    { kind: 'barrel', x: 115, y: 79, solid: true },
    { kind: 'crate_stack', x: 121, y: 79, solid: true },
    { kind: 'ship_prow', x: 111, y: 89, solid: false },
    { kind: 'ship_prow', x: 123, y: 89, solid: false },
    { kind: 'lantern', x: 111, y: 81, solid: false },
    { kind: 'lantern', x: 123, y: 81, solid: false },
    { kind: 'lantern', x: 129, y: 81, solid: false },
    // NW & SE Gates
    { kind: 'lantern', x: 40, y: 17, solid: false },
    { kind: 'lantern', x: 120, y: 67, solid: false },
  ];

  // =========================================================================
  // 10. NAMED DISTRICTS (Including Shady & Cutthroat Dark Alley Zones!)
  // =========================================================================
  const districts: TownDistrictZone[] = [
    {
      id: 'dist_bridge',
      name: 'The Great River Bridge',
      subtitle: 'Caravan carts, toll-guards & the rushing waters of Mari',
      x: 74, y: 89, w: 18, h: 35,
      dangerLevel: 'safe',
    },
    {
      id: 'dist_bazaar',
      name: 'The Grand Bazaar',
      subtitle: 'Saffron smoke, striped awnings, spice hawkers & clinking silver',
      x: 68, y: 61, w: 34, h: 26,
      dangerLevel: 'safe',
    },
    {
      id: 'dist_shamash',
      name: 'Plaza of Shamash',
      subtitle: 'Sun-baked lapis stairs, incense & chanting solar priests',
      x: 69, y: 34, w: 28, h: 27,
      dangerLevel: 'safe',
    },
    {
      id: 'dist_palace',
      name: 'The Palace Quarter',
      subtitle: 'Royal colonnades, date-palm terraces & the turquoise lagoon',
      x: 33, y: 64, w: 35, h: 26,
      dangerLevel: 'safe',
    },
    {
      id: 'dist_granaries',
      name: 'Western Granaries & Gardens',
      subtitle: 'Towering barley silos, cedar yards & shaded oasis channels',
      x: 33, y: 44, w: 24, h: 20,
      dangerLevel: 'safe',
    },
    {
      id: 'dist_battle_hall',
      name: 'Ur-Nammu Battle Hall',
      subtitle: 'Clashing bronze, arena roars & scarred desert sellswords',
      x: 74, y: 9, w: 32, h: 17,
      dangerLevel: 'safe',
    },
    {
      id: 'dist_sun_wheel',
      name: 'Sun-Wheel Plaza',
      subtitle: 'Moneychangers, star-scribes & caravanserai balconies',
      x: 105, y: 22, w: 22, h: 20,
      dangerLevel: 'safe',
    },
    {
      id: 'dist_docks',
      name: 'The Docks of Mari',
      subtitle: 'Tarred cedar piers, unloading river barges & rough waterfront dives',
      x: 104, y: 72, w: 36, h: 24,
      dangerLevel: 'shady',
    },
    {
      id: 'dist_east_warrens',
      name: 'The Kiln Warrens',
      subtitle: 'Crooked mudbrick alleys, deep shadows & whispered deals',
      x: 102, y: 42, w: 30, h: 30,
      dangerLevel: 'cutthroat',
    },
    {
      id: 'dist_nw_alleys',
      name: 'Old Tannery Backstreets',
      subtitle: 'Tight shuttered lanes & sour-smelling cut-throughs off the NW road',
      x: 34, y: 12, w: 38, h: 32,
      dangerLevel: 'shady',
    },
    {
      id: 'dist_north_shadow',
      name: 'Shadow-Alley of Ur-Nammu',
      subtitle: 'Dark back-courts behind the Battle Hall where debts are settled in steel',
      x: 56, y: 10, w: 19, h: 24,
      dangerLevel: 'cutthroat',
    },
    {
      id: 'dist_farmlands',
      name: 'Irrigated River Fields',
      subtitle: 'Sun-drenched barley plots & muddy canal levees outside the walls',
      x: 0, y: 0, w: 32, h: 124,
      dangerLevel: 'safe',
    },
  ];

  return {
    townId: 'mari',
    style: 'city',
    theme: 'mesopotamian',
    width: W,
    height: H,
    // Spawn right on the northern span of the Great River Bridge looking straight at the South Gate, Bazaar & Ziggurat!
    spawnX: 83,
    spawnY: 96,
    gateLabel: 'Leave Mari — Shifting Sands Region Map',
    gateTiles,
    tiles,
    buildings,
    scenicBuildings,
    props,
    streetNpcs,
    districts,
    monuments,
    bazaarTents,
    fieldZones,
    wallTowers,
    landmarks,
    ambientCrowdCount: 62,
    alleyEncounterNpcIds: {
      ambush: 'ss_alley_muggers',
      peddler: 'ss_alley_peddler',
    },
  };
}

export const MARI_LAYOUT: TownMapLayout = buildMariLayout();
