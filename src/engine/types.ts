export type HeroClass =
  | 'fighter'
  | 'cleric'
  | 'thief'
  | 'magic-user'
  | 'dwarf'
  | 'elf'
  | 'halfling';

export type HirelingRole = 'torchbearer' | 'porter';

export interface AbilityScores {
  str: number;
  int: number;
  wis: number;
  con: number;
  dex: number;
  cha: number;
}

export interface SavingThrows {
  deathPoison: number;
  wands: number;
  paralysisStone: number;
  breath: number;
  spells: number;
}

export type SaveCategory = keyof SavingThrows;

export type ItemTrait =
  | 'silvered'
  | 'venomward'
  | 'silent_step'
  | 'revealing'
  | 'heavy_idol'
  | 'pit_bane'
  | 'divination_wand'
  | 'fake_magic'
  | 'devouring'
  | 'snake_coil'
  | 'paralyze_wand'
  | 'healing_staff'
  | 'enemy_detect'
  | 'prot_good'
  | 'fire_gland'
  | 'glowing_light'
  | 'silver_honor'
  | 'fire_ward'
  | 'dragon_bane'
  | 'ogre_strength';

export interface WeaponDef {
  id: string;
  name: string;
  damageDice: number;
  damageSides: number;
  range: number;
  costGp: number;
  weightCn: number;
  allowedClasses: HeroClass[];
  twoHanded?: boolean;
  magicBonus?: number;
  minOutfitterLevel?: number;
  trait?: ItemTrait;
}

export interface ArmorDef {
  id: string;
  name: string;
  baseAc: number;
  costGp: number;
  weightCn: number;
  allowedClasses: HeroClass[];
  magicBonus?: number;
  minOutfitterLevel?: number;
  trait?: ItemTrait;
}

export type SpellId =
  | 'sleep'
  | 'magic-missile'
  | 'shield'
  | 'light'
  | 'charm-person'
  | 'floating-disc'
  | 'protection-from-evil'
  | 'detect-magic'
  | 'web'
  | 'knock'
  | 'mirror-image'
  | 'invisibility'
  | 'cure-light-wounds'
  | 'remove-fear'
  | 'hold-person'
  | 'bless'
  | 'find-traps';

export interface SpellDef {
  id: SpellId;
  name: string;
  school: 'arcane' | 'divine';
  level: number;
  range: number;
  description: string;
}

export type ItemCategory = 'weapon' | 'armor' | 'shield' | 'ring' | 'trinket' | 'potion' | 'scroll' | 'relic';

export interface InventoryItem {
  id: string;
  category: ItemCategory;
  templateId: string;
  /** Optional key into NAMED_ITEMS so dialogues/quests can reliably detect named weapons/armor too. */
  namedId?: string;
  name: string;
  unidentifiedName?: string;
  identified: boolean;
  magicBonus?: number;
  trait?: ItemTrait;
  cursed?: boolean;
  weightCn: number;
  valueGp: number;
  spellId?: SpellId;
  potionEffect?: 'heal' | 'antidote' | 'silvery_elixir' | 'control_tentacle' | 'invisibility' | 'stone_to_flesh' | 'diminution';
  charges?: number;
  questId?: string;
}

export interface PartyMember {
  id: string;
  name: string;
  kind: 'hero' | 'hireling';
  heroClass?: HeroClass;
  hirelingRole?: HirelingRole;
  level: number;
  xp: number;
  nextLevelXp: number;
  abilities: AbilityScores;
  hp: number;
  maxHp: number;
  baseAttackBonus: number;
  weaponId: string;
  backupWeaponId?: string;
  weaponMagicBonus?: number;
  backupWeaponMagicBonus?: number;
  weaponDisplayName?: string;
  backupWeaponDisplayName?: string;
  weaponTrait?: ItemTrait;
  backupWeaponTrait?: ItemTrait;
  weaponCursed?: boolean;
  backupWeaponCursed?: boolean;
  armorId: string;
  armorMagicBonus?: number;
  armorDisplayName?: string;
  armorTrait?: ItemTrait;
  hasShield: boolean;
  shieldMagicBonus?: number;
  shieldDisplayName?: string;
  ringBonusAc?: number;
  ringDisplayName?: string;
  ringTrait?: ItemTrait;
  /** Utility Relic / Boots / Lantern slot (separate from Ring!) */
  trinketBonusAc?: number;
  trinketDisplayName?: string;
  trinketTrait?: ItemTrait;
  trinketTemplateId?: string;
  spellbook: SpellId[];
  spellsMemorized: SpellId[];
  spellsRemaining: SpellId[];
  scrolls: SpellId[];
  alive: boolean;
  x: number;
  y: number;
  hasMoved: boolean;
  movesRemaining: number;
  maxMoves: number;
  hasActed: boolean;
  guarding: boolean;
  shieldBuffRounds?: number;
  protEvilRounds?: number;
  mirrorImages?: number;
  invisible?: boolean;
  blessCombatRounds?: number;
  fearWardRounds?: number;
  paralyzedRounds?: number;
  blindedRounds?: number;
  silencedRounds?: number;
  stenchedRounds?: number;
  laughingRounds?: number;
  snaredRounds?: number;
  diminishedRounds?: number;
  poisoned?: boolean;
  diseased?: boolean;
  petrified?: boolean;
  /** Sleeper traitor ID (e.g. Keep Area 7b Evil Priest who betrays the party mid-combat in the Caves!) */
  traitorId?: string;
  /** Pit of Palimdybis / dark projection curse (-1 ATK & -1 Saves until cleared) */
  pitCursed?: boolean;
  /** BECMI-style Weapon Mastery ranks: weaponId -> rank (0=Basic, 1=Skilled, 2=Expert, 3=Master) */
  weaponMastery?: Record<string, number>;
  masteryPoints?: number;
  /** Chapel Blessing active for next delve (+1 ATK & +1 Saves) */
  blessedDelve?: boolean;
  morale: number;
  fleeing?: boolean;
  wageGp?: number;
}

