import type { MonsterKind, PartyMember, WeatherId } from '../engine/types';
import { getBackstoryDef, getDelveBondDef } from '../engine/backstoryRegistry';

export function pickBossEpithet(monsterName: string, monsterKind: MonsterKind, dungeonId?: string): string {
  const low = monsterName.toLowerCase();
  if (
    monsterKind === 'red_dragon' ||
    monsterKind === 'adult_red_dragon' ||
    monsterKind === 'green_dragon' ||
    monsterKind === 'black_dragon' ||
    low.includes('dragon')
  ) {
    return 'the Dragonslayer';
  }
  if (monsterKind === 'zargon' || low.includes('zargon')) return 'Bane of Zargon';
  if (low.includes('lich') || monsterKind === 'wight' || monsterKind === 'mummy' || dungeonId === 'crypt') {
    return 'Barrow-Breaker';
  }
  if (dungeonId === 'veiled_society' || low.includes('flaviare') || low.includes('veiled')) {
    return 'Veil-Shatterer';
  }
  if (dungeonId === 'reptile_god' || dungeonId === 'forbidden_city' || low.includes('naga') || low.includes('serpent')) {
    return 'Serpent-Bane';
  }
  if (dungeonId === 'castle_amber' || low.includes('amber')) return 'the Mist-Walker';
  if (dungeonId === 'caves_of_chaos' || monsterKind === 'minotaur' || monsterKind === 'ogre') {
    return 'Chaos-Breaker';
  }
  if (dungeonId === 'rahasia_temple' || low.includes('rahib') || low.includes('witch')) {
    return 'Shadow-Banisher';
  }
  if (monsterKind === 'goblin' || monsterKind === 'hobgoblin' || monsterKind === 'orc') {
    return 'Goblin-Scourge';
  }
  return 'the Borderland Stalwart';
}

export function rollBattleScar(sourceName: string, existing: string[] = []): string | null {
  const low = sourceName.toLowerCase();
  let pool: string[];
  if (low.includes('dragon') || low.includes('fire') || low.includes('flame') || low.includes('lava')) {
    pool = ['Dragon-Scorched Brow', 'Cinder-Marked Jaw', 'Fire-Blistered Forearm'];
  } else if (low.includes('spider') || low.includes('cobra') || low.includes('viper') || low.includes('poison')) {
    pool = ['Fang-Marked Forearm', 'Venom-Veined Wrist', 'Widow-Bite Scar'];
  } else if (low.includes('wight') || low.includes('ghoul') || low.includes('mummy') || low.includes('ghost') || low.includes('banshee')) {
    pool = ['Grave-Chilled Knuckles', 'Wight-Touched Temple', 'Silver-White Lock of Hair'];
  } else if (low.includes('troll') || low.includes('ogre') || low.includes('bear') || low.includes('wolf') || low.includes('gargoyle')) {
    pool = ['Claw-Raked Cheek', 'Tusk-Scarred Ribs', 'Crushed-Pauldron Shoulder'];
  } else {
    pool = [
      'Blade-Notched Brow',
      'Split-Shield Shoulder',
      'Iron-Stitched Ribs',
      'Soot-Marked Cheek',
      'Arrow-Nicked Ear',
    ];
  }
  const available = pool.filter((s) => !existing.includes(s));
  if (available.length === 0) return null;
  return available[Math.floor(Math.random() * available.length)];
}

