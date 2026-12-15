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
  | 'heavy_idol';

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
  name: string;
  unidentifiedName?: string;
  identified: boolean;
  magicBonus?: number;
  trait?: ItemTrait;
  cursed?: boolean;
  weightCn: number;
  valueGp: number;
  spellId?: SpellId;
  potionEffect?: 'heal' | 'antidote';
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
  poisoned?: boolean;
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
  | 'door_secret'
  | 'door_secret_open'
  | 'door_open'
  | 'door_spiked'
  | 'gate_closed'
  | 'gate_open'
  | 'stairs_up'
  | 'stairs_down';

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

export type PropKind = 'note' | 'lever' | 'oil_barrel' | 'shrine' | 'key_cache';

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
  shrineEffect?: 'heal' | 'bless' | 'torch' | 'chill';
}

export type MonsterKind =
  | 'goblin'
  | 'goblin_archer'
  | 'skeleton'
  | 'orc'
  | 'ghoul'
  | 'giant_spider'
  | 'ogre'
  | 'wight';

export type MonsterFaction = 'goblinoid' | 'undead' | 'vermin' | 'giant';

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
  large?: boolean;
  boss?: boolean;
  special?: 'paralyze' | 'poison';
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

export type BiomeId = 'crypt' | 'cavern' | 'ruins';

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
  npcs?: DungeonNpcEntity[];
  monsters: MonsterEntity[];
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
  | 'house';

export interface BuildingConstruction {
  targetLevel: number;
  startedDay: number;
  completeDay: number;
  totalDays: number;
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

export type TownStyle = 'village' | 'keep';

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
  | { kind: 'town'; townId: string }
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
  | { type: 'reveal_secrets' }
  | { type: 'open_floor_gates' }
  | { type: 'truce_faction'; faction: MonsterFaction }
  | { type: 'incite_faction'; faction: MonsterFaction; targetFaction: MonsterFaction }
  | { type: 'remove_dungeon_npc' }
  | { type: 'start_combat_with_speaker' }
  | { type: 'heal_party'; amount: number }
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
