import type { NpcDefinition } from '../../engine/types';

export const SHIFTING_SANDS_NPCS: Record<string, NpcDefinition> = {
  ss_bridge_warden_enki: {
    id: 'ss_bridge_warden_enki',
    name: 'Bridge Warden Enki',
    title: 'Captain of the South Gate',
    sprite: 'fighter',
    attitude: 'Friendly',
    townId: 'mari',
    nodes: {
      root: {
        id: 'root',
        text: 'Halt — no, pass freely, sellswords! Welcome across the Great River Bridge into Mari, Jewel of the Shifting Sands. Straight north lies the Grand Bazaar and the stepped ziggurat of Shamash; east beyond the wall are the Docks; and north against the high battlements roars the Ur-Nammu Battle Hall.',
        choices: [
          {
            label: 'Where can we resupply, heal, or hire retainers?',
            nextNodeId: 'guide',
          },
          {
            label: 'Any districts we should watch our purses in?',
            nextNodeId: 'warning',
          },
          {
            label: 'What lies beyond the walls of Mari?',
            nextNodeId: 'region',
          },
          {
            label: 'Open the South Gate Watch services.',
            effects: [{ type: 'open_service', buildingId: 'watch' }],
          },
          { label: 'Fair watch, Captain.' },
        ],
      },
      guide: {
        id: 'guide',
        text: 'Everything a desert company needs is already open inside the walls: the Caravan Outfitter, Apothecary, Relic Tent, and Exchange ring the Grand Bazaar; the Temple of Shamash rises dead center; the Ur-Nammu Alehouse & Bronze Arms Forge flank the north Battle Hall; and the Vault of Silver Scales and Astral Star-Spire stand on Sun-Wheel Plaza in the northeast.',
        choices: [{ label: 'Back', nextNodeId: 'root' }],
      },
      warning: {
        id: 'warning',
        text: 'Keep your steel loose if you cut through the Kiln Warrens to the east, the Shadow-Alley behind Ur-Nammu Hall, or the Docks after dusk. Cutthroats and alley-blades love travelers carrying heavy pouches of unbanked silver.',
        choices: [{ label: 'We’ll keep our eyes open.', nextNodeId: 'root' }],
      },
      region: {
        id: 'region',
        text: 'Walk south off the bridge — or out through the Northwest River Gate or Southeast Caravan Gate — to view the Shifting Sands region. North rise the Shadowed Spires and the Cedar Forest; southeast the Great River splits into the Mists of Dur-Kur; and vast Scorched Sands and the Sinhah Desert stretch away on either flank.',
        choices: [{ label: 'Back', nextNodeId: 'root' }],
      },
    },
  },

  ss_bazaar_broker_ishtar: {
    id: 'ss_bazaar_broker_ishtar',
    name: 'Broker Ishtar',
    title: 'Factor of the Saffron Scales',
    sprite: 'merchant',
    attitude: 'Friendly',
    townId: 'mari',
    nodes: {
      root: {
        id: 'root',
        text: 'Cedar from the north, lapis from the Spires, reed-wine from the marshlands, and bronze forged sharp enough to split a chariot rim! You’re standing in the beating heart of Mari’s Grand Bazaar, travelers.',
        choices: [
          {
            label: 'Open the Grand Bazaar Outfitter.',
            effects: [{ type: 'open_service', buildingId: 'outfitter' }],
          },
          {
            label: 'Open the Relic & Curio Tent.',
            effects: [{ type: 'open_service', buildingId: 'emporium' }],
          },
          {
            label: 'Any bazaar gossip or trade news?',
            nextNodeId: 'gossip',
          },
          { label: 'Just browsing the stalls.' },
        ],
      },
      gossip: {
        id: 'gossip',
        text: 'Caravan drivers swear the wind has shifted across the Sinhah Desert — uncovering stone stairways out toward the Scorched Sands and strange lights drifting down in the Mists of Dur-Kur. Deposit your heavy coin at the Vault of Silver Scales on Sun-Wheel Plaza before you wander the east alleys!',
        choices: [{ label: 'Good advice.', nextNodeId: 'root' }],
      },
    },
  },

  ss_high_priest_shamash: {
    id: 'ss_high_priest_shamash',
    name: 'High Priestess Ninlil',
    title: 'Keeper of the Ziggurat of Shamash',
    sprite: 'cleric',
    attitude: 'Friendly',
    townId: 'mari',
    nodes: {
      root: {
        id: 'root',
        text: 'May Shamash the All-Seeing weigh your deeds in gold and shield your steps from the scorching noon. Four flights of sun-baked brick climb to the high altar — beneath our lapis gate, curses are broken, wounds mended, and forgotten desert relics named.',
        choices: [
          {
            label: 'Enter the Temple of Shamash services.',
            effects: [{ type: 'open_service', buildingId: 'temple' }],
          },
          {
            label: 'Tell us of the Temple of Shamash.',
            nextNodeId: 'lore',
          },
          { label: 'Sun’s blessing upon you, Priestess.' },
        ],
      },
      lore: {
        id: 'lore',
        text: 'Before the walls of Mari were even laid in clay, pilgrims raised a mudbrick altar here where the river bends south. Kings come and go in the Palace below, yet the golden sun-disc atop our ziggurat still shines for leagues across the dunes.',
        choices: [{ label: 'Back', nextNodeId: 'root' }],
      },
    },
  },

  ss_arena_master_ur: {
    id: 'ss_arena_master_ur',
    name: 'Arena Master Ur-Zababa',
    title: 'Warden of the Ur-Nammu Battle Hall',
    sprite: 'fighter',
    attitude: 'Neutral',
    townId: 'mari',
    nodes: {
      root: {
        id: 'root',
        text: 'Blood in the pit, bronze on the rack, barley beer in the alehouse next door! If you’re looking for strong backs, spear-bearers, or scarred desert sellswords who won’t bolt at the first rattle of bones, step into the Ur-Nammu Alehouse — or have our smith test your edges.',
        choices: [
          {
            label: 'Step into the Ur-Nammu Alehouse (Rest & Recruits).',
            effects: [{ type: 'open_service', buildingId: 'tavern' }],
          },
          {
            label: 'Visit the Bronze Arms Forge.',
            effects: [{ type: 'open_service', buildingId: 'blacksmith' }],
          },
          {
            label: 'What happens inside the Battle Hall?',
            nextNodeId: 'arena',
          },
          { label: 'We’ll see you in the alehouse.' },
        ],
      },
      arena: {
        id: 'arena',
        text: 'Every seventh evening, champions from the river towns and desert tribes clash on the red sand inside Ur-Nammu’s walls for silver rings and glory. Mind the Shadow-Alley west of the hall after sunset — sore losers love settling wagers with daggers there.',
        choices: [{ label: 'Noted.', nextNodeId: 'root' }],
      },
    },
  },

  ss_palace_herald_sargon: {
    id: 'ss_palace_herald_sargon',
    name: 'Palace Herald Sargon',
    title: 'Voice of the Ensi of Mari',
    sprite: 'noble',
    attitude: 'Neutral',
    townId: 'mari',
    nodes: {
      root: {
        id: 'root',
        text: 'Stand respectful before the bronze-bound gate of the Palace of Mari! Beyond these date-palm terraces lie the turquoise canal lagoon, the clay-tablet archives, and the throne hall of the Ensi. Only envoys and sworn guild-factors pass without a royal seal.',
        choices: [
          {
            label: 'Tell us about the Palace and the western quarter.',
            nextNodeId: 'palace',
          },
          { label: 'We’ll leave the court to its counsels.' },
        ],
      },
      palace: {
        id: 'palace',
        text: 'The river canal feeds the Palace Lagoon directly from the western bend, keeping the royal orchards green even in the height of summer. Just north of our wall stand the Royal Barley Granaries and the shaded Palm Gardens — the lifeline of Mari during siege or drought.',
        choices: [{ label: 'Back', nextNodeId: 'root' }],
      },
    },
  },

  ss_dock_captain_nabu: {
    id: 'ss_dock_captain_nabu',
    name: 'Barge Captain Nabu',
    title: 'Master of the Reed & Dagger Wharf',
    sprite: 'thief',
    attitude: 'Neutral',
    townId: 'mari',
    nodes: {
      root: {
        id: 'root',
        text: 'Watch your boots on the tarred cedar planks, strangers! Our flat-bottomed barges haul cedar logs down from the northern forest and salt reeds up from the Mists of Dur-Kur toward Uruk and Xulnath. Need beasts, carts, or dockside whispers?',
        choices: [
          {
            label: 'Visit the Dockside Caravan Yard (Stables & Carts).',
            effects: [{ type: 'open_service', buildingId: 'stables' }],
          },
          {
            label: 'What rumors are drifting up from the southern river?',
            nextNodeId: 'rumors',
          },
          { label: 'Keep your lines dry, Captain.' },
        ],
      },
      rumors: {
        id: 'rumors',
        text: 'Rivermen say the marshes of Dur-Kur grow thicker every moon — fog so heavy a lantern won’t reach the bow-pole, and old barrows jutting out of the reeds like drowned teeth. Meanwhile, the eastern alleys above the docks belong to Kassu’s knife-boys after sundown.',
        choices: [{ label: 'Thanks for the warning.', nextNodeId: 'root' }],
      },
    },
  },

  ss_alley_fence_kassu: {
    id: 'ss_alley_fence_kassu',
    name: 'Whispering Kassu',
    title: 'Kiln Warrens Alley-Broker',
    sprite: 'thief',
    attitude: 'Wary',
    townId: 'mari',
    nodes: {
      root: {
        id: 'root',
        text: 'Heh — bold boots wandering into the Kiln Warrens with your weapons showing. Most outsiders only come down these crooked lanes by mistake, right before the Knife-Jacks relieve them of their silver. Looking for quiet supplies, no bazaar tax?',
        choices: [
          {
            label: 'Buy 4 Pitch-Soaked Torches (5 GP)',
            condition: { minGold: 5 },
            effects: [
              { type: 'spend_gold', amount: 5 },
              { type: 'give_torches', amount: 4 },
            ],
            nextNodeId: 'bought',
          },
          {
            label: 'Buy a Silver-Edged Alley Dagger (25 GP)',
            condition: { minGold: 25 },
            effects: [
              { type: 'spend_gold', amount: 25 },
              { type: 'give_item', itemId: 'silver_dagger' },
            ],
            nextNodeId: 'bought',
          },
          {
            label: 'Buy a Smuggled Healing Draught (35 GP)',
            condition: { minGold: 35 },
            effects: [
              { type: 'spend_gold', amount: 35 },
              { type: 'give_item', itemId: 'potion_healing' },
            ],
            nextNodeId: 'bought',
          },
          { label: 'We’re just passing through.' },
        ],
      },
      bought: {
        id: 'bought',
        text: 'Clean silver, no questions asked. Tuck it under your cloak and keep one hand on your hilt until you reach the main avenue.',
        choices: [{ label: 'Back', nextNodeId: 'root' }],
      },
    },
  },

  // =========================================================================
  // DYNAMIC DARK ALLEY ENCOUNTERS (Triggered in shady / cutthroat districts!)
  // =========================================================================
  ss_alley_muggers: {
    id: 'ss_alley_muggers',
    name: 'Kiln-Alley Cutthroats',
    title: 'Mari Backstreet Footpads',
    sprite: 'thief',
    attitude: 'Hostile',
    townId: 'mari',
    nodes: {
      root: {
        id: 'root',
        text: 'Three lean shadows detach from a recessed mudbrick doorway, blocking the narrow alley ahead while bronze daggers catch the stray lantern-glow. Their scarred leader grins: "Wrong turn, outlanders! Twenty-five silver shekels pays the Kiln-Gate toll — or we take your boots off your corpses."',
        choices: [
          {
            label: 'Toss them 25 GP and walk past without spilling blood.',
            condition: { minGold: 25 },
            effects: [{ type: 'spend_gold', amount: 25 }],
            nextNodeId: 'paid',
          },
          {
            label: 'Glare them down with cold desert steel and steady nerve.',
            condition: { minLeaderCha: 12 },
            nextNodeId: 'intimidated',
          },
          {
            label: 'Have your Thief vanish onto a mudbrick roof-ledge and flank their rear.',
            condition: { hasClass: 'thief' },
            nextNodeId: 'outflanked',
          },
          {
            label: 'Draw steel! "Come take it in blood, jackals!"',
            effects: [
              {
                type: 'start_urban_alley_ambush',
                enemyKind: 'bandit',
                count: 3,
                title: 'Mari Back-Alley Cutthroats',
                rewardGp: 42,
              },
            ],
          },
        ],
      },
      paid: {
        id: 'paid',
        text: 'The leader catches the clinking pouch, bites a coin, and jerks his chin toward the open lane. "Smart travelers live to spend more coin in the Bazaar. Move along."',
        choices: [{ label: 'Continue down the alley.' }],
      },
      intimidated: {
        id: 'intimidated',
        text: 'Your leader steps forward without flinching, hand resting calmly on cold bronze. One of the footpads swallows hard and steps back into the shadows. "Easy, captain — no call for temple-watch trouble tonight!" They melt away between the mudbrick walls.',
        choices: [{ label: 'Move on.' }],
      },
      outflanked: {
        id: 'outflanked',
        text: 'Before the muggers can close in, a loose clay tile clatters from the rooftop directly behind them — your Thief’s blade glinting in the shadows above. Cursing, the three cutthroats scatter down a side-passage empty-handed!',
        choices: [{ label: 'Regroup and continue.' }],
      },
    },
  },

  ss_alley_peddler: {
    id: 'ss_alley_peddler',
    name: 'Hooded Alley Peddler',
    title: 'Nocturnal Curio Hawker',
    sprite: 'merchant',
    attitude: 'Wary',
    townId: 'mari',
    nodes: {
      root: {
        id: 'root',
        text: 'A stooped figure in a patched desert burnoose taps a shuttered mudbrick wall as you pass, cracking open a brass-bound satchel that smells of cedar-pitch and myrrh. "Psst — traveler! No market-inspector down this lane. Want quiet goods for a dark night?"',
        choices: [
          {
            label: 'Buy 3 Dry Caravan Rations (6 GP)',
            condition: { minGold: 6 },
            effects: [
              { type: 'spend_gold', amount: 6 },
              { type: 'give_rations', amount: 3 },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Buy 4 Pitch Torches (4 GP)',
            condition: { minGold: 4 },
            effects: [
              { type: 'spend_gold', amount: 4 },
              { type: 'give_torches', amount: 4 },
            ],
            nextNodeId: 'done',
          },
          {
            label: 'Buy a Sealed Healing Draught (28 GP)',
            condition: { minGold: 28 },
            effects: [
              { type: 'spend_gold', amount: 28 },
              { type: 'give_item', itemId: 'potion_healing' },
            ],
            nextNodeId: 'done',
          },
          { label: 'Keep moving — never trust an alley satchel.' },
        ],
      },
      done: {
        id: 'done',
        text: 'The peddler snaps the brass clasp shut, flashes a toothless grin, and vanishes through a low arched doorway before the street watch turns the corner.',
        choices: [{ label: 'Continue on.' }],
      },
    },
  },
};
