import { SeasonId } from '../engine/types';

export type FestivalDecorTheme =
  | 'blossom'
  | 'market'
  | 'tourney'
  | 'solstice'
  | 'harvest'
  | 'masquerade'
  | 'lantern_vigil'
  | 'frost_hearth'
  | 'candlemas'
  | 'revels';

export interface FestivalDecorMeta {
  /** Pennant & bunting colors strung across eaves and streets. */
  pennants: string[];
  /** Garland cord / foliage color (e.g. evergreen, floral vine, gilded cord). */
  garlandColor: string;
  /** Primary lantern/candle glow hex color. */
  lanternColor: string;
  /** RGB triplet for dynamic lightmap halos around lanterns & braziers. */
  lanternRgb: string;
  /** Centerpiece accent style around town fountains, statues, and doorsteps. */
  accentKind: 'flowers' | 'banners' | 'bonfire' | 'pumpkins' | 'masks' | 'candles' | 'evergreen' | 'sparks';
  /** Ambient celebration particle colors. */
  particleColors: string[];
}

export const FESTIVAL_DECOR_META: Record<FestivalDecorTheme, FestivalDecorMeta> = {
  blossom: {
    pennants: ['#ff8fab', '#fff0c4', '#8ce99a', '#ffd859', '#ffc6ff'],
    garlandColor: '#4fa85b',
    lanternColor: '#ffe8a3',
    lanternRgb: '255, 224, 150',
    accentKind: 'flowers',
    particleColors: ['#ff9ebb', '#fff2cc', '#a8f0b8', '#ffd859'],
  },
  market: {
    pennants: ['#d9383a', '#ffd859', '#2ec4b6', '#f4a261', '#fff3d6'],
    garlandColor: '#c99a3b',
    lanternColor: '#ffcf6b',
    lanternRgb: '255, 198, 96',
    accentKind: 'banners',
    particleColors: ['#ffd859', '#ff8c61', '#67dcff'],
  },
  tourney: {
    pennants: ['#d62828', '#ffd859', '#2b6cb0', '#f8f9fa'],
    garlandColor: '#d9a441',
    lanternColor: '#ffd978',
    lanternRgb: '255, 210, 110',
    accentKind: 'banners',
    particleColors: ['#ffd859', '#ff6b6b', '#74c0fc'],
  },
  solstice: {
    pennants: ['#ff9f1c', '#ffd859', '#ff595e', '#ffca3a'],
    garlandColor: '#d97706',
    lanternColor: '#ffb703',
    lanternRgb: '255, 168, 52',
    accentKind: 'bonfire',
    particleColors: ['#ffd859', '#ff9f1c', '#ff6b35'],
  },
  harvest: {
    pennants: ['#e76f51', '#f4a261', '#e9c46a', '#9b2226'],
    garlandColor: '#b5651d',
    lanternColor: '#ffba52',
    lanternRgb: '255, 174, 72',
    accentKind: 'pumpkins',
    particleColors: ['#f4a261', '#e76f51', '#ffd859'],
  },
  masquerade: {
    pennants: ['#b5179e', '#ffd859', '#4cc9f0', '#7209b7', '#ff6b6b'],
    garlandColor: '#c77dff',
    lanternColor: '#f78cf7',
    lanternRgb: '238, 130, 238',
    accentKind: 'masks',
    particleColors: ['#ffd859', '#e0aaff', '#67dcff', '#ff70a6'],
  },
  lantern_vigil: {
    pennants: ['#ff9f1c', '#9d4edd', '#ffd166', '#e07a5f'],
    garlandColor: '#6d4c7d',
    lanternColor: '#ffbe4f',
    lanternRgb: '255, 178, 72',
    accentKind: 'candles',
    particleColors: ['#ffd166', '#ff9f1c', '#c77dff'],
  },
  frost_hearth: {
    pennants: ['#d62828', '#2a9d8f', '#ffd859', '#caf0f8'],
    garlandColor: '#2d6a4f',
    lanternColor: '#ffcf70',
    lanternRgb: '255, 196, 98',
    accentKind: 'evergreen',
    particleColors: ['#ffd859', '#caf0f8', '#ff6b6b'],
  },
  candlemas: {
    pennants: ['#ffd859', '#fff8dc', '#90e0ef', '#f4d35e'],
    garlandColor: '#e9c46a',
    lanternColor: '#fff0a6',
    lanternRgb: '255, 232, 148',
    accentKind: 'candles',
    particleColors: ['#fff3b0', '#ffd859', '#90e0ef'],
  },
  revels: {
    pennants: ['#ff5964', '#ffd859', '#67dcff', '#8fff6b', '#d96bff'],
    garlandColor: '#e0b84c',
    lanternColor: '#ffe07d',
    lanternRgb: '255, 214, 112',
    accentKind: 'sparks',
    particleColors: ['#ffd859', '#ff6b8b', '#67dcff', '#8fff6b'],
  },
};

