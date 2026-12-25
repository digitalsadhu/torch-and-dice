import { NpcDefinition } from '../../engine/types';
import { CLASSIC_6_NPCS } from './modules/classicNpcs';
import { WOLF_PRINCESS_NPCS } from './modules/wolfPrincessData';
import { BARROWMAZE_NPCS } from './modules/barrowmazeData';

/**
 * Declarative OSR NPC & Dialogue Registry.
 * Keep every node short & punchy (2–3 sentences, tabletop DM cadence) so talking feels
 * brisk, atmospheric, and mechanically rewarding.
 */
export const NPCS: Record<string, NpcDefinition> = {
  // =========================================================================
  // OAKHAVEN — THE RUSTY TORCH (TAVERN — MULTIPLE NPCS)
  // =========================================================================

  bramwell_innkeeper: {
    id: 'bramwell_innkeeper',
    name: 'Bramwell',
    title: 'Innkeeper of The Rusty Torch',
    sprite: 'dwarf',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'tavern',
    questIds: ['quest_oakhaven_cellar', 'quest_moonleaf_creek'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_oakhaven_cellar', status: 'completed' } }, nodeId: 'cellar_turnin' },
      { condition: { questStatus: { questId: 'quest_moonleaf_creek', status: 'completed' } }, nodeId: 'moonleaf_turnin' },
      { condition: { questStatus: { questId: 'quest_oakhaven_cellar', status: 'available' } }, nodeId: 'cellar_offer' },
      { condition: { questStatus: { questId: 'quest_moonleaf_creek', status: 'available' } }, nodeId: 'moonleaf_offer' },
      { condition: { bossDefeated: 'forgotten_underkeep' }, nodeId: 'underkeep_hero' },
      { condition: { timeOfDay: ['night', 'dusk'] }, nodeId: 'night_root' },
    ],
    nodes: {
      moonleaf_offer: {
        id: 'moonleaf_offer',
        text: '“Thanks again for saving my wine casks! One more quiet favor before you march deep into the Borderlands: spring fever’s hitting the cottages. Step 1 hex northwest on the Overworld map to **Moonleaf Creek Glade** and bring back a bundle of Wild Moonleaf—I’ll pay 75 GP and two Potions of Healing!”',
        choices: [
          {
            label: 'We’ll gather the Wild Moonleaf from the creek glade.',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_moonleaf_creek' }],
            nextNodeId: 'moonleaf_accepted',
          },
          {
            label: 'What else is happening around Oakhaven?',
            nextNodeId: 'root',
          },
          {
            label: 'Maybe later, Bramwell.',
          },
        ],
      },
      moonleaf_accepted: {
        id: 'moonleaf_accepted',
        text: '“Head out the town gate onto the Overworld Atlas and march just one hex northwest to Moonleaf Creek Glade. Good practice for managing trail rations and daylight!”',
        choices: [{ label: 'We’ll be back before sundown.' }],
      },
      moonleaf_turnin: {
        id: 'moonleaf_turnin',
        text: 'Bramwell inhales the cool silver scent of the leaves and beams. “Fresh Moonleaf—this’ll steep enough fever-tea for every cottage on the lane! Take these 75 GP and two Potions of Healing for the road ahead.”',
        choices: [
          {
            label: 'Hand over the Wild Moonleaf (75 GP + 2 Potions of Healing)',
            tag: 'Turn In',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_moonleaf_creek' }],
            nextNodeId: 'root',
          },
        ],
      },
      cellar_offer: {
        id: 'cellar_offer',
        text: '“Ale’s thin, hearth’s hot, and I’ve got a furry nightmare gnawing through my wine casks! Giant rats—and a crowned brute called Griswold the Rat-King—have overrun the cellar right under The Rusty Torch. Clear ’em out and I’ll pay 120 GP out of the taproom strongbox!”',
        choices: [
          {
            label: 'We’ll clear out your cellar and slay the Rat-King!',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_oakhaven_cellar' }],
            nextNodeId: 'cellar_accepted',
          },
          {
            label: 'Tell me the news around Oakhaven first.',
            nextNodeId: 'root',
          },
          {
            label: 'Maybe later, Bramwell.',
          },
        ],
      },
      cellar_accepted: {
        id: 'cellar_accepted',
        text: '“Bless your steel! The wine cellar trapdoor sits right over there in the taproom floor beside the bar—drop straight down, watch the oil casks, and bring me Griswold’s tail!”',
        choices: [
          { label: 'Any other rumors in town?', nextNodeId: 'local_news' },
          { label: 'We’re on it.' },
        ],
      },
      cellar_turnin: {
        id: 'cellar_turnin',
        text: 'Bramwell slaps the oak bar and lets out a booming laugh. “Griswold the Rat-King is done for! My vintage casks are saved! Here’s your 120 GP—and you’ll always have a warm fire at The Rusty Torch!”',
        choices: [
          {
            label: 'Collect the 120 GP cellar bounty.',
            tag: 'Turn In',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_oakhaven_cellar' }],
            nextNodeId: 'root',
          },
        ],
      },
      root: {
        id: 'root',
        text: '“Ale’s thin, hearth’s hot, and the crypt stairs haven’t swallowed anyone since Tuesday. Need a bunk, fresh blades, or word from the Borderlands?”',
        choices: [
          {
            label: 'What’s the latest trouble around Oakhaven?',
            nextNodeId: 'local_news',
          },
          {
            label: 'Buy a round for the room — any dungeon tips?',
            tag: '5 GP',
            tone: 'gold',
            condition: { minGold: 5, notFlag: 'bramwell_tip_bought' },
            effects: [
              { type: 'spend_gold', amount: 5 },
              { type: 'set_flag', key: 'bramwell_tip_bought', value: true },
              { type: 'log', text: 'Bramwell pours a round and whispers an Underkeep tip.', tone: 'gold' },
            ],
            nextNodeId: 'bought_round',
          },
          {
            label: 'Just warming our boots. See you around.',
          },
        ],
      },
      night_root: {
        id: 'night_root',
        text: '“Keep the shutters bolted after sundown, friend. Road raiders and barrow-hounds get bold in the dark — best sleep till dawn before marching out.”',
        choices: [
          {
            label: 'What’s stirring in the dungeons lately?',
            nextNodeId: 'local_news',
          },
          {
            label: 'Buy a round for the hearth — any delve advice?',
            tag: '5 GP',
            tone: 'gold',
            condition: { minGold: 5, notFlag: 'bramwell_tip_bought' },
            effects: [
              { type: 'spend_gold', amount: 5 },
              { type: 'set_flag', key: 'bramwell_tip_bought', value: true },
            ],
            nextNodeId: 'bought_round',
          },
          {
            label: 'Good advice. We’ll turn in soon.',
          },
        ],
      },
      underkeep_hero: {
        id: 'underkeep_hero',
        text: '“Well now — the slayers of Malakor! Half the Borderlands is singing your names. First mug’s on the house tonight, heroes.”',
        choices: [
          {
            label: 'Raise a mug to the fallen and the living.',
            nextNodeId: 'toast',
          },
          {
            label: 'Thanks, Bramwell.',
          },
        ],
      },
      toast: {
        id: 'toast',
        text: 'Bramwell clanks a battered pewter tankard against yours. “To torches that don’t sputter, and ropes that don’t fray!”',
        choices: [{ label: 'Cheers.' }],
      },
      local_news: {
        id: 'local_news',
        text: '“Alderman Vance is fretting over Ravine goblins, and Guildmaster Aldric’s been hiring delvers for the Forgotten Underkeep. Talk to ’em right here by the fire—and don’t ignore Sly Tamsin in the corner if you’ve got coin.”',
        choices: [
          { label: 'Good to know. Back to the room.', nextNodeId: 'root' },
          { label: 'Thanks, Bramwell.' },
        ],
      },
      bought_round: {
        id: 'bought_round',
        text: 'Bramwell leans low over the bar. “Two things keep delvers breathing: Bank your heavy gold before delving so you aren’t slowed down, and remember—goblins in the Underkeep hate the tomb-dead even more than they hate you. Use that!”',
        choices: [{ label: 'Worth every coin. Thanks!' }],
      },
    },
  },

  alderman_vance: {
    id: 'alderman_vance',
    name: 'Alderman Vance',
    title: 'Village Reeve',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'tavern',
    questIds: ['quest_clear_ravine'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_clear_ravine', status: 'completed' } }, nodeId: 'turnin' },
      { condition: { questStatus: { questId: 'quest_clear_ravine', status: 'claimed' } }, nodeId: 'done' },
      { condition: { questStatus: { questId: 'quest_clear_ravine', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“Another band of adventurers? Good. Goblin raiders from the Ravine of Chaos hit two supply carts this week. Cull five of the little wretches and Oakhaven will pay 160 GP plus an Elven Bow +1.”',
        choices: [
          {
            label: 'We’ll clear out the Ravine raiders.',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_clear_ravine' }],
            nextNodeId: 'accepted',
          },
          {
            label: 'Give us 25 GP up front for torches and oil—we’ll take the job.',
            tag: 'CHA 13+',
            tone: 'magic',
            condition: { minLeaderCha: 13, notFlag: 'vance_advance_paid' },
            effects: [
              { type: 'accept_quest', questId: 'quest_clear_ravine' },
              { type: 'give_gold', amount: 25 },
              { type: 'set_flag', key: 'vance_advance_paid', value: true },
              { type: 'log', text: 'Alderman Vance grumbles and fronts you 25 GP for supplies!', tone: 'gold' },
            ],
            nextNodeId: 'advance_ok',
          },
          {
            label: 'Not right now, Alderman.',
          },
        ],
      },
      accepted: {
        id: 'accepted',
        text: '“Fine words. Check the World Map to march on the Ravine of Chaos. Watch for archers along the ledges.”',
        choices: [{ label: 'We’re on it.' }],
      },
      advance_ok: {
        id: 'advance_ok',
        text: 'Vance eyes your leader, then reluctantly counts out twenty-five crowns. “Drive a hard bargain, don’t you? Bring back goblin ears—not excuses.”',
        choices: [{ label: 'Pleasure doing business.' }],
      },
      active: {
        id: 'active',
        text: '“Still seeing goblin tracks along the north road. Thin out five raiders in the Ravine of Chaos and report back here.”',
        choices: [{ label: 'We’ll finish the job.' }],
      },
      turnin: {
        id: 'turnin',
        text: '“By the Dawn—the road’s been quiet all morning! Here’s your 160 GP and the Elven Bow from the village armory. Well earned!”',
        choices: [
          {
            label: 'Claim Reward (160 GP + Elven Bow +1)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_clear_ravine' }],
            nextNodeId: 'done',
          },
        ],
      },
      done: {
        id: 'done',
        text: '“Caravans are rolling into Oakhaven safely again thanks to your blades. Keep an eye on the Underkeep if you want real glory.”',
        choices: [{ label: 'Stay safe, Alderman.' }],
      },
    },
  },

  guildmaster_aldric: {
    id: 'guildmaster_aldric',
    name: 'Guildmaster Aldric',
    title: 'Explorer’s Charter',
    sprite: 'magic-user',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'tavern',
    questIds: ['quest_forgotten_underkeep'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_forgotten_underkeep', status: 'completed' } }, nodeId: 'turnin' },
      { condition: { questStatus: { questId: 'quest_forgotten_underkeep', status: 'claimed' } }, nodeId: 'done' },
      { condition: { questStatus: { questId: 'quest_forgotten_underkeep', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“Four strata lie beneath the old ridge—Abandoned Mines, Goblin Warrens, a Drowned Temple, and Malakor’s Crypt. Destroy the Lich-Lord on Level 4 and the Charter pays 800 GP and the blade Dawnbreaker +2.”',
        choices: [
          {
            label: 'Sign us onto the Underkeep Charter.',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_forgotten_underkeep' }],
            nextNodeId: 'briefing',
          },
          {
            label: 'What should we know before descending?',
            nextNodeId: 'briefing',
          },
          {
            label: 'Study Detect Magic from your Charter notes (60 GP inks)',
            tag: 'Learn Lv 1 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'detect-magic', minGold: 60 },
            effects: [
              { type: 'spend_gold', amount: 60 },
              { type: 'teach_spell', spellId: 'detect-magic' },
            ],
            nextNodeId: 'taught_spell',
          },
          {
            label: 'Study Floating Disc from your Charter notes (60 GP inks)',
            tag: 'Learn Lv 1 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'floating-disc', minGold: 60 },
            effects: [
              { type: 'spend_gold', amount: 60 },
              { type: 'teach_spell', spellId: 'floating-disc' },
            ],
            nextNodeId: 'taught_spell',
          },
          {
            label: 'We’ll prepare first.',
          },
        ],
      },
      taught_spell: {
        id: 'taught_spell',
        text: 'Aldric unrolls a crisp parchment sheet and guides your mage’s quill through the final sigil. “Well inscribed! Never stop hunting scrolls, enemy grimoires, and dungeon libraries—that is how true wizards grow mighty.”',
        choices: [{ label: 'Thank you, Guildmaster.' }],
      },
      briefing: {
        id: 'briefing',
        text: '“Don’t fight everything blindly. Level 1 hides a shortcut winch—and one of our scouts, Bren, never came back up. On Level 4, ordinary iron barely scratches Malakor; bring Silvered or Magic steel!”',
        choices: [
          {
            label: 'Accept the Underkeep Charter now.',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_forgotten_underkeep', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_forgotten_underkeep' }],
            nextNodeId: 'active',
          },
          {
            label: 'Good intelligence. Thank you, Guildmaster.',
          },
        ],
      },
      active: {
        id: 'active',
        text: '“Take it one floor at a time. Unlock the portcullis shortcuts, parley with the Warrens goblins if they’ll talk, and don’t face Malakor without Silver or enchanted blades.”',
        choices: [
          {
            label: 'Repeat your briefing on the four floors.',
            nextNodeId: 'briefing',
          },
          {
            label: 'Study Detect Magic from your Charter notes (60 GP inks)',
            tag: 'Learn Lv 1 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'detect-magic', minGold: 60 },
            effects: [
              { type: 'spend_gold', amount: 60 },
              { type: 'teach_spell', spellId: 'detect-magic' },
            ],
            nextNodeId: 'taught_spell',
          },
          {
            label: 'Study Floating Disc from your Charter notes (60 GP inks)',
            tag: 'Learn Lv 1 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'floating-disc', minGold: 60 },
            effects: [
              { type: 'spend_gold', amount: 60 },
              { type: 'teach_spell', spellId: 'floating-disc' },
            ],
            nextNodeId: 'taught_spell',
          },
          {
            label: 'We’ll conquer it.',
          },
        ],
      },
      turnin: {
        id: 'turnin',
        text: 'Aldric rises, eyes shining. “Malakor’s crown broken at last! The Charter honors its oath—800 GP, renown across the Borderlands, and Dawnbreaker +2!”',
        choices: [
          {
            label: 'Claim Reward (800 GP + Dawnbreaker +2)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_forgotten_underkeep' }],
            nextNodeId: 'done',
          },
        ],
      },
      done: {
        id: 'done',
        text: '“Your names are inked in gold in the Explorer’s Ledger. Whenever new frontiers open beyond these Borderlands, you’ll be the first I call.”',
        choices: [{ label: 'Until the next expedition.' }],
      },
    },
  },

  sly_tamsin: {
    id: 'sly_tamsin',
    name: 'Sly Tamsin',
    title: 'Corner-Table Informant',
    sprite: 'thief',
    attitude: 'Wary',
    townId: 'oakhaven',
    buildingId: 'tavern',
    questIds: ['quest_toll_strongbox'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_toll_strongbox', status: 'completed' } }, nodeId: 'strongbox_turnin' },
      { condition: { questStatus: { questId: 'quest_toll_strongbox', status: 'available' } }, nodeId: 'strongbox_offer' },
      { condition: { flag: 'tamsin_secrets_bought' }, nodeId: 'after_deal' },
    ],
    nodes: {
      strongbox_offer: {
        id: 'strongbox_offer',
        text: 'Sly Tamsin leans forward, flicking a tarnished key. “Easy coin if you’ve got quick feet: Red-Cap Merek’s jumpy highwaymen hid a **Wax-Sealed Strongbox** inside **Hollow Oak Hideout**, just 1 hex east along the road. Talk ’em down or crack their skulls and bring me that box—110 GP and a **Scroll of Sleep** are yours.”',
        choices: [
          {
            label: 'Mark Hollow Oak Hideout on our map—we’ll get the strongbox.',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_toll_strongbox' }],
            nextNodeId: 'strongbox_accepted',
          },
          {
            label: 'Got any dungeon tips instead?',
            nextNodeId: 'root',
          },
          {
            label: 'Not interested right now.',
          },
        ],
      },
      strongbox_accepted: {
        id: 'strongbox_accepted',
        text: '“Marked it on your atlas—one hex east of Oakhaven. Remember: bandits are greedy and hungry, not suicidal. If they turn wary, you can parley or bribe before drawing steel!”',
        choices: [{ label: 'Good to know.' }],
      },
      strongbox_turnin: {
        id: 'strongbox_turnin',
        text: 'Tamsin weighs the wax-sealed box and flashes a rare grin. “Not a scratch on the seal! Here’s your 110 GP—and a **Scroll of Sleep** I lifted off a drunken hedge-wizard. Guard it well.”',
        choices: [
          {
            label: 'Hand over the Strongbox (110 GP + Scroll of Sleep)',
            tag: 'Turn In',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_toll_strongbox' }],
            nextNodeId: 'root',
          },
        ],
      },
      root: {
        id: 'root',
        text: 'A hooded woman flips a copper coin across her knuckles. “You look like folks who open doors without listening first. Want to buy a map-scratch of the Underkeep’s hidden walls?”',
        choices: [
          {
            label: 'Flash a guild sign in Thieves’ Cant. “Share with kin.”',
            tag: 'Thief',
            tone: 'magic',
            condition: { hasClass: 'thief' },
            effects: [
              { type: 'set_flag', key: 'tamsin_secrets_bought', value: true },
              { type: 'log', text: 'Sly Tamsin grins at your Thieves’ Cant and shares her secret-door notes free!', tone: 'magic' },
            ],
            nextNodeId: 'secret_intel',
          },
          {
            label: 'Here’s 15 GP. Spill everything.',
            tag: '15 GP',
            tone: 'gold',
            condition: { minGold: 15 },
            effects: [
              { type: 'spend_gold', amount: 15 },
              { type: 'set_flag', key: 'tamsin_secrets_bought', value: true },
              { type: 'log', text: 'Paid Sly Tamsin 15 GP for Underkeep secret-door intelligence.', tone: 'gold' },
            ],
            nextNodeId: 'secret_intel',
          },
          {
            label: 'Keep your riddles.',
          },
        ],
      },
      secret_intel: {
        id: 'secret_intel',
        text: '“Smart move. Check the south wall of the west barracks on Underkeep Floor 2—there’s a smuggler’s drift bypassing the whole corridor. And on Floor 4, search the east crypt masonry for a hidden reliquary!”',
        choices: [
          {
            label: 'Anything else about the goblins down there?',
            nextNodeId: 'goblin_tip',
          },
          {
            label: 'Appreciate the intel.',
          },
        ],
      },
      goblin_tip: {
        id: 'goblin_tip',
        text: '“Boss Skrag runs Level 2. He’s terrified of the tomb-dead breaking through his eastern wall—wave rations or coin, and he’ll gladly let you walk through or even raid the skeletons for you.”',
        choices: [{ label: 'Very useful. See you around.' }],
      },
      after_deal: {
        id: 'after_deal',
        text: '“Remember what I told you: south wall of the Floor 2 west barracks, east masonry on Floor 4, and don’t kill Boss Skrag before hearing him out.”',
        choices: [{ label: 'Got it, Tamsin.' }],
      },
    },
  },

  captain_garrik: {
    id: 'captain_garrik',
    name: 'Captain Garrik',
    title: 'Militia Watch',
    sprite: 'fighter',
    attitude: 'Neutral',
    townId: 'oakhaven',
    buildingId: 'watch',
    fallbackBuildingId: 'tavern',
    questIds: ['quest_slay_vex'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_slay_vex', status: 'completed' } }, nodeId: 'turnin' },
      { condition: { questStatus: { questId: 'quest_slay_vex', status: 'claimed' } }, nodeId: 'done' },
      { condition: { questStatus: { questId: 'quest_slay_vex', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“Vex the Ravine Chieftain thinks our palisade’s too weak to touch him. Cut the head off his warband in the Ravine of Chaos and I’ll hand you 300 GP and a Sunblade +1.”',
        choices: [
          {
            label: 'We’ll take Vex’s bounty.',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_slay_vex' }],
            nextNodeId: 'active',
          },
          {
            label: 'Any tactical advice for the Ravine?',
            nextNodeId: 'tactics',
          },
          {
            label: 'Later, Captain.',
          },
        ],
      },
      tactics: {
        id: 'tactics',
        text: '“Keep your shield wall tight in the cave mouth, spike side doors so they can’t flank you, and chuck flaming oil when they cluster. Vex talks big—don’t let him stall you.”',
        choices: [
          {
            label: 'Take the bounty now.',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_slay_vex', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_slay_vex' }],
            nextNodeId: 'active',
          },
          { label: 'Understood.' },
        ],
      },
      active: {
        id: 'active',
        text: '“Vex holds the inner hall of the Ravine of Chaos. Bring proof he’s done and the Sunblade’s yours.”',
        choices: [{ label: 'We’ll bring his banner back.' }],
      },
      turnin: {
        id: 'turnin',
        text: 'Garrik salutes crisply. “Vex is down and the warband’s scattered! Here’s your 300 GP and the Sunblade +1. Oakhaven sleeps easier tonight.”',
        choices: [
          {
            label: 'Claim Bounty (300 GP + Sunblade +1)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_slay_vex' }],
            nextNodeId: 'done',
          },
        ],
      },
      done: {
        id: 'done',
        text: '“Good soldiers are rare on the frontier. Build up our Watch Palisade if you want my boys patrolling the roads and keeping dungeon Threat down.”',
        choices: [{ label: 'Stay sharp, Captain.' }],
      },
    },
  },

  bren_tavern: {
    id: 'bren_tavern',
    name: 'Bren the Scout',
    title: 'Rescued Delver',
    sprite: 'halfling',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'tavern',
    appearCondition: { flag: 'rescued_bren' },
    entryRules: [{ condition: { flag: 'bren_gift_claimed' }, nodeId: 'after_gift' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Bren jumps off his stool grinning from ear to ear! “You lot saved my neck down in those mines! I kept a bundle of dry pitch torches stashed under my bunk—take ’em, on me!”',
        choices: [
          {
            label: 'Take Bren’s spare torches (+4 Torches).',
            tag: 'Reward',
            tone: 'gold',
            effects: [
              { type: 'give_torches', amount: 4 },
              { type: 'set_flag', key: 'bren_gift_claimed', value: true },
              { type: 'log', text: 'Bren hands you 4 dry pitch torches in gratitude!', tone: 'good' },
            ],
            nextNodeId: 'after_gift',
          },
          {
            label: 'Glad you made it back in one piece.',
          },
        ],
      },
      after_gift: {
        id: 'after_gift',
        text: '“Watch yourself on Level 3 of the Underkeep—the Drowned Temple’s full of gas vents and a hulking Ogre guarding a solid-gold idol. Heavy as an anvil, that thing!”',
        choices: [{ label: 'We’ll pack light for Level 3. Thanks, Bren!' }],
      },
    },
  },

  // =========================================================================
  // OAKHAVEN — OUTFITTER & CHAPEL
  // =========================================================================

  dorna_ironhand: {
    id: 'dorna_ironhand',
    name: 'Dorna Ironhand',
    title: 'Master Armorer',
    sprite: 'dwarf',
    attitude: 'Neutral',
    townId: 'oakhaven',
    buildingId: 'outfitter',
    questIds: ['quest_ironhand_tongs'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_ironhand_tongs', status: 'completed' } }, nodeId: 'tongs_turnin' },
      { condition: { questStatus: { questId: 'quest_ironhand_tongs', status: 'available' } }, nodeId: 'tongs_offer' },
      { condition: { flag: 'oakhaven_smith_haggle' }, nodeId: 'friend' },
    ],
    nodes: {
      tongs_offer: {
        id: 'tongs_offer',
        text: 'Dorna scowls at an empty rack beside the anvil. “Curse those cowardly kobolds! A pack of ’em burrowed into the **Old Quarry Cellar** just 1 hex north of town and ran off with my **Silver-Inlaid Tongs**. Fetch ’em back and I’ll pay 90 GP and forge you a **Silvered Dagger**—you’ll want silver before braving the Crypt!”',
        choices: [
          {
            label: 'We’ll clear the Old Quarry Cellar and recover your tongs!',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_ironhand_tongs' }],
            nextNodeId: 'tongs_accepted',
          },
          {
            label: 'Let’s talk shop first.',
            nextNodeId: 'root',
          },
          {
            label: 'We’ll check back later, Dorna.',
          },
        ],
      },
      tongs_accepted: {
        id: 'tongs_accepted',
        text: '“Marked the Old Quarry Cellar one hex north on your Overworld Atlas. Watch the north masonry inside—the old quarrymen hid a coin niche behind a secret stone door!”',
        choices: [{ label: 'We’ll keep our eyes open.' }],
      },
      tongs_turnin: {
        id: 'tongs_turnin',
        text: 'Dorna hefts her silver-inlaid tongs with a booming chuckle. “Not even bent! True work, delvers. Take 90 GP and **Ironhand’s Silvered Dagger**—bites clean through barrow wights and cursed dead!”',
        choices: [
          {
            label: 'Return Dorna’s Tongs (90 GP + Ironhand’s Silvered Dagger)',
            tag: 'Turn In',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_ironhand_tongs' }],
            nextNodeId: 'root',
          },
        ],
      },
      root: {
        id: 'root',
        text: 'Dorna sets down a red-hot hammer. “Good steel costs coin, and cheap steel costs your head. Looking for silvered blades, crossbows, or a stout polearm?”',
        choices: [
          {
            label: '“Clan to clan, Dorna—fair steel for fair kin.”',
            tag: 'Dwarf',
            tone: 'gold',
            condition: { hasClass: 'dwarf' },
            effects: [
              { type: 'set_flag', key: 'oakhaven_smith_haggle', value: true },
              { type: 'log', text: 'Dorna Ironhand honors Dwarven kinship — permanent -5% discount in Oakhaven!', tone: 'gold' },
            ],
            nextNodeId: 'discount_granted',
          },
          {
            label: '“We’re your best customers. Cut us a regular’s rate?”',
            tag: 'CHA 13+',
            tone: 'magic',
            condition: { minLeaderCha: 13 },
            effects: [
              { type: 'set_flag', key: 'oakhaven_smith_haggle', value: true },
              { type: 'log', text: 'You talk Dorna Ironhand into a permanent -5% Oakhaven discount!', tone: 'gold' },
            ],
            nextNodeId: 'discount_granted',
          },
          {
            label: 'Why carry silvered weapons?',
            nextNodeId: 'silver_advice',
          },
          {
            label: 'Just browsing the racks.',
          },
        ],
      },
      discount_granted: {
        id: 'discount_granted',
        text: 'Dorna lets out a short bark of laughter. “Hah! Fair enough—five percent off every piece you buy in Oakhaven from here on out. Don’t go dying in my armor.”',
        choices: [{ label: 'Deal! Thanks, Dorna.' }],
      },
      silver_advice: {
        id: 'silver_advice',
        text: '“Barrow Wights and ancient dead turn aside mundane iron—cuts your damage in half. A Silvered Dagger or Silvered Mace bites clean through ’em, and your Dagger or Mace mastery works right on ’em!”',
        choices: [
          { label: 'Good to know.', nextNodeId: 'root' },
          { label: 'Thanks, Dorna.' },
        ],
      },
      friend: {
        id: 'friend',
        text: '“Your five-percent friend’s rate is still good on every weapon and supply on the wall. Upgrade my forge if you want Masterwork Packs for extra carrying capacity!”',
        choices: [
          { label: 'Remind me about silvered steel.', nextNodeId: 'silver_advice' },
          { label: 'See you at the anvil.' },
        ],
      },
    },
  },

  sister_maren: {
    id: 'sister_maren',
    name: 'Sister Maren',
    title: 'Chapel Keeper',
    sprite: 'cleric',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'temple',
    questIds: ['quest_outer_crypt', 'quest_slay_gruk'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_outer_crypt', status: 'completed' } }, nodeId: 'outer_turnin' },
      { condition: { questStatus: { questId: 'quest_slay_gruk', status: 'completed' } }, nodeId: 'turnin' },
      { condition: { questStatus: { questId: 'quest_outer_crypt', status: 'available' } }, nodeId: 'outer_offer' },
      { condition: { questStatus: { questId: 'quest_outer_crypt', status: 'active' } }, nodeId: 'outer_active' },
      { condition: { questStatus: { questId: 'quest_slay_gruk', status: 'claimed' } }, nodeId: 'done' },
      { condition: { questStatus: { questId: 'quest_slay_gruk', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      outer_offer: {
        id: 'outer_offer',
        text: '“Peace of the Dawn upon you, young delvers. Something deeper stirs in our Crypt, but let us test your mettle gently first: descend to **Floor 1 of the Crypt of Oakhaven** (just south of town) and put **4 restless Skeletons** to peace. I’ll reward you with 100 GP and **2 Vials of Holy Water**.”',
        choices: [
          {
            label: 'We’ll lay 4 Skeletons to rest on Floor 1 of the Crypt.',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_outer_crypt' }],
            nextNodeId: 'outer_active',
          },
          {
            label: '“Sister, grant a fellow servant of Law your blessing.”',
            tag: 'Cleric',
            tone: 'magic',
            condition: { hasClass: 'cleric', notFlag: 'maren_cleric_heal' },
            effects: [
              { type: 'set_flag', key: 'maren_cleric_heal', value: true },
              { type: 'heal_party', amount: 4 },
              { type: 'log', text: 'Sister Maren murmurs a quiet prayer — your party recovers +4 HP!', tone: 'good' },
            ],
            nextNodeId: 'cleric_blessing',
          },
          {
            label: 'Tell us about cursed relics and undead.',
            nextNodeId: 'lore',
          },
          {
            label: 'Walk in the Light, Sister.',
          },
        ],
      },
      outer_active: {
        id: 'outer_active',
        text: '“Put 4 Skeletons to rest on Floor 1 of the Crypt of Oakhaven and come straight back—no need to descend to Floor 2 yet! Use Turn Undead and blunt weapons if you have them.”',
        choices: [
          { label: 'Tell us about curses and relics.', nextNodeId: 'lore' },
          { label: 'We’ll return soon.' },
        ],
      },
      outer_turnin: {
        id: 'outer_turnin',
        text: 'Sister Maren bows her head in gratitude. “Well done! The upper crypt breathes easier—take these 100 GP and **2 Vials of Holy Water**. Now that you’ve proven yourselves, speak with me again when you’re ready to face the brute lurking on Floor 2.”',
        choices: [
          {
            label: 'Claim Reward (100 GP + 2 Vials of Holy Water)',
            tag: 'Turn In',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_outer_crypt' }],
            nextNodeId: 'root',
          },
        ],
      },
      root: {
        id: 'root',
        text: '“Peace of the Dawn upon you. A monstrous Ogre named Gruk has nested in Floor 2 of the Crypt right beneath Oakhaven. Drive him out and the Chapel will reward you with 250 GP and our Oakhaven Shield +1.”',
        choices: [
          {
            label: 'We will cleanse the Crypt of Gruk.',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_slay_gruk' }],
            nextNodeId: 'active',
          },
          {
            label: '“Sister, grant a fellow servant of Law your blessing.”',
            tag: 'Cleric',
            tone: 'magic',
            condition: { hasClass: 'cleric', notFlag: 'maren_cleric_heal' },
            effects: [
              { type: 'set_flag', key: 'maren_cleric_heal', value: true },
              { type: 'heal_party', amount: 4 },
              { type: 'log', text: 'Sister Maren murmurs a quiet prayer — your party recovers +4 HP!', tone: 'good' },
            ],
            nextNodeId: 'cleric_blessing',
          },
          {
            label: 'Tell us about cursed relics and undead.',
            nextNodeId: 'lore',
          },
          {
            label: 'Walk in the Light, Sister.',
          },
        ],
      },
      cleric_blessing: {
        id: 'cleric_blessing',
        text: 'Warm golden light settles over your shoulders. “May your symbol hold steady against the tomb-dead. Remember: powerful undead bosses cannot be shattered in one breath—use Protection from Evil and Bless!”',
        choices: [{ label: 'Thank you, Sister.' }],
      },
      lore: {
        id: 'lore',
        text: '“Never equip an unappraised weapon lightly—some ancient blades bear blood-curses that refuse to leave your hand until cleansed here at the altar. Our Sage identifies relics for a modest tithe.”',
        choices: [
          { label: 'Back to other matters.', nextNodeId: 'root' },
          { label: 'Wise counsel.' },
        ],
      },
      active: {
        id: 'active',
        text: '“Gruk lurks on Floor 2 of the Crypt of Oakhaven. Bring oil flasks and keep your Cleric close—an Ogre’s club crushes careless fighters.”',
        choices: [
          { label: 'Tell us about curses and relics.', nextNodeId: 'lore' },
          { label: 'We’ll finish the task.' },
        ],
      },
      turnin: {
        id: 'turnin',
        text: '“The tremors beneath the square have ceased! Accept the Chapel’s gratitude: 250 GP and the blessed Oakhaven Shield +1.”',
        choices: [
          {
            label: 'Claim Reward (250 GP + Oakhaven Shield +1)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_slay_gruk' }],
            nextNodeId: 'done',
          },
        ],
      },
      done: {
        id: 'done',
        text: '“Oakhaven’s crypt rests quieter for your courage. Return whenever you need relics appraised, curses lifted, or a Blessing of Dawn before a deep delve.”',
        choices: [{ label: 'Thank you, Sister Maren.' }],
      },
    },
  },

  // =========================================================================
  // IRONFORD KEEP — TAVERN & EMPORIUM
  // =========================================================================

  marga_barkeep: {
    id: 'marga_barkeep',
    name: 'Marga',
    title: 'Keeper of The Iron Flagon',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'ironford_keep',
    buildingId: 'tavern',
    nodes: {
      root: {
        id: 'root',
        text: '“Welcome to Ironford Keep! Rough road from Oakhaven, eh? Lord Halric’s at the high table if you’re hunting work, and Archmage Vaelen’s got his Arcane Emporium open across the yard.”',
        choices: [
          {
            label: 'What’s the word on the Sunken Barrow Ruins?',
            nextNodeId: 'barrow_word',
          },
          {
            label: 'Thanks, Marga.',
          },
        ],
      },
      barrow_word: {
        id: 'barrow_word',
        text: '“Krell the Barrow Wight sits three floors down in the royal tomb. Don’t march in with plain iron—buy silvered steel or enchanted blades first, and stock up on Antidotes for the tunnel spiders.”',
        choices: [{ label: 'Sound advice.' }],
      },
    },
  },

  lord_halric: {
    id: 'lord_halric',
    name: 'Lord Warden Halric',
    title: 'Castellan of Ironford',
    sprite: 'fighter',
    attitude: 'Neutral',
    townId: 'ironford_keep',
    buildingId: 'tavern',
    questIds: ['quest_amulet_of_dawn'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_amulet_of_dawn', status: 'completed' } }, nodeId: 'turnin' },
      { condition: { questStatus: { questId: 'quest_amulet_of_dawn', status: 'claimed' } }, nodeId: 'done' },
      { condition: { questStatus: { questId: 'quest_amulet_of_dawn', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“The sacred Amulet of the Dawn lies in Krell’s Sanctum—Floor 3 of the Sunken Barrow Ruins. Retrieve it and Ironford Keep grants you 500 GP and Chain Mail +1.”',
        choices: [
          {
            label: 'We’ll recover the Amulet of the Dawn.',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_amulet_of_dawn' }],
            nextNodeId: 'active',
          },
          {
            label: 'We’ll consider it, Lord Warden.',
          },
        ],
      },
      active: {
        id: 'active',
        text: '“Krell is a Barrow Wight of the old kings. Ordinary steel barely harms him—prepare Silvered weapons and holy magic before descending to Floor 3.”',
        choices: [{ label: 'We’ll bring the Amulet back.' }],
      },
      turnin: {
        id: 'turnin',
        text: 'Halric bows his head as the Amulet catches the torchlight. “Ironford’s banner shines bright again. Take 500 GP and this enchanted Chain Mail +1!”',
        choices: [
          {
            label: 'Claim Reward (500 GP + Chain Mail +1)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_amulet_of_dawn' }],
            nextNodeId: 'done',
          },
        ],
      },
      done: {
        id: 'done',
        text: '“Ironford Keep stands in your debt, champions. Our forge and Arcane Emporium are always open to you.”',
        choices: [{ label: 'Honor to the Keep.' }],
      },
    },
  },

  archmage_vaelen: {
    id: 'archmage_vaelen',
    name: 'Archmage Vaelen',
    title: 'Keeper of the Emporium',
    sprite: 'elf',
    attitude: 'Friendly',
    townId: 'ironford_keep',
    buildingId: 'emporium',
    nodes: {
      root: {
        id: 'root',
        text: 'Vaelen adjusts brass spectacles over a stack of vellum. “Careful where you drip wax! Need fine inks for Scroll Scribing, or eyeing one of my rare curios?”',
        choices: [
          {
            label: '“Share a trick of the Second Circle, master.”',
            tag: 'MU / Elf',
            tone: 'magic',
            condition: { hasClass: 'magic-user' },
            nextNodeId: 'arcane_tip',
          },
          {
            label: '“Greetings in the High Tongue, kinsman.”',
            tag: 'Elf',
            tone: 'magic',
            condition: { hasClass: 'elf' },
            nextNodeId: 'arcane_tip',
          },
          {
            label: 'How does Scroll Scribing work?',
            nextNodeId: 'scroll_info',
          },
          {
            label: 'Just browsing.',
          },
        ],
      },
      arcane_tip: {
        id: 'arcane_tip',
        text: 'Vaelen smiles thinly. “Cast Web across a crowded chokepoint, then hurl a single flask of flaming oil into the strands. The entire web ignites in a 2d6 roaring inferno—classic Borderlands alchemy!”',
        choices: [{ label: 'Brilliant. We’ll try that!' }],
      },
      scroll_info: {
        id: 'scroll_info',
        text: '“Any Magic-User or Elf may scribe spells from their spellbook onto travel scrolls here. Scroll cases hold 3 scrolls—4 at Level 3, and 5 at Level 5. Invaluable when your daily slots run dry!”',
        choices: [{ label: 'Thanks, Archmage.' }],
      },
    },
  },

  // =========================================================================
  // DUNGEON NPCS & NAMED INTELLIGENT MONSTER PARLEY
  // =========================================================================

  bren_scout_dungeon: {
    id: 'bren_scout_dungeon',
    name: 'Bren the Scout',
    title: 'Cornered Guild Scout',
    sprite: 'halfling',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A battered halfling peeks out from behind a mine timber, clutching a broken lantern. “Thank the stars—friendly faces! Skeletons chased me off the east drift and I dropped my pack. Spare a ration so I can make it back to Oakhaven?”',
        choices: [
          {
            label: 'Give Bren 1 Ration and escort him to the stairs.',
            tag: '1 Ration',
            tone: 'gold',
            condition: { minRations: 1 },
            effects: [
              { type: 'spend_rations', amount: 1 },
              { type: 'set_flag', key: 'rescued_bren', value: true },
              { type: 'reveal_secrets' },
              { type: 'give_key', id: 'key_bren_mine', name: 'Bren’s Spare Mine Key' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Rescued Bren! He marks a secret passage on your map, hands you a Spare Mine Key & heads for Oakhaven!', tone: 'gold' },
            ],
            nextNodeId: 'rescued',
          },
          {
            label: 'Steady Bren with a healing prayer and point him to the exit.',
            tag: 'Cleric',
            tone: 'magic',
            condition: { hasClass: 'cleric' },
            effects: [
              { type: 'set_flag', key: 'rescued_bren', value: true },
              { type: 'reveal_secrets' },
              { type: 'give_key', id: 'key_bren_mine', name: 'Bren’s Spare Mine Key' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Your Cleric’s prayer rallies Bren! He reveals the Floor 1 secret door, hands you a Mine Key & escapes to Oakhaven!', tone: 'gold' },
            ],
            nextNodeId: 'rescued',
          },
          {
            label: 'What’s ahead in these mines?',
            nextNodeId: 'warn',
          },
          {
            label: 'Sit tight—we’ll be back with supplies.',
          },
        ],
      },
      warn: {
        id: 'warn',
        text: '“West drift’s goblin miners—they’d rather trade food than bleed. East drift’s restless skeletons. And pull the winch in the north gallery to raise the iron shortcut gate!”',
        choices: [
          { label: 'Back', nextNodeId: 'root' },
          { label: 'Stay hidden until we clear the way.' },
        ],
      },
      rescued: {
        id: 'rescued',
        text: '“Bless you! Here—take my spare Mine Key, and I’ve chalked the secret passage on your map. Look me up at The Rusty Torch in Oakhaven—I owe you dry torches!”',
        choices: [{ label: 'Safe travels, Bren!' }],
      },
    },
  },

  boss_skrag: {
    id: 'boss_skrag',
    name: 'Boss Skrag',
    title: 'Warrens Goblin Captain',
    sprite: 'orc',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'skrag_truce' }, nodeId: 'allied' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A scarred captain bangs a notched cleaver against his shield, holding his goblins back. “Hold steel, tall-folk! Tomb-dead keep clawing through our east wall. You here to bleed us—or make a deal?”',
        choices: [
          {
            label: '“We’ll pay 25 GP for safe passage through your Warrens.”',
            tag: '25 GP · Truce',
            tone: 'gold',
            condition: { minGold: 25 },
            effects: [
              { type: 'spend_gold', amount: 25 },
              { type: 'set_flag', key: 'skrag_truce', value: true },
              { type: 'truce_faction', faction: 'goblinoid' },
              { type: 'log', text: 'Boss Skrag pockets 25 GP and declares a Floor 2 Goblinoid Truce!', tone: 'gold' },
            ],
            nextNodeId: 'deal_truce',
          },
          {
            label: '“Take 2 Rations—let us pass in peace.”',
            tag: '2 Rations · Truce',
            tone: 'gold',
            condition: { minRations: 2 },
            effects: [
              { type: 'spend_rations', amount: 2 },
              { type: 'set_flag', key: 'skrag_truce', value: true },
              { type: 'truce_faction', faction: 'goblinoid' },
              { type: 'log', text: 'Boss Skrag accepts your rations and calls off all Floor 2 Goblinoids!', tone: 'gold' },
            ],
            nextNodeId: 'deal_truce',
          },
          {
            label: '“Smash the tomb-dead on the east side! We’ll back your flank.”',
            tag: 'Incite Raid',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'skrag_truce', value: true },
              { type: 'incite_faction', faction: 'goblinoid', targetFaction: 'undead' },
              { type: 'log', text: 'Boss Skrag roars a battle-cry and leads his Warrens band to raid the East Breach Undead!', tone: 'gold' },
            ],
            nextNodeId: 'deal_raid',
          },
          {
            label: '“Enough talk. Draw steel!”',
            tag: 'Attack',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
        ],
      },
      deal_truce: {
        id: 'deal_truce',
        text: 'Skrag spits on his palm and grins. “Deal! Walk through our halls all you like—just keep your sticky fingers off our war-chest or the truce dies!”',
        choices: [
          {
            label: '“Show us the hidden smuggler drift too—good for both of us.”',
            tag: 'CHA 13+ / Thief',
            tone: 'magic',
            condition: { minLeaderCha: 13, notFlag: 'skrag_secret_shown' },
            effects: [
              { type: 'set_flag', key: 'skrag_secret_shown', value: true },
              { type: 'reveal_secrets' },
              { type: 'log', text: 'Boss Skrag kicks loose a stone, revealing the hidden smuggler drift on Floor 2!', tone: 'gold' },
            ],
            nextNodeId: 'secret_shown',
          },
          {
            label: '“Fair deal. We won’t touch your chest.”',
          },
        ],
      },
      deal_raid: {
        id: 'deal_raid',
        text: '“Heh! Bones been rattling my nerves all week! BOYS—GRAB TORCHES AND SMASH THE EAST BREACH! Tall-folk, you’ve got free run of the barracks!”',
        choices: [{ label: 'Go get ’em, Skrag!' }],
      },
      secret_shown: {
        id: 'secret_shown',
        text: 'Skrag chuckles and taps the southern masonry. “Old smuggler tunnel right there—saves you stepping on the corridor traps. Don’t tell Malakor’s dead we helped ya.”',
        choices: [{ label: 'Our lips are sealed.' }],
      },
      allied: {
        id: 'allied',
        text: '“Truce holds, tall-folk. Keep your blades pointed at the tomb-dead and your hands off our loot.”',
        choices: [
          {
            label: '“Send your boys to raid the East Breach Undead!”',
            tag: 'Incite Raid',
            tone: 'magic',
            effects: [{ type: 'incite_faction', faction: 'goblinoid', targetFaction: 'undead' }],
            nextNodeId: 'deal_raid',
          },
          {
            label: '“Show us the hidden passage out of here.”',
            tag: 'Thief',
            tone: 'magic',
            condition: { hasClass: 'thief', notFlag: 'skrag_secret_shown' },
            effects: [
              { type: 'set_flag', key: 'skrag_secret_shown', value: true },
              { type: 'reveal_secrets' },
            ],
            nextNodeId: 'secret_shown',
          },
          {
            label: '“We’re done talking. Attack!”',
            tag: 'Break Truce',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          { label: 'Carry on, Skrag.' },
        ],
      },
    },
  },

  vex_chieftain: {
    id: 'vex_chieftain',
    name: 'Vex the Ravine Chieftain',
    title: 'Goblin Warlord',
    sprite: 'goblin',
    attitude: 'Hostile',
    nodes: {
      root: {
        id: 'root',
        text: 'Vex sneers from behind a jagged spear, scarlet cloak dragging the cave floor. “Oakhaven’s lapdogs finally crawled up the ravine! Drop your gold and run, or feed my wolves!”',
        choices: [
          {
            label: '“Captain Garrik sends his regards. Draw steel!”',
            tag: 'Attack',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          {
            label: '“Take 40 GP and keep your raiders off the road—we leave in peace.”',
            tag: '40 GP · Truce',
            tone: 'gold',
            condition: { minGold: 40 },
            effects: [
              { type: 'spend_gold', amount: 40 },
              { type: 'truce_faction', faction: 'goblinoid' },
              { type: 'log', text: 'Vex snatches the 40 GP and snarls a temporary truce across the Ravine!', tone: 'gold' },
            ],
            nextNodeId: 'bribed',
          },
          {
            label: 'Back away slowly.',
          },
        ],
      },
      bribed: {
        id: 'bribed',
        text: 'Vex bites a gold crown and grins wickedly. “Forty shiny ones buys your hides out of my cave—don’t touch my chest!”',
        choices: [{ label: 'We’re moving along.' }],
      },
    },
  },

  malakor_lich: {
    id: 'malakor_lich',
    name: 'Malakor, Underkeep Lich-Lord',
    title: 'Undying Sovereign of the Crypt',
    sprite: 'wight',
    attitude: 'Hostile',
    nodes: {
      root: {
        id: 'root',
        text: 'Blue witch-fire flares inside hollow eye sockets as Malakor rises from his obsidian throne. “Four centuries of silence, broken by mortal thieves? Kneel, and I shall grant you places among my eternal guard.”',
        choices: [
          {
            label: '“By the Dawn, your reign ends tonight, abomination!”',
            tag: 'Cleric · Attack',
            tone: 'magic',
            condition: { hasClass: 'cleric' },
            effects: [
              { type: 'log', text: 'Your Cleric raises a blazing holy symbol as Malakor hisses in fury!', tone: 'gold' },
              { type: 'start_combat_with_speaker' },
            ],
          },
          {
            label: '“Your wards are brittle, Lich. Let’s test them with fire!”',
            tag: 'MU · Attack',
            tone: 'magic',
            condition: { hasClass: 'magic-user' },
            effects: [
              { type: 'log', text: 'Malakor laughs coldly as arcane sparks crackle across the crypt!', tone: 'magic' },
              { type: 'start_combat_with_speaker' },
            ],
          },
          {
            label: '“We came for your crown, not your speeches. Attack!”',
            tag: 'Attack',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          {
            label: 'Step back and reassess before striking.',
          },
        ],
      },
    },
  },

  // =========================================================================
  // DCC #68 — THE PEOPLE OF THE PIT (TOWN QUEST GIVER, DUNGEON NPCS & OBSTACLES)
  // =========================================================================

  marek_pit_survivor: {
    id: 'marek_pit_survivor',
    name: 'Marek the Woodcutter',
    title: 'Escaped Pit Captive',
    sprite: 'porter',
    attitude: 'Friendly',
    townId: 'ironford_keep',
    buildingId: 'tavern',
    questIds: ['quest_people_of_the_pit', 'quest_assassins_of_the_pit'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_people_of_the_pit', status: 'completed' } }, nodeId: 'turnin_pit' },
      { condition: { questStatus: { questId: 'quest_assassins_of_the_pit', status: 'completed' } }, nodeId: 'turnin_assassins' },
      { condition: { questStatus: { questId: 'quest_people_of_the_pit', status: 'claimed' } }, nodeId: 'done_pit' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Marek clutches a trembling mug, his knuckles scarred by rope burns. “Faceless cultists in gray and crimson dragged half my village down into the mist-filled Pit of Palimdybis! A giant tentacled horror lives down there—please, end their High Warlock before the next sacrifice!”',
        choices: [
          {
            label: 'Accept Quest: The People of the Pit (800 GP + Relic)',
            tag: 'Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_people_of_the_pit', status: 'available' } },
            effects: [
              { type: 'accept_quest', questId: 'quest_people_of_the_pit' },
              { type: 'log', text: 'Marek marks The Pit of Palimdybis south of Ironford Keep on your Region Map!', tone: 'gold' },
            ],
            nextNodeId: 'accepted_pit',
          },
          {
            label: 'Accept Bounty: Assassins of the Pit (600 GP)',
            tag: 'Bounty',
            tone: 'magic',
            condition: { questStatus: { questId: 'quest_assassins_of_the_pit', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_assassins_of_the_pit' }],
            nextNodeId: 'accepted_assassins',
          },
          {
            label: 'Any warnings about what waits inside the Pit?',
            nextNodeId: 'pit_tips',
          },
          {
            label: 'We’ll prepare first.',
          },
        ],
      },
      accepted_pit: {
        id: 'accepted_pit',
        text: '“Bless you! Remember three things: every cultist bursts into a tiny tentacled octo-mass on death, strike Giant Tentacles hard (5+ dmg) to make them recoil, and bring Silvered or Magic steel for the ghosts in the Old Burial Ground!”',
        choices: [{ label: 'We’ll bring your kin home.' }],
      },
      accepted_assassins: {
        id: 'accepted_assassins',
        text: '“Below the broken cliff stair on Floor 1—or beneath the Tentacled Drawbridge—lurks Xoachim’s hidden assassin order in purple robes. End him and claim Ironford’s secret bounty.”',
        choices: [{ label: 'We’ll find their cliffside lair.' }],
      },
      pit_tips: {
        id: 'pit_tips',
        text: '“The cult rides a monstrous Tentacle Elevator between levels—it’s the only way down to the bottom village. And in their Alchemical Lab on Floor 2, steal the Silvery Elixir before stepping into the acid Pool of Purity!”',
        choices: [
          { label: 'Good to know.', nextNodeId: 'root' },
        ],
      },
      turnin_pit: {
        id: 'turnin_pit',
        text: 'Marek leaps up with tears streaming down his cheeks as the rescued villagers stream into the Flagon! “You slew the Blue-Robed Warlock and brought the Pit crashing down! Take Ironford’s highest reward and the Pit-Slayer’s Amulet!”',
        choices: [
          {
            label: 'Claim Reward: 800 GP + 600 XP each + Amulet of the Pit-Slayer +2!',
            tag: 'Claim',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_people_of_the_pit' }],
            nextNodeId: 'done_pit',
          },
        ],
      },
      turnin_assassins: {
        id: 'turnin_assassins',
        text: '“Xoachim himself, dead?! The purple-robed killers will never stalk Ironford’s cliffs again! Here is the guild bounty in full.”',
        choices: [
          {
            label: 'Claim Bounty: 600 GP + 450 XP each!',
            tag: 'Claim',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_assassins_of_the_pit' }],
          },
        ],
      },
      done_pit: {
        id: 'done_pit',
        text: '“The mist above the ravine has thinned at last. Every tankard in Ironford is raised to the conquerors of Palimdybis!”',
        choices: [
          {
            label: 'Accept Bounty: Assassins of the Pit (600 GP)',
            tag: 'Bounty',
            tone: 'magic',
            condition: { questStatus: { questId: 'quest_assassins_of_the_pit', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_assassins_of_the_pit' }],
            nextNodeId: 'accepted_assassins',
          },
          { label: 'Drink well, Marek.' },
        ],
      },
    },
  },

  pit_gap_obstacle: {
    id: 'pit_gap_obstacle',
    name: 'Broken Cliffside Stair (1-5)',
    title: '15-Foot Chasm Gap & Alert Gong',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Fifteen feet of spiral cliffside stone has sheared away into the bottomless mist! An iron anchor stake juts from the far landing, and 150 feet below you glimpse a dark ledge lit by violet lanterns.',
        choices: [
          {
            label: 'Bridge the gap cleanly with your 10-Foot Pole & Iron Spikes!',
            tag: 'Safe · Gear',
            tone: 'gold',
            condition: { hasSupply: 'hasTenFootPole' },
            effects: [
              { type: 'open_bridges' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'You lash the 10-Foot Pole and iron spikes across the chasm — a sturdy plank bridge now spans the gap!', tone: 'good' },
            ],
          },
          {
            label: 'Have your Thief grapple the far stake & rig a taut crossing line!',
            tag: 'Thief · Safe',
            tone: 'magic',
            condition: { hasClass: 'thief' },
            effects: [
              { type: 'open_bridges' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'Your Thief loops a rope cleanly over the far iron stake and rigs a safe crossing!', tone: 'good' },
            ],
          },
          {
            label: 'Make a running leap across the slick stone edge (-2 HP scrape)!',
            tag: 'Risky · -2 HP',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 2, source: 'Slick Chasm Leap' },
              { type: 'open_bridges' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'Your band scrambles desperately across the 15-foot gap (-2 HP each) and drops a plank behind them!', tone: 'warn' },
            ],
          },
          {
            label: 'Rappel 150 feet down toward the violet-lit ledge below.',
            tag: 'Rappel',
            tone: 'magic',
            effects: [
              { type: 'log', text: 'You lower yourselves down the misty sheer cliff onto a hidden violet-lit ledge far below!', tone: 'magic' },
              { type: 'teleport_party', targetDepth: 5 },
            ],
          },
          {
            label: 'Step back from the precipice.',
          },
        ],
      },
    },
  },

  pit_drawbridge_obstacle: {
    id: 'pit_drawbridge_obstacle',
    name: 'Tentacled Drawbridge (1-18)',
    title: 'Chasm Crossing Over Writhing Tentacles',
    sprite: 'giant_tentacle',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'A timber drawbridge is hauled upright across a misty abyss where pale fleshy tentacles coil below. Far beneath the bridge, an arched ledge leads into a hidden cavern.',
        choices: [
          {
            label: 'Command the tentacles with your Crimson Elixir / Control mastery!',
            tag: 'Safe · Magic',
            tone: 'magic',
            condition: { flag: 'pit_control_tentacle' },
            effects: [
              { type: 'open_bridges' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'The tentacles obey your command and gently lower the drawbridge across the chasm!', tone: 'magic' },
            ],
          },
          {
            label: 'Have your Thief lasso the counterweight & drop the drawbridge!',
            tag: 'Thief · Safe',
            tone: 'gold',
            condition: { hasClass: 'thief' },
            effects: [
              { type: 'open_bridges' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'Your Thief snags the drawbridge latch — the heavy planks slam down safely!', tone: 'good' },
            ],
          },
          {
            label: 'Hack the chain taut and sprint across while tentacles lash (-3 HP)!',
            tag: 'Force · -3 HP',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 3, source: 'Chasm Tentacles' },
              { type: 'open_bridges' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'The drawbridge crashes down! Suckered tentacles graze the party (-3 HP) as you rush across!', tone: 'warn' },
            ],
          },
          {
            label: 'Climb down the damp chasm wall toward the arched ledge below.',
            tag: 'Climb Down',
            tone: 'magic',
            effects: [
              { type: 'log', text: 'You slip down the damp chasm stones into a hidden cavern beneath the drawbridge!', tone: 'magic' },
              { type: 'teleport_party', targetDepth: 5 },
            ],
          },
          {
            label: 'Leave the bridge raised for now.',
          },
        ],
      },
    },
  },

  brother_aldous_pit: {
    id: 'brother_aldous_pit',
    name: 'Brother Aldous',
    title: 'Bricked-Up Anchorite Cleric (1-17D)',
    sprite: 'cleric',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'As the mortared bricks collapse, a bruised, tonsured Cleric blinks into your torchlight. “Praised be the Dawn! The faceless cult sealed me alive in this cubicle for refusing to kneel to Palimdybis. Give me a mace and I will stand beside you!”',
        choices: [
          {
            label: '“Welcome to the band, Brother Aldous! Join us right now!”',
            tag: 'Recruit Lv 2 Cleric',
            tone: 'gold',
            effects: [
              { type: 'recruit_hero', heroClass: 'cleric', name: 'Aldous', level: 2 },
              { type: 'heal_party', amount: 4 },
              { type: 'set_flag', key: 'pit_aldous_rescued', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Brother Aldous prays a quick blessing (+4 HP to all) and joins your cause!', tone: 'gold' },
            ],
            nextNodeId: 'joined',
          },
          {
            label: '“Bless our wounds and take this torch — get back to Ironford Keep!”',
            tag: 'Heal +6 HP & Key Tip',
            tone: 'magic',
            effects: [
              { type: 'heal_party', amount: 6 },
              { type: 'set_flag', key: 'pit_aldous_rescued', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Aldous heals the party (+6 HP) and reveals the Looping Maze secret: trace only WHITE tiles without backtracking!', tone: 'magic' },
            ],
            nextNodeId: 'blessed',
          },
        ],
      },
      joined: {
        id: 'joined',
        text: '“Remember the Looping Maze ahead: step only on WHITE marble tiles without backtracking, and our Turn prayers gain +1 against these pit abominations!”',
        choices: [{ label: 'Onward, Brother!' }],
      },
      blessed: {
        id: 'blessed',
        text: '“May the Dawn shield you. Step only on WHITE marble in the Looping Maze ahead, and never retrace a tile!”',
        choices: [{ label: 'Safe travels back to Ironford.' }],
      },
    },
  },

  devil_toad_parley: {
    id: 'devil_toad_parley',
    name: 'Devil Toad of Bobugbubilz',
    title: 'Telepathic Guardian of the Great Maw (1-21)',
    sprite: 'devil_toad',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'A bloated, crimson-horned toad the size of a warhorse blocks the iron portal. A greasy voice slithers directly into your skulls: “Ah, warm-blooded snacks! Pay tribute to Bobugbubilz—or entertain me—and I may let you pass into the Doom Chamber.”',
        choices: [
          {
            label: 'Toss it 4 Rations of salted meat and 50 GP in shiny coins.',
            tag: '4 Rations + 50 GP · Truce',
            tone: 'gold',
            condition: { minRations: 4, minGold: 50 },
            effects: [
              { type: 'spend_rations', amount: 4 },
              { type: 'spend_gold', amount: 50 },
              { type: 'truce_faction', faction: 'aberration' },
              { type: 'open_floor_gates' },
              { type: 'log', text: 'The Devil Toad gulps down the meat & gold in one wet snap and waddles aside, granting safe passage!', tone: 'gold' },
            ],
            nextNodeId: 'fed',
          },
          {
            label: '“We come to slay Palimdybis’s cult—your rival for this pit’s worship!”',
            tag: 'CHA 13+ · Truce',
            tone: 'magic',
            condition: { minLeaderCha: 13 },
            effects: [
              { type: 'truce_faction', faction: 'aberration' },
              { type: 'open_floor_gates' },
              { type: 'log', text: 'The Devil Toad croaks with delighted malice and steps aside—it hates Palimdybis too!', tone: 'magic' },
            ],
            nextNodeId: 'convinced',
          },
          {
            label: 'Draw steel and attack the foul demon-toad!',
            tag: 'Attack',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          {
            label: 'Back away slowly.',
          },
        ],
      },
      fed: {
        id: 'fed',
        text: '“Delicious! Search the alcove past my door for a Golden Talisman—you’ll need it to work the Sanctuary altars on Floor 3!”',
        choices: [{ label: 'We’ll remember that.' }],
      },
      convinced: {
        id: 'convinced',
        text: '“Hah! Gut the Blue-Robed Warlock and Bobugbubilz will inherit the whole ravine! Pass freely, little murderers—and grab the Golden Talisman in the alcove behind my door!”',
        choices: [{ label: 'Pleasure doing business.' }],
      },
    },
  },

  pit_doom_projection: {
    id: 'pit_doom_projection',
    name: 'Projection of Vaelor',
    title: 'Doom of Palimdybis (1-23)',
    sprite: 'cultist_yellow',
    attitude: 'Hostile',
    nodes: {
      root: {
        id: 'root',
        text: 'A translucent yellow-robed figure shimmers above the glowing floor pattern. “Interlopers! Palimdybis marks your bones for the abyss—may your blades slip and your luck wither!”',
        choices: [
          {
            label: 'Raise a Holy Symbol to deflect the hex (Cleric Ward)!',
            tag: 'Cleric · Resist Curse',
            tone: 'magic',
            condition: { hasClass: 'cleric' },
            effects: [
              { type: 'mark_prop_used' },
              { type: 'log', text: 'Your Cleric raises a radiant symbol — the Yellow Projection shrieks and shatters without cursing the party!', tone: 'gold' },
            ],
          },
          {
            label: 'Brace through the foul curse and shatter the illusion!',
            tag: 'Curse (-1 ATK/Saves)',
            tone: 'danger',
            effects: [
              { type: 'curse_party' },
              { type: 'mark_prop_used' },
            ],
          },
        ],
      },
    },
  },

  wheel_slaves_pit: {
    id: 'wheel_slaves_pit',
    name: 'Chained Villagers',
    title: 'Slaves of the Grinding Wheel (2-14)',
    sprite: 'porter',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Eight gaunt borderland villagers strain against a bloody stone wheel grinding tentacle suckers into paste. “Break our chains! One of us—young Corin—still has fight left to carry your torches and pack!”',
        choices: [
          {
            label: 'Strike off their shackles & welcome Corin as a free Porter!',
            tag: 'Recruit Free Hireling',
            tone: 'gold',
            effects: [
              { type: 'recruit_hireling', role: 'porter', name: 'Corin' },
              { type: 'set_flag', key: 'pit_slaves_freed', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'The grinding wheel halts! Seven captives flee up the elevator while loyal Corin joins your pack!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          {
            label: 'Slip them a dagger so they can escape quietly when clear.',
            tag: '+100 XP Karma',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'pit_slaves_freed', value: true },
              { type: 'give_gold', amount: 45 },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'The captives slip away safely, pressing 45 GP in hidden coins into your palm.', tone: 'good' },
            ],
          },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Watch out for the Recreation Hall ahead—Vaelor the Yellow Overseer commands a mob of cultists there, and killing him breaks his Doom curse!”',
        choices: [{ label: 'Stick close, Corin.' }],
      },
    },
  },

  captive_maiden_pit: {
    id: 'captive_maiden_pit',
    name: 'Seraphina of Ironford',
    title: 'Captive in the Incubation Hall (3-5)',
    sprite: 'elf',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Chained beside a pulsing Toan egg, a young herbalist gasps in relief. “Thank the stars! I stole a priest’s Golden Cultist Talisman before they bound me—touch it to the egg-shaped Altar Portal here to warp straight into the Inner Sanctum (3-6)!”',
        choices: [
          {
            label: 'Unchain Seraphina, take the Golden Talisman & let her tend your wounds!',
            tag: 'Talisman Key + Heal',
            tone: 'gold',
            effects: [
              { type: 'give_key', id: 'pit_golden_talisman', name: 'Golden Cultist Talisman' },
              { type: 'heal_party', amount: 8 },
              { type: 'set_flag', key: 'pit_seraphina_saved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Seraphina presses the Golden Cultist Talisman into your palm and tends your wounds (+8 HP to all)!', tone: 'gold' },
            ],
          },
        ],
      },
    },
  },

  cliff_villagers_pit: {
    id: 'cliff_villagers_pit',
    name: 'Bound Villagers',
    title: 'Captives of the Cliffside Village (4-7A)',
    sprite: 'torchbearer',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Four bound villagers huddle inside a leather hut. “Hurry! The Blue-Robed High Warlock just marched Elena out onto the eastern promontory! Once the fighting starts, you’ll only have FOUR ROUNDS to slay him before they hurl her into Palimdybis’s maw!”',
        choices: [
          {
            label: 'Cut their ropes & rally them toward the Elevator Landing!',
            tag: 'Rescue + Torches',
            tone: 'gold',
            effects: [
              { type: 'give_torches', amount: 3 },
              { type: 'give_rations', amount: 3 },
              { type: 'heal_party', amount: 5 },
              { type: 'set_flag', key: 'pit_village_captives_freed', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'The freed villagers share 3 Torches & 3 Rations, bind your cuts (+5 HP), and point east toward the High Warlock!', tone: 'gold' },
            ],
          },
        ],
      },
    },
  },

  xoachim_parley: {
    id: 'xoachim_parley',
    name: 'Xoachim',
    title: 'Black-Robed Grandfather of Assassins',
    sprite: 'pit_assassin',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'A tall, boneless figure in midnight-purple silk glides out between writhing tentacle pillars. “Bold trespassers, dropping down our cliff face. I have no love for the Blue Warlock’s loud zealots—parley, or taste the Venom of Palimdybis.”',
        choices: [
          {
            label: '“We came to collect Ironford’s bounty on your head. Draw!”',
            tag: 'Attack',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          {
            label: '“We’re here to destroy the Blue Warlock. Grant us passage & a weapon against him.”',
            tag: 'CHA 13+ or 120 GP',
            tone: 'gold',
            condition: { minGold: 120 },
            effects: [
              { type: 'spend_gold', amount: 120 },
              { type: 'truce_faction', faction: 'cult' },
              { type: 'give_item', itemId: 'control_tentacle_elixir' },
              { type: 'open_floor_gates' },
              { type: 'log', text: 'Xoachim accepts 120 GP, hands you a Crimson Control-Tentacle Elixir, and unlocks the Forgotten Vault gate!', tone: 'gold' },
            ],
            nextNodeId: 'deal',
          },
          {
            label: 'Step back into the shadow of the ledge.',
          },
        ],
      },
      deal: {
        id: 'deal',
        text: '“Drink that Crimson Elixir when the Warlock calls his tentacles—and take what relics remain in the Forgotten Chamber behind me. Leave my brotherhood in peace.”',
        choices: [{ label: 'Agreed, Grandfather.' }],
      },
    },
  },

  // =========================================================================
  // B1: IN SEARCH OF THE UNKNOWN — Caverns of Quasqueton NPC & Interactive Props
  // =========================================================================

  sage_halvor_quasqueton: {
    id: 'sage_halvor_quasqueton',
    name: 'Sage Halvor',
    title: 'Borderland Antiquarian',
    sprite: 'magic-user',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'tavern',
    questIds: ['quest_quasqueton_journal', 'quest_quasqueton_hoard'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_quasqueton_journal', status: 'completed' } }, nodeId: 'turnin_journal' },
      { condition: { questStatus: { questId: 'quest_quasqueton_hoard', status: 'completed' } }, nodeId: 'turnin_hoard' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'An ink-stained scholar taps a rolled parchment map against his ale mug. “Ah—delvers! Have you heard of Quasqueton in the western hills? The vanished stronghold of Rogahn the Fearless and Zelligar the Unknown! Untouched vaults, tricks, and wild magic await Levels 1–2 explorers.”',
        choices: [
          {
            label: '“We’ll recover Zelligar’s Coded Journal from the Upper Stronghold.”',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_quasqueton_journal', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_quasqueton_journal' }],
            nextNodeId: 'accepted_journal',
          },
          {
            label: '“We’ll breach Quasqueton’s Lower Caverns and claim the hidden Treasure Cave!”',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_quasqueton_hoard', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_quasqueton_hoard' }],
            nextNodeId: 'accepted_hoard',
          },
          {
            label: '“Any warnings before we step inside Quasqueton?”',
            nextNodeId: 'tips',
          },
          { label: 'Leave Sage Halvor to his maps.' },
        ],
      },
      accepted_journal: {
        id: 'accepted_journal',
        text: '“Splendid! Search Zelligar’s western chambers on Floor 1—and don’t be fooled by illusionary gold or false doors. Bring his Coded Journal back to me here at The Rusty Torch!”',
        choices: [{ label: 'Count on us.' }],
      },
      accepted_hoard: {
        id: 'accepted_hoard',
        text: '“Careful in the Lower Caverns! Three ways lead down—stairs, a rope shaft, and a nasty pit chute. Rumor speaks of a Bat Cavern open to the night sky and lifelike wax warriors guarding Rogahn’s true vault!”',
        choices: [{ label: 'We’ll find that vault.' }],
      },
      tips: {
        id: 'tips',
        text: '“Bring a 10-foot pole, spare torches, and sharp eyes! Zelligar loved pranks—false doors, a howling wind corridor that snuffs torches, and the famous Room of Pools where each basin hides a different marvel or hazard.”',
        choices: [{ label: 'Back', nextNodeId: 'root' }, { label: 'Good to know.' }],
      },
      turnin_journal: {
        id: 'turnin_journal',
        text: 'Halvor gasps as he unclasps the charred leather diary. “Zelligar’s own hand! This confirms the northern barbarian expedition—and maps half the secret panels! Take your reward, heroes!”',
        choices: [
          {
            label: 'Claim Reward (220 GP, 180 XP each & Potion of Invisibility)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_quasqueton_journal' }],
            nextNodeId: 'root',
          },
        ],
      },
      turnin_hoard: {
        id: 'turnin_hoard',
        text: '“By the Dawn—you shattered Rogahn’s Animated Wax Champion and raided the hidden Treasure Cave! Oakhaven’s bards will sing of your delve into Quasqueton for years!”',
        choices: [
          {
            label: 'Claim Reward (420 GP, 320 XP each & Ring of Protection +1)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_quasqueton_hoard' }],
            nextNodeId: 'root',
          },
        ],
      },
    },
  },

  quasqueton_room_of_pools: {
    id: 'quasqueton_room_of_pools',
    name: 'The Room of Pools',
    title: 'Area XXXI · Fourteen Mosaic Basins',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Tiled mosaic basins ripple across the wide black-slate chamber, each holding a different strange fluid—clear spring water, bubbling yellow-green liquid, velvety emerald moss, fragrant ruby wine, glittering gold coins, and swirling silver mist.',
        choices: [
          {
            label: 'Drink from the clear sparkling basin (Pool A)',
            tag: 'Test Pool',
            tone: 'magic',
            condition: { notFlag: 'quasqueton_pool_a_used' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_pool_a_used', value: true },
              { type: 'heal_party', amount: 5 },
              { type: 'log', text: 'POOL OF HEALING! Cool crystal water restores +5 HP to every living party member before fading to plain water!', tone: 'good' },
            ],
            nextNodeId: 'pool_a',
          },
          {
            label: 'Fish the gleaming brass key from the bubbling yellow-green basin (Pool B)',
            tag: '10ft Pole Safe',
            tone: 'gold',
            condition: { hasSupply: 'hasTenFootPole', notFlag: 'quasqueton_pool_b_used' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_pool_b_used', value: true },
              { type: 'log', text: 'Using your 10-Foot Pole, you hook the brass key out of sizzling ACID—only to see it is a worthless decoy stamped "NICE TRY — Z."!', tone: 'warn' },
            ],
            nextNodeId: 'pool_b_pole',
          },
          {
            label: 'Reach bare-handed for the brass key in the yellow-green basin (Pool B)',
            tag: 'Risky',
            tone: 'danger',
            condition: { notFlag: 'quasqueton_pool_b_used' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_pool_b_used', value: true },
              { type: 'damage_party', amount: 3, source: 'Pool of Acid' },
              { type: 'log', text: 'SIZZLE! Pool B is caustic ACID (-3 HP)—and the shiny brass key at the bottom is a melted decoy!', tone: 'danger' },
            ],
            nextNodeId: 'pool_b_burn',
          },
          {
            label: 'Poke the velvety emerald-green basin (Pool D)',
            tag: 'Inspect',
            tone: 'danger',
            condition: { notFlag: 'quasqueton_pool_d_used' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_pool_d_used', value: true },
              { type: 'log', text: 'GREEN SLIME!! The velvety emerald sheen surges up out of the basin—use Fire or Oil!', tone: 'danger' },
              { type: 'spawn_monsters', kind: 'green_slime', count: 1, name: 'Pool Green Slime' },
            ],
          },
          {
            label: 'Taste the fragrant ruby-red basin (Pool F)',
            tag: 'Sip',
            condition: { notFlag: 'quasqueton_pool_f_used' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_pool_f_used', value: true },
              { type: 'heal_party', amount: 2 },
              { type: 'status_party', status: 'stenched', rounds: 4, message: 'POOL OF WINE! Sweet heady vintage warms your bellies (+2 HP), leaving everyone tipsy (-2 ATK for 4 turns)!' },
            ],
            nextNodeId: 'pool_f',
          },
          {
            label: 'Scoop coins from the glittering golden basin (Pool M)',
            tag: 'Grab Gold',
            tone: 'gold',
            condition: { notFlag: 'quasqueton_pool_m_used' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_pool_m_used', value: true },
              { type: 'log', text: 'ILLUSIONARY TREASURE POOL! Your fingers close on wet grey pebbles—another of Zelligar’s optical tricks!', tone: 'magic' },
            ],
            nextNodeId: 'pool_m',
          },
          {
            label: 'Touch the swirling silver-mist basin (Pool N)',
            tag: 'Test Mist',
            tone: 'magic',
            condition: { notFlag: 'quasqueton_pool_n_used' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_pool_n_used', value: true },
              { type: 'status_party', status: 'silenced', rounds: 5, message: 'POOL OF MUTING! Silver vapor steals every voice in the party — SILENCED (no spells or Parley for 5 turns)!' },
            ],
            nextNodeId: 'pool_n',
          },
          { label: 'Step carefully away from the mosaic pools.' },
        ],
      },
      pool_a: {
        id: 'pool_a',
        text: 'Sweet mountain water revitalizes your wounds (+5 HP each), then loses its sparkle as the basin’s magic spends itself for now.',
        choices: [{ label: 'Check another pool', nextNodeId: 'root' }, { label: 'Leave' }],
      },
      pool_b_pole: {
        id: 'pool_b_pole',
        text: 'Acid hisses off the wooden tip of your 10-Foot Pole! The brass key dangles harmlessly—and bears Zelligar’s engraved smirk.',
        choices: [{ label: 'Check another pool', nextNodeId: 'root' }, { label: 'Leave' }],
      },
      pool_b_burn: {
        id: 'pool_b_burn',
        text: 'Blistering yellow acid sears your hands before you yank back! The gleaming key was pure bait.',
        choices: [{ label: 'Check another pool', nextNodeId: 'root' }, { label: 'Leave' }],
      },
      pool_f: {
        id: 'pool_f',
        text: 'Rich Elven vintage! Your spirits lift (+2 HP), though the floor seems to sway slightly (-2 ATK for 4 turns).',
        choices: [{ label: 'Check another pool', nextNodeId: 'root' }, { label: 'Leave' }],
      },
      pool_m: {
        id: 'pool_m',
        text: 'The shimmering gold dissolves to ordinary river stones the moment your ripples break the surface.',
        choices: [{ label: 'Check another pool', nextNodeId: 'root' }, { label: 'Leave' }],
      },
      pool_n: {
        id: 'pool_n',
        text: 'You open your mouths to gasp—and not a single sound emerges! Total magical silence blankets the party for 5 turns.',
        choices: [{ label: '(Silently step away)' }],
      },
    },
  },

  quasqueton_marevak_desk: {
    id: 'quasqueton_marevak_desk',
    name: 'Advisor Marevak’s Desk',
    title: 'Area XXXII · Locked Mahogany Bureau',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'quasqueton_marevak_looted' }, nodeId: 'empty' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Behind the hidden door off the Room of Pools stands Advisor Marevak’s heavy mahogany desk. A fine brass pinhole glints beside the keyhole—classic gas-trap craftsmanship.',
        choices: [
          {
            label: 'Disarm the gas needle & pick the drawer cleanly',
            tag: 'Thief',
            tone: 'gold',
            condition: { hasClass: 'thief' },
            effects: [
              { type: 'roll_marevak_desk' },
              { type: 'mark_prop_used' },
            ],
            nextNodeId: 'opened_clean',
          },
          {
            label: 'Jam the pinhole with Thieves’ Tools & pop the lock',
            tag: 'Thieves’ Tools',
            tone: 'gold',
            condition: { hasSupply: 'hasThievesTools' },
            effects: [
              { type: 'roll_marevak_desk' },
              { type: 'mark_prop_used' },
            ],
            nextNodeId: 'opened_clean',
          },
          {
            label: 'Wrench the drawer open with an Iron Crowbar (risks gas puff!)',
            tag: 'Crowbar',
            tone: 'warn' as 'normal',
            condition: { hasSupply: 'hasCrowbar' },
            effects: [
              { type: 'damage_party', amount: 2, source: 'Marevak Gas Trap' },
              { type: 'status_party', status: 'stenched', rounds: 3, message: 'HISS! Bitter almond gas puffs from the lock (-2 HP & nauseated -2 ATK)!' },
              { type: 'roll_marevak_desk' },
              { type: 'mark_prop_used' },
            ],
            nextNodeId: 'opened_gassed',
          },
          {
            label: 'Smash the lock bare-handed (triggers full poison gas!)',
            tag: 'Risky',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 3, source: 'Marevak Poison Gas' },
              { type: 'status_party', status: 'poisoned', message: 'HISS!! Green vapor bursts into your faces (-3 HP & POISONED)!' },
              { type: 'roll_marevak_desk' },
              { type: 'mark_prop_used' },
            ],
            nextNodeId: 'opened_gassed',
          },
          { label: 'Leave Marevak’s desk untouched.' },
        ],
      },
      opened_clean: {
        id: 'opened_clean',
        text: 'Click! You pinch off the brass gas tube and slide open the velvet-lined drawer—claiming Marevak’s hidden curio without a scratch!',
        choices: [{ label: 'Pocket the prize.' }],
      },
      opened_gassed: {
        id: 'opened_gassed',
        text: 'Coughing through acrid fumes, you snatch the hidden curio from beneath Marevak’s ledgers!',
        choices: [{ label: 'Step back for fresh air.' }],
      },
      empty: {
        id: 'empty',
        text: 'Advisor Marevak’s mahogany drawers hang open and bare.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  quasqueton_zelligar_lab: {
    id: 'quasqueton_zelligar_lab',
    name: 'Zelligar’s Workroom & Lab',
    title: 'Areas VIII–IX · Curiosities & Glassware',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Dusty oak benches groan under forty labeled chemical jars. On the center stand sits a large stoppered glass bell-jar containing a motionless, lifelike black cat—beside a swirling smoked-glass bottle.',
        choices: [
          {
            label: 'Unstopper the glass bell-jar holding the Black Cat',
            tag: 'Curious',
            tone: 'gold',
            condition: { notFlag: 'quasqueton_black_cat' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_black_cat', value: true },
              { type: 'give_gold', amount: 45 },
              { type: 'log', text: 'MEOW!! The black cat springs to life the instant air hits its whiskers, bolts out the door, and knocks loose a 45 GP silver coin pouch!', tone: 'gold' },
            ],
            nextNodeId: 'cat',
          },
          {
            label: 'Uncork the swirling smoked-glass bottle',
            tag: 'Test Bottle',
            tone: 'danger',
            condition: { notFlag: 'quasqueton_laughing_gas' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_laughing_gas', value: true },
              { type: 'status_party', status: 'laughing', rounds: 3, message: 'LAUGHING GAS!! Hysterical giggles seize the whole party (3 turns)—and your echoing cackles attract monsters!' },
              { type: 'summon_wandering', message: 'Your echoing laughter draws a wandering patrol straight down the corridor!' },
            ],
            nextNodeId: 'gas',
          },
          {
            label: 'Sort the 40 arcane chemical jars for intact potions',
            tag: 'Magic-User / Elf',
            tone: 'magic',
            condition: { hasClass: 'magic-user', notFlag: 'quasqueton_lab_salvage' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_lab_salvage', value: true },
              { type: 'give_item', itemId: 'potion_invisibility' },
            ],
            nextNodeId: 'salvage',
          },
          {
            label: 'Sort the 40 arcane chemical jars for intact potions',
            tag: 'Elf',
            tone: 'magic',
            condition: { hasClass: 'elf', notFlag: 'quasqueton_lab_salvage' },
            effects: [
              { type: 'set_flag', key: 'quasqueton_lab_salvage', value: true },
              { type: 'give_item', itemId: 'potion_invisibility' },
            ],
            nextNodeId: 'salvage',
          },
          { label: 'Leave the fragile glassware alone.' },
        ],
      },
      cat: {
        id: 'cat',
        text: 'With an indignant hiss, Zelligar’s preserved black cat vaults over your boots and vanishes into the stronghold—spilling a forgotten 45 GP pouch from beneath the stand!',
        choices: [{ label: 'Check the benches again', nextNodeId: 'root' }, { label: 'Leave' }],
      },
      gas: {
        id: 'gas',
        text: 'PFFFT! Pale golden vapor billows out—every hero collapses in helpless wheezing laughter as footsteps hurry down the hall!',
        choices: [{ label: 'Bwahahaha—draw steel!' }],
      },
      salvage: {
        id: 'salvage',
        text: 'Ignoring thirty-nine dried powders and vinegar decoys, your arcane eye spots one gleaming, unspoiled vial of Zelligar’s finest elixir!',
        choices: [{ label: 'Check the benches again', nextNodeId: 'root' }, { label: 'Leave' }],
      },
    },
  },

  quasqueton_mystical_stone: {
    id: 'quasqueton_mystical_stone',
    name: 'The Mystical Stone',
    title: 'Area XLV · Glowing Mica Boulder',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'A massive twelve-foot boulder of shimmering, luminescent mica dominates this rough cavern. Faint harmonic chimes vibrate through the floor—legend says each delver who chips and tastes a tiny flake receives one permanent twist of fate.',
        choices: [
          {
            label: 'Chip a glowing shard & let every untested hero taste the Stone!',
            tag: 'Permanent d20 Roll',
            tone: 'magic',
            effects: [{ type: 'mystical_stone_roll' }],
            nextNodeId: 'tasted',
          },
          {
            label: 'Study the mica’s aura safely from a distance',
            tag: 'Lore',
            nextNodeId: 'lore',
          },
          { label: 'Step back from the humming stone.' },
        ],
      },
      lore: {
        id: 'lore',
        text: '“Wild transmutative resonance—it may permanently boost Strength, Dexterity, Intelligence, enchant your weapon, or conjure pearls... though unlucky tongues suffer temporary blindness, silence, or bizarre curses. Works once per soul!”',
        choices: [{ label: 'Back', nextNodeId: 'root' }, { label: 'Leave it be.' }],
      },
      tasted: {
        id: 'tasted',
        text: 'Iridescent sparks dance across your tongues as the Mystical Stone judges each hero in turn! Check the Adventure Log for each permanent outcome.',
        choices: [{ label: 'Marvel at the stone.' }],
      },
    },
  },

  quasqueton_exit_cave: {
    id: 'quasqueton_exit_cave',
    name: 'Hidden Hillside Exit Cave',
    title: 'Area LV · One-Way Surface Escape',
    sprite: 'prop_obstacle',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Cool pine wind and dappled daylight pour through a narrow one-way boulder cleft! From outside, the rock overhang is completely camouflaged—an ideal escape route straight back to Oakhaven with your loot.',
        choices: [
          {
            label: 'Slip out to the Oakhaven hills & return safely to Town!',
            tag: 'Return & Tally XP',
            tone: 'gold',
            effects: [
              {
                type: 'exit_to_town',
                message: 'AREA LV EXIT CAVE! You squeeze through the concealed hillside cleft and march safely back into Oakhaven with Quasqueton’s treasures!',
              },
            ],
          },
          { label: 'Not yet — stay inside the Lower Caverns.' },
        ],
      },
    },
  },

  // =========================================================================
  // B2: THE KEEP ON THE BORDERLANDS — Keep NPCs, Wilds & Caves of Chaos Setpieces
  // =========================================================================

  b2_castellan: {
    id: 'b2_castellan',
    name: 'The Castellan',
    title: 'Commander of the Borderlands Keep',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'borderlands_keep',
    buildingId: 'watch',
    fallbackBuildingId: 'tavern',
    questIds: ['quest_b2_minotaur', 'quest_b2_shrine_of_chaos'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b2_shrine_of_chaos', status: 'completed' } }, nodeId: 'turnin_shrine' },
      { condition: { questStatus: { questId: 'quest_b2_minotaur', status: 'completed' } }, nodeId: 'turnin_minotaur' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A broad-shouldered lord in gleaming Plate +1 surveys the battlements from the Inner Bailey. “Welcome to the Keep on the Borderlands! Beyond our walls lie the Caves of Chaos—eleven festering lairs of competing tribes and a dark Chaos Shrine at the canyon’s crest.”',
        choices: [
          {
            label: '“Commission us to hunt the Minotaur of the High Labyrinth!”',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b2_minotaur', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b2_minotaur' }],
            nextNodeId: 'accepted_minotaur',
          },
          {
            label: '“We will breach the Shrine of Evil Chaos and slay its High Priest!”',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b2_shrine_of_chaos', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b2_shrine_of_chaos' }],
            nextNodeId: 'accepted_shrine',
          },
          {
            label: '“We rescued Master Varon & his wife from the Hobgoblins — request Inner Bailey Stipend!”',
            tag: '+100 GP Stipend',
            tone: 'gold',
            condition: { flag: 'b2_merchant_rescued', notFlag: 'b2_castellan_stipend_claimed' },
            effects: [
              { type: 'set_flag', key: 'b2_castellan_stipend_claimed', value: true },
              { type: 'give_gold', amount: 100 },
              { type: 'give_torches', amount: 4 },
              { type: 'log', text: 'INNER BAILEY HONORS! The Castellan awards your band a 100 GP Royal Stipend & 4 dry torches for rescuing the Keep Merchant!', tone: 'gold' },
            ],
            nextNodeId: 'stipend',
          },
          { label: '“What advice can you offer on the Caves of Chaos?”', nextNodeId: 'advice' },
          { label: 'Salute the Castellan and depart.' },
        ],
      },
      accepted_minotaur: {
        id: 'accepted_minotaur',
        text: '“Wise blades stay near the lower ravine first—Kobolds and Orcs—before scaling the High Rim to the Minotaur’s confusing maze. Bring back its head!”',
        choices: [{ label: 'For the Realm!' }],
      },
      accepted_shrine: {
        id: 'accepted_shrine',
        text: '“That dark temple at the canyon’s top directs the chaos tribes from the shadows. Watch for undead guards—and beware the Great Iron Bell inside!”',
        choices: [{ label: 'We will topple their altar.' }],
      },
      stipend: {
        id: 'stipend',
        text: '“You’ve earned the freedom of the Inner Bailey! Take 100 GP from the Keep treasury and fresh torches—the Realm owes you a debt.”',
        choices: [{ label: 'Honor to serve, my Lord.' }],
      },
      advice: {
        id: 'advice',
        text: '“Remember that the ravine tribes despise one another—Orcs feud with Orcs, Hobgoblins pilfer from Goblins, and a greedy Ogre sells his club to the highest bidder. Use your wits as much as steel!”',
        choices: [{ label: 'Back', nextNodeId: 'root' }, { label: 'Understood.' }],
      },
      turnin_minotaur: {
        id: 'turnin_minotaur',
        text: '“The Eater of Men is slain! Our patrols can breathe again along the northern cliffs. Accept this bounty and our finest war-spear!”',
        choices: [
          {
            label: 'Claim Reward (450 GP, 350 XP each & Minotaur’s War Spear +1)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b2_minotaur' }],
            nextNodeId: 'root',
          },
        ],
      },
      turnin_shrine: {
        id: 'turnin_shrine',
        text: '“By Law and Light—the High Priest of Evil Chaos is dead! Bells ring from every tower of the Keep tonight. Take the Castellan’s grand bounty and Plate Mail +1!”',
        choices: [
          {
            label: 'Claim Reward (900 GP, 650 XP each & Plate Mail +1)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b2_shrine_of_chaos' }],
            nextNodeId: 'root',
          },
        ],
      },
    },
  },

  b2_curate: {
    id: 'b2_curate',
    name: 'The Keep Curate',
    title: 'High Cleric of the Keep Chapel',
    sprite: 'cleric',
    attitude: 'Friendly',
    townId: 'borderlands_keep',
    buildingId: 'temple',
    questIds: ['quest_b2_mad_hermit'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b2_mad_hermit', status: 'completed' } }, nodeId: 'turnin_hermit' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'The silver-haired Curate lowers his voice beside the stained-glass altar. “Law bless you, travelers. Troubling omens haunt our northern woods—and I confess, a certain visiting priest staying at the Tavern gives me a cold shiver.”',
        choices: [
          {
            label: '“Tell us about the trouble in the Borderlands Wilds.”',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b2_mad_hermit', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b2_mad_hermit' }],
            nextNodeId: 'accepted_hermit',
          },
          {
            label: '“Why do you distrust the visiting priest (Brother Malvyn)?”',
            nextNodeId: 'warn_priest',
          },
          { label: 'Thank the Curate.' },
        ],
      },
      accepted_hermit: {
        id: 'accepted_hermit',
        text: '“Travelers vanish near a hollow oak north of the Keep—rumor speaks of a Mad Hermit who greets folk like a holy man while a mountain lion stalks overhead. Clear the Wilds and return!”',
        choices: [{ label: 'We’ll scout the Wilds.' }],
      },
      warn_priest: {
        id: 'warn_priest',
        text: '“Everyone praises his jovial manner, yet his two acolytes never speak a single word—and he seems far too eager to accompany inexperienced adventurers into the Caves of Chaos! Keep your eyes open if he offers to join you.”',
        choices: [{ label: 'Back', nextNodeId: 'root' }, { label: 'We’ll heed your warning.' }],
      },
      turnin_hermit: {
        id: 'turnin_hermit',
        text: '“Praise the Light—the Mad Hermit’s reign of terror in the northern woods is over! Take this gold and a rare Potion of Invisibility from the Chapel vaults.”',
        choices: [
          {
            label: 'Claim Reward (240 GP, 200 XP each & Potion of Invisibility)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b2_mad_hermit' }],
            nextNodeId: 'root',
          },
        ],
      },
    },
  },

  b2_jovial_priest_7b: {
    id: 'b2_jovial_priest_7b',
    name: 'Brother Malvyn',
    title: 'Jovial Visiting Priest (Area 7b)',
    sprite: 'cleric',
    attitude: 'Friendly',
    townId: 'borderlands_keep',
    buildingId: 'tavern',
    appearCondition: { notFlag: 'b2_priest_7b_gone' },
    nodes: {
      root: {
        id: 'root',
        text: 'A rosy-cheeked priest in polished Plate +1 and Shield +1 raises an ale flagon with a warm laugh. “Heading for the Caves of Chaos, friends? I despise evil above all things! Let me march beside you for FREE—my Mace +1 and spells are yours!”',
        choices: [
          {
            label: '“Welcome aboard, Brother Malvyn! Join our party!”',
            tag: 'Free Lv3 Cleric (Plate +1)',
            tone: 'gold',
            condition: { hasOpenHeroSlot: true },
            effects: [
              { type: 'set_flag', key: 'b2_priest_7b_gone', value: true },
              { type: 'recruit_traitor', heroClass: 'cleric', name: 'Brother Malvyn', level: 3, traitorId: 'keep_evil_priest_7b' },
            ],
            nextNodeId: 'joined',
          },
          {
            label: '“The Curate warned us about you—why do your acolytes never speak?”',
            nextNodeId: 'deflect',
          },
          { label: '“No thanks—we prefer to travel with folk we know.”' },
        ],
      },
      joined: {
        id: 'joined',
        text: 'Malvyn’s smile widens just a fraction too far. “Splendid! Lead the way straight into the Caves of Chaos—I shall watch your backs… very closely.”',
        choices: [{ label: 'Onward!' }],
      },
      deflect: {
        id: 'deflect',
        text: 'He chuckles smoothly. “Merely a pious vow of silence until they earn priestly robes! Pay no mind to old gossips—my offer stands if you have an open spot in your band.”',
        choices: [{ label: 'Back', nextNodeId: 'root' }, { label: 'Leave him be.' }],
      },
    },
  },

  b2_rescued_merchant: {
    id: 'b2_rescued_merchant',
    name: 'Master Varon & Lady Clara',
    title: 'Rescued Keep Guild Merchant',
    sprite: 'halfling',
    attitude: 'Friendly',
    townId: 'borderlands_keep',
    buildingId: 'tavern',
    appearCondition: { flag: 'b2_merchant_rescued' },
    nodes: {
      root: {
        id: 'root',
        text: 'The plump merchant beams beside his smiling wife. “Our saviors! Those Hobgoblins were minutes from tossing us into the banquet pot! Let us repay our debt!”',
        choices: [
          {
            label: 'Accept Master Varon’s 100 GP Guild Reward & Lady Clara’s Dagger +1',
            tag: '+100 GP · Dagger +1',
            tone: 'gold',
            condition: { notFlag: 'b2_merchant_reward_claimed' },
            effects: [
              { type: 'set_flag', key: 'b2_merchant_reward_claimed', value: true },
              { type: 'give_gold', amount: 100 },
              { type: 'give_item', itemId: 'b2_merchant_dagger_1' },
              { type: 'log', text: 'Master Varon pays 100 GP and Lady Clara gifts you her heirloom Keep Merchant’s Dagger +1!', tone: 'gold' },
            ],
            nextNodeId: 'thanked',
          },
          { label: 'Wish the couple well.' },
        ],
      },
      thanked: {
        id: 'thanked',
        text: '“Be sure to speak with the Castellan as well—we told him of your bravery and he’s opened Inner Bailey honors to your band!”',
        choices: [{ label: 'Safe journeys!' }],
      },
    },
  },

  b2_mad_hermit_npc: {
    id: 'b2_mad_hermit_npc',
    name: 'Wild-Eyed Forest Hermit',
    title: 'Area 4 · Hollow Oak Recluse',
    sprite: 'bandit',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'A ragged, wild-bearded man steps out from a massive hollow oak with arms raised peacefully. “Blessings of the woods, kind travelers! Step closer to my humble fire—pay no mind to the branches rustling overhead…”',
        choices: [
          {
            label: 'Step closer and accept his hospitality',
            tag: 'Trust Him',
            tone: 'danger',
            effects: [
              { type: 'remove_dungeon_npc' },
              { type: 'damage_party', amount: 3, source: 'Mad Hermit Backstab' },
              { type: 'spawn_boss', bossId: 'b2_mad_hermit', message: 'AMBUSH!! The Mad Hermit cackles, slashing from behind (-3 HP) as his pet MOUNTAIN LION leaps from the oak boughs!' },
            ],
          },
          {
            label: 'Spot the crouching lion above & draw steel first!',
            tag: 'Strike First',
            tone: 'gold',
            effects: [
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b2_mad_hermit', message: 'You catch the Mad Hermit reaching for a hidden Dagger +1—he shrieks and lunges alongside his Mountain Lion!' },
            ],
          },
          { label: 'Back slowly out of the clearing.' },
        ],
      },
    },
  },

  b2_ogre_parley: {
    id: 'b2_ogre_parley',
    name: 'Gorg, The Mercenary Ogre',
    title: 'Area E-22 · Caves of Chaos Sellsword',
    sprite: 'ogre',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b2_ogre_truce' }, nodeId: 'allied' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A colossal ogre draped in bearskins rests atop a leather sack, hefting a tree-trunk club. “Heh! Little pink-skins! Goblins toss Gorg 20 gold when they yell ‘Bree-yark!’ You pay MORE than tiny goblins—or Gorg smash you flat!”',
        choices: [
          {
            label: '“Here’s 30 GP—outbidding the Goblins! Let us pass in peace.”',
            tag: '30 GP · Outbid Truce',
            tone: 'gold',
            condition: { minGold: 30 },
            effects: [
              { type: 'spend_gold', amount: 30 },
              { type: 'set_flag', key: 'b2_ogre_truce', value: true },
              { type: 'truce_faction', faction: 'giant' },
              { type: 'log', text: 'Gorg bites a gold coin, grins widely, and agrees to ignore the Goblins’ next bribe!', tone: 'gold' },
            ],
            nextNodeId: 'truce',
          },
          {
            label: '“Take 3 Iron Rations—better than stale Goblin cheese!”',
            tag: '3 Rations · Truce',
            tone: 'gold',
            condition: { minRations: 3 },
            effects: [
              { type: 'spend_rations', amount: 3 },
              { type: 'set_flag', key: 'b2_ogre_truce', value: true },
              { type: 'truce_faction', faction: 'giant' },
              { type: 'log', text: 'Gorg gobbles the Iron Rations happily and declares a truce!', tone: 'gold' },
            ],
            nextNodeId: 'truce',
          },
          {
            label: '“Here’s 50 GP — go smash the Goblin & Hobgoblin lairs for us!”',
            tag: '50 GP · Hire Ogre',
            tone: 'magic',
            condition: { minGold: 50 },
            effects: [
              { type: 'spend_gold', amount: 50 },
              { type: 'set_flag', key: 'b2_ogre_truce', value: true },
              { type: 'incite_faction', faction: 'giant', targetFaction: 'goblinoid' },
              { type: 'log', text: 'HIRED! Gorg pockets 50 GP, roars happily, and stomps off to bash Goblinoids!', tone: 'gold' },
            ],
            nextNodeId: 'hired',
          },
          {
            label: '“We don’t bribe brutes. Draw steel!”',
            tag: 'Attack',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
        ],
      },
      truce: {
        id: 'truce',
        text: '“Gorg likes rich pink-skins! Keep hands off Gorg’s bear-bed and Gorg stays right here.”',
        choices: [{ label: 'Fair deal, Gorg.' }],
      },
      hired: {
        id: 'hired',
        text: '“BWAHAHA! FIFTY GOLD! GORG SMASH GOBLINS NOW!”',
        choices: [{ label: 'Go get ’em, Gorg!' }],
      },
      allied: {
        id: 'allied',
        text: '“Gorg remembers deal. Keep walking, pink-skins—don’t touch Gorg’s sacks.”',
        choices: [
          {
            label: '“Actually, time to fight!”',
            tag: 'Break Truce',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          { label: 'Carry on, Gorg.' },
        ],
      },
    },
  },

  b2_hobgoblin_prisoners: {
    id: 'b2_hobgoblin_prisoners',
    name: 'Torture Chamber Prisoners',
    title: 'Area F-24 · Six Chained Captives',
    sprite: 'prop_obstacle',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'You lift the rusted cell keys from the wall peg. Six bruised captives peer up from their chains: a plump Keep Merchant & his Wife, two battered Men-at-Arms, a glaring Orc captive, and a foaming, wild-eyed Gnoll!',
        choices: [
          {
            label: 'Unchain Master Varon the Keep Merchant & his Wife Clara',
            tag: 'Rescue · Keep Reward',
            tone: 'gold',
            condition: { notFlag: 'b2_merchant_rescued' },
            effects: [
              { type: 'set_flag', key: 'b2_merchant_rescued', value: true },
              { type: 'log', text: 'RESCUED! Master Varon & Lady Clara hurry safely back toward the Borderlands Keep — visit them at the Keep Tavern for 100 GP, Dagger +1 & Castellan honors!', tone: 'gold' },
            ],
            nextNodeId: 'merchant_freed',
          },
          {
            label: 'Free the two Men-at-Arms & invite one to serve as a loyal Porter (0 GP)',
            tag: 'Free Hireling',
            tone: 'gold',
            condition: { notFlag: 'b2_guard_freed' },
            effects: [
              { type: 'set_flag', key: 'b2_guard_freed', value: true },
              { type: 'recruit_hireling', role: 'porter', name: 'Rowan (Freed Guard)' },
            ],
            nextNodeId: 'guard_freed',
          },
          {
            label: 'Free the captive Orc in exchange for the Hobgoblins’ secret tunnel',
            tag: 'Reveal Secrets',
            tone: 'magic',
            condition: { notFlag: 'b2_orc_captive_freed' },
            effects: [
              { type: 'set_flag', key: 'b2_orc_captive_freed', value: true },
              { type: 'reveal_secrets' },
              { type: 'log', text: 'The freed Orc grunts a harsh thanks, kicks open the secret Goblin-Hobgoblin food-raid passage, and bolts into the dark!', tone: 'gold' },
            ],
            nextNodeId: 'orc_freed',
          },
          {
            label: 'Unchain the wild-eyed, foaming Gnoll (#5)',
            tag: 'Dangerous!',
            tone: 'danger',
            condition: { notFlag: 'b2_crazy_gnoll_freed' },
            effects: [
              { type: 'set_flag', key: 'b2_crazy_gnoll_freed', value: true },
              { type: 'log', text: 'BAD IDEA!! The crazed Gnoll snatches up a torture iron the instant his chains drop and lunges at YOU!', tone: 'danger' },
              { type: 'spawn_monsters', kind: 'gnoll', count: 1, name: 'Crazed Captive Gnoll' },
            ],
          },
          { label: 'Step back from the chains.' },
        ],
      },
      merchant_freed: {
        id: 'merchant_freed',
        text: '“Bless you! Look for us at The Keep Tavern—100 GP and my wife’s Dagger +1 are yours, and we’ll speak to the Castellan on your behalf!”',
        choices: [{ label: 'Check the other prisoners', nextNodeId: 'root' }, { label: 'Leave' }],
      },
      guard_freed: {
        id: 'guard_freed',
        text: '“You saved our necks! I’ll carry your packs for free while his mate escorts Master Varon back to the Keep!”',
        choices: [{ label: 'Check the other prisoners', nextNodeId: 'root' }, { label: 'Leave' }],
      },
      orc_freed: {
        id: 'orc_freed',
        text: 'The scarred Orc snarls toward the Hobgoblins, points out the concealed passages on this level, and dashes off toward the Ravine!',
        choices: [{ label: 'Check the other prisoners', nextNodeId: 'root' }, { label: 'Leave' }],
      },
    },
  },

  b2_bugbear_slaves: {
    id: 'b2_bugbear_slaves',
    name: 'Bugbear Slave Pens',
    title: 'Areas H-40 & H-41 · Iron-Barred Cages',
    sprite: 'prop_obstacle',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Behind heavy padlocked bars huddle battered captives slated to be traded to the Minotaur: a stout Dwarf Veteran, an Elven Scout, a beaten Rebel Bugbear, and a wild-haired 4th-level Berserker rattling his chains!',
        choices: [
          {
            label: 'Free the Dwarf Warrior (Lv 2 Dwarf joins your party or Keep Tavern!)',
            tag: 'Recruit Lv2 Dwarf',
            tone: 'gold',
            condition: { notFlag: 'b2_dwarf_slave_freed' },
            effects: [
              { type: 'set_flag', key: 'b2_dwarf_slave_freed', value: true },
              { type: 'recruit_hero', heroClass: 'dwarf', name: 'Thorek (Freed)', level: 2 },
            ],
            nextNodeId: 'dwarf_freed',
          },
          {
            label: 'Free the Elven Scout (Lv 2 Elf joins your party or Keep Tavern!)',
            tag: 'Recruit Lv2 Elf',
            tone: 'gold',
            condition: { notFlag: 'b2_elf_slave_freed' },
            effects: [
              { type: 'set_flag', key: 'b2_elf_slave_freed', value: true },
              { type: 'recruit_hero', heroClass: 'elf', name: 'Lyra (Freed)', level: 2 },
            ],
            nextNodeId: 'elf_freed',
          },
          {
            label: 'Free the Rebel Bugbear — he knows the secret door to the Minotaur!',
            tag: 'Reveal Secret Passage',
            tone: 'magic',
            condition: { notFlag: 'b2_rebel_bugbear_freed' },
            effects: [
              { type: 'set_flag', key: 'b2_rebel_bugbear_freed', value: true },
              { type: 'reveal_secrets' },
              { type: 'log', text: 'The Rebel Bugbear snarls at his former chief, shoves open the secret passage into the Minotaur’s vault, and charges off!', tone: 'gold' },
            ],
            nextNodeId: 'rebel_freed',
          },
          {
            label: 'Unlock the foaming, wild-eyed Berserker Hero (#41)',
            tag: 'Unstable!',
            tone: 'danger',
            condition: { notFlag: 'b2_berserker_slave_freed' },
            effects: [
              { type: 'set_flag', key: 'b2_berserker_slave_freed', value: true },
              { type: 'log', text: 'BLOOD-MADNESS!! The enslaved Berserker grabs an iron bar and attacks everyone in sight—including YOU!', tone: 'danger' },
              { type: 'spawn_monsters', kind: 'berserker', count: 1, name: 'Blood-Mad Berserker' },
            ],
          },
          { label: 'Step back from the cages.' },
        ],
      },
      dwarf_freed: {
        id: 'dwarf_freed',
        text: '“By my beard, I owe ye me life! Hand me an axe and let’s crack some bugbear skulls!”',
        choices: [{ label: 'Check the other cages', nextNodeId: 'root' }, { label: 'Move on' }],
      },
      elf_freed: {
        id: 'elf_freed',
        text: '“Thank the stars! My bow and spells are yours until these caves are purged.”',
        choices: [{ label: 'Check the other cages', nextNodeId: 'root' }, { label: 'Move on' }],
      },
      rebel_freed: {
        id: 'rebel_freed',
        text: 'The scarred Bugbear points straight to the concealed rock slab leading into the Minotaur’s rear treasury before vanishing down the hall!',
        choices: [{ label: 'Check the other cages', nextNodeId: 'root' }, { label: 'Move on' }],
      },
    },
  },

  b2_gnoll_ale_barrel: {
    id: 'b2_gnoll_ale_barrel',
    name: 'Leaking Cask of Fine Ale',
    title: 'Area J-48 · Gnoll Storeroom',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'A tapped oak keg of extraordinarily fragrant Dwarven stout trickles foam onto the flagstones. The aroma is almost irresistibly tempting…',
        choices: [
          {
            label: 'Drink deep from the leaking cask!',
            tag: '+2 HP · Drunk!',
            tone: 'danger',
            condition: { notFlag: 'b2_gnoll_ale_drunk' },
            effects: [
              { type: 'set_flag', key: 'b2_gnoll_ale_drunk', value: true },
              { type: 'heal_party', amount: 2 },
              { type: 'status_party', status: 'stenched', rounds: 4, message: 'WHOA—POTENT ALE! Everyone feels merry (+2 HP, -2 ATK for 4 turns) and starts singing loud tavern ballads!' },
              { type: 'summon_wandering', message: 'Your drunken singing echoes down the Gnoll corridors, attracting monsters!' },
            ],
            nextNodeId: 'drunk',
          },
          { label: 'Resist temptation and keep your wits sharp.' },
        ],
      },
      drunk: {
        id: 'drunk',
        text: 'Hic! Best ale on the Borderlands—though your boots feel heavy and footsteps are hurrying down the corridor!',
        choices: [{ label: 'Steady your blades!' }],
      },
    },
  },

  b2_chaos_robes: {
    id: 'b2_chaos_robes',
    name: 'Chaos Cult Robes & Amulets',
    title: 'Area K-54 · Acolytes’ Chamber',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Rusty-red cultist cowls and bronze skull amulets hang neatly on iron pegs. The Shrine’s mindless Skeletons & Zombies are enchanted never to attack anyone wearing this garb!',
        choices: [
          {
            label: 'Don the Chaos Robes & Amulets (Disguise past Undead Guards!)',
            tag: 'Equip Disguise',
            tone: 'magic',
            effects: [
              {
                type: 'set_disguise',
                disguise: 'chaos_cult',
                message: 'DISGUISED AS CHAOS CULTISTS! Shrine Undead & Acolyte Guards will let you walk right past—until you attack, ring the Great Bell, or face the High Priest!',
              },
            ],
            nextNodeId: 'disguised',
          },
          {
            label: 'Remove the Chaos Robes',
            effects: [{ type: 'set_disguise', disguise: null, message: 'You shed the dusty Chaos cult robes.' }],
          },
          { label: 'Leave the unholy garments hanging.' },
        ],
      },
      disguised: {
        id: 'disguised',
        text: 'You pull the crimson cowls low over your helms and clasp the skull medallions. Keep your weapons sheathed around the Skeleton & Zombie guards!',
        choices: [{ label: 'Walk boldly into the Shrine.' }],
      },
    },
  },

  b2_evil_chapel: {
    id: 'b2_evil_chapel',
    name: 'Chapel of Evil Chaos',
    title: 'Area K-55 · Blood-Stained Altar',
    sprite: 'prop_shrine',
    attitude: 'Hostile',
    nodes: {
      root: {
        id: 'root',
        text: 'Four priceless ancient bronze vessels sit upon a red-veined stone altar beneath a tapestry of a skull-faced blood moon. A wicked compulsion whispers at the back of your mind to claim them…',
        choices: [
          {
            label: 'Topple the profane altar & sanctify the Chapel (Cleric / Lawful)',
            tag: '+250 GP Bounty · Safe',
            tone: 'gold',
            condition: { notFlag: 'b2_chapel_resolved' },
            effects: [
              { type: 'set_flag', key: 'b2_chapel_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'heal_party', amount: 4 },
              { type: 'give_gold', amount: 250 },
              { type: 'log', text: 'SANCTIFIED! Smashing the profane vessels shatters the dark aura (+4 HP & 250 GP salvage)!', tone: 'gold' },
            ],
            nextNodeId: 'sanctified',
          },
          {
            label: 'Greedily pocket the cursed vessels & Crimson Skull Medallion!',
            tag: 'Amulet +1 · CURSED!',
            tone: 'danger',
            condition: { notFlag: 'b2_chapel_resolved' },
            effects: [
              { type: 'set_flag', key: 'b2_chapel_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_item', itemId: 'b2_amulet_prot_good' },
              { type: 'curse_party' },
            ],
            nextNodeId: 'cursed',
          },
          { label: 'Leave the foul altar untouched.' },
        ],
      },
      sanctified: {
        id: 'sanctified',
        text: 'The blood-moon tapestry tears to ash as the vessels shatter—a warm light steadies your hearts!',
        choices: [{ label: 'Press deeper into the Shrine.' }],
      },
      cursed: {
        id: 'cursed',
        text: 'Ice floods your veins as your fingers close around the crimson amulet—darkness marks your souls (-1 ATK/Saves until purged at a Town Chapel)!',
        choices: [{ label: 'Pocket the sinister prize.' }],
      },
    },
  },

  b2_cell_medusa_prompt: {
    id: 'b2_cell_medusa_prompt',
    name: 'Captive “Fair Maiden”',
    title: 'Area K-64 · Locked Iron Cell',
    sprite: 'medusa',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b2_medusa_revealed' }, nodeId: 'empty' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Through the cell bars, a slender woman in torn silk sobs from a shadowed corner, keeping her face turned away. “Please, brave heroes—the evil priest chained me here! Unlock my cell and look upon my gratitude!”',
        choices: [
          {
            label: 'Unlock the cell door & rush in to rescue the Fair Maiden!',
            tag: 'Open Cell',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b2_medusa_revealed', value: true },
              { type: 'mark_prop_used' },
              { type: 'spawn_boss', bossId: 'b2_cell_medusa', message: 'IT’S A MEDUSA!! She whips around with hissing snakes for hair—AVERT YOUR EYES! (Her Stone-to-Flesh Potion sits in the chest behind her!)' },
            ],
          },
          {
            label: 'Peer cautiously with a polished shield / averted gaze first',
            tag: 'Cautious Inspection',
            tone: 'gold',
            nextNodeId: 'spotted',
          },
          { label: 'Leave the iron cell bolted shut.' },
        ],
      },
      spotted: {
        id: 'spotted',
        text: 'In the reflection of your polished steel you glimpse writhing green vipers coiling beneath her hood—this is NO maiden, it’s a captive MEDUSA! You spot a Potion of Stone to Flesh gleaming in the cell coffer behind her.',
        choices: [
          {
            label: 'Fight her with eyes averted to claim the Potion of Stone to Flesh!',
            tag: 'Engage Medusa',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b2_medusa_revealed', value: true },
              { type: 'mark_prop_used' },
              { type: 'spawn_boss', bossId: 'b2_cell_medusa', message: 'You brace your shields and confront the Captive Medusa head-on!' },
            ],
          },
          { label: 'Smart move — keep the iron cell locked!' },
        ],
      },
      empty: {
        id: 'empty',
        text: 'Only snapped chains and stone dust remain inside Prison Cell 64.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  // =========================================================================
  // B3: PALACE OF THE SILVER PRINCESS (1981 GREEN COVER) — NPCS, PUZZLES & 3-PATH FINALE
  // =========================================================================

  lyra_protector_b3: {
    id: 'lyra_protector_b3',
    name: 'Lyra of the Protectors',
    title: 'Faerie Emissary of Haven',
    sprite: 'elf',
    attitude: 'Friendly',
    townId: 'ironford_keep',
    buildingId: 'tavern',
    questIds: ['quest_b3_eye_of_arik', 'quest_b3_catharandamus'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b3_eye_of_arik', status: 'completed' } }, nodeId: 'turnin_eye' },
      { condition: { questStatus: { questId: 'quest_b3_catharandamus', status: 'completed' } }, nodeId: 'turnin_cleric' },
      { condition: { flag: 'b3_eye_destroyed' }, nodeId: 'haven_saved' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A silver-cloaked emissary leans across a quiet corner table, faint emerald starlight glinting in her eyes. “Up in the Thunder Mountains north of Ironford lies the white-marble Palace of the Silver Princess. A cursed ruby—the Eye of Arik—has frozen Princess Argenta’s court to stone and trapped her inside the gem!”',
        choices: [
          {
            label: 'Accept Quest: Shatter the Eye of Arik (Save Princess Argenta & Haven!)',
            tag: 'B3 Quest · Lv 1–3',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b3_eye_of_arik', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b3_eye_of_arik' }],
            nextNodeId: 'eye_brief',
          },
          {
            label: 'Accept Bounty: End Catharandamus, Evil Cleric of Arik',
            tag: '350 GP + Potion',
            tone: 'danger',
            condition: { questStatus: { questId: 'quest_b3_catharandamus', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b3_catharandamus' }],
            nextNodeId: 'cleric_brief',
          },
          {
            label: '“How can a mortal band destroy an ancient Demon’s Eye?”',
            nextNodeId: 'advice',
          },
          { label: 'We’ll ride north when our packs are ready.' },
        ],
      },
      eye_brief: {
        id: 'eye_brief',
        text: '“Our kin hold a breach open through the crimson Ruby Glow so you may enter and return freely. Seek the Clue Poem inside the Palace—THREE different paths can smash the Eye! And heed this warning: loot the monsters’ hoards if you wish, but do NOT pilfer Princess Argenta’s personal royal chambers!”',
        choices: [{ label: 'We swear to guard our honor and free Haven!' }],
      },
      cleric_brief: {
        id: 'cleric_brief',
        text: '“The evil cleric Catharandamus teleported into the Upper Palace’s Summoning Room to call Arik forth—and his bodyguard Alha is a fierce werewolf! Bring silvered or enchanted steel.”',
        choices: [{ label: 'We’ll bring silver and steel.' }],
      },
      advice: {
        id: 'advice',
        text: '“Three legends shatter the Eye of Arik: Rowena’s three crystal notes on the Ice Harp, two Silver Dragon Statuettes to free the white dragon Ariksbane, or Arik’s own Ruby Sword. Watch for illusions—not every foe in the marble halls is solid flesh!”',
        choices: [{ label: 'Thank you, Lyra.' }],
      },
      turnin_eye: {
        id: 'turnin_eye',
        text: 'Lyra clasps your hands with radiant joy! “The Ruby Glow has vanished from the Thunder Mountains! Haven sings your names across the valley—accept the Protectors’ gratitude and bounty!”',
        choices: [
          {
            label: 'Claim Quest Reward (400 GP + 500 XP each!)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b3_eye_of_arik' }],
            nextNodeId: 'haven_saved',
          },
        ],
      },
      turnin_cleric: {
        id: 'turnin_cleric',
        text: '“Catharandamus has fallen! Without his dark chanting, Arik’s grip over the Summoning Room is broken forever. Take this bounty and vial of mist.”',
        choices: [
          {
            label: 'Claim Bounty (350 GP + Potion of Invisibility)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b3_catharandamus' }],
            nextNodeId: 'root',
          },
        ],
      },
      haven_saved: {
        id: 'haven_saved',
        text: '“Peace returns to Haven and the white towers of Princess Argenta’s Palace shine bright beneath the mountain sun. Farewell, heroes!”',
        choices: [{ label: 'May the valley prosper.' }],
      },
    },
  },

  b3_white_ape: {
    id: 'b3_white_ape',
    name: 'Chained White Ape (Room 11)',
    title: 'Starving Cavern Guardian',
    sprite: 'white_ape',
    attitude: 'Wary',
    entryRules: [
      { condition: { flag: 'b3_white_ape_resolved' }, nodeId: 'done' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A broad-shouldered White Ape rattles its heavy collar-chain in the marble cavern entrance, baring fangs while eyeing your haversacks hungrily.',
        choices: [
          {
            label: 'Toss 1 Ration to the starving White Ape',
            tag: '1 Ration · Peaceful',
            tone: 'gold',
            condition: { minRations: 1 },
            effects: [
              { type: 'spend_rations', amount: 1 },
              { type: 'set_flag', key: 'b3_white_ape_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'The White Ape catches your ration, grunts happily, and gestures toward the oaken cabinet north of here (where a Gold Key hides)!', tone: 'good' },
            ],
            nextNodeId: 'fed',
          },
          {
            label: 'Draw steel and fight the chained beast!',
            tag: 'Combat',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b3_white_ape_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'spawn_monsters', kind: 'white_ape', count: 1, name: 'Chained White Ape' },
            ],
          },
          { label: 'Back away quietly for now.' },
        ],
      },
      fed: {
        id: 'fed',
        text: 'Munching gratefully, the White Ape settles onto the cool stone and taps a furry knuckle toward the north archway—safe passage is yours!',
        choices: [{ label: 'Good beast. Carry on.' }],
      },
      done: {
        id: 'done',
        text: 'The cavern archway is clear; only scattered iron links lie on the marble.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b3_pink_pedestal: {
    id: 'b3_pink_pedestal',
    name: 'Silverheart’s Pink Pedestal (Room 14)',
    title: 'Protector’s Warning',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [
      { condition: { flag: 'b3_pendant_taken' }, nodeId: 'empty' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A delicate filigreed Silver Heart Pendant rests atop a rose-marble pedestal. Suddenly a shimmering emerald Protector-face blooms in the air above it and whispers urgently: “BEWARE! Touch not Silverheart’s folly!”',
        choices: [
          {
            label: 'Heed the Protector’s emerald warning and leave it untouched.',
            tag: 'Wise Choice',
            tone: 'gold',
            nextNodeId: 'wise',
          },
          {
            label: 'Ignore the warning and snatch the Silver Heart Pendant anyway!',
            tag: 'Save vs Spells',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b3_pendant_taken', value: true },
              { type: 'mark_prop_used' },
              { type: 'check_pendant_curse' },
              { type: 'give_item', itemId: 'b3_cursed_pendant' },
            ],
            nextNodeId: 'taken',
          },
        ],
      },
      wise: {
        id: 'wise',
        text: 'The emerald face nods in quiet approval and dissolves into warm starlight—sparing your party from Silverheart’s dark curse.',
        choices: [{ label: 'Trust the Protectors.' }],
      },
      taken: {
        id: 'taken',
        text: 'The emerald warning fades in sorrow as you wrap the cold, cursed silver trinket into your pack.',
        choices: [{ label: 'Step away from the pedestal.' }],
      },
      empty: {
        id: 'empty',
        text: 'The rose-marble pedestal stands bare and silent.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b3_mosaic_room: {
    id: 'b3_mosaic_room',
    name: 'Mosaic Keyhole & Black Knight (Room 15)',
    title: 'Ellis’s Secret Vault',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [
      { condition: { flag: 'b3_mosaic_solved' }, nodeId: 'solved' },
      { condition: { flag: 'b3_black_knight_active' }, nodeId: 'black_knight' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A dazzling floor mosaic depicts Ellis the Strong riding the white dragon Ariksbane. Set dead-center in the marble is a glowing golden keyhole!',
        choices: [
          {
            label: 'Insert the Large Gold Key of Haven into the glowing keyhole!',
            tag: 'Gold Key',
            tone: 'magic',
            condition: { hasKey: 'b3_gold_key' },
            effects: [
              { type: 'set_flag', key: 'b3_black_knight_active', value: true },
              { type: 'log', text: 'CLICK! The mosaic slides aside, revealing a glowing silver longsword—and a towering BLACK KNIGHT materializes before the niche!', tone: 'magic' },
            ],
            nextNodeId: 'black_knight',
          },
          {
            label: 'Try forcing the keyhole with lockpicks or a crowbar',
            tag: 'Trap Risk!',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 4, source: 'Mosaic Ceiling Slab' },
              { type: 'log', text: 'CRAAASH!! The wrong tool trips a weighted marble slab overhead (-4 HP to the party)! Seek the Large Gold Key first!', tone: 'danger' },
            ],
            nextNodeId: 'wrong_key',
          },
          { label: 'Step back and search for the matching Gold Key first.' },
        ],
      },
      wrong_key: {
        id: 'wrong_key',
        text: 'Dust settles around the jammed slab. Only the true Large Gold Key (rumored in the oaken cabinet north of here) will safely open Ellis’s mosaic vault.',
        choices: [{ label: 'Let’s find that Gold Key.' }],
      },
      black_knight: {
        id: 'black_knight',
        text: 'A towering knight in mirror-black plate raises a blazing greatsword before the hidden niche holding Ellis’s glowing blade! Yet strange—his armored boots make ZERO sound on the stone, and he casts no shadow...',
        choices: [
          {
            label: 'Charge and slash the Black Knight with steel!',
            tag: 'Attack',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 3, source: 'Illusionary Black Knight' },
              { type: 'log', text: 'STRANGE!! Your blades slice clean through the Black Knight as if he were smoke, yet a searing phantom blow jolts your minds (-3 imaginary HP)!', tone: 'warn' },
            ],
            nextNodeId: 'black_knight_hint',
          },
          {
            label: '“He casts no shadow!” Reach out boldly & DISBELIEVE the illusion!',
            tag: 'Touch / Disbelieve',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b3_mosaic_solved', value: true },
              { type: 'mark_prop_used' },
              {
                type: 'disbelieve_illusion',
                restoreHp: 6,
                message: 'POOF!! Your hand passes straight through the Black Knight’s helm — the illusion shatters into silver sparkles, all imaginary wounds vanish, and ELLIS’S GLOWING SWORD +1 lies free for the taking!',
              },
              { type: 'give_item', itemId: 'b3_ellis_glowing_sword_1' },
            ],
            nextNodeId: 'solved',
          },
        ],
      },
      black_knight_hint: {
        id: 'black_knight_hint',
        text: 'Wait—neither blood nor steel marks the marble! The Black Knight flickers like lantern smoke whenever your weapon passes through him...',
        choices: [
          {
            label: 'Reach straight through the phantom and DISBELIEVE the illusion!',
            tag: 'Disbelieve!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b3_mosaic_solved', value: true },
              { type: 'mark_prop_used' },
              {
                type: 'disbelieve_illusion',
                restoreHp: 6,
                message: 'SHATTER!! You disbelieve the phantom Black Knight! Every imaginary wound heals in an instant, and you claim ELLIS’S GLOWING SWORD +1 (casts permanent 30’ light)!',
              },
              { type: 'give_item', itemId: 'b3_ellis_glowing_sword_1' },
            ],
            nextNodeId: 'solved',
          },
          { label: 'Step back to regroup.' },
        ],
      },
      solved: {
        id: 'solved',
        text: 'The mosaic niche stands open; Ellis’s Glowing Sword +1 now lights your expedition without ever burning a torch!',
        choices: [{ label: 'Brilliant!' }],
      },
    },
  },

  b3_rowena_harp: {
    id: 'b3_rowena_harp',
    name: 'Crystal Ice Harp (Room 32)',
    title: 'Rowena’s Faerie Chamber',
    sprite: 'elf',
    attitude: 'Friendly',
    entryRules: [
      { condition: { flag: 'b3_rowena_chord' }, nodeId: 'blessed' },
      { condition: { flag: 'b3_rowena_banished' }, nodeId: 'banished' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Inside a shimmering cavern of blue frost stands a tall harp carved of living crystal. Faint silver melodies hum whenever the draft brushes its strings.',
        choices: [
          {
            label: 'Pluck two pure notes gently upon the Crystal Ice Harp',
            tag: 'Summon Rowena',
            tone: 'magic',
            nextNodeId: 'rowena_appears',
          },
          {
            label: 'Smash or seize the harp by force!',
            tag: 'Hostile',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b3_rowena_banished', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'A mournful chord echoes as an immortal faerie minstrel flares in silver mist and vanishes forever—taking the Ice Harp with her!', tone: 'danger' },
            ],
            nextNodeId: 'banished',
          },
          { label: 'Leave the frozen harp untouched for now.' },
        ],
      },
      rowena_appears: {
        id: 'rowena_appears',
        text: 'Two crystal notes chime like starlight! Instantly **Rowena**, an immortal faerie minstrel in frost-spun silk, steps from the ice. “Brave mortals! The Eye of Arik trembles at true harmony. Take my Ice Harp—I shall teach you the EXACT Three Crystal Notes that will shatter the Demon’s Eye in the Throne Room!”',
        choices: [
          {
            label: 'Listen reverently, learn the Three Crystal Notes & accept the Ice Harp!',
            tag: 'Win Path #1 Unlocked!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b3_rowena_chord', value: true },
              { type: 'give_item', itemId: 'b3_ice_harp' },
              { type: 'heal_party', amount: 4 },
              { type: 'log', text: 'WIN PATH UNLOCKED: Rowena teaches you the Three Crystal Notes and gifts you the Crystal Ice Harp (+4 HP soothing harmony)!', tone: 'gold' },
            ],
            nextNodeId: 'blessed',
          },
          {
            label: 'Draw steel and attack the faerie!',
            tag: 'Foolish!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b3_rowena_banished', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Rowena’s eyes flash with sorrow—she dissolves into freezing mist forever, taking the Ice Harp beyond your reach!', tone: 'danger' },
            ],
            nextNodeId: 'banished',
          },
        ],
      },
      blessed: {
        id: 'blessed',
        text: 'Rowena smiles softly amid the crystalline frost. “Play the Three Crystal Notes before the Eye of Arik on Level 2, and Princess Argenta shall walk in sunlight once more!”',
        choices: [{ label: 'Thank you, Rowena!' }],
      },
      banished: {
        id: 'banished',
        text: 'Only silent frost remains where Rowena’s crystal harp once shimmered.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b3_purple_ink_pool: {
    id: 'b3_purple_ink_pool',
    name: 'Bronze Statue in Purple Ink (Room 45)',
    title: 'Curious Cavern Pool',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [
      { condition: { flag: 'b3_ink_ring_found' }, nodeId: 'empty' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A kneeling bronze statue stands waist-deep in a pool of swirling violet ink. A thin seam circles the statue’s neck—as if the bronze head could be unscrewed!',
        choices: [
          {
            label: 'Reach out carefully and unscrew the bronze statue’s head!',
            tag: 'Inspect Secret',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b3_ink_ring_found', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_item', itemId: 'ring_prot_1' },
              { type: 'log', text: 'TWIST! Inside the hollow bronze neck sits a gleaming RING OF PROTECTION +1!', tone: 'gold' },
            ],
            nextNodeId: 'found',
          },
          { label: 'Leave the strange ink pool alone.' },
        ],
      },
      found: {
        id: 'found',
        text: 'With a gritty metallic squeak, the hollow bronze head twists free—revealing a dry velvet pouch containing a **Ring of Protection +1**!',
        choices: [{ label: 'Clever find!' }],
      },
      empty: {
        id: 'empty',
        text: 'The kneeling bronze statue stands silent in the purple ink, its secret neck cavity empty.',
        choices: [{ label: 'Carry on.' }],
      },
    },
  },

  b3_fighting_swords: {
    id: 'b3_fighting_swords',
    name: 'Floating Fighting Swords (Room 50)',
    title: 'Arcane Corridor Guard',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [
      { condition: { flag: 'b3_swords_cleared' }, nodeId: 'cleared' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Two gleaming longswords hover in mid-air across the upper corridor, clashing in a dazzling flurry of sparks! Something feels faintly hollow about the ringing steel...',
        choices: [
          {
            label: 'Speak the royal password from Princess Argenta’s Diary: “ARGENTA!”',
            tag: 'Argenta’s Diary',
            tone: 'gold',
            condition: { hasItem: 'b3_argenta_diary' },
            effects: [
              { type: 'set_flag', key: 'b3_swords_cleared', value: true },
              { type: 'mark_prop_used' },
              { type: 'disbelieve_illusion', message: '“ARGENTA!” Both floating blades salute crisply and fade into harmless silver sparkles!' },
            ],
            nextNodeId: 'cleared',
          },
          {
            label: 'Trust your instincts — step boldly through & DISBELIEVE the illusion!',
            tag: 'Touch / Disbelieve',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b3_swords_cleared', value: true },
              { type: 'mark_prop_used' },
              { type: 'disbelieve_illusion', restoreHp: 3, message: 'POOF!! The floating swords pass harmlessly through your cloak and vanish in a burst of phantom sparks!' },
            ],
            nextNodeId: 'cleared',
          },
          {
            label: 'Try to parry the floating blades with steel',
            tag: 'Test',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 2, source: 'Illusionary Fighting Swords' },
              { type: 'log', text: 'Your weapon hits thin air — yet an imaginary sting jolts your arm (-2 HP)! Wait... are these blades even real?!', tone: 'warn' },
            ],
            nextNodeId: 'root',
          },
        ],
      },
      cleared: {
        id: 'cleared',
        text: 'The upper corridor stands clear and peaceful.',
        choices: [{ label: 'Advance.' }],
      },
    },
  },

  b3_candella_duchess: {
    id: 'b3_candella_duchess',
    name: 'Candella & Duchess (Room 54)',
    title: '“Novice Fighters”',
    sprite: 'thief',
    attitude: 'Friendly',
    entryRules: [
      { condition: { flag: 'b3_candella_resolved' }, nodeId: 'gone' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Two smiling young women in oversized chain hauberks wave from an alcove. “Oh thank the gods—real heroes! I’m Candella and this is Duchess. We’re novice fighters stranded by the Ruby Glow! Take me along—I’ll watch your backs!”',
        choices: [
          {
            label: 'Welcome Candella into your expedition party!',
            tag: 'Recruit Companion',
            tone: 'gold',
            condition: { hasOpenHeroSlot: true },
            effects: [
              { type: 'set_flag', key: 'b3_candella_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'recruit_traitor', heroClass: 'thief', name: 'Candella', level: 2, traitorId: 'b3_candella_thief' },
            ],
            nextNodeId: 'joined',
          },
          {
            label: '[Thief / CHA 13+] “Nice lockpicks tucked in those boots—you’re cutpurses!”',
            tag: 'Expose Trick',
            tone: 'magic',
            condition: { hasClass: 'thief' },
            effects: [
              { type: 'set_flag', key: 'b3_candella_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'give_gold', amount: 80 },
              { type: 'log', text: 'EXPOSED! Your Thief catches Candella’s fingers inches from your coin purse! Startled, Candella & Duchess drop 80 GP in stolen coins and bolt down the hall!', tone: 'gold' },
            ],
            nextNodeId: 'exposed',
          },
          {
            label: '[CHA 13+] Question their clumsy sword grips—expose their lie!',
            tag: 'CHA 13+',
            tone: 'magic',
            condition: { minLeaderCha: 13 },
            effects: [
              { type: 'set_flag', key: 'b3_candella_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'give_gold', amount: 80 },
              { type: 'log', text: 'EXPOSED! Your sharp questioning flusters the two cutpurses—they toss 80 GP as a distraction and vanish into the shadows!', tone: 'gold' },
            ],
            nextNodeId: 'exposed',
          },
          {
            label: '“We don’t trust strangers in a cursed palace—draw steel!”',
            tag: 'Attack',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b3_candella_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b3_candella_thief', message: 'Candella drops her innocent act and whips out a wicked dagger!' },
            ],
          },
          { label: 'Polite refusal—keep your distance.' },
        ],
      },
      joined: {
        id: 'joined',
        text: 'Candella grins brightly—perhaps a shade too eagerly—and falls in right behind your coin-pouch bearer!',
        choices: [{ label: 'Keep one eye on her...' }],
      },
      exposed: {
        id: 'exposed',
        text: '“Blast—sharp eyes!” Candella tosses a jingling pouch of 80 GP at your boots and both thieves sprint away into the marble mist!',
        choices: [{ label: 'Good riddance!' }],
      },
      gone: {
        id: 'gone',
        text: 'The alcove where Candella & Duchess camped is empty.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b3_mirabilis_doppelganger: {
    id: 'b3_mirabilis_doppelganger',
    name: '“Mirabilis” the Survivor (Room 56)',
    title: 'Mirabilis’s Bedroom',
    sprite: 'magic-user',
    attitude: 'Friendly',
    entryRules: [
      { condition: { flag: 'b3_mirabilis_resolved' }, nodeId: 'gone' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A robed wizard steps out of Mirabilis’s velvet bedchamber, rubbing stiff shoulders. “At last! I am Mirabilis, Court Mage—my counter-ward freed me from the petrification! Let me join your ranks so we can shatter Arik’s Eye together!” (Wait... why didn’t they blink once?)',
        choices: [
          {
            label: 'Accept “Mirabilis” into your party!',
            tag: 'Recruit Companion',
            tone: 'gold',
            condition: { hasOpenHeroSlot: true },
            effects: [
              { type: 'set_flag', key: 'b3_mirabilis_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'recruit_traitor', heroClass: 'magic-user', name: 'Mirabilis', level: 3, traitorId: 'b3_doppelganger_traitor' },
            ],
            nextNodeId: 'joined',
          },
          {
            label: '[Cleric / Magic-User] Sense the hollow aura — UNMASK THE DOPPELGANGER!',
            tag: 'Unmask Fiend!',
            tone: 'magic',
            condition: { hasClass: 'cleric' },
            effects: [
              { type: 'set_flag', key: 'b3_mirabilis_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b3_doppelganger_traitor', message: 'EXPOSED!! Your Cleric calls out the unholy mimicry — "Mirabilis" melts into a gaunt gray-skinned DOPPELGANGER!' },
            ],
          },
          {
            label: '[Magic-User] Test their arcane knowledge — UNMASK THE DOPPELGANGER!',
            tag: 'Unmask Fiend!',
            tone: 'magic',
            condition: { hasClass: 'magic-user' },
            effects: [
              { type: 'set_flag', key: 'b3_mirabilis_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b3_doppelganger_traitor', message: 'EXPOSED!! The impostor falters at basic cantrips and melts into a lunging DOPPELGANGER!' },
            ],
          },
          {
            label: '“You’re no wizard—attack the impostor!”',
            tag: 'Attack',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b3_mirabilis_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b3_doppelganger_traitor', message: 'With a wet hiss, "Mirabilis" sheds human skin—IT’S A DOPPELGANGER!' },
            ],
          },
          { label: 'Decline politely and back out of the bedroom.' },
        ],
      },
      joined: {
        id: 'joined',
        text: '“Mirabilis” bows with an unsettlingly smooth smile and falls silently into step behind your party...',
        choices: [{ label: 'Stay alert.' }],
      },
      gone: {
        id: 'gone',
        text: 'Mirabilis’s bedchamber stands quiet; the real Court Mage remains safely petrified in the downstairs gallery.',
        choices: [{ label: 'Carry on.' }],
      },
    },
  },

  b3_talking_teacup: {
    id: 'b3_talking_teacup',
    name: 'The Talking Teacup (Room 71)',
    title: 'Enchanted Porcelain Riddle',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A delicate silver-rimmed porcelain teacup hops onto a saucer and pipes in a crisp courtly voice! “Oh, do mind your boots! Listen closely to the rhyme that breaks the Ruby Curse:\n\n‘Three crystal notes;\nTwo Silver drakes;\nOne ruby sword;\nAll will smash the Demon’s Eye,\nAnd lift the curse from Haven.’\n\nAnd PLEASE—do NOT steal from Princess Argenta’s two personal chests right beside me! Monster hoards are fair spoils, but pilfering Her Highness’s furnishings stains your honor and forfeits Haven’s Silver Honor Medal!”',
        choices: [
          { label: '“Thank you, little teacup—we won’t touch Argenta’s royal chests!”' },
        ],
      },
    },
  },

  b3_red_guards_illusion: {
    id: 'b3_red_guards_illusion',
    name: 'Illusionary Red Guards (Throne Room 76)',
    title: 'Phantom Throne Sentinels',
    sprite: 'prop_obstacle',
    attitude: 'Hostile',
    entryRules: [
      { condition: { flag: 'b3_red_guards_dispelled' }, nodeId: 'cleared' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Four tall halberdiers in scarlet-lacquered armor step silently across the silver dais before the glowing Eye of Arik! They breathe no mist, cast no shadows, and stare straight ahead like painted glass...',
        choices: [
          {
            label: 'Attack the Red Guards with drawn weapons!',
            tag: 'Attack',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 3, source: 'Illusionary Red Guards' },
              { type: 'log', text: 'Your swords swing through empty crimson light while phantom halberds jolt your minds (-3 imaginary HP)! They aren’t real!!', tone: 'warn' },
            ],
            nextNodeId: 'hint',
          },
          {
            label: '“No breath, no shadows—pure illusion!” Step forward & DISBELIEVE them!',
            tag: 'Touch / Disbelieve',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b3_red_guards_dispelled', value: true },
              { type: 'mark_prop_used' },
              {
                type: 'disbelieve_illusion',
                restoreHp: 6,
                message: 'SHATTER!! Your outstretched hand dissolves all four Illusionary Red Guards into drifting ruby dust — any imaginary wounds vanish instantly! The Eye of Arik stands unguarded!',
              },
            ],
            nextNodeId: 'cleared',
          },
        ],
      },
      hint: {
        id: 'hint',
        text: 'Not a single steel scratch marks their scarlet breastplates—these guards are pure illusion woven by the Eye of Arik!',
        choices: [
          {
            label: 'Reach out and DISBELIEVE the Illusionary Red Guards!',
            tag: 'Disbelieve!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b3_red_guards_dispelled', value: true },
              { type: 'mark_prop_used' },
              {
                type: 'disbelieve_illusion',
                restoreHp: 6,
                message: 'CRACK!! All four phantom Red Guards dissolve into mist, restoring any imaginary wounds! Step up to the Eye of Arik!',
              },
            ],
            nextNodeId: 'cleared',
          },
          { label: 'Step back briefly.' },
        ],
      },
      cleared: {
        id: 'cleared',
        text: 'The marble dais is clear—the pulsing crimson Eye of Arik rests directly upon the Silver Throne!',
        choices: [{ label: 'Approach the Eye of Arik!' }],
      },
    },
  },

  b3_eye_of_arik_throne: {
    id: 'b3_eye_of_arik_throne',
    name: 'The Eye of Arik (Throne Room 76)',
    title: 'Grand Finale of the Silver Princess',
    sprite: 'prop_shrine',
    attitude: 'Hostile',
    entryRules: [
      { condition: { flag: 'b3_eye_destroyed' }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Atop the white-marble throne pulses an apple-sized crimson ruby—**The Eye of Arik**! Deep within its burning facets you spy tiny frozen figures: **Princess Argenta** and **Ellis the Strong**, trapped in timeless slumber. Mundane hammers bounce off the cursed stone—only one of the three legendary keys can shatter it!',
        choices: [
          {
            label: 'Play Rowena’s Three Crystal Notes on the Ice Harp!',
            tag: 'Victory Path #1 · Ice Harp',
            tone: 'magic',
            condition: { flag: 'b3_rowena_chord', hasItem: 'b3_ice_harp' },
            effects: [{ type: 'complete_b3_eye_of_arik', method: 'harp' }],
            nextNodeId: 'freed',
          },
          {
            label: 'Hold Aloft Two Silver Dragon Statuettes to Free Ariksbane!',
            tag: 'Victory Path #2 · 2 Statuettes',
            tone: 'gold',
            condition: { minItemCount: { itemId: 'b3_silver_statuette', count: 2 } },
            effects: [{ type: 'complete_b3_eye_of_arik', method: 'statuettes' }],
            nextNodeId: 'freed',
          },
          {
            label: 'Strike the Demon’s Eye with the Ruby Sword of Arik!',
            tag: 'Victory Path #3 · Ruby Sword',
            tone: 'danger',
            condition: { hasItem: 'b3_ruby_sword_arik' },
            effects: [{ type: 'complete_b3_eye_of_arik', method: 'sword' }],
            nextNodeId: 'freed',
          },
          {
            label: 'Examine the ruby’s inscriptions for clues...',
            nextNodeId: 'need_key',
          },
        ],
      },
      need_key: {
        id: 'need_key',
        text: 'The cursed gem resists ordinary steel! Remember the Clue Poem from Watch Room 48 & the Talking Teacup: bring **Rowena’s Ice Harp & Three Crystal Notes** (Level 1 NW), OR **any 2 Silver Dragon Statuettes** (L1 Zombies, L1 Cave of Locusts, L2 Palace Garden), OR **the Ruby Sword of Arik** from Catharandamus’s Summoning Room (Level 2 SE)!',
        choices: [{ label: 'We will return with a way to shatter it!' }],
      },
      freed: {
        id: 'freed',
        text: 'Where the cursed Eye once burned, **Princess Argenta** and **Ellis the Strong** stand free beneath clear mountain sunlight! Across the Palace, petrified courtiers stir back to life and the crimson Ruby Glow dissolves forever. Return to Ironford Keep to claim Lyra’s quest honors and tally your triumph!',
        choices: [{ label: 'Long live the Silver Princess!' }],
      },
    },
  },

  // =========================================================================
  // B4: THE LOST CITY (CYNIDICEA) — CARAVAN HOOK, 3 MASK FACTIONS, SETPIECES & ZARGON FINALE
  // =========================================================================

  tariq_caravan_survivor: {
    id: 'tariq_caravan_survivor',
    name: 'Tariq the Caravan Guide',
    title: 'Sandstorm Survivor',
    sprite: 'thief',
    attitude: 'Friendly',
    townId: 'ironford_keep',
    buildingId: 'tavern',
    questIds: ['quest_b4_darius_cult', 'quest_b4_zargon_horn'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b4_zargon_horn', status: 'completed' } }, nodeId: 'turnin_zargon' },
      { condition: { questStatus: { questId: 'quest_b4_darius_cult', status: 'completed' } }, nodeId: 'turnin_darius' },
      { condition: { flag: 'b4_horn_destroyed' }, nodeId: 'cynidicea_free' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A sun-scorched desert guide shakes sand from his cloak and spreads a charcoal map of the Southern Dunes. “A howling sandstorm scattered our caravan days ago—yet out past the dunes rises a five-tiered step-pyramid crowned by three bronze gods! Strange masked folk live beneath it, split between three old brotherhoods and the monstrous Cult of Zargon!”',
        choices: [
          {
            label: 'Accept Quest: Break the Cult of Zargon on Tier 5 (Slay High Priest Darius)',
            tag: 'B4 Basic · 500 GP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b4_darius_cult', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b4_darius_cult' }],
            nextNodeId: 'darius_brief',
          },
          {
            label: 'Accept Expert Quest: Slay Zargon & Destroy its Black Horn in the Lava Crater!',
            tag: 'B4 Expert · 900 GP',
            tone: 'danger',
            condition: { questStatus: { questId: 'quest_b4_zargon_horn', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b4_zargon_horn' }],
            nextNodeId: 'zargon_brief',
          },
          {
            label: '“Tell us about the three masked brotherhoods inside the pyramid.”',
            nextNodeId: 'factions_lore',
          },
          { label: 'We’ll stock up on oil and rations before crossing the dunes.' },
        ],
      },
      darius_brief: {
        id: 'darius_brief',
        text: '“Descend through the five tiers of the pyramid! Seek allies among the Golden Masks of Gorm, Silver Masks of Usamigaras, or Bronze Masks of Madarua—they’ll let you rest safely inside the pyramid! On Tier 5, end the evil priest Darius!”',
        choices: [{ label: 'Into the sunken pyramid!' }],
      },
      zargon_brief: {
        id: 'zargon_brief',
        text: '“Beneath Tier 5 lie the haunted Lower Catacombs—Mummies, Trolls, Hellhounds, and **Zargon** himself in Tier 10! Bring Fire & Oil, and remember: Zargon regrows unless you cast its **Black Horn** into the volcanic **Eye of Zargon**!”',
        choices: [{ label: 'We will unmake Zargon forever!' }],
      },
      factions_lore: {
        id: 'factions_lore',
        text: '“The **Brotherhood of Gorm** (Golden Masks) hold Tiers 2–3; the **Magi of Usamigaras** (Silver Masks) and **Warrior Maidens of Madarua** (Bronze Masks) hold Tier 3’s Revolving Passage. Ally with one for safe rest—or unite ALL THREE for a grand coalition bonus when Zargon falls!”',
        choices: [{ label: 'Good to know, Tariq.' }],
      },
      turnin_darius: {
        id: 'turnin_darius',
        text: 'Tariq raises his waterskin in salute! “Evil Priest Darius is dead and the upper pyramid is free of his tax-collecting hobgoblins! Take this caravan purse and vial of mist!”',
        choices: [
          {
            label: 'Claim Reward (500 GP + Potion of Invisibility)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b4_darius_cult' }],
            nextNodeId: 'root',
          },
        ],
      },
      turnin_zargon: {
        id: 'turnin_zargon',
        text: '“By the desert stars—you cast Zargon’s Black Horn into the volcanic crater!! Already the Cynidiceans are waking from their lotus-dreams to rebuild their golden city. Take our guild’s richest bounty!”',
        choices: [
          {
            label: 'Claim Expert Reward (900 GP + 750 XP each!)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b4_zargon_horn' }],
            nextNodeId: 'cynidicea_free',
          },
        ],
      },
      cynidicea_free: {
        id: 'cynidicea_free',
        text: '“Trade caravans are already plotting routes to restored Cynidicea—your names will be carved onto the great mosaics beside King Alexander!”',
        choices: [{ label: 'Well fought!' }],
      },
    },
  },

  b4_three_statues: {
    id: 'b4_three_statues',
    name: 'Three Hollow Bronze Statues (Room 1)',
    title: 'Gorm, Usamigaras & Madarua',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_statues_checked' }, nodeId: 'checked' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Three massive bronze cylinders rise from floor to ceiling—the hollow bases of the 30-foot statues of **Gorm** (left), **Usamigaras** (center), and **Madarua** (right). Each has a bronze door handle; dried blood stains the stone before the center cylinder (its spear trap was already sprung!).',
        choices: [
          {
            label: 'Open the CENTER cylinder (Usamigaras — trap already sprung!) & inspect its speaking tubes',
            tag: 'Safe Choice',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b4_statues_checked', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'Clever! Inside Usamigaras’s hollow base you find priest speaking tubes, statue levers, and a safe ladder leading down into Tier 2’s Fire Beetle storeroom!', tone: 'good' },
            ],
            nextNodeId: 'checked',
          },
          {
            label: 'Yank open the LEFT cylinder (Gorm) carelessly',
            tag: 'Dart Trap!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b4_statues_checked', value: true },
              { type: 'mark_prop_used' },
              { type: 'damage_party', amount: 3, source: 'Gorm Statue Darts' },
              { type: 'log', text: 'THWIP! Four wall darts fire from Gorm’s pedestal (-3 HP) before the hollow door swings open!', tone: 'danger' },
            ],
            nextNodeId: 'checked',
          },
          {
            label: 'Yank open the RIGHT cylinder (Madarua) carelessly',
            tag: 'Drop Trap!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b4_statues_checked', value: true },
              { type: 'mark_prop_used' },
              { type: 'damage_party', amount: 4, source: 'Madarua Hinged Paving Stone' },
              { type: 'log', text: 'CLACK! A hinged paving stone drops out from under your boots (-4 HP bruised fall)!', tone: 'danger' },
            ],
            nextNodeId: 'checked',
          },
        ],
      },
      checked: {
        id: 'checked',
        text: 'The ancient priests once climbed inside these hollow bronze statues to move their arms and boom "miracles" through brass speaking tubes!',
        choices: [{ label: 'Fascinating—onward into Tier 2.' }],
      },
    },
  },

  b4_fireworks_sprites: {
    id: 'b4_fireworks_sprites',
    name: 'Friendly Fireworks Sprites (Room 5)',
    title: 'Laughing Winged Tricksters',
    sprite: 'elf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b4_sprites_done' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Ten tiny, 1-foot tall winged Sprites perch atop dry crates packed with ancient Cynidicean fireworks, chattering merrily! “Ooh, tall desert-walkers! Are you going to join the Gold-Masks downstairs, or peek at the big buzzing bees?”',
        choices: [
          {
            label: 'Chat warmly with the Sprites & ask for pyramid secrets + spare fireworks!',
            tag: 'Friendly · +100 GP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b4_sprites_done', value: true },
              { type: 'give_gold', amount: 100 },
              { type: 'give_torches', amount: 2 },
              { type: 'log', text: 'The delighted Sprites gift you a dry crate of Cynidicean fireworks (+100 GP value & +2 Torches) and giggle: "Say ‘By the great god Gorm’ at the crackly blue door on Tier 3!"', tone: 'good' },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Swat at the Sprites to chase them off!',
            tag: 'Curse Risk!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b4_sprites_done', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'status_party', status: 'laughing', rounds: 4, message: 'Five Sprites giggle and weave a practical-joke Curse before zipping over the Green Slime!' },
            ],
          },
        ],
      },
      done: {
        id: 'done',
        text: '“Tee-hee! Don’t forget—the Brotherhood of Gorm’s golden masks make those giant killer bees nice as kittens!”',
        choices: [{ label: 'Thanks, little friends!' }],
      },
    },
  },

  b4_bee_hive_honey: {
    id: 'b4_bee_hive_honey',
    name: 'Giant Killer-Bee Hive (Room 7)',
    title: 'Medicinal Royal Honey',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_honey_taken' }, nodeId: 'empty' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Golden medicinal honey glistens inside the giant beehive suspended in the Brotherhood of Gorm’s treasure cage.',
        choices: [
          {
            label: 'Scoop a taste of the medicinal Killer-Bee Honey (+4 HP to party!)',
            tag: 'Heal +4 HP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b4_honey_taken', value: true },
              { type: 'mark_prop_used' },
              { type: 'heal_party', amount: 4 },
              { type: 'log', text: 'Sweet golden royal honey restores +4 HP to every living companion!', tone: 'good' },
            ],
            nextNodeId: 'empty',
          },
          { label: 'Leave the hive undisturbed.' },
        ],
      },
      empty: {
        id: 'empty',
        text: 'You have already harvested the medicinal honey from the giant hive.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b4_kanadius_gorm_npc: {
    id: 'b4_kanadius_gorm_npc',
    name: 'Grand Master Kanadius (Rooms 11–12)',
    title: 'Brotherhood of Gorm (Golden Masks)',
    sprite: 'fighter',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_joined_gorm' }, nodeId: 'allied' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Six armored warriors in blue tunics and stern **Golden Masks** stand at attention. Their tallest elder, **Grand Master Kanadius** (wearing a gleaming crested helm), studies your thoughts calmly. “Strangers from the sunlit desert! We are the **Brotherhood of Gorm**, sworn to restore Law and end the monster Zargon. Will you swear our oath?”',
        choices: [
          {
            label: 'Pledge sincerely to the Brotherhood of Gorm! (Receive Golden Mask + Safe Rest)',
            tag: 'Join Gorm · Bee Truce',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b4_joined_gorm', value: true },
              { type: 'give_item', itemId: 'b4_mask_gorm' },
              { type: 'set_disguise', disguise: 'gorm_mask', message: 'You don the Golden Mask of Gorm! The Killer Bees in Room 7 now recognize you as friends!' },
              { type: 'log', text: 'FACTION ALLY: Grand Master Kanadius welcomes you into the Brotherhood of Gorm and teaches the Tier 3 lightning-door password: "By the great god Gorm"!', tone: 'gold' },
            ],
            nextNodeId: 'allied',
          },
          {
            label: '“Step aside, cultists—we claim your gold and helm by steel!”',
            tag: 'Attack Kanadius',
            tone: 'danger',
            effects: [
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b4_kanadius_gorm', message: 'Grand Master Kanadius draws his steel blade: "Brothers—defend the shrine of Gorm!"' },
            ],
          },
          { label: 'We need time to think before swearing any oath.' },
        ],
      },
      allied: {
        id: 'allied',
        text: 'Kanadius inclines his golden mask respectfully. “Our barracks are a safe haven against the pyramid’s horrors, friends. Rest here whenever your torches gutter—and remember, uniting **Gorm, Usamigaras, and Madarua** against Zargon is Cynidicea’s brightest hope!”',
        choices: [
          {
            label: 'Rest safely in Gorm’s Barracks (Full HP, Spells, +2 Rations & +2 Torches!)',
            tag: 'Safe Haven Rest',
            tone: 'gold',
            effects: [{ type: 'dungeon_safe_rest', factionName: 'Brotherhood of Gorm' }],
          },
          {
            label: 'Re-don the Golden Mask of Gorm (calms Room 7 Killer Bees)',
            tag: 'Mask Disguise',
            tone: 'magic',
            effects: [{ type: 'set_disguise', disguise: 'gorm_mask', message: 'You slip on the Golden Mask of Gorm!' }],
          },
          { label: 'For justice and Cynidicea!' },
        ],
      },
    },
  },

  b4_auriga_magi_npc: {
    id: 'b4_auriga_magi_npc',
    name: 'Auriga Sirkinos (Room 14a)',
    title: 'Chief Mage of Usamigaras (Silver Masks)',
    sprite: 'magic-user',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_joined_usamigaras' }, nodeId: 'allied' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Beneath starry black tapestries stand rainbow-robed wizards in smiling **Silver Masks**. Stout **Auriga Sirkinos**, wearing a silver star-crown, chuckles warmly—though sharp ambition glints behind his eyes. “Welcome to the Chamber of Usamigaras, lord of magic and messengers! Join our circle—or broker peace among the three old gods against Zargon?”',
        choices: [
          {
            label: 'Pledge to the Magi of Usamigaras! (Receive Silver Mask + Safe Rest)',
            tag: 'Join Usamigaras',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b4_joined_usamigaras', value: true },
              { type: 'give_item', itemId: 'b4_mask_usamigaras' },
              { type: 'log', text: 'FACTION ALLY: Auriga Sirkinos marks your palm with a silver five-pointed star and grants you the Silver Mask of Usamigaras!', tone: 'gold' },
            ],
            nextNodeId: 'allied',
          },
          {
            label: '“We came for your star-altar treasures, wizard—draw steel!”',
            tag: 'Attack Auriga',
            tone: 'danger',
            effects: [
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b4_auriga_magi', message: 'Auriga Sirkinos snarls and unleashes arcane sparks!' },
            ],
          },
          { label: 'We’ll explore Tier 3 before pledging.' },
        ],
      },
      allied: {
        id: 'allied',
        text: 'Auriga pours spiced desert wine beneath the star tapestry. “Rest freely among the Magi—and beware the **False Tomb** on Tier 4 below! Only sharp eyes find King Alexander and Queen Zenobia’s real secret vaults.”',
        choices: [
          {
            label: 'Rest safely in the Magi’s Star Chamber (Full HP, Spells, +2 Rations & Torches)',
            tag: 'Safe Haven Rest',
            tone: 'magic',
            effects: [{ type: 'dungeon_safe_rest', factionName: 'Magi of Usamigaras' }],
          },
          { label: 'May the stars guide us.' },
        ],
      },
    },
  },

  b4_pandora_madarua_npc: {
    id: 'b4_pandora_madarua_npc',
    name: 'Pandora, Madarua’s Champion (Room 23)',
    title: 'Warrior Maidens of Madarua (Bronze Masks)',
    sprite: 'fighter',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_joined_madarua' }, nodeId: 'allied' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Ten armored Warrior Maidens in bronze chain, green tunics, and **Bronze Masks** rise as the floor chime rings. Their tall leader **Pandora** rests one gauntleted hand on an enchanted blade. “When in doubt, strike hard—yet you look like fighters who can actually hurt Zargon’s priests! Will you swear the blood-oath of Madarua?”',
        choices: [
          {
            label: 'Swear alliance with the Warrior Maidens of Madarua! (Bronze Mask + Safe Rest)',
            tag: 'Join Madarua',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b4_joined_madarua', value: true },
              { type: 'give_item', itemId: 'b4_mask_madarua' },
              { type: 'log', text: 'FACTION ALLY: Pandora hands you a Bronze Mask of Madarua and welcomes your band to the Maidens’ guarded hall!', tone: 'gold' },
            ],
            nextNodeId: 'allied',
          },
          {
            label: '“Let’s test Madarua’s steel right now!”',
            tag: 'Duel Pandora',
            tone: 'danger',
            effects: [
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b4_pandora_madarua', message: 'Pandora grins fiercely and draws her Sword +1: "Maidens, form shields!"' },
            ],
          },
          { label: 'We pass in peace, Champion.' },
        ],
      },
      allied: {
        id: 'allied',
        text: 'Pandora nods sharply. “Our hall is safe from Zargon’s hobgoblin raiders. Rest, sharpen your blades, and remember: the hinged ramp down to Tier 4’s Royal Tombs lies in the smashed chapel just north of here!”',
        choices: [
          {
            label: 'Rest safely in the Maidens’ Hall (Full HP, Spells, +2 Rations & Torches)',
            tag: 'Safe Haven Rest',
            tone: 'gold',
            effects: [{ type: 'dungeon_safe_rest', factionName: 'Warrior Maidens of Madarua' }],
          },
          { label: 'Honor to Madarua!' },
        ],
      },
    },
  },

  b4_revolving_passage: {
    id: 'b4_revolving_passage',
    name: '8-Rune Revolving Turntable (Tier 3)',
    title: 'Ancient Counterweight Hub',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'The central chamber rests on a giant stone turntable driven by hidden bronze counterweights! Eight carved glyph-buttons line the wall: **N** (Stairs Up), **W** (Magi of Usamigaras), **E** (Warrior Maidens of Madarua), **NE** (Hinged Ramp to Tier 4), **NW** (Water Trap & Vipers), **SW** (Shifting Statue), and **SE** (Gorm’s Lightning Door).',
        choices: [
          {
            label: 'Press the brass alignment pin to lock all turntable corridors open!',
            tag: 'Align Hub',
            tone: 'gold',
            effects: [
              { type: 'reveal_secrets' },
              { type: 'log', text: 'GRIND-CLUNK! The massive stone turntable locks cleanly across Tier 3’s passages!', tone: 'good' },
            ],
          },
          { label: 'Step off the turntable.' },
        ],
      },
    },
  },

  b4_shifting_statue: {
    id: 'b4_shifting_statue',
    name: 'Bronze Statue of Usamigaras (Room 19)',
    title: 'Shifting Wall Mechanism',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_statue_19_used' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'An 8-foot bronze statue of the winged child Usamigaras grips a gleaming wand that pivots cleanly LEFT or RIGHT.',
        choices: [
          {
            label: 'Pull the bronze wand LEFT (shifts hidden wall cavity!)',
            tag: 'Pull Left',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b4_statue_19_used', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_gold', amount: 120 },
              { type: 'give_rations', amount: 2 },
              { type: 'log', text: 'RUMBLE! The wall shifts aside, revealing a Magi supply cache (+120 GP & +2 Rations)!', tone: 'gold' },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Pull the bronze wand RIGHT',
            tag: 'Pull Right',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b4_statue_19_used', value: true },
              { type: 'mark_prop_used' },
              { type: 'damage_party', amount: 3, source: 'Usamigaras Choking Gas' },
              { type: 'log', text: 'HISSSS! Pulling the wand right triggers a blinding cloud of choking gas (-3 HP to the party)!', tone: 'danger' },
            ],
            nextNodeId: 'done',
          },
          { label: 'Leave the wand alone.' },
        ],
      },
      done: {
        id: 'done',
        text: 'The bronze statue’s mechanism rests silently.',
        choices: [{ label: 'Carry on.' }],
      },
    },
  },

  b4_gorm_lightning_door: {
    id: 'b4_gorm_lightning_door',
    name: 'Lightning-Bolt Iron Door (Room 24)',
    title: 'Ceremonial Chamber of Gorm',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_gorm_shrine_blessed' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Crackling blue lightning dances across three engraved bolts on the iron door to Gorm’s sky-blue ceremonial chamber!',
        choices: [
          {
            label: 'Speak the sacred password: “By the great god Gorm!”',
            tag: 'Password · Blessing',
            tone: 'magic',
            condition: { flag: 'b4_joined_gorm' },
            effects: [
              { type: 'set_flag', key: 'b4_gorm_shrine_blessed', value: true },
              { type: 'mark_prop_used' },
              { type: 'heal_party', amount: 6 },
              { type: 'log', text: '“By the great god Gorm!” The blue sparks vanish—inside the sky-blue shrine, Gorm’s golden basin restores +6 HP!', tone: 'gold' },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Speak the password overheard from the Fireworks Sprites: “By the great god Gorm!”',
            tag: 'Sprite Clue!',
            tone: 'magic',
            condition: { flag: 'b4_sprites_done', notFlag: 'b4_joined_gorm' },
            effects: [
              { type: 'set_flag', key: 'b4_gorm_shrine_blessed', value: true },
              { type: 'mark_prop_used' },
              { type: 'heal_party', amount: 6 },
              { type: 'log', text: 'The Sprites weren’t joking! The lightning dissipates safely and Gorm’s basin heals +6 HP!', tone: 'gold' },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Force the crackling iron handle anyway!',
            tag: 'Lightning Shock',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 4, source: 'Gorm Lightning Door' },
              { type: 'log', text: 'ZAAAP!! Blue lightning jolts your hands (-4 HP)! Only the spoken password silences the ward!', tone: 'danger' },
            ],
            nextNodeId: 'root',
          },
          { label: 'Step back from the crackling door.' },
        ],
      },
      done: {
        id: 'done',
        text: 'The sky-blue Ceremonial Chamber of Gorm stands peaceful and unwarded.',
        choices: [{ label: 'Carry on.' }],
      },
    },
  },

  b4_false_tomb: {
    id: 'b4_false_tomb',
    name: 'False Tomb of Alexander & Zenobia (Room 33)',
    title: 'Gilded Grave-Robber Decoy',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_false_tomb_cracked' }, nodeId: 'cracked' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Two gleaming sarcophagi labeled “Alexander” and “Zenobia” sit surrounded by four overflowing chests of gold and jewels! Yet strange—the chariots and thrones are smashed, and the paint on the chests looks suspiciously flaky...',
        choices: [
          {
            label: 'Inspect the coins closely & tap the north/south walls for hollow secret doors!',
            tag: 'Spot Counterfeits!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b4_false_tomb_cracked', value: true },
              { type: 'mark_prop_used' },
              { type: 'reveal_secrets' },
              { type: 'give_gold', amount: 150 },
              { type: 'log', text: 'DECOY TOMB EXPOSED!! The glittering hoards are painted lead counterfeits (only 150 GP real value)—and tapping the hollow masonry pops open the SECRET DOORS north to Queen Zenobia’s true tomb and south to King Alexander’s true tomb!', tone: 'gold' },
            ],
            nextNodeId: 'cracked',
          },
          { label: 'Leave the suspicious tomb alone for now.' },
        ],
      },
      cracked: {
        id: 'cracked',
        text: 'Both secret doors stand open: north lies **Queen Zenobia’s Real Chamber (Wight + Wand of Paralyzation)**, and south lies **King Alexander’s Real Chamber (Banshee + Plate +1 & Sword +2)**!',
        choices: [{ label: 'Prepare magic or silver weapons!' }],
      },
    },
  },

  b4_jester_coffin: {
    id: 'b4_jester_coffin',
    name: 'Dwarven Jester’s Coffin & Brass Jars (Room 38)',
    title: 'Royal Trickster’s Burial',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_jester_looted' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A brightly painted dwarven coffin sits flanked by four huge empty brass jars. Court murals show the royal jester making treasures vanish inside the jars!',
        choices: [
          {
            label: 'Pry open the jester’s coffin lid & check beneath the niche!',
            tag: 'Inspect Trick',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b4_jester_looted', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_gold', amount: 180 },
              { type: 'log', text: 'BOING!! A giant painted wooden jester head springs out like a jack-in-the-box! Laughing off the scare, you pull out the coffin and recover +180 GP from the teleporting brass jars’ secret hollow!', tone: 'gold' },
            ],
            nextNodeId: 'done',
          },
          { label: 'Leave the jester’s ashes in peace.' },
        ],
      },
      done: {
        id: 'done',
        text: 'The spring-loaded wooden jester head still wobbles cheekily atop the empty niche.',
        choices: [{ label: 'Heh. Onward.' }],
      },
    },
  },

  b4_polymar_tapestry_obs: {
    id: 'b4_polymar_tapestry_obs',
    name: 'Huge Desert Tapestry (Room 43)',
    title: 'Suspiciously Still Wall Hanging',
    sprite: 'polymar',
    attitude: 'Hostile',
    entryRules: [{ condition: { flag: 'b4_polymar_resolved' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A fresh breeze stirs as you open the door to Room 43—yet the enormous painted desert tapestry behind the treasure chest hangs completely rigid, unmoving, and strangely glistening...',
        choices: [
          {
            label: '[Elf / Thief] “It’s not woven cloth—strike first before it ambushes us!”',
            tag: 'Spot Polymar!',
            tone: 'magic',
            condition: { hasClass: 'elf' },
            effects: [
              { type: 'set_flag', key: 'b4_polymar_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'spawn_boss', bossId: 'b4_polymar_tapestry', message: 'SPOTTED! Your Elf exposes the shapeshifting POLYMAR before it can strike with surprise!' },
            ],
          },
          {
            label: '[Thief] “Too heavy for silk—ready weapons and draw it out!”',
            tag: 'Spot Polymar!',
            tone: 'magic',
            condition: { hasClass: 'thief' },
            effects: [
              { type: 'set_flag', key: 'b4_polymar_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'spawn_boss', bossId: 'b4_polymar_tapestry', message: 'SPOTTED! Your Thief warns the band just as the giant tapestry ripples into a lunging POLYMAR!' },
            ],
          },
          {
            label: 'Walk straight up to the chest ignoring the tapestry',
            tag: 'Ambush Risk!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b4_polymar_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'damage_party', amount: 4, source: 'Polymar Surprise Ambush' },
              { type: 'spawn_boss', bossId: 'b4_polymar_tapestry', message: 'AMBUSH!! The desert tapestry peels off the wall and lashes your party (-4 HP) — IT’S A POLYMAR!' },
            ],
          },
          { label: 'Back out carefully for now.' },
        ],
      },
      done: {
        id: 'done',
        text: 'Only shreds of glistening organic membrane remain behind the treasure chest.',
        choices: [{ label: 'Carry on.' }],
      },
    },
  },

  b4_demetrius_robe: {
    id: 'b4_demetrius_robe',
    name: 'Demetrius’s White Robe (Room 45)',
    title: 'Spirit of the Slain Elder',
    sprite: 'cleric',
    attitude: 'Friendly',
    entryRules: [
      { condition: { flag: 'b4_demetrius_avenged' }, nodeId: 'avenged' },
      { condition: { flag: 'b4_demetrius_boon' }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A spotless hooded white robe hangs over a wooden chair beside an Usamigaras snake symbol. A noble spectral voice resonates in your minds: “I am **Demetrius**, assassinated by my evil twin **Darius**, High Priest of Zargon! Accept my guiding spirit—I will bless your arms, reveal the secret door to Darius’s Chamber (Room 58), and restore your wounds once my wicked brother falls!”',
        choices: [
          {
            label: 'Accept Demetrius’s Spirit Boon! (+1 ATK & Saves, reveals Darius’s secret door!)',
            tag: 'Spirit Quest Boon',
            tone: 'magic',
            effects: [{ type: 'demetrius_boon' }],
            nextNodeId: 'active',
          },
          { label: 'Leave the haunted white robe untouched.' },
        ],
      },
      active: {
        id: 'active',
        text: 'Demetrius’s radiant spirit guides your compass straight toward the secret southern door behind Room 57’s Gambling Hall—where Evil Priest Darius lurks!',
        choices: [{ label: 'Darius will answer for his crimes!' }],
      },
      avenged: {
        id: 'avenged',
        text: 'With Evil Cleric Darius defeated, Demetrius’s white robe has vanished into golden peace.',
        choices: [{ label: 'Rest in peace, Demetrius.' }],
      },
    },
  },

  b4_drunk_owlbear: {
    id: 'b4_drunk_owlbear',
    name: 'Drunk Owlbear (Room 54)',
    title: 'Wine-Cellar Beast',
    sprite: 'owlbear',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b4_owlbear_resolved' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Amid smashed wine barrels staggers a massive, hiccuping **Owlbear**—completely drunk and ravenously hungry! It blinks bleary golden eyes at your ration packs.',
        choices: [
          {
            label: 'Toss 1 Ration to the drunken Owlbear so it naps peacefully!',
            tag: '1 Ration · Peaceful',
            tone: 'gold',
            condition: { minRations: 1 },
            effects: [
              { type: 'spend_rations', amount: 1 },
              { type: 'set_flag', key: 'b4_owlbear_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_gold', amount: 100 },
              { type: 'log', text: 'The drunken Owlbear gulps your ration, burps loudly, and curls up snoring—letting you salvage 100 GP of rare vintage bottles!', tone: 'good' },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Charge the staggering beast!',
            tag: 'Combat',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b4_owlbear_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'spawn_monsters', kind: 'owlbear', count: 1, name: 'Drunk Cellar Owlbear' },
            ],
          },
          { label: 'Tiploe quietly back out.' },
        ],
      },
      done: {
        id: 'done',
        text: 'The wine cellar is quiet save for the smell of spilled Cynidicean vintage.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b4_werefox_chapel: {
    id: 'b4_werefox_chapel',
    name: 'Fox-Masked Siblings (Room 51)',
    title: 'Cunning Werefoxes of the Main Chapel',
    sprite: 'werefox',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b4_werefox_done' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Beside fresh underground fountains and toppled god-statues stand a handsome red-haired brother and sister wearing delicate bronze fox masks. “Ah, brave surface-folk! Drink from the chapel springs—and perhaps trade a shining trinket for our guidance?” (Beware: their eyes glimmer with sly lycanthrope charm!)',
        choices: [
          {
            label: 'Drink fresh water from the Chapel Springs & trade 50 GP for their safe passage',
            tag: '50 GP · +4 HP',
            tone: 'gold',
            condition: { minGold: 50 },
            effects: [
              { type: 'spend_gold', amount: 50 },
              { type: 'set_flag', key: 'b4_werefox_done', value: true },
              { type: 'heal_party', amount: 4 },
              { type: 'log', text: 'The fox-masked twins laugh slyly, pocket 50 GP, let you drink deeply (+4 HP), and vanish into the shadows leaving their Sun-Blade chest behind!', tone: 'good' },
            ],
            nextNodeId: 'done',
          },
          {
            label: '“We see through your fox-masks, lycanthropes—draw silver and steel!”',
            tag: 'Fight Werefoxes',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b4_werefox_done', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b4_werefox_twins', message: 'The red-haired twins snarl and shift into gleaming WEREFOXES (silver or magic steel required)!' },
            ],
          },
          { label: 'Drink briefly and keep your blades ready.' },
        ],
      },
      done: {
        id: 'done',
        text: 'Clear water fed from the Underground Lake trickles peacefully through the old Chapel fountains.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b4_cynidicean_dreamers: {
    id: 'b4_cynidicean_dreamers',
    name: 'Policrates the Herald & Dreamers (Room 55)',
    title: 'Lotus-Dreaming Cynidiceans',
    sprite: 'halfling',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b4_dreamers_done' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Masked revelers in yellow robes and bird-plumes gasp and drop to one knee before your party leader! “HAIL! Policrates the Herald proclaims it—the rightful KING AND QUEEN OF CYNIDICEA have returned from the stars!” Beside them, insect-masked dreamers offer a clay jar of buzzing honey.',
        choices: [
          {
            label: 'Play along regally & accept ONE sip of their honey jar!',
            tag: 'Roleplay · +4 HP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b4_dreamers_done', value: true },
              { type: 'heal_party', amount: 4 },
              { type: 'log', text: 'Delighted by your royal wave, Policrates sings songs of praise while the bee-masked dreamers heal your party for +4 HP and whisper: "Beware Darius’s taxes in the Gambling Hall!"', tone: 'good' },
            ],
            nextNodeId: 'done',
          },
          { label: 'Smile gently and let the dreamers dance on.' },
        ],
      },
      done: {
        id: 'done',
        text: 'The masked Cynidiceans waltz joyfully with invisible partners, lost in their timeless carnival.',
        choices: [{ label: 'Poor souls—we must destroy Zargon.' }],
      },
    },
  },

  b4_gambling_wheel: {
    id: 'b4_gambling_wheel',
    name: 'Cynidicean Wheel of Fortune (Room 57)',
    title: 'High-Stakes Masked Gambling Hall',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A dozen animal-masked Cynidiceans spin a gleaming **Wheel of Fortune** piled high with gold, silver, and gems! “Step up, strangers! High d20 beats the House (ties go to the Wheel)—win big, if you dare attract Priest Darius’s ‘tax collectors’ behind the south wall!”',
        choices: [
          {
            label: 'Wager 50 GP on the Wheel of Fortune! (Roll d20 vs House)',
            tag: 'Bet 50 GP',
            tone: 'gold',
            condition: { minGold: 50 },
            effects: [{ type: 'gamble_wheel', wagerGp: 50 }],
            nextNodeId: 'root',
          },
          {
            label: 'High Roller! Wager 150 GP on the Wheel of Fortune!',
            tag: 'Bet 150 GP',
            tone: 'danger',
            condition: { minGold: 150 },
            effects: [{ type: 'gamble_wheel', wagerGp: 150 }],
            nextNodeId: 'root',
          },
          { label: 'Step away from the gambling tables.' },
        ],
      },
    },
  },

  b4_copper_hellhounds: {
    id: 'b4_copper_hellhounds',
    name: 'Grinning Hellhounds & Copper Pile (Room 79)',
    title: 'Tier 7 Ladder Toll',
    sprite: 'mountain_lion',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b4_hellhounds_resolved' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Two huge rust-red **Hellhounds** sit grinning beside a gleaming pile of copper coins next to the ladder shaft! Oddly, they don’t lunge—they sit patiently, pawing expectantly at the coin pile as if waiting for a toll...',
        choices: [
          {
            label: 'Toss 10 GP onto the coin pile like Zargon’s priests do!',
            tag: '10 GP · Peaceful!',
            tone: 'gold',
            condition: { minGold: 10 },
            effects: [
              { type: 'spend_gold', amount: 10 },
              { type: 'set_flag', key: 'b4_hellhounds_resolved', value: true },
              { type: 'log', text: 'CLEVER OSR PLAY!! The Hellhounds wag their ember-tipped tails, let you pass unharmed, and even let you spot a buried Potion of Healing at the edge of the copper pile!', tone: 'good' },
              { type: 'heal_party', amount: 6 },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Refuse to pay dogs and attack!',
            tag: 'Fire Breath!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b4_hellhounds_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'damage_party', amount: 6, source: 'Hellhound Fire Breath' },
              { type: 'spawn_monsters', kind: 'mountain_lion', count: 2, name: 'Tier 7 Hellhound' },
            ],
          },
          { label: 'Step back quietly.' },
        ],
      },
      done: {
        id: 'done',
        text: 'The two Hellhounds curl contentedly atop their toll pile, letting you descend freely.',
        choices: [{ label: 'Good hounds.' }],
      },
    },
  },

  b4_djinni_stair: {
    id: 'b4_djinni_stair',
    name: 'Lesser Djinni of the Abyss (Room 87)',
    title: 'Guardian of the Spiral Stair',
    sprite: 'gargoyle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_djinni_resolved' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Swirling golden smoke coalesces into a towering, broad-shouldered **Djinni** floating before the painted mural of the fiery pool. “Hold, mortals! Below lies Tier 10 and the slime-lair of **Zargon**! Offer a worthy tribute of 100 GP—or vow to destroy Zargon’s cursed Horn—and I shall feast you and let you pass!”',
        choices: [
          {
            label: 'Pay 100 GP tribute for safe passage & a magical Djinni Feast (+10 HP & +3 Rations!)',
            tag: '100 GP · Feast',
            tone: 'gold',
            condition: { minGold: 100 },
            effects: [
              { type: 'spend_gold', amount: 100 },
              { type: 'set_flag', key: 'b4_djinni_resolved', value: true },
              { type: 'heal_party', amount: 10 },
              { type: 'give_rations', amount: 3 },
              { type: 'log', text: 'The Djinni conjures a steaming oasis banquet (+10 HP & +3 Rations) and bows gracefully aside!', tone: 'gold' },
            ],
            nextNodeId: 'done',
          },
          {
            label: '“We come to slay Zargon and cast its Black Horn into the volcanic Eye!”',
            tag: 'CHA 12+ / Oath',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b4_djinni_resolved', value: true },
              { type: 'heal_party', amount: 5 },
              { type: 'log', text: 'The Djinni booms with laughter: "A noble folly! Take a breeze of vigor (+5 HP) and show that lizard-beast true steel!"', tone: 'magic' },
            ],
            nextNodeId: 'done',
          },
          {
            label: '“We bargain with no spirits—attack the Djinni!”',
            tag: 'Combat',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b4_djinni_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b4_djinni_guardian', message: 'The Djinni spins into a roaring whirlwind and strikes!' },
            ],
          },
        ],
      },
      done: {
        id: 'done',
        text: 'The Djinni lounges upon a cloud of golden incense. “Slay Zargon in Room 100 below, then carry its **Black Horn** east into the **Volcanic Eye of Zargon**!”',
        choices: [{ label: 'To Zargon’s Lair!' }],
      },
    },
  },

  b4_eye_of_zargon_crater: {
    id: 'b4_eye_of_zargon_crater',
    name: 'The Volcanic Eye of Zargon (Area Q)',
    title: 'Underground City Lava Crater',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b4_horn_destroyed' }, nodeId: 'victory' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A roaring subterranean caldera of liquid fire—known across Underground Cynidicea as **The Eye of Zargon**—glows crimson beneath the cavern vault! Ancient tablets declare that ONLY this volcanic furnace can consume **Zargon’s Indestructible Black Horn** and stop the monster from regenerating forever.',
        choices: [
          {
            label: 'CAST ZARGON’S BLACK HORN INTO THE VOLCANIC FIRE!! (End Zargon Forever!)',
            tag: 'B4 GRAND FINALE!',
            tone: 'gold',
            condition: { hasItem: 'b4_zargon_horn' },
            effects: [{ type: 'destroy_zargon_horn' }],
            nextNodeId: 'victory',
          },
          {
            label: 'Peer into the roaring crimson lava...',
            nextNodeId: 'need_horn',
          },
        ],
      },
      need_horn: {
        id: 'need_horn',
        text: 'The magma surges hungrily. First slay **Zargon** in Room 100 just west of here to claim **Zargon’s Indestructible Black Horn**, then return and hurl it into the fire!',
        choices: [{ label: 'We will bring Zargon’s Horn!' }],
      },
      victory: {
        id: 'victory',
        text: 'Zargon’s Black Horn has melted into ash and cinder—the twelve-tentacled horror can NEVER return! Across the Underground Lake, the Brotherhood of Gorm, Magi of Usamigaras, and Warrior Maidens of Madarua cheer as the lotus-dream haze lifts from Cynidicea. Return to Tariq in Ironford Keep to claim your final honors!',
        choices: [{ label: 'Cynidicea lives again!' }],
      },
    },
  },

  // =========================================================================
  // MODULE B5: HORROR ON THE HILL (1983) — GUIDO'S FORT & ALL 5 LEVELS!
  // =========================================================================

  b5_old_timer: {
    id: 'b5_old_timer',
    name: 'The Old Timer',
    title: 'Grizzled River Shrill Scout (The Lion’s Den)',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'guidos_fort',
    buildingId: 'tavern',
    questIds: ['quest_b5_hill_ogre', 'quest_b5_hobgoblin_king', 'quest_b5_red_dragon'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b5_red_dragon', status: 'completed' } }, nodeId: 'claim_dragon' },
      { condition: { questStatus: { questId: 'quest_b5_hobgoblin_king', status: 'completed' } }, nodeId: 'claim_king' },
      { condition: { questStatus: { questId: 'quest_b5_hill_ogre', status: 'completed' } }, nodeId: 'claim_ogre' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A weathered frontiersman nurses an ale mug by the hearth of **The Lion’s Den**, squinting across the mile-wide River Shrill at the steaming 400-foot crag. “So ye’re bound for **The Hill**, eh? Fifty years I’ve watched gouts of steam curl off that old monastery—and heard screams on the wind at midnight. Buy an old man an ale and I’ll share what I know!”',
        choices: [
          {
            label: 'Buy the Old Timer a mug of ale (5 GP) for Hill lore & a parting gift!',
            tag: '5 GP · Healing Potion!',
            tone: 'gold',
            condition: { notFlag: 'b5_old_timer_gifted', minGold: 5 },
            effects: [
              { type: 'spend_gold', amount: 5 },
              { type: 'set_flag', key: 'b5_old_timer_gifted', value: true },
              { type: 'give_item', itemId: 'b5_potion_heal_3' },
              { type: 'log', text: 'The Old Timer winks and slips his Healing Draught into your pack at the ferry landing!', tone: 'gold' },
            ],
            nextNodeId: 'gifted',
          },
          {
            label: 'Accept Quest: The Bully Ogre of The Hill (Floor 1)',
            tag: '250 GP · 200 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b5_hill_ogre', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b5_hill_ogre' }],
            nextNodeId: 'quest_accepted',
          },
          {
            label: 'Accept Quest: Stronghold of the Hobgoblin King (Floor 3)',
            tag: '500 GP · 350 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b5_hobgoblin_king', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b5_hobgoblin_king' }],
            nextNodeId: 'quest_accepted',
          },
          {
            label: 'Accept Quest: The Horror on the Hill — Red Dragon (Floor 5)',
            tag: '1,200 GP · 750 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b5_red_dragon', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b5_red_dragon' }],
            nextNodeId: 'quest_accepted',
          },
          { label: 'We’ll cross River Shrill soon, Old Timer.' },
        ],
      },
      gifted: {
        id: 'gifted',
        text: '“Ha! Good ale! Listen sharp: watch for a **strange cottage** on the slopes—folks whisper an evil witch bargains there—and watch for **man-eating ghouls** in the Haunted Graveyard beside the ruined monastery. Deepest down lurks a **fire-breathing horror**! Here—take my spare **Healing Draught** before ye board the ferry!”',
        choices: [{ label: 'Thank you, Old Timer!', nextNodeId: 'root' }],
      },
      quest_accepted: {
        id: 'quest_accepted',
        text: '“May your torches burn bright across the Shrill! Remember—burn any Hobgoblin supply dumps you find to wreck their raid plans!”',
        choices: [{ label: 'Count on us.', nextNodeId: 'root' }],
      },
      claim_ogre: {
        id: 'claim_ogre',
        text: '“By Guido’s beard, ye brought down the Bully Ogre of The Hill! Here’s the fort’s bounty—and if ye still carry his head, those sisters in the Hill cottage might trade well for it!”',
        choices: [
          {
            label: 'Claim Bounty: The Bully Ogre of The Hill!',
            tag: '250 GP · 200 XP',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b5_hill_ogre' }],
            nextNodeId: 'root',
          },
        ],
      },
      claim_king: {
        id: 'claim_king',
        text: '“The Hobgoblin King is dead?! Guido’s Fort can sleep easy tonight! Take your gold and a healing vial—and watch out for the mad Labyrinth and fire-drake deeper still!”',
        choices: [
          {
            label: 'Claim Bounty: Stronghold of the Hobgoblin King!',
            tag: '500 GP · 350 XP',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b5_hobgoblin_king' }],
            nextNodeId: 'root',
          },
        ],
      },
      claim_dragon: {
        id: 'claim_dragon',
        text: '“THE YOUNG RED DRAGON IS VANQUISHED!! Every mug in The Lion’s Den raises to your names tonight! Take Guido’s grand bounty—heroes of River Shrill!”',
        choices: [
          {
            label: 'Claim Grand Bounty: The Horror on the Hill!',
            tag: '1,200 GP · 750 XP',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b5_red_dragon' }],
          },
        ],
      },
    },
  },

  b5_sisters_guido_epilogue: {
    id: 'b5_sisters_guido_epilogue',
    name: 'Rosabella & Rosalinda',
    title: 'The Cottage Sisters (Bargain Come Due!)',
    sprite: 'cleric',
    attitude: 'Wary',
    townId: 'guidos_fort',
    buildingId: 'tavern',
    appearCondition: { flag: 'b5_sisters_deal_made', notFlag: 'b5_sisters_debt_settled' },
    nodes: {
      root: {
        id: 'root',
        text: 'Two familiar plump, gray-haired sisters glide smoothly up to your table in **The Lion’s Den**, eyes gleaming beneath silk hoods. “Back from the depths of The Hill, dear friends! Our potions and scrolls served you well, yes? Now—as sworn in our cottage—we have come to claim **one treasure of our choosing** from your hoard!”',
        choices: [
          {
            label: 'Hand over the Rod of Cancellation as agreed to settle the pact cleanly',
            tag: 'Honor Pact',
            tone: 'magic',
            condition: { hasItem: 'b5_rod_cancellation' },
            effects: [
              { type: 'consume_item', itemId: 'b5_rod_cancellation' },
              { type: 'set_flag', key: 'b5_sisters_debt_settled', value: true },
              { type: 'log', text: 'Rosabella & Rosalinda accept the Rod of Cancellation with delighted bows and vanish into the dusk—your pact is honored!', tone: 'magic' },
            ],
            nextNodeId: 'settled_rod',
          },
          {
            label: 'Haggle hard! Demand 5,000 GP compensation for the priceless Rod of Cancellation!',
            tag: 'CHA 12+ · +5,000 GP!',
            tone: 'gold',
            condition: { hasItem: 'b5_rod_cancellation', minLeaderCha: 12 },
            effects: [
              { type: 'consume_item', itemId: 'b5_rod_cancellation' },
              { type: 'give_gold', amount: 5000 },
              { type: 'set_flag', key: 'b5_sisters_debt_settled', value: true },
              { type: 'log', text: 'MASTER HAGGLE! Rosabella sighs and counts out 5,000 GP in gems and trade-bars for the Rod of Cancellation!', tone: 'gold' },
            ],
            nextNodeId: 'settled_haggle',
          },
          {
            label: 'Buy out their magical claim for 800 GP and keep all your relics!',
            tag: '800 GP Buyout',
            tone: 'gold',
            condition: { minGold: 800 },
            effects: [
              { type: 'spend_gold', amount: 800 },
              { type: 'set_flag', key: 'b5_sisters_debt_settled', value: true },
              { type: 'log', text: 'The sisters weigh your 800 GP pouch, smile slyly, and dissolve the bargain—you keep every relic!', tone: 'good' },
            ],
            nextNodeId: 'settled_gold',
          },
          { label: '“We’ll settle accounts once we’ve sorted our packs.”' },
        ],
      },
      settled_rod: {
        id: 'settled_rod',
        text: '“An honorable band! May fortune smile upon your next road.” With a shimmer of illusion, the two sisters step out into the river mist and are gone.',
        choices: [{ label: 'Fair deal.' }],
      },
      settled_haggle: {
        id: 'settled_haggle',
        text: '“Shrewd as dwarven bankers! Very well—take five thousand gold in diamonds and leave us the Rod!” They depart chuckling darkly.',
        choices: [{ label: 'A king’s ransom!' }],
      },
      settled_gold: {
        id: 'settled_gold',
        text: '“Coin spends as cleanly as magic, dears. Consider our ledger closed!”',
        choices: [{ label: 'Good riddance.' }],
      },
    },
  },

  b5_berry_glade: {
    id: 'b5_berry_glade',
    name: 'Glade of Magical Berries (#6)',
    title: 'Enchanted Hillside Bushes',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b5_berries_picked' }, nodeId: 'picked' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Three wild hillside bushes sag beneath clusters of bright crimson berries humming with faint restorative warmth.',
        choices: [
          {
            label: 'Eat fresh Magical Berries & pack spare rations (+6 HP, cures poison, +2 Rations)',
            tag: 'Magical Heal',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b5_berries_picked', value: true },
              { type: 'mark_prop_used' },
              { type: 'heal_party', amount: 6 },
              { type: 'give_rations', amount: 2 },
              { type: 'log', text: 'MAGICAL BERRIES (#6): Sweet crimson fruit restores +6 HP to every adventurer and yields +2 Rations!', tone: 'good' },
            ],
            nextNodeId: 'picked',
          },
          { label: 'Leave the bushes untouched for now.' },
        ],
      },
      picked: {
        id: 'picked',
        text: 'The berry bushes have been picked clean, their crimson magic spent.',
        choices: [{ label: 'Continue up The Hill.' }],
      },
    },
  },

  b5_sisters_cottage: {
    id: 'b5_sisters_cottage',
    name: 'Rosabella & Rosalinda’s Cottage (#13)',
    title: 'Mysterious Illusory Hillside Mansion',
    sprite: 'cleric',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Beyond an illusory stone garden wall sits a spotless cozy cottage smelling of lavender and baking bread. Two plump gray-haired sisters—**Rosabella** (a sharp-eyed cleric) and **Rosalinda** (a veiled mage)—pour tea calmly. “Welcome, travelers! The Hill is cruel to the unprepared. What bargain brings you to our door?”',
        choices: [
          {
            label: 'Pay 40 GP for their map notes on The Hill’s secret trails & monsters',
            tag: '40 GP · Reveals Map!',
            tone: 'gold',
            condition: { notFlag: 'b5_sisters_intel_bought', minGold: 40 },
            effects: [
              { type: 'spend_gold', amount: 40 },
              { type: 'set_flag', key: 'b5_sisters_intel_bought', value: true },
              { type: 'reveal_secrets' },
              { type: 'log', text: 'Rosalinda sketches The Hill’s layout: "Avoid the Bully Ogre south-west until ready, befriend the Peaceful Neanderthals east, and seek the Haunted Graveyard south-east to enter the Ruined Monastery!"', tone: 'gold' },
            ],
            nextNodeId: 'intel',
          },
          {
            label: 'Deliver the Bully Ogre’s Severed Head! (Full Healing + 200 GP Reward)',
            tag: 'Ogre Head Trophy!',
            tone: 'gold',
            condition: { hasItem: 'b5_ogre_head', notFlag: 'b5_sisters_ogre_turned_in' },
            effects: [
              { type: 'consume_item', itemId: 'b5_ogre_head' },
              { type: 'set_flag', key: 'b5_sisters_ogre_turned_in', value: true },
              { type: 'heal_party', amount: 30 },
              { type: 'give_gold', amount: 200 },
              { type: 'log', text: 'Rosabella beams with triumph! She channels potent clerical healing (FULL HP restored) and rewards you with 200 GP!', tone: 'gold' },
            ],
            nextNodeId: 'ogre_reward',
          },
          {
            label: 'Accept the Sisters’ Faustian Deal: Take Healing + Invisibility Potions now, owe 1 treasure back in Guido’s Fort!',
            tag: 'Magic Now · Debt Later!',
            tone: 'magic',
            condition: { notFlag: 'b5_sisters_deal_made' },
            effects: [
              { type: 'set_flag', key: 'b5_sisters_deal_made', value: true },
              { type: 'give_item', itemId: 'potion_heal' },
              { type: 'give_item', itemId: 'potion_invisibility' },
              { type: 'log', text: 'PACT SEALED! Rosabella & Rosalinda gift you a Potion of Healing & Potion of Invisibility—and whisper they will collect ONE treasure of their choice back at The Lion’s Den!', tone: 'magic' },
            ],
            nextNodeId: 'deal_sealed',
          },
          { label: 'Thank them politely and step back outside.' },
        ],
      },
      intel: {
        id: 'intel',
        text: '“Watch the geothermal steam vents—Steam Weevils burn like coals—and if you slay that dreadful **Bully Ogre** to the southwest and bring us his head, Rosabella will mend every wound you carry!”',
        choices: [{ label: 'Good to know.', nextNodeId: 'root' }],
      },
      ogre_reward: {
        id: 'ogre_reward',
        text: '“That brute plagued our garden for three winters! Let healing light knit your bones, brave souls—and take this purse of 200 GP besides!”',
        choices: [{ label: 'Pleasure doing business.', nextNodeId: 'root' }],
      },
      deal_sealed: {
        id: 'deal_sealed',
        text: '“Drink deep when the Dragon breathes, dears... We shall meet again over ale at **The Lion’s Den** in Guido’s Fort!”',
        choices: [{ label: 'We’ll remember our bargain.' }],
      },
    },
  },

  b5_neanderthals: {
    id: 'b5_neanderthals',
    name: 'Peaceful Neanderthals (#16)',
    title: 'Hillside Cave-Dwellers',
    sprite: 'dwarf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b5_neanderthals_helped' }, nodeId: 'friends' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A small clan of broad-shouldered cave-dwellers clutches stone spears defensively until they see you aren’t Hobgoblins or Ogres. Their elder gestures urgently toward the southeast Monastery ruins: four of their kin were dragged down there as prisoners!',
        choices: [
          {
            label: 'Promise to free their kin in the Ruined Monastery & accept trail supplies (+3 Torches, +2 Rations)',
            tag: 'Allies!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b5_neanderthals_helped', value: true },
              { type: 'give_torches', amount: 3 },
              { type: 'give_rations', amount: 2 },
              { type: 'log', text: 'The Neanderthal elder presses +3 pitch Torches and +2 dried Rations into your hands, pointing toward the Haunted Graveyard entry to the Monastery!', tone: 'good' },
            ],
            nextNodeId: 'friends',
          },
          { label: 'Nod respectfully and move along.' },
        ],
      },
      friends: {
        id: 'friends',
        text: 'The cave-dwellers tap their hearts gratefully. “Free our brothers in the Monastery below, and watch out for the red fire-beast far beneath the rock!”',
        choices: [{ label: 'We will bring them home.' }],
      },
    },
  },

  b5_magic_fountain: {
    id: 'b5_magic_fountain',
    name: 'Garden of the Magic Fountain (#30)',
    title: 'Ancient Monastic Courtyard',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'In the quiet sunlit heart of the Ruined Monastery, crystal water arcs from a carved stone basin. Ancient inscriptions warn: *“Drink once—some find titanic vigor, others bitter ruin!”* The cloister walls also offer a rare safe spot to catch your breath.',
        choices: [
          {
            label: 'Have every untested hero DRINK from the Magic Fountain! (Table 4 1d8 Gamble!)',
            tag: 'Permanent 1d8!',
            tone: 'magic',
            effects: [{ type: 'roll_b5_magic_fountain' }],
            nextNodeId: 'drank',
          },
          {
            label: 'Rest quietly in the Monastery Courtyard (Safe Haven Rest!)',
            tag: 'Heal + Spells',
            tone: 'gold',
            effects: [{ type: 'dungeon_safe_rest', factionName: 'Monastery Magic Garden' }],
          },
          { label: 'Step away from the fountain.' },
        ],
      },
      drank: {
        id: 'drank',
        text: 'The crystal ripples settle back into glassy calm, reflecting the ruined cloister arches above.',
        choices: [{ label: 'Press deeper into the Monastery.' }],
      },
    },
  },

  b5_monastery_prisoners: {
    id: 'b5_monastery_prisoners',
    name: 'Prison of the Neanderthals (#34)',
    title: 'Four Chained Cave-Dwellers',
    sprite: 'dwarf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b5_neanderthals_freed' }, nodeId: 'freed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Four bruised Neanderthals sit chained to rusted iron rings beside the Hobgoblin supply room. Seeing your lanterns, they rattle their fetters hopefully!',
        choices: [
          {
            label: 'Unlock their chains and guide them back toward the surface! (+150 XP & Reveals Secrets)',
            tag: 'Rescue!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b5_neanderthals_freed', value: true },
              { type: 'sabotage_supplies', xpBonus: 150, label: 'Freed the 4 Neanderthal captives from Monastery Prison #34' },
              { type: 'reveal_secrets' },
              { type: 'remove_dungeon_npc' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Wait until the nearby Hobgoblins are cleared.' },
        ],
      },
      freed: {
        id: 'freed',
        text: 'Grateful beyond words, the Neanderthals point out the hidden secret door in the northern Old Tomb before hurrying safely up to their clan!',
        choices: [{ label: 'Travel safely!' }],
      },
    },
  },

  b5_supply_room_35: {
    id: 'b5_supply_room_35',
    name: 'Hobgoblin Supply Room (#35)',
    title: 'Monastery Invasion Stores',
    sprite: 'prop_oil_barrel',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b5_supply_35_done' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Crates of iron arrowheads, cured rations, and dry pitch torches are stacked floor-to-ceiling—clearly stockpiled for a Hobgoblin assault on Guido’s Fort!',
        choices: [
          {
            label: 'Torch & SABOTAGE the Hobgoblin invasion stores! (+200 Bonus XP)',
            tag: '+200 XP · Sabotage',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b5_supply_35_done', value: true },
              { type: 'mark_prop_used' },
              { type: 'sabotage_supplies', xpBonus: 200, label: 'Destroyed Monastery Hobgoblin Supply Room (#35)' },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Salvage +2 Torches & +2 Rations before wrecking the rest (+100 Bonus XP)',
            tag: 'Supplies + 100 XP',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b5_supply_35_done', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_torches', amount: 2 },
              { type: 'give_rations', amount: 2 },
              { type: 'sabotage_supplies', xpBonus: 100, label: 'Looted & ruined Monastery Supply Room (#35)' },
            ],
            nextNodeId: 'done',
          },
          { label: 'Leave the supply room untouched.' },
        ],
      },
      done: {
        id: 'done',
        text: 'Smoldering cinders and ruined arrow bundles litter the floor—Guido’s Fort is safer for it!',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b5_cullen_defilch: {
    id: 'b5_cullen_defilch',
    name: 'Cullen DeFilch (#43)',
    title: 'Imprisoned Thief (Lv 2)',
    sprite: 'thief',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b5_cullen_rescued' }, nodeId: 'rescued' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A wiry young rogue rattles the bars of a Bugbear cell. “Psst! **Cullen DeFilch**, locksmith and scout! Those hairy brutes jumped me before I could slip past the Hobgoblin King’s guards. Spring me and I’ll watch your backs—or pay you well back at Guido’s Fort!”',
        choices: [
          {
            label: 'Free Cullen & invite him to join your active party! (Lv 2 Thief)',
            tag: 'Recruit Thief!',
            tone: 'gold',
            condition: { hasOpenHeroSlot: true },
            effects: [
              { type: 'set_flag', key: 'b5_cullen_rescued', value: true },
              { type: 'recruit_hero', heroClass: 'thief', name: 'Cullen DeFilch', level: 2 },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Cullen DeFilch (Lv 2 Thief) grabs a spare dagger and joins your expedition!', tone: 'gold' },
            ],
            nextNodeId: 'rescued',
          },
          {
            label: 'Unlock his cell & point him toward the surface (+150 GP reward & reveals traps/secrets)',
            tag: 'Rescue · +150 GP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b5_cullen_rescued', value: true },
              { type: 'give_gold', amount: 150 },
              { type: 'reveal_secrets' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Cullen DeFilch slips you his hidden 150 GP stash, marks the secret doors ahead, and dashes safely for River Shrill!', tone: 'gold' },
            ],
            nextNodeId: 'rescued',
          },
          { label: 'Hold tight—we’ll clear the hallway first.' },
        ],
      },
      rescued: {
        id: 'rescued',
        text: 'The prison cell stands unlocked and empty.',
        choices: [{ label: 'Carry on.' }],
      },
    },
  },

  b5_gareth_ironhand: {
    id: 'b5_gareth_ironhand',
    name: 'Gareth Ironhand (#49)',
    title: 'Chained Dwarf Smith (Lv 2)',
    sprite: 'dwarf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b5_gareth_rescued' }, nodeId: 'rescued' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Soot-stained and furious, a stout dwarf blacksmith is chained to a Hobgoblin anvil, forced to hammer crude spearheads. “Bah! **Gareth Ironhand** at your service! Break these blasted links and I’ll cleave Hobgoblins alongside ye—or mend your gear and pay 150 GP!”',
        choices: [
          {
            label: 'Shatter Gareth’s chains & recruit him into your party! (Lv 2 Dwarf)',
            tag: 'Recruit Dwarf!',
            tone: 'gold',
            condition: { hasOpenHeroSlot: true },
            effects: [
              { type: 'set_flag', key: 'b5_gareth_rescued', value: true },
              { type: 'recruit_hero', heroClass: 'dwarf', name: 'Gareth Ironhand', level: 2 },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Gareth Ironhand (Lv 2 Dwarf) hefts his warhammer and joins your party!', tone: 'gold' },
            ],
            nextNodeId: 'rescued',
          },
          {
            label: 'Free Gareth & send him safely back to Guido’s Fort (+150 GP & +5 HP rally)',
            tag: 'Rescue · +150 GP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b5_gareth_rescued', value: true },
              { type: 'give_gold', amount: 150 },
              { type: 'heal_party', amount: 5 },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Gareth Ironhand hammers out your dented buckles (+5 HP rally), hands over 150 GP in dwarf-silver, and marches safely back to Guido’s Fort!', tone: 'gold' },
            ],
            nextNodeId: 'rescued',
          },
          { label: 'Wait until the smithy is secure.' },
        ],
      },
      rescued: {
        id: 'rescued',
        text: 'Broken iron links lie beside the cooling forge.',
        choices: [{ label: 'Onward!' }],
      },
    },
  },

  b5_arena_wardogs: {
    id: 'b5_arena_wardogs',
    name: 'Goblin Arena War Dogs (#51)',
    title: 'Loyal Hounds of Fallen Heroes',
    sprite: 'mountain_lion',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b5_wardogs_resolved' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'In the blood-stained pit of the Goblin Arena, two lean, scarred **War Dogs** snarl protectively beside the bodies of four fallen adventurers—whose packs still glint with a **Shortsword +1** and a **Ring of Protection +1**!',
        choices: [
          {
            label: 'Toss 2 Rations gently to befriend the loyal War Dogs & claim the fallen gear!',
            tag: '2 Rations · Peaceful',
            tone: 'gold',
            condition: { minRations: 2 },
            effects: [
              { type: 'spend_rations', amount: 2 },
              { type: 'set_flag', key: 'b5_wardogs_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_item', itemId: 'shadowfang_1' },
              { type: 'give_item', itemId: 'ring_prot_1' },
              { type: 'log', text: 'The starving War Dogs wolf down your rations, wagging their tails as they let you recover Shortsword +1 & Ring of Protection +1!', tone: 'gold' },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Force past the snapping hounds to seize the gear anyway!',
            tag: 'Takes 5 Dmg',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b5_wardogs_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'damage_party', amount: 5, source: 'Arena War Dogs' },
              { type: 'give_item', itemId: 'shadowfang_1' },
              { type: 'give_item', itemId: 'ring_prot_1' },
              { type: 'log', text: 'You drive off the fierce War Dogs with bruised arms (-5 HP) and recover Shortsword +1 & Ring of Protection +1.', tone: 'warn' },
            ],
            nextNodeId: 'done',
          },
          { label: 'Back away until you have rations to spare.' },
        ],
      },
      done: {
        id: 'done',
        text: 'The arena pit is quiet; the fallen adventurers’ relics are safely in your pack.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b5_supply_room_52: {
    id: 'b5_supply_room_52',
    name: 'Main Hobgoblin War-Stores (#52)',
    title: 'King’s Siege Depot',
    sprite: 'prop_oil_barrel',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b5_supply_52_done' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A massive underground depot holds hundreds of iron shields, oil kegs, and siege ladders earmarked for the Hobgoblin King’s grand raid across River Shrill!',
        choices: [
          {
            label: 'Ignite the oil kegs & SABOTAGE the King’s war-stores! (+400 Bonus XP)',
            tag: '+400 XP · Sabotage!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b5_supply_52_done', value: true },
              { type: 'mark_prop_used' },
              { type: 'sabotage_supplies', xpBonus: 400, label: 'Annihilated the Hobgoblin King’s Main War-Stores (#52)' },
            ],
            nextNodeId: 'done',
          },
          { label: 'Leave the depot for now.' },
        ],
      },
      done: {
        id: 'done',
        text: 'Blackened beams and melted iron racks are all that remain of the Hobgoblin invasion depot!',
        choices: [{ label: 'Well done.' }],
      },
    },
  },

  b5_derywinki_parley: {
    id: 'b5_derywinki_parley',
    name: 'Emperor Derywinki III (#78)',
    title: 'Self-Proclaimed Emperor of the Lower World',
    sprite: 'berserker',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b5_derywinki_allied' }, nodeId: 'allied' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A wild-eyed berserker wearing a battered tin colander as a crown and gripping a gleaming **Shield +2** points his broadsword at your noses! “HALT, PEASANTS!! You stand before **EMPEROR DERYWINKI THE THIRD**, Supreme Monarch of the Lower World! KNEEL AT ONCE OR LOSE YOUR HEADS!!”',
        choices: [
          {
            label: 'KNEEL respectfully! “All hail Emperor Derywinki III, Lord of the Labyrinth!”',
            tag: 'Peaceful Truce!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b5_derywinki_allied', value: true },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'log', text: 'Emperor Derywinki III swells with royal pride! All Berserkers on Floor 4 grant you TRUCE!', tone: 'gold' },
            ],
            nextNodeId: 'allied',
          },
          {
            label: 'Kneel AND warn him that “rebel Owlbears” west of here refuse to bow to him!',
            tag: 'Incite vs Owlbears!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b5_derywinki_allied', value: true },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'incite_faction', faction: 'humanoid', targetFaction: 'vermin' },
              { type: 'log', text: '“TREASONOUS OWLBEARS?!” Emperor Derywinki III roars and leads his berserkers westward to crush the Owlbear Den!', tone: 'magic' },
            ],
            nextNodeId: 'allied',
          },
          {
            label: '“You’re mad—drop that Shield +2!” (Attack Emperor Derywinki III!)',
            tag: 'Combat',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
        ],
      },
      allied: {
        id: 'allied',
        text: 'Emperor Derywinki III taps your shoulders ceremonially with the flat of his blade. “Rise, Loyal Dukes of the Octagons! Beware the steam vents south and the Red Fire-Wyrm below!”',
        choices: [{ label: 'Long live the Emperor!' }],
      },
    },
  },

  b5_stream_camp: {
    id: 'b5_stream_camp',
    name: 'Phosphorescent Underground Stream (#84)',
    title: 'Labyrinth Safe Camp',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Soft blue-green phosphorescent lichen casts a serene glow along the cool subterranean stream winding down toward Dungeon Level III (the Lava Caverns). No monsters dare approach this bright bank.',
        choices: [
          {
            label: 'Make camp beside the glowing stream (Safe Haven Rest!)',
            tag: 'Heal + Spells',
            tone: 'gold',
            effects: [{ type: 'dungeon_safe_rest', factionName: 'Phosphorescent Stream Camp' }],
          },
          { label: 'Descend toward the Bridges of Death.' },
        ],
      },
    },
  },

  b5_lava_lizard_sneak: {
    id: 'b5_lava_lizard_sneak',
    name: 'Basking Lava Lizards (#98)',
    title: 'Volcanic Ruby Nest',
    sprite: 'lava_lizard',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b5_lava_nest_cleared' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Two massive, craggy **Lava Lizards** slumber beside a pulsing crack of magma—half-buried in uncut volcanic rubies worth **350 GP**. Any loud clank of steel will wake them in a flash of searing heat!',
        choices: [
          {
            label: 'Have your Thief silently pluck the volcanic rubies without waking the lizards!',
            tag: 'Thief Stealth · +350 GP',
            tone: 'gold',
            condition: { hasClass: 'thief' },
            effects: [
              { type: 'set_flag', key: 'b5_lava_nest_cleared', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_gold', amount: 350 },
              { type: 'log', text: 'SILENT HANDS! Your Thief lifts 350 GP in uncut volcanic rubies while the Lava Lizards snore peacefully!', tone: 'gold' },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Carefully pry out a single loose ruby (+120 GP) and slip away quietly',
            tag: 'Cautious · +120 GP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b5_lava_nest_cleared', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_gold', amount: 120 },
              { type: 'log', text: 'You ease a bright 120 GP ruby free without disturbing the slumbering volcanic reptiles.', tone: 'good' },
            ],
            nextNodeId: 'done',
          },
          { label: 'Leave the sleeping lizards alone.' },
        ],
      },
      done: {
        id: 'done',
        text: 'Only glowing basalt dust remains beside the magma fissure.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b5_red_dragon_parley: {
    id: 'b5_red_dragon_parley',
    name: 'Young Red Dragon of The Hill (#101)',
    title: 'Crafty Fire-Wyrm of the Deep Cavern',
    sprite: 'red_dragon',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b5_dragon_subdued' }, nodeId: 'subdued' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A resonant, cultured voice echoes from behind a stalagmite via *Ventriloquism* before a sleek, scarlet-scaled **Young Red Dragon** unfolds its wings atop a mound of gold! “Ah! Clever little mortals from Guido’s Fort! Come to admire my gleaming scales—or to become roasted supper? Speak quickly, for I do enjoy good conversation before I dine!”',
        choices: [
          {
            label: 'Brandish the Dragonslayer Sword & demand the wyrm’s SUBDUAL & truce!',
            tag: 'Dragonslayer · Subdue!',
            tone: 'magic',
            condition: { hasItem: 'b5_dragonslayer_1' },
            effects: [{ type: 'subdue_b5_dragon' }],
            nextNodeId: 'subdued',
          },
          {
            label: 'Flatter the wyrm masterfully & negotiate a peaceful withdrawal from The Hill!',
            tag: 'CHA 14+ · Subdue!',
            tone: 'gold',
            condition: { minLeaderCha: 14 },
            effects: [{ type: 'subdue_b5_dragon' }],
            nextNodeId: 'subdued',
          },
          {
            label: '“Enough riddles, wyrm—DRAW STEEL AND STRIKE!!”',
            tag: 'DRAGON COMBAT!',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
          { label: 'Bow politely and back away to prepare (check Room #99 west first!).' },
        ],
      },
      subdued: {
        id: 'subdued',
        text: 'Smoke curls lazily from the Young Red Dragon’s nostrils as it lowers its horned crest. “Well played, bold mortals! Take the **Rod of Cancellation** from my hoard and depart via my **Escape Tunnel** east—I shall trouble Guido’s Fort no more!”',
        choices: [{ label: 'A legendary victory!' }],
      },
    },
  },

  b5_escape_tunnel: {
    id: 'b5_escape_tunnel',
    name: 'Mile-Long Escape Tunnel (#19)',
    title: 'Dragon’s Secret Exit to Guido’s Fort',
    sprite: 'prop_obstacle',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Fresh pine-scented air rushes down this smooth natural lava tube—the Red Dragon’s mile-long secret exit emerging right on the riverbank opposite **Guido’s Fort**!',
        choices: [
          {
            label: 'Ascend the Mile-Long Escape Tunnel straight back to Guido’s Fort!',
            tag: 'Return to Town!',
            tone: 'gold',
            effects: [
              {
                type: 'exit_to_town',
                message: 'Your band emerges into cool daylight beside River Shrill and ferries victoriously back to Guido’s Fort!',
              },
            ],
          },
          { label: 'Stay in the Dragon’s Cavern a bit longer.' },
        ],
      },
    },
  },

  // ============================================================================
  // MODULE B6: THE VEILED SOCIETY (Specularum & 3-Act Urban Intrigue)
  // ============================================================================

  b6_gate_guard: {
    id: 'b6_gate_guard',
    name: 'Corrupt Gate Watchman',
    title: 'Specularum North Gate Customs',
    sprite: 'fighter',
    attitude: 'Wary',
    townId: 'specularum',
    buildingId: 'watch',
    entryRules: [{ condition: { flag: 'b6_gate_cleared' }, nodeId: 'cleared' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A bored watchman halts you beneath Specularum’s North Gate arch, eyeing your blades. “Festival of Lucor customs: **1 GP** gate toll—and every sword, axe, or mace gets peace-bound with cloth thongs! Draw unbound steel in Duke Stefan’s streets and you’ll swing from the gallows!”',
        choices: [
          {
            label: 'Pay the 1 GP toll and let him tie cloth thongs around your hilts.',
            tag: '1 GP · Lawful',
            tone: 'gold',
            condition: { minGold: 1 },
            effects: [
              { type: 'spend_gold', amount: 1 },
              { type: 'set_flag', key: 'b6_gate_cleared', value: true },
              { type: 'log', text: 'Paid Specularum gate toll (watchman pockets 3 sp). Weapons peace-bound for the Festival of Lucor!', tone: 'normal' },
            ],
            nextNodeId: 'cleared',
          },
          {
            label: '“We know the real toll is 5 sp, friend—keep the peace and wave us in.”',
            tag: 'CHA 12+ · Free',
            tone: 'magic',
            condition: { minLeaderCha: 12 },
            effects: [
              { type: 'set_flag', key: 'b6_gate_cleared', value: true },
              { type: 'log', text: 'Called the watchman’s bluff! He grins sheepishly and waves your band into Specularum.', tone: 'good' },
            ],
            nextNodeId: 'cleared',
          },
          { label: 'Step back toward the square.' },
        ],
      },
      cleared: {
        id: 'cleared',
        text: '“Keep your noses clean during the Festival of Lucor! Houses **Radu**, **Torenescu**, and **Vorloi** have been spoiling for blood all week.”',
        choices: [{ label: 'Move along.' }],
      },
    },
  },

  b6_festival_lucor: {
    id: 'b6_festival_lucor',
    name: 'Lady Magda’s Procession',
    title: 'Festival of Lucor — Plaza Standoff',
    sprite: 'elf',
    attitude: 'Neutral',
    townId: 'specularum',
    buildingId: 'temple',
    entryRules: [{ condition: { flag: 'b6_festival_resolved' }, nodeId: 'after' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Drums pound across the Plaza of Lucor as **Lady Magda Torenescu’s** gilded litter passes. Suddenly two burly **Radu** dock-toughs shove her litter-bearer into the cobbles, jeering while **Vorloi** green-livery men watch tensely!',
        choices: [
          {
            label: 'Step in to shield Lady Magda and drive off the Radu agitators!',
            tag: 'Back Torenescu',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b6_festival_resolved', value: true },
              { type: 'set_flag', key: 'b6_faction_lean', value: 'torenescu' },
              { type: 'give_gold', amount: 15 },
              { type: 'log', text: 'Lady Magda tosses you 15 GP and whispers that House Torenescu remembers its friends!', tone: 'gold' },
            ],
            nextNodeId: 'after',
          },
          {
            label: 'Laugh and trip the Torenescu bearer alongside the Radu toughs!',
            tag: 'Back Radu',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b6_festival_resolved', value: true },
              { type: 'set_flag', key: 'b6_faction_lean', value: 'radu' },
              { type: 'give_gold', amount: 20 },
              { type: 'log', text: 'A grinning Radu foreman slips you 20 GP — “The Veiled Ones like folk with sharp elbows!”', tone: 'warn' },
            ],
            nextNodeId: 'after',
          },
          {
            label: 'Hold back and watch Vorloi’s green-clad guards break up the brawl.',
            tag: 'Stay Neutral',
            effects: [
              { type: 'set_flag', key: 'b6_festival_resolved', value: true },
              { type: 'set_flag', key: 'b6_faction_lean', value: 'vorloi' },
              { type: 'log', text: 'You observe quietly as Vorloi guards restore order — noting the bitter rivalry between all three houses.', tone: 'normal' },
            ],
            nextNodeId: 'after',
          },
        ],
      },
      after: {
        id: 'after',
        text: 'Festival banners flutter over the fountain, though muttered rumors of hooded assassins already sour the merriment.',
        choices: [{ label: 'Continue exploring Specularum.' }],
      },
    },
  },

  b6_goodwife_thanato: {
    id: 'b6_goodwife_thanato',
    name: 'Goodwife Thanato',
    title: 'Old Town Housewife (Cellar Trapdoor)',
    sprite: 'halfling',
    attitude: 'Friendly',
    townId: 'specularum',
    buildingId: 'tavern',
    questIds: ['quest_b6_murder_beneath'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b6_murder_beneath', status: 'claimed' } }, nodeId: 'done' },
      { condition: { questStatus: { questId: 'quest_b6_murder_beneath', status: 'completed' } }, nodeId: 'turnin' },
      { condition: { flag: 'b6_found_lucia' }, nodeId: 'turnin' },
      { condition: { questStatus: { questId: 'quest_b6_murder_beneath', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A frantic woman clutches her shawl beside the cellar trapdoor in Old Town. “Please, brave folk! Scraping shovels and eerie voices echo right beneath my root cellar—demons, I swear it! Take this 1 GP and climb down my **Cellar Trapdoor** right here to see what’s tunneling beneath Specularum!”',
        choices: [
          {
            label: 'Accept Quest: “Voices Beneath the Floors” (+1 GP advance)',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [
              { type: 'accept_quest', questId: 'quest_b6_murder_beneath' },
              { type: 'give_gold', amount: 1 },
            ],
            nextNodeId: 'active',
          },
          { label: 'Maybe in a moment.' },
        ],
      },
      active: {
        id: 'active',
        text: '“My **Cellar Trapdoor** is right beside me on the cobbles! Step right onto it—or leave via the World Map—to descend into **Beneath the Floors (Floor 1)**!”',
        choices: [{ label: 'We’ll investigate right away.' }],
      },
      turnin: {
        id: 'turnin',
        text: '“Sweet mercy—poor **Lucia Vorloi** murdered beneath the city?! Thank heaven you uncovered those tunnels and found the planted signet ring! Speak with **Baron Vorloi** across the plaza and **Aristo on Vinter’s Lane**!”',
        choices: [
          {
            label: 'Claim Reward: Voices Beneath the Floors (+200 GP & +220 XP each)',
            tag: 'Complete Quest!',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b6_murder_beneath', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b6_murder_beneath' }],
            nextNodeId: 'done',
          },
          { label: 'We’ll follow the trail to Vinter’s Lane.' },
        ],
      },
      done: {
        id: 'done',
        text: '“My cellar is quiet again at last—may Lucor watch over you in those dark alleys!”',
        choices: [{ label: 'Stay safe, Goodwife.' }],
      },
    },
  },

  b6_theosius: {
    id: 'b6_theosius',
    name: 'Theosius of House Torenescu',
    title: 'Torenescu Craftsman & Agent',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'specularum',
    buildingId: 'tavern',
    questIds: ['quest_b6_simion_contract'],
    entryRules: [
      { condition: { flag: 'b6_simion_assassinated' }, nodeId: 'betrayed' },
      { condition: { questStatus: { questId: 'quest_b6_simion_contract', status: 'claimed' } }, nodeId: 'done' },
      { condition: { flag: 'b6_flaviare_slain' }, nodeId: 'turnin' },
      { condition: { flag: 'b6_contract_torenescu' }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A broad-shouldered artisan in Torenescu blue leans close. “With riots flaring over Lucia Vorloi’s murder, **Simion Torenescu** arrives tonight aboard the ship *Jade Sea* at the wharf. Escort him safely past any Radu thugs in **Vinter’s Lane (Floor 2)** and House Torenescu pays **500 GP**!”',
        choices: [
          {
            label: 'Take the Torenescu Bodyguard Contract (+3 GP advance & Quest)',
            tag: 'Heroic Path',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b6_contract_torenescu', value: true },
              { type: 'accept_quest', questId: 'quest_b6_simion_contract' },
              { type: 'give_gold', amount: 3 },
              { type: 'log', text: 'Accepted Theosius’s contract to escort Simion Torenescu safely from the Jade Sea wharf!', tone: 'gold' },
            ],
            nextNodeId: 'active',
          },
          { label: 'Let me hear all sides first.' },
        ],
      },
      active: {
        id: 'active',
        text: '“Meet **Simion Torenescu** on the Wharf in **Streets of Specularum (Floor 2)**! Watch the streetlamps—the Veiled Society loves attacking in sudden darkness!”',
        choices: [{ label: 'We’ll keep Simion alive.' }],
      },
      turnin: {
        id: 'turnin',
        text: '“By Lucor, you cut down red-haired **Flaviare** and delivered Simion safely! House Torenescu honors its word—take your **500 GP** bounty!”',
        choices: [
          {
            label: 'Claim Torenescu Escort Reward (+500 GP & +350 XP each)',
            tag: 'Complete Quest!',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b6_simion_contract', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b6_simion_contract' }],
            nextNodeId: 'done',
          },
          { label: 'Glad to help, Theosius.' },
        ],
      },
      done: {
        id: 'done',
        text: '“With Simion safe and Flaviare exposed, finish this at the **Blue Water Mead Hall (Floor 3)**!”',
        choices: [{ label: 'We’re on it.' }],
      },
      betrayed: {
        id: 'betrayed',
        text: 'Theosius spits at your boots, his hand white on his belt-knife. “Simion Torenescu’s blood is on YOUR hands, Veiled Society curs! Stay clear of The Hill!”',
        choices: [{ label: 'Walk away smiling coldly.' }],
      },
    },
  },

  b6_veiled_courier: {
    id: 'b6_veiled_courier',
    name: 'Hooded Veiled Courier',
    title: 'Shadow Recruiter of the Veiled Society',
    sprite: 'thief',
    attitude: 'Wary',
    townId: 'specularum',
    buildingId: 'tavern',
    questIds: ['quest_b6_simion_contract'],
    entryRules: [
      { condition: { flag: 'b6_joined_veiled_society' }, nodeId: 'brotherhood' },
      { condition: { flag: 'b6_simion_assassinated' }, nodeId: 'hit_done' },
      { condition: { flag: 'b6_contract_veiled' }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A figure in a black linen cowl steps from the tavern shadow and tosses a clinking purse at your feet (**20 GP**). “Smart blades don’t die for old nobles. **Simion Torenescu** lands at the *Jade Sea* wharf tonight. Slay him for the **Veiled Society**, and you’ll earn blood-gold, our **secret password**, and a direct invitation into the **Blue Water Mead Hall**...”',
        choices: [
          {
            label: 'Accept the Veiled Society Hit Contract (+20 GP retainer — Evil/Mercenary Path!)',
            tag: 'Veiled Path · 20 GP',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b6_contract_veiled', value: true },
              { type: 'accept_quest', questId: 'quest_b6_simion_contract' },
              { type: 'give_gold', amount: 20 },
              { type: 'log', text: 'Accepted the Veiled Society’s midnight contract on Simion Torenescu (+20 GP retainer)!', tone: 'warn' },
            ],
            nextNodeId: 'active',
          },
          { label: 'Refuse his blood-gold and walk away.' },
        ],
      },
      active: {
        id: 'active',
        text: '“Find **Simion Torenescu** at the Wharf in **Streets of Specularum (Floor 2)** and put steel in his ribs. Flaviare will salute you—and the Mead Hall doors will open.”',
        choices: [{ label: 'Consider it done.' }],
      },
      hit_done: {
        id: 'hit_done',
        text: 'The hooded courier bows deeply. “Clean work on Simion Torenescu! The password **‘Purple Tide’** gets you past Akarios at the **Blue Water Mead Hall (Floor 3)**—and Zweis Radu himself is watching your rise.”',
        choices: [
          {
            label: 'Claim Veiled Society Contract Bounty (+500 GP & +350 XP each)',
            tag: 'Complete Quest!',
            tone: 'danger',
            condition: { questStatus: { questId: 'quest_b6_simion_contract', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b6_simion_contract' }],
            nextNodeId: 'brotherhood',
          },
          { label: 'To the Blue Water Mead Hall.' },
        ],
      },
      brotherhood: {
        id: 'brotherhood',
        text: '“Hail, sworn blade of the **Veiled Society**! Specularum’s alleys belong to us now—Zweis Radu’s purse and shadows are always open to you.”',
        choices: [{ label: 'Shadow guide us.' }],
      },
    },
  },

  b6_aristo_wine: {
    id: 'b6_aristo_wine',
    name: 'Aristo the Wine Merchant',
    title: 'Vinter’s Lane Vintner',
    sprite: 'dwarf',
    attitude: 'Neutral',
    townId: 'specularum',
    buildingId: 'outfitter',
    questIds: ['quest_b6_siren_bloom'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b6_siren_bloom', status: 'completed' } }, nodeId: 'siren_turnin' },
      { condition: { flag: 'b6_suspect_akarios' }, nodeId: 'after_ledger' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Casks of dark sweet vintage line Vinter’s Lane. **Aristo** wipes his hands on his apron. “Finest imported **Trouscan Estates Sweet Brown Wine** in Specularum—brought straight off Radu merchant ships! What brings armed delvers to my shop?”',
        choices: [
          {
            label: 'Show the Trouscan bottle from Turano’s cellar: “Who bought this wine—a red-haired man smelling of naval pitch?”',
            tag: 'Forensic Deduction!',
            tone: 'gold',
            condition: { flag: 'b6_clue_wine' },
            effects: [
              { type: 'set_flag', key: 'b6_suspect_akarios', value: true },
              { type: 'set_flag', key: 'b6_knows_mead_hall', value: true },
              { type: 'log', text: 'DEDUCTION!! Aristo’s ledger fingers red-haired shipwright AKARIOS — who drinks every night at the Blue Water Mead Hall (Floor 3 unlocked)!', tone: 'gold' },
            ],
            nextNodeId: 'after_ledger',
          },
          {
            label: 'Ask about strange rumors beneath the docks (Quest: The Sweet Death Below)',
            tag: 'Accept Quest',
            tone: 'magic',
            condition: { questStatus: { questId: 'quest_b6_siren_bloom', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b6_siren_bloom' }],
            nextNodeId: 'siren_brief',
          },
          { label: 'Just browsing Vinter’s Lane.' },
        ],
      },
      after_ledger: {
        id: 'after_ledger',
        text: 'Aristo flips frantically through his leather ledger, paling. “By the Duke—only ONE red-haired dockworker bought Trouscan Sweet Brown this week: **Akarios the Shipwright**! He drinks at the **Blue Water Mead Hall** down on the Harbor Wharf! (Floor 3 Harbor Portal unlocked!)”',
        choices: [
          {
            label: 'Also ask about the Sirenflower rumor (Accept Quest: The Sweet Death Below)',
            tag: 'Accept Quest',
            tone: 'magic',
            condition: { questStatus: { questId: 'quest_b6_siren_bloom', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b6_siren_bloom' }],
            nextNodeId: 'siren_brief',
          },
          { label: 'Thank you, Aristo — Akarios has answers to give!' },
        ],
      },
      siren_brief: {
        id: 'siren_brief',
        text: '“Dock smugglers whisper of a glowing, honey-scented **Sirenflower** blooming in the tunnels beneath the Blue Water Mead Hall—it snares men with barbed vines! Burn its root with **Oil** and I’ll pay **300 GP**!”',
        choices: [{ label: 'We’ll bring Oil flasks.' }],
      },
      siren_turnin: {
        id: 'siren_turnin',
        text: '“You burned out the **Sirenflower** beneath the Mead Hall?! Splendid—my wine cellars can breathe easy again! Take your **300 GP**!”',
        choices: [
          {
            label: 'Claim Reward: The Sweet Death Below (+300 GP & +250 XP each)',
            tag: 'Complete Quest!',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b6_siren_bloom' }],
          },
          { label: 'Glad to clear the tunnels.' },
        ],
      },
    },
  },

  b6_baron_vorloi: {
    id: 'b6_baron_vorloi',
    name: 'Baron Vorloi',
    title: 'Merchant Prince & Murder Tribunal',
    sprite: 'magic-user',
    attitude: 'Wary',
    townId: 'specularum',
    buildingId: 'bank',
    entryRules: [
      { condition: { flag: 'b6_vorloi_cleared' }, nodeId: 'cleared' },
      { condition: { flag: 'b6_found_lucia' }, nodeId: 'tribunal' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Merchant Prince **Baron Vorloi** speaks quietly behind green-livery guards. “House Radu squeezes every berth in Specularum’s harbor—and now my niece **Lucia** is missing. If you uncover anything beneath Old Town, bring it straight to me.”',
        choices: [{ label: 'We will keep our eyes open, Baron.' }],
      },
      tribunal: {
        id: 'tribunal',
        text: 'Baron Vorloi’s face turns ashen as his clerics confirm your innocence in **Lucia’s** murder. “So the killers left a Torenescu signet ring by her body—yet you noticed more?”',
        choices: [
          {
            label: 'Present Forensic Proof: “Lucia’s blood spelled ‘RAD…’ — and she clawed RED HAIR & naval pitch off her real killer! The Torenescu ring was planted!”',
            tag: 'Forensic Deduction! +150 GP',
            tone: 'gold',
            condition: { flag: 'b6_clue_red_hair' },
            effects: [
              { type: 'set_flag', key: 'b6_vorloi_cleared', value: true },
              { type: 'give_gold', amount: 150 },
              { type: 'log', text: 'Baron Vorloi rewards +150 GP for exposing the Torenescu frame-up and pointing straight at House Radu!', tone: 'gold' },
            ],
            nextNodeId: 'cleared',
          },
          { label: 'We’re still gathering clues from Turano’s cellar and Vinter’s Lane.' },
        ],
      },
      cleared: {
        id: 'cleared',
        text: '“Then **House Radu** and their hooded Society murdered my niece to spark a riot against Torenescu! Bring hard proof—a ledger or eyewitness—to **Duke Stefan Karameikos III** so he can crush them forever!”',
        choices: [{ label: 'Justice for Lucia Vorloi.' }],
      },
    },
  },

  b6_duke_stefan: {
    id: 'b6_duke_stefan',
    name: 'Duke Stefan Karameikos III',
    title: 'Ruler of the Grand Duchy of Karameikos',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'specularum',
    buildingId: 'watch',
    questIds: ['quest_b6_unmask_veil'],
    entryRules: [
      { condition: { flag: 'b6_duke_victory' }, nodeId: 'hero_after' },
      { condition: { flag: 'b6_joined_veiled_society' }, nodeId: 'shadow_ending' },
      { condition: { hasItem: 'b6_radu_ledger' }, nodeId: 'deliver_proof' },
      { condition: { questStatus: { questId: 'quest_b6_unmask_veil', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Flanked by gleaming **Elvenguard**, **Duke Stefan Karameikos III** studies you from the steps of the Ducal Guardhouse. “Riots, murder, and a hooded terror ring called the **Veiled Society** threaten my capital. Even my Elvenguard scout **Estaish** has vanished! Unmask the leaders behind the Veil, bring me proof, and the Grand Duchy will reward you royally!”',
        choices: [
          {
            label: 'Accept Quest: “Unmask the Veiled Society” (1,000 GP + Ducal Signet)',
            tag: 'Accept Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_b6_unmask_veil' }],
            nextNodeId: 'active',
          },
          { label: 'We will report back once we have proof, Your Grace.' },
        ],
      },
      active: {
        id: 'active',
        text: '“Track the Society to their hidden chambers beneath the **Blue Water Mead Hall (Floor 3)**! Free **Estaish** if he lives and bring me ironclad proof of who commands the black hoods!”',
        choices: [{ label: 'For the Grand Duchy!' }],
      },
      deliver_proof: {
        id: 'deliver_proof',
        text: 'Duke Stefan breaks the wax seal on the **Incriminating Radu Ledger Papers**—his eyes blazing as he reads Anton, Cartha, and Zweis Radu’s names! “At last—irrefutable proof! With Cartha dead and the ledger in my hands, my Elvenguard will arrest every Radu conspirator before dawn! Specularum is free of the Veiled Society!”',
        choices: [
          {
            label: 'Hand over the Radu Ledger Papers & Claim the Ducal Reward! (+1,000 GP + Signet of Duke Stefan)',
            tag: 'HEROIC FINALE!',
            tone: 'gold',
            effects: [
              { type: 'consume_item', itemId: 'b6_radu_ledger' },
              { type: 'set_flag', key: 'b6_duke_victory', value: true },
              { type: 'mark_quest_complete', questId: 'quest_b6_unmask_veil' },
              { type: 'claim_quest', questId: 'quest_b6_unmask_veil' },
              { type: 'log', text: 'TRIUMPH IN SPECULARUM!! Duke Stefan smashes the Veiled Society and awards you the Signet of Duke Stefan Karameikos III (+2 AC & Saves)!', tone: 'gold' },
            ],
            nextNodeId: 'hero_after',
          },
        ],
      },
      hero_after: {
        id: 'hero_after',
        text: '“The Festival of Lucor rings true at last! House Radu’s shadow syndicate is shattered—and your names shall be sung from Specularum to Oakhaven!”',
        choices: [{ label: 'Long live Karameikos!' }],
      },
      shadow_ending: {
        id: 'shadow_ending',
        text: 'Duke Stefan frowns over a stack of dispatches. “Cartha Radu lies dead—yet the Society’s ledgers vanished before my guards reached the Mead Hall, and **Zweis Radu** walks free as Specularum’s new shadow broker. Curious how richly equipped you look today...”',
        choices: [
          {
            label: '“Just doing our part to keep the streets tidy, Your Grace.” (Claim Shadow Resolution)',
            tag: 'VEILED ENDING',
            tone: 'danger',
            condition: { questStatus: { questId: 'quest_b6_unmask_veil', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b6_unmask_veil' }],
          },
          { label: 'Bow politely and slip back into Specularum’s shadows.' },
        ],
      },
    },
  },

  // --- B6 FLOOR 1: BENEATH THE FLOORS ---
  b6_enslaved_diggers: {
    id: 'b6_enslaved_diggers',
    name: 'Captured Tunnel-Diggers',
    title: 'Enslaved Citizens (#1 Under a Garden)',
    sprite: 'porter',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b6_diggers_freed' }, nodeId: 'freed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Three gaunt, dirt-streaked Specularum laborers huddle behind a wheelbarrow of freshly dug earth. “Thank Lucor you slew those hobgoblins! Black-hooded men kidnapped us off the docks a year ago and forced us to tunnel beneath **Fortunato Vorloi’s cellar** and **Turano’s Guest House**!”',
        choices: [
          {
            label: 'Free the enslaved diggers and guide them up Goodwife Thanato’s ladder! (+120 Bonus XP)',
            tag: 'Rescue · +120 XP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b6_diggers_freed', value: true },
              { type: 'sabotage_supplies', xpBonus: 120, label: 'Rescued 3 enslaved tunnel-diggers beneath Specularum' },
              { type: 'remove_dungeon_npc' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Wait until the cellar is clear.' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Watch out for the hooded killers digging a grave in the next chamber south—and kobolds to the east!”',
        choices: [{ label: 'Run safely back to the surface!' }],
      },
    },
  },

  b6_lucia_crime_scene: {
    id: 'b6_lucia_crime_scene',
    name: 'Fortunato’s Cellar Crime Scene (#2)',
    title: 'Murder of Lucia Vorloi — Forensic Clues',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b6_found_lucia' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Inside the freshly dug trench lies a sailcloth bundle holding young **Lucia Vorloi**, strangled with heavy **ship rope**. A careful forensic inspection reveals **five vital clues**:\n• **Red hair** clutched under her fingernails & on her bloodied dagger (she slashed her killer’s arm!).\n• Fresh **naval pitch** smeared on the cellar ladder rungs.\n• A rubbed-out blood message on the floorboards reading **“RAD…”**.\n• A gleaming **Torenescu Signet Ring** dropped suspiciously in plain sight (a planted red herring!).',
        choices: [
          {
            label: 'Bag the Forensic Clues & Stolen Torenescu Signet Ring! (Unlocks Vinter’s Lane & Deduction Checks)',
            tag: 'Collect Evidence!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b6_found_lucia', value: true },
              { type: 'set_flag', key: 'b6_clue_red_hair', value: true },
              { type: 'set_flag', key: 'b6_clue_pitch', value: true },
              { type: 'set_flag', key: 'b6_clue_rad_blood', value: true },
              { type: 'give_item', itemId: 'b6_torenescu_signet' },
              { type: 'mark_quest_complete', questId: 'quest_b6_murder_beneath' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'FORENSIC CLUES LOGGED: Red Hair + Dagger Wound, Naval Pitch, Blood Message "RAD...", Ship Rope, and Planted Torenescu Signet Ring!', tone: 'gold' },
            ],
            nextNodeId: 'done',
          },
        ],
      },
      done: {
        id: 'done',
        text: 'You have recorded every forensic clue from Lucia Vorloi’s body. Check **Turano’s Cellar (#7)** south, then confront **Baron Vorloi** and **Aristo** back in Specularum—or press straight out into **Vinter’s Lane (Floor 2)**!',
        choices: [{ label: 'Follow the trail.' }],
      },
    },
  },

  b6_turano_clues: {
    id: 'b6_turano_clues',
    name: 'Turano’s Guest House Table (#7)',
    title: 'Skevlos’s Abandoned Hideout',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b6_clue_wine' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Beneath the trapdoor of **Turano’s Guest House** (rented under the alias “Skevlos”), you find mining picks, a discarded black hood with **strands of red hair** snagged inside, a marked Specularum alley map, and an empty bottle of **Trouscan Estates Sweet Brown Wine**—sold only by **Aristo on Vinter’s Lane**!',
        choices: [
          {
            label: 'Take the Trouscan Wine Bottle & Marked City Map (+100 Investigation XP)',
            tag: 'Clue · +100 XP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b6_clue_wine', value: true },
              { type: 'set_flag', key: 'b6_clue_red_hair', value: true },
              { type: 'sabotage_supplies', xpBonus: 100, label: 'Uncovered Trouscan Sweet Brown Wine & Red Hair in Turano’s Cellar' },
              { type: 'mark_prop_used' },
            ],
            nextNodeId: 'done',
          },
        ],
      },
      done: {
        id: 'done',
        text: 'The stairs ahead climb directly into **Streets of Specularum (Floor 2)**—or return to Specularum to press **Aristo the Wine Merchant** with the Trouscan bottle!',
        choices: [{ label: 'Onward!' }],
      },
    },
  },

  // --- B6 FLOOR 2: STREETS OF SPECULARUM ---
  b6_coelina_safehouse: {
    id: 'b6_coelina_safehouse',
    name: 'Coelina',
    title: 'Specularum Citizen (Alley Safe House)',
    sprite: 'halfling',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A quick-witted young woman pulls open a shuttered side door as Ducal cavalry thunder past the Marketplace. “Quick—duck inside before the soldiers sweep the square! Catch your breath here, and watch out: **black-hooded killers** are setting an ambush in **Lantern Alley** south!”',
        choices: [
          {
            label: 'Shelter in Coelina’s Safe House (Rest, Full HP & Restore Spells!)',
            tag: 'Safe Rest!',
            tone: 'gold',
            effects: [{ type: 'dungeon_safe_rest', factionName: 'Coelina’s Safe House' }],
          },
          { label: 'Thank her and slip back into the rioting streets.' },
        ],
      },
    },
  },

  b6_veiled_orator: {
    id: 'b6_veiled_orator',
    name: 'The Veiled Orator',
    title: 'Cornered Riot Instigator (300-ft Tunnel)',
    sprite: 'thief',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b6_orator_broken' }, nodeId: 'broken' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Cornered at the dead end of his 300-foot escape tunnel, the **Veiled Society Orator** drops his cudgel and raises shaking hands. “Don’t kill me! I only shouted what House Radu paid me to shout—blame **Torenescu** for Lucia’s death and spark a riot!”',
        choices: [
          {
            label: 'Interrogate him: “Who actually killed Lucia—and where does the Veiled Society meet?” (+200 GP & Unlocks Mead Hall!)',
            tag: 'Extract Intel + 200 GP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b6_orator_broken', value: true },
              { type: 'set_flag', key: 'b6_suspect_akarios', value: true },
              { type: 'set_flag', key: 'b6_knows_mead_hall', value: true },
              { type: 'give_gold', amount: 200 },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'ORATOR CRACKS!! He surrenders 200 GP, names AKARIOS THE SHIPWRIGHT & ZACHARIAH BOESTES as Lucia’s killers, and reveals the secret curtain inside the BLUE WATER MEAD HALL!', tone: 'gold' },
            ],
            nextNodeId: 'broken',
          },
          { label: 'Leave him trembling for now.' },
        ],
      },
      broken: {
        id: 'broken',
        text: '“It was **Akarios the Shipwright** and **Zachariah Boestes**! And the Society meets behind the curtain in the **Blue Water Mead Hall** down by the docks—I swear it!”',
        choices: [{ label: 'Now we have their lair.' }],
      },
    },
  },

  b6_simion_wharf: {
    id: 'b6_simion_wharf',
    name: 'Simion Torenescu',
    title: 'Statesman of House Torenescu (Jade Sea Wharf)',
    sprite: 'fighter',
    attitude: 'Friendly',
    entryRules: [
      { condition: { flag: 'b6_simion_assassinated' }, nodeId: 'slain' },
      { condition: { flag: 'b6_flaviare_slain' }, nodeId: 'safe' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Stepping off the merchant vessel *Jade Sea*, elder statesman **Simion Torenescu** nods grimly while ten ragged beggars sent by Prince Dimitrios wave wooden sticks around him. “Thank heaven Theosius sent real steel! Lantern Alley east looks unnaturally quiet—are you here to escort me safely to Senator Eipistlo’s house?”',
        choices: [
          {
            label: '“Stay behind our shields, Lord Simion—we’ll cut down anyone waiting in Lantern Alley!”',
            tag: 'Heroic Escort Path',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b6_escorting_simion', value: true },
              { type: 'log', text: 'Simion Torenescu falls in behind your vanguard — march east into Lantern Alley and defeat Flaviare’s ambush!', tone: 'gold' },
            ],
            nextNodeId: 'escorting',
          },
          {
            label: 'Pull on a black hood and STRIKE SIMION DOWN for the Veiled Society! (+350 GP Blood Money & Password!)',
            tag: 'EVIL / VEILED HIT!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b6_simion_assassinated', value: true },
              { type: 'set_flag', key: 'b6_veiled_password', value: true },
              { type: 'set_flag', key: 'b6_knows_mead_hall', value: true },
              { type: 'give_gold', amount: 350 },
              { type: 'mark_quest_complete', questId: 'quest_b6_simion_contract' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'ASSASSINATION ON THE WHARF!! You slay Simion Torenescu as Dimitrios’s beggars scatter! Claimed +350 GP, the Veiled Society password ("Purple Tide"), and entrance to the Blue Water Mead Hall!', tone: 'danger' },
            ],
            nextNodeId: 'slain',
          },
          { label: 'Hold a moment before advancing.' },
        ],
      },
      escorting: {
        id: 'escorting',
        text: '“Lead on into **Lantern Alley** east! Watch out for red-haired **Flaviare**!”',
        choices: [{ label: 'Shields up!' }],
      },
      safe: {
        id: 'safe',
        text: '“Flaviare lies defeated and the ambush is broken! Return to **Theosius** in Specularum for your **500 GP**—and strike straight at the **Blue Water Mead Hall (Floor 3)**!”',
        choices: [
          {
            label: 'Safe travels, Lord Simion.',
            effects: [
              { type: 'remove_dungeon_npc' },
              {
                type: 'log',
                text: 'Simion Torenescu bows gratefully and hurries safely down the lane to Senator Eipistlo’s house.',
                tone: 'good',
              },
            ],
          },
        ],
      },
      slain: {
        id: 'slain',
        text: 'Simion Torenescu lies dead upon the wharf planks. East in Lantern Alley, **Flaviare** awaits your report—or you can head straight for the **Blue Water Mead Hall (Floor 3)**!',
        choices: [{ label: 'Melt into the fog.' }],
      },
    },
  },

  b6_flaviare_parley: {
    id: 'b6_flaviare_parley',
    name: 'Flaviare of the Veiled Society',
    title: 'Red-Haired Ambush Cleric (Lantern Alley)',
    sprite: 'cultist_crimson',
    attitude: 'Hostile',
    nodes: {
      root: {
        id: 'root',
        text: 'As the streetlamps snap dark, a fiery red-haired cleric steps forth swinging a blackened steel mace and heavy iron gauntlets. “Ha! Let every witness hear me—I murdered Lucia Vorloi on **House Torenescu’s** orders! Now die with Simion!”',
        choices: [
          {
            label: 'EXPOSE HER LIE: “Lucia slashed her real killer’s right arm—your sleeves are spotless! You’re a Radu decoy!” (+120 Deduction XP)',
            tag: 'Forensic Deduction!',
            tone: 'gold',
            condition: { flag: 'b6_clue_red_hair' },
            effects: [
              { type: 'set_flag', key: 'b6_flaviare_exposed', value: true },
              { type: 'sabotage_supplies', xpBonus: 120, label: 'Exposed Flaviare’s fake confession using Lucia’s dagger-wound clue!' },
              { type: 'start_combat_with_speaker' },
            ],
          },
          {
            label: 'Flash the black hood: “Simion Torenescu is already dead on the wharf, Flaviare. ‘Purple Tide.’” (Join Society Ambush — Receive Gauntlets of Ogre Power!)',
            tag: 'VEILED ALLY · OGRE GAUNTLETS!',
            tone: 'danger',
            condition: { flag: 'b6_simion_assassinated' },
            effects: [
              { type: 'set_flag', key: 'b6_flaviare_allied', value: true },
              { type: 'truce_faction', faction: 'cult' },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'give_item', itemId: 'b6_gauntlets_ogre_power' },
              { type: 'log', text: 'Flaviare grins wickedly and awards you the GAUNTLETS OF OGRE POWER for slaying Simion! “Head down the alley to the Blue Water Mead Hall—Zweis awaits!”', tone: 'gold' },
            ],
            nextNodeId: 'allied',
          },
          {
            label: '“Enough theatre, assassin—DRAW STEEL!”',
            tag: 'COMBAT!',
            tone: 'danger',
            effects: [{ type: 'start_combat_with_speaker' }],
          },
        ],
      },
      allied: {
        id: 'allied',
        text: '“Clean steel, initiate! Take my **Gauntlets of Ogre Power** as a down payment—and follow the alley east and south to the **Blue Water Mead Hall (Floor 3)**.”',
        choices: [{ label: 'Shadow guide us.' }],
      },
    },
  },

  // --- B6 FLOOR 3: BLUE WATER MEAD HALL & CHAMBERS OF THE VEILED ONES ---
  b6_akarios_mead_hall: {
    id: 'b6_akarios_mead_hall',
    name: 'Akarios the Shipwright',
    title: 'Red-Haired Suspect (Blue Water Mead Hall #1)',
    sprite: 'bandit',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b6_akarios_confessed' }, nodeId: 'confessed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A stocky, **red-haired shipwright** smelling faintly of **naval pitch** sits alone in the smoky **Blue Water Mead Hall**, awkwardly cradling a **bandaged right arm** over a tankard of mead.',
        choices: [
          {
            label: 'CONFRONT WITH PROOF: “Red hair, naval pitch, Trouscan wine—and Lucia’s dagger slash on your right arm! Talk, Akarios!”',
            tag: 'Forensic Checkmate! +150 XP',
            tone: 'gold',
            condition: { flag: 'b6_clue_red_hair' },
            effects: [
              { type: 'set_flag', key: 'b6_akarios_confessed', value: true },
              { type: 'reveal_secrets' },
              { type: 'sabotage_supplies', xpBonus: 150, label: 'Broke Akarios the Shipwright with forensic evidence!' },
              { type: 'log', text: 'AKARIOS CRACKS!! He confesses House Radu hired him & Zachariah Boestes to murder Lucia, and points straight to the secret curtain behind the bar!', tone: 'gold' },
            ],
            nextNodeId: 'confessed',
          },
          {
            label: 'Whisper the Veiled Society password: “Purple Tide.”',
            tag: 'Veiled Password',
            tone: 'danger',
            condition: { flag: 'b6_veiled_password' },
            effects: [
              { type: 'set_flag', key: 'b6_akarios_confessed', value: true },
              { type: 'reveal_secrets' },
              { type: 'log', text: 'Akarios nods grimly at the password and jerks his chin toward the secret curtain leading into the Chambers of the Veiled Ones.', tone: 'magic' },
            ],
            nextNodeId: 'confessed',
          },
          { label: 'Leave him to his mead for now.' },
        ],
      },
      confessed: {
        id: 'confessed',
        text: '“Through the eastern curtain, past the Robing Chamber! Grab black hoods in **Room #3** if you don’t want twenty Society blades jumping you in the **Meeting Chamber (#5)**!”',
        choices: [{ label: 'Into the Chambers of the Veiled Ones.' }],
      },
    },
  },

  b6_robing_chamber: {
    id: 'b6_robing_chamber',
    name: 'Robing Chamber Wardrobe (#3)',
    title: 'Veiled Society Robes & Black Hoods',
    sprite: 'prop_obstacle',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Rows of crimson initiator robes and heavy black linen hoods hang neatly between the airlock doors. Slipping these over your armor will let your entire band pass right through the **Meeting Chamber (#5)** unchallenged!',
        choices: [
          {
            label: 'Don the Veiled Society Robes & Black Hoods! (Activates Veiled Disguise)',
            tag: 'Disguise Active!',
            tone: 'magic',
            effects: [
              { type: 'set_disguise', disguise: 'veiled_society', message: 'Your band pulls on black hoods and crimson robes — Veiled Society members will mistake you for initiates until you draw steel!' },
              { type: 'give_item', itemId: 'b6_veiled_robes' },
              { type: 'mark_prop_used' },
            ],
            nextNodeId: 'donned',
          },
          { label: 'Leave the robes hanging.' },
        ],
      },
      donned: {
        id: 'donned',
        text: 'Cowled in black linen, you look indistinguishable from the Veiled Society initiates gathered down the hall. Beware the sweet-smelling **Sirenflower** tunnel to the south!',
        choices: [{ label: 'Proceed quietly.' }],
      },
    },
  },

  b6_estaish_cell: {
    id: 'b6_estaish_cell',
    name: 'Estaish of the Elvenguard',
    title: 'Captive Ducal Witness (#7 Cell)',
    sprite: 'elf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b6_estaish_freed' }, nodeId: 'freed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Bruised but unbroken, **Estaish of Duke Stefan’s Elvenguard** rises from the iron cell bench. “Thank the stars! I spied Anton Radu, Antonito, Cartha, and Zweis meeting here—AND I know the **secret door** straight from this cell AND behind the bronze gong in the Meeting Chamber into **Room #8**!”',
        choices: [
          {
            label: 'Free Estaish & recruit him into your party! (Lv 2 Elf Ally + Reveals ALL Secret Doors!)',
            tag: 'Recruit Lv 2 Elf!',
            tone: 'gold',
            condition: { hasOpenHeroSlot: true },
            effects: [
              { type: 'set_flag', key: 'b6_estaish_freed', value: true },
              { type: 'reveal_secrets' },
              { type: 'recruit_hero', heroClass: 'elf', name: 'Estaish', level: 2 },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'ESTAISH JOINS THE PARTY (Lv 2 Elf) and unlocks the secret doors straight into the Secret Chamber (#8)!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          {
            label: 'Free Estaish & send him straight to Duke Stefan with eyewitness testimony! (+150 XP & Reveals Secret Doors!)',
            tag: 'Free Witness · Secrets!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b6_estaish_freed', value: true },
              { type: 'reveal_secrets' },
              { type: 'sabotage_supplies', xpBonus: 150, label: 'Freed Elvenguard witness Estaish from the Veiled Chambers' },
              { type: 'remove_dungeon_npc' },
            ],
            nextNodeId: 'freed',
          },
        ],
      },
      freed: {
        id: 'freed',
        text: '“The secret door east leads directly into **The Secret Chamber (#8)**! Stop **Cartha Radu** and seize the **Incriminating Radu Ledger Papers** for Duke Stefan!”',
        choices: [{ label: 'Into the Secret Chamber!' }],
      },
    },
  },

  b6_zweis_finale: {
    id: 'b6_zweis_finale',
    name: 'Zweis Radu',
    title: 'Heir of House Radu — The Final Bargain (#8)',
    sprite: 'bandit',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b6_joined_veiled_society' }, nodeId: 'joined' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Beside the murdered corpse of patriarch **Anton Radu**, young **Zweis Radu** wipes his blade and eyes you coolly. “My treacherous uncle Cartha murdered my father to seize the Veiled Society—and now you hold our secret chamber. Listen closely: take **1,000 GP**, my enchanted blade, and a **seat inside the Veiled Society**, and walk out rich—OR fight me for our ledger papers!”',
        choices: [
          {
            label: 'REJECT HIS BRIBE: “House Radu’s murders end tonight—draw steel, Zweis! Those ledger papers go to Duke Stefan!”',
            tag: 'HEROIC PATH · FIGHT!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b6_rejected_zweis', value: true },
              { type: 'start_combat_with_speaker' },
            ],
          },
          {
            label: 'ACCEPT BRIBE & JOIN THE VEILED SOCIETY! (+1,000 GP + Zweis’s Sword +1 — Evil/Mercenary Finale!)',
            tag: 'JOIN VEILED SOCIETY!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b6_joined_veiled_society', value: true },
              { type: 'give_gold', amount: 1000 },
              { type: 'give_item', itemId: 'b6_zweis_sword_1' },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'truce_faction', faction: 'cult' },
              { type: 'mark_quest_complete', questId: 'quest_b6_unmask_veil' },
              { type: 'log', text: 'SHADOW PACT SEALED!! You accept Zweis Radu’s 1,000 GP blood money & Zweis’s Sword +1, becoming sworn enforcers of the VEILED SOCIETY!', tone: 'danger' },
            ],
            nextNodeId: 'joined',
          },
        ],
      },
      joined: {
        id: 'joined',
        text: 'Zweis clasps your forearm and drapes a purple-trimmed black hood over your shoulders. “Welcome to the **Veiled Society**, partners. Use the hidden escape hatch south to return to Specularum—we rule the harbor shadows now.”',
        choices: [{ label: 'Long live the Veil.' }],
      },
    },
  },

  b6_escape_specularum: {
    id: 'b6_escape_specularum',
    name: 'Hidden Cellar Exit to Specularum (#8)',
    title: 'Secret Escape Hatch to the Plaza of Lucor',
    sprite: 'prop_obstacle',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A counterweighted iron ladder climbs straight up beneath a false cobblestone flagstone into **Specularum’s Plaza of Lucor**!',
        choices: [
          {
            label: 'Climb the secret exit straight back to Specularum!',
            tag: 'Return to Specularum',
            tone: 'gold',
            effects: [
              {
                type: 'exit_to_town',
                message: 'Your band slips up through the concealed street hatch and emerges back onto the cobbles of Specularum!',
              },
            ],
          },
          { label: 'Remain in the Secret Chamber.' },
        ],
      },
    },
  },

  // =========================================================================
  // B7: RAHASIA — KOTA-HUTAN, TEMPLE OF GRAY MOUNTAIN & ELYAS' TOWER
  // =========================================================================
  b7_rahasia: {
    id: 'b7_rahasia',
    name: 'Rahasia',
    title: 'Veiled Maiden of Kota-Hutan',
    sprite: 'elf',
    attitude: 'Friendly',
    townId: 'kota_hutan',
    questIds: ['quest_b7_rahasia_plea', 'quest_b7_banish_witches'],
    entryRules: [
      { condition: { flag: 'b7_witches_banished' }, nodeId: 'victory' },
      { condition: { questStatus: { questId: 'quest_b7_banish_witches', status: 'completed' } }, nodeId: 'victory' },
      { condition: { questStatus: { questId: 'quest_b7_rahasia_plea', status: 'completed' } }, nodeId: 'rahib_fallen' },
      { condition: { flag: 'b7_met_rahasia' }, nodeId: 'return_visit' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Her veiled grace outshines every lantern in Kota-Hutan, yet grief shadows her eyes. “Bless the stars you found my messenger’s letter! Four weeks ago a black-robed human cleric—**the Rahib**—seized the **Temple of Gray Mountain** and bewitched our **Siswa** students. Two nights past they stole my sisters **Merisa** and **Sylva**, and neither my father nor my betrothed **Hasan** has returned from the temple. **Will you aid me?**”',
        choices: [
          {
            label: '“We swear it, Rahasia—we will brave Gray Mountain and spare the charmed Siswa!”',
            tag: 'Accept Quest + Provisions',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_met_rahasia', value: true },
              { type: 'accept_quest', questId: 'quest_b7_rahasia_plea' },
              { type: 'accept_quest', questId: 'quest_b7_banish_witches' },
              { type: 'give_rations', amount: 4 },
              { type: 'give_torches', amount: 3 },
              { type: 'log', text: 'Rahasia gifts you trail rations, torches, and sketches of Merisa & Sylva. Remember: toggle SUBDUE mode in combat to capture charmed Siswa & possessed maidens without killing them!', tone: 'good' },
            ],
            nextNodeId: 'accepted',
          },
          {
            label: 'Refuse and turn away into the dark Hantu Woods… (B7 Ambush!)',
            tag: 'Refuse → Ambush!',
            tone: 'danger',
            effects: [
              {
                type: 'b7_capture_party_to_cells',
                message: 'Politely turned away from Kota-Hutan, your band is ambushed in the dark woods by charmed Siswa and the Rahib! Sleeping-gas vials shatter at your feet—you awaken locked inside the Temple Prison Cells (Floor 3, Area 49)!',
              },
            ],
          },
        ],
      },
      accepted: {
        id: 'accepted',
        text: '“Thank you! Take the **north trail** past the **Roadside Shrine of Elyas**—do not walk past the Old One’s gaze at the shrine, for it is forbidden. Inside the temple, **please try to capture or bypass the Siswa rather than slaying them**; they act in a magical trance.”',
        choices: [{ label: 'To the Temple of Gray Mountain!' }],
      },
      return_visit: {
        id: 'return_visit',
        text: 'Rahasia clasps her hands anxiously. “Have you news of my father, **Hasan**, or of **Merisa** and **Sylva**? Rumors say ancient ruins lie buried beneath Gray Mountain itself.”',
        choices: [
          {
            label: '“We defeated the Rahib!” (Claim Quest Reward)',
            tag: 'Claim Reward',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b7_rahasia_plea', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b7_rahasia_plea' }],
            nextNodeId: 'rahib_fallen',
          },
          {
            label: 'Ask about the Temple and the Roadside Shrine.',
            nextNodeId: 'lore',
          },
          { label: 'We return to the mountain at once.' },
        ],
      },
      lore: {
        id: 'lore',
        text: '“Generations ago, the sage-wizard **Elyas** lived here before three evil witches called Gray Mountain down upon his tower. Friendly dwarves helped build our temple atop the peak—and they say **a great guardian** once watched its deeper vaults. Also, **my father carried our family’s golden black-jade pendant** when he went up the trail.”',
        choices: [{ label: 'We will uncover the truth.' }],
      },
      rahib_fallen: {
        id: 'rahib_fallen',
        text: 'Tears shine in Rahasia’s eyes as she hears of the Rahib’s defeat and her father’s noble spirit. “So the Rahib was merely a pawn of the **Three Witches** beneath the mountain! Please—find the **Black Opal Eye** in Elyas’s Tower and banish **Karelena, Solorena, and Trilena** so Merisa and Sylva can come home!”',
        choices: [
          {
            label: 'Claim Reward for defeating the Rahib!',
            tag: 'Claim Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b7_rahasia_plea', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b7_rahasia_plea' }],
          },
          { label: 'We will finish what Elyas began.' },
        ],
      },
      victory: {
        id: 'victory',
        text: 'Sunlight pours through the silver birches of Kota-Hutan! **Merisa, Sylva, Miryala, and Hasan** stand reunited beside Rahasia as freed **Siswa** shed their dark trance. “The Black Opal Eye is shattered and the witches are banished forever! All Hantu Valley sings your names!”',
        choices: [
          {
            label: 'Claim Rahasia’s Grand Reward (1,100 GP + Starleaf Ring +2)!',
            tag: 'Claim Finale Reward',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b7_banish_witches', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b7_banish_witches' }],
          },
          {
            label: 'Claim Reward for defeating the Rahib!',
            tag: 'Claim Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b7_rahasia_plea', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b7_rahasia_plea' }],
          },
          { label: 'Peace returns to Kota-Hutan.' },
        ],
      },
    },
  },

  b7_elder_tala: {
    id: 'b7_elder_tala',
    name: 'Elder Tala',
    title: 'Keeper of the Quiet Way',
    sprite: 'cleric',
    attitude: 'Friendly',
    townId: 'kota_hutan',
    questIds: ['quest_b7_rahasia_talisman', 'quest_b7_free_maidens'],
    nodes: {
      root: {
        id: 'root',
        text: 'The white-haired elven elder bows over a staff of silver birch. “Outsiders of honor are rare in these dark days. Two sacred burdens weigh upon us: recovering **Rahasia’s Two-Part Talisman** (a golden pendant and black jade ring forged by Elyas to nullify evil magic), and rescuing **Hasan** and the newly-missing maiden **Miryala**.”',
        choices: [
          {
            label: 'Accept Quest: The Talisman of Rahasia',
            tag: 'Quest',
            tone: 'magic',
            condition: { questStatus: { questId: 'quest_b7_rahasia_talisman', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b7_rahasia_talisman' }],
          },
          {
            label: 'Accept Quest: The Stolen Maidens of Hantu Valley',
            tag: 'Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b7_free_maidens', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b7_free_maidens' }],
          },
          {
            label: 'Claim Reward: The Talisman of Rahasia',
            tag: 'Claim',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b7_rahasia_talisman', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b7_rahasia_talisman' }],
          },
          {
            label: 'Claim Reward: The Stolen Maidens of Hantu Valley',
            tag: 'Claim',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b7_free_maidens', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b7_free_maidens' }],
          },
          { label: 'Farewell, Elder.' },
        ],
      },
    },
  },

  b7_fallen_elf_clue: {
    id: 'b7_fallen_elf_clue',
    name: 'Fallen Elven Messenger',
    title: 'Slain on the Hantu Forest Trail',
    sprite: 'prop_note',
    attitude: 'Neutral',
    townId: 'kota_hutan',
    nodes: {
      root: {
        id: 'root',
        text: 'Dappled sunlight flashes off crumpled elven mail on the mossy path. Clutched in the messenger’s hand is **Rahasia’s Letter** in Common and Elvish: *“To thee of valor and honor: I am Rahasia of Kota-Hutan beneath Gray Mountain. A cruel stranger has enslaved our temple Siswa, stolen our maidens, and taken my father and betrothed. Aid us, I beg thee!”*',
        choices: [
          {
            label: 'Honor the fallen scout and hurry to speak with Rahasia in the square.',
            effects: [{ type: 'set_flag', key: 'b7_read_rahasia_letter', value: true }],
          },
        ],
      },
    },
  },

  b7_roadside_shrine: {
    id: 'b7_roadside_shrine',
    name: 'The Roadside Shrine of Elyas',
    title: 'Cross-Legged Statue of the Old One',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    townId: 'kota_hutan',
    nodes: {
      root: {
        id: 'root',
        text: 'Halfway up the trail sits a quiet stone shrine. Before the **northern alcove** rests a cross-legged statue of a bearded sage—**Elyas, Founder of the Quiet Way**. Rahasia warns you softly: *“Offer incense if you wish, but never disgrace the Old One by stepping behind his gaze into the northern alcove!”*',
        choices: [
          {
            label: 'Offer incense respectfully to the Old One (+4 HP & blessing of calm).',
            tag: 'Respect Custom',
            tone: 'gold',
            effects: [
              { type: 'heal_party', amount: 4 },
              { type: 'log', text: 'Fragrant cedar smoke curls around Elyas’s statue. Your band feels refreshed for the climb to the Temple.', tone: 'good' },
            ],
          },
          {
            label: 'Defy custom and step into the Northern Alcove behind the statue!',
            tag: 'Hidden Portal → Risk!',
            tone: 'danger',
            effects: [
              {
                type: 'b7_capture_party_to_cells',
                message: 'FLASH! The northern alcove is a one-way KESINI portal! You materialize inside a locked iron cage in Area 41 (Floor 3) as a bronze gong BOOMS! Charmed Siswa rush in with sleeping-gas vials—you awaken in Temple Prison Cells (Area 49), your spare gear piled in unlocked Cell S!',
              },
            ],
          },
          { label: 'Continue up the mountain path to the Silver Gates.' },
        ],
      },
    },
  },

  b7_pendant_statue: {
    id: 'b7_pendant_statue',
    name: 'Elven Sage Statue (Area 22e)',
    title: 'Guardian of Rahasia’s Golden Pendant',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b7_talisman_forged' }, nodeId: 'taken' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Around the neck of this stone elven sage hangs a **golden pendant set with black jade** (worth 1,300 GP). On its back is a ring-shaped indentation and verse: *“Stone of power, stone of bright… Putting ring into the back, vengeance give to those in black.”* Blue static crackles around the stone!',
        choices: [
          {
            label: 'Press Elyas’s Black Jade Ring into the indentation to forge the TALISMAN OF RAHASIA!',
            tag: 'Requires Black Jade Ring',
            tone: 'magic',
            condition: { hasItem: 'b7_black_jade_ring' },
            effects: [{ type: 'b7_join_talisman' }],
            nextNodeId: 'taken',
          },
          {
            label: 'Try to yank the golden pendant straight off the statue!',
            tag: 'Danger: Lightning Ward!',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 5, source: 'Blue Lightning Bolt from the Sage Statue' },
              { type: 'log', text: 'CRACK! A blue bolt of lightning jolts your hand away! Only inserting the matching Black Jade Ring (held by Ular-Taman on Floor 3) will release the pendant safely.', tone: 'danger' },
            ],
          },
          { label: 'Leave the pendant protected until we find the Black Jade Ring.' },
        ],
      },
      taken: {
        id: 'taken',
        text: 'The elven sage’s stone face seems to smile serenely now that the **Talisman of Rahasia** has been united.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b7_well_of_punishment: {
    id: 'b7_well_of_punishment',
    name: 'The Well of Punishment (Area 23)',
    title: '50-Foot Slippery Stone Shaft',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'What looks like an altar before the giant statue is actually a **4-foot stone mouth dropping 50 feet straight down** into wet darkness—far too slick even for a thief to climb back up.',
        choices: [
          {
            label: 'Drop down the Well of Punishment onto Floor 3 (Area 48 — One-Way Drop!)',
            tag: 'Drop to Floor 3',
            tone: 'danger',
            effects: [
              { type: 'log', text: 'You plunge 50 feet down the slick shaft—and land safely on thick stuffed leather mats at the Well Bottom (Area 48, Floor 3)!', tone: 'warn' },
              { type: 'teleport_party', targetDepth: 3, targetX: 27, targetY: 17 },
            ],
          },
          { label: 'Step back from the rim.' },
        ],
      },
    },
  },

  b7_siswa_robes_pile: {
    id: 'b7_siswa_robes_pile',
    name: 'Folded Siswa Temple Robes (Area 16)',
    title: 'Ten Hooded Brown Ceremonial Robes',
    sprite: 'prop_obstacle',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Neatly folded before the bearded sage’s altar lie **ten dusty brown hooded temple robes** with wide sleeves. Wearing them lets a quiet party pass as charmed Siswa—even fooling the deadly guardian of the Great Temple!',
        choices: [
          {
            label: 'Pull on the hooded Siswa Temple Robes! (Activates Siswa Disguise)',
            tag: 'Disguise!',
            tone: 'magic',
            effects: [
              { type: 'set_disguise', disguise: 'siswa_robes', message: 'Your band pulls deep brown Siswa hoods over their armor! Charmed Siswa and the Great Temple’s Bone Golem will mistake you for initiates—until you draw steel!' },
              { type: 'give_item', itemId: 'b7_siswa_robes' },
              { type: 'mark_prop_used' },
            ],
          },
          { label: 'Leave the robes untouched.' },
        ],
      },
    },
  },

  b7_gargoyle_shrine: {
    id: 'b7_gargoyle_shrine',
    name: 'Hungry Gargoyle Behind the Statue (Area 13)',
    title: 'Southeast Courtyard Shrine',
    sprite: 'gargoyle',
    attitude: 'Hostile',
    entryRules: [{ condition: { flag: 'b7_gargoyle_fed' }, nodeId: 'fed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Behind the 15-foot stone sage squats a **starving stone-winged Gargoyle** amidst half-chewed tithe sacks stamped with twin black panthers! It can only be harmed by magical weapons—but it’s drooling hungrily.',
        choices: [
          {
            label: 'Toss 1 Trail Ration into the corner to distract the Gargoyle!',
            tag: 'Spend 1 Ration · Safe',
            tone: 'gold',
            condition: { minRations: 1 },
            effects: [
              { type: 'spend_rations', amount: 1 },
              { type: 'set_flag', key: 'b7_gargoyle_fed', value: true },
              { type: 'truce_faction', faction: 'aberration' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'The ravenous Gargoyle pounces on the salted rations and devours them loudly, letting you slip right past its hoard!', tone: 'good' },
            ],
            nextNodeId: 'fed',
          },
          { label: 'Back away slowly.' },
        ],
      },
      fed: {
        id: 'fed',
        text: 'The Gargoyle gnaws contentedly on your trail rations behind the statue, ignoring your party.',
        choices: [{ label: 'Leave it be.' }],
      },
    },
  },

  b7_teikus_bandit: {
    id: 'b7_teikus_bandit',
    name: 'Teikus the Lost Bandit',
    title: 'Confused Raider in Junction 21',
    sprite: 'bandit',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b7_helped_teikus' }, nodeId: 'grateful' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A sweaty leather-clad rogue lowers his short sword, his three mates clutching leather sacks stamped *“Tithe”* with twin black panthers. “Hold steel! You aren’t those creepy chanting elves! We sneaked in through the courtyard shrines to rob the place, ran through a weird hallway, and now **we’re hopelessly lost in these cursed teleporter halls**! Show us the way out and I’ll split our haul!”',
        choices: [
          {
            label: 'Give Teikus directions south down the Hall of the Truthful Way → Courtyard (+125 GP & Intel!)',
            tag: 'Trade Directions · +125 GP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_helped_teikus', value: true },
              { type: 'give_gold', amount: 125 },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'log', text: 'Teikus tosses you two panther-stamped sacks (125 GP worth of electrum): "Beware the Great Temple down below—a giant clay statue came alive with FOUR SWORDS and chased us right into the portal!"', tone: 'gold' },
            ],
            nextNodeId: 'grateful',
          },
          {
            label: '“Drop ALL the stolen temple tithes, thieves!” (Attack!)',
            tag: 'Combat',
            tone: 'danger',
            effects: [
              { type: 'spawn_monsters', kind: 'bandit', count: 3, name: 'Teikus’s Bandit' },
              { type: 'remove_dungeon_npc' },
            ],
          },
        ],
      },
      grateful: {
        id: 'grateful',
        text: '“Much obliged! Watch out for that four-armed monster in the Great Temple below—those brown robes in the east cavern seemed to keep it quiet when the Siswa walked past!”',
        choices: [{ label: 'Safe escape, Teikus.' }],
      },
    },
  },

  b7_alki_elf: {
    id: 'b7_alki_elf',
    name: 'Alki, Elven Warrior-Seer',
    title: 'Level 2 Elf Devoted to Rahasia (Area 24)',
    sprite: 'elf',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b7_alki_recruited' }, nodeId: 'joined' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A slender chain-mailed elf bursts from behind the cloak pegs with sword raised—then pauses as you speak Rahasia’s name! “You came from **Kota-Hutan** to aid Lady Rahasia? Forgive my blade—I arrived late, spent my spells dodging patrols, and hid in this cloakroom. **Let me fight beside you!**”',
        choices: [
          {
            label: '“Welcome to the band, Alki!” (Recruit Lv 2 Elf Hero)',
            tag: 'Recruit Lv 2 Elf',
            tone: 'gold',
            condition: { hasOpenHeroSlot: true },
            effects: [
              { type: 'set_flag', key: 'b7_alki_recruited', value: true },
              { type: 'recruit_hero', heroClass: 'elf', name: 'Alki', level: 2 },
              { type: 'remove_dungeon_npc' },
            ],
            nextNodeId: 'joined',
          },
          {
            label: '“Our party is full—scout the upper halls and watch our retreat!” (+50 XP Intel)',
            tag: 'Party Full · Intel',
            tone: 'normal',
            effects: [
              { type: 'set_flag', key: 'b7_alki_recruited', value: true },
              { type: 'reveal_secrets' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Alki marks the hidden chambers on your parchment before slipping back to guard the courtyard gate!', tone: 'good' },
            ],
          },
        ],
      },
      joined: {
        id: 'joined',
        text: '“For Rahasia and the silver woods of Kota-Hutan!”',
        choices: [{ label: 'Onward!' }],
      },
    },
  },

  b7_kesini_middle: {
    id: 'b7_kesini_middle',
    name: 'KESINI & KESANA Alcoves (Area 28)',
    title: 'Magical Food & Disposal Portals',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Two arched alcoves face across the Hall of the Siswa: **KESINI** (West — receives food deliveries from Floor 3) and **KESANA** (East — smells faintly of rotting vegetables and marsh reeds).',
        choices: [
          {
            label: 'Step into KESANA (East) — Escape straight into the Northern Swamp → Kota-Hutan!',
            tag: 'Emergency Exit to Town',
            tone: 'gold',
            effects: [
              {
                type: 'exit_to_town',
                message: 'WHOOSH! You drop 15 feet into a squishy garbage marsh north of Gray Mountain—smelly, unharmed, and an easy walk back to Kota-Hutan!',
              },
            ],
          },
          { label: 'Step back from the alcoves.' },
        ],
      },
    },
  },

  b7_magic_word_door: {
    id: 'b7_magic_word_door',
    name: 'East Alcove Stone Wall (Area 40a)',
    title: 'Hidden Entrance to the Ancient Tunnel',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b7_tunnel_opened' }, nodeId: 'opened' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Plush crimson carpet stops abruptly at a seamless granite wall in the Rahib’s bedchamber. Faint runes glow when spoken to—a command word is required to reveal the Rahib’s secret tunnel down to **Elyas’s Tower**.',
        choices: [
          {
            label: 'Speak the magic word from the Rahib’s Study notes: “SULIT!”',
            tag: 'Open Ancient Tunnel!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b7_tunnel_opened', value: true },
              { type: 'reveal_secrets' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'GRIND! At the word "SULIT", the eastern stone wall slides aside, revealing the narrow 180-foot Ancient Tunnel descending straight to Elyas’s Tower (Floor 4)!', tone: 'magic' },
            ],
            nextNodeId: 'opened',
          },
          { label: 'Search the Rahib’s Study (Area 39) for the word first.' },
        ],
      },
      opened: {
        id: 'opened',
        text: 'The Ancient Tunnel stands open—use the nearby stairs down (`>`) to descend 180 feet to the **Gates of Elyas’s Tower (Floor 4)**!',
        choices: [{ label: 'Descend!' }],
      },
    },
  },

  b7_reception_room_portals: {
    id: 'b7_reception_room_portals',
    name: 'Reception Room Portals & Gong (Area 41)',
    title: 'KESINI / KESANA Delivery Hub',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Three barred alcoves surround this octagonal chamber: **KESINI** (North, receiving from the Roadside Shrine), **KESANA South** (sends to the Hall of the Siswa on Floor 2), and **KESANA West** (returns directly to the Roadside Shrine outside Kota-Hutan!).',
        choices: [
          {
            label: 'Step into KESANA West → Teleport straight back to Kota-Hutan Roadside Shrine!',
            tag: 'Warp to Kota-Hutan',
            tone: 'gold',
            effects: [
              {
                type: 'exit_to_town',
                message: 'In a silver shimmer, KESANA West deposits you cleanly in the southern alcove of the Roadside Shrine in Kota-Hutan!',
              },
            ],
          },
          {
            label: 'Step into KESANA South → Teleport up to Hall of the Siswa (Floor 2, Area 28)',
            tag: 'Warp to Floor 2',
            tone: 'magic',
            effects: [{ type: 'teleport_party', targetDepth: 2, targetX: 14, targetY: 15 }],
          },
          { label: 'Leave the portals alone.' },
        ],
      },
    },
  },

  b7_ular_taman_npc: {
    id: 'b7_ular_taman_npc',
    name: 'Ular-Taman',
    title: 'Wise Lawful Serpent Guardian (Area 42)',
    sprite: 'ular_taman',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b7_ular_taman_ally' }, nodeId: 'ally' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A glittering emerald-scaled serpent weaves gracefully in the bare stone room, speaking in calm, ancient resonance: “Stay your weapons, travelers! I am **Ular-Taman**, servant of **Elyas the Mage**. I fought the Rahib and his black panthers when they invaded, and **Rahasia’s father** healed my wounds before he was taken. Tell me—do you come as friends of Rahasia and Hasan?”',
        choices: [
          {
            label: '“We came to save Rahasia’s people, free Hasan, and defeat the Rahib!”',
            tag: 'Gain Ally + Black Jade Ring!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_ular_taman_ally', value: true },
              { type: 'give_item', itemId: 'b7_black_jade_ring' },
              { type: 'reveal_secrets' },
              { type: 'heal_party', amount: 8 },
              { type: 'log', text: 'Ular-Taman lifts a loose central floorstone and entrusts you with ELYAS’S BLACK JADE RING (+8 HP healing grace)! "Press it into the pendant on Floor 1 (Area 22e) to forge the Talisman of Rahasia!"', tone: 'magic' },
            ],
            nextNodeId: 'story',
          },
          {
            label: 'Attack the great serpent! (Dangerous: Slaying Ular-Taman raises a fearsome Haunt!)',
            tag: 'Attack Guardian',
            tone: 'danger',
            effects: [
              { type: 'spawn_monsters', kind: 'ular_taman', count: 1, name: 'Ular-Taman (Temple Guardian)' },
              { type: 'remove_dungeon_npc' },
            ],
          },
        ],
      },
      story: {
        id: 'story',
        text: '“Hear the truth: **Three Witches** attacked Elyas’s tower seeking his **Black Opal Eye**. As they dropped Gray Mountain upon him, Elyas trapped their souls inside stone dragon statues—yet died before finishing the ritual. The **rockslide secret door north** leads to Rahasia’s father’s treasure room (Area 44) and the **Tower Tunnel** down to Elyas’s buried ruins!”',
        choices: [{ label: 'Thank you, noble Ular-Taman!' }],
      },
      ally: {
        id: 'ally',
        text: '“Pass safely through the northern secret door to Area 44’s treasure and the Tower Tunnel down to Elyas’s Tower. And remember—combine my **Black Jade Ring** with the **Pendant in Area 22e** on Floor 1!”',
        choices: [{ label: 'May the Quiet Way guard you.' }],
      },
    },
  },

  b7_baik_telor_npc: {
    id: 'b7_baik_telor_npc',
    name: 'Baik Telor',
    title: 'Imprisoned Level 4 Human Fighter (Cell 49b)',
    sprite: 'fighter',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b7_baik_freed' }, nodeId: 'freed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Behind the locked cell door stands a tall, broad-shouldered warrior in chainmail, loose silk breeches, and a travel-worn turban. “Aha! Rescuers! I am **Baik Telor**—I stepped behind that blasted roadside statue and woke up unarmed in a cell. Put a blade in my hand and I’ll cleave through every panther in this mountain!”',
        choices: [
          {
            label: 'Free Baik Telor and invite him into your party! (Recruit Lv 4 Fighter!)',
            tag: 'Recruit Lv 4 Fighter',
            tone: 'gold',
            condition: { hasOpenHeroSlot: true },
            effects: [
              { type: 'set_flag', key: 'b7_baik_freed', value: true },
              { type: 'recruit_hero', heroClass: 'fighter', name: 'Baik Telor', level: 4 },
              { type: 'remove_dungeon_npc' },
            ],
            nextNodeId: 'freed',
          },
          {
            label: 'Unlock his cell and hand him a spare blade to guard the cells while you delve!',
            tag: 'Free Prisoner',
            tone: 'normal',
            effects: [
              { type: 'set_flag', key: 'b7_baik_freed', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Baik Telor claps your shoulder gratefully and escorts freed prisoners safely up toward the courtyard!', tone: 'good' },
            ],
          },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Steel in hand at last! Lead the way!”',
        choices: [{ label: 'Onward!' }],
      },
    },
  },

  b7_hasan_npc: {
    id: 'b7_hasan_npc',
    name: 'Hasan',
    title: 'Rahasia’s Betrothed (Cell 49q)',
    sprite: 'elf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b7_hasan_freed' }, nodeId: 'freed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Pale and bruised yet unbroken, **Hasan** grips the bars as you unlock Cell 49q. “By the silver woods—Rahasia sent you! The Rahib dragged me here after taking **Merisa** and **Sylva** deeper into **Elyas’s buried tower** below. And last night I heard guards whisper they seized **Miryala** too! Please free her in the tower cells while I make my way back to Kota-Hutan!”',
        choices: [
          {
            label: 'Free Hasan and escort him to safety! (+150 XP & Updates Quest!)',
            tag: 'Rescue Hasan!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_hasan_freed', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'RESCUED HASAN!! Rahasia’s betrothed slips safely back toward Kota-Hutan. Now rescue Miryala in Elyas’s Tower (Floor 4, Cell 63)!', tone: 'good' },
            ],
            nextNodeId: 'freed',
          },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Save Miryala, Merisa, and Sylva—I will tell Rahasia you are descending into Elyas’s Tower!”',
        choices: [{ label: 'We won’t fail.' }],
      },
    },
  },

  b7_witch_coffins: {
    id: 'b7_witch_coffins',
    name: 'The Three Stone Coffins (Area 54A/B/C)',
    title: 'Karelena, Solorena & Trilena’s Crypts',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Three rune-carved coffins form a triangle around a heatless blue-flamed brazier: **Coffin A (Karelena, lead-sealed)**, **Coffin B (Solorena, seals broken)**, and **Coffin C (Trilena, lead-sealed)**.',
        choices: [
          {
            label: 'Break Karelena’s lead seals (54A) & search the false bottom! (+590 GP)',
            tag: 'Loot 54A',
            tone: 'gold',
            condition: { notFlag: 'b7_coffin_54a_looted' },
            effects: [
              { type: 'set_flag', key: 'b7_coffin_54a_looted', value: true },
              { type: 'give_gold', amount: 590 },
              { type: 'log', text: 'Beneath Karelena’s tattered blue robes, a secret bottom panel yields 590 GP in ancient coinage!', tone: 'gold' },
            ],
          },
          {
            label: 'Lift Solorena’s broken lid (54B) and read the skeleton’s scroll!',
            tag: 'Read Scroll · Ambush!',
            tone: 'danger',
            condition: { notFlag: 'b7_coffin_54b_opened' },
            effects: [
              { type: 'set_flag', key: 'b7_coffin_54b_opened', value: true },
              { type: 'spawn_monsters', kind: 'skeleton', count: 1, name: 'Solorena’s Armored Skeleton' },
              { type: 'log', text: 'As you read the ominous scroll of Elyas’s curse, the chain-mailed female skeleton lunges up out of Coffin 54B!', tone: 'danger' },
            ],
          },
          {
            label: 'Inspect Trilena’s lead-sealed coffin (54C) and pocket a heatless blue coal (+2 Torches eq.)',
            tag: 'Take Blue Coal',
            tone: 'magic',
            condition: { notFlag: 'b7_blue_coal_taken' },
            effects: [
              { type: 'set_flag', key: 'b7_blue_coal_taken', value: true },
              { type: 'give_torches', amount: 2 },
              { type: 'log', text: 'Trilena’s coffin holds only red-robed bones—but two heatless blue coals from the brazier glow brightly like flameless torches!', tone: 'magic' },
            ],
          },
          { label: 'Step back from the coffins.' },
        ],
      },
    },
  },

  b7_rubble_search: {
    id: 'b7_rubble_search',
    name: 'Hall of Rubble — Charred Beams (Area 52)',
    title: 'Collapsed Upper Tower Debris',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b7_rubble_cleared' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Fire-blackened beams and cut granite lie heaped in the hall. Sparkling facets glint between the stones—though shifting rubble echoes loudly down the corridors.',
        choices: [
          {
            label: 'Dig carefully through the rubble for gems! (+300 GP, risks noise!)',
            tag: 'Search (+300 GP)',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_rubble_cleared', value: true },
              { type: 'give_gold', amount: 300 },
              { type: 'mark_prop_used' },
              { type: 'summon_wandering', message: 'You pry three 100-GP gems from the charred granite—and the clatter draws prowling monsters!' },
            ],
            nextNodeId: 'done',
          },
          { label: 'Leave the noisy rubble undisturbed.' },
        ],
      },
      done: {
        id: 'done',
        text: 'Only scorched granite and soot remain.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b7_curtain_of_light: {
    id: 'b7_curtain_of_light',
    name: 'Curtain of Blazing Red Light (Area 69)',
    title: 'Elyas’s Reversing Barrier',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b7_curtain_solved' }, nodeId: 'solved' }],
    nodes: {
      root: {
        id: 'root',
        text: 'The southern wall blazes with solid crimson light. Anyone who steps straight into it sees a dazzling flash—and walks right back out into the same chamber!',
        choices: [
          {
            label: 'Walk STRAIGHT forward into the red light.',
            tag: 'Walk Forward',
            tone: 'normal',
            effects: [
              { type: 'log', text: 'FLASH! You stride forward into the crimson glow—and find yourself stepping right back out the way you came!', tone: 'warn' },
            ],
          },
          {
            label: 'Turn around and walk BACKWARD through the Curtain of Light!',
            tag: 'Walk Backward!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b7_curtain_solved', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'CLEVER!! Walking backward through Elyas’s Curtain of Light slips you cleanly through to Area 70: Elyas’s Laboratory!', tone: 'magic' },
              { type: 'teleport_party', targetDepth: 4, targetX: 7, targetY: 13 },
            ],
            nextNodeId: 'solved',
          },
          { label: 'Step back and ponder.' },
        ],
      },
      solved: {
        id: 'solved',
        text: 'Now that you know Elyas’s trick, walking backward slips effortlessly between the Curtain Room and Elyas’s Laboratory.',
        choices: [
          {
            label: 'Back through to Elyas’s Laboratory (Area 70)',
            tone: 'magic',
            effects: [{ type: 'teleport_party', targetDepth: 4, targetX: 7, targetY: 13 }],
          },
          { label: 'Stay here.' },
        ],
      },
    },
  },

  b7_pink_hat_lab: {
    id: 'b7_pink_hat_lab',
    name: 'Elyas’s Laboratory & Pink-Feathered Hat (Area 70)',
    title: 'Whimsical Wizard Teleporter',
    sprite: 'prop_obstacle',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Between cracked retorts and tarnished brass coils stand two east alcoves. Hanging on a peg between them is a **woman’s flashy hat with a bright pink feather**!',
        choices: [
          {
            label: 'Put on the Pink-Feathered Hat and step into the South Alcove → Floor 5 (Solorena’s Bedroom)!',
            tag: 'Teleport to Floor 5!',
            tone: 'magic',
            effects: [
              { type: 'log', text: 'POP! As you don Elyas’s whimsical pink-feathered hat and step into the south alcove, you materialize inside Solorena’s Bedroom (Floor 5, Area 90) while the hat snaps back onto its peg!', tone: 'magic' },
              { type: 'teleport_party', targetDepth: 5, targetPortalId: 'b7_f5_solorena_alcove' },
            ],
          },
          {
            label: 'Walk backward north out through the Curtain of Light (Area 69).',
            effects: [{ type: 'teleport_party', targetDepth: 4, targetX: 7, targetY: 10 }],
          },
          { label: 'Examine the dusty lab bench.' },
        ],
      },
    },
  },

  b7_miryala_npc: {
    id: 'b7_miryala_npc',
    name: 'Miryala',
    title: 'Kidnapped Elven Maiden (Cell 63)',
    sprite: 'elf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b7_miryala_freed' }, nodeId: 'freed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Chained by leg irons in the damp soot-stained cell, young **Miryala** weeps softly. “Please—don’t let the black-robed man feed me to the red-eyed dragon statue! He said a witch named **Trilena** is waiting for a maiden’s body…”',
        choices: [
          {
            label: 'Strike off Miryala’s chains and guide her to safety! (Completes Maiden Rescue!)',
            tag: 'Rescue Miryala!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_miryala_freed', value: true },
              { type: 'mark_quest_complete', questId: 'quest_b7_free_maidens' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'MIRYALA RESCUED!! She flees safely up the tower tunnel toward Kota-Hutan—Quest "The Stolen Maidens of Hantu Valley" can be claimed from Elder Tala!', tone: 'good' },
            ],
            nextNodeId: 'freed',
          },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Thank you, heroes of Kota-Hutan!”',
        choices: [{ label: 'Stay safe, Miryala.' }],
      },
    },
  },

  b7_merdiz_npc: {
    id: 'b7_merdiz_npc',
    name: 'Merdiz the Magician',
    title: 'Chained Level 4 Human Wizard (Cell 65)',
    sprite: 'magic-user',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b7_merdiz_freed' }, nodeId: 'freed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Chains rattle in the dark cell—a gaunt human wizard snaps his fingers, sparks dancing for a *Sleep* spell! “Back, lackeys of those two witches! Feed me to the giant widow next door, will you?!”',
        choices: [
          {
            label: '“Hold your spell, Merdiz! We fight the witches—here, take a ration!” (Spend 1 Ration)',
            tag: 'Calm & Free · Intel',
            tone: 'gold',
            condition: { minRations: 1 },
            effects: [
              { type: 'spend_rations', amount: 1 },
              { type: 'set_flag', key: 'b7_merdiz_freed', value: true },
              { type: 'reveal_secrets' },
              { type: 'log', text: 'Merdiz lowers his hands and devours the rations: "Thank the stars! Listen: the Book of Years & Windscribe quill in the Tomb of Souls (Area 54) answered only Lawful hands—and the witches use the BLUE DISC ELEVATOR east of the wine cellar to reach Elyas’s Treasury! Say NWAD to go down, PAH to rise!"', tone: 'good' },
            ],
            nextNodeId: 'freed',
          },
          {
            label: 'Recruit Merdiz into your expedition! (Lv 4 Magic-User)',
            tag: 'Recruit Lv 4 MU',
            tone: 'magic',
            condition: { hasOpenHeroSlot: true, flag: 'b7_merdiz_freed' },
            effects: [
              { type: 'recruit_hero', heroClass: 'magic-user', name: 'Merdiz', level: 4 },
              { type: 'remove_dungeon_npc' },
            ],
          },
          {
            label: 'Rush the paranoid wizard before he casts!',
            tag: 'Combat',
            tone: 'danger',
            effects: [
              { type: 'spawn_monsters', kind: 'cultist_yellow', count: 1, name: 'Merdiz the Desperate Wizard' },
              { type: 'remove_dungeon_npc' },
            ],
          },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Remember the Well of Whispers east of the wine cellar: speak **NWAD** to descend to Elyas’s Treasury, and **PAH** to rise! And **check the serial numbers on the Tower Wine labels**—they’re codes!”',
        choices: [
          {
            label: '“Join our band, Merdiz!” (Recruit Lv 4 Magic-User)',
            tag: 'Recruit Lv 4 MU',
            tone: 'magic',
            condition: { hasOpenHeroSlot: true },
            effects: [
              { type: 'recruit_hero', heroClass: 'magic-user', name: 'Merdiz', level: 4 },
              { type: 'remove_dungeon_npc' },
            ],
          },
          { label: 'Godspeed, Merdiz!' },
        ],
      },
    },
  },

  b7_book_of_years: {
    id: 'b7_book_of_years',
    name: 'The Book of Years & Windscribe',
    title: 'Sentient Chronicle & Quill (Area 54)',
    sprite: 'prop_note',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A cracked leather tome rests on an iron lectern beneath a floating silver quill. As you open its blank pages, a resonant voice declares: *“Receive the tale of years! The Black Opal was held by Elyas the Mage… Three witches rained flame and stone upon his tower… Elyas trapped each witch in a dragon’s eye, but without the Opal they did not die!”* **Windscribe** hovers eagerly, ready to answer your questions.',
        choices: [
          {
            label: 'Ask Windscribe to sketch Elyas’s hidden secrets & Treasury map!',
            tag: 'Reveal Floor Secrets',
            tone: 'magic',
            effects: [
              { type: 'reveal_secrets' },
              { type: 'set_flag', key: 'b7_windscribe_mapped', value: true },
              { type: 'log', text: 'Windscribe dances across your map: "Beware the SILVER ARCHES in Area 87, 102 & 105—they turn flesh to platinum! The Black Opal Eye hangs from the ceiling of the South Treasury (Area 105), reached only via the Inner Sanctum (Area 100)!"', tone: 'magic' },
            ],
            nextNodeId: 'mapped',
          },
          {
            label: 'Ask Windscribe how to destroy the three witches permanently.',
            nextNodeId: 'how_to_win',
          },
          { label: 'Close the Book of Years.' },
        ],
      },
      mapped: {
        id: 'mapped',
        text: 'Windscribe scratches one last note: *“Pour fine Tower Wine into the **Wine Taster** on Floor 5, walk the **numbered archways** printed on that bottle’s label, purify the **Black Opal Eye** atop the **Speaking Obelisk** (Area 96), and place it in the **Dragon Throne’s empty right eye** (Area 100)!”*',
        choices: [{ label: 'Invaluable wisdom!' }],
      },
      how_to_win: {
        id: 'how_to_win',
        text: 'Windscribe writes in glowing ink: *“1) Claim the **Black Opal Eye** from the South Treasury ceiling (Area 105). 2) Bring it to the **Speaking Obelisk** in the Outer Temple (Area 96) to kindle Elyas’s spark. 3) Insert the purified Eye into the small dragon’s right eye socket in the **Inner Sanctum** (Area 100). All three witches will be banished forever and Merisa & Sylva restored!”*',
        choices: [{ label: 'We know what must be done.' }],
      },
    },
  },

  b7_karelena_alcove: {
    id: 'b7_karelena_alcove',
    name: 'Karelena’s Pink-Hat Alcove (Area 89)',
    title: 'Teleporter Back to Elyas’s Laboratory',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'A wide-brimmed feathered hat hangs beside a wall lever controlling the alcove’s iron gate.',
        choices: [
          {
            label: 'Raise the gate, don the Pink-Feathered Hat & warp back to Elyas’s Lab (Floor 4)!',
            tag: 'Warp to Floor 4',
            tone: 'magic',
            effects: [
              { type: 'log', text: 'POP! The pink-feathered hat teleports you cleanly back up to Elyas’s Laboratory (Floor 4, Area 70)!', tone: 'magic' },
              { type: 'teleport_party', targetDepth: 4, targetX: 7, targetY: 13 },
            ],
          },
          { label: 'Leave the alcove closed.' },
        ],
      },
    },
  },

  b7_solorena_npc: {
    id: 'b7_solorena_npc',
    name: '“Sylva” (Solorena in Disguise)',
    title: 'Golden-Haired Maiden in Area 90',
    sprite: 'witch_sister',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b7_solorena_captured' }, nodeId: 'captured' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A willowy, golden-haired elven maiden rises from embroidered phoenix-silk cushions, dark circles under her sleepless eyes. “Oh, thank the heavens! I am **Sylva**—the wicked Rahib locked me in here! Please, let me walk past you to safety…” *(Something about her sly smile feels wrong—this is **Solorena** inhabiting Sylva’s body!)*',
        choices: [
          {
            label: '“Drop the act, Solorena! Bind her gently without harming Sylva’s body!” (Non-Lethal Capture!)',
            tag: 'Capture Alive!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_solorena_captured', value: true },
              { type: 'give_item', itemId: 'b7_scroll_levitate' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'CAPTURED SOLORENA ALIVE!! Before she can cast Sleep, your party binds her wrists safely—unearthing her hidden SCROLL OF LEVITATE! You can force her hand onto the South Dragon Statue in Area 100 or banish all three witches with the Black Opal Eye!', tone: 'good' },
            ],
            nextNodeId: 'captured',
          },
          {
            label: 'Draw weapons and confront the witch! (Remember: toggle SUBDUE mode to spare Sylva!)',
            tag: 'Combat',
            tone: 'danger',
            effects: [
              { type: 'spawn_monsters', kind: 'black_panther', count: 1, name: 'Solorena’s Telepathic Panther' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'Solorena hisses and telepathically summons her Black Panther to defend her!', tone: 'danger' },
            ],
          },
        ],
      },
      captured: {
        id: 'captured',
        text: 'Solorena glares in silence from her silk bindings—Sylva’s body is unharmed.',
        choices: [{ label: 'Press on to the Wine Taster.' }],
      },
    },
  },

  b7_wine_taster: {
    id: 'b7_wine_taster',
    name: 'The Wine Taster Statue (Area 91)',
    title: '“I Judge By Taste” — Maze Gatekeeper',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'A huge cross-legged stone statue gapes at the ceiling above three steel portcullises (North, West, South). Its bronze plaque reads: **“I judge by taste.”** Pouring finer Tower Wine unlocks a shorter, safer **Teleport Maze** to the Inner Sanctum!',
        choices: [
          {
            label: 'Pour CHAMPAGNE DU LE STOMP (3132-N) → Unlock NORTH MAZE (4 Steps — Shortest!)',
            tag: 'Superb Wine · 3-1-3-2',
            tone: 'gold',
            condition: { hasItem: 'b7_wine_superb' },
            effects: [{ type: 'b7_open_maze_portcullis', maze: 'north' }],
          },
          {
            label: 'Pour RED DRAGON CRUSH (331422-W) → Unlock WEST MAZE (6 Steps)',
            tag: 'Good Wine · 3-3-1-4-2-2',
            tone: 'magic',
            condition: { hasItem: 'b7_wine_good' },
            effects: [{ type: 'b7_open_maze_portcullis', maze: 'west' }],
          },
          {
            label: 'Pour SOUR GRAPEMASH (14231241-S) → Unlock SOUTH MAZE (8 Steps)',
            tag: 'Sour Wine · 1-4-2-3-1-2-4-1',
            tone: 'normal',
            condition: { hasItem: 'b7_wine_sour' },
            effects: [{ type: 'b7_open_maze_portcullis', maze: 'south' }],
          },
          {
            label: 'Pour ordinary tavern/canteen wine → Unlock SOUTH MAZE (8 Steps — No Label!)',
            tag: 'Default South Maze',
            tone: 'danger',
            effects: [{ type: 'b7_open_maze_portcullis', maze: 'south' }],
          },
          { label: 'Step back and inspect our wine bottle labels first.' },
        ],
      },
    },
  },

  b7_teleport_maze: {
    id: 'b7_teleport_maze',
    name: 'Elyas’s Coded Teleport Maze (Areas 92–94)',
    title: 'Numbered Teleport Archways (1 · 2 · 3 · 4)',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [
      { condition: { flag: 'b7_maze_unlocked_north' }, nodeId: 'north_0' },
      { condition: { flag: 'b7_maze_unlocked_west' }, nodeId: 'west_0' },
      { condition: { flag: 'b7_maze_unlocked_south' }, nodeId: 'south_0' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'All three steel portcullises stand lowered! Pour a bottle of **Tower Wine** into the **Wine Taster Statue** in this chamber first to raise a portcullis.',
        choices: [{ label: 'Visit the Wine Taster Statue first.' }],
      },
      // NORTH MAZE (92): 3 - 1 - 3 - 2 (4 steps!)
      north_0: {
        id: 'north_0',
        text: '**NORTH MAZE — Chamber 92A (Step 1 of 4)**\nThree numbered stone archways shimmer before you. *(Check your Champagne du le Stomp label!)* Any wrong archway hurls you into **The Arena**!',
        choices: [
          { label: 'Step through Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 0, choice: 1 }] },
          { label: 'Step through Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 0, choice: 2 }] },
          { label: 'Step through Archway #3', nextNodeId: 'north_1', effects: [{ type: 'log', text: 'FLASH! Archway #3 carries you smoothly to Chamber 92B!', tone: 'magic' }] },
        ],
      },
      north_1: {
        id: 'north_1',
        text: '**NORTH MAZE — Chamber 92B (Step 2 of 4)**\nFour numbered archways glow in the stone walls (1, 2, 3, 4).',
        choices: [
          { label: 'Step through Archway #1', nextNodeId: 'north_2', effects: [{ type: 'log', text: 'FLASH! Archway #1 advances you to Chamber 92C!', tone: 'magic' }] },
          { label: 'Step through Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 1, choice: 2 }] },
          { label: 'Step through Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 1, choice: 3 }] },
          { label: 'Step through Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 1, choice: 4 }] },
        ],
      },
      north_2: {
        id: 'north_2',
        text: '**NORTH MAZE — Chamber 92C (Step 3 of 4)**\nFour numbered archways hum with arcane static.',
        choices: [
          { label: 'Step through Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 2, choice: 1 }] },
          { label: 'Step through Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 2, choice: 2 }] },
          { label: 'Step through Archway #3', nextNodeId: 'north_3', effects: [{ type: 'log', text: 'FLASH! Archway #3 advances you to Chamber 92D (final step)!', tone: 'magic' }] },
          { label: 'Step through Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 2, choice: 4 }] },
        ],
      },
      north_3: {
        id: 'north_3',
        text: '**NORTH MAZE — Chamber 92D (Final Step 4 of 4!)**\nStarlight glimmers faintly beyond one of these four archways!',
        choices: [
          { label: 'Step through Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 3, choice: 1 }] },
          { label: 'Step through Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 3, choice: 2 }] },
          { label: 'Step through Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 3, choice: 3 }] },
          { label: 'Step through Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'north', step: 3, choice: 4 }] },
        ],
      },
      // WEST MAZE (93): 3 - 3 - 1 - 4 - 2 - 2 (6 steps!)
      west_0: {
        id: 'west_0',
        text: '**WEST MAZE — Chamber 93A (Step 1 of 6)**\nThree numbered archways glow softly. *(Red Dragon Crush serial code!)*',
        choices: [
          { label: 'Step through Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 0, choice: 1 }] },
          { label: 'Step through Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 0, choice: 2 }] },
          { label: 'Step through Archway #3', nextNodeId: 'west_1', effects: [{ type: 'log', text: 'FLASH! Archway #3 brings you to Chamber 93B!', tone: 'magic' }] },
        ],
      },
      west_1: {
        id: 'west_1',
        text: '**WEST MAZE — Chamber 93B (Step 2 of 6)**\nChoose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 1, choice: 1 }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 1, choice: 2 }] },
          { label: 'Archway #3', nextNodeId: 'west_2', effects: [{ type: 'log', text: 'FLASH! Chamber 93C!', tone: 'magic' }] },
          { label: 'Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 1, choice: 4 }] },
        ],
      },
      west_2: {
        id: 'west_2',
        text: '**WEST MAZE — Chamber 93C (Step 3 of 6)**\nChoose Archway 1–4:',
        choices: [
          { label: 'Archway #1', nextNodeId: 'west_3', effects: [{ type: 'log', text: 'FLASH! Chamber 93D!', tone: 'magic' }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 2, choice: 2 }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 2, choice: 3 }] },
          { label: 'Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 2, choice: 4 }] },
        ],
      },
      west_3: {
        id: 'west_3',
        text: '**WEST MAZE — Chamber 93D (Step 4 of 6)**\nChoose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 3, choice: 1 }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 3, choice: 2 }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 3, choice: 3 }] },
          { label: 'Archway #4', nextNodeId: 'west_4', effects: [{ type: 'log', text: 'FLASH! Chamber 93E!', tone: 'magic' }] },
        ],
      },
      west_4: {
        id: 'west_4',
        text: '**WEST MAZE — Chamber 93E (Step 5 of 6)**\nChoose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 4, choice: 1 }] },
          { label: 'Archway #2', nextNodeId: 'west_5', effects: [{ type: 'log', text: 'FLASH! Chamber 93F (final step)!', tone: 'magic' }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 4, choice: 3 }] },
          { label: 'Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 4, choice: 4 }] },
        ],
      },
      west_5: {
        id: 'west_5',
        text: '**WEST MAZE — Chamber 93F (Final Step 6 of 6!)**\nChoose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 5, choice: 1 }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 5, choice: 2 }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 5, choice: 3 }] },
          { label: 'Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'west', step: 5, choice: 4 }] },
        ],
      },
      // SOUTH MAZE (94): 1 - 4 - 2 - 3 - 1 - 2 - 4 - 1 (8 steps — wrong step H spawns the Arena Green Dragon!)
      south_0: {
        id: 'south_0',
        text: '**SOUTH MAZE — Chamber 94A (Step 1 of 8)**\n*(Sour Grapemash label: 14231241-S!)* Choose Archway 1–3:',
        choices: [
          { label: 'Archway #1', nextNodeId: 'south_1', effects: [{ type: 'log', text: 'FLASH! Chamber 94B!', tone: 'magic' }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 0, choice: 2 }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 0, choice: 3 }] },
        ],
      },
      south_1: {
        id: 'south_1',
        text: '**SOUTH MAZE — Chamber 94B (Step 2 of 8)** — Choose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 1, choice: 1 }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 1, choice: 2 }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 1, choice: 3 }] },
          { label: 'Archway #4', nextNodeId: 'south_2', effects: [{ type: 'log', text: 'FLASH! Chamber 94C!', tone: 'magic' }] },
        ],
      },
      south_2: {
        id: 'south_2',
        text: '**SOUTH MAZE — Chamber 94C (Step 3 of 8)** — Choose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 2, choice: 1 }] },
          { label: 'Archway #2', nextNodeId: 'south_3', effects: [{ type: 'log', text: 'FLASH! Chamber 94D!', tone: 'magic' }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 2, choice: 3 }] },
          { label: 'Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 2, choice: 4 }] },
        ],
      },
      south_3: {
        id: 'south_3',
        text: '**SOUTH MAZE — Chamber 94D (Step 4 of 8)** — Choose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 3, choice: 1 }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 3, choice: 2 }] },
          { label: 'Archway #3', nextNodeId: 'south_4', effects: [{ type: 'log', text: 'FLASH! Chamber 94E!', tone: 'magic' }] },
          { label: 'Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 3, choice: 4 }] },
        ],
      },
      south_4: {
        id: 'south_4',
        text: '**SOUTH MAZE — Chamber 94E (Step 5 of 8)** — Choose Archway 1–4:',
        choices: [
          { label: 'Archway #1', nextNodeId: 'south_5', effects: [{ type: 'log', text: 'FLASH! Chamber 94F!', tone: 'magic' }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 4, choice: 2 }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 4, choice: 3 }] },
          { label: 'Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 4, choice: 4 }] },
        ],
      },
      south_5: {
        id: 'south_5',
        text: '**SOUTH MAZE — Chamber 94F (Step 6 of 8)** — Choose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 5, choice: 1 }] },
          { label: 'Archway #2', nextNodeId: 'south_6', effects: [{ type: 'log', text: 'FLASH! Chamber 94G!', tone: 'magic' }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 5, choice: 3 }] },
          { label: 'Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 5, choice: 4 }] },
        ],
      },
      south_6: {
        id: 'south_6',
        text: '**SOUTH MAZE — Chamber 94G (Step 7 of 8)** — Choose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 6, choice: 1 }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 6, choice: 2 }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 6, choice: 3 }] },
          { label: 'Archway #4', nextNodeId: 'south_7', effects: [{ type: 'log', text: 'FLASH! Chamber 94H (Final Step — Beware the Green Dragon)!', tone: 'magic' }] },
        ],
      },
      south_7: {
        id: 'south_7',
        text: '**SOUTH MAZE — Chamber 94H (Final Step 8 of 8!)** — Choose Archway 1–4:',
        choices: [
          { label: 'Archway #1', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 7, choice: 1 }] },
          { label: 'Archway #2', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 7, choice: 2 }] },
          { label: 'Archway #3', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 7, choice: 3 }] },
          { label: 'Archway #4', effects: [{ type: 'b7_teleport_maze_step', maze: 'south', step: 7, choice: 4 }] },
        ],
      },
    },
  },

  b7_hanging_opal_eye: {
    id: 'b7_hanging_opal_eye',
    name: 'The Hanging Black Opal Eye (Area 105)',
    title: 'Suspended 40 Feet Above the South Treasury',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b7_opal_claimed' }, nodeId: 'claimed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Golden light from the 50-foot carved ceiling sparkles off a **fist-sized Black Opal** suspended on a 10-foot chain **40 feet straight overhead**! How will you reach it?',
        choices: [
          {
            label: 'Send your Thief climbing across the ceiling carvings to pry loose the Black Opal Eye!',
            tag: 'Thief Climb',
            tone: 'gold',
            condition: { hasClass: 'thief' },
            effects: [{ type: 'b7_retrieve_opal_eye', method: 'thief' }],
            nextNodeId: 'claimed',
          },
          {
            label: 'Read a Scroll of Levitate and float smoothly up to the Black Opal Eye!',
            tag: 'Use Scroll of Levitate',
            tone: 'magic',
            condition: { hasItem: 'b7_scroll_levitate' },
            effects: [{ type: 'b7_retrieve_opal_eye', method: 'levitate' }],
            nextNodeId: 'claimed',
          },
          {
            label: 'Lash a makeshift grapple/rope with Iron Spikes & 10-Foot Pole to snag the carvings and climb up!',
            tag: 'OSR Rope & Spikes',
            tone: 'normal',
            effects: [{ type: 'b7_retrieve_opal_eye', method: 'rope' }],
            nextNodeId: 'claimed',
          },
          { label: 'Step back (and avoid that glowing silver archway!).' },
        ],
      },
      claimed: {
        id: 'claimed',
        text: 'The silver ceiling chain hangs empty. Now carry the **Black Opal Eye** back to the **Speaking Obelisk** on Floor 6 (Area 96) to purify it!',
        choices: [{ label: 'To the Speaking Obelisk!' }],
      },
    },
  },

  b7_speaking_obelisk: {
    id: 'b7_speaking_obelisk',
    name: 'The Speaking Obelisk (Area 96)',
    title: 'Oracle of Elyas’s Outer Temple',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    entryRules: [
      { condition: { flag: 'b7_opal_purified' }, nodeId: 'purified' },
      { condition: { hasItem: 'b7_black_opal_eye' }, nodeId: 'purify_ready' },
      { condition: { flag: 'b7_obelisk_passed' }, nodeId: 'oracle' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Beneath the constellation-painted dome stands a 15-foot unmarked stone obelisk. When you speak, a deep hollow voice echoes: **“Answer me and I’ll answer thee in truth, if but to questions three: What is your name?”**',
        choices: [
          { label: 'Speak your party’s true names honestly.', nextNodeId: 'q2' },
          { label: 'Step back in silence.' },
        ],
      },
      q2: {
        id: 'q2',
        text: 'The obelisk rumbles approvingly. **“Second question: What is your quest?”**',
        choices: [
          { label: '“To free Rahasia’s people, rescue the stolen maidens, and banish the Three Witches!”', nextNodeId: 'q3' },
        ],
      },
      q3: {
        id: 'q3',
        text: 'A mischievous resonance hums in the stone. **“Third and final question: Do you know the FIRST NAME of the last creature you killed?”**',
        choices: [
          {
            label: '“No! Honestly, I have no idea.”',
            tag: 'Truthful Answer!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_obelisk_passed', value: true },
              { type: 'log', text: 'The Speaking Obelisk booms with mirth: "A truthful soul! Ask of me what thou wilt!"', tone: 'magic' },
            ],
            nextNodeId: 'oracle',
          },
          {
            label: '“Uh… Kevin?”',
            tag: 'Bluff',
            tone: 'danger',
            effects: [{ type: 'log', text: 'The Obelisk rumbles skeptically: "Speak truth, mortal, and try again."', tone: 'warn' }],
            nextNodeId: 'q3',
          },
        ],
      },
      oracle: {
        id: 'oracle',
        text: 'The Speaking Obelisk hums with ancient starlight. **“Ask, seeker of truth!”**',
        choices: [
          {
            label: '“By what names are the three elemental temples called?”',
            tag: 'Riddle Answer!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b7_knows_temple_names', value: true },
              { type: 'log', text: 'The Obelisk intones: "They are called EARTH, WIND, AND FIRE. Speak those names with your right hand in the wall imprint!"', tone: 'magic' },
            ],
            nextNodeId: 'oracle',
          },
          {
            label: '“How do we complete our quest and destroy the three witches?”',
            nextNodeId: 'prophecy',
          },
          {
            label: 'Place the BLACK OPAL EYE atop the glowing tip of the Obelisk!',
            tag: 'Purify Black Opal Eye!',
            tone: 'gold',
            condition: { hasItem: 'b7_black_opal_eye' },
            effects: [{ type: 'b7_purify_opal' }],
            nextNodeId: 'purified',
          },
          { label: 'Thank you, Obelisk.' },
        ],
      },
      prophecy: {
        id: 'prophecy',
        text: '*“Beyond the three temples of the elements, the Black Dragon’s Eye waits for thee. Find its secret through nearby magical ways… Beware the tricks of old Elyas, and **return here with the Black Opal Eye to give it power**. Then set it in its place upon the Dragon Throne and behold the end of strife!”*',
        choices: [{ label: 'Into the Three Elemental Temples!' }],
      },
      purify_ready: {
        id: 'purify_ready',
        text: 'As you carry the **Black Opal Eye** into the Outer Temple, the apex of the **Speaking Obelisk** blazes with pure white starlight! A small gem-sized depression awaits at its tip.',
        choices: [
          {
            label: 'Set the BLACK OPAL EYE into the glowing tip of the Obelisk!',
            tag: 'Purify the Opal!',
            tone: 'gold',
            effects: [{ type: 'b7_purify_opal' }],
            nextNodeId: 'purified',
          },
          { label: 'Not yet.' },
        ],
      },
      purified: {
        id: 'purified',
        text: 'A brilliant white spark dances inside the **Purified Black Opal Eye**! Carry it into the **Inner Sanctum (Area 100)** and socket it into the **Dragon Throne’s empty right eye**!',
        choices: [{ label: 'To the Dragon Throne!' }],
      },
    },
  },

  b7_temple_of_fire: {
    id: 'b7_temple_of_fire',
    name: 'Temple of Fire — Wall Hand Imprint (Area 97)',
    title: 'Elemental Gate Riddle',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b7_fire_gate_open' }, nodeId: 'opened' }],
    nodes: {
      root: {
        id: 'root',
        text: 'As you press your right hand into the engraved stone palm behind the flame-frescoed altar, a hollow voice booms: **“Answer me and I’ll answer thee. By what name call ye these temples three?”**',
        choices: [
          {
            label: 'Speak clearly: “EARTH, WIND, AND FIRE!”',
            tag: 'Solve Riddle!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_fire_gate_open', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'CLICK! The secret gate into the Inner Sanctum (Area 100) slides silently open!', tone: 'good' },
            ],
            nextNodeId: 'opened',
          },
          {
            label: 'Guess: “Water, Flame, and Stone?”',
            tag: 'Wrong Answer!',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 6, source: 'Temple of Fire Pillar of Flame' },
              { type: 'log', text: 'WHOOSH! A searing column of flame blasts from the ceiling! (Ask the Speaking Obelisk in Area 96 for the true names!)', tone: 'danger' },
            ],
          },
          { label: 'Pull your hand back.' },
        ],
      },
      opened: {
        id: 'opened',
        text: 'The elemental gate into the Inner Sanctum stands open!',
        choices: [{ label: 'Proceed!' }],
      },
    },
  },

  b7_temple_of_wind: {
    id: 'b7_temple_of_wind',
    name: 'Temple of Wind — Wall Hand Imprint (Area 98)',
    title: 'Elemental Gate Riddle',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b7_wind_gate_open' }, nodeId: 'opened' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Gales howl softly across frescoes of hurricane-bent trees. Placing your right hand in the wall carving summons the voice: **“Answer me and I’ll answer thee. By what name call ye these temples three?”**',
        choices: [
          {
            label: 'Speak clearly: “EARTH, WIND, AND FIRE!”',
            tag: 'Solve Riddle!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b7_wind_gate_open', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'WHOOSH! The secret gate into the Inner Sanctum (Area 100) glides smoothly open!', tone: 'good' },
            ],
            nextNodeId: 'opened',
          },
          {
            label: 'Guess: “Sky, Storm, and Mountain?”',
            tag: 'Wrong Answer!',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 7, source: 'Temple of Wind Howling Tornado' },
              { type: 'log', text: 'A roaring TORNADO whips through the chamber, battering everyone! (Ask the Speaking Obelisk in Area 96!)', tone: 'danger' },
            ],
          },
          { label: 'Withdraw your hand.' },
        ],
      },
      opened: {
        id: 'opened',
        text: 'The gale subsides and the passage into the Inner Sanctum stands open.',
        choices: [{ label: 'Proceed!' }],
      },
    },
  },

  b7_temple_of_earth: {
    id: 'b7_temple_of_earth',
    name: 'Temple of Earth — Shattered Rubble Wall (Area 99)',
    title: 'Collapsed Passage to the Inner Sanctum',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b7_earth_gate_open' }, nodeId: 'opened' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Behind the mountain-frescoed altar, the west stone wall has shattered into a narrow crawlspace choked with rubble.',
        choices: [
          {
            label: 'Send your Halfling or Dwarf crawling through to unbar the Sanctum silently!',
            tag: 'Halfling / Dwarf Shortcut',
            tone: 'gold',
            condition: { hasClass: 'halfling' },
            effects: [
              { type: 'set_flag', key: 'b7_earth_gate_open', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'Your nimble Halfling slips straight through the rubble and unbars the Inner Sanctum gate without a sound!', tone: 'good' },
            ],
            nextNodeId: 'opened',
          },
          {
            label: 'Send your Dwarf squeezing through to clear the keystones silently!',
            tag: 'Dwarf Shortcut',
            tone: 'gold',
            condition: { hasClass: 'dwarf' },
            effects: [
              { type: 'set_flag', key: 'b7_earth_gate_open', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'Your stout Dwarf reads the stonework, shifts two keystones, and opens the Inner Sanctum gate silently!', tone: 'good' },
            ],
            nextNodeId: 'opened',
          },
          {
            label: 'Haul away the heavy boulders by hand (noisy—may draw monsters!)',
            tag: 'Clear Rubble',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b7_earth_gate_open', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'summon_wandering', message: 'You heave the boulders aside to open the Inner Sanctum—the clatter draws prowling monsters!' },
            ],
            nextNodeId: 'opened',
          },
          { label: 'Try the Temple of Fire or Wind instead.' },
        ],
      },
      opened: {
        id: 'opened',
        text: 'The passage through the Temple of Earth into the Inner Sanctum is clear.',
        choices: [{ label: 'Enter the Inner Sanctum!' }],
      },
    },
  },

  b7_dragon_statues: {
    id: 'b7_dragon_statues',
    name: 'The Three 20-Foot Stone Dragon Heads (Area 100)',
    title: 'Prisons of Merisa, Sylva & Trilena',
    sprite: 'prop_shrine',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'Three colossal carved dragon necks tower around the Inner Sanctum, each bearing a hand imprint. **North Dragon (dim blue eye — Merisa’s trapped soul)**, **South Dragon (dim blue eye — Sylva’s trapped soul)**, and **West Dragon (pulsing RED eye — the witch Trilena!)**.',
        choices: [
          {
            label: 'Touch the North & South Dragon imprints to commune with Merisa & Sylva.',
            tag: 'Telepathy',
            tone: 'magic',
            effects: [
              { type: 'log', text: 'Faint, weeping elven voices echo in your mind: "Merisa and Sylva are trapped inside the blue gems! Purify the Black Opal Eye at the Obelisk and place it in the small dragon’s right eye to destroy all three witches and restore us!"', tone: 'magic' },
            ],
          },
          {
            label: 'Force captured Solorena’s hand onto the South Dragon to re-trap her & free Sylva!',
            tag: 'Re-Trap Solorena!',
            tone: 'gold',
            condition: { flag: 'b7_solorena_captured', notFlag: 'b7_solorena_retrapped' },
            effects: [{ type: 'b7_force_witch_into_statue', witch: 'solorena' }],
          },
          {
            label: 'Force captured Karelena’s hand onto the North Dragon to re-trap her & free Merisa!',
            tag: 'Re-Trap Karelena!',
            tone: 'gold',
            condition: { flag: 'b7_karelena_captured', notFlag: 'b7_karelena_retrapped' },
            effects: [{ type: 'b7_force_witch_into_statue', witch: 'karelena' }],
          },
          {
            label: 'Press your hand against the Western Red-Eyed Dragon (Trilena)!',
            tag: 'Danger: Lightning!',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 6, source: 'Trilena’s Mocking Red Dragon Eye' },
              { type: 'log', text: 'A mocking female voice shrieks: "Fool! Think ye your feeble wits can overcome my powers?" A jagged bolt streaks from the red gem!', tone: 'danger' },
            ],
          },
          { label: 'Step back toward the Dragon Throne.' },
        ],
      },
    },
  },

  b7_dragon_throne: {
    id: 'b7_dragon_throne',
    name: 'The Small Dragon & Iron Throne (Area 100)',
    title: 'Elyas’s Final Banishment Mechanism',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b7_witches_banished' }, nodeId: 'banished' }],
    nodes: {
      root: {
        id: 'root',
        text: 'An ornate iron throne sits inside the hollowed neck of the central stone dragon. Its left eye holds a dull black stone; its **right eye socket gapes empty**, awaiting the **Purified Black Opal Eye**! *(Remember: use the North & South Sanctum alcoves to reach the Treasuries!)*',
        choices: [
          {
            label: 'SOCKET THE PURIFIED BLACK OPAL EYE!! (BANISH ALL THREE WITCHES FOREVER!)',
            tag: 'GRAND FINALE!',
            tone: 'gold',
            condition: { hasItem: 'b7_black_opal_purified' },
            effects: [{ type: 'b7_socket_opal' }],
            nextNodeId: 'banished',
          },
          {
            label: 'Try to socket the UNPURIFIED Black Opal Eye…',
            tag: 'Needs Obelisk First!',
            tone: 'magic',
            condition: { hasItem: 'b7_black_opal_eye', notFlag: 'b7_opal_purified' },
            effects: [
              { type: 'log', text: 'The unpurified Black Opal Eye refuses to ignite! Carry it east to the SPEAKING OBELISK (Area 96) first to kindle Elyas’s spark!', tone: 'warn' },
            ],
          },
          {
            label: 'Sit in the Iron Dragon Throne → Instant Escape to Tomb of Souls (Floor 4, Area 54)',
            tag: 'Escape to Floor 4',
            tone: 'normal',
            effects: [
              { type: 'log', text: 'WHOOSH! The Iron Dragon Throne teleports your entire party straight back up to the matching throne in Area 54 (Floor 4)!', tone: 'magic' },
              { type: 'teleport_party', targetDepth: 4, targetPortalId: 'b7_f4_throne' },
            ],
          },
          { label: 'Step back.' },
        ],
      },
      banished: {
        id: 'banished',
        text: 'The three colossal dragon heads have crumbled into harmless dust, the Black Opal Eye has shattered into starlight, and **Merisa, Sylva, all petrified adventurers, and the Siswa of Gray Mountain are free**! Sit on the Iron Throne to warp up to Floor 4 or walk back to Kota-Hutan in triumph!',
        choices: [
          {
            label: 'Return in triumph to Kota-Hutan!',
            tag: 'Return to Town',
            tone: 'gold',
            effects: [
              {
                type: 'exit_to_town',
                message: 'With the Three Witches banished forever and the freed adventurers escorting the maidens home, your band returns to Kota-Hutan as legends of Hantu Valley!',
              },
            ],
          },
          { label: 'Explore the ruins a little longer.' },
        ],
      },
    },
  },

  // =========================================================================
  // MODULE B8: JOURNEY TO THE ROCK (1984) — ALL 20 OVERLAND & ROCK NPCS / RIDDLES
  // =========================================================================

  b8_hakeem_merchant: {
    id: 'b8_hakeem_merchant',
    name: 'Hakeem the Merchant',
    title: 'Caravan Courier of Sylvanhome (B8)',
    sprite: 'thief',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'tavern',
    questIds: ['quest_b8_secret_of_the_rock'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b8_secret_of_the_rock', status: 'completed' } }, nodeId: 'claim_secret' },
      { condition: { flag: 'b8_letter_delivered' }, nodeId: 'after_letter' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A dusty silk-cloaked caravan merchant hurries across Oakhaven square holding a wax-sealed parchment and a hand-drawn trail map. “Ah, stout adventurers! A wealthy sage in Sylvanhome Forest—**Lirdrium Arkayz**—paid me well to deliver this summons from his steward, **Jenlar Temlin**. They seek bold souls to uncover **The Secret of The Rock** for 400 to 500 gold pieces per hero!”',
        choices: [
          {
            label: 'Accept Jenlar Temlin’s Letter & Map (Begin: Journey to the Rock!)',
            tag: '1,600+ GP · 750 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b8_secret_of_the_rock', status: 'available' } },
            effects: [
              { type: 'set_flag', key: 'b8_letter_delivered', value: true },
              { type: 'accept_quest', questId: 'quest_b8_secret_of_the_rock' },
              { type: 'log', text: 'HAKEEM’S LETTER: Marked "Journey to the Rock" west of Oakhaven on the World Map! Report to Jenlar Temlin at Arkayz’s Manor.', tone: 'gold' },
            ],
            nextNodeId: 'after_letter',
          },
          { label: 'Tell me about Lirdrium Arkayz and The Rock.', nextNodeId: 'lore' },
          { label: 'Maybe later, Hakeem.' },
        ],
      },
      lore: {
        id: 'lore',
        text: '“Arkayz lives in a gleaming white marble manor surrounded by lifelike statues west of Oakhaven. Beyond his woods, the road splits into three wild trails—West through Chameleon Men caverns, North past the vanished metal city of Tuma, and South across the parched Barrens—all converging on a colossal monolith called **The Rock**!”',
        choices: [{ label: 'Intriguing!', nextNodeId: 'root' }],
      },
      after_letter: {
        id: 'after_letter',
        text: '“Follow the western road from Oakhaven to **Journey to the Rock** on the World Map! **Jenlar Temlin** awaits you at **The Manor of Lirdrium Arkayz** (Floor 1) with war horses, gold, and Arkayz’s cryptic poem!”',
        choices: [{ label: 'We ride west!' }],
      },
      claim_secret: {
        id: 'claim_secret',
        text: 'Hakeem’s jaw drops at the glowing red-stone talisman. “By the sands, you actually unlocked **The Secret of The Rock**! Deliver it straight to **Jenlar Temlin** at the Manor—or let me settle Arkayz’s grand purse right here in Oakhaven!”',
        choices: [
          {
            label: 'Claim Arkayz’s Grand Reward through Hakeem!',
            tag: '1,600 GP · Signet of Tuma',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b8_secret_of_the_rock' }],
          },
          { label: 'I will deliver it personally to Jenlar Temlin at The Manor!' },
        ],
      },
    },
  },

  b8_jenlar_temlin: {
    id: 'b8_jenlar_temlin',
    name: 'Jenlar Temlin',
    title: 'Steward of Lirdrium Arkayz (Lv 7 Fighter)',
    sprite: 'fighter',
    attitude: 'Friendly',
    questIds: ['quest_b8_secret_of_the_rock', 'quest_b8_harpy_queen', 'quest_b8_crone_of_chaos'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b8_secret_of_the_rock', status: 'completed' } }, nodeId: 'claim_secret' },
      { condition: { flag: 'b8_hall_sealed', notFlag: 'b8_consolation_paid' }, nodeId: 'consolation' },
      { condition: { flag: 'b8_poem_heard' }, nodeId: 'briefed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A broad-shouldered veteran with fiery red hair, a drooping mustache, and keen green eyes greets you on the marble steps of **Arkayz’s Manor**. “I am **Jenlar Temlin**, steward to **Lirdrium Arkayz**. My master cannot approach **The Rock** himself due to an ancient ward—he offers **1,600 GP (400 GP each)** plus fresh mounts to whoever enters The Rock and returns with **The Secret of The Rock**!”',
        choices: [
          {
            label: 'Haggle sharply for 500 GP per hero (+400 GP bonus on completion!)',
            tag: 'CHA 12+ · +400 GP Bonus!',
            tone: 'gold',
            condition: { minLeaderCha: 12, notFlag: 'b8_negotiated_bonus' },
            effects: [
              { type: 'set_flag', key: 'b8_negotiated_bonus', value: true },
              { type: 'set_flag', key: 'b8_poem_heard', value: true },
              { type: 'accept_quest', questId: 'quest_b8_secret_of_the_rock' },
              { type: 'log', text: 'Jenlar chuckles admiringly: "Shrewd terms! 500 GP each (+400 GP bonus) when you return with The Secret of The Rock!"', tone: 'gold' },
            ],
            nextNodeId: 'poem',
          },
          {
            label: 'Accept the commission and hear Arkayz’s Cryptic Poem!',
            tag: 'Accept Quest & Poem',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b8_poem_heard', value: true },
              { type: 'accept_quest', questId: 'quest_b8_secret_of_the_rock' },
            ],
            nextNodeId: 'poem',
          },
          { label: 'Tell us what dangers block the road ahead.', nextNodeId: 'bounties' },
        ],
      },
      poem: {
        id: 'poem',
        text: 'Jenlar lowers his voice and recites **Lirdrium Arkayz’s Cryptic Poem**:\n\n*“Golden dreams can quickly turn to nightmares filled with flames that burn.\nDark clouds may not bring you light, but watch for silver linings bright.\nStrength is not as strength might look; remember falsely-covered books!\nSimple treasures won’t grow old, and all that glitters is not gold.”*\n\n“Legends also say **the secret is in two parts—visible and invisible.** Remember every word when you stand inside The Rock!”',
        choices: [
          { label: 'Ask about road bounties (Harpy Queen & Crone of Chaos)', nextNodeId: 'bounties' },
          { label: 'We will remember the poem. Onward to The Divided Trail!' },
        ],
      },
      bounties: {
        id: 'bounties',
        text: '“Two wicked foes plague our expedition: **Helgarth, Queen of Harpies** has nested just east of the Manor (W1), and **The Crone of Chaos** guards the very foot of The Rock (Floor 5) with floating Daggers of Sorcery!”',
        choices: [
          {
            label: 'Accept Bounty: Helgarth, Queen of Harpies (Floor 1)',
            tag: '300 GP · 250 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b8_harpy_queen', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b8_harpy_queen' }],
            nextNodeId: 'bounties',
          },
          {
            label: 'Claim Bounty: Helgarth, Queen of Harpies!',
            tag: '300 GP · Potion',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b8_harpy_queen', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b8_harpy_queen' }],
            nextNodeId: 'bounties',
          },
          {
            label: 'Accept Bounty: The Crone of Chaos (Floor 5)',
            tag: '500 GP · 400 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b8_crone_of_chaos', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b8_crone_of_chaos' }],
            nextNodeId: 'bounties',
          },
          {
            label: 'Claim Bounty: The Crone of Chaos!',
            tag: '500 GP · 400 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b8_crone_of_chaos', status: 'completed' } },
            effects: [{ type: 'claim_quest', questId: 'quest_b8_crone_of_chaos' }],
            nextNodeId: 'bounties',
          },
          { label: 'Recite Arkayz’s Poem again.', nextNodeId: 'poem' },
          { label: 'Back to the trail!' },
        ],
      },
      briefed: {
        id: 'briefed',
        text: 'Jenlar polishes his +2 dagger on the Manor steps. “How fares the journey? Remember **The Divided Trail** east of Harpy Clearing lets you choose Western, Northern, or Southern routes to The Rock—and we can rest you cleanly right here if needed!”',
        choices: [
          {
            label: 'Rest briefly in Arkayz’s Guest Wing (+6 HP & 2 Rations)',
            tag: 'Manor Hospitality',
            tone: 'magic',
            condition: { notFlag: 'b8_manor_rested' },
            effects: [
              { type: 'set_flag', key: 'b8_manor_rested', value: true },
              { type: 'heal_party', amount: 6 },
              { type: 'give_rations', amount: 2 },
              { type: 'log', text: 'Jenlar’s servants bring hot broth and trail rations (+6 HP & +2 Rations)!', tone: 'good' },
            ],
          },
          { label: 'Recite Arkayz’s Cryptic Poem again.', nextNodeId: 'poem' },
          { label: 'Check Road Bounties (Harpy Queen & Crone of Chaos).', nextNodeId: 'bounties' },
          { label: 'We head back out on the trail.' },
        ],
      },
      claim_secret: {
        id: 'claim_secret',
        text: 'The marble doors swing wide and **Lirdrium Arkayz** himself steps forth in silver robes, eyes shining with ancient relief! “You broke the ancient ward of Tuma AND brought back my **T-Shaped Red-Stone Talisman** and its wisdom! Now Tuma’s two councilors can at last reunite our banished city. Take our full gold, my own **Signet of Tuma**, and eternal gratitude!”',
        choices: [
          {
            label: 'Claim Grand Reward (+400 GP Negotiated Bonus!)',
            tag: '2,000 GP · Signet of Tuma!',
            tone: 'gold',
            condition: { flag: 'b8_negotiated_bonus' },
            effects: [
              { type: 'give_gold', amount: 400 },
              { type: 'claim_quest', questId: 'quest_b8_secret_of_the_rock' },
              { type: 'log', text: 'NEGOTIATED BONUS: Jenlar adds +400 GP extra as promised (500 GP/hero)!', tone: 'gold' },
            ],
            nextNodeId: 'bounties',
          },
          {
            label: 'Claim Grand Reward: The Secret of The Rock!',
            tag: '1,600 GP · Signet of Tuma!',
            tone: 'gold',
            condition: { notFlag: 'b8_negotiated_bonus' },
            effects: [{ type: 'claim_quest', questId: 'quest_b8_secret_of_the_rock' }],
            nextNodeId: 'bounties',
          },
        ],
      },
      consolation: {
        id: 'consolation',
        text: 'Lirdrium Arkayz listens solemnly as you recount being cast out by the greedy chests. “Though the Hall sealed its treasure, your footsteps inside STILL shattered the ward keeping Tuma’s councilors away! Accept 600 GP for your courage—I shall recover my talisman myself.”',
        choices: [
          {
            label: 'Accept Arkayz’s 600 GP Consolation Purse',
            tag: '+600 GP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b8_consolation_paid', value: true },
              { type: 'give_gold', amount: 600 },
              { type: 'mark_quest_complete', questId: 'quest_b8_secret_of_the_rock' },
              { type: 'log', text: 'Lirdrium Arkayz awards 600 GP for breaking the ward of The Rock!', tone: 'gold' },
            ],
            nextNodeId: 'bounties',
          },
        ],
      },
    },
  },

  b8_playful_sprites: {
    id: 'b8_playful_sprites',
    name: 'Playful Forest Sprites',
    title: 'Sylvanhome Woodland Fae',
    sprite: 'elf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b8_sprites_played' }, nodeId: 'after' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Five gossamer-winged **Sprites** dart out of the oaks, tossing acorns at your boots and giggling wildly. “Tag! Tag! Catch us, big heavy boots, or we’ll untie your packs!”',
        choices: [
          {
            label: 'Laugh and play along with a spirited game of forest tag!',
            tag: 'Fae Blessing!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b8_sprites_played', value: true },
              { type: 'set_flag', key: 'b8_sprites_friendly', value: true },
              { type: 'b8_sprites_blessing' },
            ],
            nextNodeId: 'after',
          },
          {
            label: 'Share a trail ration crumb with the sprites and bow politely.',
            tag: '1 Ration · Fae Blessing',
            tone: 'gold',
            condition: { minRations: 1 },
            effects: [
              { type: 'spend_rations', amount: 1 },
              { type: 'set_flag', key: 'b8_sprites_played', value: true },
              { type: 'set_flag', key: 'b8_sprites_friendly', value: true },
              { type: 'b8_sprites_blessing' },
            ],
            nextNodeId: 'after',
          },
          {
            label: 'Swat angrily at the pesky faeries and shoo them away.',
            tag: 'Rude',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b8_sprites_played', value: true },
              { type: 'log', text: 'The Sprites hiss and vanish into the canopy, muttering mischievous curses!', tone: 'warn' },
            ],
          },
        ],
      },
      after: {
        id: 'after',
        text: 'The Sprites chime merrily from the boughs: “Good friends! We’ll tell the Sylvanhome Elf Patrol you’re kind—and we’ve blessed your blades against the next monster you fight!”',
        choices: [{ label: 'Thank you, little friends!' }],
      },
    },
  },

  b8_elf_patrol: {
    id: 'b8_elf_patrol',
    name: 'Sylvanhome Elf Patrol',
    title: 'Rangers of the Western Bough',
    sprite: 'elf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b8_elf_gift_given' }, nodeId: 'after' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Three green-cloaked Elven archers drop silently from the canopy, longbows lowered in greeting. “Hail, travelers of the Western Bough! Watch for the **Goblin Pit Trap** just east of this glade, and **Helgarth’s Harpies** north of the road!”',
        choices: [
          {
            label: 'Accept the Elf Patrol’s Potion of Healing (Kindness to the Sprites!)',
            tag: 'Free Potion of Healing!',
            tone: 'gold',
            condition: { flag: 'b8_sprites_friendly' },
            effects: [
              { type: 'set_flag', key: 'b8_elf_gift_given', value: true },
              { type: 'give_item', itemId: 'potion_heal' },
              { type: 'log', text: 'SYLVANHOME ELF PATROL: "The sprites sang of your kindness! Take this Potion of Healing with our blessing!"', tone: 'gold' },
            ],
            nextNodeId: 'after',
          },
          { label: 'Thank you for the warning, rangers.' },
        ],
      },
      after: {
        id: 'after',
        text: '“Walk lightly beneath the boughs, friends. If you take the Western Trail, remember the **Chameleon Men** respect honor far more than bloodshed!”',
        choices: [{ label: 'Farewell!' }],
      },
    },
  },

  b8_chameleon_patrol: {
    id: 'b8_chameleon_patrol',
    name: 'Chameleon Men Wardens (W4)',
    title: 'Rainbow-Striped Forest Patrol',
    sprite: 'chameleon_man',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b8_chameleon_truce' }, nodeId: 'truce' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Tall, lean, rainbow-striped humanoids shimmer out of thin air all around your party—blinking between trees in dazzling flashes of color! “Halt, outlanders! You trespass in the domain of **Lemullar the Omnerubesk**! Yield peacefully to stand before our Lord in the Rainbow Cavern north of here, or face our daggers!”',
        choices: [
          {
            label: 'Lower weapons peacefully and accept escort to Lemullar’s Cavern (W5)!',
            tag: 'Peaceful Truce · W5 Cavern',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b8_chameleon_truce', value: true },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'log', text: 'CHAMELEON MEN: The rainbow-striped wardens lower their daggers (Truce!) and guide you north into the Cavern of the Chameleon Men!', tone: 'good' },
            ],
            nextNodeId: 'truce',
          },
          {
            label: 'Refuse to surrender—stand ready to fight!',
            tag: 'Combat',
            tone: 'danger',
            effects: [
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'The Chameleon Men shimmer and vanish into ambush positions!', tone: 'danger' },
            ],
          },
        ],
      },
      truce: {
        id: 'truce',
        text: '“Proceed north through the cavern doorway to stand before **Kanreon** and **Lemullar the Omnerubesk**, Lord of Shade and Hue!”',
        choices: [{ label: 'North into the Rainbow Cavern!' }],
      },
    },
  },

  b8_chameleon_king: {
    id: 'b8_chameleon_king',
    name: 'Kanreon & Lemullar the Omnerubesk',
    title: 'Lord of Shade and Hue (W5)',
    sprite: 'chameleon_man',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b8_chameleon_freed' }, nodeId: 'freed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Beneath shafts of sunlit rainbow ore and giant glowing mushrooms sits the silent ruler **Lemullar the Omnerubesk** beside a waterfall. His speaker **Kanreon** steps forward: “Trespassers must answer to Shade and Hue! Pay a **150 GP fine**, OR step into our eastern **Honor Duel Ring** to best our **Chameleon Champion** (toggle Non-Lethal Subdue Mode `[U]` for true honor!) to win your freedom and safe passage!”',
        choices: [
          {
            label: 'Pay the 150 GP trespass fine to Lemullar for instant freedom & passage!',
            tag: '150 GP · Safe Passage',
            tone: 'gold',
            condition: { minGold: 150 },
            effects: [
              { type: 'spend_gold', amount: 150 },
              { type: 'set_flag', key: 'b8_chameleon_freed', value: true },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'log', text: 'Lemullar nods silently as Kanreon accepts 150 GP and grants your band the Rainbow Pass of Safe Passage!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          {
            label: 'Accept the Non-Lethal Honor Duel against the Chameleon Champion!',
            tag: 'Honor Duel · +200 XP!',
            tone: 'magic',
            effects: [{ type: 'b8_chameleon_duel' }],
            nextNodeId: 'duel_prep',
          },
          {
            label: 'Claim our freedom—we bested the Chameleon Champion!',
            tag: 'Victory! +100 GP Gift',
            tone: 'gold',
            condition: { flag: 'b8_champion_beaten' },
            effects: [
              { type: 'set_flag', key: 'b8_chameleon_freed', value: true },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'give_gold', amount: 100 },
              { type: 'log', text: 'Lemullar the Omnerubesk bows deeply, presenting 100 GP in rainbow-ore gems and safe passage to Krevilan River!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'We will consider our choice.' },
        ],
      },
      duel_prep: {
        id: 'duel_prep',
        text: 'Kanreon hands you padded wooden dueling clubs and gestures toward the eastern doorway. “Toggle **Subdue Mode `[U]`** and face our Champion in the eastern Duel Ring! Return here afterward for Lemullar’s blessing.”',
        choices: [{ label: 'Into the eastern Honor Duel Ring!' }],
      },
      freed: {
        id: 'freed',
        text: 'Kanreon bows gracefully. “Go in peace, honored guests of Shade and Hue! Beware the **Western Bridge** over Krevilan River—give the water its due before crossing!”',
        choices: [{ label: 'Farewell, Lemullar and Kanreon.' }],
      },
    },
  },

  b8_western_bridge: {
    id: 'b8_western_bridge',
    name: 'The Western Bridge of Krevilan River (W6)',
    title: 'Ancient Tuman Rune Archway',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b8_west_bridge_crossed' }, nodeId: 'crossed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'An ancient gray stone arch spans the foaming Krevilan River. Chiseled deep into its keystone are archaic Tuman runes:\n\n*“Let no man cross the bridge without first giving to the water that which is its due.”*\n\nBelow the piers, the river eddies with an unnatural, watchful stillness.',
        choices: [
          {
            label: 'Pour fresh water from your waterskins into the river as humble tribute!',
            tag: 'Solve Riddle · Safe Crossing!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b8_west_bridge_crossed', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'WESTERN BRIDGE RIDDLE SOLVED! You pour pure water into Krevilan River—the eddies calm and the stone gate swings open cleanly!', tone: 'gold' },
            ],
            nextNodeId: 'crossed',
          },
          {
            label: 'Toss 10 GP into the river as coin tribute instead…',
            tag: '10 GP · Wait—Is Coin Water’s Due?',
            tone: 'danger',
            condition: { minGold: 10 },
            effects: [
              { type: 'spend_gold', amount: 10 },
              { type: 'set_flag', key: 'b8_west_bridge_crossed', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'spawn_monsters', kind: 'water_weird', count: 2, name: 'Krevilan Water Weird' },
              { type: 'log', text: 'WRONG TRIBUTE! Coins sink uselessly—TWO WATER WEIRDS rear from the foaming river! (Blunt weapons deal full damage!)', tone: 'danger' },
            ],
          },
          {
            label: 'Ignore the superstitious runes and march straight across!',
            tag: 'Ambush: 2 Water Weirds!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b8_west_bridge_crossed', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'spawn_monsters', kind: 'water_weird', count: 2, name: 'Krevilan Water Weird' },
              { type: 'log', text: 'WATER WEIRD AMBUSH!! Two serpentine Water Weirds erupt over the parapet as you stride onto the Western Bridge!', tone: 'danger' },
            ],
          },
        ],
      },
      crossed: {
        id: 'crossed',
        text: 'The ancient stone bridge stands clear and tranquil, leading east into the **Barkel Foothills**.',
        choices: [{ label: 'Cross into Barkel Foothills.' }],
      },
    },
  },

  b8_dunnak_ironhammer: {
    id: 'b8_dunnak_ironhammer',
    name: 'Dunnak Ironhammer',
    title: 'Stealthy Dwarven Armorer (W7)',
    sprite: 'dwarf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b8_dunnak_done' }, nodeId: 'after' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A broad-bearded Dwarf crouches behind a granite boulder chipping glittering 10-GP surface garnets out of the rock! Spotting your band, he grins and hefts a balanced throwing axe. “Ho! **Dunnak Ironhammer**, armorer and prospector! Care for a friendly **weapon-throwing contest**? Wager 20 GP against my pouch of 4 mountain gems—best arm takes the pot!”',
        choices: [
          {
            label: 'Accept Dunnak’s Weapon-Throwing Contest! (20 GP wager vs. 80 GP gems!)',
            tag: '20 GP · STR/DEX Test',
            tone: 'gold',
            condition: { minGold: 20 },
            effects: [{ type: 'b8_dunnak_contest' }],
            nextNodeId: 'after',
          },
          {
            label: 'Ask Dunnak about The Rock just over the ridge.',
            nextNodeId: 'lore',
          },
          { label: 'Happy mining, Dunnak!' },
        ],
      },
      lore: {
        id: 'lore',
        text: '“That great slab ahead? Folks call it **The Rock**—fifty feet wide from north to south, yet barely fifteen feet thick on its narrow ends! Folks say a weeping maiden sits chained at its foot, though no sane dwarf trusts a damsel weeping all alone in monster country!”',
        choices: [{ label: 'Sage dwarven advice!', nextNodeId: 'root' }],
      },
      after: {
        id: 'after',
        text: 'Dunnak wipes his brow and raises a flask. “Good steel and good sport! Follow the eastern cairn pass straight up to **The Rock**—and keep your wits sharp around any weeping maidens!”',
        choices: [{ label: 'Safe mining, Dunnak!' }],
      },
    },
  },

  b8_stiv_jentir: {
    id: 'b8_stiv_jentir',
    name: 'Stiv Jentir',
    title: 'The Mad Hermit of Western Bough',
    sprite: 'fighter',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'A wild-eyed veteran in patched chainmail leaps out waving a crooked stick. “Huzzah! **Stiv Jentir** knows ALL the secrets of **The Rock**, yes he does! Listen close before the vampire comes back!”',
        choices: [
          { label: '“Tell us what you know about The Rock, Stiv.”', nextNodeId: 'rumors' },
          { label: 'Share 1 Ration with poor Stiv so he eats properly.', tag: '1 Ration · Kindness', condition: { minRations: 1 }, effects: [{ type: 'spend_rations', amount: 1 }, { type: 'log', text: 'Stiv gobbles the trail biscuit gratefully and whispers: "Watch for the secret garbage pit behind the Ogre trench north of here!"', tone: 'good' }], nextNodeId: 'tip' },
          { label: 'Step carefully around the mad hermit.' },
        ],
      },
      rumors: {
        id: 'rumors',
        text: 'Stiv cackles and counts on his fingers:\n1. *“The Rock is actually a giant sleeping dragon’s tooth!”*\n2. *“Only the widest, grandest door leads to treasure!”* *(Wait—doesn’t Arkayz’s Poem say the exact opposite?!)*\n3. *“Grab the biggest, sparkliest golden chest you see!”*\n4. *“Tuma’s metal towers are filled with tasty cheese!”*\n\nClearly, poor Stiv’s rumors are **wildly backwards**!',
        choices: [{ label: 'Good to know what NOT to believe!', nextNodeId: 'root' }],
      },
      tip: {
        id: 'tip',
        text: 'For one lucid moment Stiv’s eyes clear: “North of here, four **Ogres** dug a trench camp—hidden behind a **secret wall** in their garbage pit lies a **Potion of Invisibility** and heaps of platinum!”',
        choices: [{ label: 'Thank you, Stiv!' }],
      },
    },
  },

  b8_dwarven_patrol: {
    id: 'b8_dwarven_patrol',
    name: 'Krayzen Dwarven Patrol',
    title: 'Mountain Road Wardens',
    sprite: 'dwarf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b8_dwarf_bounty_paid' }, nodeId: 'after' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Six armored Dwarven scouts rest beside a campfire. “Well met, surface-folk! A band of **Goblin Raiders** has been ambushing prospectors just east of this ridge. Clear them out and we’ll gladly pay **120 GP bounty** plus fresh torches!”',
        choices: [
          {
            label: 'Claim the 120 GP Goblin Raider bounty & 3 Torches!',
            tag: '+120 GP · +3 Torches',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b8_dwarf_bounty_paid', value: true },
              { type: 'give_gold', amount: 120 },
              { type: 'give_torches', amount: 3 },
              { type: 'log', text: 'KRAYZEN DWARVEN PATROL: Paid 120 GP road bounty and gifted 3 fresh pitch Torches!', tone: 'gold' },
            ],
            nextNodeId: 'after',
          },
          { label: 'We’ll keep our axes ready.' },
        ],
      },
      after: {
        id: 'after',
        text: '“Watch yourselves east of here—a shimmering **metal city** materialized out of thin air on the Tuma Plain last fortnight, guarded by crystal-winged statues!”',
        choices: [{ label: 'We’ll be careful!' }],
      },
    },
  },

  b8_winged_warriors: {
    id: 'b8_winged_warriors',
    name: 'Winged Warrior Sentinel (N4)',
    title: 'Faceted Crystal Guardian of Tuma',
    sprite: 'winged_warrior',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b8_winged_passed' }, nodeId: 'passed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A radiant, faceted-crystal living statue with razor-sharp silver wings descends before the gateway to Tuma! Its crystalline voice rings like struck glass:\n\n**“HALT, MORTALS! SPEAK NOW THE SECRET OF THE ROCK, OR TURN BACK FROM TUMA’S GATES!”**',
        choices: [
          {
            label: 'Recite Arkayz’s Wisdom: “All that glitters is not gold—we seek Tuma’s hidden secret for Councilor Arkayz!”',
            tag: 'Wisdom · Safe Passage!',
            tone: 'magic',
            condition: { flag: 'b8_poem_heard' },
            effects: [
              { type: 'set_flag', key: 'b8_winged_passed', value: true },
              { type: 'log', text: 'The Winged Warrior folds its razor silver wings in salute: "Councilor Arkayz’s words ring true! Pass into Tuma—and beware the fear-born Horde within!"', tone: 'magic' },
            ],
            nextNodeId: 'passed',
          },
          {
            label: 'Draw steel and challenge the crystal Winged Warriors!',
            tag: 'Combat (2 Winged Warriors)',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b8_winged_passed', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_monsters', kind: 'winged_warrior', count: 2, name: 'Winged Warrior of Tuma' },
              { type: 'log', text: 'WINGED WARRIORS ATTACK!! Razor-sharp silver wings slice through the air!', tone: 'danger' },
            ],
          },
          { label: 'Step back and reconsider.' },
        ],
      },
      passed: {
        id: 'passed',
        text: '“Pass in peace into the silent metal avenues of Tuma. Remember: **fear alone feeds the Ghostly Horde**—blind your eyes to terror, and courage shall prevail!”',
        choices: [{ label: 'South into the Metal City of Tuma!' }],
      },
    },
  },

  b8_ghostly_horde: {
    id: 'b8_ghostly_horde',
    name: 'The Ghostly Horde of Tuma (N5)',
    title: 'Fear-Born Phantom Cavalry',
    sprite: 'ghostly_horseman',
    attitude: 'Hostile',
    entryRules: [{ condition: { flag: 'b8_horde_resolved' }, nodeId: 'resolved' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Tall, doorless silver-metal towers loom over the deserted avenue as a thundering squad of **Ghostly Horsemen** wielding glowing green curved sabers charges straight at you! Yet their hooves make NO sound—they are born of Tuma’s lingering **terror**!',
        choices: [
          {
            label: 'Bind BLINDFOLDS over your eyes and march forward unafraid! (Classic OSR Solution!)',
            tag: 'Clever Solution! +250 XP!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b8_horde_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'heal_party', amount: 4 },
              { type: 'log', text: 'BLINDFOLD TRIUMPH!! The Ghostly Horde pulls up and cheers: "No blood for Tuma’s Lost! Cleverness and courage can save Tuma’s Lost!" (+4 HP rallied vigor!)', tone: 'gold' },
            ],
            nextNodeId: 'resolved',
          },
          {
            label: 'Invoke Clerical Courage / Remove Fear to banish the phantom dread!',
            tag: 'Cleric · Banish Illusion!',
            tone: 'magic',
            condition: { hasClass: 'cleric' },
            effects: [
              { type: 'set_flag', key: 'b8_horde_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'DIVINE COURAGE!! Your Cleric’s prayer shatters the fear-haze—the Ghostly Horsemen salute with green blades and fade into starlight!', tone: 'magic' },
            ],
            nextNodeId: 'resolved',
          },
          {
            label: 'Draw steel and fight the Ghostly Horsemen head-on!',
            tag: 'Combat (2 Ghostly Horsemen)',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b8_horde_resolved', value: true },
              { type: 'mark_prop_used' },
              { type: 'spawn_monsters', kind: 'ghostly_horseman', count: 2, name: 'Ghostly Horseman of Tuma' },
              { type: 'log', text: 'THE GHOSTLY HORDE STRIKES!! Glowing green curved swords flash down the metal avenue!', tone: 'danger' },
            ],
          },
        ],
      },
      resolved: {
        id: 'resolved',
        text: 'The silent metal avenue of Tuma stands tranquil in the sun. Echoing cheers linger on the wind: *“Cleverness and courage can save Tuma’s Lost!”* Continue south past the abandoned peasant hut to **The Rock**!',
        choices: [{ label: 'Onward to The Rock!' }],
      },
    },
  },

  b8_rahg_el_mahr: {
    id: 'b8_rahg_el_mahr',
    name: 'Rahg El-Mahr',
    title: '“The Enlightened One” (Barrens Prophet, S1)',
    sprite: 'cleric',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'A sun-baked desert hermit leaps atop a sandstone dune waving his staff wildly at the northern ridge! **“REPENT!! LEVIATHAN IS COME!! A GREAT WOODEN BEAST CRAWLING ACROSS THE DRY SANDS, AND TWOSCORE TINY MINIONS HAS HE!!”**',
        choices: [
          { label: '“Uh… a wooden beast crawling on sand with 40 little minions?”', nextNodeId: 'explain' },
          { label: '“Have you seen any water or treasure nearby?”', nextNodeId: 'spring' },
          { label: 'Leave the prophet to his visions.' },
        ],
      },
      explain: {
        id: 'explain',
        text: '“YES!! Just north through the canyon! A monstrous belly of planks rolling over logs, singing sea shanties in the middle of the desert! Surely the end of days is nigh!” *(Sounds suspiciously like Gnomes…)*',
        choices: [{ label: 'We’ll go inspect “Leviathan” to the north!' }],
      },
      spring: {
        id: 'spring',
        text: '“DO NOT drink from the white-rimmed spring just south of here—it is cursed alkali poison! Though the wind uncovered a sturdy **iron chest** right beside it!”',
        choices: [{ label: 'Thanks for the tip, Enlightened One!' }],
      },
    },
  },

  b8_motherlode_rover: {
    id: 'b8_motherlode_rover',
    name: 'Capt. Robern “Stubborn Rob” Sternslate',
    title: 'Master of The Motherlode Rover (S2)',
    sprite: 'gnome',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b8_rover_helped' }, nodeId: 'after' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Forty cheerful Gnomes in striped sailor caps are rolling a full-sized flat-bottomed wooden ship across the dry desert on greased pine logs! At the bow stands **Captain Robern “Stubborn Rob” Sternslate** peering through a brass spyglass. “Ahoy, landlubbers! Welcome aboard **The Motherlode Rover**! We’re bound for the great ocean—just as soon as we find it! Know which way the sea lies?”',
        choices: [
          {
            label: 'Chart them true bearings southeast toward Specularum Bay & the Southern Sea!',
            tag: '+150 GP · +4 Rations!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b8_rover_helped', value: true },
              { type: 'give_gold', amount: 150 },
              { type: 'give_rations', amount: 4 },
              { type: 'log', text: 'STUBBORN ROB: "Bless your compasses! Take 150 GP and 4 barrels of ship’s rations—and remember: any display of MAGIC scatters the Singing Skulls goblins east of here!"', tone: 'gold' },
            ],
            nextNodeId: 'after',
          },
          {
            label: 'Ask about the desert dangers ahead.',
            nextNodeId: 'tips',
          },
          { label: 'Fair winds and dry sands, Captain!' },
        ],
      },
      tips: {
        id: 'tips',
        text: '“Three warnings from a seasoned desert sailor: **Sand Spiders** burrow south of here, the **Granite Rock Men** east of the river love shiny gems more than gold, and the **Singing Skulls Goblins** to the northeast flee screaming at the tiniest display of **magic**! Also—our scouts hid a **Cave of Sanctuary** behind a secret wall in the southeast canyon!”',
        choices: [{ label: 'Invaluable intel, Captain!', nextNodeId: 'root' }],
      },
      after: {
        id: 'after',
        text: '“Heave ho, lads! Roll those logs southeast to Specularum Bay!!” Captain Sternslate tips his tricorn hat to your band.',
        choices: [{ label: 'Godspeed, Motherlode Rover!' }],
      },
    },
  },

  b8_southern_bridge: {
    id: 'b8_southern_bridge',
    name: 'The Southern Bridge of Krevilan River (S4)',
    title: 'Ancient Tuman Rune Archway',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b8_south_bridge_crossed' }, nodeId: 'crossed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'An identical ancient gray-stone arch spans the southern bend of Krevilan River, bearing the exact same Tuman runes:\n\n*“Let no man cross the bridge without first giving to the water that which is its due.”*\n\nYou peer down nervously at the sun-warmed eddies below…',
        choices: [
          {
            label: 'Pour water carefully into the river before crossing.',
            tag: 'Cautious Crossing',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b8_south_bridge_crossed', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'SOUTHERN BRIDGE: You pour water dutifully and cross safely—though curiously, the riverbed looks completely empty of guardians!', tone: 'good' },
            ],
            nextNodeId: 'crossed',
          },
          {
            label: 'March straight across with weapons drawn!',
            tag: 'Bold Crossing',
            tone: 'normal',
            effects: [
              { type: 'set_flag', key: 'b8_south_bridge_crossed', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'CLASSIC FAKEOUT! Nothing rises from the water—this bridge’s Water Weirds were destroyed centuries ago!', tone: 'gold' },
            ],
            nextNodeId: 'crossed',
          },
        ],
      },
      crossed: {
        id: 'crossed',
        text: 'The Southern Bridge is completely safe and quiet, leading east into **Rock Men Canyon**.',
        choices: [{ label: 'Continue east.' }],
      },
    },
  },

  b8_rock_men_toll: {
    id: 'b8_rock_men_toll',
    name: 'Krag & The Granite Rock Men (S5)',
    title: 'Seven-Foot Living Granite Spires',
    sprite: 'rock_man',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b8_rock_men_resolved' }, nodeId: 'resolved' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Five seven-foot spires of living granite detach themselves from the canyon cliff! Their leader **Krag** speaks with a voice like grinding millstones: **“TOLL OF THE PASS! PAY 500 GOLD PIECES—OR GIVE KRAG SHINY JEWELS (HELGA’S TIARA OR 120 GP IN GEMS)—OR BE CRUSHED!”** *(Note: Rock Men are completely IMMUNE to fire & oil, and crumble into Heart-Shaped Rubies if slain!)*',
        choices: [
          {
            label: 'Offer Helgarth’s Golden Harpy Tiara as jewel-tribute (Instant Safe Passage!)',
            tag: 'Trade Tiara · Safe Passage!',
            tone: 'gold',
            condition: { hasItem: 'b8_helgarth_tiara' },
            effects: [
              { type: 'consume_item', itemId: 'b8_helgarth_tiara' },
              { type: 'set_flag', key: 'b8_rock_men_resolved', value: true },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'log', text: 'KRAG GRINS STONILY: "SHINY CROWN PLEASES ROCK MEN! PASS IN PEACE!"', tone: 'gold' },
            ],
            nextNodeId: 'resolved',
          },
          {
            label: 'Offer three sparkling gems (120 GP gem-value) instead of the 500 GP toll!',
            tag: '120 GP Gem Toll · Smart!',
            tone: 'gold',
            condition: { minGold: 120 },
            effects: [
              { type: 'spend_gold', amount: 120 },
              { type: 'set_flag', key: 'b8_rock_men_resolved', value: true },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'log', text: 'KRAG SNIFFS THE GEMS HAPPILY: "PRETTIER THAN DULL GOLD! ROCK MEN LET YOU PASS!"', tone: 'gold' },
            ],
            nextNodeId: 'resolved',
          },
          {
            label: 'Pay the full 500 GP gold toll.',
            tag: '500 GP',
            tone: 'normal',
            condition: { minGold: 500 },
            effects: [
              { type: 'spend_gold', amount: 500 },
              { type: 'set_flag', key: 'b8_rock_men_resolved', value: true },
              { type: 'truce_faction', faction: 'humanoid' },
              { type: 'log', text: 'Krag pockets 500 GP and steps aside with his granite kin.', tone: 'good' },
            ],
            nextNodeId: 'resolved',
          },
          {
            label: 'Refuse the toll and battle Krag’s Granite Rock Men! (Drop Heart-Shaped Rubies!)',
            tag: 'Combat (2 Granite Rock Men)',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b8_rock_men_resolved', value: true },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_monsters', kind: 'rock_man', count: 2, name: 'Granite Rock Man' },
              { type: 'log', text: 'KRAG ROARS!! Two seven-foot Granite Rock Men thunder forward (Fire Immune)!', tone: 'danger' },
            ],
          },
        ],
      },
      resolved: {
        id: 'resolved',
        text: 'Krag waves a massive granite arm respectfully. “Pass safely to the great monolith, small soft friends!”',
        choices: [{ label: 'Thank you, Krag.' }],
      },
    },
  },

  b8_singing_skulls: {
    id: 'b8_singing_skulls',
    name: 'The Singing Skulls Warband (S6)',
    title: '24 Superstitious Bone-Whistling Goblins',
    sprite: 'goblin',
    attitude: 'Hostile',
    entryRules: [{ condition: { flag: 'b8_skulls_scattered' }, nodeId: 'scattered' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Two dozen painted primitive goblins leap onto the canyon ledges whirling drilled-bone whistles that wail like ghosts! Their shaman shrieks: **“GIVE US DWARVES TO EAT—OR GIVE FIVE STUFFS (30 GP)—OR SINGING SKULLS SWARM YOU!”**',
        choices: [
          {
            label: 'Unleash a dazzling flash of MAGIC (Arcane or Divine Light/Sparks)!',
            tag: 'Instant Rout! +180 XP!',
            tone: 'magic',
            effects: [{ type: 'b8_magic_scare_goblins' }],
            nextNodeId: 'scattered',
          },
          {
            label: 'Toss them “five stuffs” (30 GP of trinkets) to buy peace.',
            tag: '30 GP · Peace',
            tone: 'gold',
            condition: { minGold: 30 },
            effects: [
              { type: 'spend_gold', amount: 30 },
              { type: 'set_flag', key: 'b8_skulls_scattered', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'The Singing Skulls snatch the trinkets joyfully and scramble back up the cliffs!', tone: 'good' },
            ],
            nextNodeId: 'scattered',
          },
          {
            label: 'Stand your ground and fight the Singing Skulls ambush!',
            tag: 'Combat (4 Goblins)',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b8_skulls_scattered', value: true },
              { type: 'mark_prop_used' },
              { type: 'spawn_monsters', kind: 'goblin', count: 4, name: 'Singing Skulls Goblin' },
              { type: 'log', text: 'Bone whistles scream as Singing Skulls Goblins drop from the rim!', tone: 'danger' },
            ],
          },
        ],
      },
      scattered: {
        id: 'scattered',
        text: 'Only dropped bone whistles remain scattered across the sand. Their guarded chest to the east is yours for the taking!',
        choices: [{ label: 'Claim the canyon chest!' }],
      },
    },
  },

  b8_crone_disguised: {
    id: 'b8_crone_disguised',
    name: 'Chained Maiden at The Rock (R1)',
    title: 'Weeping Prisoner in Tattered Royal Silk',
    sprite: 'cleric',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'At the foot of the colossal monolith sits a weeping young woman in a tattered purple-and-yellow gown and tarnished silver tiara, seemingly chained to the cliff! “**FLEE!!**” she sobs wildly. “Run before the monster of The Rock devours you as it captured me—wait, come closer and cut my bonds!” *(Yet her eyes glint with wicked malice, and the air smells faintly of ozone and sorcery…)*',
        choices: [
          {
            label: 'Step closer to inspect her chains—or call out her wicked illusion!',
            tag: 'BOSS: Crone of Chaos & Daggers of Sorcery!',
            tone: 'danger',
            effects: [{ type: 'b8_crone_reveal' }],
          },
          { label: 'Keep your distance and check the narrow crack north of here first.' },
        ],
      },
    },
  },

  b8_rock_entrance: {
    id: 'b8_rock_entrance',
    name: 'The Monolith Faces of The Rock (R1)',
    title: '50’ Wide North/South vs. 15’ Narrow East/West',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b8_rock_entered' }, nodeId: 'entered' }],
    nodes: {
      root: {
        id: 'root',
        text: 'You stand before **THE ROCK**—a sheer rectangular slab of seamless stone soaring into the sky! Its **North and South faces are 50 feet wide and imposing**, while its **East and West faces are only 15 feet narrow**. Remember the Sword of The Rock’s inscription:\n\n*“Broad and wide the path to nowhere; thin and narrow the way to true riches. Unravel the riddle the riches to win.”*',
        choices: [
          {
            label: 'Reach boldly into the 15’ NARROW East/West Face of The Rock!',
            tag: 'Solve Riddle · Enter The Hall!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b8_rock_entered', value: true },
              { type: 'set_flag', key: 'b8_ward_broken', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'ILLUSIONARY STONE!! Your hand passes straight through the 15’ NARROW face into the sunlit extradimensional HALL OF THE ROCK—shattering the ancient ward against Tuma!', tone: 'gold' },
            ],
            nextNodeId: 'entered',
          },
          {
            label: 'Push and hammer against the 50’ BROAD North/South Face…',
            tag: 'Solid Granite',
            tone: 'normal',
            effects: [
              { type: 'log', text: 'CLANK! The broad 50-foot face is completely solid, immovable granite—"Broad and wide the path to nowhere!" Try the narrow face!', tone: 'warn' },
            ],
          },
          { label: 'Read the Sword’s inscription again first.' },
        ],
      },
      entered: {
        id: 'entered',
        text: 'The shimmering illusionary opening stands wide—beyond lies the dazzling sunlit marble expanse of **The Hall of The Rock (HUBRELIS TUMASSEN)**, guarded by the **Four Living King Statues** and **The Seven Chests of Tuma**!',
        choices: [{ label: 'Step into The Hall of The Rock!' }],
      },
    },
  },

  b8_seven_chests: {
    id: 'b8_seven_chests',
    name: 'The Seven Chests of Tuma (Ending B)',
    title: 'The Final Test of The Hall of The Rock',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    entryRules: [
      { condition: { flag: 'b8_secret_won' }, nodeId: 'won' },
      { condition: { flag: 'b8_hall_sealed' }, nodeId: 'sealed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Seven chests stand in a gleaming row upon the sunlit marble dais—arranged from plainest to most extravagant! A seductive whisper coils through your mind, urging you to seize the blindingly jeweled **Chest #7**!\n\nRemember **Lirdrium Arkayz’s Poem**:\n*“Simple treasures won’t grow old, and all that glitters is not gold.”*\n\nWhich chest do you open?',
        choices: [
          {
            label: 'Chest #1 — The Plain, Unassuming Wooden Chest (Unlocked, weathered oak)',
            tag: 'Choose Chest #1',
            tone: 'normal',
            effects: [{ type: 'b8_open_seven_chests', chestIndex: 1 }],
            nextNodeId: 'won',
          },
          {
            label: 'Chest #2 — Iron-Banded Oak Chest with Brass Studs',
            tag: 'Choose Chest #2',
            tone: 'normal',
            effects: [{ type: 'b8_open_seven_chests', chestIndex: 2 }],
            nextNodeId: 'sealed',
          },
          {
            label: 'Chest #4 — Silver-Filigreed Ivory Coffer',
            tag: 'Choose Chest #4',
            tone: 'gold',
            effects: [{ type: 'b8_open_seven_chests', chestIndex: 4 }],
            nextNodeId: 'sealed',
          },
          {
            label: 'Chest #7 — Dazzling Diamond-and-Gold Imperial Strongbox (Whispers: “Take me!”)',
            tag: 'Temptation! Chest #7',
            tone: 'gold',
            effects: [{ type: 'b8_open_seven_chests', chestIndex: 7 }],
            nextNodeId: 'sealed',
          },
          { label: 'Pause and re-read Arkayz’s Poem before choosing!' },
        ],
      },
      won: {
        id: 'won',
        text: 'The plain wooden lid swings smoothly open, revealing a dazzling inner hoard—100 pp, 1,500 gp, gold wristbands, **Rope of Climbing**, **Tuma Dagger +1**, **Ring of Protection +1**, and **Lirdrium Arkayz’s T-Shaped Red-Stone Talisman**!\n\nThe Talisman rings aloud with **The Secret of The Rock**:\n*“Judge not by what is seen, but by what is truly there… Glitter does not make a golden prize; hidden in the heart the answer lies.”*\n\nReturn to **Jenlar Temlin** at Arkayz’s Manor (or Hakeem in Oakhaven) to claim your grand reward!',
        choices: [
          {
            label: 'Ride back in triumph to Arkayz’s Manor (Floor 1)!',
            tag: 'Teleport to Manor',
            tone: 'gold',
            effects: [{ type: 'teleport_party', targetDepth: 1, targetX: 5, targetY: 7 }],
          },
          { label: 'Admire the Hall of The Rock a moment longer.' },
        ],
      },
      sealed: {
        id: 'sealed',
        text: 'A thunderous voice shook the marble pillars: *“FOOLISH, GREEDY CREATURES! BEGONE!”* — hurling your band outside The Rock and sealing the Hall! Yet your footsteps inside STILL broke the ward against Tuma; return to **Jenlar Temlin** at Arkayz’s Manor!',
        choices: [{ label: 'Return to Jenlar Temlin.' }],
      },
    },
  },

  // =========================================================================
  // MODULE B9: CASTLE CALDWELL AND BEYOND (1985) — ALL 20 NPCS & RIDDLES
  // =========================================================================

  b9_clifton_caldwell: {
    id: 'b9_clifton_caldwell',
    name: 'Clifton Caldwell',
    title: 'Merchant Lord of Castle Caldwell (B9)',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'ironford_keep',
    buildingId: 'tavern',
    questIds: ['quest_b9_clear_castle', 'quest_b9_dungeons_terror'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b9_dungeons_terror', status: 'completed' } }, nodeId: 'claim_terror' },
      { condition: { questStatus: { questId: 'quest_b9_clear_castle', status: 'completed' } }, nodeId: 'claim_clear' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A richly dressed, thoroughly exasperated merchant paces Ironford Keep’s courtyard waving a castle deed. “I am **Clifton Caldwell**! I paid a small fortune for a stone castle east of town—my lifelong dream!—only to walk in and find it crawling with goblins, wolves, and bandits! Clear **Castle Caldwell** (Floor 1) for **400 GP** plus all loot you find!”',
        choices: [
          {
            label: 'Press Clifton hard—bargain him up to 250 GP per hero (+400 GP bonus on turn-in!)',
            tag: 'CHA 12+ · +400 GP Bonus!',
            tone: 'gold',
            condition: { minLeaderCha: 12, notFlag: 'b9_clifton_haggled', questStatus: { questId: 'quest_b9_clear_castle', status: 'available' } },
            effects: [
              { type: 'set_flag', key: 'b9_clifton_haggled', value: true },
              { type: 'accept_quest', questId: 'quest_b9_clear_castle' },
              { type: 'log', text: 'Clifton Caldwell groans: "Robbery! Very well—250 GP apiece (+400 GP bonus) once my castle is spotless!"', tone: 'gold' },
            ],
            nextNodeId: 'accepted',
          },
          {
            label: 'Accept Quest #1: The Clearing of Castle Caldwell (Floor 1)',
            tag: '400 GP · 300 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b9_clear_castle', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b9_clear_castle' }],
            nextNodeId: 'accepted',
          },
          {
            label: 'Accept Quest #2: Dungeons of Terror — Room 21 Trapdoor (Floor 2)',
            tag: '450 GP · 350 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b9_dungeons_terror', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b9_dungeons_terror' }],
            nextNodeId: 'terror_brief',
          },
          { label: 'We’ll march east to Castle Caldwell soon.' },
        ],
      },
      accepted: {
        id: 'accepted',
        text: '“Splendid! Head east to **Castle Caldwell & Beyond** on the World Map. Remember: the castle has tall arrow-slit windows, a speaking Shepherd Statue in Room 7, and a strange Wizard-Locked utility room (Room 21) I hired an Enchanter to unlock for you!”',
        choices: [{ label: 'We’ll clear your castle, Clifton!', nextNodeId: 'root' }],
      },
      terror_brief: {
        id: 'terror_brief',
        text: '“My hired Enchanter finally broke the Wizard Lock on Room 21, revealing a pitch-dark floor trapdoor—and then she refused to set foot inside! Descend through Room 21 into the **Dungeons of Terror** (Floor 2) and clear whatever lurks beneath my keep!”',
        choices: [{ label: 'Into the Dungeons of Terror!', nextNodeId: 'root' }],
      },
      claim_clear: {
        id: 'claim_clear',
        text: 'Clifton beams with relief! “The Bandits and monsters are routed from my ground floor! Here is your fee—and now please ask about that dreadful trapdoor beneath **Room 21**!”',
        choices: [
          {
            label: 'Claim Quest #1 Reward (+400 GP Bargained Bonus!)',
            tag: '800 GP · Potion',
            tone: 'gold',
            condition: { flag: 'b9_clifton_haggled' },
            effects: [
              { type: 'give_gold', amount: 400 },
              { type: 'claim_quest', questId: 'quest_b9_clear_castle' },
            ],
            nextNodeId: 'root',
          },
          {
            label: 'Claim Quest #1 Reward: The Clearing of Castle Caldwell!',
            tag: '400 GP · Potion',
            tone: 'gold',
            condition: { notFlag: 'b9_clifton_haggled' },
            effects: [{ type: 'claim_quest', questId: 'quest_b9_clear_castle' }],
            nextNodeId: 'root',
          },
        ],
      },
      claim_terror: {
        id: 'claim_terror',
        text: '“‘Oh, what a goose I am’?! Ha!! Leave it to an eccentric wizard to seal my basement with a nursery pun! Take your gold—Castle Caldwell is finally safe to furnish!”',
        choices: [
          {
            label: 'Claim Quest #2 Reward: Dungeons of Terror!',
            tag: '450 GP · 350 XP',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b9_dungeons_terror' }],
            nextNodeId: 'root',
          },
        ],
      },
    },
  },

  b9_gerard_messenger: {
    id: 'b9_gerard_messenger',
    name: 'Gerard & Royal Herald',
    title: 'Crown Dispatches (B9 Adventures 3–5)',
    sprite: 'halfling',
    attitude: 'Friendly',
    townId: 'ironford_keep',
    buildingId: 'watch',
    fallbackBuildingId: 'tavern',
    questIds: ['quest_b9_princess_sylvia', 'quest_b9_great_escape', 'quest_b9_elwyn_sanctuary'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b9_elwyn_sanctuary', status: 'completed' } }, nodeId: 'claim_elwyn' },
      { condition: { questStatus: { questId: 'quest_b9_great_escape', status: 'completed' } }, nodeId: 'claim_escape' },
      { condition: { questStatus: { questId: 'quest_b9_princess_sylvia', status: 'completed' } }, nodeId: 'claim_sylvia' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A breathless fourteen-year-old forest hunter named **Gerard** stands beside a Royal Herald holding three wax-sealed Crown Warrants! “Adventurers! The Kingdom needs stout heroes on three urgent fronts—accessible straight from the **Castle Caldwell Road Signpost** (Floor 1):”',
        choices: [
          {
            label: 'Accept Quest #3: The Abduction of Princess Sylvia (Floor 3)',
            tag: '800+ GP · 450 XP',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b9_princess_sylvia', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b9_princess_sylvia' }],
            nextNodeId: 'sylvia_brief',
          },
          {
            label: 'Accept Quest #4: The Great Escape — Enemy Outpost (Floor 4)',
            tag: '700 GP · Shield +1',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b9_great_escape', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b9_great_escape' }],
            nextNodeId: 'escape_brief',
          },
          {
            label: 'Accept Quest #5: The Sanctuary of Elwyn the Ardent (Floor 5)',
            tag: '1,500 GP · Royal Star',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b9_elwyn_sanctuary', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b9_elwyn_sanctuary' }],
            nextNodeId: 'elwyn_brief',
          },
          { label: 'We’ll report back as soon as we’re provisioned.' },
        ],
      },
      sylvia_brief: {
        id: 'sylvia_brief',
        text: 'Gerard points east: “I followed the goblins and scaly lizard-men straight to **Oliver of Hom’s** hill fortress! Rescue **Princess Sylvia** before Saturday’s royal wedding—and the King pays **+500 GP EXTRA** if you capture **Oliver of Hom ALIVE** (use Subdue Mode `[U]`)!”',
        choices: [{ label: 'We’ll save Princess Sylvia!', nextNodeId: 'root' }],
      },
      escape_brief: {
        id: 'escape_brief',
        text: 'The Herald whispers grimly: “Our scouts behind enemy lines were captured and thrown in an **Enemy Outpost** guarded by a dim-witted Gnoll Jailer. Break out of the cell, raid their Armory & Wine-Rack Treasury, defeat their Commander, and escape across the East Porch!”',
        choices: [{ label: 'Count on us!', nextNodeId: 'root' }],
      },
      elwyn_brief: {
        id: 'elwyn_brief',
        text: '“Five years ago, renegade cleric **Elwyn** vanished along with the clapperless **Sacred Platinum Bell of Namyats**—ending the Church’s annual healing miracles! A black iron fortress shaped like a dragon’s jaws has risen in the wilds. Recover the Sacred Bell and bring Elwyn to justice!”',
        choices: [{ label: 'We will recover the Bell of Namyats!', nextNodeId: 'root' }],
      },
      claim_sylvia: {
        id: 'claim_sylvia',
        text: 'Trumpets sound across Ironford Keep! “Princess Sylvia is home safe in time to wed Prince Frederick! The King sends his royal purse!”',
        choices: [
          {
            label: 'Claim Reward + +500 GP BONUS (Captured Oliver of Hom Alive!)',
            tag: '1,300 GP · 450 XP!',
            tone: 'gold',
            condition: { flag: 'b9_oliver_captured' },
            effects: [
              { type: 'give_gold', amount: 500 },
              { type: 'claim_quest', questId: 'quest_b9_princess_sylvia' },
              { type: 'log', text: 'KING’S CAPTURE BONUS: +500 GP extra for delivering Oliver of Hom in chains!', tone: 'gold' },
            ],
            nextNodeId: 'root',
          },
          {
            label: 'Claim Reward: The Abduction of Princess Sylvia!',
            tag: '800 GP · 450 XP',
            tone: 'gold',
            condition: { notFlag: 'b9_oliver_captured' },
            effects: [{ type: 'claim_quest', questId: 'quest_b9_princess_sylvia' }],
            nextNodeId: 'root',
          },
        ],
      },
      claim_escape: {
        id: 'claim_escape',
        text: '“You outwitted the Gnoll Jailer, defeated the Enemy Commander, and escaped their fortress intact! Take the Crown’s bounty and this enchanted heater shield!”',
        choices: [
          {
            label: 'Claim Reward: The Great Escape!',
            tag: '700 GP · Shield +1',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b9_great_escape' }],
            nextNodeId: 'root',
          },
        ],
      },
      claim_elwyn: {
        id: 'claim_elwyn',
        text: 'The clapperless **Sacred Platinum Bell of Namyats** chimes with pure celestial light across the square! “Elwyn the Ardent is vanquished and the miracles of the Holy Sanctuary are restored! Accept the King’s grand reward and the **Royal Star of the Holy Sanctuary**!”',
        choices: [
          {
            label: 'Claim Grand Reward: The Sanctuary of Elwyn the Ardent!',
            tag: '1,500 GP · Royal Star +2!',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b9_elwyn_sanctuary' }],
            nextNodeId: 'root',
          },
        ],
      },
    },
  },

  b9_caldwell_acolyte: {
    id: 'b9_caldwell_acolyte',
    name: 'Kneeling Chaotic Acolyte (Rm 11)',
    title: 'Armored Cleric at the Chapel Altar',
    sprite: 'cleric',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b9_acolyte_spared' }, nodeId: 'spared' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A plate-armored woman carrying a steel mace kneels quietly before the chapel altar. Seeing your armed company, she lowers her mace hastily. “Peace, travelers! I mean you no harm—shall I lead you in quiet prayer, or let me depart Castle Caldwell cleanly with my life?”',
        choices: [
          {
            label: 'Allow her to leave Castle Caldwell peacefully (Accept 1 Healing Potion from her cabinet!)',
            tag: 'Peaceful · +Potion of Healing',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b9_acolyte_spared', value: true },
              { type: 'give_item', itemId: 'potion_heal' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'The Acolyte sighs with relief, hands over a Potion of Healing from beneath the altar, and hastens out of Castle Caldwell!', tone: 'good' },
            ],
            nextNodeId: 'spared',
          },
          {
            label: 'Challenge the Chaotic Acolyte to combat!',
            tag: 'Combat',
            tone: 'danger',
            effects: [
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_monsters', kind: 'cultist_gray', count: 1, name: 'Chaotic Acolyte (Plate & Mace)' },
            ],
          },
        ],
      },
      spared: {
        id: 'spared',
        text: 'The chapel is now peaceful and cleared for Clifton Caldwell.',
        choices: [{ label: 'Continue clearing the castle.' }],
      },
    },
  },

  b9_caldwell_traders: {
    id: 'b9_caldwell_traders',
    name: 'Three Traveling Traders (Rooms 3–5)',
    title: 'Temporary Squatters in the Inner Bedrooms',
    sprite: 'fighter',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b9_traders_departed' }, nodeId: 'departed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Three armed human traders—one clutching a gleaming **Battle Axe +1**—spring up from their pallets, then quickly hold up open palms! “Easy there! We’re just merchants sheltering here off the road! Let us pack up and leave Castle Caldwell in peace, and we’ll tell you EVERY danger in this keep—plus leave our spare gems behind!”',
        choices: [
          {
            label: 'Accept their parley! Let them leave safely in exchange for Castle Caldwell intel & 110 GP gems.',
            tag: 'Peaceful · Full Intel + 110 GP',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b9_traders_departed', value: true },
              { type: 'give_gold', amount: 110 },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'TRADERS’ INTEL: "Two hungry Wolves prowl the central Courtyard (Rm 31)! Three Bandits & a mule hoard jewels in Rm 15, Stirges nest in Rm 10, a Spitting Cobra hides in Rm 24, and Rm 25’s kitchen chest is POISON-GAS TRAPPED!" (+110 GP)', tone: 'gold' },
            ],
            nextNodeId: 'departed',
          },
          {
            label: 'Refuse parley and attack the Traders!',
            tag: 'Combat (3 Traders)',
            tone: 'danger',
            effects: [
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_monsters', kind: 'bandit', count: 3, name: 'Castle Trader' },
              { type: 'log', text: 'The Traders pound the walls to rally together and draw their blades!', tone: 'danger' },
            ],
          },
        ],
      },
      departed: {
        id: 'departed',
        text: 'The three traders have packed their bedrolls and vacated the inner bedrooms cleanly.',
        choices: [{ label: 'Good deal.' }],
      },
    },
  },

  b9_shepherd_statue: {
    id: 'b9_shepherd_statue',
    name: 'The Speaking Shepherd Statue (Room 7)',
    title: 'Enchanted Stone Oracle of Castle Caldwell',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'As your band enters Room 7, the stone Shepherd Statue turns its head smoothly and speaks in a warm chime: **“Greetings. May I help you? I may answer three truthful questions about Castle Caldwell.”**',
        choices: [
          { label: 'Question 1: “What lies behind the Wizard-Locked door of Room 21?”', nextNodeId: 'q_21' },
          { label: 'Question 2: “Where are the deadliest traps and monsters hiding?”', nextNodeId: 'q_dangers' },
          { label: 'Question 3: “Where is hidden treasure concealed in the castle?”', nextNodeId: 'q_loot' },
          { label: 'Thank the Shepherd Statue and step back.' },
        ],
      },
      q_21: {
        id: 'q_21',
        text: '“Much danger, strange magic, and great treasure lie beneath Room 21—including a **one-way trapdoor**, a shifting **Tomb of Ten Sarcophagi**, and an escape tunnel opened only by a clever pun!”',
        choices: [{ label: 'Ask another question.', nextNodeId: 'root' }],
      },
      q_dangers: {
        id: 'q_dangers',
        text: '“Two starving **Wolves** prowl the central Courtyard (Room 31); a **Giant Shrew** stalks Room 22; a **Spitting Cobra** coils in Room 24; **Stirges** nest in Room 10; and the leather chest in Room 25’s kitchen releases deadly **poison gas**!”',
        choices: [{ label: 'Ask another question.', nextNodeId: 'root' }],
      },
      q_loot: {
        id: 'q_loot',
        text: '“Search beneath the dining tables in Room 1 for a forgotten sack of gems; inspect the Stirges’ high ledge in Room 10; and disarm the Bandits in Room 15—though beware their leader’s **Cursed Shortsword -1**!”',
        choices: [{ label: 'Thank you, wise Shepherd!' }],
      },
    },
  },

  b9_doppelganger_guide: {
    id: 'b9_doppelganger_guide',
    name: 'Friendly “Fellow Delver” (Room 1)',
    title: 'Suspiciously Familiar Dungeon Stranger',
    sprite: 'thief',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'Just as the ceiling trapdoor slams shut and VANISHES above you, a grinning adventurer dressed identically to your wizard steps out from the shadows! “Oh, don’t worry about that old trapdoor! There’s an exit at the end of this corridor—say, step aside with me alone a moment, I know a secret 500 GP stash in the west wall!”',
        choices: [
          {
            label: '“You’re a DOPPELGANGER!! Reveal yourself and fight!”',
            tag: 'BOSS: Doppelganger!',
            tone: 'danger',
            effects: [
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b9_doppelganger_boss', message: 'The stranger’s face melts into pale gray clay—THE DOPPELGANGER strikes!' },
            ],
          },
          {
            label: 'Play along cautiously to learn where the 500 GP west wall stash is hidden!',
            tag: 'Reveal Secret Wall!',
            tone: 'magic',
            effects: [
              { type: 'reveal_secrets' },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_boss', bossId: 'b9_doppelganger_boss', message: 'You spot the concealed 500 GP cache in the west wall—realizing you saw through its ruse, THE DOPPELGANGER lunges!' },
            ],
          },
        ],
      },
    },
  },

  b9_teleport_cabinet: {
    id: 'b9_teleport_cabinet',
    name: 'Glowing Green Illusory Cabinet (Room 5)',
    title: 'Ancient Two-Way Teleporter Terminal',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'An open corner cabinet heaped with dazzling gems and coin sacks bathes Room 5 in pale green light! Reaching within ten feet activates its arcane **Teleporter** straight into the sealed, doorless **Room 14: Tomb of Ten Sarcophagi**!',
        choices: [
          {
            label: 'Step into the pale green glow → Teleport to Sealed Room 14 (Tomb of Ten Sarcophagi)!',
            tag: 'Teleport → Room 14',
            tone: 'magic',
            effects: [
              { type: 'log', text: 'WHOOSH! A flash of emerald light teleports your entire party straight into the doorless TOMB OF TEN SARCOPHAGI (Room 14)!', tone: 'magic' },
              { type: 'teleport_party', targetDepth: 2, targetPortalId: 'b9_f2_tomb_circle' },
            ],
          },
          { label: 'Stay in Room 5 for now.' },
        ],
      },
    },
  },

  b9_ten_coffins: {
    id: 'b9_ten_coffins',
    name: 'The Ten Stone Sarcophagi (Room 14)',
    title: 'Sealed Tomb & Switching Coffin Puzzle',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'Ten massive carved stone sarcophagi ring the sealed tomb around the inscribed floor circle. You must slide open the **Switching Coffin (#1 or #10)** to flip the green Teleport Circle back to Room 5—and find the **Escape Riddle Scroll** hidden in one of the coffins!',
        choices: [
          {
            label: 'Slide open Coffin #1 (The Switching Coffin!)',
            tag: 'Flip Teleporter!',
            tone: 'magic',
            condition: { notFlag: 'b9_switching_coffin_open' },
            effects: [{ type: 'b9_open_coffin', coffin: 1 }],
          },
          {
            label: 'Slide open Coffin #7 (Inspect for Maps & Scrolls!)',
            tag: 'Escape Riddle Scroll!',
            tone: 'gold',
            condition: { notFlag: 'b9_coffin_7_open' },
            effects: [{ type: 'b9_open_coffin', coffin: 7 }],
          },
          {
            label: 'Slide open Coffin #3 (Platinum & Unknown Guardian!)',
            tag: 'Danger · 200 pp',
            tone: 'danger',
            condition: { notFlag: 'b9_coffin_3_open' },
            effects: [{ type: 'b9_open_coffin', coffin: 3 }],
          },
          {
            label: 'Slide open Coffin #5 (Trapped Metallic Spray + 300 GP!)',
            tag: 'Rust Trap · 300 GP',
            tone: 'danger',
            condition: { notFlag: 'b9_coffin_5_open' },
            effects: [{ type: 'b9_open_coffin', coffin: 5 }],
          },
          {
            label: 'Slide open Coffin #8 (Bracelets, Gems & Unknown Guardian!)',
            tag: 'Danger · 1,200 GP Jewels',
            tone: 'danger',
            condition: { notFlag: 'b9_coffin_8_open' },
            effects: [{ type: 'b9_open_coffin', coffin: 8 }],
          },
          {
            label: 'Sweep the Silver & Electrum from Coffins #2, #4, #6, #9 & #10 (+480 GP value)',
            tag: 'Loot Coin Coffins',
            tone: 'gold',
            condition: { notFlag: 'b9_coffin_coins_open' },
            effects: [{ type: 'b9_open_coffin', coffin: 2 }],
          },
          { label: 'Step back to the Teleport Circle.' },
        ],
      },
    },
  },

  b9_owah_wall: {
    id: 'b9_owah_wall',
    name: 'Blank Eastern Corridor Wall (Room 15)',
    title: 'Secret Escape Tunnel of Dungeons of Terror',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b9_owah_opened' }, nodeId: 'opened' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Solid, seamless stone blocks the eastern tunnel—ordinary secret-door searches find nothing! Remember the rhyme from Coffin #7:\n\n*“To exit from this awful place, the eastern corridor you must pace, and chant the magic words: **OWAH TAGOO SIAM**!”*',
        choices: [
          {
            label: 'Chant aloud smoothly: “Oh, what a goose I am!” (OWAH TAGOO SIAM!!)',
            tag: 'Solve Pun · Open Escape!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b9_owah_opened', value: true },
              { type: 'open_floor_gates' },
              { type: 'mark_prop_used' },
              { type: 'mark_quest_complete', questId: 'quest_b9_dungeons_terror' },
              { type: 'log', text: '“OH, WHAT A GOOSE I AM!!” With a mischievous chime, the blank eastern stone wall dissolves cleanly, revealing the sunlit Escape Tunnel (Room 15)!', tone: 'gold' },
            ],
            nextNodeId: 'opened',
          },
          {
            label: 'Mumble “Oh-wah… tah-goo… see-ahm?” haltingly…',
            tag: 'Mispronounced',
            tone: 'normal',
            effects: [
              { type: 'log', text: 'Nothing happens! Try saying the three words faster together as an English sentence!', tone: 'warn' },
            ],
          },
          { label: 'Search Room 14’s coffins first.' },
        ],
      },
      opened: {
        id: 'opened',
        text: 'The secret escape passage stands wide open! Step east to push through the forest brush back to Castle Caldwell!',
        choices: [{ label: 'To freedom!' }],
      },
    },
  },

  b9_kp_goblin: {
    id: 'b9_kp_goblin',
    name: 'Grumbling KP & Cook Goblin (Rm 11/12)',
    title: 'Disgruntled Kitchen Scullion of Oliver of Hom',
    sprite: 'goblin',
    attitude: 'Wary',
    entryRules: [{ condition: { flag: 'b9_kp_helped' }, nodeId: 'helped' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A miserable gray-skinned goblin scrubs dirty stewpots, muttering bitterly in Goblin about ALWAYS getting stuck on kitchen duty for ungrateful lizard-men! Spotting your weapons, it drops its ladle and squeaks: “Don’t stab me! I hate Oliver anyway!”',
        choices: [
          {
            label: 'Promise to spare the goblin if it reveals Oliver’s gang & secret doors!',
            tag: 'Reveal Dish-Cabinet Secret Door!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b9_kp_helped', value: true },
              { type: 'reveal_secrets' },
              { type: 'log', text: 'KP GOBLIN SPILLS ALL: "Oliver’s gang has the Goblin King, Lizard Men, a charmed Owlbear, and Oliver the wizard right behind that DISH CABINET secret door on the east wall! Watch for the yellow mold & green slime in Tunnel 2a!"', tone: 'gold' },
            ],
            nextNodeId: 'helped',
          },
          { label: 'Leave the poor cook to his dishes.' },
        ],
      },
      helped: {
        id: 'helped',
        text: '“Pull the latch on the east dish cabinet to slip straight into Oliver’s Laboratory (Room 13)—and don’t forget to toggle **Subdue Mode `[U]`** if you want the King’s bonus for taking Oliver alive!”',
        choices: [{ label: 'Thanks, little cook!' }],
      },
    },
  },

  b9_princess_sylvia: {
    id: 'b9_princess_sylvia',
    name: 'Princess Sylvia (Room 13)',
    title: 'Royal Betrothed of Prince Frederick',
    sprite: 'cleric',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'b9_sylvia_freed' }, nodeId: 'freed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Bound to a wooden chair in the northeast corner of Oliver’s candlelit laboratory sits the **real Princess Sylvia**, unharmed and regal even in captivity! “Thank heavens—genuine rescuers at last! Untie me at once so I may return before Saturday’s royal wedding!”',
        choices: [
          {
            label: 'Cut Princess Sylvia’s ropes respectfully and escort her to safety!',
            tag: 'Complete Quest #3!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b9_sylvia_freed', value: true },
              { type: 'mark_quest_complete', questId: 'quest_b9_princess_sylvia' },
              { type: 'log', text: 'PRINCESS SYLVIA RESCUED!! She thanks your band graciously—return to Gerard & the Royal Herald in Ironford Keep for the King’s reward!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          {
            label: 'Untie her with a sweeping romantic bow and ask for a kiss…',
            tag: 'Cheeky Advance',
            tone: 'normal',
            effects: [
              { type: 'set_flag', key: 'b9_sylvia_freed', value: true },
              { type: 'mark_quest_complete', questId: 'quest_b9_princess_sylvia' },
              { type: 'log', text: 'Princess Sylvia snubs your romantic flourish coldly: "I am pledged to Prince Frederick and do not care for commoners! Now escort me home!" (Quest #3 Completed!)', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
        ],
      },
      freed: {
        id: 'freed',
        text: 'Princess Sylvia smooths her velvet skirts impatiently. “Do check Oliver’s alchemy bench and hidden Treasure Room (Room 10), then lead me out the hill tunnel back to Ironford Keep!”',
        choices: [{ label: 'Right away, Your Highness!' }],
      },
    },
  },

  b9_illusory_sylvia: {
    id: 'b9_illusory_sylvia',
    name: '“Bound Princess” & “Owlbear” (Room 3)',
    title: 'Suspicious Training Hall Scene',
    sprite: 'owlbear',
    attitude: 'Hostile',
    entryRules: [{ condition: { flag: 'b9_illusion_broken' }, nodeId: 'broken' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Along the west wall of the Training Room sits a bound, gagged woman resembling Princess Sylvia while a huge **Owlbear** rears menacingly over her! Yet the Owlbear casts no shadow and makes no heavy footfalls…',
        choices: [
          {
            label: 'Test the scene sharply—throw a pebble or disbelieve Oliver’s Phantasmal Force!',
            tag: 'Shatter Illusion!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b9_illusion_broken', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'PHANTASMAL FORCE SHATTERED!! Both the fake Princess and fake Owlbear vanish in smoke as Oliver of Hom’s sinister laugh echoes from a peephole in Room 4 to the east—hurry north to Room 13!', tone: 'magic' },
            ],
            nextNodeId: 'broken',
          },
          { label: 'Step back carefully.' },
        ],
      },
      broken: {
        id: 'broken',
        text: 'Only hay bales and wooden practice dummies remain. A tiny peephole pierces the east wall into Room 4.',
        choices: [{ label: 'Hunt down the real Oliver in Room 13!' }],
      },
    },
  },

  b9_lizard_pool: {
    id: 'b9_lizard_pool',
    name: 'Deep Spring-Fed Pool (Rooms 8–9)',
    title: '8-Foot-Deep Lizard Men Treasury Pool',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b9_pool_looted' }, nodeId: 'looted' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A cold, spring-fed pool fills a low domed grotto linking the Lizard Men quarters. Dark reflections hide the muddy floor eight feet below—rumor says the Lizard Men hoard their gold at the very bottom!',
        choices: [
          {
            label: 'Cast Light / Hold a Torch low & dive unarmored to salvage the sunken hoard!',
            tag: '+1,500 GP + 500 GP Silver!',
            tone: 'gold',
            effects: [{ type: 'b9_lizard_pool_dive', method: 'light' }],
            nextNodeId: 'looted',
          },
          {
            label: 'Dive blindly into the icy pool feeling along the bottom!',
            tag: 'CON Swim Check · Hoard!',
            tone: 'magic',
            effects: [{ type: 'b9_lizard_pool_dive', method: 'swim' }],
            nextNodeId: 'looted',
          },
          { label: 'Leave the cold pool untouched.' },
        ],
      },
      looted: {
        id: 'looted',
        text: 'The clear spring-fed pool has been thoroughly emptied of the Lizard Men’s sunken coin hoard.',
        choices: [{ label: 'Move on.' }],
      },
    },
  },

  b9_oliver_handle: {
    id: 'b9_oliver_handle',
    name: 'Sliding Metal-Wall Handle (Room 10)',
    title: 'Oliver of Hom’s Trapped Treasure Vault',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b9_oliver_vault_opened' }, nodeId: 'done' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Sacks bursting with gems, platinum, and a ruby-and-diamond jewelry box sit beside a gleaming metal partition! Near the doorway protrudes a brass wall-handle currently pointing straight **UP**.',
        choices: [
          {
            label: 'Turn the brass handle HORIZONTAL pointing WEST before collecting the trove!',
            tag: 'Disarm Trap · +1,800 GP Hoard!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b9_oliver_vault_opened', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_gold', amount: 1800 },
              { type: 'log', text: 'TRAP DISARMED!! Turning the handle horizontally WEST locks the sliding metal wall safely—you claim 1,800 GP in gems, bracelets & platinum!', tone: 'gold' },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Ignore the handle and rush straight for the jewel sacks!',
            tag: 'Trap: 3 Zombies + Hoard!',
            tone: 'danger',
            effects: [
              { type: 'set_flag', key: 'b9_oliver_vault_opened', value: true },
              { type: 'mark_prop_used' },
              { type: 'give_gold', amount: 1800 },
              { type: 'spawn_monsters', kind: 'zombie', count: 3, name: 'Vault Guardian Zombie' },
              { type: 'log', text: 'CLANK!! Stepping past the upright handle slides back the metal wall—THREE ZOMBIES lunge out as you grab the 1,800 GP trove!', tone: 'danger' },
            ],
          },
          { label: 'Inspect the mechanism first.' },
        ],
      },
      done: {
        id: 'done',
        text: 'Oliver’s secret treasure vault has been cleaned out!',
        choices: [{ label: 'Splendid haul!' }],
      },
    },
  },

  b9_oliver_vials: {
    id: 'b9_oliver_vials',
    name: 'Eight Unlabeled Potion Vials (Room 13)',
    title: 'Oliver of Hom’s Alchemy Cabinet',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b9_vials_emptied' }, nodeId: 'empty' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Beneath Oliver’s workbench sit **8 colorful unlabeled glass vials** (2 Healing, 2 Invisibility, 1 Diminution, 1 Gaseous Form, 1 Growth… and **1 deadly Poison**!). Take a tiny cautious sip to identify and claim one?',
        choices: [
          {
            label: 'Sip cautiously from a random unlabeled vial! (7-in-8 Magic Potion · 1-in-8 Poison!)',
            tag: 'Sample Vial',
            tone: 'magic',
            effects: [{ type: 'b9_oliver_vial_sip' }],
          },
          { label: 'Leave the remaining unlabeled vials alone.' },
        ],
      },
      empty: {
        id: 'empty',
        text: 'You have sampled and pocketed the best potions from Oliver’s alchemy rack!',
        choices: [{ label: 'Step back.' }],
      },
    },
  },

  b9_gnoll_jailer: {
    id: 'b9_gnoll_jailer',
    name: 'Distracted Gnoll Jailer (Room 1)',
    title: 'Keeper of the Leg-Iron & Cell Keys',
    sprite: 'gnoll',
    attitude: 'Hostile',
    nodes: {
      root: {
        id: 'root',
        text: 'Heavy footsteps stomp outside your locked iron cell! Your hyena-faced **Gnoll Jailer** unlocks the slot grumbling about noon stew, clutching a jangling ring of six keys (one for your leg-irons, one for the cell door!). Remember: **the Gnoll isn’t bright—and in Adventure #4 your first trick or spell automatically succeeds!**',
        choices: [
          {
            label: 'Feign a dramatic sudden illness to lure the dim-witted Gnoll close and snatch his keys!',
            tag: 'Classic B9 Ruse · Instant Escape!',
            tone: 'gold',
            effects: [
              { type: 'open_floor_gates' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'THE GREAT ESCAPE!! The gullible Gnoll leans over your "ailing" companion—you trip him, snag his key ring, unlock your shackles, and swing open the iron cell doors!', tone: 'gold' },
            ],
          },
          {
            label: 'Cast a quick spell through the bars (B9 Rule: First Spell Auto-Succeeds!)',
            tag: 'Auto-Success Magic!',
            tone: 'magic',
            effects: [
              { type: 'open_floor_gates' },
              { type: 'remove_dungeon_npc' },
              { type: 'log', text: 'AUTO-SUCCESS SPELL!! Your enchantment drops the Gnoll Jailer cold—you fish his key ring off his belt and unlock the iron cell doors!', tone: 'magic' },
            ],
          },
          {
            label: 'Jump the Gnoll Jailer bare-handed in a brawl!',
            tag: 'Combat (1 Gnoll)',
            tone: 'danger',
            effects: [
              { type: 'open_floor_gates' },
              { type: 'remove_dungeon_npc' },
              { type: 'spawn_monsters', kind: 'gnoll', count: 1, name: 'Outpost Gnoll Jailer' },
              { type: 'log', text: 'You yank the chains taut and brawl the Gnoll Jailer for his cell keys!', tone: 'danger' },
            ],
          },
        ],
      },
    },
  },

  b9_bronze_horse: {
    id: 'b9_bronze_horse',
    name: 'Solid Bronze Horse Statue (Room 13)',
    title: 'Static-Charged Sanctuary Idol',
    sprite: 'prop_obstacle',
    attitude: 'Neutral',
    nodes: {
      root: {
        id: 'root',
        text: 'A small statue of a rearing horse cast in solid yellowish bronze stands in the corner of Elwyn’s inner spiral. Faint blue sparks dance across its mane!',
        choices: [
          {
            label: 'Leave the electrified bronze horse untouched and walk carefully past.',
            tag: 'Safe',
            tone: 'normal',
            effects: [{ type: 'log', text: 'Wise caution! You avoid touching the bronze horse with any metal weapon.', tone: 'good' }],
          },
          {
            label: 'Tap the bronze horse with your sword to see if it’s hollow…',
            tag: 'Danger: Lightning Shock!',
            tone: 'danger',
            effects: [
              { type: 'damage_party', amount: 4, source: 'Bronze Horse Electrical Shock' },
              { type: 'log', text: 'ZAP!! An arc of blue electricity jolts straight up your blade for 4 shock dmg!', tone: 'danger' },
            ],
          },
        ],
      },
    },
  },

  b9_elwyn_cell: {
    id: 'b9_elwyn_cell',
    name: 'Elwyn’s Iron Grate Cell Trap (Room 15)',
    title: 'Key Gleaming Mockingly Outside the Bars',
    sprite: 'prop_obstacle',
    attitude: 'Hostile',
    entryRules: [{ condition: { flag: 'b9_cell_solved' }, nodeId: 'solved' }],
    nodes: {
      root: {
        id: 'root',
        text: 'CLANG!! An iron portcullis slams behind you while Elwyn’s mocking laugh echoes from her spy-wall: *“Just turn the key and freedom is yours!”* Across the corridor, a wall panel opens revealing the **key stuck right in the keyhole**—just out of arm’s reach!',
        choices: [
          {
            label: 'Cast Knock / Use Thief’s Tools or Rope Lasso to twist the key from afar!',
            tag: 'Clever Escape! +100 Bonus XP!',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'b9_cell_solved', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'CLEVER ESCAPE!! You flick a knotted rope loop around the mocking key and twist it—CLICK! The iron grate rattles smoothly upward! (+100 Creative XP)', tone: 'gold' },
            ],
            nextNodeId: 'solved',
          },
          {
            label: 'Heave together to BEND THE IRON BARS by brute strength (STR 36+ combined)!',
            tag: 'Brute Force',
            tone: 'normal',
            effects: [
              { type: 'set_flag', key: 'b9_cell_solved', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'CREEEAK!! Shoulders straining, your heroes wrench the iron bars wide enough to squeeze through!', tone: 'good' },
            ],
            nextNodeId: 'solved',
          },
        ],
      },
      solved: {
        id: 'solved',
        text: 'Elwyn’s mocking iron grate stands raised—her Innermost Sanctuary awaits just ahead!',
        choices: [{ label: 'Press onward to the Black Dragon & Sanctuary!' }],
      },
    },
  },

  b9_elwyn_murals: {
    id: 'b9_elwyn_murals',
    name: 'The Four Curtained Murals (Areas 17–20)',
    title: 'Secret History of Elwyn the Ardent & Leptar',
    sprite: 'prop_shrine',
    attitude: 'Neutral',
    entryRules: [{ condition: { flag: 'b9_murals_viewed' }, nodeId: 'viewed' }],
    nodes: {
      root: {
        id: 'root',
        text: 'Four heavy black curtains line the Innermost Sanctuary walls while magical Clerical **Darkness** shrouds the northern altar of Area 21. Part all four curtains to uncover the truth!',
        choices: [
          {
            label: 'Part all four black curtains and inspect every mural!',
            tag: 'Dispel Darkness → Unlock Area 21!',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'b9_murals_viewed', value: true },
              { type: 'mark_prop_used' },
              { type: 'log', text: 'THE FOUR MURALS REVEALED!! 1) A woman in yellow robes with drawn sword over victims; 2) The same woman in lavender leading 6 black-robed acolytes; 3) The woman in white firing an arrow at the god Namyats; 4) The woman in black led into a chasm by the furry chaos-fiend LEPTAR! ELWYN IS A WOMAN—AND THE DARKNESS OVER AREA 21 DISSOLVES!!', tone: 'gold' },
            ],
            nextNodeId: 'viewed',
          },
        ],
      },
      viewed: {
        id: 'viewed',
        text: 'The same woman appears in all four murals—**Elwyn the Ardent**, High Priestess of **Leptar**! With the fourth mural uncovered, the Clerical Darkness over **Area 21** to the north has completely vanished!',
        choices: [{ label: 'Step north to the Sacred Bell of Namyats!' }],
      },
    },
  },

  b9_sacred_bell: {
    id: 'b9_sacred_bell',
    name: 'Altar of the Sacred Platinum Bell (Area 21)',
    title: 'The Stolen Clapperless Miracle Bell of Namyats',
    sprite: 'prop_shrine',
    attitude: 'Friendly',
    entryRules: [
      { condition: { flag: 'b9_bell_taken' }, nodeId: 'taken' },
      { condition: { notFlag: 'b9_murals_viewed' }, nodeId: 'dark' },
    ],
    nodes: {
      dark: {
        id: 'dark',
        text: 'Impenetrable clerical **Darkness** shrouds the northern altar! First inspect **The Four Curtained Murals** just south of here to dissolve Elwyn’s spell!',
        choices: [{ label: 'Inspect the Four Curtained Murals first.' }],
      },
      root: {
        id: 'root',
        text: 'With Elwyn’s darkness dispelled, the true **Sacred Platinum Bell of Namyats** gleams upon the marble altar—smooth, pure platinum, and completely **clapperless**! Remember: picking it up makes it chime miraculously across the fortress…',
        choices: [
          {
            label: 'LIFT THE SACRED PLATINUM BELL OF NAMYATS!! (Summons Gargoyles & Shadows!)',
            tag: 'Claim Relic · Ambush!',
            tone: 'gold',
            effects: [{ type: 'b9_ring_sacred_bell' }],
            nextNodeId: 'taken',
          },
          { label: 'Ready magic weapons before touching the Sacred Bell!' },
        ],
      },
      taken: {
        id: 'taken',
        text: 'The Sacred Platinum Bell of Namyats rests safely in your pack! Now confront **Elwyn the Ardent** waiting in her eastern observation corridor (Area 16a) and return to **Gerard & the Royal Herald** in Ironford Keep!',
        choices: [{ label: 'Face Elwyn the Ardent!' }],
      },
    },
  },
  ...CLASSIC_6_NPCS,
  ...WOLF_PRINCESS_NPCS,
  ...BARROWMAZE_NPCS,
};

export const ALL_NPCS: NpcDefinition[] = Object.values(NPCS);
