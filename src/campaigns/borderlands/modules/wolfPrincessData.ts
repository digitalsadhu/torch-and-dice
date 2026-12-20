import type { NpcDefinition, WanderingGroupEntry } from '../../../engine/types';
import type { BossDef } from '../bosses';
import type { NamedItemTemplate } from '../items';

/**
 * Winter and the Wolf Princess — Bosses, Iconic Magic Items, Town & Dungeon NPCs,
 * Interactive Shrines/Obstacles, and Wandering Tables.
 *
 * Balanced for Levels 4–6 (Difficulty 4) across two linked sandbox hexes northwest of Oakhaven:
 *   - wolf_princess_mountain (Hex 3,6): Frozen Basin, Grandfather Mountain & Summer Meadows
 *   - wolf_princess_fae      (Hex 3,5): Twilight Faerie Forest & Pastel Fae Manor
 */

// ============================================================================
// 1. NAMED BOSSES (12 Encounters, including 4 Wary Parley Bosses)
// ============================================================================
export const WOLF_PRINCESS_BOSSES: Record<string, BossDef> = {
  wwp_roynia: {
    id: 'wwp_roynia',
    kind: 'berserker',
    name: 'Roynia of the Kormish Reavers (Love-Cult Zealot)',
    hp: 32,
    ac: 16,
    attackBonus: 5,
    damageSides: 8,
    range: 1,
    xpValue: 480,
    morale: 11,
    undead: false,
    special: 'gore_charge',
    hitDice: 5,
    isDungeonLord: false,
  },
  wwp_muller: {
    id: 'wwp_muller',
    kind: 'werewolf',
    name: 'Müller, Alpha of the True Wolves',
    hp: 38,
    ac: 16,
    attackBonus: 5,
    damageSides: 8,
    range: 1,
    xpValue: 560,
    morale: 10,
    undead: false,
    resistMundane: 'half',
    special: 'claw_rake',
    hitDice: 5,
    isDungeonLord: false,
  },
  wwp_grandmother: {
    id: 'wwp_grandmother',
    kind: 'troll',
    name: 'Grandmother of Chaos (Mountain Matriarch)',
    hp: 46,
    ac: 16,
    attackBonus: 6,
    damageSides: 8,
    range: 2,
    xpValue: 780,
    morale: 11,
    undead: false,
    unholy: true,
    weakFire: true,
    regenPerRound: 3,
    special: 'witch_hex',
    hitDice: 6,
    isDungeonLord: false,
  },
  wwp_craz: {
    id: 'wwp_craz',
    kind: 'berserker',
    name: 'Craz of the Ascendant Circle (Pit Champion)',
    hp: 44,
    ac: 17,
    attackBonus: 6,
    damageSides: 10,
    range: 1,
    xpValue: 720,
    morale: 11,
    undead: false,
    special: 'gore_charge',
    hitDice: 6,
    isDungeonLord: false,
  },
  wwp_wolf_princess: {
    id: 'wwp_wolf_princess',
    kind: 'werewolf',
    name: 'THE WOLF PRINCESS (Heartless Demigod)',
    hp: 54,
    ac: 18,
    attackBonus: 7,
    damageSides: 10,
    range: 1,
    xpValue: 1350,
    morale: 12,
    undead: false,
    resistMundane: 'half',
    special: 'fox_charm',
    hitDice: 7,
    isDungeonLord: false,
    disposition: 'wary',
    dialogueNpcId: 'wwp_wolf_princess_parley',
  },
  wwp_flower_prince: {
    id: 'wwp_flower_prince',
    kind: 'vampire_rose',
    name: 'THE FLOWER PRINCE (Lord of the Endless Winter)',
    hp: 60,
    ac: 18,
    attackBonus: 7,
    damageSides: 10,
    range: 3,
    xpValue: 2100,
    morale: 12,
    undead: false,
    weakFire: true,
    special: 'thorn_spray',
    hitDice: 8,
    isDungeonLord: true,
    disposition: 'wary',
    dialogueNpcId: 'wwp_flower_prince_parley',
  },
  wwp_carpenter: {
    id: 'wwp_carpenter',
    kind: 'doppelganger',
    name: 'The Invisible Carpenter (Warden of Very Merry House)',
    hp: 40,
    ac: 17,
    attackBonus: 6,
    damageSides: 8,
    range: 1,
    xpValue: 680,
    morale: 10,
    undead: false,
    special: 'paralyze',
    hitDice: 5,
    isDungeonLord: false,
  },
  wwp_troll_bouncer: {
    id: 'wwp_troll_bouncer',
    kind: 'troll',
    name: 'Bramble-Jaw the Faerie Troll (Manor Bouncer)',
    hp: 42,
    ac: 16,
    attackBonus: 6,
    damageSides: 8,
    range: 1,
    xpValue: 620,
    morale: 10,
    undead: false,
    weakFire: true,
    regenPerRound: 3,
    hitDice: 6,
    isDungeonLord: false,
    disposition: 'wary',
    dialogueNpcId: 'wwp_troll_bouncer_parley',
  },
  wwp_chalmers: {
    id: 'wwp_chalmers',
    kind: 'cultist_blue',
    name: 'Butler Chalmers (Psychic Majordomo)',
    hp: 44,
    ac: 17,
    attackBonus: 6,
    damageSides: 8,
    range: 4,
    xpValue: 820,
    morale: 10,
    undead: false,
    special: 'psionic_maw',
    hitDice: 6,
    isDungeonLord: false,
  },
  wwp_garden_knight: {
    id: 'wwp_garden_knight',
    kind: 'living_statue',
    name: 'The Garden Knight (Hedge-Armored Sentinel)',
    hp: 48,
    ac: 19,
    attackBonus: 7,
    damageSides: 8,
    range: 1,
    xpValue: 920,
    morale: 12,
    undead: false,
    special: 'fear_blade',
    hitDice: 6,
    isDungeonLord: false,
  },
  wwp_jail_hydra: {
    id: 'wwp_jail_hydra',
    kind: 'spitting_cobra',
    name: 'Six-Headed Jail Hydra (Gaol Guardian)',
    hp: 56,
    ac: 17,
    attackBonus: 7,
    damageSides: 10,
    range: 2,
    xpValue: 1150,
    morale: 11,
    undead: false,
    large: true,
    special: 'poison',
    hitDice: 7,
    isDungeonLord: false,
  },
  wwp_faerie_queen: {
    id: 'wwp_faerie_queen',
    kind: 'witch_sister',
    name: 'THE FAERIE QUEEN (Sovereign of Eternal Twilight)',
    hp: 62,
    ac: 19,
    attackBonus: 8,
    damageSides: 10,
    range: 4,
    xpValue: 2300,
    morale: 12,
    undead: false,
    special: 'crone_sorcery',
    hitDice: 8,
    isDungeonLord: true,
    disposition: 'wary',
    dialogueNpcId: 'wwp_faerie_queen_parley',
  },
};