export interface CalendarFestival {
  id: string;
  name: string;
  /** 1-based day within the 120-day year (e.g. 1..120). */
  dayOfYear: number;
  /** Optional multi-day span (default 1 day). */
  durationDays?: number;
  season: SeasonId;
  /** Visual town decoration palette & centerpiece style. */
  decorTheme: FestivalDecorTheme;
  icon: string;
  shortDesc: string;
  announcement: string;
  /** Town-wide shop discount multiplier (e.g. 0.8 = 20% off). */
  priceMultiplier?: number;
  /** Extra discount on Tavern Rest / Carousing. */
  tavernDiscount?: number;
  /** Extra free torches or rations granted when resting at a Tavern during the festival. */
  freeRestTorches?: number;
  freeRestRations?: number;
  /** Free Chapel healing or delve blessing during the festival. */
  freeChapelBless?: boolean;
  /** Extra carousing XP bonus percentage (e.g. 0.25 = +25% XP). */
  carouseXpBonus?: number;
  /** Discount on Torches & Holy Water specifically. */
  holySupplyHalfPrice?: boolean;
}

export interface CalendarDateInfo {
  year: number;
  monthIndex: number; // 0..11
  monthName: string;
  dayOfMonth: number; // 1..10
  dayOfYear: number; // 1..120
  season: SeasonId;
  seasonLabel: string;
  seasonIcon: string;
  formattedDate: string; // e.g. "7 Thawmarch, Y1001"
  activeFestival: CalendarFestival | null;
  nextFestival: { festival: CalendarFestival; daysUntil: number };
}

export const DAYS_PER_MONTH = 10;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_YEAR = DAYS_PER_MONTH * MONTHS_PER_YEAR; // 120 days (30 per season)
export const STARTING_YEAR = 1001;

export const FANTASY_MONTHS: Array<{ name: string; season: SeasonId }> = [
  // Spring (Days 1-30)
  { name: 'Thawmarch', season: 'spring' },
  { name: 'Bloomtide', season: 'spring' },
  { name: 'Rainmoot', season: 'spring' },
  // Summer (Days 31-60)
  { name: 'Suncrest', season: 'summer' },
  { name: 'Highgold', season: 'summer' },
  { name: 'Emberwane', season: 'summer' },
  // Autumn (Days 61-90)
  { name: 'Harvestmoon', season: 'autumn' },
  { name: 'Amberfall', season: 'autumn' },
  { name: 'Duskwind', season: 'autumn' },
  // Winter (Days 91-120)
  { name: 'Frostwatch', season: 'winter' },
  { name: 'Deepchill', season: 'winter' },
  { name: 'Starwane', season: 'winter' },
];

export const SEASON_META: Record<
  SeasonId,
  {
    label: string;
    icon: string;
    townGrassTint: string;
    townAmbientTint: string;
    openSkyTint: string;
    particle: 'petals' | 'fireflies' | 'leaves' | 'snow';
    flavor: string;
  }
