/**
 * Deterministic seeded PRNG (Mulberry32) so every playthrough & dungeon floor
 * can be generated reproducibly from its seed and persisted cleanly.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Returns a float in [0, 1) */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Inclusive integer in [min, max] */
  int(min: number, max: number): number {
    if (max <= min) return min;
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  pick<T>(items: readonly T[]): T {
    return items[this.int(0, items.length - 1)];
  }

  roll(count: number, sides: number): number {
    let total = 0;
    for (let i = 0; i < count; i++) {
      total += this.int(1, sides);
    }
    return total;
  }

  /** 4d6 drop lowest for slightly heroic B/X starts while still authentic */
  roll4d6DropLowest(): number {
    const rolls = [this.int(1, 6), this.int(1, 6), this.int(1, 6), this.int(1, 6)];
    rolls.sort((a, b) => a - b);
    return rolls[1] + rolls[2] + rolls[3];
  }

  /** Classic 3d6 roll */
  roll3d6(): number {
    return this.roll(3, 6);
  }
}

/** Non-seeded live combat/gameplay dice helpers */
export function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

export function rollDice(count: number, sides: number): number {
  let sum = 0;
  for (let i = 0; i < count; i++) {
    sum += rollDie(sides);
  }
  return sum;
}

export function hashSeed(baseSeed: number, salt: string): number {
  let h = baseSeed ^ 0x811c9dc5;
  for (let i = 0; i < salt.length; i++) {
    h ^= salt.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