// ============================================================================
// 2. ICONIC MAGIC LOOT & QUEST RELICS (17 Items)
// ============================================================================
export const WOLF_PRINCESS_ITEMS: Record<string, NamedItemTemplate> = {
  wwp_wolf_princess_heart: {
    templateId: 'wwp_wolf_princess_heart',
    category: 'relic',
    baseTemplateId: 'wwp_wolf_princess_heart',
    name: 'The Wolf Princess’s Literal Heart',
    identifiedByDefault: true,
    weightCn: 5,
    valueGp: 0,
    questId: 'quest_wwp_wolf_heart',
  },
  wwp_wolf_silver_hair: {
    templateId: 'wwp_wolf_silver_hair',
    category: 'relic',
    baseTemplateId: 'wwp_wolf_silver_hair',
    name: 'Lock of Wolf-Silver Hair (Parts the Thorn Wall)',
    identifiedByDefault: true,
    weightCn: 1,
    valueGp: 0,
    questId: 'quest_wwp_flower_prince',
  },
  wwp_demon_black_flame: {
    templateId: 'wwp_demon_black_flame',
    category: 'relic',
    baseTemplateId: 'wwp_demon_black_flame',
    name: 'Vial of Demon Black Flame (Burns the Thorn Wall)',
    identifiedByDefault: true,
    weightCn: 5,
    valueGp: 0,
    questId: 'quest_wwp_flower_prince',
  },
  wwp_forged_invitation: {
    templateId: 'wwp_forged_invitation',
    category: 'relic',
    baseTemplateId: 'wwp_forged_invitation',
    name: 'Tony’s Forged Fae Manor Invitation',
    identifiedByDefault: true,
    weightCn: 1,
    valueGp: 0,
    questId: 'quest_wwp_wolf_heart',
  },
  wwp_blood_flail: {
    templateId: 'wwp_blood_flail',
    category: 'weapon',
    baseTemplateId: 'mace',
    name: 'Blood Flail +2 (Sanguine Drain)',
    unidentifiedName: 'Crimson-Chained Iron Flail',
    magicBonus: 2,
    trait: 'life_drain',
    weightCn: 40,
    valueGp: 4400,
  },
  wwp_resonant_blade: {
    templateId: 'wwp_resonant_blade',
    category: 'weapon',
    baseTemplateId: 'longsword',
    name: 'Resonant Blade +2 (Chime of Law)',
    unidentifiedName: 'Tuning-Fork Silvered Longsword',
    magicBonus: 2,
    trait: 'silver_honor',
    weightCn: 50,
    valueGp: 4600,
  },
  wwp_mind_blade: {
    templateId: 'wwp_mind_blade',
    category: 'weapon',
    baseTemplateId: 'shortsword',
    name: 'Mind Blade +2 (Psychic Edge)',
    unidentifiedName: 'Iridescent Crystal Shortsword',
    magicBonus: 2,
    trait: 'revealing',
    weightCn: 25,
    valueGp: 4200,
  },
  wwp_the_lopper: {
    templateId: 'wwp_the_lopper',
    category: 'weapon',
    baseTemplateId: 'battleaxe',
    name: 'The Lopper +2 (Executioner’s Axe)',
    unidentifiedName: 'Broad-Bearded Obsidian Axe',
    magicBonus: 2,
    weightCn: 60,
    valueGp: 4100,
  },
  wwp_shadowgurgle: {
    templateId: 'wwp_shadowgurgle',
    category: 'weapon',
    baseTemplateId: 'warhammer',
    name: 'Shadowgurgle +2 (Bane of Shades)',
    unidentifiedName: 'Murmuring Dark-Steel Hammer',
    magicBonus: 2,
    trait: 'undead_bane',
    weightCn: 45,
    valueGp: 4500,
  },
  wwp_silver_wolfsbane_blade: {
    templateId: 'wwp_silver_wolfsbane_blade',
    category: 'weapon',
    baseTemplateId: 'longsword',
    name: 'Wolfsbane Silver Sabre +2',
    unidentifiedName: 'Moon-Etched Silvered Sabre',
    magicBonus: 2,
    trait: 'silvered',
    weightCn: 45,
    valueGp: 4300,
  },
  wwp_fire_bolts: {
    templateId: 'wwp_fire_bolts',
    category: 'weapon',
    baseTemplateId: 'light_crossbow',
    name: 'Ember-Spined Crossbow & Fire-Bolts +2',
    unidentifiedName: 'Soot-Scorched Brass Crossbow',
    magicBonus: 2,
    trait: 'fire_gland',
    weightCn: 45,
    valueGp: 4200,
  },
  wwp_chestplate_queens: {
    templateId: 'wwp_chestplate_queens',
    category: 'armor',
    baseTemplateId: 'plate',
    name: 'Chestplate of Queens +2 (Ward Against Charm)',
    unidentifiedName: 'Frost-Filigree Silver Plate',
    magicBonus: 2,
    trait: 'rahasia_ward',
    weightCn: 340,
    valueGp: 5800,
  },
  wwp_demon_canker_mail: {
    templateId: 'wwp_demon_canker_mail',
    category: 'armor',
    baseTemplateId: 'plate',
    name: 'Burned Demon Canker Mail +2 (Cursed · Fire-Warded)',
    unidentifiedName: 'Charred Blistered Iron Plate',
    magicBonus: 2,
    trait: 'fire_ward',
    cursed: true,
    weightCn: 360,
    valueGp: 3800,
  },
  wwp_floating_disc_ring: {
    templateId: 'wwp_floating_disc_ring',
    category: 'ring',
    baseTemplateId: 'ring_prot_2',
    name: 'Floating Disc Ring +2 (Lightens Burdens)',
    unidentifiedName: 'Levitation-Etched Platinum Band',
    magicBonus: 2,
    trait: 'ogre_strength',
    weightCn: 2,
    valueGp: 5200,
  },
  wwp_pearl_opalescence: {
    templateId: 'wwp_pearl_opalescence',
    category: 'trinket',
    baseTemplateId: 'wwp_pearl_opalescence',
    name: 'Pearl of Opalescence (Radiant Frost-Glow)',
    unidentifiedName: 'Luminous Winter-Blue Pearl',
    trait: 'glowing_light',
    weightCn: 2,
    valueGp: 2800,
  },
  wwp_gemini_medallion: {
    templateId: 'wwp_gemini_medallion',
    category: 'trinket',
    baseTemplateId: 'wwp_gemini_medallion',
    name: 'Gemini Medallion (Senses Hidden Foes)',
    unidentifiedName: 'Twin-Faced Silver Amulet',
    trait: 'enemy_detect',
    weightCn: 5,
    valueGp: 2400,
  },
  wwp_tony_shadow_ring: {
    templateId: 'wwp_tony_shadow_ring',
    category: 'ring',
    baseTemplateId: 'ring_prot_1',
    name: 'Tony’s Silent-Step Ring +1',
    unidentifiedName: 'Smoked-Pewter Thief’s Ring',
    magicBonus: 1,
    trait: 'silent_step',
    weightCn: 2,
    valueGp: 2600,
  },
};

