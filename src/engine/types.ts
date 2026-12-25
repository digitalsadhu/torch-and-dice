export type HeroClass =
  | 'fighter'
  | 'cleric'
  | 'thief'
  | 'magic-user'
  | 'dwarf'
  | 'elf'
  | 'halfling';

export type HirelingRole = 'torchbearer' | 'porter' | 'warhound';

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
  | 'ogre_strength'
  | 'rahasia_ward'
  | 'animal_control'
  | 'rock_sword'
  | 'undead_bane'
  | 'life_drain'
  | 'spell_storing'
  | 'wand_mm'
  | 'wand_fireball'
  | 'wand_lightning'
  | 'wand_cold'
  | 'bag_of_holding';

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
  | 'fireball'
  | 'lightning-bolt'
  | 'haste'
  | 'prot-normal-missiles'
  | 'dispel-magic'
  | 'cure-light-wounds'
  | 'remove-fear'
  | 'hold-person'
  | 'bless'
  | 'find-traps'
  | 'silence-15'
  | 'resist-fire'
  | 'striking'
  | 'cure-disease'
  | 'continual-light'
  | 'remove-curse'
  | 'prayer'
  | 'cure-blindness'
  | 'ice-storm'
  | 'dimension-door'
  | 'wall-of-fire'
  | 'confusion'
  | 'cloudkill'
  | 'cone-of-cold'
  | 'hold-monster'
  | 'stoneskin'
  | 'cure-serious-wounds'
  | 'neutralize-poison'
  | 'prot-evil-10'
  | 'cure-critical-wounds'
  | 'flame-strike'
  | 'raise-dead'
  | 'dispel-evil'
  | 'insect-plague'
  | 'chain-lightning'
  | 'disintegrate'
  | 'death-spell'
  | 'heal'
  | 'blade-barrier'
  | 'harm'
  | 'delayed-blast-fireball'
  | 'power-word-stun'
  | 'prismatic-spray'
  | 'resurrection'
  | 'holy-word'
  | 'destruction'
  | 'horrid-wilting'
  | 'mind-blank'
  | 'power-word-blind'
  | 'sunburst'
  | 'mass-heal'
  | 'fire-storm'
  | 'meteor-swarm'
  | 'time-stop'
  | 'power-word-kill'
  | 'miracle'
  | 'storm-of-vengeance'
  | 'true-resurrection';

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
  /** Inscribed arcane spells inside a looted enemy Spellbook item (e.g. Golthar's Codex, Horan's Grimoire). */
  spellbookSpells?: SpellId[];
  potionEffect?:
    | 'heal'
    | 'extra_heal'
    | 'antidote'
    | 'silvery_elixir'
    | 'control_tentacle'
    | 'invisibility'
    | 'stone_to_flesh'
    | 'diminution'
    | 'gaseous_form'
    | 'levitate'
    | 'perfume_cha'
    | 'tower_wine_superb'
    | 'tower_wine_good'
    | 'tower_wine_sour'
    | 'troll_regen'
    | 'venom_haste'
    | 'fire_resist'
    | 'giant_strength'
    | 'heroism'
    | 'invulnerability';
  charges?: number;
  questId?: string;
  /** Barrowmaze Runic Tablet: one-use arcane mystery relic (reads on Table 6 when used from Pack!). */
  runicTablet?: boolean;
}

export type FacingDir = 'N' | 'S' | 'E' | 'W';

export interface HeroChronicleEntry {
  day: number;
  text: string;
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
  armorCursed?: boolean;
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
  facing?: FacingDir;
  /** Reckless Charge trade-off: -2 AC until start of next round */
  chargeAcPenalty?: boolean;
  shieldBuffRounds?: number;
  protEvilRounds?: number;
  mirrorImages?: number;
  invisible?: boolean;
  /** Thief Hide in Shadows / Move Silently stealth state (reduces enemy aggro range & grants opening Backstab!) */
  stealthed?: boolean;
  blessCombatRounds?: number;
  hasteRounds?: number;
  protNormalMissilesRounds?: number;
  strikingRounds?: number;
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
  /** Earned Borderland epithet (e.g. "the Dragonslayer", "Barrow-Breaker"). */
  epithet?: string;
  /** Gritty battle scars earned from surviving lethal-range blows at 1–2 HP. */
  scars?: string[];
  /** Number of delves safely survived (hirelings unlock Promotion to Lv 1 Hero at 3!). */
  delvesSurvived?: number;
  /** Number of bosses / Dungeon Lords felled while in the vanguard. */
  bossKills?: number;
  /** Optional short backstory bio (starting origin, custom player bio, or Named Adventurer bio). */
  bio?: string;
  /** Data-driven OSR Origin / Background ID (see src/data/backstories.ts). */
  backstoryId?: string;
  /** Personal "Why They Delve" Ambition ID (grants a one-time XP milestone when fulfilled). */
  bondId?: string;
  /** Progress counter for cumulative Personal Ambitions (e.g. undead slain, spells transcribed). */
  bondProgress?: number;
  /** True once this hero's Personal Ambition has been fulfilled. */
  bondFulfilled?: boolean;
  /** Auto-recorded personal career chronicle (origin, scars, bosses, level-ups, fulfilled ambition). */
  chronicle?: HeroChronicleEntry[];
  /** Forgiving Learning Mode: collapsed at 0 HP (Death's Door) — survives if party returns to Town alive! */
  unconscious?: boolean;
}

export interface FallenRecord {
  id: string;
  name: string;
  kind: 'hero' | 'hireling';
  roleLabel: string;
  level: number;
  dungeonName: string;
  dungeonId?: string;
  floorDepth: number;
  x?: number;
  y?: number;
  causeOfDeath: string;
  day: number;
  epithet?: string;
  backstoryTitle?: string;
  bio?: string;
  bondTitle?: string;
  bondFulfilled?: boolean;
  chronicle?: HeroChronicleEntry[];
}

