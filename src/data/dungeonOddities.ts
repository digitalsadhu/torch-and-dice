import { BackstoryPerkId } from '../engine/backstoryRegistry';
import { BiomeId, HeroClass, SpellId } from '../engine/types';

export type OddityVisualKind =
  | 'pool'
  | 'statue'
  | 'sarcophagus'
  | 'well'
  | 'mirror'
  | 'workbench'
  | 'camp'
  | 'tapestry'
  | 'brazier'
  | 'grate'
  | 'orrery'
  | 'mushrooms';

export type OddityActionKind =
  | 'probe'
  | 'drink_pool'
  | 'bottle_pool'
  | 'offering'
  | 'riddle_lore'
  | 'pry_greedy'
  | 'bless_tomb'
  | 'open_tomb'
  | 'drop_torch_well'
  | 'fish_well'
  | 'draw_water'
  | 'gaze_mirror'
  | 'inspect_hidden'
  | 'alch_brew'
  | 'salvage_supplies'
  | 'read_delver_journal'
  | 'last_rites'
  | 'ignite_brazier'
  | 'listen_grate'
  | 'align_orrery'
  | 'forage_mushrooms'
  | 'harvest_glow_spores';

export interface OddityActionRequirement {
  tool?: 'pole' | 'crowbar' | 'torch' | 'oil' | 'holy_water' | 'spikes';
  gold?: number;
  heroClass?: HeroClass[];
  minStat?: { stat: 'str' | 'int' | 'wis' | 'dex' | 'cha'; min: number };
  spell?: SpellId;
  perk?: BackstoryPerkId;
  notProbedOnly?: boolean;
}

export interface OddityActionDef {
  id: string;
  kind: OddityActionKind;
  label: string;
  tag: string;
  detail: string;
  tone: 'gold' | 'magic' | 'danger' | 'normal';
  requires?: OddityActionRequirement;
}

export interface DungeonOddityDef {
  id: string;
  name: string;
  icon: string;
  visual: OddityVisualKind;
  biomes: BiomeId[] | 'any';
  description: string;
  /** Revealed once the party safely probes/tests the oddity (index 0 = benign/rich, 1 = quirky/mixed, 2 = hazardous/trapped). */
  variantHints: [string, string, string];
  codexLore: string;
  actions: OddityActionDef[];
}

/**
 * 12 Classic 1981 B/X Non-Combat Dungeon Oddities ("Dungeon Toys")
 * Inspired by Moldvay Basic, B1 In Search of the Unknown, B2 Keep on the Borderlands,
 * B3 Palace of the Silver Princess, and B4 The Lost City.
 *
 * 100% engine-generic: campaign worlds can replace or extend this catalog via BiomeId affinities.
 */
