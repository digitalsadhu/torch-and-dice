import { BiomeId, DungeonFloor, DungeonState } from '../../engine/types';
import { hashSeed } from '../../engine/rng';

export interface RoomNarration {
  roomIdx: number;
  title: string;
  text: string;
  eyebrow: string;
  icon: string;
  /** True for iconic Floor 1 entries, major set-pieces, and Boss Sanctums -> pops Gold Box DM Modal! */
  major?: boolean;
}

export interface FloorNarrationScript {
  moduleTag: string;
  entry?: { title: string; text: string; major?: boolean; icon?: string };
  boss?: { title: string; text: string; icon?: string };
  descent?: { title: string; text: string; icon?: string };
  chambers?: Array<{ title: string; text: string; icon?: string; major?: boolean }>;
}

/**
 * Classic TSR "Read Aloud to the Players" boxed-text room narrations keyed by handcrafted blueprintId!
 * Matches authentic module atmosphere without cluttering floors with paper note props.
 */
const MODULE_FLOOR_NARRATIONS: Record<string, FloorNarrationScript> = {
  oakhaven_cellar_f1: {
    moduleTag: 'THE RUSTY TORCH CELLAR',
    entry: {
      title: 'The Wine Cellar Steps',
      text: 'Damp oak stairs creak beneath your boots into the cool cellar of The Rusty Torch. Tall cider casks line the mortar walls, several chewed clean through at the staves—and in the shadows beyond the lantern glow, bright pink eyes glitter amid spilled grain.',
      major: true,
      icon: '🍷',
    },
    boss: {
      title: 'The Chewed Larder',
      text: 'Shattered wine bottles and gnawed cheese wheels form a foul nest in the corner of the storeroom. Perched atop a cracked barrel is a scarred, dog-sized cellar rat baring yellowed incisors at your torchlight.',
      icon: '🐀',
    },
    chambers: [
      {
        title: 'Row of Cider Casks',
        text: 'Dusty vintages from three harvests rest on timber racks. Fresh claw marks score the wood around the lowest bungholes, and damp tracks trail under the storage archway.',
      },
      {
        title: 'Old Root Vault',
        text: 'Sacks of winter turnips and dried salt pork hang from iron ceiling hooks. Half the hemp ropes have been chewed frayed, spilling provisions onto the flagstones.',
      },
    ],
  },
  ravine_of_chaos_f1: {
    moduleTag: 'CRYPT OF OAKHAVEN',
    entry: {
      title: 'Weathered Crypt Vestibule',
      text: 'Cold drafts carry the tang of wet limestone and tallow smoke up the worn steps. Chipped reliefs of Borderland knights flank the entryway, their stone shields defaced with crude goblin chalk marks.',
      major: true,
      icon: '🪦',
    },
    boss: {
      title: 'Ossuary of the Fallen Wardens',
      text: 'Rows of recessed stone alcoves hold ancient bones draped in rotting tabards. Before a cracked sandstone sarcophagus, iron-shod boots scrape across the dust as a warlord raises a notched blade.',
      icon: '☠️',
    },
    chambers: [
      {
        title: 'Pillared Offering Hall',
        text: 'Four square columns support a low vaulted ceiling blackened by decades of torch soot. Tarnished copper bowls sit overturned beside a dry stone basin.',
      },
      {
        title: 'Watchman’s Guardroom',
        text: 'Splintered spear shafts and a rusted iron brazier mark where raiders made a hasty camp. Smears of mutton grease stain the cracked marble flagstones.',
      },
    ],
  },
  sunken_barrow_f3: {
    moduleTag: 'SUNKEN BARROW RUINS',
    entry: {
      title: 'Sunken Threshold of the Barrow',
      text: 'Tree roots punch like pale fingers through the ancient flagstone ceiling, dripping dark groundwater into stagnant puddles. A chill older than Oakhaven hangs heavy in the air.',
      major: true,
      icon: '🕯️',
    },
    boss: {
      title: 'Krell’s Sanctum of the Dawn',
      text: 'At the heart of the drowned barrow stands a raised dais ringed by cold blue braziers. Shadows coil around a barrow-lord clad in tarnished mail, clutching a relic that still glimmers with faint morning light.',
      icon: '👑',
    },
    chambers: [
      {
        title: 'Flooded Reliquary',
        text: 'Ankle-deep black water laps against carved burial niches. Half-submerged bronze urns glint faintly whenever your torchlight ripples across the surface.',
      },
    ],
  },
  underkeep_f1: {
    moduleTag: 'THE FORGOTTEN UNDERKEEP',
    entry: {
      title: 'Broken Gatehouse of the Underkeep',
      text: 'Rusted portcullis teeth hang crookedly above a flagstone guardhall strewn with shattered shields. Crude red banners bearing a jagged fang have been nailed over the old Karameikan heraldry.',
      major: true,
      icon: '🏰',
    },
    boss: {
      title: 'Chieftain Vex’s Trophy Hall',
      text: 'Tattered tapestries hang behind a makeshift throne built from looted supply crates. Goblin guards snarl behind overturned tables while their sharp-eyed chieftain hefts a stolen dwarven axe.',
      icon: '⚔️',
    },
    chambers: [
      {
        title: 'Collapsed Armory',
        text: 'Toppled weapon racks spill bent iron shortswords and corroded helm bowls across the floor. A faint draft whistles through cracks in the eastern masonry.',
      },
      {
        title: 'Guard Barracks',
        text: 'Mildewed straw pallets crowd along the walls beside a cold hearth littered with gnawed mutton bones and scattered dice.',
      },
    ],
  },
  underkeep_f2: {
    moduleTag: 'THE FORGOTTEN UNDERKEEP — FL 2',
    entry: {
      title: 'The Garrison Cisterns',
      text: 'The clang of hammered iron and gruff shouting reverberate down damp stone corridors. Below the goblin levels, heavier boots have claimed the old underkeep barracks.',
    },
    boss: {
      title: 'Boss Skrag’s War Room',
      text: 'Iron braziers throw harsh orange shadows over a butcher’s table carved with crude invasion maps. Broad-shouldered orc veterans rally behind their scarred captain.',
      icon: '🪓',
    },
  },
  underkeep_f3: {
    moduleTag: 'THE FORGOTTEN UNDERKEEP — FL 3',
    entry: {
      title: 'The Silent Catacombs',
      text: 'Every trace of orcish noise dies at the bottom of the spiral stair. Here the stone is bone-dry and freezing, lined with silver-inlaid sepulchers undisturbed for three centuries.',
    },
    boss: {
      title: 'Malakor’s Phylactery Vault',
      text: 'Arcane frost rimes the obsidian pillars of this vaulted crypt. Above a circle of silver runes hovers an ancient figure in tattered imperial vestments, eye sockets burning with pale emerald fire.',
      icon: '💀',
    },
  },
  underkeep_f4: {
    moduleTag: 'THE FORGOTTEN UNDERKEEP — FL 4',
    entry: {
      title: 'The Deepest Reliquary',
      text: 'Heavy iron-banded flagstones give way to black basalt carved with forgotten wards. Your torch flames lean strangely inward, as though drawn toward something ancient at the heart of the vault.',
      major: true,
      icon: '🔮',
    },
    boss: {
      title: 'Throne of the Underkeep Lord',
      text: 'Black velvet banners hang motionless in the dead air around a monolithic obsidian dais. Eldritch light crackles between twin braziers as the dread master of the Underkeep rises to meet you.',
      icon: '💀',
    },
  },
  quasqueton_f1: {
    moduleTag: 'B1 · IN SEARCH OF THE UNKNOWN',
    entry: {
      title: 'Great Entry Hall of Quasqueton',
      text: 'Smoothly dressed gray limestone rises to a vaulted ceiling twenty feet overhead. Dust lies thick upon the mosaic floor of Rogahn the Fearless and Zelligar the Unknown—broken only by the tracks of scavengers who dared enter before you.',
      major: true,
      icon: '🏛️',
    },
    chambers: [
      {
        title: 'The Pool Room of Glowing Moss',
        text: 'A broad rectangular basin fills the center of this chamber, its clear water illuminated from below by soft blue-green luminescence clinging to the carved tiles.',
        icon: '💧',
      },
      {
        title: 'Rogahn’s Trophy Gallery',
        text: 'Mounted antlers, dented bronze shields, and tattered war standards line the lofty walls. Empty iron brackets mark where prized blades once hung before the stronghold fell.',
      },
      {
        title: 'Zelligar’s Alchemical Workroom',
        text: 'Shelves of dusty glass retorts, dried herbs, and stained marble mortars crowd oak benches. Faint aromas of sulfur, cedar, and ozone still linger in the stale air.',
        icon: '⚗️',
      },
      {
        title: 'The Feast Hall',
        text: 'A long banquet table of blackened oak stretches down the chamber, surrounded by high-backed chairs upholstered in moth-eaten crimson velvet.',
      },
      {
        title: 'The Wizard’s Library',
        text: 'Floor-to-ceiling mahogany shelves sag under crumbling vellum folios and brass astrolabes. A heavy reading lectern sits angled toward the doorway.',
      },
    ],
    boss: {
      title: 'Zelligar’s Inner Sanctum',
      text: 'Silver inlays trace arcane constellations across the polished marble floor. Behind an ivory-trimmed workbench, lethal guardians stir to defend the last hoards of Quasqueton.',
      icon: '✨',
    },
  },
  quasqueton_f2: {
    moduleTag: 'B1 · LOWER CAVERNS OF QUASQUETON',
    entry: {
      title: 'Lower Cavern Landing',
      text: 'Finished stonework abruptly yields to rough-hewn natural rock glistening with mineral seepage. Strange fungal glows flicker along the damp ceiling far ahead.',
      major: true,
      icon: '🕳️',
    },
    chambers: [
      {
        title: 'Chamber of the Pools',
        text: 'Several shallow basins of mineral-rich water mirror your torchlight—one clear as glass, another steaming faintly with a sharp metallic scent.',
      },
      {
        title: 'The Cavern of Fungi',
        text: 'Waist-high violet toadstools and pale shelf mushrooms blanket the uneven stone floor. Spores drift lazily through the beams of your lanterns.',
      },
      {
        title: 'The Wax Gallery',
        text: 'Lifelike painted figures of armored warriors stand motionless upon stone pedestals around a gleaming coffer—their glass eyes seeming to track your every step.',
      },
    ],
    boss: {
      title: 'The Deepest Vault of Rogahn',
      text: 'Torchlight glints off stacked timber chests and iron-bound strongboxes hidden deep beneath Quasqueton. Heavy breathing echoes from behind the central pillar.',
      icon: '👑',
    },
  },
  caves_of_chaos_ravine: {
    moduleTag: 'B2 · THE RAVINE OF CHAOS',
    entry: {
      title: 'Mouth of the Ravine of Chaos',
      text: 'Steep, brush-choked canyon walls rise sixty feet on either side, scarred by dark cave mouths peering down like hollow eyes. Carrion crows circle lazily overhead while distant drums and guttural cries echo from the cliffs.',
      major: true,
      icon: '⛰️',
    },
  },
  caves_of_chaos_f1: {
    moduleTag: 'B2 · CAVES A–C (KOBOLDS, ORCS & GOBLINS)',
    entry: {
      title: 'Lower Ravine Warrens',
      text: 'The stench of woodsmoke, wet fur, and unwashed hides hits you as you duck beneath the low rock overhang. Crude wooden barricades and notched arrow-slits guard the twisting tunnels ahead.',
    },
    boss: {
      title: 'Goblin Chieftain’s Cavern',
      text: 'Piled pelts and looted merchant crates surround a roaring fire pit. Snarling goblin warriors bang spears against rusted shields as their chief bellows orders from a stone ledge.',
      icon: '⚔️',
    },
    chambers: [
      {
        title: 'Kobold Guard Alcove',
        text: 'Soot-stained crawlspaces branch from this low limestone pocket. Piles of sling stones and crude wire snares lie ready beside the rock walls.',
      },
      {
        title: 'Orcish Common Cave',
        text: 'Half-eaten haunches of meat roast slowly over a smoky pit while chipped axes and iron helms litter the trampled dirt floor.',
      },
    ],
  },
  caves_of_chaos_f2: {
    moduleTag: 'B2 · CAVES D–F (GOBLINS, OGRE & HOBGOBLINS)',
    entry: {
      title: 'Middle Cliff Tunnels',
      text: 'Wider passages cut cleanly through dark granite, lit by sputtering pitch torches jammed into iron wall rings. Heavy iron-shod marches echo from deeper inside the ridge.',
    },
    boss: {
      title: 'The Hobgoblin Warlord’s Hall',
      text: 'Disciplined ranks of crimson-plumed hobgoblins stand beside iron weapon racks and a chained prisoner cage. Their scarred warlord surveys you with cold martial calculation.',
      icon: '🛡️',
    },
    chambers: [
      {
        title: 'The Ogre’s Lair',
        text: 'Cracked femurs, smashed barrels, and a mound of filthy bear pelts fill this reeking hollow—alongside a heavy iron-banded chest dragged in from some unlucky caravan.',
      },
    ],
  },
  caves_of_chaos_f3: {
    moduleTag: 'B2 · CAVES G–J (OWLBERRY DEN, BUGBEARS & MINOTAUR)',
    entry: {
      title: 'Upper Ravine Caverns',
      text: 'Gnawed bones and deep claw gouges scar the stone walls of these high, jagged caves. Even the goblins below refuse to tread these shadowed passages.',
    },
    boss: {
      title: 'Labyrinth of the Minotaur',
      text: 'The corridor widens into a blood-stained stone arena littered with rusted armor plates. A deafening bellow shakes loose pebbles from the ceiling as a towering horned silhouette charges from the gloom!',
      icon: '🐂',
    },
    chambers: [
      {
        title: 'The Owlbear’s Nest',
        text: 'Matted feathers, splintered shields, and torn cloaks form a massive foul nest against the far wall. The musky stench of a great predator saturates the cave.',
      },
      {
        title: 'Bugbear Ambush Den',
        text: 'Dark alcoves flank this deceptively quiet cavern, piled with stolen trade silks and heavy morningstars.',
      },
    ],
  },
  caves_of_chaos_f4: {
    moduleTag: 'B2 · CAVE K (SHRINE OF EVIL CHAOS)',
    entry: {
      title: 'Threshold of the Shrine of Chaos',
      text: 'Rough cave stone gives way to polished black basalt inlaid with crimson mosaic tiles. Chanting reverberates softly from deep within, accompanied by the sweet, cloying reek of dark incense.',
      major: true,
      icon: '🩸',
    },
    boss: {
      title: 'The High Altar of Evil Chaos',
      text: 'Tall black pillars flank a blood-red stone altar draped in tattered vestments. Behind burning braziers, the Evil Priest of Chaos raises a blackened mace as undead servitors lurch forward!',
      icon: '💀',
    },
    chambers: [
      {
        title: 'Acolyte Robing Chamber',
        text: 'Rusty-red cultist cowls and tarnished bronze skull amulets hang neatly along wooden pegs beside stone benches.',
      },
      {
        title: 'Hall of the Unresting Dead',
        text: 'Iron-barred crypt niches line both walls, their dusty flagstones scraped clean by the restless shuffling of skeletal sentries.',
      },
    ],
  },
  silver_palace_f1: {
    moduleTag: 'B3 · PALACE OF THE SILVER PRINCESS',
    entry: {
      title: 'Ruby-Lit Palace Courtyard',
      text: 'An eerie crimson glow washes through arched marble colonnades from the cursed haze outside. White flagstones gleam beneath drifting dust, and every footstep echoes like a bell through the silent halls of Haven.',
      major: true,
      icon: '💎',
    },
    boss: {
      title: 'The Grand Throne Gallery',
      text: 'Shattered crystal chandeliers glitter across royal blue carpets before a twin-pillared dais. Corrupted guardians stand watch beneath the silver heraldry of Princess Argenta.',
      icon: '👑',
    },
    chambers: [
      {
        title: 'The Royal Conservatory',
        text: 'Withered silver-leafed trees and cracked marble planters surround a silent stone fountain carved in the shape of leaping dolphins.',
      },
      {
        title: 'Chamber of the White Marble Maze',
        text: 'Alternating tiles of gleaming alabaster and jet-black onyx form a hypnotic floor pattern—a test of wit devised by the palace’s ancient architects.',
      },
      {
        title: 'Princess Argenta’s Apartments',
        text: 'Silk canopies, silver-backed mirrors, and gilded chests rest untouched under a thin veil of dust—a royal sanctuary waiting for honorable champions.',
      },
    ],
  },
  silver_palace_f2: {
    moduleTag: 'B3 · UPPER PALACE & THE EYE OF ARIK',
    entry: {
      title: 'The Upper Silver Galleries',
      text: 'The ruby glare grows blindingly intense on the upper level. Tapestries shimmer with strange heat as a deep, rhythmic pulse vibrates through the marble beneath your boots.',
      major: true,
      icon: '👁️',
    },
    boss: {
      title: 'Sanctum of the Demon’s Eye',
      text: 'Floating above a shattered white-marble pedestal burns a colossal crimson gem—the Eye of Arik! Waves of malevolent heat ripple outward as dark guardians close ranks to defend it.',
      icon: '🔥',
    },
  },
  lost_city_f1: {
    moduleTag: 'B4 · THE LOST CITY (STEPPED PYRAMID)',
    entry: {
      title: 'Sun-Baked Pyramid Apex',
      text: 'Wind-driven desert sand cascades down narrow sandstone steps into the buried pyramid of Cynidicea. Faded murals depict masked revelers, proud chariot kings, and a towering single-horned idol.',
      major: true,
      icon: '🏜️',
    },
    boss: {
      title: 'Chamber of the Masked Cultists',
      text: 'Scented lotus smoke curls around painted sandstone pillars where gold-masked priests chant before an obsidian brazier.',
      icon: '🎭',
    },
    chambers: [
      {
        title: 'Hall of Painted Murals',
        text: 'Vibrant ochre and lapis frescoes show Cynidicea before the desert swallowed it—emerald gardens, gleaming canals, and the fatal day a star-stone fell.',
      },
      {
        title: 'Shrine of the Three Masks',
        text: 'Porcelain masks of weeping, laughing, and solemn visages stare down from recessed alcoves above an offering table.',
      },
    ],
  },
  lost_city_f5: {
    moduleTag: 'B4 · UNDERGROUND CITY & TEMPLE OF ZARGON',
    entry: {
      title: 'The Buried Cavern of Cynidicea',
      text: 'The pyramid steps open onto an immense subterranean cavern where pale lanterns flicker along sunken marble avenues. A ruined temple looms at the cavern’s heart beneath a ceiling of glowing crystals.',
      major: true,
      icon: '🏛️',
    },
    boss: {
      title: 'Altar of the Undying Zargon',
      text: 'A colossal, tentacled horror with a single jagged obsidian horn uncoils from the blood-slicked temple floor! Ancient stone trembles as Zargon—scourge of Cynidicea—turns its burning gaze upon your band!',
      icon: '👁️',
    },
  },
  hill_f1: {
    moduleTag: 'B5 · HORROR ON THE HILL',
    entry: {
      title: 'Wooded Slopes of the Hill',
      text: 'Gnarled pines twist upward along rocky trails haunted by the distant roar of something vast and scaly. Charred timber stumps mark where brave scouts turned back—or never returned.',
      major: true,
      icon: '🌲',
    },
    boss: {
      title: 'Hobgoblin Outpost Ridge',
      text: 'Timber palisades and crude iron watch-fires ring a rocky plateau overlooking the valley below. Armed patrols scramble for their spears as you breach the perimeter.',
      icon: '🔥',
    },
  },
  hill_f5: {
    moduleTag: 'B5 · THE RED DRAGON’S CAVERN',
    entry: {
      title: 'The Scorched Magma Fissure',
      text: 'Blistering heat radiates from blackened basalt walls glazed smooth by dragonfire. The metallic scent of brimstone and molten copper fills every breath.',
      major: true,
      icon: '🔥',
    },
    boss: {
      title: 'Lair of the Red Dragon',
      text: 'A glittering mountain of scorched gold coins, melted silver goblets, and knightly armor fills the volcanic vault. Coiled atop the hoard, crimson scales shift like living embers as a Red Dragon draws a terrible breath!',
      icon: '🐉',
    },
  },
  b6_cellars_f1: {
    moduleTag: 'B6 · THE VEILED SOCIETY (ACT I)',
    entry: {
      title: 'Smuggler Cellars of Specularum',
      text: 'Beneath the cobblestones of the Grand Duchy’s capital, damp brick vaults connect merchant basements to forgotten sewer arches. Muffled voices and the clink of iron spades echo behind bricked-up doorways.',
      major: true,
      icon: '🗝️',
    },
    boss: {
      title: 'The Veiled Society Hideout',
      text: 'Hooded figures wearing silver-trimmed black half-masks gather around crates of contraband and forged noble seals. Daggers flash as the cellar lookout shouts an alarm!',
      icon: '🎭',
    },
  },
  b6_streets_f2: {
    moduleTag: 'B6 · STREETS OF SPECULARUM (ACT II)',
    entry: {
      title: 'Lantern-Lit Cobbles of Specularum',
      text: 'Festival banners flutter above narrow merchant alleys while rival noble factions eye one another from shadowed doorways. Trouble brews behind every shuttered window.',
      major: true,
      icon: '🏮',
    },
    boss: {
      title: 'Ambush in Vinter’s Lane',
      text: 'Steel rings across the cobblestones as cloaked assassins step out from the alleyway shadows to bar your path!',
      icon: '🗡️',
    },
  },
  b6_chambers_f3: {
    moduleTag: 'B6 · THE VEILED INNER CHAMBERS (ACT III)',
    entry: {
      title: 'The Masked Conclave',
      text: 'Velvet drapes and gilded candelabras transform this hidden noble estate into a shadowy council hall where the fate of Specularum is bartered in whispers.',
      major: true,
      icon: '⚖️',
    },
    boss: {
      title: 'Sanctum of the Veiled Master',
      text: 'Behind a heavy mahogany desk strewn with coded dispatches, the mastermind of the Veiled Society rises calmly, summoning hand-picked blades to silence your party forever.',
      icon: '🎭',
    },
  },
  b7_upper_temple_f1: {
    moduleTag: 'B7 · RAHASIA (ELVEN TEMPLE)',
    entry: {
      title: 'Pillared Cloisters of the Elven Temple',
      text: 'Graceful white-stone arches carved with intertwined silver leaves soar overhead—yet dark smoke stains the murals, and the laughter of goblinoid invaders desecrates the once-serene sanctuary.',
      major: true,
      icon: '🍃',
    },
    boss: {
      title: 'The Desecrated Nave',
      text: 'Shattered crystal lamps crunch underfoot around an elven star-altar draped in black cloth. Cult acolytes and fierce witch-servants turn sharply as you enter.',
      icon: '✨',
    },
  },
  b7_inner_sanctum_f6: {
    moduleTag: 'B7 · INNER SANCTUM OF THE RAHIB',
    entry: {
      title: 'Threshold of the Black Water',
      text: 'Cold subterranean ripples lap against carved marble steps descending into the deepest vault of the temple. Arcane lightning crackles faintly beyond the double doors.',
      major: true,
      icon: '⚡',
    },
    boss: {
      title: 'The Rahib’s Dark Sanctum',
      text: 'Wrapped in midnight robes woven with silver serpents, the sinister Rahib stands beside a glowing crystal prism, commanding eldritch power over the captive elven sisters!',
      icon: '🔮',
    },
  },
  b8_sylvanhome_f1: {
    moduleTag: 'B8 · JOURNEY TO THE ROCK',
    entry: {
      title: 'Outskirts of the Wilderness Trail',
      text: 'Tall ferns and moss-draped oaks frame the ancient stone road leading west toward the fabled Black Rock. Strange cairns stacked with white pebbles mark the diverging paths.',
      major: true,
      icon: '🪨',
    },
  },
  b8_the_rock_f5: {
    moduleTag: 'B8 · THE BLACK ROCK',
    entry: {
      title: 'Base of the Monolithic Rock',
      text: 'A sheer spire of glossy jet-black stone towers into the clouds, humming with a low resonance you feel in your teeth. Carved steps wind into a shadowed cleft at its heart.',
      major: true,
      icon: '🗿',
    },
    boss: {
      title: 'The Heart of the Rock',
      text: 'Prismatic shafts of light pierce a cavernous dome lined with ancient murals of the First Age. Guardians forged of shadow and stone awaken to test whether your company is worthy of the Rock’s secret!',
      icon: '✨',
    },
  },
  b9_castle_caldwell_f1: {
    moduleTag: 'B9 · CASTLE CALDWELL & BEYOND',
    entry: {
      title: 'Main Hall of Castle Caldwell',
      text: 'Freshly whitewashed keep walls stand half-furnished and oddly silent—the merchant Clifton Caldwell’s newly bought castle has already been overrun by squatters, bandits, and lurking beasts!',
      major: true,
      icon: '🏰',
    },
    boss: {
      title: 'The Great Keep Chamber',
      text: 'Overturned trestle tables form a crude breastwork beneath tattered tapestries as the castle’s boldest raiders draw steel to defend their stolen prize.',
      icon: '⚔️',
    },
  },
  b10_sukiskyn_wolfskull_f1: {
    moduleTag: 'B10 · NIGHT’S DARK TERROR',
    entry: {
      title: 'Wolfskull Pass & the Burned Homestead',
      text: 'Woodsmoke curls above splintered timber palisades while wolf howls echo down the pine-clad valley. Muddy goblin tracks converge toward a carved stone cave shaped like a grinning lupine skull.',
      major: true,
      icon: '🐺',
    },
    boss: {
      title: 'The Wolfskull War-Den',
      text: 'Hanging pelts and stolen Karameikan supply wagons crowd the smoky cavern as goblin wolf-riders rally behind their scarred chieftain.',
      icon: '🪓',
    },
  },
  b10_temple_pflarr_f4: {
    moduleTag: 'B10 · TEMPLE OF PFLARR (LOST VALLEY)',
    entry: {
      title: 'Sun-Lit Colonnade of Hutaaka',
      text: 'Jackal-headed statues of weathered alabaster flank a sunken temple boulevard hidden for ages within the Lost Valley. Faint whispers of forgotten priests drift through the golden dust.',
      major: true,
      icon: '🏛️',
    },
    boss: {
      title: 'Sanctuary of the Jackal God',
      text: 'Incense braziers flare emerald beneath a towering statue of Pflarr as ancient guardians and dark conspirators turn to face your expedition!',
      icon: '👑',
    },
  },
  b11_orc_caves_f1: {
    moduleTag: 'B11 · KING’S FESTIVAL',
    entry: {
      title: 'The Festival Caves Entrance',
      text: 'Torch soot smears the low limestone mouth where local raiders have been dragging stolen festival wagons and captive villagers. Rowdy jeers and clanking iron echo from just around the bend.',
      major: true,
      icon: '🔥',
    },
    boss: {
      title: 'The Orc Chieftain’s Cavern',
      text: 'Pilfered kegs of King’s Festival ale sit stacked behind a rough timber barricade as an armored orc chief and his mage adviser bark orders at their warband!',
      icon: '⚔️',
    },
  },
  b12_kavorquian_vault_f1: {
    moduleTag: 'B12 · QUEEN’S HARVEST',
    entry: {
      title: 'Kavorquian’s Sealed Vaults',
      text: 'Dusty arcane sigils glimmer along the archway of the late wizard Kavorquian’s subterranean manor. Strange clockwork chimes tick softly somewhere deeper in the dark.',
      major: true,
      icon: '🔮',
    },
  },
  b12_queens_dungeons_f3: {
    moduleTag: 'B12 · THE QUEEN’S DUNGEONS',
    entry: {
      title: 'Royal Undercroft',
      text: 'Cold iron grates and damp flagstone cells stretch beneath the keep, patrolled by ruthless mercenaries loyal to the usurping faction.',
      major: true,
      icon: '👑',
    },
    boss: {
      title: 'Throne of the Usurper Queen',
      text: 'Crimson standards hang beside iron-bound treasure chests as Queen Ilyana and her elite guard step forward with cold, lethal poise.',
      icon: '⚔️',
    },
  },
  n1_orlane_cult_f1: {
    moduleTag: 'N1 · AGAINST THE CULT OF THE REPTILE GOD',
    entry: {
      title: 'Hidden Cellars of Orlane',
      text: 'Beneath the eerily quiet village of Orlane, damp earth tunnels smell of swamp mud and cold scales. Hypnotized townsfolk and hooded cultists move with unsettling, vacant eyes.',
      major: true,
      icon: '🐍',
    },
    boss: {
      title: 'Shrine of the Cult Priest',
      text: 'Green-flame braziers illuminate serpentine reliefs carved into the cellar walls as the Reptile Cult’s priest chants an unholy invocation!',
      icon: '🩸',
    },
  },
  n1_lair_explictica_f3: {
    moduleTag: 'N1 · LAIR OF EXPLICTICA DEFILUS',
    entry: {
      title: 'Flooded Fen Tunnels',
      text: 'Black swamp water swirls around mossy stone piers while phosphorescent lichen casts a sickly green shimmer across the low cavern roof.',
      major: true,
      icon: '🐍',
    },
    boss: {
      title: 'Sanctum of the Reptile God',
      text: 'Piles of tarnished gold rise like a glittering island from the dark subterranean lagoon. Coiling around a stone idol, the hypnotic Spirit Naga Explictica Defilus spreads her hood and hisses in your minds!',
      icon: '👁️',
    },
  },
  x2_chateau_west_f1: {
    moduleTag: 'X2 · CASTLE AMBER (CHATEAU D’AMBREVILLE)',
    entry: {
      title: 'Grand Foyer of Castle Amber',
      text: 'A suffocating gray mist seals the great oak doors behind you. Crystal chandeliers sway slightly in an indoor draft, casting amber reflections over portraits of hollow-eyed nobles who seem to smile as you pass.',
      major: true,
      icon: '🕯️',
    },
    chambers: [
      {
        title: 'The Amber Banquet Salon',
        text: 'Silver cloches cover a phantom feast set for twelve guests. Vintage wine glows deep crimson in crystal decanters—yet not a soul sits at the table.',
      },
      {
        title: 'The Portrait Gallery of the d’Ambrevilles',
        text: 'Dozens of gilded oil paintings depict eccentric mages, duelists, and pale aristocrats—their painted eyes gleaming faintly in your torchlight.',
      },
    ],
    boss: {
      title: 'The Master’s Drawing Room',
      text: 'Velvet curtains stir without wind as the eccentric, mad guardians of House Amber step from the shadowed hearth to welcome you to eternity.',
      icon: '🎭',
    },
  },
  x2_tomb_stephen_f4: {
    moduleTag: 'X2 · TOMB OF STEPHEN AMBER',
    entry: {
      title: 'The Mist-Wreathed Necropolis',
      text: 'Silver mist pools ankle-deep around pale marble tombs beneath an impossible violet sky. Somewhere ahead lies the final resting place of Prince Stephen Amber—and your only escape from the cursed estate.',
      major: true,
      icon: '🪦',
    },
    boss: {
      title: 'Sepulcher of Stephen Amber',
      text: 'A golden sarcophagus rests upon a dais ringed by arcane fire. As you approach, ancient magic surges through the chamber and the dread wardens of the tomb awaken!',
      icon: '👑',
    },
  },
  i1_jungle_gates_f1: {
    moduleTag: 'I1 · DWELLERS OF THE FORBIDDEN CITY',
    entry: {
      title: 'Overgrown Gates of the Forbidden City',
      text: 'Strangler figs split colossal stepped-stone arches draped in emerald moss. Tropical birds shriek overhead as steam rises from the sunken plazas of a jungle metropolis reclaimed by monsters.',
      major: true,
      icon: '🌿',
    },
    boss: {
      title: 'Gatehouse of the Tasloi & Raiders',
      text: 'Rope bridges and crude bone totems hang between cracked stone pylons where jungle raiders ambush unwary explorers.',
      icon: '🏹',
    },
  },
  i1_yuan_ti_sanctum_f4: {
    moduleTag: 'I1 · HALL OF THE SERPENT GOD',
    entry: {
      title: 'The Jade Serpent Colonade',
      text: 'Carved green-stone serpents coil around soaring columns slick with humid mist. Low sibilant chanting echoes from the stepped altar chamber ahead.',
      major: true,
      icon: '🐍',
    },
    boss: {
      title: 'High Temple of the Yuan-Ti Matriarch',
      text: 'Braziers of burning copal fill the jade-inlaid temple with sweet smoke. Before a towering golden serpent idol, the Yuan-Ti Matriarch and her armored guards hiss a chilling challenge!',
      icon: '👑',
    },
  },
  wwp_frozen_valley_f1: {
    moduleTag: 'WINTER & THE WOLF PRINCESS · FL 1',
    entry: {
      title: 'Frost-Locked Brun Basin',
      text: 'Biting winter wind howls off the frozen expanse of Lake Brun, though the calendar swears it is spring. Far above the treeline, an impossible crimson shadow blots out the mountain sun—and wolf-banners snap from the snowbound barns ahead.',
      major: true,
      icon: '❄️',
    },
    boss: {
      title: 'Lair of the Wolf Cults',
      text: 'Frost-rimmed torches illuminate banners stitched with silver wolves. Fanatical reavers and feral shapeshifters bare steel and fang in the name of the Wolf Princess!',
      icon: '🐺',
    },
  },
  wwp_grandfather_mtn_f2: {
    moduleTag: 'GRANDFATHER MOUNTAIN · FL 2',
    entry: {
      title: 'Pilgrims’ Landing Beneath the Peak',
      text: 'Rough-hewn caverns open into an echoing underworld where Law and Chaos collide. Beside a wheeled silver altar kneels a wounded cleric clutching a sputtering lantern, while distant painted mirrors shimmer down the gloom.',
      major: true,
      icon: '🕯️',
    },
    boss: {
      title: 'Sanctum of the Mountain',
      text: 'Rime crystals chime softly along the cavern roof. Amid shattered statues and wolf pelts, an ancient power of the mountain turns gleaming eyes toward your party.',
      icon: '🐺',
    },
  },
  wwp_summer_meadows_f3: {
    moduleTag: 'THE COLOSSAL ROSEBUSH · FL 3',
    entry: {
      title: 'The Eclipsed Summer Meadows',
      text: 'Emerging from the mountain chimney, you gasp at an impossible sight: an alpine meadow of wild primroses overshadowed by a mile-high Rosebush whose crimson canopy drinks the sun itself. Across the valley rises an iron-hard wall of living thorns.',
      major: true,
      icon: '🌹',
    },
    boss: {
      title: 'Cradle of the Flower Prince',
      text: 'Velvet petals rain through dim red light around a throne of woven briars. The Flower Prince rises amid trembling Bloom Beasts, his heartbreak holding the entire basin in endless frost.',
      icon: '🌹',
    },
  },
  wwp_fae_forest_f1: {
    moduleTag: 'TWILIGHT FAERIE FOREST · FL 1',
    entry: {
      title: 'The Rose-Misted Faerie Path',
      text: 'Snow vanishes behind you in a single step, replaced by warm, unsettling rose-violet twilight. The sweet scent of fresh sugar cookies drifts through ancient pines, while dark ripples lap around a half-sunken cottage to the south.',
      major: true,
      icon: '🌙',
    },
    boss: {
      title: 'The Submerged Very Merry House',
      text: 'Knee-deep cold water swirls across floorboards cluttered with strangely lifelike wooden stools and end-tables. Sawdust floats in mid-air where an unseen craftsman raises a gleaming chisel!',
      icon: '🪚',
    },
  },
  wwp_fae_manor_f2: {
    moduleTag: 'PASTEL FAE MANOR · FL 2',
    entry: {
      title: 'Foyer of the Pastel Manor',
      text: 'Rose-pink marble columns and gilded crystal chandeliers dazzle your eyes inside the Faerie Queen’s estate. A colossal mossy troll squeezed into a pastel waistcoat squints suspiciously at your approach.',
      major: true,
      icon: '🏰',
    },
    boss: {
      title: 'Butler Chalmers’s Parlour',
      text: 'A low psychic hum vibrates through the porcelain teacups. Charmed hounds bare their teeth beside a glacial majordomo whose eyes glow with violet dominance.',
      icon: '👁️',
    },
  },
  wwp_fae_roof_f3: {
    moduleTag: 'FAE MANOR ROOF & VAULT · FL 3',
    entry: {
      title: 'Starlit Hedgerow Roof Garden',
      text: 'A manicured labyrinth of thorny hedges stretches across the manor rooftop beneath an unmoving pink twilight sky. Ahead clank the footsteps of the Garden Knight, while six hissing heads coil above the vault lever to the east.',
      major: true,
      icon: '👑',
    },
    boss: {
      title: 'The Pleasure Dome of the Faerie Queen',
      text: 'Silk canopies billow in enchanted starlight around a floating dais. The Faerie Queen smiles with playful cruelty, daring mortals to break her twilight game.',
      icon: '✨',
    },
  },
};