export interface PartySupplies {
  torches: number;
  torchTurnsLeft: number;
  /** Remaining exploration turns of active magical Light spell (prevents pitch darkness!) */
  lightSpellTurns?: number;
  /** Tenser's / B/X Floating Disc active for this delve (offloads up to 5,000 cn at 0 cn on party!) */
  floatingDiscActive?: boolean;
  oilFlasks: number;
  holyWaterVials?: number;
  ironSpikes: number;
  hasTenFootPole: boolean;
  hasThievesTools?: boolean;
  hasCrowbar?: boolean;
  /** Heavy mason's sledgehammer: rapidly breaches Bricked-Up Walls & Sealed Barrow coverstones! */
  hasSledgehammer?: boolean;
  /** Iron-shod excavation shovel: digs out earth-Covered Barrow Mounds in half the time! */
  hasShovel?: boolean;
  rations: number;
  /** Bakery Hearty Trail Rations: used first on [C] Field Camp for 1d6+1 HP healing! */
  heartyRations?: number;
  /** Bakery Waterproof Torch Pitch charges: prevents water/pit torch dousing! */
  waterproofPitchCharges?: number;
  /** Bakery Campfire Ale charges: rallies hireling morale & spirits! */
  campfireAleCharges?: number;
  /** Stables Pack Mule: offloads up to 2,000 cn at 0 cn on party & +2 torch carry cap! */
  hasPackMule?: boolean;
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
  | 'rubble_wall'
  | 'wall_cracked';

export interface TrapEntity {
  id: string;
  x: number;
  y: number;
  kind: 'pit' | 'poison_needle' | 'gas_vent';
  detected: boolean;
  triggered: boolean;
  disarmed?: boolean;
  /** True once a Thief jammed the trap mechanism armed (cannot retry disarming; spring with 10' Pole or bypass). */
  disarmFailed?: boolean;
  damageSides: number;
}

export type CoinDenom = 'cp' | 'sp' | 'ep' | 'gp' | 'pp';

/**
 * Authentic 1981 B/X / BECMI multi-denomination delve treasure pouch.
 * - Every coin (cp, sp, ep, gp, pp) weighs 1 cn.
 * - Values: 100 cp = 1 GP, 10 sp = 1 GP, 2 ep = 1 GP, 1 gp = 1 GP, 1 pp = 5 GP.
 * - Every Gem weighs 1 cn (total GP value stored in gemsGp).
 * - Every Jewelry piece weighs 10 cn (total GP value stored in jewelryGp).
 */
export interface TreasureHaul {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
  gemsCount: number;
  gemsGp: number;
  jewelryCount: number;
  jewelryGp: number;
}

export interface ChestEntity {
  id: string;
  x: number;
  y: number;
  gold: number;
  /** Optional authentic multi-denomination breakdown (cp/sp/ep/gp/pp/gems/jewelry); synced with `gold`. */
  haul?: TreasureHaul;
  opened: boolean;
  locked?: boolean;
  /** True once a Thief failed to pick this chest's lock (cannot pick again; must Pry/Smash, Key, or Knock). */
  jammed?: boolean;
  /** Optional classic B/X lock trap on treasure chests (poison needle, sleep gas blister, or spring dart!) */
  trapped?: 'poison_needle' | 'gas_blister' | 'spring_dart';
  trapDetected?: boolean;
  trapDisarmed?: boolean;
  /** True once a Thief jammed the chest trap armed (cannot retry disarming). */
  trapDisarmFailed?: boolean;
  bonusItem?: 'oil' | 'torch' | 'scroll_mm';
  lootItem?: InventoryItem;
  /** Additional magic items / scrolls / potions inside a 2×2 Treasure Hoard! */
  extraLootItems?: InventoryItem[];
  /** True for a sprawling 2×2 (4-square) Treasure Hoard pile of gold & gems. */
  isHoard?: boolean;
  /** True for a player-dropped floor Coin Stash (never loses coins; no delve streak exploit on pickup). */
  isGoldPile?: boolean;
  size?: 1 | 2;
  hoardName?: string;
  treasureType?: string;
  hoardBreakdown?: string;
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
    | 'chamber_darkness'
    | 'b7_gas_room'
    | 'b7_transmuter_arch'
    | 'b7_trilena_compulsion'
    | 'b7_rahib_escape'
    | 'b7_bandit_ambush'
    | 'b7_well_chute'
    | 'b7_slide_stairs'
    | 'b7_father_haunt'
    | 'b8_avalanche'
    | 'b8_tuma_fear'
    | 'b8_singing_skulls'
    | 'b9_elwyn_trap_door'
    | 'b9_elwyn_hinge_floor';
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
  | 'obstacle'
  | 'library'
  | 'vault_seal'
  | 'shortcut_shaft'
  | 'oddity'
  | 'alcove_bank';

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
  /** Arcane spells shelved in an inspectable Dungeon Library / Arcane Archive prop. */
  librarySpells?: SpellId[];
  /** For `shortcut_shaft` props: floor depth unlocked for fast-descent from Floor 1 / Clearing. */
  shortcutTargetDepth?: number;
  /** Optional Codex Lore category override when examined. */
  codexCategory?: CodexLoreEntry['category'];
  /** For `oddity` props: ID into the campaign Dungeon Oddities registry. */
  oddityId?: string;
  /** Deterministic hidden variant roll (0..2) so testing/probing reveals true nature before committing! */
  oddityVariant?: number;
  /** True once the party safely tested/probed this oddity (e.g., 10' Pole, Detect Magic, dropped Torch). */
  oddityProbed?: boolean;
  /** For `alcove_bank` props (Burial Alcoves / Sarcophagi): count of niches, hidden coin, optional relic, or lurking undead! */
  alcoveCount?: number;
  alcoveGold?: number;
  alcoveLootItemId?: string;
  alcoveMonsterKind?: MonsterKind;
  alcoveMonsterCount?: number;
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
  kind: 'elevator' | 'egg_portal' | 'pattern_portal' | 'altar_portal' | 'chasm_drop' | 'cave_mouth' | 'passage' | 'mound_entrance';
  name: string;
  shortLabel?: string;
  requiredKeyId?: string;
  requiredKeyName?: string;
  /** Optional physical access state for sealed/covered/collapsed dungeon entrances (e.g. Barrow Mounds!). */
  lockState?: 'open' | 'sealed' | 'covered' | 'collapsed';
  /** Optional flavor/hint note shown when inspecting a sealed/covered/collapsed entrance. */
  lockNote?: string;
  /** Optional matching portal ID on the destination floor so breaching from either side unlocks both! */
  linkedPortalId?: string;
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
  | 'adult_red_dragon'
  | 'sirenflower'
  | 'siswa'
  | 'siswa_guard'
  | 'water_weird'
  | 'black_panther'
  | 'bone_golem'
  | 'witch_sister'
  | 'tarantella'
  | 'green_dragon'
  | 'ular_taman'
  | 'harpy'
  | 'chameleon_man'
  | 'winged_warrior'
  | 'ghostly_horseman'
  | 'sand_spider'
  | 'rock_man'
  | 'crone_of_chaos'
  | 'dagger_of_sorcery'
  | 'king_statue'
  | 'wolf'
  | 'giant_shrew'
  | 'wood_golem'
  | 'black_dragon'
  | 'coffer_corpse'
  | 'ravenous_zombie'
  | 'sapphire_skeleton'
  | 'huecuva'
  | 'mongrelman'
  | 'barrow_harpy'
  | 'tomb_robber'
  | 'wraith'
  | 'crypt_knight';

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
  | 'adult_red_dragon_breath'
  | 'siren_snare'
  | 'drown_grab'
  | 'bone_flurry'
  | 'tarantella_dance'
  | 'dragon_gas_breath'
  | 'witch_hex'
  | 'panther_rake'
  | 'rahib_curse'
  | 'harpy_song'
  | 'chameleon_blink'
  | 'wing_slash'
  | 'fear_blade'
  | 'crone_sorcery'
  | 'dagger_dizzy'
  | 'iron_stick'
  | 'shrew_ferocity'
  | 'dragon_acid_breath'
  | 'elwyn_drain'
  | 'oliver_spells';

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
  /** Whether a Thief has already successfully Pick-Pocketed this creature. */
  pickpocketed?: boolean;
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
  /** Mundane weapon resistance: 'half' (Wights/Toans) or 'immune' (Mindless Ghosts/Green Slime/Bone Golem). */
  resistMundane?: 'half' | 'immune';
  /** Charmed or possessed innocent (B7 Siswa / Witch-Sisters): killing penalizes XP; non-lethal capture gives full XP! */
  charmedInnocent?: boolean;
  /** True when subdued/bound alive via Non-Lethal Subdue Mode. */
  captured?: boolean;
  /** Sharp weapons deal only 1 + bonus dmg; blunt weapons deal full damage (Water Weird!). */
  bluntVulnerable?: boolean;
  /** Immune to sleep, charm, hold, fire, cold, gas, and turn undead (Bone Golem!). */
  magicImmune?: boolean;
  /** Vulnerable to fire/oil/magic flame (x2 damage — Oozes, Mummies & Trolls!). */
  weakFire?: boolean;
  /** Immune to fire/oil/flame attacks (Rock Men, Granite Living Statues!). */
  fireImmune?: boolean;
  /** Natural 20 knocks off animating Crown, instantly deactivating the Living King Statue (B8!). */
  crownKnockout?: boolean;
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
  /** Multi-tile footprint in squares per side (`2` = Huge 2×2 / 4 squares, anchored at top-left `x, y`). */
  size?: 1 | 2;
  /** Acute smell & hearing (Dragons): wide detection radius even against Invisible or sneaking intruders. */
  keenSenses?: boolean;
  boss?: boolean;
  special?: MonsterSpecial;
  hitDice: number;
  alive: boolean;
  asleep: boolean;
  facing?: FacingDir;
  /** Taunted by a Fighter/Elf/Dwarf — forced to prioritize that hero while active! */
  tauntedById?: string;
  tauntedRounds?: number;
  blindedRounds?: number;
  /** Remaining uses of a dragon's breath weapon (authentic 1981 B/X: 3× per encounter/day). */
  breathUsesLeft?: number;
  heldRounds?: number;
  fleeing: boolean;
  /** Remaining rounds this undead/unholy creature is held at bay by Cleric Turn Undead (cowers when cornered instead of fighting!). */
  turnedRounds?: number;
  /** Number of turns fleeing while unseen by the party (escapes into depths after 5). */
  fleeTurnsOutOfSight?: number;
  /** True once this foe has already blown a reinforcement horn / sounded alarm. */
  alarmSounded?: boolean;
  /** Active patrol/reinforcement destination for mobilized room groups. */
  patrolTarget?: { x: number; y: number };
  /** Natural off-duty/carousing/foraging state (reduces detection radius until startled). */
  distracted?: boolean;
  /** True when slumbering naturally (distinct from Sleep spell; wakes on loud noise or adjacent bump). */
  naturalSleep?: boolean;
  /** Two-stage stealth awareness countdown (? Suspicious before full ! combat aggro). */
  suspiciousTurns?: number;
  /** Remaining turns occupied feeding on tossed ration bait (ignores party unless bumped/attacked). */
  baitedTurns?: number;
  /** Guards against double-awarding XP if a routed/surrendered foe is later fought again. */
  xpAwarded?: boolean;
  moraleCheckedHalf?: boolean;
  moraleCheckedFirstDeath?: boolean;
  moraleCheckedLowHp?: boolean;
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

export type TilesetId =
  | 'stone_crypt'
  | 'cavern_rock'
  | 'wilderness_forest'
  | 'desert_sandstone'
  | 'marble_palace'
  | 'urban_street'
  | 'eldritch_iron';

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';

export type BiomeId =
  | 'crypt'
  | 'cavern'
  | 'ruins'
  | 'pit'
  | 'quasqueton'
  | 'borderlands_wilds'
  | 'caves_of_chaos'
  | 'silver_palace'
  | 'lost_city'
  | 'horror_hill'
  | 'city_streets'
  | 'rahasia_temple'
  | 'journey_rock'
  | 'castle_caldwell'
  | 'frozen_basin'
  | 'faerie_twilight';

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
  talked?: boolean;
}

export interface WanderingGroupMember {
  kind: MonsterKind;
  count: number;
}

export interface WanderingGroupEntry {
  label: string;
  members: WanderingGroupMember[];
}

export type FloorClueKind =
  | 'tracks'
  | 'scorch'
  | 'bones'
  | 'slime_trail'
  | 'blood_trail'
  | 'fallen_hero';

export interface FloorClueDecal {
  id: string;
  x: number;
  y: number;
  kind: FloorClueKind;
  title: string;
  observation: string;
  monsterKind?: MonsterKind;
  revealsWeakness?: boolean;
  weaknessHint?: string;
  observed?: boolean;
  fallenHeroId?: string;
  fallenHeroName?: string;
  fallenCause?: string;
  fallenDay?: number;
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
  clues?: FloorClueDecal[];
  props?: PropEntity[];
  portals?: PortalEntity[];
  triggers?: TriggerEntity[];
  npcs?: DungeonNpcEntity[];
  monsters: MonsterEntity[];
  /** Predetermined finite wandering encounter pool for this floor (depletes to 0!). */
  wanderingPool?: WanderingGroupEntry[];
  /** Original size cap of the wandering pool (used when The Dark Stirs restocks Floor 1). */
  wanderingPoolMax?: number;
  /** Blueprint ID if handcrafted (used for scripted encounters & puzzles). */
  blueprintId?: string;
  /** Optional per-floor visual tileset override (otherwise inherits dungeon biome default). */
  tileset?: TilesetId;
  /** Open-sky outdoor floor (uses Day/Night sunlight instead of underground darkness!). */
  openSky?: boolean;
  /** True for Floor 0 Exterior Staging Clearing outside an overland dungeon entrance (where Carts park!). */
  isExteriorClearing?: boolean;
  /** Dedicated Cart / Wagon parking tile on the Floor 0 Exterior Staging Clearing. */
  cartPad?: { x: number; y: number };
  /** Looping Maze progress trail (visited white marble coordinates in current run). */
  mazeVisited?: string[];
  mazeSolved?: boolean;
  /** Locked door coordinates ("x,y") whose tumblers were jammed by a failed pick attempt. */
  jammedDoors?: string[];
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
  /** Last campaign day the party entered this floor (drives Gygaxian fortification & restocking). */
  lastVisitedDay?: number;
  /** True once environmental storytelling wall-lore notes have been placed on this floor. */
  ecologySeeded?: boolean;
  /** True once natural sleeping/distracted guard states have been rolled for this floor. */
  guardStatesSeeded?: boolean;
  /** Active dropped ration bait bundles on this floor that lure & occupy hungry monsters. */
  baitSpots?: Array<{ x: number; y: number; turnsLeft: number }>;
  /** True once Ghosting bonus XP/Streak was awarded for bypassing this floor's stairs down. */
  ghostedStairsAwarded?: boolean;
  /** Room indices already narrated by the DM boxed-text narrator on this floor. */
  visitedRooms?: number[];
  /** Optional human-readable Area/Sector name (for horizontal megadungeons like Barrowmaze). */
  sectorName?: string;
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
  /** Deeper floor depths whose vertical shortcut shafts have been unbolted for fast-descent from Floor 1 / Clearing. */
  unlockedShortcutDepths?: number[];
  /** True for horizontal megadungeons whose floors represent contiguous lateral Areas rather than vertical depths. */
  horizontalMegadungeon?: boolean;
  /** Optional display labels per floor depth (e.g. 0: 'The Barrow Mounds', 1: 'Area 1: Forbidden Antechamber'). */
  floorLabels?: Record<number, string>;
  /** Optional Cleric Turn Undead penalty inside this dungeon (e.g. +1 from dark relic aura). */
  turnUndeadPenalty?: number;
  /** Optional world flag that clears `turnUndeadPenalty` once set (e.g. Tablet of Chaos destroyed). */
  turnUndeadClearFlag?: string;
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
  | 'mason'
  | 'blacksmith'
  | 'bakery'
  | 'cottage_1'
  | 'cottage_2'
  | 'cottage_3'
  | 'cottage_4'
  | 'stables'
  | 'mage_tower'
  | 'market_hall'
  | 'walls';

export type SettlementTier = 'village' | 'town' | 'market_town' | 'city' | 'metropolis';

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
  /** Optional bonus supplies awarded on quest turn-in (Holy Water, Potions of Healing, Rations). */
  rewardSupplies?: { holyWaterVials?: number; healPotions?: number; rations?: number };
  /** Minimum recommended hero level before patrons offer this contract (default derived from dungeon tier). */
  recommendedLevel?: number;
}

export type TownStyle = 'village' | 'keep' | 'city' | 'elven';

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

export interface TownScenicBuilding {
  id: string;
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
  /** Optional NPC dialogue ID triggered when knocking/stepping into the front doorway. */
  dialogueNpcId?: string;
  /** Optional inspection description when no dialogue NPC is attached. */
  description?: string;
  /** True for boarded-up / decrepit ruins (#3 Barracks, #16 Foaming Mug, #17 & #24 Farms). */
  abandoned?: boolean;
}

export type TownArchTheme = 'default' | 'mesopotamian';

export interface TownDistrictZone {
  id: string;
  name: string;
  subtitle: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dangerLevel?: 'safe' | 'shady' | 'cutthroat';
  minimapColor?: string;
}

export interface TownMonument {
  id: string;
  kind: 'ziggurat' | 'palace_citadel' | 'battle_hall' | 'sun_obelisk' | 'bridge_arch';
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  subtitle?: string;
  /** Optional collision inset inside the monument footprint (allows walking onto stairs/plazas). */
  solidRect?: { x: number; y: number; w: number; h: number };
}

export interface TownBazaarTent {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  stripeColor: string;
  solid?: boolean;
}

export interface TownFieldZone {
  x: number;
  y: number;
  w: number;
  h: number;
  orientation: 'h' | 'v';
}

export interface TownLandmarkWaypoint {
  id: string;
  label: string;
  icon: string;
  x: number;
  y: number;
}

export interface TownMapLayout {
  townId: string;
  style: TownStyle;
  /** Optional architectural & palette theme (e.g. 'mesopotamian' desert metropolis). */
  theme?: TownArchTheme;
  width: number;
  height: number;
  spawnX: number;
  spawnY: number;
  gateTiles: Array<{ x: number; y: number }>;
  gateLabel: string;
  tiles: TownTileKind[][];
  buildings: TownBuildingPlot[];
  /** Named village cottages, farms, tenements, and structures. */
  scenicBuildings?: TownScenicBuilding[];
  props: TownProp[];
  streetNpcs: TownStreetNpc[];
  portals?: TownDungeonPortal[];
  /** Named city districts (with optional shady/cutthroat dark-alley encounter zones). */
  districts?: TownDistrictZone[];
  /** Grand multi-tile architectural monuments (Ziggurats, Palaces, Battle Halls, Obelisks). */
  monuments?: TownMonument[];
  /** Decorative & solid colorful market tents/awnings. */
  bazaarTents?: TownBazaarTent[];
  /** Irrigated agricultural plots drawn across riverbanks. */
  fieldZones?: TownFieldZone[];
  /** Fortified city wall watchtower bastions. */
  wallTowers?: Array<{ x: number; y: number }>;
  /** Named street-guide waypoints for fast-walking across huge cities. */
  landmarks?: TownLandmarkWaypoint[];
  /** Optional target crowd count for bustling metropolises. */
  ambientCrowdCount?: number;
  /** Optional campaign NPC IDs for dynamic Dark Alley encounters in shady/cutthroat districts. */
  alleyEncounterNpcIds?: {
    ambush?: string;
    peddler?: string;
  };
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
  | 'mason_desk'
  | 'forge_anvil'
  | 'bakery_counter'
  | 'cottage_hearth'
  | 'stables_yard'
  | 'mage_study'
  | 'market_counter'
  | 'walls_battlement'
  | 'cellar_trapdoor'
  | 'sh_domain'
  | 'sh_wings'
  | 'sh_forge'
  | 'sh_research';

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
  /** Optional in-building dungeon entrance (e.g., Rug-Hidden Cellar Trapdoor inside Orlane's Golden Grain Inn!). */
  dungeonPortal?: { dungeonId: string; depth?: number };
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
  /** Last calendar day weekly residential/civic tax income was collected in this town. */
  lastTaxDay?: number;
  /** True for fully established ancient cities where players cannot construct or upgrade buildings. */
  noConstruction?: boolean;
  /** Daily apothecary/merchant potion stock tracking (1 Healing + 1 Antidote + 1 Invisibility per town per day). */
  potionStockDay?: number;
  healPotionsBoughtToday?: number;
  antidotePotionsBoughtToday?: number;
  invisPotionsBoughtToday?: number;
}

export type HexTerrain =
  | 'road'
  | 'plains'
  | 'forest'
  | 'hills'
  | 'swamp'
  | 'desert'
  | 'mountain'
  | 'river'
  | 'coast'
  | 'deep_sea';

export type OverworldPoiKind =
  | 'standing_stones'
  | 'bandit_toll'
  | 'wayfarer_shrine'
  | 'abandoned_wagon'
  | 'hermit_hut'
  | 'sunken_wreck'
  | 'river_ferry'
  | 'desert_oasis'
  | 'ruined_watchtower'
  | 'orc_raider_camp'
  | 'elven_glade'
  | 'hot_springs'
  | 'sea_smuggler_atoll'
  | 'sea_wyrm_wreck'
  | 'sea_storm_beacon'
  | 'sea_coral_vault';

export interface OverworldPoiDef {
  id: string;
  q: number;
  r: number;
  kind: OverworldPoiKind;
  name: string;
  description: string;
  /** Optional dungeon ID whose threat drops or location is revealed when resolved. */
  relatedDungeonId?: string;
  /** Optional named quest relic item template ID gathered when investigating this POI. */
  questRelicItemId?: string;
}

export interface CaravanContract {
  id: string;
  fromTownId: string;
  toTownId: string;
  cargoName: string;
  rewardGp: number;
  rewardXpEach: number;
  ambushesRemaining: number;
  startedDay: number;
}

export interface OverworldEncounterState {
  id: string;
  title: string;
  description: string;
  terrain: HexTerrain;
  friendly: boolean;
  /** If friendly, what kind of interaction it offers */
  friendlyKind?: 'peddler' | 'pilgrims' | 'elven_wardens' | 'smuggler_skiff';
  /** If hostile/wary, monster squad that spawns on the tactical battlemap */
  monsters?: Array<{ kind: MonsterKind; count: number; name?: string }>;
  bribeGp?: number;
  rewardGp?: number;
  poiId?: string;
  isCaravanAmbush?: boolean;
}

export type OverworldRoamerKind =
  | 'tinker_wagon'
  | 'raider_warband'
  | 'monster_bounty'
  | 'rival_party';

export interface OverworldRoamer {
  id: string;
  kind: OverworldRoamerKind;
  name: string;
  description: string;
  q: number;
  r: number;
  expiresDay: number;
  rewardGp?: number;
  targetTownId?: string;
  monsterKind?: MonsterKind;
  monsterCount?: number;
  offerSpellId?: SpellId;
  offerCostGp?: number;
  resolved?: boolean;
}

export interface WildernessSkirmishContext {
  returnQ: number;
  returnR: number;
  /** When set, returning from this skirmish places the party directly back onto this town street tile (e.g. Dark Alley ambushes). */
  returnTown?: { townId: string; x: number; y: number };
  title: string;
  terrain: HexTerrain;
  rewardGp: number;
  poiId?: string;
  roamerId?: string;
  roamerKind?: OverworldRoamerKind;
  isCaravanAmbush?: boolean;
  floor: DungeonFloor;
}

export interface SurveyedLandmark {
  id: string;
  q: number;
  r: number;
  icon: string;
  name: string;
  summary: string;
  day: number;
}

export type MapPinIcon = 'danger' | 'loot' | 'return' | 'camp' | 'star';

export interface OverworldMapPin {
  id: string;
  q: number;
  r: number;
  icon: MapPinIcon;
  label: string;
  day: number;
}

export interface OverworldState {
  partyHex: { q: number; r: number };
  /** Fractional day accumulator for half-day road/river hexes (advances world day every 1.0!) */
  dayProgress: number;
  exploredHexes: string[];
  discoveredDungeons: string[];
  visitedPois: string[];
  /** Hex keys ("q,r") already surveyed via [V] Survey Hex. */
  surveyedHexes?: string[];
  /** Discovered uncharted wilderness micro-landmarks plotted onto the Hexcrawl Atlas. */
  surveyedLandmarks?: SurveyedLandmark[];
  /** Custom player-placed map pins & field notes on Overworld hexes. */
  mapPins?: OverworldMapPin[];
  /** Claimed Cartographer's Guild world-mapping milestone percentages (25, 50, 75, 100). */
  claimedCartographyTiers?: number[];
  /** Owns a River Skiff / Coastal Sloop for 2x water travel along rivers & Bay of Specularum! */
  hasBoat?: boolean;
  /** Owns a Coastal Sloop purchased at Specularum Harbor to sail Deep Sea islands! */
  hasSloop?: boolean;
  activeCaravan?: CaravanContract | null;
  pendingEncounter?: OverworldEncounterState | null;
  /** Active tactical wilderness skirmish map when fighting an overworld ambush or POI! */
  activeSkirmish?: WildernessSkirmishContext | null;
  /** Temporary living-world roamers on the Hexcrawl map (tinker wagons, marching raiders, monster bounties, rival bands). */
  roamers?: OverworldRoamer[];
  /** Weathered Treasure Maps acquired from bosses, roamers, rumors & carousing. */
  foundTreasureMaps?: string[];
  /** Buried overworld caches already unearthed. */
  dugTreasureMaps?: string[];
  /** Consecutive days marching overland without rations (1 = Famished, 2 = Starving, 3+ = Lethal Exhaustion!). */
  starvationDays?: number;
  /** Hex keys ("q,r") -> world day last foraged (prevents infinite spam-foraging on one hex!). */
  foragedHexes?: Record<string, number>;
}

export type LocationRef =
  | { kind: 'town'; townId: string; buildingId?: BuildingId; insideStronghold?: boolean; returnToOverworld?: boolean }
  | { kind: 'dungeon'; dungeonId: string; depth: number }
  | { kind: 'overworld'; q: number; r: number };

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

export type WeatherId = 'clear' | 'rain' | 'fog' | 'blizzard' | 'heatwave' | 'eerie_mist';

export type WorldFactionId =
  | 'crown'
  | 'merchants'
  | 'dawn_church'
  | 'arcane_collegium'
  | 'rangers'
  | 'sylvan_elves';

export interface ChronicleEntry {
  id: string;
  day: number;
  dateLabel: string;
  category: 'victory' | 'fallen' | 'town' | 'world' | 'hero';
  headline: string;
  body: string;
}

export interface StrongholdState {
  claimed: boolean;
  name: string;
  tier: 1 | 2 | 3 | 4;
  /** Overworld hex coordinates where this Stronghold was founded. */
  hex?: { q: number; r: number };
  garrisonCount: number;
  lastTaxDay: number;
  lastPatrolDay: number;
  /** Pacified Dungeon Lord trophies mounted in the Trophy Hall (unlocks passive campaign auras!). */
  trophies: string[];
  /** Built class-specific Stronghold Wings (level 1–3 per HeroClass). */
  wings?: Partial<Record<HeroClass, number>>;
  /** Settler families residing in the Dominion (drives weekly tax revenue & growth). */
  families?: number;
  /** Dominion Confidence (0–100): high confidence attracts settlers; low confidence causes flight. */
  confidence?: number;
  /** Weekly taxation policy (low 5% / standard 10% / heavy 15% / harsh 20%). */
  taxRate?: 'low' | 'standard' | 'heavy' | 'harsh';
  /** Number of surrounding Overworld frontier hexes cleared & settled into the Dominion. */
  clearedHexes?: number;
  /** Last ledger summary from weekly BECMI domain accounting. */
  lastLedgerSummary?: string;
}

export interface WorldState {
  seed: number;
  regionName: string;
  day: number;
  timeOfDay?: TimeOfDay;
  weather?: WeatherId;
  lastCarouseDay?: number;
  /** Persistent standing (-50..100) with the 6 regional Borderland factions. */
  reputation?: Partial<Record<WorldFactionId, number>>;
  /** Living world history broadsheet ("The Karameikan Herald"). */
  chronicle?: ChronicleEntry[];
  /** Classic BECMI Name-Level Domain Stronghold (Lv 5+ or Castle Caldwell cleared). */
  stronghold?: StrongholdState;
  /** Optional Learning / Adventurer Mode: 0 HP heroes fall Unconscious (Death's Door) unless whole party wipes! */
  forgivingMode?: boolean;
  towns: Record<string, TownState>;
  dungeons: Record<string, DungeonState>;
  quests: Record<string, QuestState>;
  events?: ActiveWorldEvent[];
  /** Persistent roleplay memory flags (NPC deals, rescues, haggling, lore). */
  flags?: Record<string, boolean | number | string>;
  /** Town IDs the party has physically visited (used to prevent spoilers in Quest Journal leads). */
  visitedTownIds?: string[];
  /** Optional pinned quest ID shown as a compact tracker in Overworld & Dungeon HUDs. */
  pinnedQuestId?: string | null;
  /** BECMI Hexcrawl overworld state (fog of war, boat, caravan escort, wilderness encounters). */
  overworld?: OverworldState;
  currentLocation: LocationRef;
}

export type NpcAttitude = 'Friendly' | 'Neutral' | 'Wary' | 'Hostile';

export interface DialogueCondition {
  flag?: string;
  notFlag?: string;
  flagMin?: { key: string; value: number };
  flagMax?: { key: string; value: number };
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
  hasSupply?: 'torches' | 'oilFlasks' | 'ironSpikes' | 'hasTenFootPole' | 'hasCrowbar' | 'hasThievesTools' | 'hasSledgehammer' | 'hasShovel';
  hasOpenHeroSlot?: boolean;
  hasOpenHirelingSlot?: boolean;
  /** True when at least one living Magic-User or Elf in the party does NOT yet know this arcane spell. */
  missingArcaneSpell?: SpellId;
}

export type DialogueEffect =
  | { type: 'set_flag'; key: string; value: boolean | number | string }
  | { type: 'adjust_flag'; key: string; delta: number; min?: number; max?: number; logText?: string }
  | { type: 'reveal_dungeon'; dungeonId: string; logText?: string }
  | { type: 'open_service'; buildingId: BuildingId; stationId?: InteriorStationId | null }
  | { type: 'teach_spell'; spellId: SpellId }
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
  | { type: 'start_urban_alley_ambush'; enemyKind: MonsterKind; count: number; title: string; rewardGp?: number }
  | { type: 'pacify_speaker'; markBossDefeated?: boolean; xpBonus?: number; label?: string }
  | { type: 'descend_dungeon'; dungeonId: string; depth?: number }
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
  | { type: 'b7_capture_party_to_cells'; message?: string }
  | { type: 'b7_join_talisman' }
  | { type: 'b7_purify_opal' }
  | { type: 'b7_socket_opal' }
  | { type: 'b7_open_maze_portcullis'; maze: 'north' | 'west' | 'south' }
  | { type: 'b7_teleport_maze_step'; maze: 'north' | 'west' | 'south'; step: number; choice: number }
  | { type: 'b7_force_witch_into_statue'; witch: 'karelena' | 'solorena' }
  | { type: 'b7_retrieve_opal_eye'; method: 'thief' | 'rope' | 'levitate' }
  | { type: 'b7_spawn_arena_wave'; tier: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' }
  | { type: 'b8_chameleon_duel' }
  | { type: 'b8_dunnak_contest' }
  | { type: 'b8_crone_reveal' }
  | { type: 'b8_magic_scare_goblins' }
  | { type: 'b8_open_seven_chests'; chestIndex: number }
  | { type: 'b8_sprites_blessing' }
  | { type: 'b9_open_coffin'; coffin: number }
  | { type: 'b9_oliver_vial_sip' }
  | { type: 'b9_lizard_pool_dive'; method: 'light' | 'swim' }
  | { type: 'b9_ring_sacred_bell' }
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
  | 'charge'
  | 'taunt'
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
  | 'cast_fireball'
  | 'cast_lightning'
  | 'cast_haste'
  | 'cast_prot_missiles'
  | 'cast_dispel'
  | 'cast_bless'
  | 'cast_cure'
  | 'cast_hold'
  | 'cast_silence_15'
  | 'cast_resist_fire'
  | 'cast_striking'
  | 'cast_cure_disease'
  | 'cast_continual_light'
  | 'cast_remove_curse'
  | 'cast_prayer'
  | 'cast_cure_blindness'
  | 'cast_ice_storm'
  | 'cast_dimension_door'
  | 'cast_wall_of_fire'
  | 'cast_confusion'
  | 'cast_cloudkill'
  | 'cast_cone_of_cold'
  | 'cast_hold_monster'
  | 'cast_stoneskin'
  | 'cast_cure_serious'
  | 'cast_neutralize_poison'
  | 'cast_prot_evil_10'
  | 'cast_cure_critical'
  | 'cast_flame_strike'
  | 'cast_raise_dead'
  | 'cast_dispel_evil'
  | 'cast_insect_plague'
  | 'cast_chain_lightning'
  | 'cast_disintegrate'
  | 'cast_death_spell'
  | 'cast_heal'
  | 'cast_blade_barrier'
  | 'cast_harm'
  | 'cast_delayed_fireball'
  | 'cast_power_word_stun'
  | 'cast_prismatic_spray'
  | 'cast_resurrection'
  | 'cast_holy_word'
  | 'cast_destruction'
  | 'cast_horrid_wilting'
  | 'cast_mind_blank'
  | 'cast_power_word_blind'
  | 'cast_sunburst'
  | 'cast_mass_heal'
  | 'cast_fire_storm'
  | 'cast_meteor_swarm'
  | 'cast_time_stop'
  | 'cast_power_word_kill'
  | 'cast_miracle'
  | 'cast_storm_of_vengeance'
  | 'cast_true_resurrection'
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
  /** Non-lethal B/X Subdue Mode: melee strikes knock living foes unconscious/bound instead of killing! */
  subdueMode?: boolean;
  firstMonsterKilledThisCombat: boolean;
  initialMonsterCount: number;
  /** Enforces 1x Turn Undead attempt per combat encounter. */
  turnUndeadUsed?: boolean;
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

export type CartTier = 'mule_cart' | 'ironbound_wagon';

export interface ExpeditionCartState {
  tier: CartTier;
  /** True when hitched/traveling with the party; false when parked on an Overworld hex or in a Town. */
  attached: boolean;
  parkedHex?: { q: number; r: number } | null;
  parkedTownId?: string | null;
  /** Dungeon treasure haul stashed in the cart (converts 1:1 to GP + Party XP when rolled into Town!). */
  haulGp: number;
  /** Optional multi-denomination breakdown of cart's dungeon haul (synced with haulGp). */
  haul?: TreasureHaul;
  /** Already-banked/town purse GP stored in the cart. */
  goldGp: number;
  /** Bulky loot items stashed in the cart bed. */
  items: InventoryItem[];
  /** Reserve expedition supplies stored in the cart bed. */
  supplies: {
    torches: number;
    rations: number;
    oilFlasks: number;
    ironSpikes: number;
  };
  /** Optional Hireling or Warhound ID assigned to stand watch outside at the parked cart while delving! */
  guardMemberId?: string | null;
  /** Underground exploration turns elapsed while cart sat loaded & unguarded outside a dungeon. */
  unguardedTurns?: number;
  /** Last raid or ward-off report surfaced when emerging onto the clearing. */
  lastRaidNotice?: string | null;
}

export interface CodexBestiaryEntry {
  kind: MonsterKind;
  firstSeenDay: number;
  firstSeenWhere: string;
  seen: number;
  slain: number;
  parleyed: number;
  /** 1 = Sighted, 2 = Fought/Parleyed (AC/Morale/DMG/XP), 3 = Mastered (Weaknesses, Resistances & Tactical Notes). */
  tier: 1 | 2 | 3;
  weaknessesKnown?: boolean;
}

export interface CodexLoreEntry {
  id: string;
  category: 'note' | 'library' | 'vault' | 'landmark' | 'monolith';
  title: string;
  body: string;
  locationLabel: string;
  day: number;
}

export interface CodexDiscoveryStats {
  secretDoorsFound: number;
  crackedWallsBreached: number;
  secretVaultsUnlocked: number;
  shortcutsOpened: number;
  librariesStudied: number;
  shrinesExamined: number;
  odditiesExplored?: number;
  hexesSurveyed?: number;
  ghostedEncounters?: number;
}

export interface FieldCodexState {
  bestiary: Partial<Record<MonsterKind, CodexBestiaryEntry>>;
  lore: CodexLoreEntry[];
  discoveredBiomes: BiomeId[];
  stats: CodexDiscoveryStats;
  unreadCount: number;
}

export interface UnpaidRetainerWergild {
  id: string;
  name: string;
  roleLabel: string;
  day: number;
  dungeonName: string;
  causeOfDeath: string;
  wergildGp: number;
}

export interface EmployerReputationState {
  totalLost: number;
  delvesSurvived: number;
  unpaidWergild: UnpaidRetainerWergild[];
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
  /** Authentic multi-denomination delve pouch (cp/sp/ep/gp/pp/gems/jewelry); synced with `carriedGp`. */
  carriedHaul?: TreasureHaul;
  /** When true, auto-looting skips bulky copper & silver coins (cp/sp) and leaves them behind in chests/hoards. */
  skipLowCoins?: boolean;
  delveMonsterXp: number;
  /** Push-your-luck streak counter within the current delve (rooms/chests/floors) */
  delveStreak?: number;
  supplies: PartySupplies;
  /** Optional Expedition Mule Cart or Ironbound Wagon for hauling dungeon treasure & reserve supplies! */
  cart?: ExpeditionCartState | null;
  /** Optional preferred hero ID to hold the offhand torch when no Torchbearer hireling is present */
  torchCarrierId?: string;
  /** Named dungeon keys carried on the party's keyring (0 cn, scoped to their floor/dungeon locks) */
  keys?: Array<{
    id: string;
    name: string;
    dungeonId?: string;
    dungeonName?: string;
    floorDepth?: number;
    blueprintId?: string;
    scope?: 'floor' | 'dungeon';
    doorsOnly?: boolean;
  }>;
  /** Active dungeon faction disguise (e.g. 'chaos_cult' from Shrine Area 54 robes & amulets!) */
  partyDisguise?: string | null;
  /** Party-wide Stealth / Creep exploration posture (usable by any party to slip past foes). */
  partySneaking?: boolean;
  /** When set, this single living hero is detached and scouting ahead alone while the rest of the party holds position! */
  soloScoutId?: string | null;
  /** Weight in cn of coins & items scooped up by the Solo Scout during the current solo excursion (resets on regroup). */
  soloHaulCn?: number;
  /** Current walkable town position (remembered per town so you don't snap back unexpectedly). */
  townPos?: { townId: string; x: number; y: number };
  /** Current position inside an entered building interior (cleared on exit). */
  townInteriorPos?: { townId: string; buildingId: BuildingId; x: number; y: number };
  /** Current position inside the party's walkable Domain Stronghold interior (cleared on exit). */
  strongholdPos?: { x: number; y: number };
  fallen: FallenRecord[];
  /** Employer reputation for hiring retainers (hazard pay, morale & unpaid funeral wergild). */
  employerRep?: EmployerReputationState;
  /** Expedition Field Codex (Bestiary, Lore Ledger, Biome Atlas & Architecture Feats). */
  codex?: FieldCodexState;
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