export function generateCampfireBanter(
  party: PartyMember[],
  ctx: {
    weather: WeatherId;
    townName?: string;
    dungeonName?: string;
    lastFallenName?: string;
    isCamp: boolean;
  }
): string | null {
  const living = party.filter((m) => m.alive);
  if (living.length === 0) return null;
  const speaker = living[Math.floor(Math.random() * living.length)];
  const other = living.find((m) => m.id !== speaker.id);
  const fullName = speaker.epithet ? `${speaker.name} ${speaker.epithet}` : speaker.name;
  const prefix = ctx.isCamp ? 'Campfire Banter' : 'Tavern Banter';

  // Loyal Warhound gets charming nonverbal hearth/campfire flavor instead of spoken dialogue!
  if (speaker.kind === 'hireling' && speaker.hirelingRole === 'warhound') {
    return ctx.isCamp
      ? `${prefix} — ${speaker.name} circles the camp once, sniffs the dark air, and curls vigilantly beside your boots.`
      : `${prefix} — ${speaker.name} thumps a tail happily on the tavern floorboards and dozes warm beside the inn hearth.`;
  }

  const lines: string[] = [];

  if (ctx.lastFallenName && Math.random() < 0.35) {
    lines.push(
      `${prefix} — ${fullName} raises a ${ctx.isCamp ? 'tin cup' : 'tankard'} quietly: "To ${ctx.lastFallenName}. May their torch never go out."`
    );
  }
  if (speaker.scars && speaker.scars.length > 0 && Math.random() < 0.45) {
    const scar = speaker.scars[speaker.scars.length - 1];
    lines.push(
      `${prefix} — ${fullName} rubs their ${scar}: "Still aches when evil’s close. Keep steel within arm’s reach."`
    );
  }
  if (ctx.isCamp) {
    // Outdoor camp weather banter (never shown when resting indoors at an Inn!)
    if (!ctx.dungeonName && (ctx.weather === 'rain' || ctx.weather === 'blizzard')) {
      lines.push(
        `${prefix} — ${fullName} wrings out a cloak by the embers: "Cursed ${ctx.weather === 'blizzard' ? 'frost' : 'rain'}... at least the fire still catches."`
      );
    } else if (!ctx.dungeonName && (ctx.weather === 'eerie_mist' || ctx.weather === 'fog')) {
      lines.push(
        `${prefix} — ${fullName} peers into the mist: "Something watched us from the treeline an hour back. Double watch tonight."`
      );
    }
  } else {
    // Cozy indoor Tavern/Inn weather banter!
    if (ctx.weather === 'rain' || ctx.weather === 'blizzard') {
      lines.push(
        `${prefix} — ${fullName} listens to the ${ctx.weather === 'blizzard' ? 'blizzard howl' : 'rain drum'} against the inn shutters: "Glad we’re under a warm roof tonight instead of a wet cloak!"`
      );
    } else if (ctx.weather === 'eerie_mist' || ctx.weather === 'fog') {
      lines.push(
        `${prefix} — ${fullName} warms their palms by the tavern hearth: "Thick mist out on the roads — drink up before we march back into it at dawn."`
      );
    }
  }

  const origDef = getBackstoryDef(speaker.backstoryId);
  if (origDef && origDef.banterLines.length > 0 && Math.random() < 0.55) {
    const line = origDef.banterLines[Math.floor(Math.random() * origDef.banterLines.length)];
    lines.push(`${prefix} — ${fullName} (${origDef.title}): "${line}"`);
  }
  const bondDef = getDelveBondDef(speaker.bondId);
  if (bondDef && Math.random() < 0.35) {
    lines.push(
      `${prefix} — ${fullName} murmurs: "${speaker.bondFulfilled ? bondDef.banterDone : bondDef.banterPending}"`
    );
  }

  if (speaker.heroClass === 'dwarf') {
    lines.push(
      `${prefix} — ${fullName} whets their blade: "Good stonework tells you who built a hall. Bad stonework tells you who died there."`
    );
  } else if (speaker.heroClass === 'elf') {
    lines.push(
      `${prefix} — ${fullName} hums a quiet Sylvan air: "Even beneath stone, the old roots remember the stars."`
    );
  } else if (speaker.heroClass === 'thief') {
    lines.push(
      `${prefix} — ${fullName} flicks a copper coin across their knuckles: "Never trust an unlocked chest or a smiling innkeeper."`
    );
  } else if (speaker.heroClass === 'magic-user') {
    lines.push(
      `${prefix} — ${fullName} checks their spellbook by ${ctx.isCamp ? 'firelight' : 'candlelight'}: "One smudged rune and a Fireball becomes a very brief autobiography."`
    );
  } else if (speaker.heroClass === 'cleric') {
    lines.push(
      `${prefix} — ${fullName} polishes their holy symbol: "The Dawn watches over fools and heroes alike — mostly fools."`
    );
  } else if (speaker.kind === 'hireling') {
    lines.push(
      `${prefix} — ${fullName} checks the torch bundle: "Say the word, boss — I’ll hold the light steady even if a wyrm breathes down my neck."`
    );
  }

  if (other && ctx.dungeonName) {
    lines.push(
      `${prefix} — ${fullName} nods to ${other.name}: "Once we clear ${ctx.dungeonName}, the next round at the tavern’s on the treasury."`
    );
  } else if (other && ctx.townName) {
    lines.push(
      `${prefix} — ${fullName} stretches out at ${ctx.townName}: "Soft beds make soft knees, ${other.name} — best check our packs at dawn."`
    );
  }

  if (lines.length === 0) {
    lines.push(
      ctx.isCamp
        ? `${prefix} — ${fullName} stirs the embers: "Still breathing, still paid. Tomorrow we push deeper."`
        : `${prefix} — ${fullName} raises a mug by the tavern hearth: "Still breathing, still paid. Tomorrow we push deeper."`
    );
  }

  return lines[Math.floor(Math.random() * lines.length)];
}