export const DUNGEON_ODDITIES: DungeonOddityDef[] = [
  {
    id: 'alchemical_pool',
    name: 'Shimmering Alchemical Pool',
    icon: '🫧',
    visual: 'pool',
    biomes: 'any',
    description:
      'A sunken marble basin brims with softly glowing liquid that smells faintly of mint, ozone, and old silver. Tiny motes swirl beneath the surface — a classic dungeon wonder, or a trap for the careless.',
    variantHints: [
      'SAFE ELIXIR: Warm silver radiance coats the test — restorative waters that mend wounds and bottle cleanly into a Healing Potion!',
      'ARCANE DRAUGHT: Violet ripples hum with divination — drinking grants a Clairvoyant glimpse of this floor, or coats steel with silvered sheen.',
      'TOXIC ALCHEMY: Acrid green bubbles hiss violently — drinking will poison the unwary, though tossing an offering may still appease its ward.',
    ],
    codexLore:
      'Old dungeon builders often left enchanted basins for temple initiates; testing the surface with a 10-foot pole or Detect Magic separates healing elixirs from caustic traps.',
    actions: [
      {
        id: 'probe_pole',
        kind: 'probe',
        label: "Dip 10' Pole to Test the Liquid",
        tag: "10' Pole",
        detail: 'Stir the surface from arm’s length and watch how the wood reacts.',
        tone: 'normal',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'probe_magic',
        kind: 'probe',
        label: 'Cast Detect Magic on the Basin',
        tag: 'Spell',
        detail: 'Sense the nature of the enchantment lingering inside the basin.',
        tone: 'normal',
        requires: { spell: 'detect-magic', notProbedOnly: true },
      },
      {
        id: 'drink',
        kind: 'drink_pool',
        label: 'Drink a Careful Sip',
        tag: '',
        detail: 'Cup a small mouthful directly from the shimmering liquid.',
        tone: 'normal',
      },
      {
        id: 'bottle',
        kind: 'bottle_pool',
        label: 'Bottle a Sample into a Vial',
        tag: '',
        detail: 'Draw off a flask of the liquid to carry in your expedition pack.',
        tone: 'normal',
      },
      {
        id: 'coin',
        kind: 'offering',
        label: 'Toss 10 GP into the Wishing Basin',
        tag: '10 GP',
        detail: 'Drop a handful of gold coins into the basin as a traditional offering.',
        tone: 'normal',
        requires: { gold: 10 },
      },
    ],
  },
  {
    id: 'whispering_visage',
    name: 'Whispering Stone Visage',
    icon: '🗿',
    visual: 'statue',
    biomes: ['crypt', 'ruins', 'lost_city', 'silver_palace', 'rahasia_temple', 'pit', 'castle_caldwell'],
    description:
      'A towering carved face jutting from the masonry stares with twin gemstone eyes. As torchlight touches its lips, a dry whisper echoes: "What walks without legs, eats without teeth, and dies when fed water?"',
    variantHints: [
      'HONEST ORACLE: The stone mouth conceals no needle or snare — answering its riddle opens a secret cache beneath its chin.',
      'GREEDY WARD: The gems are loosely set, but an alarm counterweight waits behind the left eye socket.',
      'SNARED MOUTH: Hairline dart tubes line the jaw — prying the eyes recklessly will fire a poison dart!',
    ],
    codexLore:
      'Talking stone masks guard ancient thresholds across old sanctuaries. Answering their riddles peacefully rewards wisdom, while prying out their jeweled eyes invites ancient wards.',
    actions: [
      {
        id: 'probe_pole',
        kind: 'probe',
        label: "Tap the Mouth & Sockets with 10' Pole",
        tag: "10' Pole",
        detail: 'Tap the carved masonry and eye sockets from a distance to test the stonework.',
        tone: 'normal',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'riddle',
        kind: 'riddle_lore',
        label: 'Answer the Riddle ("Fire") & Study Glyphs',
        tag: 'INT / MU / Elf / Cleric',
        detail: 'Speak your answer to the carved visage and inspect the surrounding runes.',
        tone: 'normal',
      },
      {
        id: 'pry_gems',
        kind: 'pry_greedy',
        label: 'Pry Out the Gemstone Eyes',
        tag: 'Crowbar',
        detail: 'Wedge steel behind the twin gem settings and work them loose from the stone.',
        tone: 'normal',
      },
      {
        id: 'offer',
        kind: 'offering',
        label: 'Place 15 GP on the Stone Tongue',
        tag: '15 GP',
        detail: 'Lay a tribute of coin upon the carved stone tongue.',
        tone: 'normal',
        requires: { gold: 15 },
      },
    ],
  },
  {
    id: 'sealed_sarcophagus',
    name: 'Carved Reliquary Sarcophagus',
    icon: '⚰️',
    visual: 'sarcophagus',
    biomes: ['crypt', 'ruins', 'lost_city', 'castle_caldwell', 'silver_palace', 'caves_of_chaos'],
    description:
      'A heavy limestone tomb lid bears the likeness of an armored sentinel clutching a bronze scroll case. Ancient script warns: "Disturb not the watcher’s peace without prayer or silver."',
    variantHints: [
      'RESTFUL TOMB: The bones inside are peacefully at rest — rich grave-goods and a scroll wait cleanly beneath the slab.',
      'GRAVE CHILL: Stale burial vapors cling under the rim — blessing first dissipates the miasma before opening.',
      'RESTLESS GUARDIAN: Scratching echoes faintly inside! Opening without Cleric rites or Holy Water risks waking a hostile undead!',
    ],
    codexLore:
      'Borderland barrow-tombs frequently hold silver offerings and sealed scrolls — Clerics who sanctify a lid before prying it open avoid rousing restless dead.',
    actions: [
      {
        id: 'probe_pole',
        kind: 'probe',
        label: "Listen & Tap Rim with 10' Pole",
        tag: "10' Pole",
        detail: 'Sound the limestone seam and listen closely for movement or drafts inside.',
        tone: 'normal',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'bless',
        kind: 'bless_tomb',
        label: 'Sanctify & Open Peacefully',
        tag: 'Cleric',
        detail: 'Recite funeral rites over the stone lid before sliding it aside.',
        tone: 'normal',
        requires: { heroClass: ['cleric'] },
      },
      {
        id: 'bless_water',
        kind: 'bless_tomb',
        label: 'Sprinkle Holy Water & Lift the Lid',
        tag: '1 Holy Water',
        detail: 'Anoint the burial seal with a vial of Holy Water before lifting the slab.',
        tone: 'normal',
        requires: { tool: 'holy_water' },
      },
      {
        id: 'heave',
        kind: 'open_tomb',
        label: 'Heave the Heavy Lid Open',
        tag: 'Crowbar / STR',
        detail: 'Put your shoulders to the limestone lid and shove it off the sarcophagus.',
        tone: 'normal',
      },
      {
        id: 'rubbing',
        kind: 'riddle_lore',
        label: 'Read the Epitaph & Leave Tomb Sealed',
        tag: '',
        detail: 'Transcribe the carved inscriptions and leave the dead undisturbed.',
        tone: 'normal',
      },
    ],
  },
  {
    id: 'echoing_well',
    name: 'Echoing Underground Well',
    icon: '🪣',
    visual: 'well',
    biomes: 'any',
    description:
      'A mossy circular well shaft drops thirty feet into cool darkness. Faint ripples and a distant metallic glint shimmer far below at the waterline.',
    variantHints: [
      'GLINTING CACHE: Torchlight reveals a watertight leather satchel caught on a ledge with clear spring water below!',
      'DEEP CISTERN: Clear drinkable spring water and a few scattered silver coins rest on the silt.',
      'MURKY DEPTHS: Sluggish mineral scum coats the water — fishing brings up rusty iron spikes, but drinking will sicken!',
    ],
    codexLore:
      'Old keep cisterns and cavern wells often conceal dropped purses from retreating delvers — dropping a lit torch down first is a timeless B/X scouting trick.',
    actions: [
      {
        id: 'drop_torch',
        kind: 'drop_torch_well',
        label: 'Drop a Lit Torch Down the Shaft',
        tag: '-1 Torch',
        detail: 'Toss a burning brand into the well to illuminate the waterline below.',
        tone: 'normal',
        requires: { tool: 'torch', notProbedOnly: true },
      },
      {
        id: 'fish',
        kind: 'fish_well',
        label: "Fish the Ledge with 10' Pole / Rope",
        tag: "10' Pole",
        detail: 'Lower a hook down the damp stonework to feel along the submerged ledge.',
        tone: 'normal',
      },
      {
        id: 'drink_water',
        kind: 'draw_water',
        label: 'Draw Fresh Water & Fill Canteens',
        tag: '',
        detail: 'Haul up the weathered bucket and drink from the cold shaft water.',
        tone: 'normal',
      },
    ],
  },
  {
    id: 'clairvoyant_mirror',
    name: 'Tarnished Silvered Mirror',
    icon: '🪞',
    visual: 'mirror',
    biomes: ['ruins', 'silver_palace', 'castle_caldwell', 'lost_city', 'crypt', 'quasqueton', 'rahasia_temple'],
    description:
      'A tall, frost-rimmed mirror stands bolted to the wall. Even in dim torchlight, the reflections seem a half-heartbeat slow — showing corridors beyond the stone.',
    variantHints: [
      'CLAIRVOYANT GLASS: Ancient scrying silver — gazing in reveals unexplored chambers across this dungeon floor!',
      'HOLLOW FRAME: A thin gap behind the gilded molding hides a rolled parchment scroll and a catch.',
      'DREAD REFLECTION: Pale shadows lurk inside the mercury backing — staring directly chills the viewer’s nerves!',
    ],
    codexLore:
      'Scrying mirrors left by old archmages can unveil hidden corridors across an entire dungeon level, though cracked glass sometimes harbors lingering psychic chills.',
    actions: [
      {
        id: 'probe_pole',
        kind: 'probe',
        label: "Tap Frame & Glass Angle with 10' Pole",
        tag: "10' Pole",
        detail: 'Inspect the silvered glass from an oblique angle without staring straight in.',
        tone: 'normal',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'gaze',
        kind: 'gaze_mirror',
        label: 'Wipe the Dust & Gaze Deeply In',
        tag: '',
        detail: 'Clear the frost from the glass and look directly into the shifting reflection.',
        tone: 'normal',
      },
      {
        id: 'inspect_frame',
        kind: 'inspect_hidden',
        label: 'Check Behind the Frame',
        tag: 'Thief / Elf',
        detail: 'Run gloved fingers along the molding and gap behind the wall bolts.',
        tone: 'normal',
      },
    ],
  },
  {
    id: 'alchemist_workbench',
    name: 'Abandoned Alchemist’s Workbench',
    icon: '⚗️',
    visual: 'workbench',
    biomes: ['quasqueton', 'ruins', 'silver_palace', 'castle_caldwell', 'pit', 'crypt', 'city_streets'],
    description:
      'Cracked retorts, copper coils, wax-sealed flasks, and charred notebooks clutter a heavy oak bench. One alembic still drips pale amber drops into a crystal receiver.',
    variantHints: [
      'STABLE REAGENTS: Clean healing distillates and lamp oil — a skilled hand can decant a Potion of Healing & Oil!',
      'MIXED TINCTURES: Half-finished fire-pitch and herbal salves — salvageable for Oil Flasks and lab lore.',
      'VOLATILE RESIDUE: Unstable nitro-salts crust the glassware — sloppy handling could trigger a 1d4 blast!',
    ],
    codexLore:
      'Wizards and frontier alchemists often abandon workshops in haste; careful inspection yields lamp oil, healing brews, and invaluable monster anatomy sketches.',
    actions: [
      {
        id: 'probe_magic',
        kind: 'probe',
        label: 'Inspect Reagents Carefully',
        tag: 'MU / Elf / Cleric',
        detail: 'Examine the crusted stoppers, labels, and sediment before touching the glassware.',
        tone: 'normal',
        requires: { notProbedOnly: true },
      },
      {
        id: 'brew',
        kind: 'alch_brew',
        label: 'Decant & Synthesize the Active Alembic',
        tag: 'MU / Cleric',
        detail: 'Draw off the dripping amber distillate from the copper coil receiver.',
        tone: 'normal',
      },
      {
        id: 'notes',
        kind: 'read_delver_journal',
        label: 'Study the Charred Lab Notebooks',
        tag: '',
        detail: 'Leaf through the soot-stained sketches and alchemical margin notes.',
        tone: 'normal',
      },
      {
        id: 'salvage',
        kind: 'salvage_supplies',
        label: 'Salvage Intact Oil & Glassware',
        tag: '',
        detail: 'Gather any unbroken flasks and fittings from the oak bench.',
        tone: 'normal',
      },
    ],
  },
  {
    id: 'fallen_delver_camp',
    name: 'Fallen Delver’s Cold Camp',
    icon: '🎒',
    visual: 'camp',
    biomes: 'any',
    description:
      'Cold ash rings a hastily abandoned bedroll beside a notched wooden shield and a tattered oilskin journal. Whoever camped here broke camp in a hurry — or never left.',
    variantHints: [
      'WELL-STOCKED PACK: Intact torches, iron spikes, rations, and detailed floor sketches lie untouched!',
      'TORN JOURNAL: Half the supplies spoiled, but the explorer’s scribbled monster notes & secret map clues survive.',
      'LOOTED BIVOUAC: Scavengers took the coin, leaving only spare gear and a warning scratched into the ash.',
    ],
    codexLore:
      'Every deep dungeon remembers earlier companies. Reading their journals reveals monster weaknesses and secret doors before you walk into the same fate.',
    actions: [
      {
        id: 'read_journal',
        kind: 'read_delver_journal',
        label: 'Read the Oilskin Field Journal',
        tag: '',
        detail: 'Examine the damp entries and pencil sketches left by the earlier expedition.',
        tone: 'normal',
      },
      {
        id: 'salvage_pack',
        kind: 'salvage_supplies',
        label: 'Salvage Surviving Expedition Gear',
        tag: '',
        detail: 'Search the abandoned bedroll and pack for usable supplies.',
        tone: 'normal',
      },
      {
        id: 'rites',
        kind: 'last_rites',
        label: 'Speak Last Rites & Mark a Cairn',
        tag: 'Cleric',
        detail: 'Pause to pile stones over the cold ash and offer a quiet prayer.',
        tone: 'normal',
      },
    ],
  },
  {
    id: 'ancient_tapestry',
    name: 'Moth-Eaten Woven Tapestry',
    icon: '🧵',
    visual: 'tapestry',
    biomes: ['ruins', 'silver_palace', 'castle_caldwell', 'quasqueton', 'lost_city', 'crypt', 'city_streets'],
    description:
      'A floor-to-ceiling banner embroidered with faded gold thread hangs loose along the stone wall, stirring slightly in a cold draft from behind the cloth.',
    variantHints: [
      'HIDDEN CACHE: A recessed wall niche behind the weaving holds a pouch of silver and a rolled scroll!',
      'DRAFTY MASONRY: The draft leaks through a hairline seam — sweeping behind exposes a hidden passage or clue!',
      'DUSTY NEST: Dry cobwebs and brittle rot cling behind the hem — pulling hastily risks stirring stinging spores.',
    ],
    codexLore:
      'Seasoned B/X delvers never walk past a hanging tapestry without poking behind it with a 10-foot pole — half the secret doors in the Borderlands hide behind faded wool.',
    actions: [
      {
        id: 'probe_pole',
        kind: 'probe',
        label: "Sweep Behind the Tapestry with 10' Pole",
        tag: "10' Pole",
        detail: 'Lift the heavy hem at arm’s length and probe the stone wall behind it.',
        tone: 'normal',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'search_behind',
        kind: 'inspect_hidden',
        label: 'Pull Back the Cloth & Search the Wall',
        tag: '',
        detail: 'Draw the wool weaving aside and inspect the masonry beneath.',
        tone: 'normal',
      },
      {
        id: 'study_art',
        kind: 'riddle_lore',
        label: 'Study the Woven History & Heraldry',
        tag: '',
        detail: 'Trace the faded gold embroidery and ancient crests stitched into the banner.',
        tone: 'normal',
      },
    ],
  },
  {
    id: 'offering_brazier',
    name: 'Bronze Incense Brazier',
    icon: '🪔',
    visual: 'brazier',
    biomes: ['lost_city', 'crypt', 'ruins', 'silver_palace', 'caves_of_chaos', 'pit', 'rahasia_temple'],
    description:
      'A three-legged bronze bowl crusted with hardened myrrh and gold leaf sits unlit at the center of an etched circle. Faint sparks dance when steel passes near.',
    variantHints: [
      'BLESSED INCENSE: Pure temple resin — lighting it fills the hall with restorative smoke that cures ailments & blesses blades!',
      'WARDING FLAME: Igniting the bowl restores torchlight and pushes back creeping shadows across the floor.',
      'SOOTY HEX: Tarry black pitch coats the base — scraping off the gold leaf will anger its ward unless cleansed with flame.',
    ],
    codexLore:
      'Unlit temple braziers respond to lamp oil or coin offerings; igniting sacred resins cleanses poison and fortifies delvers for deep rooms ahead.',
    actions: [
      {
        id: 'ignite_oil',
        kind: 'ignite_brazier',
        label: 'Anoint with Oil & Ignite Sacred Incense',
        tag: '-1 Oil',
        detail: 'Pour a flask of oil across the hardened myrrh and touch flame to the bowl.',
        tone: 'normal',
        requires: { tool: 'oil' },
      },
      {
        id: 'ignite_torch',
        kind: 'ignite_brazier',
        label: 'Kindle the Resin with Your Torch',
        tag: '',
        detail: 'Hold your lit torch to the dry resin crusting the bronze bowl.',
        tone: 'normal',
      },
      {
        id: 'offer_gp',
        kind: 'offering',
        label: 'Place 15 GP in the Offering Bowl',
        tag: '15 GP',
        detail: 'Set a tribute of gold coins inside the etched circle.',
        tone: 'normal',
        requires: { gold: 15 },
      },
      {
        id: 'scrape_gold',
        kind: 'pry_greedy',
        label: 'Pry Off the Gold Leaf Trim',
        tag: '',
        detail: 'Work a dagger blade under the gilded trim bolted around the rim.',
        tone: 'normal',
      },
    ],
  },
  {
    id: 'acoustic_grate',
    name: 'Iron Ventilation Grate',
    icon: '🕳️',
    visual: 'grate',
    biomes: 'any',
    description:
      'A rusted iron floor grate vents cool drafts from deeper chambers. Muffled footsteps, rattling gear, and distant voices drift softly up the stone flue.',
    variantHints: [
      'CLEAR ECHOES: Voices carry crisply up the shaft — listening maps nearby monsters & reveals their species cleanly!',
      'WEDGED POUCH: Something metallic is snagged on a crossbar just below the iron slats!',
      'LOOSE BOLTS: The iron bars are rusted thin — prying noisily will echo straight into adjacent rooms.',
    ],
    codexLore:
      'Air shafts and sluice grates are a scout’s best friend: eavesdropping reveals what lurks in sealed rooms long before you kick down the door.',
    actions: [
      {
        id: 'listen',
        kind: 'listen_grate',
        label: 'Press Ear to the Grate & Scout Echoes',
        tag: 'Thief / Elf / Halfling',
        detail: 'Kneel silently over the iron slats and listen to sounds carried up the flue.',
        tone: 'normal',
      },
      {
        id: 'fish_grate',
        kind: 'fish_well',
        label: "Hook Snagged Pouch with 10' Pole",
        tag: "10' Pole",
        detail: 'Thread the pole between the rusted bars to snag whatever hangs below.',
        tone: 'normal',
        requires: { tool: 'pole' },
      },
      {
        id: 'pry_grate',
        kind: 'pry_greedy',
        label: 'Pry the Iron Grate Loose with Crowbar',
        tag: 'Crowbar',
        detail: 'Wedge your crowbar under the corroded iron bolts and lever the grate up.',
        tone: 'normal',
        requires: { tool: 'crowbar' },
      },
    ],
  },
  {
    id: 'clockwork_orrery',
    name: 'Brass Wayfinder Orrery',
    icon: '🧭',
    visual: 'orrery',
    biomes: ['quasqueton', 'silver_palace', 'castle_caldwell', 'lost_city', 'ruins', 'pit', 'journey_rock'],
    description:
      'Interlocking rings of tarnished brass spin sluggishly around a crystal plumb-bob etched with floor runes. A half-aligned dial clicks whenever someone steps closer.',
    variantHints: [
      'CARTOGRAPHER ENGINE: Aligning the rings projects a blue-gold floor schematic, charting unexplored rooms!',
      'BRASS TREASURY: Fine dwarf-wrought gears and silver counterweights can be salvaged cleanly.',
      'TAUT SPRING: Over-winding the central mainspring without finesse could snap a brass shard!',
    ],
    codexLore:
      'Master masons and dwarven engineers built mechanical wayfinders to track deep tunnel networks; aligning one maps entire unexplored corridors.',
    actions: [
      {
        id: 'align',
        kind: 'align_orrery',
        label: 'Align the Brass Rings',
        tag: 'MU / Dwarf / Thief',
        detail: 'Turn the tarnished interlocking rings until the etched runes line up.',
        tone: 'normal',
      },
      {
        id: 'study',
        kind: 'riddle_lore',
        label: 'Copy the Etched Star-Chart',
        tag: '',
        detail: 'Sketch the markings and geometric ratios into your field notes.',
        tone: 'normal',
      },
      {
        id: 'dismantle',
        kind: 'pry_greedy',
        label: 'Dismantle Brass Gears & Crystal Plumb',
        tag: 'Crowbar',
        detail: 'Break down the clockwork assembly to harvest the brass gears and crystal.',
        tone: 'normal',
      },
    ],
  },
  {
    id: 'mushroom_grotto',
    name: 'Luminous Mushroom Grotto',
    icon: '🍄',
    visual: 'mushrooms',
    biomes: ['cavern', 'caves_of_chaos', 'horror_hill', 'borderlands_wilds', 'quasqueton', 'crypt', 'journey_rock'],
    description:
      'Clusters of pale blue bioluminescent shelf-fungi and plump brown cave-caps thrive along a damp seep. A faint sweet aroma mingles with earthy moss.',
    variantHints: [
      'CHOICE CAVE-CAPS: Sweet edible tunnel mushrooms (+Hearty Rations!) alongside harmless glow-moss for your lanterns.',
      'LANTERN SPORES: Bitter to eat, but the luminous caps smear onto torches for +30 turns of bright blue-green light!',
      'CHOKING PUFFBALLS: Violet spore-sacs hide beneath the shelf — rough harvesting without an herbalist/Elf risks toxic spores!',
    ],
    codexLore:
      'Underground mushroom patches have kept many stranded expeditions fed when iron rations ran dry — provided an Elf, Dwarf, Halfling, or Herb-Gatherer sorts the caps.',
    actions: [
      {
        id: 'probe_pole',
        kind: 'probe',
        label: "Turn Caps Over with 10' Pole",
        tag: "10' Pole",
        detail: 'Flip several shelf-caps from a distance to inspect the gills and spores.',
        tone: 'normal',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'forage',
        kind: 'forage_mushrooms',
        label: 'Forage Edible Cave-Caps',
        tag: 'Elf / Dwarf / Halfling',
        detail: 'Cut plump cave-caps from the damp seep to pack into your ration sacks.',
        tone: 'normal',
      },
      {
        id: 'glow',
        kind: 'harvest_glow_spores',
        label: 'Harvest Luminous Lantern-Moss',
        tag: '',
        detail: 'Scrape pale bioluminescent moss onto a torch-head or lantern frame.',
        tone: 'normal',
      },
    ],
  },
];

export const DUNGEON_ODDITIES_BY_ID: Record<string, DungeonOddityDef> = Object.fromEntries(
  DUNGEON_ODDITIES.map((o) => [o.id, o])
);

export function getOdditiesForBiome(biome: BiomeId): DungeonOddityDef[] {
  const matching = DUNGEON_ODDITIES.filter(
    (o) => o.biomes === 'any' || o.biomes.includes(biome)
  );
  return matching.length > 0 ? matching : DUNGEON_ODDITIES;
}