export interface FallenRecord {
  id: string;
  name: string;
  kind: 'hero' | 'hireling';
  roleLabel: string;
  level: number;
  dungeonName: string;
  floorDepth: number;
  causeOfDeath: string;
  day: number;
}

export interface PartySupplies {
  torches: number;
  torchTurnsLeft: number;
  /** Remaining exploration turns of active magical Light spell (prevents pitch darkness!) */
  lightSpellTurns?: number;
  /** Tenser's / B/X Floating Disc active for this delve (+500 cn carrying capacity!) */
  floatingDiscActive?: boolean;
  oilFlasks: number;
  holyWaterVials?: number;
  ironSpikes: number;
  hasTenFootPole: boolean;
  hasThievesTools?: boolean;
  hasCrowbar?: boolean;
  rations: number;
}

export type TileKind =
  | 'void'
  | 'wall'
  | 'floor'
  | 'door_closed'
  | 'door_locked'
  | 'door_false'
  | 'door_secret'
  | 'door_secret_oneway'
  | 'door_secret_open'
  | 'door_open'
  | 'door_spiked'
  | 'gate_closed'
  | 'gate_open'
  | 'stairs_up'
  | 'stairs_down'
  | 'chasm'
  | 'bridge_closed'
  | 'bridge_open'
  | 'acid'
  | 'quickcrete'
  | 'water_shallow'
  | 'crystal_floor'
  | 'maze_white'
  | 'maze_black'
  | 'rubble_wall';

export interface TrapEntity {
  id: string;
  x: number;
  y: number;
  kind: 'pit' | 'poison_needle' | 'gas_vent';
  detected: boolean;
  triggered: boolean;
  disarmed?: boolean;
  damageSides: number;
}

export interface ChestEntity {
  id: string;
  x: number;
  y: number;
  gold: number;
  opened: boolean;
  locked?: boolean;
  bonusItem?: 'oil' | 'torch' | 'scroll_mm';
  lootItem?: InventoryItem;
  /** B1 Area VII: Permanent illusionary hoard that vanishes the instant it's touched! */
  illusionary?: boolean;
  /** B1 Area LIV: Animated guardians (e.g., Wax Berserkers) that awaken when treasure is touched! */
  guardSpawn?: { kind: MonsterKind; count: number; name?: string };
  /** B3 Palace Honor check: looting Princess Argenta's personal furnishings forfeits the Silver Honor Medal & halves reward! */
  royalFurnishing?: boolean;
}

export interface TriggerEntity {
  id: string;
  x: number;
  y: number;
  kind:
    | 'magic_mouth'
    | 'wind_corridor'
    | 'portcullis_trap'
    | 'silent_teleport'
    | 'cross_floor_pit'
    | 'bat_cavern'
    | 'spore_garden'
    | 'exit_surface'
    | 'tripwire_net'
    | 'bell_alarm'
    | 'labyrinth_haze'
    | 'throne_skeletons'
    | 'cube_ambush'
    | 'ruby_glow_warning'
    | 'haunted_ballroom'
    | 'guillotine_blade'
    | 'b6_collapsing_beam'
    | 'b6_refuse_pit'
    | 'b6_runaway_cart'
    | 'b6_collapsing_booth'
    | 'b6_riot_crowd'
    | 'b6_veiled_ambush_lamps'
    | 'oil_pit_trap'
    | 'rolling_boulder'
    | 'pendulum_blades'
    | 'water_trap'
    | 'crashing_walls'
    | 'ghostly_haunts'
    | 'zargon_slide'
    | 'steam_geyser'
    | 'trapdoor_chute'
    | 'chamber_darkness';
  once?: boolean;
  triggered?: boolean;
  message?: string;
  targetDepth?: number;
  targetX?: number;
  targetY?: number;
  gateX?: number;
  gateY?: number;
}

