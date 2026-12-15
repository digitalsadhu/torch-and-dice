import { MonsterEntity, MonsterKind } from '../engine/types';
import { getDefaultFactionForKind, makeId } from '../engine/bxRules';

export interface BossDef {
  id: string;
  kind: MonsterKind;
  name: string;
  hp: number;
  ac: number;
  attackBonus: number;
  damageSides: number;
  range: number;
  xpValue: number;
  morale: number;
  undead: boolean;
  large?: boolean;
  special?: 'paralyze' | 'poison';
  hitDice: number;
}

export const NAMED_BOSSES: Record<string, BossDef> = {
  gruk_barrow_ogre: {
    id: 'gruk_barrow_ogre',
    kind: 'ogre',
    name: 'Gruk the Barrow Ogre',
    hp: 20,
    ac: 14,
    attackBonus: 3,
    damageSides: 10,
    range: 1,
    xpValue: 220,
    morale: 10,
    undead: false,
    large: true,
    hitDice: 4,
  },
  vex_goblin_chief: {
    id: 'vex_goblin_chief',
    kind: 'orc',
    name: 'Vex the Ravine Chieftain',
    hp: 15,
    ac: 15,
    attackBonus: 2,
    damageSides: 8,
    range: 1,
    xpValue: 160,
    morale: 9,
    undead: false,
    hitDice: 3,
  },
  krell_barrow_wight: {
    id: 'krell_barrow_wight',
    kind: 'wight',
    name: 'Krell, the Barrow Wight',
    hp: 24,
    ac: 15,
    attackBonus: 3,
    damageSides: 8,
    range: 1,
    xpValue: 320,
    morale: 12,
    undead: true,
    special: 'paralyze',
    hitDice: 4,
  },
  malakor_underkeep_lord: {
    id: 'malakor_underkeep_lord',
    kind: 'wight',
    name: 'Malakor, Underkeep Lich-Lord',
    hp: 32,
    ac: 16,
    attackBonus: 4,
    damageSides: 8,
    range: 1,
    xpValue: 500,
    morale: 12,
    undead: true,
    special: 'paralyze',
    hitDice: 5,
  },
};

export function spawnNamedBoss(bossId: string, x: number, y: number): MonsterEntity | null {
  const b = NAMED_BOSSES[bossId];
  if (!b) return null;
  return {
    id: makeId('boss'),
    bossId: b.id,
    kind: b.kind,
    name: b.name,
    faction: getDefaultFactionForKind(b.kind),
    disposition: 'hostile',
    reactionRolled: true,
    x,
    y,
    hp: b.hp,
    maxHp: b.hp,
    ac: b.ac,
    attackBonus: b.attackBonus,
    damageSides: b.damageSides,
    range: b.range,
    xpValue: b.xpValue,
    morale: b.morale,
    undead: b.undead,
    large: b.large,
    boss: true,
    special: b.special,
    hitDice: b.hitDice,
    alive: true,
    asleep: false,
    fleeing: false,
    alerted: false,
  };
}
