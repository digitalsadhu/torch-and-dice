import type { HexTerrain } from '../engine/types';

export const OVERWORLD_CHAR_TO_TERRAIN: Record<string, HexTerrain> = {
  '=': 'road',
  '.': 'plains',
  f: 'forest',
  h: 'hills',
  s: 'swamp',
  d: 'desert',
  '^': 'mountain',
  '~': 'river',
  c: 'coast',
  W: 'deep_sea',
};

export function parseOverworldRows(rows: string[]): HexTerrain[][] {
  return rows.map((row) => row.split('').map((ch) => OVERWORLD_CHAR_TO_TERRAIN[ch] ?? 'plains'));
}

export function hexKey(q: number, r: number): string {
  return `${q},${r}`;
}

function oddrToCube(q: number, r: number): { x: number; y: number; z: number } {
  const x = q - ((r - (r & 1)) >> 1);
  const z = r;
  const y = -x - z;
  return { x, y, z };
}

export function hexDistance(q1: number, r1: number, q2: number, r2: number): number {
  const a = oddrToCube(q1, r1);
  const b = oddrToCube(q2, r2);
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.z - b.z));
}