export interface BrazierEntity {
  x: number;
  y: number;
}

export interface HazardTile {
  x: number;
  y: number;
  kind: 'fire' | 'gas' | 'web';
  roundsLeft: number;
}

export type PropKind =
  | 'note'
  | 'lever'
  | 'oil_barrel'
  | 'shrine'
  | 'key_cache'
  | 'toan_egg'
  | 'obstacle';

export interface PropEntity {
  id: string;
  x: number;
  y: number;
  kind: PropKind;
  name: string;
  text?: string;
  used?: boolean;
  keyId?: string;
  keyName?: string;
  targetGate?: { x: number; y: number };
  /** Multi-lever gate puzzle group ID (e.g. B3 Gatehouse A+B twin portcullis — all levers in group must be pulled!). */
  leverGroupId?: string;
  leverLabel?: string;
  shrineEffect?: 'heal' | 'bless' | 'torch' | 'chill';
  /** Optional Dialogue NPC ID to open interactive OSR obstacle choices (e.g. Cliff Gap / Drawbridge / Mineral Column). */
  dialogueNpcId?: string;
}

export interface PortalDestination {
  label: string;
  targetDepth: number;
  targetX?: number;
  targetY?: number;
  targetPortalId?: string;
  requiredFlag?: string;
  requiredKeyId?: string;
  description?: string;
}

export interface PortalEntity {
  id: string;
  x: number;
  y: number;
  kind: 'elevator' | 'egg_portal' | 'pattern_portal' | 'altar_portal' | 'chasm_drop';
  name: string;
  requiredKeyId?: string;
  requiredKeyName?: string;
  destinations: PortalDestination[];
}

export type MonsterKind =
  | 'goblin'
  | 'goblin_archer'
  | 'skeleton'
  | 'orc'
  | 'ghoul'
  | 'giant_spider'
  | 'ogre'
  | 'wight'
  | 'cultist_gray'
  | 'cultist_crimson'
  | 'cultist_yellow'
  | 'cultist_blue'
  | 'octo_mass'
  | 'toan'
  | 'giant_tentacle'
  | 'basilisk'
  | 'devil_toad'
  | 'mindless_ghost'
  | 'mineral_muncher'
  | 'pit_person'
  | 'pit_assassin'
  | 'kobold'
  | 'hobgoblin'
  | 'gnoll'
  | 'troglodyte'
  | 'bandit'
  | 'berserker'
  | 'gnome'
  | 'zombie'
  | 'giant_rat'
  | 'giant_centipede'
  | 'stirge'
  | 'carrion_crawler'
  | 'shrieker'
  | 'ochre_jelly'
  | 'green_slime'
  | 'bugbear'
  | 'owlbear'
  | 'minotaur'
  | 'gelatinous_cube'
  | 'gray_ooze'
  | 'medusa'
  | 'lizard_man'
  | 'mountain_lion'
  | 'fire_beetle'
  | 'decapus'
  | 'archer_bush'
  | 'vampire_rose'
  | 'cave_locust'
  | 'werewolf'
  | 'doppelganger'
  | 'white_ape'
  | 'living_statue'
  | 'spitting_cobra'
  | 'yellow_mold'
  | 'banshee'
  | 'werefox'
  | 'polymar'
  | 'shadow'
  | 'gargoyle'
  | 'killer_bee'
  | 'thoul'
  | 'mummy'
  | 'troll'
  | 'zargon'
  | 'piranha_bird'
  | 'steam_weevil'
  | 'lava_lizard'
  | 'robber_fly'
  | 'red_dragon'
  | 'sirenflower';

export type MonsterFaction =
  | 'goblinoid'
  | 'undead'
  | 'vermin'
  | 'giant'
  | 'cult'
  | 'aberration'
  | 'humanoid'
  | 'ooze';

