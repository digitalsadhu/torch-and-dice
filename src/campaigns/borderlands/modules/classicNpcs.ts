import type { NpcDefinition } from '../../../engine/types';

/**
 * Town Quest Givers, Prisoners, Parley Leaders, and Iconic Allies for Six Classic TSR Modules:
 * B11 (King's Festival), B12 (Queen's Harvest), B10 (Night's Dark Terror),
 * N1 (Against the Cult of the Reptile God), X2 (Castle Amber), and I1 (Dwellers of the Forbidden City).
 */
export const CLASSIC_6_NPCS: Record<string, NpcDefinition> = {
  // =========================================================================
  // B11: KING'S FESTIVAL — TOWN QUEST GIVER & DUNGEON NPCS
  // =========================================================================
  b11_janner_tracker: {
    id: 'b11_janner_tracker',
    name: 'Janner of Stallanford',
    title: 'Wufwolde Hills Tracker (B11)',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'oakhaven',
    buildingId: 'tavern',
    questIds: ['quest_b11_rescue_aralic', 'quest_b11_petrides_crypt'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b11_petrides_crypt', status: 'completed' } }, nodeId: 'crypt_turnin' },
      { condition: { questStatus: { questId: 'quest_b11_rescue_aralic', status: 'completed' } }, nodeId: 'aralic_turnin' },
      { condition: { questStatus: { questId: 'quest_b11_petrides_crypt', status: 'claimed' } }, nodeId: 'all_done' },
      { condition: { questStatus: { questId: 'quest_b11_rescue_aralic', status: 'claimed' } }, nodeId: 'offer_crypt' },
      { condition: { questStatus: { questId: 'quest_b11_rescue_aralic', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“Orcs hit Stallanford on the eve of King’s Festival, burned the chapel, and dragged off Priest Aralic! I tracked them straight to the Wufwolde Orc Caves north-west of here. Bring Aralic home and slay their Chief!”',
        choices: [
          {
            label: 'Mark the Wufwolde Orc Caves on our map—we’ll rescue Aralic!',
            tag: 'Accept B11 Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_b11_rescue_aralic' }],
            nextNodeId: 'accepted',
          },
          { label: 'We’ll prepare our torches first.' },
        ],
      },
      accepted: {
        id: 'accepted',
        text: '“Marked on your overworld chart! Watch for a Bugbear Envoy wearing a shiny iron ring—and check behind Aralic’s cell; the old priest swears there’s a secret door into a deeper crypt.”',
        choices: [{ label: 'We’ll bring him back safely.' }],
      },
      active: {
        id: 'active',
        text: '“King’s Festival won’t feel right till Aralic’s back at the altar. Clear the Orc Chief in the Wufwolde Orc Caves and free the priest!”',
        choices: [{ label: 'On our way.' }],
      },
      aralic_turnin: {
        id: 'aralic_turnin',
        text: '“By King Halav’s beard—you broke the Wufwolde orcs and freed Aralic! Take 220 GP and Aralic’s Continual Light Gem! Wait—he says a chaotic priest named Petrides lurks deeper below the caves...”',
        choices: [
          {
            label: 'Claim Reward (220 GP + Continual Light Gem)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b11_rescue_aralic' }],
            nextNodeId: 'offer_crypt',
          },
        ],
      },
      offer_crypt: {
        id: 'offer_crypt',
        text: '“Aralic warns that Petrides the Chaotic Cleric commands undead and a regenerating Thoul on Level 2 beneath the Orc Caves. Purge Petrides and recover the Staff of Healing—Stallanford pays 350 GP!”',
        choices: [
          {
            label: 'We’ll descend into Petrides’ Crypt and end his evil.',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b11_petrides_crypt', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b11_petrides_crypt' }],
            nextNodeId: 'crypt_active',
          },
          { label: 'We’ll head back down soon.' },
        ],
      },
      crypt_active: {
        id: 'crypt_active',
        text: '“Bring silver or magic if you can—and keep an eye out for any papers on Petrides’ body. Something bigger than a hill raid is brewing toward Penhaligon.”',
        choices: [{ label: 'Count on us.' }],
      },
      crypt_turnin: {
        id: 'crypt_turnin',
        text: '“Petrides is dust and the Stallanford bells ring again! Take 350 GP and the Staff of Healing—and tell Lord Kaerin at Ironford Keep about that dark-queen letter you found!”',
        choices: [
          {
            label: 'Claim Reward (350 GP + Staff of Healing)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b11_petrides_crypt' }],
            nextNodeId: 'all_done',
          },
        ],
      },
      all_done: {
        id: 'all_done',
        text: '“Stallanford owes you a debt for life! If you want the rest of that bone-tube mystery, speak with Lord Kaerin Penhaligon over at Ironford Keep.”',
        choices: [{ label: 'Safe trails, Janner.' }],
      },
    },
  },

  b11_harribal_prisoner: {
    id: 'b11_harribal_prisoner',
    name: 'Harribal Flatfeet',
    title: 'Chained Halfling Scout',
    sprite: 'halfling',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: '“Bless your boots! That spider-loving lieutenant chained me here three days ago. Free me and I’ll share the trail snacks and torches I hid under the straw!”',
        choices: [
          {
            label: 'Strike off his chains and help him escape.',
            tag: '+3 Torches · +3 Rations',
            tone: 'gold',
            condition: { notFlag: 'b11_harribal_freed' },
            effects: [
              { type: 'set_flag', key: 'b11_harribal_freed', value: true },
              { type: 'give_torches', amount: 3 },
              { type: 'give_rations', amount: 3 },
              { type: 'log', text: 'Harribal slips you 3 Torches and 3 Rations before sprinting for Stallanford!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Keep quiet till the room is clear.' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Watch the northeast corner—there’s a secret stone door right beside Priest Aralic’s cell! Good luck, friends!”',
        choices: [{ label: 'Run straight for daylight, Harribal!' }],
      },
    },
  },

  b11_coward_orc: {
    id: 'b11_coward_orc',
    name: 'Gorg, Cowardly Orc',
    title: 'Turncoat Orc Lieutenant',
    sprite: 'orc',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: '“Don’t swing! Don’t swing! I hate the Chief and his twitchy spellcaster! Spare Gorg and I tell you where the Chief hides his gold and the secret door down to the bad priest’s crypt!”',
        choices: [
          {
            label: 'Spare Gorg in exchange for his map secrets.',
            tag: 'Parley',
            tone: 'magic',
            condition: { notFlag: 'b11_gorg_spared' },
            effects: [
              { type: 'set_flag', key: 'b11_gorg_spared', value: true },
              { type: 'give_gold', amount: 35 },
              { type: 'log', text: 'Gorg hands over 35 GP in hush-money and reveals the secret crypt door behind Aralic’s cell!', tone: 'magic' },
            ],
            nextNodeId: 'spared',
          },
          { label: 'Stay out of our sight, orc.' },
        ],
      },
      spared: {
        id: 'spared',
        text: '“Chief’s magic sword hits hard, and the Bugbear Envoy wears an iron protection ring! Now Gorg runs far away from Wufwolde!”',
        choices: [{ label: 'Smart choice.' }],
      },
    },
  },

  b11_aralic_prisoner: {
    id: 'b11_aralic_prisoner',
    name: 'Priest Aralic',
    title: 'Kidnapped Cleric of Stallanford',
    sprite: 'cleric',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: '“Thank the Dawn—and get me out of this tight stone box! Let me mend your wounds right now. Before you leave, search the east wall—a chaotic cleric named Petrides commands undead in a crypt below!”',
        choices: [
          {
            label: 'Accept Aralic’s blessing and escort him toward safety.',
            tag: 'Heal Party',
            tone: 'gold',
            condition: { notFlag: 'b11_aralic_blessed' },
            effects: [
              { type: 'set_flag', key: 'b11_aralic_blessed', value: true },
              { type: 'heal_party', amount: 8 },
              { type: 'log', text: 'Priest Aralic channels Dawn’s Mercy (+8 HP to all heroes) and reveals the secret crypt stairs!', tone: 'gold' },
            ],
            nextNodeId: 'blessed',
          },
          { label: 'Rest easy, Father—we’ll handle Petrides.' },
        ],
      },
      blessed: {
        id: 'blessed',
        text: '“May King Halav’s light shield you in the crypt below! Tell Janner at Oakhaven I’m safe when you surface.”',
        choices: [{ label: 'Safe journey back to Stallanford!' }],
      },
    },
  },

  // =========================================================================
  // B12: QUEEN'S HARVEST — TOWN QUEST GIVER & DUNGEON NPCS
  // =========================================================================
  b12_lord_kaerin: {
    id: 'b12_lord_kaerin',
    name: 'Lord Kaerin Penhaligon',
    title: 'Heir of Wizard Kavorquian (B12)',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'ironford_keep',
    buildingId: 'tavern',
    questIds: ['quest_b12_kavorquian_vault', 'quest_b12_queens_harvest'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b12_queens_harvest', status: 'completed' } }, nodeId: 'queen_turnin' },
      { condition: { questStatus: { questId: 'quest_b12_kavorquian_vault', status: 'completed' } }, nodeId: 'vault_turnin' },
      { condition: { questStatus: { questId: 'quest_b12_queens_harvest', status: 'claimed' } }, nodeId: 'all_done' },
      { condition: { questStatus: { questId: 'quest_b12_kavorquian_vault', status: 'claimed' } }, nodeId: 'offer_queen' },
      { condition: { questStatus: { questId: 'quest_b12_kavorquian_vault', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“My late father Kavorquian sealed his basement vault with constructs and traps—and inside rests our family’s Diamond Tiara! Recover it within forty-eight hours and I’ll pay 400 GP plus my Gem-Hilted Greatsword +2.”',
        choices: [
          {
            label: 'Mark Kavorquian’s Estate & Haradraith’s Keep on our chart!',
            tag: 'Accept B12 Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_b12_kavorquian_vault' }],
            nextNodeId: 'accepted',
          },
          { label: 'We’ll prepare first, my lord.' },
        ],
      },
      accepted: {
        id: 'accepted',
        text: '“Beware the password pit at the basement stairs, a Gargoyle in the weapons room, and rival Specularum thieves prowling the vaults. Bring back that Tiara and Kavorquian’s Diary!”',
        choices: [{ label: 'Consider it done.' }],
      },
      active: {
        id: 'active',
        text: '“Time ticks on, friends! Retrieve Kavorquian’s Diamond Tiara from Level 1 of Queen’s Harvest before raiders strip the vault.”',
        choices: [{ label: 'We’re on it.' }],
      },
      vault_turnin: {
        id: 'vault_turnin',
        text: '“The Diamond Tiara—and Kavorquian’s Diary! Gods above... Baron Sherlane just confirmed it: my estranged sister Ilyana Penhaligon calls herself Queen at Haradraith’s Keep and plans a Harvest of Death!”',
        choices: [
          {
            label: 'Claim Reward (400 GP + Kaerin’s Greatsword +2)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b12_kavorquian_vault' }],
            nextNodeId: 'offer_queen',
          },
        ],
      },
      offer_queen: {
        id: 'offer_queen',
        text: '“Baron Sherlane says an army would only warn Ilyana—a small blade-sharp band must strike Haradraith’s Keep (Floors 2–3) and slay Queen Ilyana! Penhaligon offers 900 GP and her Sovereign Blade Elendorath +2.”',
        choices: [
          {
            label: 'We’ll storm Haradraith’s Keep and end Ilyana’s Harvest!',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b12_queens_harvest', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b12_queens_harvest' }],
            nextNodeId: 'queen_active',
          },
          { label: 'We’ll resupply before assaulting the keep.' },
        ],
      },
      queen_active: {
        id: 'queen_active',
        text: '“The Dark Web Orcs in the courtyard resent Ilyana’s favored goblins—parley with Dyarr-Dakk if you can, and watch out for Bernal’s zombies in the throne dungeon!”',
        choices: [{ label: 'We’ll bring down the mad queen.' }],
      },
      queen_turnin: {
        id: 'queen_turnin',
        text: '“Ilyana has fallen and Penhaligon is saved! Lady Arteris has declared a public holiday in your honor—take 900 GP and Elendorath, Sovereign Blade +2!”',
        choices: [
          {
            label: 'Claim Reward (900 GP + Elendorath +2)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b12_queens_harvest' }],
            nextNodeId: 'all_done',
          },
        ],
      },
      all_done: {
        id: 'all_done',
        text: '“The bells of Penhaligon and Ironford ring for you, champions. Every mug in this keep is yours!”',
        choices: [{ label: 'To Penhaligon!' }],
      },
    },
  },

  b12_sarrah_thief: {
    id: 'b12_sarrah_thief',
    name: 'Sarrah of Specularum',
    title: 'Rival Vault Thief',
    sprite: 'thief',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: '“Whoa—lower the steel! My partner Erren tried to fleece me and bolted, leaving me stuck with Mordrain’s raiders blocking the locked treasure vault. Truce—and I’ll slip you my spare vault key!”',
        choices: [
          {
            label: 'Call a truce and take her spare key.',
            tag: 'Get Key',
            tone: 'magic',
            condition: { notFlag: 'b12_sarrah_truce' },
            effects: [
              { type: 'set_flag', key: 'b12_sarrah_truce', value: true },
              { type: 'give_key', id: 'bp_key_b12_kavorquian_vault_f1', name: 'Kavorquian Vault Key' },
              { type: 'log', text: 'Sarrah tosses you Kavorquian’s Master Vault Key and warns of Mordrain’s raiders!', tone: 'magic' },
            ],
            nextNodeId: 'helped',
          },
          { label: 'Stay clear of our blades.' },
        ],
      },
      helped: {
        id: 'helped',
        text: '“Check the locked chest behind Mordrain—that’s where the Diamond Tiara and old Kavorquian’s diary are hidden. Good hunting!”',
        choices: [{ label: 'Watch your pockets, Sarrah.' }],
      },
    },
  },

  b12_dyarr_dakk: {
    id: 'b12_dyarr_dakk',
    name: 'Dyarr-Dakk',
    title: 'Dark Web Orc Captain',
    sprite: 'orc',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: '“Hold steel, soft-skins! Ilyana’s magic sword binds the goblins and hobgoblins, not us Dark Web orcs. Pay 50 GP for our silence and we’ll stand down while you butcher Klossarek’s wolf-rats!”',
        choices: [
          {
            label: 'Pay 50 GP to buy Dark Web neutrality and intel.',
            tag: '50 GP · Parley',
            tone: 'gold',
            condition: { minGold: 50, notFlag: 'b12_orc_truce' },
            effects: [
              { type: 'spend_gold', amount: 50 },
              { type: 'set_flag', key: 'b12_orc_truce', value: true },
              { type: 'heal_party', amount: 5 },
              { type: 'log', text: 'Dyarr-Dakk pockets 50 GP, shares keep layouts, and lets your party catch breath (+5 HP)!', tone: 'gold' },
            ],
            nextNodeId: 'truce',
          },
          { label: 'We’ll keep moving.' },
        ],
      },
      truce: {
        id: 'truce',
        text: '“Commander Merkul guards the trapdoor to Ilyana’s dungeons in the southeast quarters. Bring us Klossarek’s ears and we’ll cheer from the battlements!”',
        choices: [{ label: 'Fair deal, orc.' }],
      },
    },
  },

  b12_sarala_prisoner: {
    id: 'b12_sarala_prisoner',
    name: 'Sarala',
    title: 'Caged Shepherdess (Weretigress)',
    sprite: 'elf',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: '“Blackmaer threw me in this cage after hunting me with silver steel. Unlock the latch and I’ll lend my fangs and fury against the mad queen’s hounds!”',
        choices: [
          {
            label: 'Unlock Sarala’s cage and accept her blessing.',
            tag: 'Free Ally · +10 HP',
            tone: 'gold',
            condition: { notFlag: 'b12_sarala_freed' },
            effects: [
              { type: 'set_flag', key: 'b12_sarala_freed', value: true },
              { type: 'heal_party', amount: 10 },
              { type: 'log', text: 'Sarala shifts briefly into golden tigress form, invigorating your party (+10 HP) before stalking toward the throne hall!', tone: 'magic' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Stay hidden a moment longer.' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“I need no blade, only freedom—and vengeance on Ilyana’s dogs! Strike hard at Bernal first so he cannot raise more dead!”',
        choices: [{ label: 'Together against the Queen!' }],
      },
    },
  },

  // =========================================================================
  // B10: NIGHT'S DARK TERROR — TOWN QUEST GIVER & DUNGEON NPCS
  // =========================================================================
  b10_pyotr_sukiskyn: {
    id: 'b10_pyotr_sukiskyn',
    name: 'Pyotr of Sukiskyn',
    title: 'Borderland Horse-Breeder (B10)',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'ironford_keep',
    buildingId: 'tavern',
    questIds: ['quest_b10_rescue_stephan', 'quest_b10_lost_valley'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_b10_lost_valley', status: 'completed' } }, nodeId: 'valley_turnin' },
      { condition: { questStatus: { questId: 'quest_b10_rescue_stephan', status: 'completed' } }, nodeId: 'stephan_turnin' },
      { condition: { questStatus: { questId: 'quest_b10_lost_valley', status: 'claimed' } }, nodeId: 'all_done' },
      { condition: { questStatus: { questId: 'quest_b10_rescue_stephan', status: 'claimed' } }, nodeId: 'offer_valley' },
      { condition: { questStatus: { questId: 'quest_b10_rescue_stephan', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“Goblin tribes led by Iron Ring slavers besieged my Sukiskyn homestead, stole our ancient Hutaakan Tapestry clue, and dragged my brother Stephan to the cursed ruins of Xitaqa! Slay Iron Ring Master Golthar and free Stephan for 650 GP and the elven sword Silmar +2!”',
        choices: [
          {
            label: 'Mark Sukiskyn & the Black Peak trail—we’ll rescue Stephan!',
            tag: 'Accept B10 Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_b10_rescue_stephan' }],
            nextNodeId: 'accepted',
          },
          { label: 'We need more gear before facing the Iron Ring.' },
        ],
      },
      accepted: {
        id: 'accepted',
        text: '“Thank the spirits! Break the Wolfskull siege (Floor 1), storm Xitaqa (Floor 2), watch for Golthar’s Invisible Minotaur Maze, and seize the Silver Needle & Golden Thread!”',
        choices: [{ label: 'We’ll bring Stephan home.' }],
      },
      active: {
        id: 'active',
        text: '“Golthar’s Iron Ring holds my brother Stephan inside the Ruins of Xitaqa (Floor 2 of Night’s Dark Terror). Strike hard and claim the Silver Needle!”',
        choices: [{ label: 'We’re marching now.' }],
      },
      stephan_turnin: {
        id: 'stephan_turnin',
        text: '“Stephan lives, Golthar is slain, and the Silver Needle made our tapestry glow with a golden map! It leads behind Foamfire Falls into the Lost Valley of Hutaaka—take 650 GP and Silmar +2!”',
        choices: [
          {
            label: 'Claim Reward (650 GP + Silmar +2)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b10_rescue_stephan' }],
            nextNodeId: 'offer_valley',
          },
        ],
      },
      offer_valley: {
        id: 'offer_valley',
        text: '“The glowing tapestry reveals an ancient jackal-headed civilization trapped behind Foamfire Falls (Floors 3–4), where an eldritch horror called Kartoeba—The Thing in the Pit—slumbers under the Temple of Pflarr. Destroy Kartoeba for 1,400 GP and the High Priestess’s Plate Mail +2!”',
        choices: [
          {
            label: 'We’ll enter the Lost Valley of Hutaaka and slay Kartoeba!',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_b10_lost_valley', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_b10_lost_valley' }],
            nextNodeId: 'valley_active',
          },
          { label: 'We’ll ready spells and silver first.' },
        ],
      },
      valley_active: {
        id: 'valley_active',
        text: '“Beware the jackal-headed Hutaakan priestess Kforedz, the Traldar rebels of Ronkan, and the wights guarding Pflarr’s Catacombs!”',
        choices: [{ label: 'Into the Lost Valley!' }],
      },
      valley_turnin: {
        id: 'valley_turnin',
        text: '“The Thing in the Pit is slain and the Lost Valley breathes free! All Karameikos shall hear of your deeds—claim 1,400 GP and the High Priestess’s Plate Mail +2!”',
        choices: [
          {
            label: 'Claim Reward (1,400 GP + Plate Mail +2)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_b10_lost_valley' }],
            nextNodeId: 'all_done',
          },
        ],
      },
      all_done: {
        id: 'all_done',
        text: '“Sukiskyn’s white horses run free once more, and the Iron Ring is broken across the Dymrak. Drink deep, heroes!”',
        choices: [{ label: 'Farewell, Pyotr.' }],
      },
    },
  },

  b10_babushka_prisoner: {
    id: 'b10_babushka_prisoner',
    name: 'Babushka',
    title: 'Rescued Sukiskyn Elder',
    sprite: 'cleric',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: '“Ah, brave children! Those Wolfskull dogs dragged poor Stephan away to the Iron Ring wizard Golthar in the Ruins of Xitaqa! Take my herbal poultice and hurry after him!”',
        choices: [
          {
            label: 'Free Babushka and accept her poultice.',
            tag: '+8 HP · +2 Rations',
            tone: 'gold',
            condition: { notFlag: 'b10_babushka_freed' },
            effects: [
              { type: 'set_flag', key: 'b10_babushka_freed', value: true },
              { type: 'heal_party', amount: 8 },
              { type: 'give_rations', amount: 2 },
              { type: 'log', text: 'Babushka tends your bruises (+8 HP, +2 Rations) and points toward Xitaqa!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Keep safe behind us, Grandmother.' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Beware the hollow log trap and the three regenerating thouls near the east stair down to Xitaqa!”',
        choices: [{ label: 'Thank you, Babushka.' }],
      },
    },
  },

  b10_stephan_prisoner: {
    id: 'b10_stephan_prisoner',
    name: 'Stephan of Sukiskyn',
    title: 'Bound Brother of Pyotr',
    sprite: 'fighter',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: '“You broke through the invisible minotaur maze! Cut these ropes—Golthar is right through that jade statue gallery with the Silver Needle & Golden Thread!”',
        choices: [
          {
            label: 'Cut Stephan’s bonds and share supplies.',
            tag: '+10 HP · +2 Torches',
            tone: 'gold',
            condition: { notFlag: 'b10_stephan_freed' },
            effects: [
              { type: 'set_flag', key: 'b10_stephan_freed', value: true },
              { type: 'heal_party', amount: 10 },
              { type: 'give_torches', amount: 2 },
              { type: 'log', text: 'Stephan grabs his pack (+10 HP morale rally, +2 Torches) and warns of Golthar’s secret spy corridor!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Stay behind us, Stephan.' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Don’t slash the portraits in Golthar’s gallery—they shock you! Find the secret door to his inner chamber and seize the Silver Needle!”',
        choices: [{ label: 'Golthar is finished.' }],
      },
    },
  },

  // =========================================================================
  // N1: AGAINST THE CULT OF THE REPTILE GOD — TOWN QUEST GIVER & DUNGEON NPCS
  // =========================================================================
  n1_mayor_zakarias: {
    id: 'n1_mayor_zakarias',
    name: 'Mayor Zakarias Ormond',
    title: 'Mayor of Orlane (#10 Manor)',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'orlane',
    questIds: ['quest_n1_orlane_cult', 'quest_n1_reptile_god'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'completed' } }, nodeId: 'naga_turnin' },
      { condition: { questStatus: { questId: 'quest_n1_orlane_cult', status: 'completed' } }, nodeId: 'cult_turnin' },
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'all_done' },
      { condition: { questStatus: { questId: 'quest_n1_orlane_cult', status: 'claimed' } }, nodeId: 'offer_naga' },
      { condition: { questStatus: { questId: 'quest_n1_orlane_cult', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Mayor Zakarias speaks in hushed tones beside his woodcarving manor while his bodyguard Traver Stoutheart watches the lane. “Our quiet village is being hollowed out from within! Citizens vanish at night and return cold-eyed, pressing their right palm to their foreheads. I suspect the Village Store, the Smithy, and even the Temple of Merikka—and truth be told, I wonder if that strange hermit Ramne in the western Elm Grove is behind it! Unmask the cult and bring down High Cleric Abramo for 420 GP and the Brooch of Shielding!”',
        choices: [
          {
            label: 'We’ll investigate Orlane and expose the cult!',
            tag: 'Accept N1 Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_n1_orlane_cult' }],
            nextNodeId: 'accepted',
          },
          { label: 'Give us a moment to question the townsfolk.' },
        ],
      },
      accepted: {
        id: 'accepted',
        text: '“Stay at Belba & Ollwin’s Slumbering Serpent north of the West Bridge—avoid the Golden Grain Inn! Speak with Dorian & Llywillan across the road, Vilma Merridie east of the stream, and Alan Clayborn up north. When you’re ready to strike, slip down the Golden Grain cellar trapdoor or storm the Temple of Merikka atop the northeast hill!”',
        choices: [{ label: 'We’ll tear the mask off this cult.' }],
      },
      active: {
        id: 'active',
        text: '“High Cleric Abramo has corrupted the Temple of Merikka right atop Orlane’s northeast hill—or slip through the Golden Grain cellar trapdoor! Stop Abramo and free any captives!”',
        choices: [{ label: 'On our way.' }],
      },
      cult_turnin: {
        id: 'cult_turnin',
        text: '“Abramo defeated—and Cirilli Finla named the horror pulling Orlane’s strings: Explictica Defilus, a Spirit Naga lurking deep beneath the Rushmoors! Take 420 GP and the Silver Brooch of Shielding.”',
        choices: [
          {
            label: 'Claim Reward (420 GP + Brooch of Shielding)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_n1_orlane_cult' }],
            nextNodeId: 'offer_naga',
          },
        ],
      },
      offer_naga: {
        id: 'offer_naga',
        text: '“Only slaying Explictica Defilus in her sunken Rushmoors lair will break her permanent charm over my townsfolk! Pack rations and march overland 5 hexes east of Orlane—past the Dim Forest and deep into the Rushmoors swamp (20,7). Bring her down for 1,000 GP and the Ring of Free Action!”',
        choices: [
          {
            label: 'Mark the Rushmoors Lair (20,7) on our atlas—we’ll march east and slay the Reptile God!',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_n1_reptile_god' }],
            nextNodeId: 'naga_active',
          },
          { label: 'We’ll stock rations & antitoxins before marching into the swamp.' },
        ],
      },
      naga_active: {
        id: 'naga_active',
        text: '“Watch for troglodyte stench, a siren harpy over the mud pit, and the rotating naga-statue secret door behind Garath Primo’s altar!”',
        choices: [{ label: 'The Reptile God dies tonight.' }],
      },
      naga_turnin: {
        id: 'naga_turnin',
        text: '“The trance broke across all Orlane at once! Families are weeping with joy—take 1,000 GP and the Ring of Free Action with Orlane’s eternal gratitude!”',
        choices: [
          {
            label: 'Claim Reward (1,000 GP + Ring of Free Action)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_n1_reptile_god' }],
            nextNodeId: 'all_done',
          },
        ],
      },
      all_done: {
        id: 'all_done',
        text: '“The Inn of the Slumbering Serpent raises a toast to the slayers of Explictica Defilus every night!”',
        choices: [{ label: 'Glad Orlane is free, Mayor.' }],
      },
    },
  },

  n1_ramne_hermit: {
    id: 'n1_ramne_hermit',
    name: 'Ramne & Whiskers',
    title: 'Hermit Wizard (#27 Elm Grove)',
    sprite: 'magic-user',
    attitude: 'Friendly',
    townId: 'orlane',
    entryRules: [{ condition: { flag: 'n1_ramne_aided' }, nodeId: 'aided' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A silver-bearded hermit strokes a bright-eyed weasel on his shoulder. “Heh—you didn’t drink Bertram’s sleep-ale! Whiskers tracked the troglodytes straight to the Rushmoors dike. Take my ward-blessing before tackling Abramo!”',
        choices: [
          {
            label: 'Accept Ramne’s arcane ward and Whiskers’ swamp map.',
            tag: '+10 HP · +2 Torches',
            tone: 'magic',
            condition: { notFlag: 'n1_ramne_aided' },
            effects: [
              { type: 'set_flag', key: 'n1_ramne_aided', value: true },
              { type: 'heal_party', amount: 10 },
              { type: 'give_torches', amount: 2 },
              { type: 'log', text: 'Ramne casts a restorative ward (+10 HP, +2 Torches) and warns: "Speak EXPLICITICA on Level 2’s glyph chest!"', tone: 'magic' },
            ],
            nextNodeId: 'aided',
          },
          { label: 'Thank you, Ramne.' },
        ],
      },
      aided: {
        id: 'aided',
        text: '“On Level 3, rotate the stone naga statue’s head at Garath Primo’s altar—that drops the hidden wall to Explictica’s flooded throne!”',
        choices: [
          {
            label: 'Wizard-to-Wizard: Copy Invisibility from Ramne’s travelling grimoire',
            tag: 'Learn Lv 2 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'invisibility' },
            effects: [{ type: 'teach_spell', spellId: 'invisibility' }],
            nextNodeId: 'taught_ramne',
          },
          {
            label: 'Wizard-to-Wizard: Copy Dispel Magic from Ramne’s travelling grimoire',
            tag: 'Learn Lv 3 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'dispel-magic' },
            effects: [{ type: 'teach_spell', spellId: 'dispel-magic' }],
            nextNodeId: 'taught_ramne',
          },
          { label: 'Invaluable counsel!' },
        ],
      },
      taught_ramne: {
        id: 'taught_ramne',
        text: 'Ramne grins as Whiskers perches on your inkwell. “There—written cleanly in your book! Use it well against Explictica’s dark sorcery!”',
        choices: [{ label: 'Thank you, Ramne!' }],
      },
    },
  },

  n1_cirilli_prisoner: {
    id: 'n1_cirilli_prisoner',
    name: 'Cirilli Finla',
    title: 'Caged Orlane Villager',
    sprite: 'halfling',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: '“Please—unlock this cage! I overheard Abramo whispering to the monster in the swamp: her name is Explictica Defilus, a great serpent with a woman’s face! Here—take the silver coin I hid in my hem!”',
        choices: [
          {
            label: 'Free Cirilli and guide her toward the safe house.',
            tag: '+60 GP · Clue',
            tone: 'gold',
            condition: { notFlag: 'n1_cirilli_freed' },
            effects: [
              { type: 'set_flag', key: 'n1_cirilli_freed', value: true },
              { type: 'give_gold', amount: 60 },
              { type: 'log', text: 'Cirilli Finla is freed (+60 GP gratitude purse) and confirms Explictica Defilus’s name!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Hold on, we’re clearing the temple.' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Free the other villagers in the Cells of the Doomed beneath the Rushmoors—they refused to bow to the Naga!”',
        choices: [{ label: 'We won’t leave them behind.' }],
      },
    },
  },

  n1_belba_ollwin: {
    id: 'n1_belba_ollwin',
    name: 'Belba & Ollwin Cralloon',
    title: 'Innkeepers (#25 Slumbering Serpent)',
    sprite: 'halfling',
    attitude: 'Friendly',
    townId: 'orlane',
    buildingId: 'tavern',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'liberated' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Warm firelight and the aroma of spiced Orlane Special wine greet you inside the Inn of the Slumbering Serpent. Belba wipes down the oak bar while Ollwin leans close. “Thank goodness you came here instead of the Golden Grain! Something rotten has infected Orlane—folks go missing for a week and return stiff as puppets.”',
        choices: [
          {
            label: 'Ask Ollwin who in Orlane can still be trusted.',
            nextNodeId: 'trusted_list',
          },
          {
            label: 'Ask about the strange hermit Mayor Zakarias mentioned.',
            nextNodeId: 'about_ramne',
          },
          { label: 'Pour us a glass of Orlane Special—we’re staying here.' },
        ],
      },
      trusted_list: {
        id: 'trusted_list',
        text: 'Belba lowers her voice. “Trust Mayor Ormond (#10), Kilian at the Livery Stable (#8), Alan & Marieke Clayborn up the north road (#23), and dear Vilma Merridie (#20) east of the stream. Steer clear of Bertram at the Golden Grain (#6), Constable Grover (#2), and the Hill Temple (#21) after sundown!”',
        choices: [
          { label: 'And what about the hermit in the western Elm Grove?', nextNodeId: 'about_ramne' },
          { label: 'Good to know—we’ll watch our backs.' },
        ],
      },
      about_ramne: {
        id: 'about_ramne',
        text: 'Ollwin shakes his head firmly. “Old Ramne (#27) in the Elm Grove west of the bridge is eccentric, aye, but he buys his tea and parchment right here—he’s NO cultist! In fact, his sharp-eyed weasel Whiskers has been tracking scaly beasts slipping out of town toward the Rushmoors. Go talk to him!”',
        choices: [{ label: 'We’ll head west into the Elm Grove right away.' }],
      },
      liberated: {
        id: 'liberated',
        text: 'Belba uncorks a dusty reserve bottle of Orlane Special with a radiant grin! “Every glass tonight is on the house for the heroes who broke the Naga’s charm over Orlane!”',
        choices: [{ label: 'Cheers to a free Orlane!' }],
      },
    },
  },

  n1_bertram_beswill: {
    id: 'n1_bertram_beswill',
    name: 'Bertram Beswill',
    title: 'Innkeeper (#6 Golden Grain Inn)',
    sprite: 'thief',
    attitude: 'Wary',
    townId: 'orlane',
    buildingId: 'cottage_4',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
      { condition: { flag: 'n1_golden_grain_exposed' }, nodeId: 'exposed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Behind the dimly lit bar of the Golden Grain Inn stands a thin, overly eager innkeeper. For a split second, his right palm brushes his forehead in a strange gesture. “Ah—wealthy travelers! Welcome! My cook Snigrot just tapped a complimentary cask of our finest dark ale, and we have private rooms in the back…”',
        choices: [
          {
            label: 'Examine the “complimentary” tankard carefully before drinking.',
            tag: 'Investigate',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'n1_golden_grain_exposed', value: true },
              {
                type: 'log',
                text: 'CLUE! Bitter sleep-sedative coats the rim of Bertram’s house ale—and muddy boot-tracks lead straight into the back room toward a loose rug hiding a Cellar Trapdoor!',
                tone: 'gold',
              },
            ],
            nextNodeId: 'sniffed_ale',
          },
          {
            label: 'Subtly press your right palm to your forehead to bluff him.',
            tag: 'Cult Sign Bluff',
            tone: 'magic',
            effects: [
              { type: 'set_flag', key: 'n1_golden_grain_exposed', value: true },
              {
                type: 'log',
                text: 'CULT SIGN LEARNED! Your palm-to-forehead bluff fools Bertram—he points straight to the rug-hidden Cellar Trapdoor in the back room leading to Snigrot’s tunnels!',
                tone: 'magic',
              },
            ],
            nextNodeId: 'bluffed',
          },
          { label: 'No thanks—we’re lodging at the Slumbering Serpent.' },
        ],
      },
      sniffed_ale: {
        id: 'sniffed_ale',
        text: 'A faint, chalky bitterness hangs over the foam—a potent sleep-draught! Bertram’s smile vanishes into a cold hiss as he backs away from the east backroom door. “Meddling fools… Abramo and Derek Desleigh will hear of this!”',
        choices: [{ label: 'Check the rug-hidden Cellar Trapdoor in the east backroom!' }],
      },
      bluffed: {
        id: 'bluffed',
        text: 'Bertram’s eyes widen in reverent relief. “Forgive me, brethren! I didn’t know High Cleric Abramo sent reinforcements! The rug-hidden Cellar Trapdoor in the northeast backroom right through that archway leads straight down to Snigrot’s tunnels—and remember the palm-to-forehead sign for the Temple’s undead guards!”',
        choices: [{ label: 'Nod silently and head into the backroom.' }],
      },
      exposed: {
        id: 'exposed',
        text: 'Bertram glares sullenly behind the bar. Through the east doorway lies the loose rug covering the Cellar Trapdoor down into Snigrot & Derek Desleigh’s ambush tunnels.',
        choices: [{ label: 'Head for the backroom trapdoor.' }],
      },
      freed: {
        id: 'freed',
        text: 'With Explictica Defilus dead, the Golden Grain stands seized under Mayor Ormond’s guard—never again will travelers be drugged and abducted from its beds.',
        choices: [{ label: 'Good riddance.' }],
      },
    },
  },

  n1_temple_front_door: {
    id: 'n1_temple_front_door',
    name: 'Temple of Merikka (#21 Hilltop Doors)',
    title: 'Corrupted Cult Stronghold',
    sprite: 'cleric',
    attitude: 'Hostile',
    townId: 'orlane',
    nodes: {
      root: {
        id: 'root',
        text: 'Heavy granite walls crown the twenty-foot northeast hill of Orlane. Through the tall bronze front doors of the Temple of Merikka drift sickly-sweet dark incense, low chanting, and the low growl of chained wolves. High Cleric Abramo, Misha Devi, and their Reptile Cult hold the sanctuary—and captive villagers—within!',
        choices: [
          {
            label: 'Push open the bronze doors and storm the Temple of Merikka!',
            tag: 'Enter N1 Sanctum',
            tone: 'gold',
            effects: [{ type: 'descend_dungeon', dungeonId: 'orlane_cult_hq', depth: 1 }],
          },
          { label: 'Step back down the hill and prepare first.' },
        ],
      },
    },
  },

  n1_constable_grover: {
    id: 'n1_constable_grover',
    name: 'Constable Grover Ruskadal',
    title: 'Village Constable (#2 Quarters)',
    sprite: 'fighter',
    attitude: 'Wary',
    townId: 'orlane',
    buildingId: 'watch',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Constable Grover Ruskadal sits beside two stony-faced visitors—Donavan Allard and Hulbar Onfre. As you enter, Allard briefly touches his right palm to his forehead. Grover scowls. “Orlane has no need of armed busybodies poking around farms and temples. Take your coin, sleep at the Golden Grain, and move on by dawn.”',
        choices: [
          {
            label: 'Ask why villagers keep vanishing in the night.',
            nextNodeId: 'deflect',
          },
          { label: 'We’ll keep the peace, Constable.' },
        ],
      },
      deflect: {
        id: 'deflect',
        text: '“Wild rumors from drunken millers and cowardly widows!” Grover snaps too quickly, his eyes strangely glassy. “Nothing is wrong in Orlane. Leave High Cleric Abramo and the Temple of Merikka in peace—or spend the night in my cells.”',
        choices: [{ label: 'Clearly the Constable is compromised.' }],
      },
      freed: {
        id: 'freed',
        text: 'Grover holds his throbbing head in his hands, pale with shame. “By the gods… that serpent’s eyes held my mind like iron chains! Thank you for breaking her spell—I owe Orlane a lifetime of penance.”',
        choices: [{ label: 'You’re free now, Constable.' }],
      },
    },
  },

  n1_kilian_gade: {
    id: 'n1_kilian_gade',
    name: 'Kilian Gade',
    title: 'Liveryman (#8 Livery Stable)',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'orlane',
    buildingId: 'stables',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Affable liveryman Kilian Gade brushes down a chestnut mare while keeping one eye on the main road. “Need a sturdy pack mule or treasure cart? I’m your man—just don’t board yourselves at the Golden Grain next door! Half the folks who lodge there leave before sunrise… without their horses!”',
        choices: [
          {
            label: 'Ask what else he has noticed from the stables.',
            nextNodeId: 'clue',
          },
          { label: 'Thanks for the warning, Kilian.' },
        ],
      },
      clue: {
        id: 'clue',
        text: 'Kilian glances across the road at the Village Store (#12). “Two months back, old Finla and his whole family vanished for two full weeks. When they came back, they barely spoke—except to ask strangers nosy questions—and their daughter Cirilli hasn’t been seen since. Something awful happened to them.”',
        choices: [{ label: 'We’ll find Cirilli and uncover the truth.' }],
      },
      freed: {
        id: 'freed',
        text: 'Kilian beams, slapping a mule’s flank. “Folks are laughing in the road again, and old Finla’s weeping tears of joy over his daughter! Best horses and carts in the Borderlands are always ready for you!”',
        choices: [{ label: 'Glad to see Orlane smiling again.' }],
      },
    },
  },

  n1_storekeeper_finla: {
    id: 'n1_storekeeper_finla',
    name: 'Finla the Storekeeper',
    title: 'Merchant (#12 Village Store)',
    sprite: 'halfling',
    attitude: 'Wary',
    townId: 'orlane',
    buildingId: 'outfitter',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'The hollow-eyed storekeeper presses his right palm briefly to his brow while you hear the faint click of a crossbow behind the back curtain. “Supplies, yes… torches, rope, rations. Tell me, strangers—how many are in your band, and which inn will you be sleeping at tonight?”',
        choices: [
          {
            label: 'Ask casually where his daughter Cirilli is.',
            nextNodeId: 'cirilli',
          },
          { label: 'Just browsing the shelves—never mind.' },
        ],
      },
      cirilli: {
        id: 'cirilli',
        text: 'A sudden flicker of anguish cracks his vacant stare before the trance clamps shut again. “Cirilli… is learning obedience at the Temple of Merikka. Buy your gear and go.”',
        choices: [{ label: 'She’s being held prisoner in the Temple!' }],
      },
      freed: {
        id: 'freed',
        text: 'Finla clasps your hands with trembling gratitude. “You broke the monster’s grip and saved my Cirilli! Please—take 15% off every torch, rope, and blade in my shop for as long as I live!”',
        choices: [{ label: 'Just glad your family is whole again.' }],
      },
    },
  },

  n1_haskali_ull: {
    id: 'n1_haskali_ull',
    name: 'Haskali Ull',
    title: 'Jeweler & Moneychanger (#7 Vault)',
    sprite: 'dwarf',
    attitude: 'Friendly',
    townId: 'orlane',
    buildingId: 'bank',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Haskali Ull weighs silver coins behind an iron grille while his guard Erroll Rocktyn stands watch. “Your gold is safe in my vault, friends—though keep your voices down around my clerk Wylie Dunn. Ever since the vanishings started, I’ve caught Wylie sneaking toward the Golden Grain after dark.”',
        choices: [{ label: 'We’ll keep an eye on Wylie Dunn.' }],
      },
      freed: {
        id: 'freed',
        text: '“Wylie bolted into the woods the moment the cult fell—good riddance! Your Borderland treasure is safer than ever in Orlane’s vault.”',
        choices: [{ label: 'Thank you, Haskali.' }],
      },
    },
  },

  n1_vilma_merridie: {
    id: 'n1_vilma_merridie',
    name: 'Vilma Merridie',
    title: 'Devout Widow (#20 East Bank Cottage)',
    sprite: 'cleric',
    attitude: 'Friendly',
    townId: 'orlane',
    buildingId: 'apothecary',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Elderly Vilma Merridie tends dried willow-bark and healing herbs beside a small bronze sheaf of Merikka. “Bless you, travelers—my cottage sits right beneath the Temple hill (#21), and what I’ve seen in the moonlight makes my blood run cold.”',
        choices: [
          {
            label: 'Ask what she witnessed at the Temple of Merikka.',
            tag: 'Key Witness Clue',
            tone: 'gold',
            effects: [
              {
                type: 'log',
                text: 'EYEWITNESS CLUE (Vilma Merridie): Crested, scaly troglodytes scale the Temple of Merikka walls at night—and Abramo & Misha Devi vanished for a week a year ago before turning wicked!',
                tone: 'gold',
              },
            ],
            nextNodeId: 'witness',
          },
          { label: 'Stay safe behind your shutters, Vilma.' },
        ],
      },
      witness: {
        id: 'witness',
        text: '“A year ago, High Cleric Abramo and young Misha Devi disappeared for seven days—when they returned, they stopped preaching Merikka’s kindness! Three nights ago, I saw hunched, crested lizard-beasts scaling the Temple’s stone terrace wall in the dark! Stock up on antidotes before climbing that hill!”',
        choices: [{ label: 'Troglodytes inside the Temple—thank you, Vilma!' }],
      },
      freed: {
        id: 'freed',
        text: 'Vilma wipes joyful tears from her eyes. “True Merikka smiles upon Orlane once more! May every herb and poultice in my garden keep your band strong.”',
        choices: [{ label: 'Merikka’s blessings on you, Vilma.' }],
      },
    },
  },

  n1_alan_clayborn: {
    id: 'n1_alan_clayborn',
    name: 'Alan & Marieke Clayborn',
    title: 'Retired Ranger & Fighter (#23 NW Farm)',
    sprite: 'elf',
    attitude: 'Friendly',
    townId: 'orlane',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
      { condition: { flag: 'n1_clayborn_helped' }, nodeId: 'helped' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A broad-shouldered retired ranger and his steel-eyed wife Marieke lean on their split-rail fence along the North Farm Road. “Easy there, travelers—my family hasn’t slept easy since our neighbors north of the pond (#22) vanished for ten days and came back staring straight through us.”',
        choices: [
          {
            label: 'Tell Alan you’re here to root out the Reptile Cult.',
            tag: '+2 Rations · Intel',
            tone: 'gold',
            effects: [
              { type: 'set_flag', key: 'n1_clayborn_helped', value: true },
              { type: 'give_rations', amount: 2 },
              {
                type: 'log',
                text: 'Alan & Marieke Clayborn share trail rations (+2 Rations) and report scaly reptile tracks leading east toward the Rushmoors!',
                tone: 'good',
              },
            ],
            nextNodeId: 'helped',
          },
          { label: 'Keep your swords close—we’re investigating.' },
        ],
      },
      helped: {
        id: 'helped',
        text: 'Alan nods grimly. “Take these salt-pork rations for the marsh. I tracked heavy scaly prints east of the village straight into the Rushmoors dike—watch for crocodiles and troglodyte ambushers! And ignore the Mayor’s suspicion of old Ramne (#27)—that wizard’s on our side.”',
        choices: [{ label: 'We’ll put your scouting to good use, Alan.' }],
      },
      freed: {
        id: 'freed',
        text: 'Alan and Marieke salute you with bright grins. “Fine work—reminds us of our own adventuring days! Orlane’s fields can finally grow in peace.”',
        choices: [{ label: 'Well met, fellow rangers!' }],
      },
    },
  },

  n1_dorian_llywillan: {
    id: 'n1_dorian_llywillan',
    name: 'Dorian & Llywillan',
    title: 'Elven Scouts (#9 Cottage)',
    sprite: 'elf',
    attitude: 'Friendly',
    townId: 'orlane',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Two sharp-eyed elves in forest-green cloaks keep watch between their small cottage and Mayor Ormond’s manor. Dorian whispers: “Mayor Zakarias brought us in quietly to trace the disappearances. Are you truly hunting the cult—or working for Abramo?”',
        choices: [
          {
            label: 'Share what you’ve uncovered and ask for their full suspect list.',
            tag: 'Cult Dossier',
            tone: 'gold',
            effects: [
              {
                type: 'log',
                text: 'ELVEN INTEL (Dorian & Llywillan): Confirmed cult strongholds in Orlane are #2 Constable’s Quarters, #6 Golden Grain Inn, #12 Village Store, #15 Blacksmith, and #21 Temple of Merikka!',
                tone: 'gold',
              },
            ],
            nextNodeId: 'dossier',
          },
          { label: 'Keep watching the Mayor’s back—we’ll handle the rest.' },
        ],
      },
      dossier: {
        id: 'dossier',
        text: 'Llywillan ticks off fingers grimly. “Our night-watches confirmed five compromised locations: Constable Grover (#2), the Golden Grain Inn (#6), Finla’s Village Store (#12), the raging Blacksmith (#15), and above all the Temple of Merikka (#21). Hit the Golden Grain cellar or the Temple sanctum—and watch the boarded-up Foaming Mug (#16) east of the bridge!”',
        choices: [{ label: 'Every piece of the puzzle fits together.' }],
      },
      freed: {
        id: 'freed',
        text: 'Dorian bows gracefully. “Our contract with Mayor Ormond ends in triumph thanks to your steel. Safe roads to you, champions of Orlane!”',
        choices: [{ label: 'May your trails stay clear.' }],
      },
    },
  },

  n1_kenton_miller: {
    id: 'n1_kenton_miller',
    name: 'Kenton Miller',
    title: 'Village Miller (#26 Pond Dam)',
    sprite: 'dwarf',
    attitude: 'Friendly',
    townId: 'orlane',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Flour-dusted Kenton Miller leans by his creaking waterwheel overlooking the Central Mill Pond. “Keep your boots away from the Golden Grain (#6), friends. Twice this week I’ve seen hooded lanterns bobbing behind Bertram’s back door past midnight—and heard muffled cries carried east toward the swamp!”',
        choices: [{ label: 'We’ll check behind the Golden Grain.' }],
      },
      freed: {
        id: 'freed',
        text: '“The millwheel turns easy now—no more hooded lanterns creeping along my pond bank at midnight! Bless your company!”',
        choices: [{ label: 'Happy grinding, Kenton.' }],
      },
    },
  },

  n1_galen_weaver: {
    id: 'n1_galen_weaver',
    name: 'Galen Weaver',
    title: 'Friendly Newlywed (#5 West Crossroads)',
    sprite: 'halfling',
    attitude: 'Friendly',
    townId: 'orlane',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A young weaver steps quickly from his loom-cottage at the West Crossroads and tugs your sleeve. “Psst! New in Orlane? Whatever you do, cross the West Bridge north to the Slumbering Serpent (#25)—do NOT drink or sleep at the Golden Grain Inn (#6) right across this lane! Folks who check in there don’t come back the same!”',
        choices: [{ label: 'Good warning—we’ll head north over the bridge.' }],
      },
      freed: {
        id: 'freed',
        text: '“My wife and I finally unbarred our shutters last night! Thank you for saving our home!”',
        choices: [{ label: 'Wishing you both a peaceful life.' }],
      },
    },
  },

  n1_blacksmith_charmed: {
    id: 'n1_blacksmith_charmed',
    name: 'Orlane Giant Smith',
    title: 'Blacksmith (#15 East Bridge)',
    sprite: 'dwarf',
    attitude: 'Wary',
    townId: 'orlane',
    buildingId: 'blacksmith',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'A towering, soot-streaked blacksmith hammers a red-hot bar with terrifying, twitching fury, veins bulging at his temples. “WHAT DO YOU WANT?! State your coin for forging or GET OUT OF MY SHOP before I lose my temper!” (His hand jerks toward his forehead in the cult’s telltale sign.)',
        choices: [{ label: 'Leave the unhinged smith to his anvil.' }],
      },
      freed: {
        id: 'freed',
        text: 'The giant smith sets down his hammer with genuine warmth, his unnatural rage completely gone. “Forgive how I barked at you earlier—that foul serpent’s magic felt like hot irons behind my eyes. Bring me your dullest blades and I’ll temper them proud!”',
        choices: [{ label: 'Glad you’re yourself again, friend.' }],
      },
    },
  },

  n1_carpenter_charmed: {
    id: 'n1_carpenter_charmed',
    name: 'Orlane Carpenter',
    title: 'Woodworker (#14 East Crossroads)',
    sprite: 'fighter',
    attitude: 'Wary',
    townId: 'orlane',
    buildingId: 'carpenter',
    entryRules: [
      { condition: { questStatus: { questId: 'quest_n1_reptile_god', status: 'claimed' } }, nodeId: 'freed' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: 'Surrounded by oddly crooked, shoddy new stools—a stark contrast to his older masterwork shelves—the dazed carpenter stares blankly at his saw. “Everything is fine… my children are safe with the Great One in the marsh… please leave.”',
        choices: [{ label: 'Another fresh victim of the Naga’s charm…' }],
      },
      freed: {
        id: 'freed',
        text: '“My children are back from the Rushmoors cells! I’ll rebuild every splintered shutter in Orlane with steady hands again—thank you!”',
        choices: [{ label: 'Be well, carpenter.' }],
      },
    },
  },

  n1_foaming_mug_tracks: {
    id: 'n1_foaming_mug_tracks',
    name: 'Boarded-Up Foaming Mug Inn (#16)',
    title: 'Abandoned Ruin (East Crossroads)',
    sprite: 'thief',
    attitude: 'Neutral',
    townId: 'orlane',
    nodes: {
      root: {
        id: 'root',
        text: 'Nailed planks seal the shattered windows of the old Foaming Mug Inn. Peering between loose cellar boards reveals muddy, webbed three-toed tracks and a sharp, sickening reptilian stench—troglodyte abductors have been using this abandoned cellar as a midnight staging ground!',
        choices: [
          {
            label: 'Log the troglodyte staging tracks.',
            tag: 'Clue',
            tone: 'gold',
            effects: [
              {
                type: 'log',
                text: 'CLUE (#16 Foaming Mug Ruin): Webbed troglodyte tracks lead from the abandoned cellar straight east toward the Rushmoors swamp!',
                tone: 'gold',
              },
            ],
          },
          { label: 'Step back onto the road.' },
        ],
      },
    },
  },

  n1_orlane_captives: {
    id: 'n1_orlane_captives',
    name: 'Orlane Captives',
    title: 'Prisoners in the Cells of the Doomed',
    sprite: 'fighter',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A Hookhill merchant and three bruised villagers grip the rusted bars. “We resisted the cult and they threw us here for the reptiles! Break the lock and take the merchant’s hidden purse!”',
        choices: [
          {
            label: 'Break the cell locks and escort them to the stairs.',
            tag: '+180 GP · +8 HP',
            tone: 'gold',
            condition: { notFlag: 'n1_captives_freed' },
            effects: [
              { type: 'set_flag', key: 'n1_captives_freed', value: true },
              { type: 'give_gold', amount: 180 },
              { type: 'heal_party', amount: 8 },
              { type: 'log', text: 'You rescue the Cells of the Doomed captives (+180 GP gratitude purse, +8 HP rally)!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Stay quiet till we slay the Naga.' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Explictica lies just beyond Garath Primo’s rotating naga statue! May the gods guide your steel!”',
        choices: [{ label: 'Run for Orlane!' }],
      },
    },
  },

  // =========================================================================
  // X2: CASTLE AMBER — TOWN QUEST GIVER & DUNGEON NPCS
  // =========================================================================
  x2_gerard_troubadour: {
    id: 'x2_gerard_troubadour',
    name: 'Gérard de l’Automne',
    title: 'Mist-Touched Glantrian Troubadour (X2)',
    sprite: 'elf',
    attitude: 'Friendly',
    townId: 'specularum',
    buildingId: 'tavern',
    questIds: ['quest_x2_silver_keys', 'quest_x2_curse_of_amber'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_x2_curse_of_amber', status: 'completed' } }, nodeId: 'tomb_turnin' },
      { condition: { questStatus: { questId: 'quest_x2_silver_keys', status: 'completed' } }, nodeId: 'keys_turnin' },
      { condition: { questStatus: { questId: 'quest_x2_curse_of_amber', status: 'claimed' } }, nodeId: 'all_done' },
      { condition: { questStatus: { questId: 'quest_x2_silver_keys', status: 'claimed' } }, nodeId: 'offer_tomb' },
      { condition: { questStatus: { questId: 'quest_x2_silver_keys', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“A choking Gray Mist has swallowed a hill road west of Specularum, manifesting the cursed Château d’Amberville! Brave the mad House of Amber, gather the Silver Keys, and shatter the Amber Golem at the Gate to Averoigne for 850 GP and a Displacer Cloak!”',
        choices: [
          {
            label: 'Mark Castle Amber on our map—we’ll brave the Gray Mist!',
            tag: 'Accept X2 Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_x2_silver_keys' }],
            nextNodeId: 'accepted',
          },
          { label: 'That sounds delightfully lethal—let us prepare first.' },
        ],
      },
      accepted: {
        id: 'accepted',
        text: '“Beware the ghostly banquet, the glass-domed Indoor Forest, and mad cousins Richard, Simon, and Catherine! Seek out dog-headed Claude Amber in the East Library—he alone remains sane.”',
        choices: [{ label: 'Into the Gray Mist!' }],
      },
      active: {
        id: 'active',
        text: '“Shatter the Amber Golem guarding the Gate of the Silver Keys on Level 2 of Castle Amber to open the road into Averoigne!”',
        choices: [{ label: 'We’ll break through.' }],
      },
      keys_turnin: {
        id: 'keys_turnin',
        text: '“You bested the Amber Golem and crossed into medieval Averoigne! Claim 850 GP and the Amberville Displacer Cloak—now only the Tomb of Stephen Amber remains!”',
        choices: [
          {
            label: 'Claim Reward (850 GP + Displacer Cloak)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_x2_silver_keys' }],
            nextNodeId: 'offer_tomb',
          },
        ],
      },
      offer_tomb: {
        id: 'offer_tomb',
        text: '“Claim the Enchanted Sword of Sylaire, Viper Mirror, and Ring of Eibon across Averoigne (Floor 3), conquer the Elemental Tomb (Floor 4), and slay the Five-Headed Hydra guarding Prince Stephen’s Crypt for 2,000 GP and Prince Stephen’s Sovereign Ring +3!”',
        choices: [
          {
            label: 'We’ll conquer Averoigne and break Prince Stephen’s curse!',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_x2_curse_of_amber', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_x2_curse_of_amber' }],
            nextNodeId: 'tomb_active',
          },
          { label: 'We’ll sharpen our blades first.' },
        ],
      },
      tomb_active: {
        id: 'tomb_active',
        text: '“Mind the Sleeping Blue Dragon in the Tomb’s outer vault and burn the assassination tapestry beside Stephen’s casket once the Five-Headed Hydra falls!”',
        choices: [{ label: 'House Amber shall be freed.' }],
      },
      tomb_turnin: {
        id: 'tomb_turnin',
        text: '“The Gray Mist has lifted and Prince Stephen Amber walks free! Troubadours from Glantri to Specularum sing your saga—take 2,000 GP and Stephen’s Sovereign Ring +3!”',
        choices: [
          {
            label: 'Claim Reward (2,000 GP + Stephen’s Ring +3)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_x2_curse_of_amber' }],
            nextNodeId: 'all_done',
          },
        ],
      },
      all_done: {
        id: 'all_done',
        text: '“No finer ballad has ever been sung in the Golden Griffin than the Liberation of Château d’Amberville!”',
        choices: [{ label: 'Play on, Gérard.' }],
      },
    },
  },

  x2_madeline_amber: {
    id: 'x2_madeline_amber',
    name: 'Madeline Amber',
    title: 'Entombed Sister of Charles',
    sprite: 'fighter',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A pale noblewoman bursts gasping from a bricked-up chapel alcove! “My mad brother Charles buried me alive during a cataleptic trance! Take my gold brooch and steer clear of Simon’s sanctum!”',
        choices: [
          {
            label: 'Help Madeline recover and accept her gratitude.',
            tag: '+150 GP · +8 HP',
            tone: 'gold',
            condition: { notFlag: 'x2_madeline_freed' },
            effects: [
              { type: 'set_flag', key: 'x2_madeline_freed', value: true },
              { type: 'give_gold', amount: 150 },
              { type: 'heal_party', amount: 8 },
              { type: 'log', text: 'Madeline Amber gifts you 150 GP and tends your wounds (+8 HP)!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Catch your breath, Lady Madeline.' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“My cousin Claude in the East Library still keeps his wits—he holds the scroll that explains how to escape the Gray Mist!”',
        choices: [{ label: 'We’ll find Claude.' }],
      },
    },
  },

  x2_claude_amber: {
    id: 'x2_claude_amber',
    name: 'Claude Amber',
    title: 'Dog-Headed Scholar of House Amber',
    sprite: 'cleric',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'x2_claude_scroll' }, nodeId: 'given' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A courteous gentleman with the noble head of a hound bows over ancient tomes. “Ah—sane visitors! Take Scroll #3 and my master key to the Gate of the Silver Keys. Beyond lies Averoigne, where four relics summon Prince Stephen’s Tomb!”',
        choices: [
          {
            label: 'Accept Scroll #3 and Claude’s Silver Key.',
            tag: 'Get Key · +10 HP',
            tone: 'magic',
            condition: { notFlag: 'x2_claude_scroll' },
            effects: [
              { type: 'set_flag', key: 'x2_claude_scroll', value: true },
              { type: 'give_key', id: 'bp_key_x2_chapel_dungeons_f2', name: 'Silver Key of Amberville' },
              { type: 'heal_party', amount: 10 },
              { type: 'log', text: 'Claude Amber grants you the Silver Key of Amberville and restorative tea (+10 HP)!', tone: 'magic' },
            ],
            nextNodeId: 'given',
          },
          { label: 'Thank you, Lord Claude.' },
        ],
      },
      given: {
        id: 'given',
        text: '“Shatter the Amber Golem in the southeast dungeon to enter Averoigne—then seek Gaspard du Nord at the Inn of Bonne Jouissance!”',
        choices: [
          {
            label: 'Study Mirror Image from Claude’s East Library shelves',
            tag: 'Learn Lv 2 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'mirror-image' },
            effects: [{ type: 'teach_spell', spellId: 'mirror-image' }],
            nextNodeId: 'taught_claude',
          },
          {
            label: 'Study Haste from Claude’s East Library shelves',
            tag: 'Learn Lv 3 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'haste' },
            effects: [{ type: 'teach_spell', spellId: 'haste' }],
            nextNodeId: 'taught_claude',
          },
          { label: 'We’ll break your family’s curse.' },
        ],
      },
      taught_claude: {
        id: 'taught_claude',
        text: 'Claude bows politely as you copy the House Amber notation. “May Glantrian craft serve you better than it served my cousins!”',
        choices: [{ label: 'Well met, Lord Claude.' }],
      },
    },
  },

  x2_gaspard_du_nord: {
    id: 'x2_gaspard_du_nord',
    name: 'Gaspard du Nord',
    title: 'Alchemist of Vyones (Bonne Jouissance)',
    sprite: 'magic-user',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'x2_gaspard_supplied' }, nodeId: 'supplied' }],
    nodes: {
      root: {
        id: 'root',
        text: '“Outlanders from Château d’Amberville! My former master Nathaire marches a hundred-foot Colossus on Vyones—take my black-powder alchemical vials, topple the Colossus, slay werewolf Malachie at Sylaire, and claim the Ring of Eibon from Périgon Abbey!”',
        choices: [
          {
            label: 'Take Gaspard’s alchemical supplies and healing draught.',
            tag: '+12 HP · +3 Torches',
            tone: 'magic',
            condition: { notFlag: 'x2_gaspard_supplied' },
            effects: [
              { type: 'set_flag', key: 'x2_gaspard_supplied', value: true },
              { type: 'heal_party', amount: 12 },
              { type: 'give_torches', amount: 3 },
              { type: 'give_key', id: 'bp_key_x2_averoigne_f3', name: 'Averoigne Ritual Seal' },
              { type: 'log', text: 'Gaspard outfits your party (+12 HP, +3 Torches, Ritual Seal to Stephen’s Tomb)!', tone: 'magic' },
            ],
            nextNodeId: 'supplied',
          },
          { label: 'We’ll break the siege of Vyones.' },
        ],
      },
      supplied: {
        id: 'supplied',
        text: '“Once you hold the Sword of Sylaire, Viper Mirror, and Ring of Eibon, the shimmering portal in the southeast opens straight into Stephen Amber’s Tomb!”',
        choices: [
          {
            label: 'Exchange arcane notes: Learn Fireball (100 GP alchemical ink)',
            tag: 'Learn Lv 3 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'fireball', minGold: 100 },
            effects: [
              { type: 'spend_gold', amount: 100 },
              { type: 'teach_spell', spellId: 'fireball' },
            ],
            nextNodeId: 'taught_gaspard',
          },
          {
            label: 'Exchange arcane notes: Learn Prot. from Normal Missiles (100 GP ink)',
            tag: 'Learn Lv 3 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'prot-normal-missiles', minGold: 100 },
            effects: [
              { type: 'spend_gold', amount: 100 },
              { type: 'teach_spell', spellId: 'prot-normal-missiles' },
            ],
            nextNodeId: 'taught_gaspard',
          },
          { label: 'For Averoigne!' },
        ],
      },
      taught_gaspard: {
        id: 'taught_gaspard',
        text: 'Gaspard seals your parchment with red Averoigne wax. “A fine trade between scholars—may it burn Nathaire’s abominations to ash!”',
        choices: [{ label: 'Thank you, Gaspard!' }],
      },
    },
  },

  x2_stephen_amber: {
    id: 'x2_stephen_amber',
    name: 'Prince Stephen Amber',
    title: 'Freed Sovereign of House D’Amberville',
    sprite: 'magic-user',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'Warm amber light floods the crypt as the assassination tapestry turns to ash. Prince Stephen rises from his mahogany casket! “My treacherous kin’s coup is undone! Take my Royal Gratitude Purse and the Sovereign Ring—you are heroes of Glantri and Averoigne!”',
        choices: [
          {
            label: 'Accept Prince Stephen’s royal blessing and treasure.',
            tag: '+500 GP · Full Rally',
            tone: 'gold',
            condition: { notFlag: 'x2_stephen_blessed' },
            effects: [
              { type: 'set_flag', key: 'x2_stephen_blessed', value: true },
              { type: 'give_gold', amount: 500 },
              { type: 'heal_party', amount: 25 },
              { type: 'log', text: 'Prince Stephen Amber’s amber aura restores your party (+25 HP) and bestows 500 GP in antique jewels!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'It was an honor, Your Highness.' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“Return to Specularum and tell Gérard de l’Automne the Gray Mist has vanished forever!”',
        choices: [{ label: 'Farewell, Prince Stephen!' }],
      },
    },
  },

  // =========================================================================
  // I1: DWELLERS OF THE FORBIDDEN CITY — TOWN QUEST GIVER & DUNGEON NPCS
  // =========================================================================
  i1_chief_kalo: {
    id: 'i1_chief_kalo',
    name: 'Chief Kalo',
    title: 'Jungle Village Elder (I1)',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'kota_hutan',
    buildingId: 'tavern',
    questIds: ['quest_i1_forbidden_cartel', 'quest_i1_serpent_god'],
    entryRules: [
      { condition: { questStatus: { questId: 'quest_i1_serpent_god', status: 'completed' } }, nodeId: 'serpent_turnin' },
      { condition: { questStatus: { questId: 'quest_i1_forbidden_cartel', status: 'completed' } }, nodeId: 'horan_turnin' },
      { condition: { questStatus: { questId: 'quest_i1_serpent_god', status: 'claimed' } }, nodeId: 'all_done' },
      { condition: { questStatus: { questId: 'quest_i1_forbidden_cartel', status: 'claimed' } }, nodeId: 'offer_serpent' },
      { condition: { questStatus: { questId: 'quest_i1_forbidden_cartel', status: 'active' } }, nodeId: 'active' },
    ],
    nodes: {
      root: {
        id: 'root',
        text: '“Serpent-men and Tasloi raiders from the Forbidden City in the northern rift valley stole our trade caravans—and abducted my son Zura! Break Archmage Horan’s cartel inside the mountain ruins for 1,100 GP and Horan’s Jewel of Flawlessness!”',
        choices: [
          {
            label: 'Mark the Forbidden City on our map—we’ll shatter the cartel!',
            tag: 'Accept I1 Quest',
            tone: 'gold',
            effects: [{ type: 'accept_quest', questId: 'quest_i1_forbidden_cartel' }],
            nextNodeId: 'accepted',
          },
          { label: 'We’ll gather antidotes and rations first.' },
        ],
      },
      accepted: {
        id: 'accepted',
        text: '“Three rival powers infest the valley: Tasloi and Bugbears in the ruins, King Groak’s Bullywugs and their Pan Lung dragon in the lake, and Archmage Horan with the Yuan-Ti in the inner sanctum!”',
        choices: [{ label: 'We’ll find your son, Chief Kalo.' }],
      },
      active: {
        id: 'active',
        text: '“Archmage Horan commands the raider cartel from his restored estate on Floor 4 of the Forbidden City. Bring him down!”',
        choices: [{ label: 'On our way.' }],
      },
      horan_turnin: {
        id: 'horan_turnin',
        text: '“Horan’s cartel is broken! Take 1,100 GP and the Jewel of Flawlessness—now finish the Yuan-Ti Matriarch and bring my son Zura home from the Hall of the Serpent God!”',
        choices: [
          {
            label: 'Claim Reward (1,100 GP + Jewel of Flawlessness)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_i1_forbidden_cartel' }],
            nextNodeId: 'offer_serpent',
          },
        ],
      },
      offer_serpent: {
        id: 'offer_serpent',
        text: '“The Yuan-Ti Abomination Matriarch prepares a dark sacrifice in the Amphitheatre (Floor 4). Slay her to save Zura and our allied villages will award 1,800 GP and the Pan Lung’s Sunken Trident +3!”',
        choices: [
          {
            label: 'We’ll slay the Yuan-Ti Matriarch and rescue Zura!',
            tag: 'Accept Quest',
            tone: 'gold',
            condition: { questStatus: { questId: 'quest_i1_serpent_god', status: 'available' } },
            effects: [{ type: 'accept_quest', questId: 'quest_i1_serpent_god' }],
            nextNodeId: 'serpent_active',
          },
          { label: 'We’ll prepare anti-venom first.' },
        ],
      },
      serpent_active: {
        id: 'serpent_active',
        text: '“Bring the Serpent-Bane blade from the Yellow Musk cave if you found it—it bites deep into Yuan-Ti scales!”',
        choices: [{ label: 'Zura will come home alive.' }],
      },
      serpent_turnin: {
        id: 'serpent_turnin',
        text: '“Zura lives, and the serpent-cult’s shadow is lifted from the mountain valley! Accept 1,800 GP and the Sunken Trident +3 with the blood-oath of our people!”',
        choices: [
          {
            label: 'Claim Reward (1,800 GP + Trident +3)',
            tag: 'Complete Quest',
            tone: 'gold',
            effects: [{ type: 'claim_quest', questId: 'quest_i1_serpent_god' }],
            nextNodeId: 'all_done',
          },
        ],
      },
      all_done: {
        id: 'all_done',
        text: '“Southern caravans travel in peace once more, and Zura speaks of your valor by every cookfire.”',
        choices: [{ label: 'Peace to your valley, Chief.' }],
      },
    },
  },

  i1_xorn_trader: {
    id: 'i1_xorn_trader',
    name: 'Shrewd Xorn',
    title: 'Gold-Hungry Fissure Guardian',
    sprite: 'rock_man',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: 'Three rocky arms emerge from the cavern wall, a central mouth clicking eagerly. “Clink-clink! Soft-flesh smells of tasty gold! Feed me 40 GP and I tell you the secret web-bypass past the Tasloi stake-trap!”',
        choices: [
          {
            label: 'Toss 40 GP into its stone maw for safe passage & intel.',
            tag: '40 GP · Parley',
            tone: 'gold',
            condition: { minGold: 40, notFlag: 'i1_xorn_fed' },
            effects: [
              { type: 'spend_gold', amount: 40 },
              { type: 'set_flag', key: 'i1_xorn_fed', value: true },
              { type: 'give_torches', amount: 3 },
              { type: 'log', text: 'The Xorn crunches your gold happily and spits out 3 pitch-dry Torches plus cave directions!', tone: 'gold' },
            ],
            nextNodeId: 'fed',
          },
          { label: 'Keep your stone paws to yourself.' },
        ],
      },
      fed: {
        id: 'fed',
        text: '“Delicious! Look out for the Carrion Crawler chimney east of here, and don’t trust the Aboleth’s shiny illusion bridge!”',
        choices: [{ label: 'Good trade, Xorn.' }],
      },
    },
  },

  i1_shruzgrap: {
    id: 'i1_shruzgrap',
    name: 'Shruzgrap',
    title: 'Scheming Bugbear Rebel',
    sprite: 'bugbear',
    attitude: 'Wary',
    nodes: {
      root: {
        id: 'root',
        text: '“Psst—outsiders! The Boss hogs all the caravan loot and swings a wicked bleeding sword! Put The Boss in the dirt in the east hall and I’ll let you walk out with his Sword of Wounding AND a pouch of silver!”',
        choices: [
          {
            label: 'Accept Shruzgrap’s treacherous intel and advance.',
            tag: 'Parley · +75 GP',
            tone: 'magic',
            condition: { notFlag: 'i1_shruzgrap_deal' },
            effects: [
              { type: 'set_flag', key: 'i1_shruzgrap_deal', value: true },
              { type: 'give_gold', amount: 75 },
              { type: 'log', text: 'Shruzgrap slips you 75 GP in bribe coin and marks The Boss’s flank door!', tone: 'magic' },
            ],
            nextNodeId: 'deal',
          },
          { label: 'We make no pacts with brigands.' },
        ],
      },
      deal: {
        id: 'deal',
        text: '“Strike hard and fast—The Boss keeps a pet warthog and swings like an ogre. Leave the ruins to Shruzgrap after!”',
        choices: [{ label: 'We’ll see who stands.' }],
      },
    },
  },

  i1_aratheas_elf: {
    id: 'i1_aratheas_elf',
    name: 'Aratheas',
    title: 'Stranded Elven Mage',
    sprite: 'elf',
    attitude: 'Friendly',
    entryRules: [{ condition: { flag: 'i1_aratheas_aided' }, nodeId: 'aided' }],
    nodes: {
      root: {
        id: 'root',
        text: 'A haughty high elf adjusts torn emerald robes among the mongrelman rubble. “Finally—civilized company! The mongrelmen fear my spells too much to kill me, yet I need an escort out. Let me mend your wounds and reveal their hidden ring vault!”',
        choices: [
          {
            label: 'Welcome Aratheas’s arcane aid.',
            tag: '+12 HP · Secret Hint',
            tone: 'magic',
            condition: { notFlag: 'i1_aratheas_aided' },
            effects: [
              { type: 'set_flag', key: 'i1_aratheas_aided', value: true },
              { type: 'heal_party', amount: 12 },
              { type: 'log', text: 'Aratheas weaves elven restoration (+12 HP) and points to the hidden Ring of Vitality beside his alcove!', tone: 'magic' },
            ],
            nextNodeId: 'aided',
          },
          { label: 'Stay close until the path clears.' },
        ],
      },
      aided: {
        id: 'aided',
        text: '“Remember: Horan stole the Pan Lung dragon’s iridescent God-Egg and hid it in his Lily Pond on Floor 4. Grab it before facing the Yuan-Ti!”',
        choices: [
          {
            label: 'Elven Spell Exchange: Copy Web from Aratheas’s travel folio',
            tag: 'Learn Lv 2 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'web' },
            effects: [{ type: 'teach_spell', spellId: 'web' }],
            nextNodeId: 'taught_aratheas',
          },
          {
            label: 'Elven Spell Exchange: Copy Lightning Bolt from Aratheas’s travel folio',
            tag: 'Learn Lv 3 Spell',
            tone: 'magic',
            condition: { missingArcaneSpell: 'lightning-bolt' },
            effects: [{ type: 'teach_spell', spellId: 'lightning-bolt' }],
            nextNodeId: 'taught_aratheas',
          },
          { label: 'Well met, Aratheas.' },
        ],
      },
      taught_aratheas: {
        id: 'taught_aratheas',
        text: 'Aratheas smiles thinly as your mage finishes the runes. “Impressive penmanship for borderlanders. Put it to work on Horan’s snakes!”',
        choices: [{ label: 'Gladly!' }],
      },
    },
  },

  i1_zura_prisoner: {
    id: 'i1_zura_prisoner',
    name: 'Zura',
    title: 'Abducted Chief’s Son',
    sprite: 'fighter',
    attitude: 'Friendly',
    nodes: {
      root: {
        id: 'root',
        text: 'A young jungle warrior strains against serpent-carved shackles beside the altar! “My father sent you! Cut me loose—the Yuan-Ti Matriarch meant to feed me to the great constrictors at sundown!”',
        choices: [
          {
            label: 'Cut Zura free and claim the altar’s Rope & Gold Disks.',
            tag: '+250 GP · +15 HP',
            tone: 'gold',
            condition: { notFlag: 'i1_zura_rescued' },
            effects: [
              { type: 'set_flag', key: 'i1_zura_rescued', value: true },
              { type: 'give_gold', amount: 250 },
              { type: 'heal_party', amount: 15 },
              { type: 'log', text: 'You rescue Chief Kalo’s son Zura (+250 GP gold altar disks, +15 HP triumphant rally)!', tone: 'gold' },
            ],
            nextNodeId: 'freed',
          },
          { label: 'Hold fast—we’ll finish the snakes!' },
        ],
      },
      freed: {
        id: 'freed',
        text: '“I will march straight back to Kota-Hutan and tell Chief Kalo of your triumph! May the jungle spirits guard your steps!”',
        choices: [{ label: 'Safe home, Zura!' }],
      },
    },
  },
};
