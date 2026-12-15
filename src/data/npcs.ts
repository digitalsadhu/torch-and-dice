import { NpcDefinition } from '../engine/types';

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
    entryRules: [
      { condition: { bossDefeated: 'forgotten_underkeep' }, nodeId: 'underkeep_hero' },
      { condition: { timeOfDay: ['night', 'dusk'] }, nodeId: 'night_root' },
    ],
    nodes: {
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
            label: 'We’ll prepare first.',
          },
        ],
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
    entryRules: [{ condition: { flag: 'tamsin_secrets_bought' }, nodeId: 'after_deal' }],
    nodes: {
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
    entryRules: [{ condition: { flag: 'oakhaven_smith_haggle' }, nodeId: 'friend' }],
    nodes: {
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
    questIds: ['quest_slay_gruk'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_slay_gruk', status: 'completed' } }, nodeId: 'turnin' },
      { condition: { questStatus: { questId: 'quest_slay_gruk', status: 'claimed' } }, nodeId: 'done' },
      { condition: { questStatus: { questId: 'quest_slay_gruk', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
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
};

export const ALL_NPCS: NpcDefinition[] = Object.values(NPCS);
