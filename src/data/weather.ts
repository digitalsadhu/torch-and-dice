import { SeasonId, WeatherId } from '../engine/types';
import { hashSeed, SeededRng } from '../engine/rng';

export interface WeatherDef {
  id: WeatherId;
  label: string;
  shortLabel: string;
  icon: string;
  color: string;
  flavor: string;
  /** Multiplier on overland hex travel days (1.0 = normal). */
  travelDaysMult: number;
  /** Scouting sight radius adjustment on the Hexcrawl map (-1 in fog/blizzard/mist). */
  scoutRadiusMod: number;
  /** Added Getting Lost chance on off-road hexes. */
  lostChanceBonus: number;
  /** Ranged attack modifier on outdoor/open-sky combat maps. */
  outdoorMissileMod: number;
  /** Extra party ration burned per overland day (Blizzard everywhere; Heatwave in desert). */
  extraRationMode: 'none' | 'all' | 'desert';
  /** Hireling morale modifier when starting outdoor delves/marches. */
  moraleMod: number;
}

export const WEATHER_META: Record<WeatherId, WeatherDef> = {
  clear: {
    id: 'clear',
    label: 'Clear Skies',
    shortLabel: 'CLEAR',
    icon: '☀',
    color: '#ffe37a',
    flavor: 'Crisp horizons & fair trails — normal march pace and +1 hireling spirits.',
    travelDaysMult: 1.0,
    scoutRadiusMod: 0,
    lostChanceBonus: 0,
    outdoorMissileMod: 0,
    extraRationMode: 'none',
    moraleMod: 1,
  },
  rain: {
    id: 'rain',
    label: 'Heavy Rain',
    shortLabel: 'RAIN',
    icon: '🌧',
    color: '#7cc4ff',
    flavor: 'Muddy roads (+20% travel time) & driving rain (-1 outdoor missile attacks).',
    travelDaysMult: 1.2,
    scoutRadiusMod: 0,
    lostChanceBonus: 0.05,
    outdoorMissileMod: -1,
    extraRationMode: 'none',
    moraleMod: 0,
  },
  fog: {
    id: 'fog',
    label: 'Dense Fog',
    shortLabel: 'FOG',
    icon: '🌫',
    color: '#b7c7db',
    flavor: 'Thick borderland fog (-1 hex sight, +14% chance of Getting Lost, -1 outdoor missiles).',
    travelDaysMult: 1.15,
    scoutRadiusMod: -1,
    lostChanceBonus: 0.14,
    outdoorMissileMod: -1,
    extraRationMode: 'none',
    moraleMod: 0,
  },
  blizzard: {
    id: 'blizzard',
    label: 'Winter Blizzard',
    shortLabel: 'BLIZZARD',
    icon: '❄',
    color: '#cbe8ff',
    flavor: 'Howling snowdrifts (+65% travel time, -1 hex sight, +1 ration/day, -2 outdoor missiles)!',
    travelDaysMult: 1.65,
    scoutRadiusMod: -1,
    lostChanceBonus: 0.18,
    outdoorMissileMod: -2,
    extraRationMode: 'all',
    moraleMod: -1,
  },
  heatwave: {
    id: 'heatwave',
    label: 'Scorching Heatwave',
    shortLabel: 'HEAT',
    icon: '🔥',
    color: '#ff9d47',
    flavor: 'Blistering summer glare (+15% travel fatigue; extra desert ration burn).',
    travelDaysMult: 1.15,
    scoutRadiusMod: 0,
    lostChanceBonus: 0.04,
    outdoorMissileMod: 0,
    extraRationMode: 'desert',
    moraleMod: 0,
  },
  eerie_mist: {
    id: 'eerie_mist',
    label: 'Eerie Barrow Mist',
    shortLabel: 'MIST',
    icon: '☽',
    color: '#c89bff',
    flavor: 'Unnatural chill mist (-1 hex sight, +12% Getting Lost; shadows stir in the wilds).',
    travelDaysMult: 1.1,
    scoutRadiusMod: -1,
    lostChanceBonus: 0.12,
    outdoorMissileMod: -1,
    extraRationMode: 'none',
    moraleMod: -1,
  },
};