// ============================================================================
// 3. TOWN QUESTGIVERS, DUNGEON NPCS, OBSTACLES & BOSS PARLEYS
// ============================================================================
export const WOLF_PRINCESS_NPCS: Record<string, NpcDefinition> = {
  // -------------------------------------------------------------------------
  // OAKHAVEN QUESTGIVER 1: CLARA "GOODWIFE" GUMP (Town Square Street NPC)
  // -------------------------------------------------------------------------
  wwp_clara_gump: {
    id: 'wwp_clara_gump',
    name: 'Clara “Goodwife” Gump',
    title: 'Harby Farmers’ Guild Envoy',
    sprite: 'halfling',
    attitude: 'Friendly',
    townId: 'oakhaven',
    questIds: [
      'quest_wwp_endless_frost',
      'quest_wwp_wolf_heart',
      'quest_wwp_flower_prince',
    ],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_wwp_flower_prince', status: 'completed' } }, nodeId: 'turnin_winter' },
      { condition: { questStatus: { questId: 'quest_wwp_flower_prince', status: 'claimed' } }, nodeId: 'epilogue' },
      { condition: { questStatus: { questId: 'quest_wwp_flower_prince', status: 'active' } }, nodeId: 'active_winter' },
      { condition: { questStatus: { questId: 'quest_wwp_wolf_heart', status: 'completed' } }, nodeId: 'turnin_heart' },
      { condition: { questStatus: { questId: 'quest_wwp_wolf_heart', status: 'claimed' } }, nodeId: 'offer_winter' },
      { condition: { questStatus: { questId: 'quest_wwp_wolf_heart', status: 'active' } }, nodeId: 'active_heart' },
      { condition: { questStatus: { questId: 'quest_wwp_endless_frost', status: 'completed' } }, nodeId: 'turnin_frost' },
      { condition: { questStatus: { questId: 'quest_wwp_endless_frost', status: 'claimed' } }, nodeId: 'offer_heart' },
      { condition: { questStatus: { questId: 'quest_wwp_endless_frost', status: 'active' } }, nodeId: 'active_frost' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“Thank the hearth someone with steel finally stopped to listen! Three days’ march northwest of Oakhaven lies Brun Basin—and spring never came this year. Snow buries our barns, Lake Brun froze solid around our trading sloop, and fanatical wolf-cults are raiding every homestead in the name of some ‘Wolf Princess’! Please, ride north and break Roynia’s Reavers before our valley starves!”',
        choices: [
          {
            label: 'Mark Brun Basin & the northern twilight woods on our map—we’ll investigate!',
            tag: 'Accept Quest (Lv 4+)',
            tone: 'gold',
            effects: [
              { type: 'accept_quest', questId: 'quest_wwp_endless_frost' },
              {
                type: 'reveal_dungeon',
                dungeonId: 'wolf_princess_fae',
                logText: 'Clara also marks the eerie Twilight Faerie Forest (Hex 3,5) just north of Brun Basin!',
              },
            ],
            nextNodeId: 'accepted_frost',
          },
          {
            label: 'Tell us more about the Wolf Princess and the endless frost.',
            nextNodeId: 'lore',
          },
          { label: 'We’ll stock warm cloaks and torches first.' },
        ],
      },
      lore: {
        id: 'lore',
        text: '“Old trappers swear a shadow fell across the high peak of Grandfather Mountain—a colossal thorny bloom blotting out the sun. Worse, half the valley’s folk went mad chasing a feral silver-eyed woman in the caves, while pink mist spilled out of the Faerie Forest one league north. Both places are tangled in the same curse.”',
        choices: [
          {
            label: 'We’ll march on Brun Basin and uncover the truth.',
            tag: 'Accept Quest (Lv 4+)',
            tone: 'gold',
            effects: [
              { type: 'accept_quest', questId: 'quest_wwp_endless_frost' },
              {
                type: 'reveal_dungeon',
                dungeonId: 'wolf_princess_fae',
                logText: 'Clara also marks the eerie Twilight Faerie Forest (Hex 3,5) just north of Brun Basin!',
              },
            ],
            nextNodeId: 'accepted_frost',
          },
          { label: 'We’ll return once we’re ready.' },
        ],
      },
      accepted_frost: {
        id: 'accepted_frost',
        text: '“I’ve charted both Frost-Locked Brun Basin (Hex 3,6) and the misty Faerie Forest right above it (Hex 3,5)—explore them in whichever order suits your nerves. Start by scattering Roynia’s Reavers in the basin, and speak with Acolyte Kian at Oakhaven’s Temple if you want the Church of Almasi’s blessing!”',
        choices: [{ label: 'Count on us, Goodwife Gump.' }],
      },
      active_frost: {
        id: 'active_frost',
        text: '“Frost creeps closer to Oakhaven’s orchards every morning. Scatter Roynia’s wolf-cultists in Frost-Locked Brun Basin (Hex 3,6), and watch for tracks leading north into the Faerie Forest (Hex 3,5).”',
        choices: [{ label: 'We’re on the trail.' }],
      },
      turnin_frost: {
        id: 'turnin_frost',
        text: '“You broke Roynia’s Reavers and opened the road to Grandfather Mountain! Take the Guild’s purse—650 GP and fresh supplies. Now comes the heart of the mystery: our scouts learned the Wolf Princess is half-beast only because the Faerie Queen stole her literal heart! Decide her fate before the cults tear the basin apart.”',
        choices: [
          {
            label: 'Claim Reward (650 GP + Supplies)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_wwp_endless_frost' }],
            nextNodeId: 'offer_heart',
          },
        ],
      },
      offer_heart: {
        id: 'offer_heart',
        text: '“Three paths lie before you: storm Fae Manor (Hex 3,5) to steal back the Wolf Princess’s Literal Heart and restore her humanity inside Grandfather Mountain; slay her feral form in the mountain caves; or seek Mother Night’s dark shrine in the Faerie Forest. Resolve the Wolf Princess’s curse and the Guild will pay 950 GP!”',
        choices: [
          {
            label: 'We’ll settle the Wolf Princess’s fate—one way or another!',
            tag: 'Accept Quest (Lv 5+)',
            tone: 'gold',
            effects: [
              { type: 'accept_quest', questId: 'quest_wwp_wolf_heart' },
              { type: 'reveal_dungeon', dungeonId: 'wolf_princess_fae' },
            ],
            nextNodeId: 'active_heart',
          },
          { label: 'Let us prepare our gear first.' },
        ],
      },
      active_heart: {
        id: 'active_heart',
        text: '“Remember: the Faerie Queen’s Vault atop Fae Manor (Hex 3,5) holds the Wolf Princess’s Literal Heart. Return it to her in Grandfather Mountain (Hex 3,6), slay her, or parley with Mother Night in the twilight woods.”',
        choices: [{ label: 'We’ll see it done.' }],
      },
      turnin_heart: {
        id: 'turnin_heart',
        text: '“Word already reached Oakhaven’s gates—the wolf-cults are breaking apart! Take 950 GP from the Farmers’ Guild. Yet the sun still hides behind that impossible mile-high Rosebush atop Grandfather Mountain! Climb to the High Summer Meadows and end the Flower Prince’s endless winter!”',
        choices: [
          {
            label: 'Claim Reward (950 GP)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_wwp_wolf_heart' }],
            nextNodeId: 'offer_winter',
          },
        ],
      },
      offer_winter: {
        id: 'offer_winter',
        text: '“Above Grandfather Mountain’s deepest vaults lie the Summer Meadows and a Living Thorn Wall guarding the Flower Prince’s Cradle. Breach the thorns—with the Wolf Princess’s silver hair or the Demon Lord’s Black Flame—and end the Flower Prince’s frost forever! The whole valley pledges 1,600 GP and our heirloom Pearl!”',
        choices: [
          {
            label: 'We’ll climb to the Summer Meadows and bring back the spring!',
            tag: 'Accept Finale Quest (Lv 5+)',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_wwp_flower_prince' }],
            nextNodeId: 'active_winter',
          },
          { label: 'We need to rest and memorize spells first.' },
        ],
      },
      active_winter: {
        id: 'active_winter',
        text: '“Descend through Frost-Locked Brun Basin and Grandfather Mountain (Hex 3,6) to reach the High Summer Meadows on Floor 3. Breach the Living Thorn Wall and end the Flower Prince’s endless winter!”',
        choices: [{ label: 'Spring will return soon.' }],
      },
      turnin_winter: {
        id: 'turnin_winter',
        text: '“Look at the eaves—icicles are melting and warm south wind is blowing down from Brun Basin! You ended the endless winter! Take 1,600 GP and the gratitude of every farmer from Harby to Oakhaven!”',
        choices: [
          {
            label: 'Claim Final Reward (1,600 GP)',
            tag: 'Complete Finale',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_wwp_flower_prince' }],
            nextNodeId: 'epilogue',
          },
        ],
      },
      epilogue: {
        id: 'epilogue',
        text: '“Green shoots are breaking through the snow in Brun Basin at last! Folks in Oakhaven are already composing ballads about the heroes who braved Grandfather Mountain and the Faerie Queen’s pastel halls. May your hearths always burn warm!”',
        choices: [
          {
            label: 'How fares the Wolf Princess after all this?',
            condition: { flag: 'wwp_wolf_princess_restored' },
            nextNodeId: 'epilogue_restored',
          },
          {
            label: 'Did the eternal twilight over the Faerie Forest lift too?',
            condition: { bossDefeated: 'wolf_princess_fae' },
            nextNodeId: 'epilogue_queen',
          },
          { label: 'Safe harvests, Clara.' },
        ],
      },
      epilogue_restored: {
        id: 'epilogue_restored',
        text: '“Trappers saw a tall, silver-haired noblewoman riding peacefully along the thawing shore of Lake Brun, no longer hunted by feral madness. Giving her back her heart healed more than just the weather!”',
        choices: [{ label: 'That makes the hardship worth it.' }],
      },
      epilogue_queen: {
        id: 'epilogue_queen',
        text: '“Yes! With the Faerie Queen overthrown atop her pastel manor, honest daylight shines through the northern pines once more—and every captive turned to furniture in that wicked underwater house woke up whole!”',
        choices: [{ label: 'The Borderlands breathe easier.' }],
      },
    },
  },

  // -------------------------------------------------------------------------
  // OAKHAVEN QUESTGIVER 2: ACOLYTE KIAN OF ALMASI (Oakhaven Temple)
  // -------------------------------------------------------------------------
  wwp_acolyte_kian: {
    id: 'wwp_acolyte_kian',
    name: 'Acolyte Kian of Almasi',
    title: 'Pilgrim of the Lawful Lantern',
    sprite: 'cleric',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'temple',
    fallbackBuildingId: 'tavern',
    questIds: ['quest_wwp_lanterns_of_law'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_wwp_lanterns_of_law', status: 'completed' } }, nodeId: 'turnin' },
      { condition: { questStatus: { questId: 'quest_wwp_lanterns_of_law', status: 'claimed' } }, nodeId: 'done' },
      { condition: { questStatus: { questId: 'quest_wwp_lanterns_of_law', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“May Almasi’s lantern steady your steps. Chaos swells inside Grandfather Mountain (Hex 3,6), clouding our elder Priestess Brendra’s mind with waking visions. Our pilgrim brother Solace carried the Rolling Altar into the mountain’s underworld to push back Grandmother of Chaos. Help him tip the balance back toward Law!”',
        choices: [
          {
            label: 'We’ll aid Pilgrim Solace, kindle the Rolling Altar, and shatter Chaos!',
            tag: 'Accept Law Quest (Lv 4+)',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_wwp_lanterns_of_law' }],
            nextNodeId: 'active',
          },
          {
            label: 'How does Law vs. Chaos affect Grandfather Mountain?',
            nextNodeId: 'explain_index',
          },
          { label: 'We’ll return when we head north.' },
        ],
      },
      explain_index: {
        id: 'explain_index',
        text: '“Every choice inside the basin tilts the unseen scale of Law and Chaos. Kindling Almasi’s Rolling Altar, defeating Grandmother of Chaos, restoring the Wolf Princess’s heart, and sounding the great Alpenhorn atop the Summer Meadows all strengthen Law and restore Brendra’s sanity. Bargaining with the Demon Lord’s Black Flame or Mother Night feeds Chaos!”',
        choices: [
          {
            label: 'We stand with Law—mark our ledger.',
            tag: 'Accept Law Quest (Lv 4+)',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_wwp_lanterns_of_law' }],
            nextNodeId: 'active',
          },
          { label: 'Good to know.' },
        ],
      },
      active: {
        id: 'active',
        text: '“Seek Pilgrim Solace on Floor 2 of Grandfather Mountain (Hex 3,6). Kindle the Rolling Altar, slay Grandmother of Chaos, or sound the Peak Alpenhorn on Floor 3 to clear the Chaos fog from Priestess Brendra’s mind!”',
        choices: [
          {
            label: 'Check the valley’s current Law vs. Chaos balance.',
            nextNodeId: 'status_check',
          },
          { label: 'We’ll carry the light.' },
        ],
      },
      status_check: {
        id: 'status_check',
        text: 'Kian holds a silver pendulum over Almasi’s brazier, reading the unseen currents drifting down from Grandfather Mountain.',
        choices: [
          {
            label: 'Law dominates! (Chaos Index is firmly Lawful)',
            condition: { flagMax: { key: 'wwp_chaos_index', value: -1 } },
            nextNodeId: 'status_lawful',
          },
          {
            label: 'Chaos surges! (Dark pacts weigh heavily on the valley)',
            condition: { flagMin: { key: 'wwp_chaos_index', value: 1 } },
            nextNodeId: 'status_chaotic',
          },
          {
            label: 'The scales hang evenly balanced for now.',
            nextNodeId: 'active',
          },
        ],
      },
      status_lawful: {
        id: 'status_lawful',
        text: '“The pendulum hangs true and bright! Law is winning the mountain—Priestess Brendra’s fever is already lifting!”',
        choices: [{ label: 'Excellent.' }],
      },
      status_chaotic: {
        id: 'status_chaotic',
        text: '“The pendulum trembles wildly! Dark pacts in Fae Manor or Mother Night’s shrine have fed Chaos—kindle Almasi’s Rolling Altar or blow the Peak Alpenhorn to steady the valley!”',
        choices: [{ label: 'We’ll restore the balance.' }],
      },
      turnin: {
        id: 'turnin',
        text: '“Almasi be praised! The Chaos tremors beneath Grandfather Mountain have quieted! Accept 800 GP and blessed Holy Water from our chapterhouse.”',
        choices: [
          {
            label: 'Claim Reward (800 GP + Holy Water)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_wwp_lanterns_of_law' }],
            nextNodeId: 'done',
          },
        ],
      },
      done: {
        id: 'done',
        text: '“Priestess Brendra sends her deepest thanks—the fog has lifted from her thoughts, and pilgrims once again walk the mountain road in peace.”',
        choices: [{ label: 'Walk in light, Kian.' }],
      },
    },
  },

  // -------------------------------------------------------------------------
  // OAKHAVEN RUMORMONGER: OLD MILO (Oakhaven Tavern)
  // -------------------------------------------------------------------------
  wwp_harby_refugee: {
    id: 'wwp_harby_refugee',
    name: 'Old Milo of Harby',
    title: 'Frostbitten Lake Brun Carter',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'tavern',
    nodes: {
      root: {
        id: 'root',
        text: '“Warmest fire I’ve felt in two months! If you’re headed north to Brun Basin or those pink-misted Faerie Woods, take an old carter’s free advice—three rules kept my skin whole!”',
        choices: [
          { label: 'What are your three rules?', nextNodeId: 'rules' },
          { label: 'Stay warm by the hearth, Milo.' },
        ],
      },
      rules: {
        id: 'rules',
        text: '“First: never eat cookies offered by a smiling baker in the Faerie Forest unless you fancy waking up underwater as someone’s footstool! Second: the big troll bouncing the door at Fae Manor can’t read a lick—wave any official-looking paper at him. Third: pack fire or oil; frost trolls and giant rosebushes both hate a good flame!”',
        choices: [{ label: 'Sound advice—thanks, Milo.' }],
      },
    },
  },

  // -------------------------------------------------------------------------
  // SITE A DUNGEON NPCS & OBSTACLES
  // -------------------------------------------------------------------------
  wwp_druid_bolero: {
    id: 'wwp_druid_bolero',
    name: 'Bolero the Frozen Druid',
    title: 'Iguana-Cursed Grove Warden',
    sprite: 'elf',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A frost-rimmed emerald iguana blinks furiously atop a mossy boulder, speaking in a squeaky, indignant baritone: “Do NOT step on me! The Faerie Queen turned me into a lizard when I protested her eternal winter! Listen—the Wolf Princess isn’t truly evil; her literal heart sits locked in the Faerie Queen’s roof vault (Hex 3,5). Let me share a sprig of grove-balm before you press on!”',
        choices: [
          {
            label: 'Accept Bolero’s grove-balm (+10 HP to party)',
            condition: { notFlag: 'wwp_bolero_healed' },
            tag: 'Heal Party',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'wwp_bolero_healed', value: true },
              { type: 'heal_party', amount: 10 },
              { type: 'log', text: 'Bolero’s frost-mint balm mends wounds (+10 HP each)!', tone: 'magic' },
            ],
            nextNodeId: 'helped',
          },
          { label: 'We’ll break the Faerie Queen’s curse, Bolero!' },
        ],
      },
      helped: {
        id: 'helped',
        text: '“Watch out for Emilio’s farmstead to the south—his ‘brothers’ are all unnatural clones! And keep silver ready for Müller’s wolves!”',
        choices: [{ label: 'Stay warm, little druid.' }],
      },
    },
  },

  wwp_bozark_trapper: {
    id: 'wwp_bozark_trapper',
    name: 'Bozark of Grunder Farm',
    title: 'Barricaded Valley Trapper',
    sprite: 'fighter',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A fur-wrapped trapper lowers his crossbow behind bolted shutters. “Thank goodness—sane folk, not love-struck wolf fanatics! You can catch your breath beside my stove if the frost is biting hard, or I can spare a bundle of trail torches.”',
        choices: [
          {
            label: 'Rest safely by Bozark’s stove (Full Rest — Safe Haven)',
            condition: { notFlag: 'wwp_bozark_rested' },
            tag: 'Full Rest',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'wwp_bozark_rested', value: true },
              { type: 'dungeon_safe_rest', factionName: 'Bozark’s Homestead' },
            ],
          },
          {
            label: 'Take 3 spare pitch torches',
            condition: { notFlag: 'wwp_bozark_torches' },
            tag: '+3 Torches',
            effects: [
              { type: 'set_flag', key: 'wwp_bozark_torches', value: true },
              { type: 'give_torches', amount: 3 },
              { type: 'log', text: 'Bozark hands you 3 pitch-soaked winter torches.', tone: 'gold' },
            ],
          },
          { label: 'Hold the shutters tight, Bozark.' },
        ],
      },
    },
  },

  wwp_valley_night_shrine: {
    id: 'wwp_valley_night_shrine',
    name: 'Frost-Veiled Shrine of Mother Night',
    title: 'Ancient Obsidian Cairn',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Starlight pools inside the obsidian basin. A quiet, immense voice echoes inside your skulls: “My daughter wanders the mountain without her heart, hidden from me by a faerie veil. Follow the northern trail into the Twilight Woods (Hex 3,5), find my pitch-black shrine, and bring me what was stolen—or return it to her if you dare.”',
        choices: [
          {
            label: 'Chart the Faerie Forest entrance (Hex 3,5) and bow respectfully',
            tag: 'Reveal Faerie Forest',
            tone: 'magic',
            effects: [
              { type: 'reveal_dungeon', dungeonId: 'wolf_princess_fae', logText: 'Mother Night’s starlight reveals the Twilight Faerie Forest (Hex 3,5)!' },
              { type: 'mark_prop_used' },
            ],
          },
          { label: 'Step back from the cold obsidian.' },
        ],
      },
    },
  },

  wwp_pilgrim_solace: {
    id: 'wwp_pilgrim_solace',
    name: 'Pilgrim Solace of Almasi',
    title: 'Wounded Keeper of the Rolling Altar',
    sprite: 'cleric',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Clinging to a silver censer, the wounded cleric whispers: “Boggles and Chaos-spawn ambushed our procession! Right beside me stands Almasi’s Rolling Altar—kindle its hooded lantern to drive Chaos back across Grandfather Mountain! Beyond the Hall of Masks wait Grandmother of Chaos, Craz’s pit fighters, and the Wolf Princess herself.”',
        choices: [
          {
            label: 'Receive Solace’s final Lawful blessing (+8 HP & secret door lore)',
            condition: { notFlag: 'wwp_solace_blessed' },
            tag: 'Blessing + Secrets',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'wwp_solace_blessed', value: true },
              { type: 'heal_party', amount: 8 },
              { type: 'reveal_secrets' },
              { type: 'log', text: 'Solace’s Lawful hymn mends wounds (+8 HP) and illuminates hidden doors on this level!', tone: 'magic' },
            ],
          },
          { label: 'We’ll kindle the altar and honor your vigil.' },
        ],
      },
    },
  },

  wwp_rolling_altar: {
    id: 'wwp_rolling_altar',
    name: 'Almasi’s Rolling Altar',
    title: 'Wheeled Sanctuary of Law',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A silver-shod altar mounted on iron wheels gleams beside the entry cavern. Its hooded divine lantern waits for a steady hand—rolling it forward and opening its shutters will flood the mountain corridors with Lawful radiance.',
        choices: [
          {
            label: 'Kindle the Lawful Lantern (-1 Chaos Index · Heal Party)',
            condition: { notFlag: 'wwp_law_altar_lit' },
            tag: 'Tilt Toward Law',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'wwp_law_altar_lit', value: true },
              {
                type: 'adjust_flag',
                key: 'wwp_chaos_index',
                delta: -1,
                min: -3,
                max: 3,
                logText: 'Almasi’s Rolling Altar blazes with silver light! The Chaos Index shifts toward Law (-1).',
              },
              { type: 'heal_party', amount: 12 },
              { type: 'mark_prop_used' },
            ],
          },
          {
            label: 'Smash the lantern to court the mountain’s Chaos (+1 Chaos Index · 250 GP silver salvage)',
            condition: { notFlag: 'wwp_law_altar_lit' },
            tag: 'Tilt Toward Chaos',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'wwp_law_altar_lit', value: true },
              {
                type: 'adjust_flag',
                key: 'wwp_chaos_index',
                delta: 1,
                min: -3,
                max: 3,
                logText: 'The shattered lantern hisses into purple smoke! The Chaos Index shifts toward Chaos (+1).',
              },
              { type: 'give_gold', amount: 250 },
              { type: 'mark_prop_used' },
            ],
          },
          { label: 'Leave the altar untouched for now.' },
        ],
      },
    },
  },

  wwp_wolf_princess_parley: {
    id: 'wwp_wolf_princess_parley',
    name: 'The Wolf Princess',
    title: 'Heartless Demigod of the Mountain',
    sprite: 'werewolf',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'Between flickering wolf-shadow and regal silver beauty crouches a trembling demigod. Her chest bears a hollow, frost-rimmed void where a heart should beat. “More worshippers? Or hunters sent by my mother? Speak fast—my teeth remember hunger better than words!”',
        choices: [
          {
            label: 'Present her Literal Heart from Fae Manor’s Vault!',
            condition: { hasItem: 'wwp_wolf_princess_heart' },
            tag: 'Restore Her Heart',
            tone: 'gold',
            effects: [
              { type: 'consume_item', itemId: 'wwp_wolf_princess_heart' },
              { type: 'set_flag', key: 'wwp_wolf_princess_restored', value: true },
              {
                type: 'adjust_flag',
                key: 'wwp_chaos_index',
                delta: -1,
                min: -3,
                max: 3,
                logText: 'Warmth floods back into the Wolf Princess! The Chaos Index shifts toward Law (-1).',
              },
              { type: 'give_item', itemId: 'wwp_wolf_silver_hair' },
              { type: 'give_item', itemId: 'wwp_chestplate_queens' },
              { type: 'pacify_speaker', xpBonus: 1350, label: 'HEART RESTORED!' },
              { type: 'mark_quest_complete', questId: 'quest_wwp_wolf_heart' },
              {
                type: 'log',
                text: 'You restored the Wolf Princess’s Literal Heart! She gifts you her Lock of Wolf-Silver Hair & the Chestplate of Queens +2!',
                tone: 'gold',
              },
            ],
            nextNodeId: 'restored',
          },
          {
            label: 'Draw steel and end her feral reign!',
            tag: 'Fight Boss',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          {
            label: '“Wait—we’ll recover your stolen Heart from Fae Manor first!”',
            nextNodeId: 'hint',
          },
        ],
      },
      restored: {
        id: 'restored',
        text: 'Color rushes into her cheeks as the silver void closes over a steady heartbeat. “I remember myself at last... Take this lock of my hair and my royal breastplate. Climb the chimney to the Summer Meadows—my hair will part the Flower Prince’s Thorn Wall, and tell him I live and have no wish for an endless winter!”',
        choices: [{ label: 'We will bring your words to the Flower Prince.' }],
      },
      hint: {
        id: 'hint',
        text: 'She snarls softly, lowering her fangs a fraction. “The Faerie Queen hid my heart behind her roof-garden vault in the Twilight Woods (Hex 3,5). Bring it back—and I will reward you as a queen, not a beast.”',
        choices: [{ label: 'We’ll return with your heart.' }],
      },
    },
  },

  wwp_jamboree_giant: {
    id: 'wwp_jamboree_giant',
    name: 'Krug of the Jamboree',
    title: 'Merry Frost Giant Sledder',
    sprite: 'ogre',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A booming laugh shakes pine needles from the ridge. A jovial frost giant waves a steaming jug of berry cider: “Tiny heroes! Welcome to the Jamboree! Don’t worry—we’re here to sled, not squash! Rest by our bonfire before you blow the Great Alpenhorn to the east or tackle that pesky Thorn Wall!”',
        choices: [
          {
            label: 'Rest safely at the Frost Giant Jamboree (Full Rest)',
            condition: { notFlag: 'wwp_giant_rested' },
            tag: 'Full Rest',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'wwp_giant_rested', value: true },
              { type: 'dungeon_safe_rest', factionName: 'Frost Giant Jamboree' },
            ],
          },
          { label: 'Happy sledding, Krug!' },
        ],
      },
    },
  },

  wwp_ghost_darcia: {
    id: 'wwp_ghost_darcia',
    name: 'Ghost of Darcia',
    title: 'Weeping Spirit of the Meadows',
    sprite: 'mindless_ghost',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A pale spirit drifts among frost-burned primroses. “The Flower Prince was only a humble mountain primrose until the Faerie Queen poured a drop of divinity onto his roots for a laugh. Now he grows his rosebush to blot out the sun in heartbreak over the Wolf Princess. If she is whole again, speak her name to him—he may fold his thorns without bloodshed!”',
        choices: [{ label: 'We’ll remember your words, Darcia.' }],
      },
    },
  },

  wwp_peak_alpenhorn: {
    id: 'wwp_peak_alpenhorn',
    name: 'Great Alpenhorn of the Peak',
    title: 'Resonant Brass-and-Pine Horn',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Perched at the rim of the High Summer Meadows, the twenty-foot Alpenhorn faces straight out over Brun Basin. A single clean blast would shatter Chaos resonance for leagues and clear the fog from Priestess Brendra’s mind.',
        choices: [
          {
            label: 'Sound the Great Alpenhorn! (-1 Chaos Index · Cure Brendra)',
            condition: { notFlag: 'wwp_alpenhorn_blown' },
            tag: 'Sound Horn of Law',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'wwp_alpenhorn_blown', value: true },
              { type: 'set_flag', key: 'wwp_brendra_cured', value: true },
              {
                type: 'adjust_flag',
                key: 'wwp_chaos_index',
                delta: -1,
                min: -3,
                max: 3,
                logText: 'A golden note rolls down Grandfather Mountain! Chaos recoils (-1 Chaos Index) and Priestess Brendra’s mind clears!',
              },
              { type: 'mark_quest_complete', questId: 'quest_wwp_lanterns_of_law' },
              { type: 'mark_prop_used' },
            ],
          },
          { label: 'Step back from the cliff edge.' },
        ],
      },
    },
  },

  wwp_thorn_wall: {
    id: 'wwp_thorn_wall',
    name: 'The Living Thorn Wall',
    title: 'Iron-Hard Crimson Briar Rampart',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Interlocking crimson briars as thick as wagon axles seal the archway into the Flower Prince’s Cradle. Ordinary steel rebounds uselessly from the living thorns.',
        choices: [
          {
            label: 'Hold aloft the Lock of Wolf-Silver Hair (Part Thorns Safely)',
            condition: { hasItem: 'wwp_wolf_silver_hair' },
            tag: 'Part Thorns',
            tone: 'gold',
            effects: [
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              {
                type: 'log',
                text: 'Recognizing the Wolf Princess’s silver hair, the crimson briars bow open into a clear archway!',
                tone: 'gold',
              },
            ],
          },
          {
            label: 'Unleash the Vial of Demon Black Flame (Burn Thorns · +1 Chaos)',
            condition: { hasItem: 'wwp_demon_black_flame' },
            tag: 'Burn Through (+Chaos)',
            tone: 'magic',
            effects: [
              { type: 'consume_item', itemId: 'wwp_demon_black_flame' },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              {
                type: 'adjust_flag',
                key: 'wwp_chaos_index',
                delta: 1,
                min: -3,
                max: 3,
                logText: 'Cold black flame incinerates the Thorn Wall in seconds! (+1 Chaos Index)',
              },
            ],
          },
          {
            label: 'Hack and burn through by brute force (8 dmg to every hero)',
            tag: 'Force Passage (-8 HP)',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 8, source: 'Living Thorn Wall' },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              {
                type: 'log',
                text: 'Bleeding from a dozen briar slashes, your party hacks a narrow breach through the Thorn Wall!',
                tone: 'warn',
              },
            ],
          },
          { label: 'Step back and find a way to part the thorns.' },
        ],
      },
    },
  },

  wwp_flower_prince_parley: {
    id: 'wwp_flower_prince_parley',
    name: 'The Flower Prince',
    title: 'Lovesick Lord of the Colossal Rosebush',
    sprite: 'vampire_rose',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'A towering figure woven from velvet crimson petals and weeping vines kneels beneath the sun-blotting canopy. “Why climb so high, little mortals? Until my beloved Wolf Princess is free of her madness, no sun shall touch this cruel valley again!”',
        choices: [
          {
            label: 'Show the Lock of Wolf-Silver Hair—tell him her Heart is restored!',
            condition: { flag: 'wwp_wolf_princess_restored' },
            tag: 'Peaceful Resolution',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'wwp_winter_ended_peaceful', value: true },
              { type: 'pacify_speaker', markBossDefeated: true, xpBonus: 2100, label: 'SPRING RETURNS!' },
              { type: 'mark_quest_complete', questId: 'quest_wwp_flower_prince' },
              {
                type: 'log',
                text: 'Overjoyed that the Wolf Princess is whole, the Flower Prince folds back his colossal rosebush—warm sunlight floods Brun Basin once more!',
                tone: 'gold',
              },
            ],
            nextNodeId: 'peaceful',
          },
          {
            label: 'Draw blades and torches—cut down the Rosebush Lord!',
            tag: 'Fight Boss',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          { label: 'Hold your stance for a moment.' },
        ],
      },
      peaceful: {
        id: 'peaceful',
        text: 'Golden sunlight pours through parting crimson leaves as snow begins to melt across the distant basin. “Then winter has no more purpose. Return to Oakhaven in peace—tell your farmers the spring is theirs again.”',
        choices: [{ label: 'Farewell, Flower Prince.' }],
      },
    },
  },

  // -------------------------------------------------------------------------
  // SITE B DUNGEON NPCS, OBSTACLES & BOSS PARLEYS
  // -------------------------------------------------------------------------
  wwp_baker_glenneth: {
    id: 'wwp_baker_glenneth',
    name: 'Glenneth the Faerie Baker',
    title: 'Hostess of the Cookie Glade',
    sprite: 'elf',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Beneath glowing pink toadstools, a cheerful faerie waves a silver tray of warm sugar cookies smelling of nutmeg and spring honey. “Weary travellers! Fresh from the oven—just one bite will melt the frost right out of your boots!”',
        choices: [
          {
            label: 'Eat a warm faerie cookie (Suspiciously delicious...)',
            tag: 'Temptation',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 5, source: 'Faerie Sleep-Sugar Trap' },
              { type: 'teleport_party', targetDepth: 1, targetX: 13, targetY: 6 },
              {
                type: 'log',
                text: 'Drowsiness hits instantly! You wake soaked inside the submerged Very Merry House—right beside the Invisible Carpenter!',
                tone: 'warn',
              },
            ],
          },
          {
            label: 'Politely refuse faerie food (Old Milo warned us!)',
            tag: 'Refuse',
            tone: 'gold',
            nextNodeId: 'refused',
          },
        ],
      },
      refused: {
        id: 'refused',
        text: 'Glenneth pouts dramatically. “Spoilsports! Fine—if you’re looking for that sneaky thief Tony, the Carpenter already locked him in the Very Merry House to the southwest. Don’t say I never offered hospitality!”',
        choices: [{ label: 'We’ll keep our own rations, thanks.' }],
      },
    },
  },

  wwp_thief_tony: {
    id: 'wwp_thief_tony',
    name: 'Tony the Nimble',
    title: 'Rescued Thief in the Very Merry House',
    sprite: 'thief',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A wiry burglar with half a wooden chair-leg splinted to his boot grins with relief. “Thank the dice! That invisible Carpenter nearly turned me into an end-table! Listen—you’re headed into Fae Manor, right? Take my forged invitation—the troll bouncer at the front door can’t read! And when you reach the Roof Garden, search the SOUTH wall of the Treasure Vault if you want to sneak past the Hydra’s gate!”',
        choices: [
          {
            label: 'Take Tony’s Forged Invitation & 180 GP stash',
            condition: { notFlag: 'wwp_tony_rescued' },
            tag: 'Rescue Tony',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'wwp_tony_rescued', value: true },
              { type: 'give_item', itemId: 'wwp_forged_invitation' },
              { type: 'give_gold', amount: 180 },
              { type: 'remove_dungeon_npc' },
              {
                type: 'log',
                text: 'Tony slips you a Forged Fae Manor Invitation and 180 GP before swimming for freedom!',
                tone: 'gold',
              },
            ],
          },
          { label: 'Good luck getting back to Oakhaven, Tony!' },
        ],
      },
    },
  },

  wwp_mother_night_shrine: {
    id: 'wwp_mother_night_shrine',
    name: 'Mother Night’s Pitch-Black Shrine',
    title: 'Altar of the Sovereign of Stars',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Darkness deeper than any cellar gathers inside this starlit ring of pines. Mother Night’s cool whisper coils around your ears: “The Faerie Queen hid my daughter beneath a veil of mist. Bring me my daughter’s stolen Heart, and I will claim her back into the night—and shower you in midnight gold and fire.”',
        choices: [
          {
            label: 'Offer the Wolf Princess’s Literal Heart to Mother Night (Dark Ending · +1 Chaos)',
            condition: { hasItem: 'wwp_wolf_princess_heart' },
            tag: 'Dark Bargain',
            tone: 'danger',
            effects: [
              { type: 'consume_item', itemId: 'wwp_wolf_princess_heart' },
              { type: 'set_flag', key: 'wwp_ending_mother_night', value: true },
              {
                type: 'adjust_flag',
                key: 'wwp_chaos_index',
                delta: 1,
                min: -3,
                max: 3,
                logText: 'Mother Night claims the Wolf Princess’s Heart! Shadow washes across the woods (+1 Chaos Index).',
              },
              { type: 'give_gold', amount: 1200 },
              { type: 'give_item', itemId: 'wwp_wolf_silver_hair' },
              { type: 'mark_quest_complete', questId: 'quest_wwp_wolf_heart' },
              { type: 'mark_prop_used' },
              {
                type: 'log',
                text: 'Mother Night rewards your dark pact with 1,200 GP and a strand of Wolf-Silver Hair to part the Thorn Wall!',
                tone: 'magic',
              },
            ],
          },
          { label: 'Keep our own counsel and step back into the twilight.' },
        ],
      },
    },
  },

  wwp_troll_bouncer_parley: {
    id: 'wwp_troll_bouncer_parley',
    name: 'Bramble-Jaw the Faerie Troll',
    title: 'Illiterate Fae Manor Bouncer',
    sprite: 'troll',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'A towering mossy troll in a ridiculously tiny pastel waistcoat blocks the foyer, squinting down his bulbous nose. “HALT! Private party! Queen’s orders! Show your fancy paper invitation or I’ll bounce you clear back to the woods!”',
        choices: [
          {
            label: 'Flash Tony’s Forged Fae Manor Invitation',
            condition: { hasItem: 'wwp_forged_invitation' },
            tag: 'Bluff Bouncer',
            tone: 'gold',
            effects: [
              { type: 'pacify_speaker', xpBonus: 450, label: 'VIP ACCESS!' },
              {
                type: 'log',
                text: 'Bramble-Jaw holds Tony’s invitation upside-down, nods sagely, and steps aside (+450 XP)!',
                tone: 'gold',
              },
            ],
            nextNodeId: 'bluffed',
          },
          {
            label: 'Wave a spare supply receipt & slip him 50 GP (CHA 12+)',
            condition: { minLeaderCha: 12, minGold: 50 },
            tag: 'Bribe & Bluff (50 GP)',
            tone: 'gold',
            effects: [
              { type: 'spend_gold', amount: 50 },
              { type: 'pacify_speaker', xpBonus: 350, label: 'BOUNCER BLUFFED!' },
              {
                type: 'log',
                text: 'Convinced your laundry receipt is a royal seal, Bramble-Jaw pockets 50 GP and lets you pass!',
                tone: 'gold',
              },
            ],
            nextNodeId: 'bluffed',
          },
          {
            label: 'Fight your way past the Faerie Troll!',
            tag: 'Fight Boss',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
        ],
      },
      bluffed: {
        id: 'bluffed',
        text: '“Ooh, very curly letters! Right this way, esteemed guests—mind Butler Chalmers in the pantry, he’s in a mood today!”',
        choices: [{ label: 'Thank you kindly, good troll.' }],
      },
    },
  },

  wwp_demon_black_flame: {
    id: 'wwp_demon_black_flame',
    name: 'Shrine of the Black Flame',
    title: 'Demon Lord’s Brazier in the Fake Outside',
    sprite: 'prop_shrine',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'Beneath a painted sky dome sits an iron brazier licking with sootless black fire. A crackling pact-voice offers a vial of Black Flame—hot enough to incinerate the Flower Prince’s Thorn Wall—in exchange for tipping the valley toward Chaos.',
        choices: [
          {
            label: 'Bottle the Demon Black Flame (+2 Chaos Index)',
            condition: { notFlag: 'wwp_demon_flame_taken' },
            tag: 'Take Black Flame (+Chaos)',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'wwp_demon_flame_taken', value: true },
              { type: 'give_item', itemId: 'wwp_demon_black_flame' },
              {
                type: 'adjust_flag',
                key: 'wwp_chaos_index',
                delta: 2,
                min: -3,
                max: 3,
                logText: 'You bottle the Demon Lord’s Black Flame! Chaos surges across the valley (+2 Chaos Index).',
              },
              { type: 'mark_prop_used' },
            ],
          },
          { label: 'Refuse the Demon Lord’s gift.' },
        ],
      },
    },
  },

  wwp_faerie_queen_parley: {
    id: 'wwp_faerie_queen_parley',
    name: 'The Faerie Queen',
    title: 'Sovereign of the Pleasure Dome',
    sprite: 'witch_sister',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'Lounging on rose-silk cushions beneath swirling starlight, the Faerie Queen claps her hands in delight. “Mortals on my roof! How deliciously rude! Come to steal back my little Wolf Princess’s heart—or to ruin my splendid winter play?”',
        choices: [
          {
            label: 'Strike a whimsical faerie wager—trade 300 GP for her Vault key & truce (+1 Chaos)',
            condition: { minGold: 300 },
            tag: 'Faerie Wager (300 GP)',
            tone: 'magic',
            effects: [
              { type: 'spend_gold', amount: 300 },
              {
                type: 'adjust_flag',
                key: 'wwp_chaos_index',
                delta: 1,
                min: -3,
                max: 3,
                logText: 'The Faerie Queen laughs and unlocks her Treasure Vault (+1 Chaos Index)!',
              },
              { type: 'open_floor_gates' },
              { type: 'pacify_speaker', xpBonus: 1100, label: 'WAGER STRUCK!' },
            ],
            nextNodeId: 'wagered',
          },
          {
            label: 'Draw steel—overthrow the Faerie Queen and banish the eternal twilight!',
            tag: 'Fight Apex Boss',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          { label: 'Step back and weigh our odds.' },
        ],
      },
      wagered: {
        id: 'wagered',
        text: '“Ha! Mortal gold always jingles so quaintly! I’ve raised the Vault portcullis to the east—take the Wolf Princess’s Heart and see what chaos unfolds next!”',
        choices: [{ label: 'To the Treasure Vault!' }],
      },
    },
  },
};

