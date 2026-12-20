import type { HeroClass } from '../../engine/types';

export interface NamedAdventurerDef {
  id: string;
  name: string;
  epithet: string;
  heroClass: HeroClass;
  bio: string;
  startingScar?: string;
}

export const NAMED_BORDERLAND_ADVENTURERS: NamedAdventurerDef[] = [
  {
    id: 'named_torin',
    name: 'Torin Ironbeard',
    epithet: 'the Runesmith',
    heroClass: 'dwarf',
    bio: 'Disgraced Ironford mason hunting lost dwarven stonework across the Barrow Hills.',
    startingScar: 'Forge-Singed Brow',
  },
  {
    id: 'named_vespera',
    name: 'Vespera Vance',
    epithet: 'of Specularum',
    heroClass: 'thief',
    bio: 'Runaway Specularum noble-house shadow-blade with an old score against the Veiled Society.',
  },
  {
    id: 'named_corvus',
    name: 'Brother Corvus',
    epithet: 'the Lantern-Bearer',
    heroClass: 'cleric',
    bio: 'Quiet Dawn acolyte sworn to put restless barrow wights and cultists to final rest.',
  },
  {
    id: 'named_sylvaria',
    name: 'Sylvaria Windbow',
    epithet: 'Silver-String',
    heroClass: 'elf',
    bio: 'Keen-eyed tree-warden from Kota-Hutan tracking foul beasts beyond the northern canopy.',
  },
  {
    id: 'named_mordecai',
    name: 'Mordecai Ash',
    epithet: 'the Soot-Fingered',
    heroClass: 'magic-user',
    bio: 'Expelled Collegium apprentice obsessed with raiding ancient dungeon libraries for lost spells.',
    startingScar: 'Spell-Singed Knuckles',
  },
  {
    id: 'named_bramwell',
    name: 'Bramwell Oakfoot',
    epithet: 'the Luck-Charmed',
    heroClass: 'halfling',
    bio: 'Cheerful burrow-scout, campfire cook, and undefeated Dragon’s Bones tavern dice shark.',
  },
  {
    id: 'named_helena',
    name: 'Ser Helena Thorne',
    epithet: 'the Oathsworn',
    heroClass: 'fighter',
    bio: 'Frontier hedge-knight seeking glory against the Red Dragon of the Hill and Chaos hordes.',
  },
  {
    id: 'named_rurik',
    name: 'Rurik Wolfhelm',
    epithet: 'the North-Born',
    heroClass: 'fighter',
    bio: 'Grizzled sellsword veteran of Guido’s Fort who never backs down from a frontline charge.',
    startingScar: 'Claw-Raked Cheek',
  },
];