const BIOME_CHAMBER_POOLS: Record<string, Array<{ title: string; text: string; icon?: string }>> = {
  crypt: [
    {
      title: 'Vaulted Sepulcher',
      text: 'Chiseled stone coffins rest within arched recesses along the walls. Cobwebs hang like gray curtains from iron sconce brackets, trembling slightly in your torch draft.',
    },
    {
      title: 'Dusty Ossuary',
      text: 'Neat stacks of ancient skulls and femurs line the low stone shelves. A faint metallic chill clings to the flagstones, and every footstep echoes crisply down the vault.',
    },
    {
      title: 'Cloistered Memorial Hall',
      text: 'Weathered reliefs of forgotten Borderland paladins gaze down from cracked pillars. Melted candle stubs dot a low stone bench along the eastern wall.',
    },
    {
      title: 'Iron-Barred Crypt Chamber',
      text: 'Rusted hinges groan faintly as your light spills across uneven paving stones. Tarnished bronze plaques—half illegible with verdigris—mark the resting places of old captains.',
    },
    {
      title: 'Sunken Offering Alcove',
      text: 'Dry incense bowls and splintered wooden reliquaries litter the corners of this quiet stone room. Faint scratches near the masonry hint at traffic from deeper below.',
    },
  ],
  cavern: [
    {
      title: 'Dripstone Grotto',
      text: 'Pale stalactites hang like stone fangs from the rough limestone ceiling, dripping steadily into clear mineral pools. Damp air carries the earthy tang of wet clay and lichen.',
    },
    {
      title: 'Rough-Hewn Tunnel Pocket',
      text: 'Crude pickaxe gouges widen a natural fissure into a serviceable chamber. Scorched rocks ring an old cookfire long since reduced to cold gray ash.',
    },
    {
      title: 'Echoing Limestone Hollow',
      text: 'Your voices bounce oddly off the curved rock walls of this shadowed cavern. Loose scree crunches underfoot near a jagged overhang.',
    },
    {
      title: 'Fungal Shelf Cavern',
      text: 'Clusters of pale cave mushrooms sprout along the damp base of the rock walls, exuding a faint, sweet earthy odor in the cool dark.',
    },
    {
      title: 'Raider Supply Hollow',
      text: 'Broken crates, coiled hemp rope, and scattered bones clutter the uneven cave floor—the unmistakable leavings of subterranean marauders.',
    },
  ],
  ruins: [
    {
      title: 'Crumbled Watch-Hall',
      text: 'Fallen ceiling blocks and tangled mortar dust half-bury a faded floor mosaic. Cold air drafts through hairline fractures in the ancient masonry.',
    },
    {
      title: 'Collapsed Scriptorium',
      text: 'Rotted timber desks and overturned stone benches line this once-proud chamber. Scraps of brittle parchment crumble to dust beneath your boots.',
    },
    {
      title: 'Pillared Garrison Room',
      text: 'Fluted columns scarred by ancient axe blows still hold up the cracked stone vault. Rusted armor buckles glint faintly amid the rubble.',
    },
    {
      title: 'Old Treasury Antechamber',
      text: 'Heavy iron wall rings and thick oak doorframes speak of wealth once guarded here—though time and looters have left only cobwebs and scattered copper.',
    },
  ],
  lost_city: [
    {
      title: 'Painted Sandstone Chamber',
      text: 'Warm ochre stonework bears faded hieroglyphs and lotus-flower friezes. Fine desert sand drifts across the corners like golden snow.',
    },
    {
      title: 'Sun-Baked Reliquary',
      text: 'Alabaster jars and cracked turquoise tiles gleam softly in your torchlight. The air is bone-dry and faintly scented with ancient myrrh.',
    },
    {
      title: 'Hall of the Masked Statues',
      text: 'Limestone effigies wearing serene golden masks stand sentinel in wall niches, watching silently over the sandstone flagstones.',
    },
    {
      title: 'Buried Terrace Room',
      text: 'Once-grand archways now choked with drifted sand frame this silent pyramid chamber, where every whisper seems swallowed by the thick stone.',
    },
  ],
  palace: [
    {
      title: 'Gilded Gallery',
      text: 'Tarnished silver leaf peels gently from arched plaster ceilings above dust-blanketed marble floors. Faded silk banners hang motionless in the eerie stillness.',
    },
    {
      title: 'Courtier’s Salon',
      text: 'Carved walnut chairs, shattered porcelain vases, and cracked tall mirrors catch your torchlight from every angle.',
    },
    {
      title: 'Marble Antechamber',
      text: 'Polished white veining runs through the rose-tinted flagstones. The faint chime of distant crystal lingers in the quiet air.',
    },
  ],
  frozen_basin: [
    {
      title: 'Rime-Crusted Gallery',
      text: 'Hoarfrost coats every timber beam and flagstone in glittering white needles. Your breath plumes thickly in the torchlight while wind moans through cracks in the rock.',
    },
    {
      title: 'Snowbound Clearing',
      text: 'Drifted snow banks high against weathered stones and frozen brush. Clawed wolf tracks crisscross the crusted ice toward the next archway.',
    },
    {
      title: 'Glacial Vault',
      text: 'Blue-veined icicles hang like daggers from the vaulted ceiling, catching every flicker of your lantern in cold shards of light.',
    },
  ],
  faerie_twilight: [
    {
      title: 'Rose-Misted Glade',
      text: 'Bioluminescent toadstools and trailing pink mist blur the boundaries between stone and tree. Distant harp notes hang in the stillness with no player in sight.',
    },
    {
      title: 'Gilded Pastel Salon',
      text: 'Candy-pink plaster walls, gilt mirrors, and impossibly tall velvet chairs make the room feel like a dollhouse built for fickle immortals.',
    },
    {
      title: 'Twilight Hedgerow',
      text: 'Trimmed rose-hedges tower overhead under a frozen violet sunset. Petals drift sideways as though gravity itself barely pays attention here.',
    },
  ],
  default: [
    {
      title: 'Shadowed Stone Chamber',
      text: 'Damp stone blocks rise to a vaulted ceiling lost in gloom. Your torchlight flickers across worn flagstones, revealing old scuff marks and the faint scent of dust and iron.',
    },
    {
      title: 'Ancient Guardroom',
      text: 'Overturned wooden benches and a cold iron brazier suggest this room once served as a checkpoint. Deep shadows pool behind the corner stonework.',
    },
    {
      title: 'Forgotten Storeroom',
      text: 'Splintered casks, rusted iron hoops, and cobwebbed alcoves fill the perimeter of this quiet chamber. Whatever was stored here long ago has mostly rotted away.',
    },
    {
      title: 'Pillared Hallway Chamber',
      text: 'Thick square pillars divide this room into shadowed bays. Every clink of mail and bootstep rings sharply off the stone walls.',
    },
    {
      title: 'Carved Vault Room',
      text: 'Weathered bas-reliefs trace forgotten geometric borders along the upper walls. Dust motes swirl lazily through the warm glow of your lantern.',
    },
  ],
};