export type MonsterSpecial =
  | 'paralyze'
  | 'poison'
  | 'weak_poison'
  | 'disease'
  | 'stench'
  | 'blood_drain'
  | 'shriek_alarm'
  | 'ooze_dissolve'
  | 'petrify_gaze'
  | 'gravel_cone'
  | 'blind_coals'
  | 'psionic_maw'
  | 'summon_tentacle'
  | 'hatch_toan'
  | 'drain_stamina'
  | 'assassin_venom'
  | 'engulf_paralyze'
  | 'hug_claw'
  | 'gore_charge'
  | 'pounce'
  | 'corrode_acid'
  | 'snake_staff'
  | 'medusa_gaze'
  | 'fire_gland_drop'
  | 'tentacle_grab'
  | 'thorn_spray'
  | 'hypnotic_drain'
  | 'locust_spit'
  | 'iron_absorb'
  | 'blind_spit'
  | 'yellow_spores'
  | 'surprise_strike'
  | 'darkness_curse'
  | 'banshee_wail'
  | 'fox_charm'
  | 'polymar_ambush'
  | 'strength_drain'
  | 'claw_rake'
  | 'bee_sting'
  | 'mummy_rot'
  | 'zargon_tentacles'
  | 'flock_shriek'
  | 'steam_burn'
  | 'lava_bite'
  | 'dragon_fire_breath'
  | 'siren_snare';

export type MonsterDisposition = 'hostile' | 'wary' | 'truce' | 'surrendered';

export interface MonsterEntity {
  id: string;
  kind: MonsterKind;
  bossId?: string;
  name: string;
  faction?: MonsterFaction;
  disposition?: MonsterDisposition;
  reactionRolled?: boolean;
  /** Optional bonus from a friendly 9+ Reaction roll (cheaper bribes & easier Parley!) */
  friendlyReaction?: boolean;
  /** Target room/rival coordinates if incited to march against a rival faction! */
  incitedTarget?: { x: number; y: number };
  /** Optional dialogue NPC definition ID for named intelligent monster parley! */
  dialogueNpcId?: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  ac: number;
  attackBonus: number;
  damageSides: number;
  range: number;
  xpValue: number;
  morale: number;
  undead: boolean;
  /** Turnable unholy cultists/aberrations (Cleric Turn Undead works on them too!). */
  unholy?: boolean;
  /** Mundane weapon resistance: 'half' (Wights/Toans) or 'immune' (Mindless Ghosts/Green Slime). */
  resistMundane?: 'half' | 'immune';
  /** Vulnerable to fire/oil/magic flame (x2 damage — Oozes, Mummies & Trolls!). */
  weakFire?: boolean;
  /** Regenerates HP each combat round unless suppressed by Fire/Oil (Thouls, Trolls, Vampires!). */
  regenPerRound?: number;
  fireSuppressedRounds?: number;
  /** Automatically bursts/spawns this monster kind upon death (e.g. Pit Cultist -> Octo-mass!). */
  spawnOnDeath?: MonsterKind;
  /** If dealt >= this damage in a single hit, creature recoils & withdraws (Giant Tentacle!). */
  recoilThreshold?: number;
  /** Active channeling countdown for ritual summoning / spells (interruptible by damage!). */
  channelingRounds?: number;
  large?: boolean;
  boss?: boolean;
  special?: MonsterSpecial;
  hitDice: number;
  alive: boolean;
  asleep: boolean;
  heldRounds?: number;
  fleeing: boolean;
  moraleCheckedHalf?: boolean;
  moraleCheckedFirstDeath?: boolean;
  alerted: boolean;
}

export interface RoomRect {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  secret?: boolean;
}

export type BiomeId = 'crypt' | 'cavern' | 'ruins' | 'pit' | 'quasqueton' | 'borderlands_wilds' | 'caves_of_chaos' | 'silver_palace' | 'lost_city' | 'horror_hill' | 'city_streets';

export type FloorSpec =
  | {
      kind: 'procedural';
      bossId?: string;
      relicItemId?: string;
    }
  | {
      kind: 'blueprint';
      blueprintId: string;
      bossId?: string;
      relicItemId?: string;
    };

export interface DungeonNpcEntity {
  id: string;
  npcId: string;
  name: string;
  title: string;
  sprite: string;
  x: number;
  y: number;
  removed?: boolean;
}