> = {
  spring: {
    label: 'Spring',
    icon: '✿',
    townGrassTint: 'rgba(84, 196, 112, 0.10)',
    townAmbientTint: 'rgba(180, 240, 200, 0.04)',
    openSkyTint: 'rgba(92, 188, 120, 0.07)',
    particle: 'petals',
    flavor: 'Mild rains & blossoms — clear trails and brisk spring breezes.',
  },
  summer: {
    label: 'Summer',
    icon: '☀',
    townGrassTint: 'rgba(235, 198, 72, 0.10)',
    townAmbientTint: 'rgba(255, 214, 110, 0.06)',
    openSkyTint: 'rgba(255, 214, 102, 0.09)',
    particle: 'fireflies',
    flavor: 'Long golden days & warm nights — harsh sun across open deserts.',
  },
  autumn: {
    label: 'Autumn',
    icon: '🍂',
    townGrassTint: 'rgba(196, 108, 42, 0.22)',
    townAmbientTint: 'rgba(218, 132, 62, 0.09)',
    openSkyTint: 'rgba(196, 112, 46, 0.14)',
    particle: 'leaves',
    flavor: 'Amber leaves & crisp harvest winds — ale flows freely in every tavern.',
  },
  winter: {
    label: 'Winter',
    icon: '❄',
    townGrassTint: 'rgba(214, 232, 255, 0.34)',
    townAmbientTint: 'rgba(176, 208, 255, 0.12)',
    openSkyTint: 'rgba(202, 224, 255, 0.22)',
    particle: 'snow',
    flavor: 'Snowfall blankets roads and rooftops — keep warm torches close.',
  },
};