const SEASON_WEATHER_WEIGHTS: Record<SeasonId, Array<{ id: WeatherId; weight: number }>> = {
  spring: [
    { id: 'clear', weight: 46 },
    { id: 'rain', weight: 32 },
    { id: 'fog', weight: 16 },
    { id: 'eerie_mist', weight: 6 },
  ],
  summer: [
    { id: 'clear', weight: 52 },
    { id: 'heatwave', weight: 28 },
    { id: 'rain', weight: 14 },
    { id: 'eerie_mist', weight: 6 },
  ],
  autumn: [
    { id: 'clear', weight: 36 },
    { id: 'rain', weight: 28 },
    { id: 'fog', weight: 24 },
    { id: 'eerie_mist', weight: 12 },
  ],
  winter: [
    { id: 'blizzard', weight: 36 },
    { id: 'clear', weight: 28 },
    { id: 'fog', weight: 22 },
    { id: 'eerie_mist', weight: 14 },
  ],
};

/** Deterministic daily weather roll keyed by world seed + day + season. */
export function rollWeatherForDay(worldSeed: number, day: number, season: SeasonId): WeatherId {
  // Day 1 always starts on clear weather so new campaigns open crisply!
  if (day <= 1) return 'clear';
  const rng = new SeededRng(hashSeed(worldSeed, `weather:day:${day}`));
  const table = SEASON_WEATHER_WEIGHTS[season];
  const total = table.reduce((s, e) => s + e.weight, 0);
  let roll = rng.int(1, total);
  for (const entry of table) {
    roll -= entry.weight;
    if (roll <= 0) return entry.id;
  }
  return 'clear';
}

/** Shared canvas overlay renderer for dynamic weather across Overworld, Town Streets, and Open-Sky Dungeons! */
export function drawWeatherOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  weather: WeatherId,
  now: number
): void {
  if (weather === 'clear') return;
  ctx.save();
  if (weather === 'rain') {
    ctx.fillStyle = 'rgba(20, 44, 78, 0.14)';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(145, 206, 255, 0.36)';
    ctx.lineWidth = 1.25;
    const drops = 55;
    ctx.beginPath();
    for (let i = 0; i < drops; i++) {
      const rx = ((i * 97 + now * 0.18) % (width + 80)) - 40;
      const ry = ((i * 73 + now * 0.58) % (height + 60)) - 30;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 16);
    }
    ctx.stroke();
  } else if (weather === 'blizzard') {
    ctx.fillStyle = 'rgba(186, 218, 255, 0.18)';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgba(240, 248, 255, 0.72)';
    const flakes = 70;
    for (let i = 0; i < flakes; i++) {
      const fx = ((i * 89 + now * (0.14 + (i % 3) * 0.04)) % (width + 40)) - 20;
      const fy = ((i * 61 + now * (0.22 + (i % 4) * 0.05)) % (height + 40)) - 20;
      const sz = (i % 3) + 1.5;
      ctx.fillRect(fx, fy, sz, sz);
    }
  } else if (weather === 'fog' || weather === 'eerie_mist') {
    const isEerie = weather === 'eerie_mist';
    ctx.fillStyle = isEerie ? 'rgba(92, 56, 138, 0.16)' : 'rgba(186, 202, 224, 0.15)';
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 6; i++) {
      const bx = ((i * 230 + now * (0.015 + i * 0.003)) % (width + 320)) - 160;
      const by = (i / 6) * height + Math.sin(now * 0.0008 + i) * 28;
      const grad = ctx.createRadialGradient(bx, by, 18, bx, by, 170);
      grad.addColorStop(0, isEerie ? 'rgba(164, 120, 232, 0.16)' : 'rgba(218, 230, 245, 0.16)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(bx - 170, by - 170, 340, 340);
    }
  } else if (weather === 'heatwave') {
    const pulse = 0.07 + Math.sin(now * 0.002) * 0.025;
    ctx.fillStyle = `rgba(255, 168, 60, ${pulse.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();
}