export interface DungeonFloor {
  depth: number;
  seed: number;
  width: number;
  height: number;
  tiles: TileKind[][];
  explored: boolean[][];
  rooms: RoomRect[];
  stairsUp: { x: number; y: number };
  stairsDown: { x: number; y: number } | null;
  traps: TrapEntity[];
  chests: ChestEntity[];
  braziers: BrazierEntity[];
  hazards?: HazardTile[];
  props?: PropEntity[];
  portals?: PortalEntity[];
  triggers?: TriggerEntity[];
  npcs?: DungeonNpcEntity[];
  monsters: MonsterEntity[];
  /** Blueprint ID if handcrafted (used for scripted encounters & puzzles). */
  blueprintId?: string;
  /** Looping Maze progress trail (visited white marble coordinates in current run). */
  mazeVisited?: string[];
  mazeSolved?: boolean;
  /** Scripted encounter state (reinforcement waves, finale countdown, collapse). */
  scriptState?: {
    waveTriggered?: boolean;
    sacrificeCountdown?: number;
    sacrificeResolved?: 'saved' | 'lost';
    collapseActive?: boolean;
    collapseTurns?: number;
  };
  turnClock?: number;
  handcrafted?: boolean;
  /** True once clearing all foes on this floor awarded its -5% Threat bonus (resets on reinforcement). */
  clearedThreatAwarded?: boolean;
}

export interface DungeonState {
  id: string;
  name: string;
  subtitle: string;
  theme: BiomeId;
  difficulty: number; // 1-3 skulls
  seed: number;
  maxDepth: number;
  connectedTownId: string;
  mapX: number; // 0..1 normalized position on Overworld Region Map
  mapY: number;
  /** Living world pressure: grows as days pass until this dungeon's Boss is slain! */
  threat?: number; // 0..100
  bossDefeated?: boolean;
  lastReinforcedDay?: number;
  floorSpecs: Record<number, FloorSpec>;
  /** Persistent per-playthrough floors — once generated or loaded, always remembered! */
  floors: Record<number, DungeonFloor>;
}

export type BuildingId =
  | 'tavern'
  | 'outfitter'
  | 'temple'
  | 'graveyard'
  | 'watch'
  | 'apothecary'
  | 'emporium'
  | 'bank'
  | 'house'
  | 'carpenter'
  | 'mason';

export type ArtisanId = 'carpenter' | 'mason';

export interface BuildingConstruction {
  targetLevel: number;
  startedDay: number;
  completeDay: number;
  totalDays: number;
  artisan?: ArtisanId;
}

export interface BuildingState {
  id: BuildingId;
  name: string;
  level: number; // 0 = empty plot (not yet constructed!)
  maxLevel: number;
  unlocked: boolean;
  description: string;
  buildCost?: number; // cost to construct from Lv 0 -> Lv 1
  buildDays?: number; // days to construct from Lv 0 -> Lv 1
  upgradeCosts?: number[]; // cost to reach Lv2, Lv3...
  upgradeDays?: number[]; // days to reach Lv2, Lv3...
  upgradeNotes?: string[];
  construction?: BuildingConstruction; // active timed build/upgrade project
}

export interface RecruitCandidate {
  id: string;
  member: PartyMember;
}

export type QuestObjectiveType = 'slay_boss' | 'slay_kind' | 'retrieve_relic' | 'reach_depth';

export interface QuestState {
  id: string;
  title: string;
  giverName: string;
  giverTitle: string;
  townId: string;
  dungeonId: string;
  description: string;
  objectiveType: QuestObjectiveType;
  targetId: string; // bossId, MonsterKind, relic templateId, or depth string
  targetCount: number;
  progress: number;
  status: 'available' | 'active' | 'completed' | 'claimed';
  rewardGp: number;
  rewardXpEach: number;
  rewardItemId?: string;
}

export type TownStyle = 'village' | 'keep' | 'city';

export type TownTileKind =
  | 'grass'
  | 'dirt_road'
  | 'cobble'
  | 'planks'
  | 'water'
  | 'tree'
  | 'fence'
  | 'wall_stone'
  | 'garden'
  | 'bridge';

export interface TownBuildingPlot {
  buildingId: BuildingId;
  x: number;
  y: number;
  w: number;
  h: number;
  doorX: number;
  doorY: number;
  roofColor: string;
  roofHighlight: string;
  wallStyle: 'timber' | 'stone' | 'manor' | 'shrine' | 'palisade';
  shortLabel: string;
}

export interface TownProp {
  x: number;
  y: number;
  kind:
    | 'lantern'
    | 'well'
    | 'barrel'
    | 'weapon_rack'
    | 'herb_garden'
    | 'gravestone'
    | 'notice_board'
    | 'signpost'
    | 'market_stall'
    | 'fountain'
    | 'ship_prow'
    | 'festival_banner'
    | 'crate_stack';
  solid?: boolean;
  action?: 'quests' | 'map';
  label?: string;
}

export interface TownStreetNpc {
  npcId: string;
  x: number;
  y: number;
  requireFlag?: string;
  requireBuildingId?: BuildingId;
}

export interface TownDungeonPortal {
  dungeonId: string;
  depth?: number;
  x: number;
  y: number;
  label: string;
  sublabel: string;
  /** Optional world flag required to unlock/reveal this urban entrance */
  requireFlag?: string;
}