export const CALENDAR_FESTIVALS: CalendarFestival[] = [
  {
    id: 'fest_hearthwake',
    name: 'New Year’s Hearthwake',
    dayOfYear: 1,
    durationDays: 1,
    season: 'spring',
    decorTheme: 'revels',
    icon: '★',
    shortDesc: 'Free Chapel Blessing & +2 Rations on Tavern Rest',
    announcement: 'NEW YEAR’S HEARTHWAKE (1 Thawmarch): Bells ring across the Borderlands! Chapels offer free Delve Blessings and inns pack +2 free Rations on rest!',
    freeChapelBless: true,
    freeRestRations: 2,
  },
  {
    id: 'fest_first_sprout',
    name: 'Festival of First Sprout',
    dayOfYear: 7,
    durationDays: 2,
    season: 'spring',
    decorTheme: 'blossom',
    icon: '✿',
    shortDesc: '15% Off Shops & Free Chapel Blessing',
    announcement: 'FESTIVAL OF FIRST SPROUT (7–8 Thawmarch): Garlanded stalls line every square — 15% off town shops and free Chapel Delve Blessings!',
    priceMultiplier: 0.85,
    freeChapelBless: true,
  },
  {
    id: 'fest_greenleaf_faire',
    name: 'Greenleaf Market Faire',
    dayOfYear: 15,
    durationDays: 2,
    season: 'spring',
    decorTheme: 'market',
    icon: '⚜',
    shortDesc: '20% Off All Town Outfitters & Merchants',
    announcement: 'GREENLEAF MARKET FAIRE (5–6 Bloomtide): Caravan wagons roll into town — enjoy 20% off all Outfitter, Apothecary & Emporium prices!',
    priceMultiplier: 0.8,
  },
  {
    id: 'fest_clear_skies',
    name: 'Eve of Clear Skies',
    dayOfYear: 28,
    durationDays: 1,
    season: 'spring',
    decorTheme: 'blossom',
    icon: '♫',
    shortDesc: 'Half-Price Tavern Rest & +25% Carousing XP',
    announcement: 'EVE OF CLEAR SKIES (8 Rainmoot): Bards fill every tavern — half-price rest and +25% bonus XP when carousing!',
    tavernDiscount: 0.5,
    carouseXpBonus: 0.25,
  },
  {
    id: 'fest_highsun_tourney',
    name: 'Highsun Blades Tourney',
    dayOfYear: 35,
    durationDays: 2,
    season: 'summer',
    decorTheme: 'tourney',
    icon: '⚔',
    shortDesc: '15% Off Arms & +25% Carousing XP',
    announcement: 'HIGHSUN BLADES TOURNEY (5–6 Suncrest): Sparring banners flutter across the keep — 15% off all gear and +25% Carousing XP!',
    priceMultiplier: 0.85,
    carouseXpBonus: 0.25,
  },
  {
    id: 'fest_midsummer_jubilee',
    name: 'Midsummer Solstice Jubilee',
    dayOfYear: 45,
    durationDays: 2,
    season: 'summer',
    decorTheme: 'solstice',
    icon: '☀',
    shortDesc: '25% Off Town-Wide + Free Chapel Blessing',
    announcement: 'MIDSUMMER SOLSTICE JUBILEE (5–6 Highgold): Bonfires blaze at dusk! Grand 25% festival discount across every shop plus free Chapel Blessings!',
    priceMultiplier: 0.75,
    freeChapelBless: true,
    tavernDiscount: 0.5,
  },
  {
    id: 'fest_caravanserai',
    name: 'Caravanserai Grand Fair',
    dayOfYear: 58,
    durationDays: 2,
    season: 'summer',
    decorTheme: 'market',
    icon: '◈',
    shortDesc: '20% Off Shops & +2 Rations on Rest',
    announcement: 'CARAVANSERAI GRAND FAIR (8–9 Emberwane): Exotic merchants flood the Borderlands — 20% off all wares and +2 Rations on rest!',
    priceMultiplier: 0.8,
    freeRestRations: 2,
  },
  {
    id: 'fest_harvest_ale',
    name: 'Harvest Ale Festival',
    dayOfYear: 65,
    durationDays: 2,
    season: 'autumn',
    decorTheme: 'harvest',
    icon: '🍺',
    shortDesc: 'Half-Price Tavern, +25% Carouse XP & +3 Rations',
    announcement: 'HARVEST ALE FESTIVAL (5–6 Harvestmoon): Fresh cider and harvest pies overflow every hearth — half-price Tavern Rest, +3 free Rations, and +25% Carousing XP!',
    tavernDiscount: 0.5,
    freeRestRations: 3,
    carouseXpBonus: 0.25,
  },
  {
    id: 'fest_lucor_masks',
    name: 'Festival of Lucor (Masquerade)',
    dayOfYear: 77,
    durationDays: 2,
    season: 'autumn',
    decorTheme: 'masquerade',
    icon: '🎭',
    shortDesc: '20% Off Shops & +20% Carousing XP',
    announcement: 'FESTIVAL OF LUCOR (7–8 Amberfall): Painted masks and lantern parades sweep from Specularum to Oakhaven — 20% off shops and +20% Carousing XP!',
    priceMultiplier: 0.8,
    carouseXpBonus: 0.2,
  },
  {
    id: 'fest_lantern_vigil',
    name: 'All Hallows’ Lantern Vigil',
    dayOfYear: 88,
    durationDays: 2,
    season: 'autumn',
    decorTheme: 'lantern_vigil',
    icon: '🕯',
    shortDesc: 'Half-Price Torches & Holy Water + Free Blessing',
    announcement: 'ALL HALLOWS’ LANTERN VIGIL (8–9 Duskwind): Townsfolk light wards against the restless dead — Torches & Holy Water are half-price, +2 free Torches on rest, and free Chapel Blessings!',
    holySupplyHalfPrice: true,
    freeRestTorches: 2,
    freeChapelBless: true,
  },
  {
    id: 'fest_first_frost',
    name: 'First Frost Hearthfair',
    dayOfYear: 95,
    durationDays: 2,
    season: 'winter',
    decorTheme: 'frost_hearth',
    icon: '❄',
    shortDesc: '15% Off Shops + Free Warm Torches & Rations',
    announcement: 'FIRST FROST HEARTHFAIR (5–6 Frostwatch): Mulled wine steams in every inn — 15% off town wares plus +2 Torches & +2 Rations on rest!',
    priceMultiplier: 0.85,
    freeRestTorches: 2,
    freeRestRations: 2,
  },
  {
    id: 'fest_midwinter_candlemas',
    name: 'Midwinter Candlemas',
    dayOfYear: 105,
    durationDays: 2,
    season: 'winter',
    decorTheme: 'candlemas',
    icon: '✦',
    shortDesc: '25% Off Town-Wide, Free Blessing & +3 Torches',
    announcement: 'MIDWINTER CANDLEMAS (5–6 Deepchill): Hundreds of golden candles defy the longest night — 25% off shops, free Chapel Blessing, and +3 Torches on rest!',
    priceMultiplier: 0.75,
    freeChapelBless: true,
    freeRestTorches: 3,
  },
  {
    id: 'fest_years_end',
    name: 'Year’s End Revels',
    dayOfYear: 118,
    durationDays: 3,
    season: 'winter',
    decorTheme: 'revels',
    icon: '★',
    shortDesc: '20% Off Shops, Half-Price Inn & +30% Carouse XP',
    announcement: 'YEAR’S END REVELS (8–10 Starwane): Every settlement toasts the turning year — 20% off shops, half-price Tavern Rest, and +30% Carousing XP!',
    priceMultiplier: 0.8,
    tavernDiscount: 0.5,
    carouseXpBonus: 0.3,
  },
];

