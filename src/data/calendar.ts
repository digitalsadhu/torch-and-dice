import { SeasonId } from '../engine/types';

export interface CalendarFestival {
  id: string;
  name: string;
  /** 1-based day within the 120-day year (e.g. 1..120). */
  dayOfYear: number;
  /** Optional multi-day span (default 1 day). */
  durationDays?: number;
  season: SeasonId;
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