export interface TownMapLayout {
  townId: string;
  style: TownStyle;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  gateTiles: Array<{ x: number; y: number }>;
  gateLabel: string;
  tiles: TownTileKind[][];
  buildings: TownBuildingPlot[];
  props: TownProp[];
  streetNpcs: TownStreetNpc[];
  portals?: TownDungeonPortal[];
}

export type InteriorTileKind =
  | 'void'
  | 'wall'
  | 'wood_floor'
  | 'stone_floor'
  | 'carpet'
  | 'counter'
  | 'grass_yard'
  | 'exit_mat';

export type InteriorPropKind =
  | 'hearth'
  | 'table'
  | 'chair'
  | 'bed'
  | 'barrel'
  | 'bookshelf'
  | 'weapon_rack'
  | 'anvil'
  | 'armor_stand'
  | 'altar'
  | 'pew'
  | 'vault_door'
  | 'gold_chest'
  | 'alchemy_table'
  | 'cauldron'
  | 'arcane_circle'
  | 'scroll_desk'
  | 'trophy_mount'
  | 'gravestone'
  | 'candle_stand'
  | 'war_table'
  | 'stash_chest'
  | 'sawhorse'
  | 'stone_block'
  | 'drafting_bench';

export type InteriorStationId =
  | 'tavern_bar'
  | 'tavern_recruits'
  | 'outfitter_arms'
  | 'outfitter_supplies'
  | 'temple_altar'
  | 'temple_sage'
  | 'bank_teller'
  | 'apothecary_counter'
  | 'emporium_curios'
  | 'emporium_scribe'
  | 'watch_table'
  | 'house_rest'
  | 'house_stash'
  | 'house_roster'
  | 'graveyard_memorial'
  | 'carpenter_bench'
  | 'mason_desk';

export interface InteriorProp {
  x: number;
  y: number;
  kind: InteriorPropKind;
  solid?: boolean;
  label?: string;
}

export interface InteriorStation {
  id: InteriorStationId;
  label: string;
  shortLabel: string;
  /** Interaction tiles (walking onto, bumping, or clicking activates this station!) */
  x: number;
  y: number;
  /** Optional standing tile right in front of a counter/altar/desk where the player walks to interact */
  standX: number;
  standY: number;
  /** Optional sprite behind the counter (e.g. generic clerk/proprietor if no named NPC occupies it) */
  keeperSprite?: string;
  keeperName?: string;
  keeperX?: number;
  keeperY?: number;
}

export interface InteriorSeatSlot {
  x: number;
  y: number;
  /** Prefer placing proprietor / main building NPC here (e.g. behind tavern bar or beside altar) */
  preferProprietor?: boolean;
}

export interface BuildingInteriorLayout {
  buildingId: BuildingId;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  exitTiles: Array<{ x: number; y: number }>;
  wallStyle: 'timber' | 'stone' | 'manor' | 'shrine';
  ambientRgb: string;
  tiles: InteriorTileKind[][];
  props: InteriorProp[];
  stations: InteriorStation[];
  /** Named NPC seat/standing slots inside this building (tables, bar, hearth, pews, benches!) */
  npcSeats: InteriorSeatSlot[];
}

export interface EmporiumCurioSlot {
  tier: 1 | 2 | 3;
  itemId: string;
  sold: boolean;
}

export interface TownState {
  id: string;
  name: string;
  description: string;
  style?: TownStyle;
  mapX: number; // 0..1 normalized position on Overworld Region Map
  mapY: number;
  connectedTownIds: string[];
  connectedDungeonIds: string[];
  buildings: Record<BuildingId, BuildingState>;
  tavernRecruits: RecruitCandidate[];
  /** Seeded per-playthrough Arcane Emporium stock: 1 unique random magic curio per Emporium level (1-3). */
  emporiumStock?: EmporiumCurioSlot[];
  /** Per-town Player House local armory chest (0 cn while stored here). */
  houseStash?: InventoryItem[];
  /** Per-town Guildhouse off-duty Reserve Hero Bench (Lv 2: 4 slots, Lv 3: 8 slots). */
  houseRoster?: PartyMember[];
  /** Last calendar day a Town Watch patrol was dispatched from this town (limit 1/day). */
  lastWatchPatrolDay?: number;
  /** Actionable dungeon rumors heard at this town's Tavern. */
  rumorsHeard?: string[];
  lastRumorDay?: number;
}

export type LocationRef =
  | { kind: 'town'; townId: string; buildingId?: BuildingId }
  | { kind: 'dungeon'; dungeonId: string; depth: number };

