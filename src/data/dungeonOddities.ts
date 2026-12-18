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
        tag: "10' Pole · Safe",
        detail: 'Safely reveals whether the pool is healing, arcane, or caustic before anyone drinks.',
        tone: 'magic',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'probe_magic',
        kind: 'probe',
        label: 'Cast Detect Magic on the Basin',
        tag: 'Spell · Safe',
        detail: 'Reads the exact enchantment inside the pool without consuming a charge if already memorized/scroll.',
        tone: 'magic',
        requires: { spell: 'detect-magic', notProbedOnly: true },
      },
      {
        id: 'drink',
        kind: 'drink_pool',
        label: 'Drink a Careful Sip',
        tag: 'Risk / Reward',
        detail: 'Could heal the band & purge poison, reveal floor layout, or scald/poison if caustic!',
        tone: 'gold',
      },
      {
        id: 'bottle',
        kind: 'bottle_pool',
        label: 'Bottle a Sample into a Vial',
        tag: 'Loot / Utility',
        detail: 'Draws off a free Potion of Healing (if benign), Holy Water, or a volatile Oil Flask (if caustic).',
        tone: 'gold',
      },
      {
        id: 'coin',
        kind: 'offering',
        label: 'Toss 10 GP into the Wishing Basin',
        tag: '10 GP · Safe',
        detail: 'Classic B/X wishing pool offering — grants a delve blessing or reveals a hidden secret/trap.',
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
        tag: "10' Pole · Safe",
        detail: 'Checks for hidden dart tubes, loose counterweights, and secret compartments.',
        tone: 'magic',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'riddle',
        kind: 'riddle_lore',
        label: 'Answer the Riddle ("Fire") & Study Glyphs',
        tag: 'INT / MU / Elf / Cleric',
        detail: 'Rewards Delve XP, maps nearby hidden features, and records ancient lore in your Field Codex [B].',
        tone: 'gold',
      },
      {
        id: 'pry_gems',
        kind: 'pry_greedy',
        label: 'Pry Out the Gemstone Eyes',
        tag: 'Crowbar / Greedy · Risk',
        detail: 'Claims a rich pouch of cut gems (+90–160 GP) — risks springing a dart trap or echoing loud noise!',
        tone: 'danger',
      },
      {
        id: 'offer',
        kind: 'offering',
        label: 'Place 15 GP on the Stone Tongue',
        tag: '15 GP · Safe',
        detail: 'Appeases the oracle for a +1 ATK & Save delve blessing.',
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
        tag: "10' Pole · Safe",
        detail: 'Tests whether the tomb is quiet, gas-filled, or stirring inside.',
        tone: 'magic',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'bless',
        kind: 'bless_tomb',
        label: 'Sanctify & Open Peacefully (Cleric / Holy Water)',
        tag: 'Cleric or Holy Water · Safe',
        detail: 'Lays any restless spirit to rest (+40 XP), safely claiming grave gold & a minor relic or scroll!',
        tone: 'gold',
        requires: { heroClass: ['cleric'] },
      },
      {
        id: 'bless_water',
        kind: 'bless_tomb',
        label: 'Sprinkle Holy Water & Lift the Lid',
        tag: '1 Holy Water · Safe',
        detail: 'Uses 1 vial of Holy Water to pacify the tomb cleanly and claim the burial goods inside.',
        tone: 'gold',
        requires: { tool: 'holy_water' },
      },
      {
        id: 'heave',
        kind: 'open_tomb',
        label: 'Heave the Heavy Lid Open',
        tag: 'Crowbar / STR · Risk',
        detail: 'Claims buried treasure & loot, but noisy — and may wake a restless Skeleton or release burial gas!',
        tone: 'danger',
      },
      {
        id: 'rubbing',
        kind: 'riddle_lore',
        label: 'Read the Epitaph & Leave Tomb Sealed',
        tag: 'Safe · Codex + XP',
        detail: 'Leaves the dead undisturbed, recording epitaph lore & undead lore into your Field Codex [B] (+20 XP).',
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
        tag: '-1 Torch · Reveals Bottom',
        detail: 'Illuminates the water below to safely reveal treasure or hazards before reaching in.',
        tone: 'magic',
        requires: { tool: 'torch', notProbedOnly: true },
      },
      {
        id: 'fish',
        kind: 'fish_well',
        label: "Fish the Ledge with 10' Pole / Rope",
        tag: "10' Pole Bonus · Loot",
        detail: 'Snags sunken coins, iron spikes, or a sealed potion bottle from the depths (+25 XP).',
        tone: 'gold',
      },
      {
        id: 'drink_water',
        kind: 'draw_water',
        label: 'Draw Fresh Water & Fill Canteens',
        tag: 'Heal + Rations / Risk',
        detail: 'Pure spring water restores +1d3 HP & +1 Ration — murky water risks nausea!',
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
        tag: "10' Pole · Safe",
        detail: 'Tests the mirror safely from an angle to sense whether its magic is helpful or haunted.',
        tone: 'magic',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'gaze',
        kind: 'gaze_mirror',
        label: 'Wipe the Dust & Gaze Deeply In',
        tag: 'Map Reveal / Risk',
        detail: 'Can map huge swaths of unexplored rooms on this floor (+30 XP) — or inflict a chilling psychic shock!',
        tone: 'magic',
      },
      {
        id: 'inspect_frame',
        kind: 'inspect_hidden',
        label: 'Check Behind the Frame (Thief / Elf / Search)',
        tag: 'Safe · Hidden Stash',
        detail: 'Searches the molding for tucked-away scrolls, coins, or secret masonry marks.',
        tone: 'gold',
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
        label: 'Inspect Reagents Carefully (MU / Elf / Cleric)',
        tag: 'Scholarly · Safe',
        detail: 'Identifies stable vs. volatile flasks before decanting.',
        tone: 'magic',
        requires: { notProbedOnly: true },
      },
      {
        id: 'brew',
        kind: 'alch_brew',
        label: 'Decant & Synthesize the Active Alembic',
        tag: 'Potion / Oil · Skill Bonus',
        detail: 'Magic-Users, Clerics, and Herb-Gatherers safely extract a Potion of Healing or Oil Flasks (+30 XP)!',
        tone: 'gold',
      },
      {
        id: 'notes',
        kind: 'read_delver_journal',
        label: 'Study the Charred Lab Notebooks',
        tag: 'Safe · Bestiary + Codex',
        detail: 'Unlocks Tier 3 Bestiary mastery for a monster species on this floor & archives lab lore!',
        tone: 'magic',
      },
      {
        id: 'salvage',
        kind: 'salvage_supplies',
        label: 'Salvage Intact Oil & Glassware',
        tag: 'Safe · +Oil / GP',
        detail: 'Packs away usable oil flasks and silvered fittings cleanly.',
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
        tag: 'Safe · Bestiary + Floor Clue',
        detail: 'Reveals a floor creature’s Tier 3 weaknesses, marks a nearby secret/trap, and logs Codex lore!',
        tone: 'magic',
      },
      {
        id: 'salvage_pack',
        kind: 'salvage_supplies',
        label: 'Salvage Surviving Expedition Gear',
        tag: 'Safe · Torches / Spikes / Rations',
        detail: 'Recovers useful dungeon supplies (+Torches, Iron Spikes, Oil, or Rations) & spare coins.',
        tone: 'gold',
      },
      {
        id: 'rites',
        kind: 'last_rites',
        label: 'Speak Last Rites & Mark a Cairn',
        tag: 'Cleric Bonus · +XP & Morale',
        detail: 'Honors the fallen explorer (+30 XP, steadies Hireling morale +1, and grants a calm resolve).',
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
        tag: "10' Pole · Safe",
        detail: 'Checks safely for wall niches, drafts, or hidden critters before grabbing the cloth.',
        tone: 'magic',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'search_behind',
        kind: 'inspect_hidden',
        label: 'Pull Back the Cloth & Search the Wall',
        tag: 'Loot / Secret Reveal',
        detail: 'Checks for a recessed cache, reveals nearby secret doors/cracked walls, or recovers silver thread.',
        tone: 'gold',
      },
      {
        id: 'study_art',
        kind: 'riddle_lore',
        label: 'Study the Woven History & Heraldry',
        tag: 'Safe · Codex + XP',
        detail: 'Records historical lore into your Field Codex [B] and earns +20 Delve XP.',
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
        tag: '-1 Oil · Strong Blessing',
        detail: 'Burns 1 Oil Flask to heal, purge Poison/Disease, refill torchlight, and grant +1 ATK/Saves for this delve!',
        tone: 'gold',
        requires: { tool: 'oil' },
      },
      {
        id: 'ignite_torch',
        kind: 'ignite_brazier',
        label: 'Kindle the Resin with Your Torch',
        tag: 'Free · Safe Boon',
        detail: 'Lights the dry incense for a modest blessing, +20 XP, and restores active torch flame.',
        tone: 'magic',
      },
      {
        id: 'offer_gp',
        kind: 'offering',
        label: 'Place 15 GP in the Offering Bowl',
        tag: '15 GP · Safe',
        detail: 'Gains divine favor and illuminates nearby hidden hazards.',
        tone: 'normal',
        requires: { gold: 15 },
      },
      {
        id: 'scrape_gold',
        kind: 'pry_greedy',
        label: 'Pry Off the Gold Leaf Trim',
        tag: 'Greedy · GP / Risk',
        detail: 'Strips +75–125 GP in gold leaf — risks triggering a scorching flare or curse!',
        tone: 'danger',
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
        tag: 'Thief / Elf / Halfling Bonus',
        detail: 'Reveals monster counts & locations on this floor and logs Bestiary sightings (+25 XP)!',
        tone: 'magic',
      },
      {
        id: 'fish_grate',
        kind: 'fish_well',
        label: "Hook Snagged Pouch with 10' Pole",
        tag: "10' Pole · Silent Loot",
        detail: 'Fishes out dropped coins or a spare key/spike without making a sound.',
        tone: 'gold',
        requires: { tool: 'pole' },
      },
      {
        id: 'pry_grate',
        kind: 'pry_greedy',
        label: 'Pry the Iron Grate Loose with Crowbar',
        tag: 'Crowbar · Noisy Loot',
        detail: 'Yanks open the flue to grab tucked-away coins/supplies — loud metal screech alerts nearby foes!',
        tone: 'danger',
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
        label: 'Align the Brass Rings (MU / Dwarf / Thief / INT)',
        tag: 'Maps Unexplored Floor + XP',
        detail: 'Unveils unexplored chambers & corridors across this dungeon floor and logs Codex lore (+35 XP)!',
        tone: 'magic',
      },
      {
        id: 'study',
        kind: 'riddle_lore',
        label: 'Copy the Etched Star-Chart',
        tag: 'Safe · Codex + XP',
        detail: 'Safely records architectural geometry into your Field Codex [B] (+20 XP).',
        tone: 'normal',
      },
      {
        id: 'dismantle',
        kind: 'pry_greedy',
        label: 'Dismantle Brass Gears & Crystal Plumb',
        tag: 'Crowbar · GP / Risk',
        detail: 'Salvages +85–145 GP in fine clockwork parts — risks snapping a coiled spring!',
        tone: 'danger',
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
        tag: "10' Pole · Safe",
        detail: 'Checks the gills safely for edible varieties vs. violet choking puffballs.',
        tone: 'magic',
        requires: { tool: 'pole', notProbedOnly: true },
      },
      {
        id: 'forage',
        kind: 'forage_mushrooms',
        label: 'Forage Edible Cave-Caps',
        tag: 'Elf / Dwarf / Halfling / Herbalist',
        detail: 'Harvests +2–3 Rations (or Hearty Rations!) — unskilled picking risks spore sickness if toxic!',
        tone: 'gold',
      },
      {
        id: 'glow',
        kind: 'harvest_glow_spores',
        label: 'Harvest Luminous Lantern-Moss',
        tag: 'Safe · +25T Light + XP',
        detail: 'Refills +25–35 turns of cool underground light without burning a spare torch (+20 XP).',
        tone: 'magic',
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
