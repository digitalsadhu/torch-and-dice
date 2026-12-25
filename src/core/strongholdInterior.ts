import {
  BuildingInteriorLayout,
  InteriorProp,
  InteriorStation,
  InteriorTileKind,
  StrongholdState,
} from '../engine/types';
import { STRONGHOLD_TIERS, StrongholdTier } from './strongholdData';

export interface StrongholdVisualGuard {
  x: number;
  y: number;
  sprite: string;
  label: string;
}

/**
 * Dynamically generates the walkable 25×18 Domain Stronghold interior from live `StrongholdState`.
 * Every Tier upgrade (1→4), Class Wing (Lv 1–3 across all 7 classes), Trophy Hall banner,
 * and Garrison guard count visibly transforms the architecture, flooring, props, and stations!
 */
export function buildStrongholdInterior(sh: StrongholdState): BuildingInteriorLayout {
  const width = 25;
  const height = 18;
  const tier = (sh.tier ?? 1) as StrongholdTier;
  const wings = sh.wings ?? {};
  const dwLv = wings.dwarf ?? 0;
  const fLv = wings.fighter ?? 0;
  const thLv = wings.thief ?? 0;
  const muLv = wings['magic-user'] ?? 0;
  const clLv = wings.cleric ?? 0;
  const haLv = wings.halfling ?? 0;
  const elLv = wings.elf ?? 0;

  const baseFloor: InteriorTileKind = tier >= 2 ? 'stone_floor' : 'wood_floor';

  // Base architectural shell (25 chars × 18 rows)
  // Left wing rooms: x=1..6 (NW Dwarf y=1..5, W Fighter y=7..10, SW Thief y=12..15)
  // Center Great Hall: x=8..16 (North Dais y=1..5, Nave y=6..10, Cloister & Drafting y=11..15)
  // Right wing rooms: x=18..23 (NE Magic-User y=1..5, E Cleric y=7..10, SE Halfling y=12..15)
  const rawRows = [
    '#########################', // y=0
    '#......#.........#......#', // y=1
    '#......#.........#......#', // y=2
    '#......#.........#......#', // y=3
    '#................. ......', // placeholder replaced below
  ];
  void rawRows;

  const rows: string[] = [
    '#########################', // y=0
    '#......#.........#......#', // y=1  NW: Dwarf (1..6), Dais (8..16), NE: M-U (18..23)
    '#......#.........#......#', // y=2
    '#......#.........#......#', // y=3
    '#.......................#', // y=4  Open archways into NW Forge & NE Spire!
    '#......#.........#......#', // y=5
    '########.........########', // y=6  Divider walls
    '#......#.........#......#', // y=7  Mid-W: Fighter (1..6), Nave (8..16), Mid-E: Cleric (18..23)
    '#......#.........#......#', // y=8
    '#.......................#', // y=9  Open archways into Fighter Barracks & Cleric Abbey!
    '#......#.........#......#', // y=10
    '########.........########', // y=11 Divider walls
    '#......#.........#......#', // y=12 SW: Thief (1..6), S-Hall/Elf Cloister (8..16), SE: Halfling (18..23)
    '#.......................#', // y=13 Open archways into Shadow Guildhall & Shire Cellar!
    '#......#.........#......#', // y=14
    '#......#.........#......#', // y=15
    '###########EEE###########', // y=16 South Exit Mat to Town
    '#########################', // y=17
  ];

  const tiles: InteriorTileKind[][] = rows.map((row) =>
    Array.from(row).map((ch): InteriorTileKind => {
      if (ch === '#') return 'wall';
      if (ch === 'E') return 'exit_mat';
      return baseFloor;
    })
  );

  // Tier 2+: Royal carpet along the central Great Hall nave; Tier 3+: grand expanded carpet & dais rug
  if (tier >= 2) {
    for (let y = 3; y <= 15; y++) {
      tiles[y][12] = 'carpet';
      if (tier >= 3) {
        tiles[y][11] = 'carpet';
        tiles[y][13] = 'carpet';
      }
    }
    for (let x = 10; x <= 14; x++) {
      tiles[2][x] = 'carpet';
      tiles[3][x] = 'carpet';
    }
  }

  // Wing-specific floor upgrades!
  if (dwLv > 0) {
    for (let y = 1; y <= 5; y++) for (let x = 1; x <= 6; x++) tiles[y][x] = 'stone_floor';
  }
  if (clLv > 0) {
    for (let y = 7; y <= 10; y++) for (let x = 18; x <= 23; x++) tiles[y][x] = 'stone_floor';
    tiles[8][20] = 'carpet';
    tiles[9][20] = 'carpet';
    tiles[9][19] = 'carpet';
  }
  if (muLv > 0) {
    for (let y = 1; y <= 5; y++) for (let x = 18; x <= 23; x++) tiles[y][x] = 'stone_floor';
    tiles[3][20] = 'carpet';
    tiles[3][21] = 'carpet';
  }
  if (haLv > 0) {
    for (let y = 12; y <= 15; y++) for (let x = 18; x <= 23; x++) tiles[y][x] = 'wood_floor';
    tiles[13][20] = 'carpet';
    tiles[14][20] = 'carpet';
    tiles[14][21] = 'carpet';
  }
  if (thLv > 0) {
    tiles[13][3] = 'carpet';
    tiles[14][3] = 'carpet';
    tiles[14][4] = 'carpet';
  }
  // Elf Sylvan Star-Glade Cloister right inside the south-west Great Hall!
  if (elLv > 0) {
    for (let y = 11; y <= 14; y++) {
      for (let x = 8; x <= 10; x++) {
        tiles[y][x] = 'grass_yard';
      }
    }
  }

  const props: InteriorProp[] = [];
  const stations: InteriorStation[] = [];

  // ============================================================================
  // 1. NORTH DAIS — CASTELLAN'S WAR TABLE, TROPHY HALL WALL & TREASURY VAULT
  // ============================================================================
  const tierMeta = STRONGHOLD_TIERS[tier] ?? STRONGHOLD_TIERS[1];
  props.push({
    x: 12,
    y: 3,
    kind: 'war_table',
    solid: true,
    label: `${sh.name} War Table (${tierMeta.shortName})`,
  });
  stations.push({
    id: 'sh_domain',
    label: `Castellan’s War Table — Domain Ledger, Garrison & Upgrades`,
    shortLabel: 'War Table',
    x: 12,
    y: 3,
    standX: 12,
    standY: 4,
    keeperSprite: 'fighter',
    keeperName: 'Castellan',
    keeperX: 12,
    keeperY: 2,
  });

  // Live Trophy Hall banners mounted along the North Wall (y=1)!
  const trophySlots = [9, 10, 11, 13, 14, 15, 8, 16];
  const trophies = sh.trophies ?? [];
  for (let i = 0; i < trophies.length && i < trophySlots.length; i++) {
    props.push({
      x: trophySlots[i],
      y: 1,
      kind: 'trophy_mount',
      solid: true,
      label: `Trophy Banner: ${trophies[i]}`,
    });
  }
  // Flanking lighting & Tier 2–4 grandeur in the Great Hall
  props.push({ x: 8, y: 2, kind: tier >= 2 ? 'candle_stand' : 'hearth', solid: true, label: tier >= 2 ? 'Iron Candelabra' : 'Keep Hearth' });
  props.push({ x: 16, y: 2, kind: tier >= 2 ? 'candle_stand' : 'hearth', solid: true, label: tier >= 2 ? 'Iron Candelabra' : 'Keep Hearth' });
  if (tier >= 2) {
    props.push({ x: 8, y: 5, kind: 'armor_stand', solid: true, label: 'Ceremonial Plate' });
    props.push({ x: 16, y: 5, kind: 'armor_stand', solid: true, label: 'Ceremonial Plate' });
  }
  if (tier >= 3) {
    props.push({ x: 9, y: 2, kind: 'vault_door', solid: true, label: 'Baronial Strongroom Vault' });
    props.push({ x: 15, y: 2, kind: 'gold_chest', solid: true, label: 'Baronial Tax Coffer' });
    props.push({ x: 9, y: 9, kind: 'candle_stand', solid: true, label: 'Great Hall Candelabra' });
    props.push({ x: 15, y: 9, kind: 'candle_stand', solid: true, label: 'Great Hall Candelabra' });
  }
  if (tier >= 4) {
    props.push({ x: 10, y: 2, kind: 'gold_chest', solid: true, label: 'Sovereign Treasury Chest' });
    props.push({ x: 14, y: 2, kind: 'gold_chest', solid: true, label: 'Sovereign Treasury Chest' });
  }

  // Architect's Drafting Desk (SE Great Hall nave) — always accessible to plan/build Class Wings!
  props.push({
    x: 15,
    y: 13,
    kind: 'drafting_bench',
    solid: true,
    label: 'Master Architect’s Blueprint Desk',
  });
  stations.push({
    id: 'sh_wings',
    label: 'Architect’s Desk — Construct & Upgrade Class Stronghold Wings',
    shortLabel: 'Class Wings',
    x: 15,
    y: 13,
    standX: 14,
    standY: 13,
    keeperSprite: 'dwarf',
    keeperName: 'Master Mason',
    keeperX: 16,
    keeperY: 13,
  });
  if (tier >= 2) {
    props.push({ x: 15, y: 15, kind: 'stash_chest', solid: true, label: 'Keep Quartermaster Chest' });
  } else {
    props.push({ x: 15, y: 15, kind: 'stone_block', solid: true, label: 'Dressed Masonry Blocks' });
  }

  // ============================================================================
  // 2. NW CHAMBER (x=1..6, y=1..5) — DWARF CLANHOLD & MITHRIL FORGE
  // ============================================================================
  if (dwLv > 0) {
    props.push({ x: 2, y: 1, kind: 'hearth', solid: true, label: 'Roaring Mithril Forge' });
    props.push({ x: 3, y: 1, kind: 'hearth', solid: true, label: 'Roaring Mithril Forge' });
    props.push({ x: 3, y: 3, kind: 'anvil', solid: true, label: `Runed Mithril Anvil (Lv ${dwLv})` });
    props.push({ x: 1, y: 2, kind: 'weapon_rack', solid: true, label: 'Dwarven Forged Arms' });
    props.push({ x: 5, y: 1, kind: 'armor_stand', solid: true, label: 'Fitted Dwarven Plate' });
    if (dwLv >= 2) {
      props.push({ x: 1, y: 5, kind: 'gold_chest', solid: true, label: 'Deep Mine Ore Coffer' });
    }
    if (dwLv >= 3) {
      props.push({ x: 5, y: 5, kind: 'candle_stand', solid: true, label: 'Runed Forge Brazier' });
    }
    stations.push({
      id: 'sh_forge',
      label: `Mithril Forge (Lv ${dwLv}) — Masterwork Enchanting & Trait Imbuing`,
      shortLabel: 'Mithril Forge',
      x: 3,
      y: 3,
      standX: 4,
      standY: 3,
      keeperSprite: 'dwarf',
      keeperName: 'Master Runesmith',
      keeperX: 2,
      keeperY: 3,
    });
  } else {
    props.push({ x: 2, y: 2, kind: 'sawhorse', solid: true, label: 'Unbuilt NW Chamber (Dwarf Mithril Forge)' });
    props.push({ x: 4, y: 2, kind: 'stone_block', solid: true, label: 'Masonry Foundation (Build Dwarf Wing)' });
  }

  // ============================================================================
  // 3. NE CHAMBER (x=18..23, y=1..5) — MAGIC-USER ARCANE SPIRE & ENCHANTING LAB
  // ============================================================================
  if (muLv > 0) {
    props.push({ x: 19, y: 1, kind: 'bookshelf', solid: true, label: 'Arcane Grimoire Shelves' });
    props.push({ x: 21, y: 1, kind: 'bookshelf', solid: true, label: 'High-Circle Tomes' });
    props.push({ x: 22, y: 1, kind: 'bookshelf', solid: true, label: 'Spell Research Archive' });
    props.push({ x: 20, y: 3, kind: 'arcane_circle', solid: false, label: `Arcane Spire Circle (Lv ${muLv})` });
    props.push({ x: 22, y: 3, kind: 'scroll_desk', solid: true, label: 'Enchanting & Scribing Desk' });
    if (muLv >= 2) {
      props.push({ x: 19, y: 5, kind: 'alchemy_table', solid: true, label: 'Wizard’s Reagent Bench' });
    }
    if (muLv >= 3) {
      props.push({ x: 23, y: 5, kind: 'cauldron', solid: true, label: 'Archmage’s Astral Crucible' });
    }
    stations.push({
      id: 'sh_research',
      label: `Arcane Spire (Lv ${muLv}) — Research Circle 5–9 Spells`,
      shortLabel: 'Arcane Spire',
      x: 22,
      y: 3,
      standX: 21,
      standY: 3,
      keeperSprite: 'magic-user',
      keeperName: 'Spire Apprentice',
      keeperX: 22,
      keeperY: 2,
    });
  } else {
    props.push({ x: 20, y: 2, kind: 'sawhorse', solid: true, label: 'Unbuilt NE Chamber (Magic-User Arcane Spire)' });
    props.push({ x: 22, y: 2, kind: 'stone_block', solid: true, label: 'Arcane Foundation (Build Magic-User Wing)' });
  }

  // ============================================================================
  // 4. MID-WEST CHAMBER (x=1..6, y=7..10) — FIGHTER WAR BARRACKS & JOUSTING YARD
  // ============================================================================
  if (fLv > 0) {
    props.push({ x: 1, y: 7, kind: 'weapon_rack', solid: true, label: 'Barracks Halberds & Lances' });
    props.push({ x: 2, y: 7, kind: 'armor_stand', solid: true, label: 'Knightly Tourney Plate' });
    props.push({ x: 5, y: 7, kind: 'weapon_rack', solid: true, label: 'Sparring Blades' });
    props.push({ x: 3, y: 8, kind: 'table', solid: true, label: `War Barracks Muster Table (Lv ${fLv})` });
    if (fLv >= 2) {
      props.push({ x: 1, y: 10, kind: 'bed', solid: true, label: 'Men-at-Arms Bunks' });
      props.push({ x: 5, y: 10, kind: 'candle_stand', solid: true, label: 'Barracks Torch-Stand' });
    }
    stations.push({
      id: 'sh_domain',
      label: `War Barracks (Lv ${fLv}) — Recruit Troops & Dispatch Patrols`,
      shortLabel: 'War Barracks',
      x: 3,
      y: 8,
      standX: 4,
      standY: 8,
      keeperSprite: 'fighter',
      keeperName: 'Drill Marshal',
      keeperX: 3,
      keeperY: 7,
    });
  } else {
    props.push({ x: 2, y: 8, kind: 'sawhorse', solid: true, label: 'Unbuilt W Chamber (Fighter War Barracks)' });
    props.push({ x: 4, y: 8, kind: 'barrel', solid: true, label: 'Timber Crates (Build Fighter Wing)' });
  }

  // ============================================================================
  // 5. MID-EAST CHAMBER (x=18..23, y=7..10) — CLERIC FORTIFIED ABBEY & RELIQUARY
  // ============================================================================
  if (clLv > 0) {
    props.push({ x: 21, y: 7, kind: 'altar', solid: true, label: `Fortified Abbey High Altar (Lv ${clLv})` });
    props.push({ x: 20, y: 7, kind: 'candle_stand', solid: true, label: 'Sanctuary Taper' });
    props.push({ x: 22, y: 7, kind: 'candle_stand', solid: true, label: 'Sanctuary Taper' });
    props.push({ x: 19, y: 10, kind: 'pew', solid: true, label: 'Abbey Prayer Pew' });
    props.push({ x: 21, y: 10, kind: 'pew', solid: true, label: 'Abbey Prayer Pew' });
    if (clLv >= 2) {
      props.push({ x: 23, y: 8, kind: 'bookshelf', solid: true, label: 'Sacred Liturgies & Scrolls' });
    }
    stations.push({
      id: clLv >= 2 ? 'sh_research' : 'sh_wings',
      label: `Fortified Abbey (Lv ${clLv}) — Divine Research & Reliquary`,
      shortLabel: 'Abbey Altar',
      x: 21,
      y: 7,
      standX: 21,
      standY: 8,
      keeperSprite: 'cleric',
      keeperName: 'Abbot',
      keeperX: 22,
      keeperY: 8,
    });
  } else {
    props.push({ x: 20, y: 8, kind: 'stone_block', solid: true, label: 'Unbuilt E Chamber (Cleric Fortified Abbey)' });
    props.push({ x: 22, y: 8, kind: 'sawhorse', solid: true, label: 'Chapel Stonework (Build Cleric Wing)' });
  }

  // ============================================================================
  // 6. SW CHAMBER (x=1..6, y=12..15) — THIEF SHADOW GUILDHALL & SPY NETWORK
  // ============================================================================
  if (thLv > 0) {
    props.push({ x: 1, y: 12, kind: 'stash_chest', solid: true, label: 'Black Market Smuggling Stash' });
    props.push({ x: 2, y: 12, kind: 'gold_chest', solid: true, label: 'Guild Fence Strongbox' });
    props.push({ x: 3, y: 14, kind: 'table', solid: true, label: `Shadow Syndicate Map Table (Lv ${thLv})` });
    props.push({ x: 5, y: 15, kind: 'barrel', solid: true, label: 'Contraband Casks' });
    if (thLv >= 2) {
      props.push({ x: 1, y: 15, kind: 'candle_stand', solid: true, label: 'Hooded Lantern' });
    }
    stations.push({
      id: 'sh_domain',
      label: `Shadow Guildhall (Lv ${thLv}) — Black Market & Spy Recon`,
      shortLabel: 'Shadow Guild',
      x: 3,
      y: 14,
      standX: 4,
      standY: 14,
      keeperSprite: 'thief',
      keeperName: 'Spymaster',
      keeperX: 3,
      keeperY: 15,
    });
  } else {
    props.push({ x: 2, y: 14, kind: 'barrel', solid: true, label: 'Unbuilt SW Cellar (Thief Shadow Guildhall)' });
    props.push({ x: 4, y: 14, kind: 'sawhorse', solid: true, label: 'Cellar Crates (Build Thief Wing)' });
  }

  // ============================================================================
  // 7. SE CHAMBER (x=18..23, y=12..15) — HALFLING SHIRE FEAST CELLAR
  // ============================================================================
  if (haLv > 0) {
    props.push({ x: 22, y: 12, kind: 'hearth', solid: true, label: 'Shire Roast Hearth' });
    props.push({ x: 19, y: 12, kind: 'barrel', solid: true, label: 'Spiced Ale Casks' });
    props.push({ x: 20, y: 14, kind: 'table', solid: true, label: `Shire Feast Table (Lv ${haLv})` });
    props.push({ x: 21, y: 14, kind: 'table', solid: true, label: 'Hearty Rations Larder' });
    props.push({ x: 23, y: 15, kind: 'barrel', solid: true, label: 'Shire Cider Kegs' });
    stations.push({
      id: 'sh_wings',
      label: `Shire Feast Cellar (Lv ${haLv}) — Settler Hearth & Provisions`,
      shortLabel: 'Shire Cellar',
      x: 20,
      y: 14,
      standX: 19,
      standY: 14,
      keeperSprite: 'halfling',
      keeperName: 'Shire Reeve',
      keeperX: 20,
      keeperY: 15,
    });
  } else {
    props.push({ x: 20, y: 14, kind: 'barrel', solid: true, label: 'Unbuilt SE Cellar (Halfling Shire Cellar)' });
    props.push({ x: 22, y: 14, kind: 'sawhorse', solid: true, label: 'Larder Framing (Build Halfling Wing)' });
  }

  // ============================================================================
  // 8. SOUTH-WEST CLOISTER (x=8..10, y=11..14) — ELF SYLVAN STAR-GLADE CLOISTER
  // ============================================================================
  if (elLv > 0) {
    props.push({ x: 9, y: 12, kind: 'arcane_circle', solid: false, label: `Sylvan Star-Glade Circle (Lv ${elLv})` });
    props.push({ x: 8, y: 11, kind: 'scroll_desk', solid: true, label: 'Elven Star-Lore Lectern' });
    props.push({ x: 8, y: 14, kind: 'candle_stand', solid: true, label: 'Moonlight Lantern' });
    stations.push({
      id: elLv >= 2 ? 'sh_forge' : 'sh_research',
      label: `Sylvan Star-Glade (Lv ${elLv}) — Elven Research & Enchanting`,
      shortLabel: 'Star-Glade',
      x: 8,
      y: 11,
      standX: 9,
      standY: 11,
      keeperSprite: 'elf',
      keeperName: 'Glade Warden',
      keeperX: 8,
      keeperY: 12,
    });
  } else {
    // If Tier 2+ Stronghold has no Forge/Spire built yet, provide a Court Enchanter's Workbench here!
    if (tier >= 2 && dwLv === 0 && muLv === 0) {
      props.push({ x: 9, y: 13, kind: 'anvil', solid: true, label: 'Court Enchanter’s Workbench' });
      stations.push({
        id: 'sh_forge',
        label: 'Court Enchanter’s Workbench — Masterwork Enchanting',
        shortLabel: 'Enchant Forge',
        x: 9,
        y: 13,
        standX: 10,
        standY: 13,
        keeperSprite: 'dwarf',
        keeperName: 'Court Enchanter',
        keeperX: 8,
        keeperY: 13,
      });
    } else {
      props.push({ x: 9, y: 13, kind: 'stone_block', solid: true, label: 'Open Cloister Alcove (Build Elf Star-Glade)' });
    }
  }

  return {
    buildingId: 'watch',
    width,
    height,
    spawnX: 12,
    spawnY: 14,
    exitTiles: [
      { x: 11, y: 16 },
      { x: 12, y: 16 },
      { x: 13, y: 16 },
    ],
    wallStyle: tier >= 2 ? 'stone' : 'timber',
    ambientRgb: tier >= 3 ? '255, 206, 120' : tier === 2 ? '255, 192, 110' : '255, 174, 92',
    tiles,
    props,
    stations,
    npcSeats: [],
  };
}

/**
 * Returns visible sworn Men-at-Arms garrison guards standing post inside the Great Hall
 * (scaling visually with `sh.garrisonCount`).
 */
export function getStrongholdVisualGuards(sh: StrongholdState): StrongholdVisualGuard[] {
  const count = sh.garrisonCount ?? 0;
  const posts: Array<{ x: number; y: number; label: string }> = [
    { x: 10, y: 6, label: 'Stronghold Guard' },
    { x: 14, y: 6, label: 'Stronghold Guard' },
    { x: 10, y: 8, label: 'Sworn Man-at-Arms' },
    { x: 14, y: 8, label: 'Sworn Man-at-Arms' },
    { x: 10, y: 10, label: 'Keep Halberdier' },
    { x: 14, y: 10, label: 'Keep Halberdier' },
    { x: 11, y: 15, label: 'Gatehouse Sentry' },
    { x: 13, y: 15, label: 'Gatehouse Sentry' },
  ];
  const visible =
    count >= 60 ? 8 : count >= 25 ? 6 : count >= 10 ? 4 : count >= 2 ? 2 : 0;
  return posts.slice(0, visible).map((p) => ({ ...p, sprite: 'fighter' }));
}