export type WorldEventEffect =
  | 'road_danger'
  | 'price_hike'
  | 'blood_moon'
  | 'festival_discount';

export interface ActiveWorldEvent {
  id: string;
  title: string;
  description: string;
  severity: 'boom' | 'warn' | 'crisis';
  effect: WorldEventEffect;
  /** Optional settlement scope: when set, applies only to this town (e.g., local Festival). */
  townId?: string;
  startedDay: number;
  expiresDay?: number;
}

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export interface WorldState {
  seed: number;
  regionName: string;
  day: number;
  timeOfDay?: TimeOfDay;
  lastCarouseDay?: number;
  towns: Record<string, TownState>;
  dungeons: Record<string, DungeonState>;
  quests: Record<string, QuestState>;
  events?: ActiveWorldEvent[];
  /** Persistent roleplay memory flags (NPC deals, rescues, haggling, lore). */
  flags?: Record<string, boolean | number | string>;
  currentLocation: LocationRef;
}

export type NpcAttitude = 'Friendly' | 'Neutral' | 'Wary' | 'Hostile';

export interface DialogueCondition {
  flag?: string;
  notFlag?: string;
  questStatus?: { questId: string; status: QuestState['status'] };
  hasClass?: HeroClass;
  minLeaderCha?: number;
  minGold?: number;
  minRations?: number;
  timeOfDay?: TimeOfDay[];
  bossDefeated?: string;
  notBossDefeated?: string;
  buildingLevelMin?: { buildingId: BuildingId; level: number };
  buildingNotBuilt?: BuildingId;
  hasKey?: string;
  hasItem?: string;
  minItemCount?: { itemId: string; count: number };
  hasSupply?: 'torches' | 'oilFlasks' | 'ironSpikes' | 'hasTenFootPole' | 'hasCrowbar' | 'hasThievesTools';
  hasOpenHeroSlot?: boolean;
  hasOpenHirelingSlot?: boolean;
}

export type DialogueEffect =
  | { type: 'set_flag'; key: string; value: boolean | number | string }
  | { type: 'accept_quest'; questId: string }
  | { type: 'claim_quest'; questId: string }
  | { type: 'give_gold'; amount: number }
  | { type: 'spend_gold'; amount: number }
  | { type: 'give_rations'; amount: number }
  | { type: 'spend_rations'; amount: number }
  | { type: 'give_torches'; amount: number }
  | { type: 'give_key'; id: string; name: string }
  | { type: 'give_item'; itemId: string }
  | { type: 'reveal_secrets' }
  | { type: 'open_floor_gates' }
  | { type: 'open_bridges' }
  | { type: 'truce_faction'; faction: MonsterFaction }
  | { type: 'incite_faction'; faction: MonsterFaction; targetFaction: MonsterFaction }
  | { type: 'remove_dungeon_npc' }
  | { type: 'mark_prop_used' }
  | { type: 'recruit_hero'; heroClass: HeroClass; name: string; level?: number }
  | { type: 'recruit_traitor'; heroClass: HeroClass; name: string; level?: number; traitorId: string }
  | { type: 'recruit_hireling'; role: HirelingRole; name: string }
  | { type: 'set_disguise'; disguise: string | null; message?: string }
  | { type: 'spawn_boss'; bossId: string; message?: string }
  | { type: 'teleport_party'; targetDepth: number; targetX?: number; targetY?: number; targetPortalId?: string }
  | { type: 'curse_party' }
  | { type: 'damage_party'; amount: number; source: string }
  | { type: 'start_combat_with_speaker' }
  | { type: 'heal_party'; amount: number }
  | { type: 'status_party'; status: 'silenced' | 'stenched' | 'laughing' | 'blinded' | 'poisoned'; rounds?: number; message?: string }
  | { type: 'spawn_monsters'; kind: MonsterKind; count: number; name?: string }
  | { type: 'summon_wandering'; message?: string }
  | { type: 'snuff_torches'; message?: string }
  | { type: 'mystical_stone_roll' }
  | { type: 'roll_marevak_desk' }
  | { type: 'disbelieve_illusion'; restoreHp?: number; message?: string }
  | { type: 'check_pendant_curse' }
  | { type: 'complete_b3_eye_of_arik'; method: 'harp' | 'statuettes' | 'sword' }
  | { type: 'dungeon_safe_rest'; factionName: string }
  | { type: 'gamble_wheel'; wagerGp: number }
  | { type: 'demetrius_boon' }
  | { type: 'destroy_zargon_horn' }
  | { type: 'roll_b5_magic_fountain' }
  | { type: 'sabotage_supplies'; xpBonus: number; label: string }
  | { type: 'consume_item'; itemId: string }
  | { type: 'subdue_b5_dragon' }
  | { type: 'mark_quest_complete'; questId: string }
  | { type: 'exit_to_town'; message?: string }
  | { type: 'log'; text: string; tone?: LogTone };