export function getCalendarDate(day: number): CalendarDateInfo {
  const safeDay = Math.max(1, Math.floor(day || 1));
  const zeroBased = safeDay - 1;
  const year = STARTING_YEAR + Math.floor(zeroBased / DAYS_PER_YEAR);
  const dayOfYear = (zeroBased % DAYS_PER_YEAR) + 1; // 1..120
  const monthIndex = Math.floor((dayOfYear - 1) / DAYS_PER_MONTH); // 0..11
  const dayOfMonth = ((dayOfYear - 1) % DAYS_PER_MONTH) + 1; // 1..10
  const monthDef = FANTASY_MONTHS[monthIndex] ?? FANTASY_MONTHS[0];
  const season = monthDef.season;
  const seasonMeta = SEASON_META[season];

  let activeFestival: CalendarFestival | null = null;
  for (const fest of CALENDAR_FESTIVALS) {
    const dur = fest.durationDays ?? 1;
    if (dayOfYear >= fest.dayOfYear && dayOfYear < fest.dayOfYear + dur) {
      activeFestival = fest;
      break;
    }
  }

  let nextFest = CALENDAR_FESTIVALS[0];
  let bestDelta = DAYS_PER_YEAR + 1;
  for (const fest of CALENDAR_FESTIVALS) {
    const delta =
      fest.dayOfYear > dayOfYear
        ? fest.dayOfYear - dayOfYear
        : DAYS_PER_YEAR - dayOfYear + fest.dayOfYear;
    if (delta < bestDelta) {
      bestDelta = delta;
      nextFest = fest;
    }
  }

  return {
    year,
    monthIndex,
    monthName: monthDef.name,
    dayOfMonth,
    dayOfYear,
    season,
    seasonLabel: seasonMeta.label,
    seasonIcon: seasonMeta.icon,
    formattedDate: `${dayOfMonth} ${monthDef.name}, Y${year}`,
    activeFestival,
    nextFestival: { festival: nextFest, daysUntil: bestDelta },
  };
}