/** Locate which room index in `floor.rooms` contains `(x, y)` (returns -1 if in a doorway/corridor outside rooms). */
export function getRoomIndexAt(floor: DungeonFloor, x: number, y: number): number {
  if (!floor.rooms || floor.rooms.length === 0) return -1;
  // Prefer the tightest matching room if bounding boxes overlap slightly
  let bestIdx = -1;
  let bestArea = Infinity;
  for (let i = 0; i < floor.rooms.length; i++) {
    const r = floor.rooms[i];
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
      const area = r.w * r.h;
      if (area < bestArea) {
        bestArea = area;
        bestIdx = i;
      }
    }
  }
  return bestIdx;
}

/**
 * Generates an authentic 1981 TSR boxed-text DM narration for a given room on a dungeon floor!
 * Matches handcrafted module scripts first, then smart room-feature detection (Boss, Shrine, Library,
 * Vault, Stairs), then deterministic biome-tailored descriptions so every room feels handcrafted.
 */
export function getRoomNarration(
  dungeon: DungeonState,
  floor: DungeonFloor,
  roomIdx: number,
  customScripts?: Record<string, FloorNarrationScript>
): RoomNarration | null {
  if (floor.isExteriorClearing) return null;
  const room = floor.rooms[roomIdx];
  if (!room) return null;
  // Skip tiny 1–3 tile corridor alcoves so narration only triggers for actual rooms/chambers!
  if (room.w * room.h < 6) return null;

  const inRoom = (px: number, py: number): boolean =>
    px >= room.x && px < room.x + room.w && py >= room.y && py < room.y + room.h;

  const script = floor.blueprintId
    ? (customScripts?.[floor.blueprintId] ?? MODULE_FLOOR_NARRATIONS[floor.blueprintId])
    : undefined;
  const moduleTag = script?.moduleTag ?? `${dungeon.name.toUpperCase()} · FL ${floor.depth}`;

  const hasBoss = floor.monsters.some((m) => m.alive && Boolean(m.bossId) && inRoom(m.x, m.y));
  const hasEntry = inRoom(floor.stairsUp.x, floor.stairsUp.y);
  const hasDescent = Boolean(floor.stairsDown && inRoom(floor.stairsDown.x, floor.stairsDown.y));
  const hasLibrary = (floor.props ?? []).some((p) => p.kind === 'library' && inRoom(p.x, p.y));
  const hasShrine = (floor.props ?? []).some((p) => p.kind === 'shrine' && inRoom(p.x, p.y));
  const hasVault = floor.chests.some((c) => (c.locked || Boolean(c.lootItem)) && inRoom(c.x, c.y));
  const roomNpc = (floor.npcs ?? []).find((n) => !n.removed && inRoom(n.x, n.y));

  // 1. Boss Sanctum -> always a dramatic MAJOR Gold Box DM narration!
  if (hasBoss) {
    const boss = floor.monsters.find((m) => m.alive && Boolean(m.bossId) && inRoom(m.x, m.y));
    if (script?.boss) {
      return {
        roomIdx,
        eyebrow: `${moduleTag} — READ ALOUD`,
        title: script.boss.title,
        text: script.boss.text,
        icon: script.boss.icon ?? '☠️',
        major: true,
      };
    }
    return {
      roomIdx,
      eyebrow: `${moduleTag} — SANCTUM`,
      title: `Lair of ${boss?.name ?? 'the Dungeon Lord'}`,
      text: `The air grows taut and heavy as you cross the threshold. Torchlight flashes across dark banners and battle-scarred stone—${boss?.name ?? 'a formidable foe'} rises at the heart of the chamber to bar your way!`,
      icon: '☠️',
      major: true,
    };
  }

  // 2. Floor Entry Chamber
  if (hasEntry && script?.entry) {
    return {
      roomIdx,
      eyebrow: `${moduleTag} — READ ALOUD`,
      title: script.entry.title,
      text: script.entry.text,
      icon: script.entry.icon ?? '🔥',
      major: Boolean(script.entry.major),
    };
  }

  // 3. Curated Module Side Chambers (deterministic unique pick per roomIdx!)
  if (script?.chambers && script.chambers.length > 0 && roomIdx < script.chambers.length + 1) {
    const cIdx = Math.max(0, roomIdx - (hasEntry ? 0 : 1)) % script.chambers.length;
    const ch = script.chambers[cIdx];
    if (ch && roomIdx <= script.chambers.length) {
      return {
        roomIdx,
        eyebrow: `${moduleTag} — DM DESCRIPTION`,
        title: ch.title,
        text: ch.text,
        icon: ch.icon ?? '📜',
        major: Boolean(ch.major),
      };
    }
  }

  // 4. Special Feature Chambers (Library, Shrine, NPC, Vault, Descent)
  if (hasLibrary) {
    return {
      roomIdx,
      eyebrow: `${moduleTag} — DM DESCRIPTION`,
      title: 'Dusty Arcane Archive',
      text: 'Tall timber bookcases crowd the stonework, packed with leather-bound grimoires, brass calipers, and rolled vellum charts. A faint scent of dried cedar and old spell-ink hangs in the quiet air.',
      icon: '📚',
    };
  }
  if (hasShrine) {
    return {
      roomIdx,
      eyebrow: `${moduleTag} — DM DESCRIPTION`,
      title: 'Carved Sanctuary Alcove',
      text: 'A weathered stone basin and carved altar stand untouched amid the gloom. Even in these perilous halls, a hushed aura of ancient power lingers around the stonework.',
      icon: '⛩️',
    };
  }
  if (roomNpc) {
    return {
      roomIdx,
      eyebrow: `${moduleTag} — DM DESCRIPTION`,
      title: `${roomNpc.name}’s Corner`,
      text: `Movement stirs beside the stonework—not a snarling beast, but ${roomNpc.name} (${roomNpc.title}), peering warily into your torchlight as though waiting for allies or parley.`,
      icon: '🗣️',
    };
  }
  if (hasDescent && script?.descent) {
    return {
      roomIdx,
      eyebrow: `${moduleTag} — DM DESCRIPTION`,
      title: script.descent.title,
      text: script.descent.text,
      icon: script.descent.icon ?? '🪜',
    };
  }
  if (hasDescent && !hasEntry) {
    return {
      roomIdx,
      eyebrow: `${moduleTag} — DM DESCRIPTION`,
      title: 'The Descending Stairwell',
      text: `Worn stone steps spiral downward into deeper darkness toward Floor ${floor.depth + 1}. A cold updraft carries faint, unsettling echoes from the levels below.`,
      icon: '🪜',
    };
  }
  if (hasVault) {
    return {
      roomIdx,
      eyebrow: `${moduleTag} — DM DESCRIPTION`,
      title: 'Iron-Bound Treasury Chamber',
      text: 'Stout masonry and bolted corner bands mark this chamber as a strongroom. Your lantern gleams off iron-bound chest clasps resting against the far wall—watch closely for lock traps!',
      icon: '🗝️',
    };
  }

  // 5. Biome-Tailored Deterministic Fallback Pool (never repeats across adjacent rooms!)
  const poolKey: string =
    dungeon.theme === 'crypt'
      ? 'crypt'
      : dungeon.theme === 'cavern' ||
          dungeon.theme === 'pit' ||
          dungeon.theme === 'caves_of_chaos' ||
          dungeon.theme === 'horror_hill' ||
          dungeon.theme === 'journey_rock'
        ? 'cavern'
        : dungeon.theme === 'lost_city'
          ? 'lost_city'
          : dungeon.theme === 'silver_palace' || dungeon.theme === 'rahasia_temple'
            ? 'palace'
            : dungeon.theme === 'ruins' ||
                dungeon.theme === 'castle_caldwell' ||
                dungeon.theme === 'quasqueton'
              ? 'ruins'
              : 'default';
  const pool = BIOME_CHAMBER_POOLS[poolKey] ?? BIOME_CHAMBER_POOLS.default;
  const pickIdx = (hashSeed(floor.seed, 'room_pool') + roomIdx) % pool.length;
  const chosen = pool[pickIdx];

  return {
    roomIdx,
    eyebrow: `${moduleTag} — DM DESCRIPTION`,
    title: chosen.title,
    text: chosen.text,
    icon: chosen.icon ?? '📜',
  };
}

export function getBiomeLabelForNarration(theme: BiomeId): string {
  return theme.replace(/_/g, ' ').toUpperCase();
}