export interface DialogueChoice {
  label: string;
  tag?: string;
  tone?: 'normal' | 'gold' | 'magic' | 'danger';
  nextNodeId?: string;
  condition?: DialogueCondition;
  effects?: DialogueEffect[];
}

export interface DialogueNode {
  id: string;
  text: string;
  choices: DialogueChoice[];
}

export interface NpcDefinition {
  id: string;
  name: string;
  title: string;
  sprite: string;
  attitude: NpcAttitude;
  /** Town placement (optional — dungeon-only NPCs omit townId/buildingId). */
  townId?: string;
  buildingId?: BuildingId;
  /** Optional fallback building if main building isn't built yet (e.g. Captain Garrik drinks in Tavern until Watch is built!). */
  fallbackBuildingId?: BuildingId;
  /** Optional quest IDs associated with this NPC (used to show [!] quest badges on Talk buttons!). */
  questIds?: string[];
  /** Condition for this NPC to appear in town (e.g. Bren appears in Tavern after rescue!). */
  appearCondition?: DialogueCondition;
  /** Ordered entry rules: first matching condition's nodeId wins; falls back to 'root'. */
  entryRules?: Array<{ condition: DialogueCondition; nodeId: string }>;
  nodes: Record<string, DialogueNode>;
}

export interface ActiveDialogueState {
  npcId: string;
  nodeId: string;
  speakerName: string;
  speakerTitle: string;
  sprite: string;
  attitude: NpcAttitude;
  monsterId?: string;
  dungeonNpcId?: string;
  propId?: string;
  /** Optional portal prompt mode (e.g. Tentacle Elevator multi-stop selector!). */
  portalId?: string;
  notice?: string;
}

export type CombatActionMode =
  | 'move_or_attack'
  | 'attack'
  | 'cast_sleep'
  | 'cast_mm'
  | 'cast_light'
  | 'cast_shield'
  | 'cast_charm'
  | 'cast_prot_evil'
  | 'cast_remove_fear'
  | 'cast_web'
  | 'cast_mirror'
  | 'cast_invis'
  | 'cast_bless'
  | 'cast_cure'
  | 'cast_hold'
  | 'turn_undead'
  | 'throw_oil'
  | 'throw_holy_water';

export interface CombatState {
  active: boolean;
  round: number;
  partyInitiative: number;
  monsterInitiative: number;
  phase: 'party' | 'monsters';
  activeMemberId: string | null;
  actionMode: CombatActionMode;
  firstMonsterKilledThisCombat: boolean;
  initialMonsterCount: number;
}

export type LogTone = 'normal' | 'good' | 'warn' | 'danger' | 'magic' | 'gold';

export interface LogEntry {
  id: number;
  text: string;
  tone: LogTone;
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  createdAt: number;
  durationMs: number;
}

export interface VisualEffect {
  id: number;
  kind: 'hit_flash' | 'spell_arc' | 'oil_burst' | 'turn_wave';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  createdAt: number;
  durationMs: number;
}

export interface CampaignState {
  version: number;
  world: WorldState;
  party: PartyMember[];
  pack: InventoryItem[];
  vaultItems?: InventoryItem[];
  treasuryGp: number;
  bankedGp?: number;
  lastBankInterestDay?: number;
  carriedGp: number;
  delveMonsterXp: number;
  /** Push-your-luck streak counter within the current delve (rooms/chests/floors) */
  delveStreak?: number;
  supplies: PartySupplies;
  /** Optional preferred hero ID to hold the offhand torch when no Torchbearer hireling is present */
  torchCarrierId?: string;
  /** Named dungeon keys carried on the party's keyring (0 cn, unlocks matching/locked doors silently) */
  keys?: Array<{ id: string; name: string }>;
  /** Active dungeon faction disguise (e.g. 'chaos_cult' from Shrine Area 54 robes & amulets!) */
  partyDisguise?: string | null;
  /** Current walkable town position (remembered per town so you don't snap back unexpectedly). */
  townPos?: { townId: string; x: number; y: number };
  /** Current position inside an entered building interior (cleared on exit). */
  townInteriorPos?: { townId: string; buildingId: BuildingId; x: number; y: number };
  fallen: FallenRecord[];
  combat: CombatState;
  log: LogEntry[];
  nextLogId: number;
  lastReturnSummary: {
    goldBanked: number;
    monsterXpBanked?: number;
    momentumLabel?: string;
    xpPerHero: number;
    survivorCount: number;
  } | null;
}