// ============================================================================
// 4. PER-FLOOR WANDERING PATROL TABLES (6 Blueprints)
// ============================================================================
export const WOLF_PRINCESS_WANDERING_TABLES: Record<string, WanderingGroupEntry[]> = {
  wwp_frozen_valley_f1: [
    { label: '3 Frost-Timber Wolves', members: [{ kind: 'wolf', count: 3 }] },
    { label: '2 Kormish Reaver Cultists', members: [{ kind: 'berserker', count: 2 }] },
    { label: '2 Lake Brun Entropy Zombies', members: [{ kind: 'zombie', count: 2 }] },
    { label: '1 True-Wolf Pack Scout (Werewolf)', members: [{ kind: 'werewolf', count: 1 }] },
  ],
  wwp_grandfather_mtn_f2: [
    { label: '3 Mountain Boggles (Ghouls)', members: [{ kind: 'ghoul', count: 3 }] },
    { label: '2 Ascendant Circle Brawlers', members: [{ kind: 'berserker', count: 2 }] },
    { label: '2 Hall-of-the-Dead Shades', members: [{ kind: 'shadow', count: 2 }] },
    { label: '1 Painted Living Statue', members: [{ kind: 'living_statue', count: 1 }] },
  ],
  wwp_summer_meadows_f3: [
    { label: '3 Giant Meadow Bees', members: [{ kind: 'killer_bee', count: 3 }] },
    { label: '2 Bloom-Beast Vampire Roses', members: [{ kind: 'vampire_rose', count: 2 }] },
    { label: '2 Briar Archer Bushes', members: [{ kind: 'archer_bush', count: 2 }] },
    { label: '1 Rime Troll Straggler', members: [{ kind: 'troll', count: 1 }] },
  ],
  wwp_fae_forest_f1: [
    { label: '2 Twilight Devil Birds (Harpies)', members: [{ kind: 'harpy', count: 2 }] },
    { label: '2 Night-Shrine Shadows', members: [{ kind: 'shadow', count: 2 }] },
    { label: '2 Giant Twilight Spiders', members: [{ kind: 'giant_spider', count: 2 }] },
    { label: '1 Wandering Faerie Troll', members: [{ kind: 'troll', count: 1 }] },
  ],
  wwp_fae_manor_f2: [
    { label: '2 Fae Reveller Doppelgangers', members: [{ kind: 'doppelganger', count: 2 }] },
    { label: '2 Charmed Manor Hounds', members: [{ kind: 'wolf', count: 2 }] },
    { label: '2 Pastel Living Statues', members: [{ kind: 'living_statue', count: 2 }] },
    { label: '1 Manor Gargoyle', members: [{ kind: 'gargoyle', count: 1 }] },
  ],
  wwp_fae_roof_f3: [
    { label: '2 Hedgerow Vampire Roses', members: [{ kind: 'vampire_rose', count: 2 }] },
    { label: '2 Twilight Harpies', members: [{ kind: 'harpy', count: 2 }] },
    { label: '2 Roof-Pool Living Statues', members: [{ kind: 'living_statue', count: 2 }] },
    { label: '2 Hydra Brood Cobras', members: [{ kind: 'spitting_cobra', count: 2 }] },
  ],
};
